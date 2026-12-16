"""Build data/plays/<season>.json: the biggest single plays of every player-week.

Sleeper has weekly totals but no individual plays, so "Play of the Year" uses nflverse's public
play-by-play. Run it again during a season to pick up new weeks:

    python tools/build-plays.py 2026 [folder-for-downloads]

Needs pandas. Downloads are reused for 12 hours.
"""
import json, os, re, sys, time, urllib.request
import pandas as pd

season = int(sys.argv[1])
cache = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), 'cache')
out = os.path.join(os.path.dirname(__file__), '..', 'data', 'plays', f'{season}.json')
os.makedirs(cache, exist_ok=True)
REL = 'https://github.com/nflverse/nflverse-data/releases/download/'

def fetch(path, required=True):
    f = os.path.join(cache, os.path.basename(path))
    if not os.path.exists(f) or time.time() - os.path.getmtime(f) > 43200:
        try: urllib.request.urlretrieve(REL + path, f + '.new'); os.replace(f + '.new', f)
        except Exception as e:
            if required: raise
            print('not available:', path, e); return None
    return f

pbp = pd.read_csv(fetch(f'pbp/play_by_play_{season}.csv.gz'), low_memory=False)
roster = pd.read_csv(fetch('players/players.csv'), low_memory=False)
part_file = fetch(f'pbp_participation/pbp_participation_{season}.csv', required=False)
part = {}; charted = {}
known = lambda v: isinstance(v, str) and v not in ('', 'NA')
if part_file:
    for r in pd.read_csv(part_file, low_memory=False).itertuples():
        # the targeted receiver's route, seconds until the throw, man or zone
        charted[(r.nflverse_game_id, int(r.play_id))] = {'rt': r.route if known(r.route) else None, 'tt': round(float(r.time_to_throw), 1) if r.time_to_throw == r.time_to_throw else None,
            'mz': {'MAN_COVERAGE': 'M', 'ZONE_COVERAGE': 'Z'}.get(r.defense_man_zone_type)}
        if isinstance(r.offense_numbers, str) and isinstance(r.defense_numbers, str):
            pack = lambda pos, num: ' '.join(f'{a}|{b}' for a, b in zip(str(pos).split(';'), str(num).split(';')))
            part[(r.nflverse_game_id, int(r.play_id))] = (pack(r.offense_positions, r.offense_numbers), pack(r.defense_positions, r.defense_numbers), r.defense_coverage_type if isinstance(r.defense_coverage_type, str) else '')

# charted by FTN during the season: hash, quarterback depth, play action, screens, rushers
ftn = {}
ftn_file = fetch(f'ftn_charting/ftn_charting_{season}.csv', required=False)
if ftn_file:
    yes = lambda v: str(v).upper() in ('TRUE', '1', '1.0')
    for r in pd.read_csv(ftn_file, low_memory=False).itertuples():
        ftn[(r.nflverse_game_id, int(r.nflverse_play_id))] = {'h': r.starting_hash if r.starting_hash in ('L', 'M', 'R') else None, 'q': r.qb_location if r.qb_location in ('U', 'S', 'P') else None,
            'pa': int(yes(r.is_play_action)), 'mo': int(yes(r.is_motion)), 'sc': int(yes(r.is_screen_pass)), 'ct': int(yes(r.is_contested_ball)), 'oop': int(yes(r.is_qb_out_of_pocket)),
            'nr': int(r.n_pass_rushers) if r.n_pass_rushers == r.n_pass_rushers else None}

# the number and position each player had that week
shirts = {}
week_file = fetch(f'weekly_rosters/roster_weekly_{season}.csv', required=False)
if week_file:
    for r in pd.read_csv(week_file, low_memory=False).itertuples():
        if isinstance(r.gsis_id, str) and r.jersey_number == r.jersey_number: shirts.setdefault(r.gsis_id, {})[int(r.week)] = int(r.jersey_number)

# nflverse id -> Sleeper id
sl_file = os.path.join(cache, 'sleeper_players.json')
if not os.path.exists(sl_file): urllib.request.urlretrieve('https://api.sleeper.app/v1/players/nfl', sl_file)
sleeper = json.load(open(sl_file, encoding='utf8'))
norm = lambda s: re.sub(r'[^a-z]', '', re.sub(r'\b(jr|sr|ii|iii|iv|v)\b\.?', '', str(s).lower()))
by_gsis = {(p.get('gsis_id') or '').strip(): k for k, p in sleeper.items() if p.get('gsis_id')}
by_name = {}
for k, p in sleeper.items():
    if p.get('position') in ('QB', 'RB', 'FB', 'WR', 'TE', 'K'):
        by_name.setdefault((norm(p.get('full_name') or f"{p.get('first_name')} {p.get('last_name')}"), 'RB' if p['position'] == 'FB' else p['position']), []).append((k, p))
info = {r.gsis_id: r for r in roster.itertuples() if isinstance(r.gsis_id, str)}

def sid(g):
    if g in by_gsis: return by_gsis[g]
    r = info.get(g)
    if r is None: return None
    c = by_name.get((norm(r.display_name), 'RB' if r.position == 'FB' else r.position), [])
    if len(c) > 1: c = [x for x in c if x[1].get('years_exp') is not None and x[1].get('active')] or c
    return c[0][0] if c else None

def jersey(g, week):
    w = shirts.get(g)
    if w: return w[min(w, key=lambda x: (abs(x - week), x))]
    return int(info[g].jersey_number) if g in info and info[g].jersey_number == info[g].jersey_number else None
last = lambda g: (info[g].last_name if g in info else None)
num = lambda v, d=0: d if v != v or v is None else (int(v) if float(v).is_integer() else round(float(v), 1))
txt = lambda v: v if isinstance(v, str) else ''
best = {}; miss = set()

def extras(r, kind, target):
    """Only what is known; the slide estimates the rest."""
    k = (r.game_id, int(r.play_id)); x = {**ftn.get(k, {}), **charted.get(k, {})}
    if kind == 'R': x['g'] = r.run_gap if known(r.run_gap) else None
    if kind != 'P' and kind != 'C': x.pop('rt', None); x.pop('tt', None)
    x['ob'] = int(r.out_of_bounds == 1)
    for c in ('solo_tackle_1_player_id', 'tackle_with_assist_1_player_id', 'assist_tackle_1_player_id'):
        t = getattr(r, c, None)
        if kind != 'K' and isinstance(t, str): x['tk'] = [last(t) or '', jersey(t, int(r.week))]; break
    if target in info and isinstance(info[target].position, str): x['tp'] = info[target].position
    return {a: b for a, b in x.items() if b}

def add(g, r, kind, yds, td, mate, pts):
    if not isinstance(g, str) or pts < 3: return
    s = sid(g)
    if s is None: miss.add(g); return
    home = r.posteam == r.home_team
    off, deff, cover = part.get((r.game_id, int(r.play_id)), ('', '', ''))
    side = {'left': -1, 'right': 1}.get(r.pass_location if kind != 'R' else r.run_location, 0)
    row = [kind, num(yds), int(td), num(r.air_yards), num(r.yards_after_catch), num(r.down), num(r.ydstogo), num(r.yardline_100), num(r.qtr), txt(r.time).lstrip('0') or '0:00',
           num(r.posteam_score), num(r.defteam_score), r.defteam, int(home), side, jersey(g, int(r.week)), last(mate) if isinstance(mate, str) else '', jersey(mate, int(r.week)) if isinstance(mate, str) else None, r.posteam,
           round(float(r.cp), 2) if r.cp == r.cp else None, cover, off, deff, extras(r, kind, mate if kind == 'P' else g)]
    best.setdefault(int(r.week), {}).setdefault(s, []).append((pts, row))

for r in pbp[(pbp.two_point_attempt != 1) & (pbp.week <= 18)].itertuples():
    if r.pass_attempt == 1 and r.sack != 1 and r.complete_pass == 1:
        y = num(r.passing_yards); td = r.pass_touchdown == 1
        own = td and r.td_player_id == r.receiver_player_id
        add(r.passer_player_id, r, 'P', y, td, r.receiver_player_id, y * .04 + 4 * td)
        add(r.receiver_player_id, r, 'C', num(r.receiving_yards), own, r.passer_player_id, .5 + num(r.receiving_yards) * .1 + 6 * own)
    elif (r.rush_attempt == 1 or r.qb_scramble == 1) and isinstance(r.rusher_player_id, str):
        td = r.rush_touchdown == 1 and r.td_player_id == r.rusher_player_id
        add(r.rusher_player_id, r, 'R', num(r.rushing_yards), td, None, num(r.rushing_yards) * .1 + 6 * td)
    elif r.field_goal_attempt == 1 and r.field_goal_result == 'made':
        add(r.kicker_player_id, r, 'K', num(r.kick_distance), 0, None, 3 + max(0, (num(r.kick_distance) - 30) / 10))

res = {w: {s: [x[1] for x in sorted(v, key=lambda x: -x[0])[:2]] for s, v in p.items()} for w, p in best.items()}
os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump({'season': season, 'through': max(res), 'plays': res}, open(out, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print(season, 'weeks', len(res), 'player-weeks', sum(len(p) for p in res.values()), 'size KB', os.path.getsize(out) // 1024, 'unmatched', len(miss))

# ---------------------------------------------------------------- injuries
# data/injuries/<season>.json: per Sleeper player, per week
#   s: status at game time, I injured reserve, P physically-unable-to-perform list, O out, D doubtful
#   p: the body part on the injury report
#   x: games left early, [share of the team's snaps, their usual share]
inj_file = fetch(f'injuries/injuries_{season}.csv', required=False)
if inj_file and week_file:
    POS = ('QB', 'RB', 'FB', 'WR', 'TE', 'K'); hurt = {}
    def put(g, w, kind, v):
        s = sid(g) if isinstance(g, str) else None
        if s: hurt.setdefault(s, {}).setdefault(kind, {})[int(w)] = v
    rep = pd.read_csv(inj_file, low_memory=False); rep = rep[(rep.season_type == 'REG') & rep.position.isin(POS)]
    status = {}; parts = {}
    for r in rep.itertuples():
        why = r.report_primary_injury if isinstance(r.report_primary_injury, str) else r.practice_primary_injury
        if not isinstance(why, str) or why.lower().startswith('not injury'): continue
        parts.setdefault(r.gsis_id, {})[int(r.week)] = why
        code = {'Out': 'O', 'Doubtful': 'D'}.get(r.report_status)
        if code: status.setdefault(r.gsis_id, {})[int(r.week)] = code
    wr = pd.read_csv(week_file, low_memory=False); wr = wr[(wr.game_type == 'REG') & wr.position.isin(POS)]
    for r in wr[wr.status == 'RES'].itertuples():
        code = 'I' if r.status_description_abbr in ('R01', 'R48', 'R49') else 'P' if r.status_description_abbr == 'R04' else None
        if code: status.setdefault(r.gsis_id, {})[int(r.week)] = code
    for g, w in status.items():
        for k, v in w.items(): put(g, k, 's', v)
    for g, w in parts.items():
        for k, v in w.items(): put(g, k, 'p', v)

    # Left early: far fewer snaps than usual, and either the play-by-play says they were hurt or they
    # were ruled out or on IR by the next game.
    tag = {}
    for r in wr.itertuples():
        if r.jersey_number == r.jersey_number: tag[(int(r.week), r.team, int(r.jersey_number))] = r.gsis_id
    noted = set()
    for w, d in pbp[pbp.week <= 18][['week', 'desc']].itertuples(index=False):
        for team, no in re.findall(r'\b([A-Z]{2,3})-(\d+)-[^ ]+(?: [A-Z][^ ]*)? was injured during the play', str(d)):
            if (int(w), team, int(no)) in tag: noted.add((tag[(int(w), team, int(no))], int(w)))
    pfr = {r.pfr_id: r.gsis_id for r in roster.itertuples() if isinstance(r.pfr_id, str)}
    sn = pd.read_csv(fetch(f'snap_counts/snap_counts_{season}.csv')); sn = sn[(sn.game_type == 'REG') & sn.position.isin(POS) & (sn.offense_snaps > 0)]
    for p, d in sn.groupby('pfr_player_id'):
        g = pfr.get(p)
        if not g or len(d) < 3: continue
        shares = {int(r.week): float(r.offense_pct) for r in d.itertuples()}
        for w, v in shares.items():
            usual = pd.Series([x for k, x in shares.items() if k != w]).median()
            after = [status.get(g, {}).get(k) for k in (w + 1, w + 2)]; out_next = after[0] in ('O', 'I', 'P') or (after[0] is None and (w + 1) not in shares and after[1] in ('O', 'I', 'P'))
            if usual >= .35 and v < .6 * usual and ((g, w) in noted or out_next): put(g, w, 'x', [round(v, 2), round(float(usual), 2)])
    out2 = os.path.join(os.path.dirname(__file__), '..', 'data', 'injuries', f'{season}.json'); os.makedirs(os.path.dirname(out2), exist_ok=True)
    json.dump({'season': season, 'through': int(wr.week.max()), 'players': hurt}, open(out2, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
    print('injuries: players', len(hurt), 'left early', sum(len(h.get('x', {})) for h in hurt.values()), 'size KB', os.path.getsize(out2) // 1024)
