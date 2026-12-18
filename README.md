# Fantasy Flashback

A mobile-first, animated story recap of a **Sleeper** fantasy football season. Enter a league ID
(or look one up by username), pick a team, and tap through up to 44 slides: the season, the draft,
the waiver wire, trading, the players, funny facts, league awards, the multiverse, the play of the year and
fantasy DNA, and six pictures to share. Most parts open with a short animated intro.

## Run it

No build step and no dependencies. ES modules need to be served over HTTP:

```bash
npm start            # or: node server.mjs
# open http://localhost:5173
```

Deploy by uploading the folder to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages).
The browser talks to Sleeper's public API directly; there is no backend.

Deep links: `#/league/<leagueId>` opens the team picker, `#/league/<leagueId>/team/<rosterId>` opens a
story, and `#/league/<leagueId>/team/<rosterId>/<topic>` or `/<topic>.<detail>` jumps to a specific slide (1-based; the URL updates as you move).

Navigation: the story runs in order, one slide at a time. Tap, swipe left or up, scroll down, arrow right or down, or the button goes to the next slide; tapping the left edge, swiping right or down, scrolling up, or arrow left or up goes back. Only the intros move on by themselves once they finish. People who prefer reduced motion get finished slides without animation, and nothing advances on its own.

## How it works

| File | Role |
|---|---|
| `js/api.js` | Sleeper endpoints, retry, Cache Storage for finished weeks, trimmed player dictionary in localStorage (24h) |
| `js/loader.js` | Loads league, rosters, matchups, transactions, brackets, drafts (incl. past seasons), weekly NFL stats and projections |
| `js/model.js` | Normalizes everything: team-weeks, league-scored player points, projections in *your league's* scoring, optimal lineups, standings, placement |
| `js/analytics.js` | Per-team metrics, player awards, roster profile (age, player types, football stats), league stats/awards, psychology |
| `js/multiverse.js` | Playoff odds (Monte Carlo), alternate schedules, counterfactual "what if" engine, champion decider, Fantasy DNA, social network |
| `js/facts.js` | Everything the slides say about one manager: turning point, trophies, play of the year, best pickup… |
| `js/slides-a.js` … `slides-e.js` | Fill each designed slide with that manager's numbers, names, photos and copy. `when` skips a slide that has nothing to say |
| `js/slides-g.js` | Slides drawn in code: scoring range, best and worst week, best and worst pick, trades, roster age, where you stand, point sources, superlatives, front page, football card, scoreboard |
| `js/meta.js` | The running order, and each slide's part, controls, button and name. Take a line out to drop a slide |
| `js/kind.js` | What kind of league it is, and which slides need a certain kind |
| `js/slides-f.js` | Parked, not loaded: the injury report and the roster timeline |
| `js/injuries.js` | Weeks lost to injury, and averages dragged down by games a player left hurt |
| `js/bindkit.js` | Helpers for that: set text, swap photos, resize bars, redraw lines, shift timing |
| `js/scene.js` | Plays a slide: a layer tree with keyframes, exported from the Figma design |
| `js/deck.js` | Picks the slides, joins each one to the slide before it, loads ahead |
| `js/story.js` | Swipe/tap/keyboard navigation and the controls on top |
| `js/sound.js`, `audio/*.mp3` | The music: one piece per part of the story, the on/off switch and the credits |
| `js/play.js` | Works out the play of the year: lineups, route, coverage, tackler and timing |
| `js/track.js` | Anonymous visitor counts |
| `js/paint.js`, `js/share.js` | Draw a finished slide as a 1170×2532 image, and the panel to save or share it |
| `data/scenes/*.json` | The designed slides, the trophy art and the art for `slides-g.js`. Slides that aren't in `meta.js` are parked: their files stay, but nothing loads them |
| `data/plays/<season>.json` | The biggest plays of each week, from nflverse |
| `data/injuries/<season>.json` | IR lists, injury reports and games left early, from nflverse |
| `tools/build-plays.py` | Rebuilds the plays and injuries files |

## On a phone

Slides are drawn at 390 by 844 and scaled to fit. Whatever touches an edge of a slide runs on past it (`--bx` and
`--by`, set in `js/story.js`), so no strips show in a phone browser. On Android the first tap hides the browser's bars.
iPhones don't allow that, so `manifest.webmanifest` lets the site open full screen from the home screen.

## Music

Each part of the story has its own looping piece, listed at the top of `js/sound.js`. All are by Kevin MacLeod
(incompetech.com), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), shortened and re-encoded.
The licence requires the credits shown on the first page. To use another piece, replace its file in `audio/`, update
its line in `js/sound.js`, and check that its licence allows use in an app.

## One edition a year

The site covers one season, set by `SEASON` in `js/app.js` (now 2026). Links to leagues from other years get a
friendly message. For the next edition, change it and run `tools/build-plays.py` for the new season.

## Play of the year

Sleeper has no play-by-play, so the biggest plays come from nflverse. During a season, run
`python tools/build-plays.py 2026` after each week to add it (needs pandas). Without a file for a
season, the story leaves those two slides out. 

| | Real | Estimated |
|---|---|---|
| Every season | yards, depth of the catch, score, clock, down, hash, quarterback depth, play action, motion, screens, rushers, run lane, tackler, out of bounds | each player's exact spot and path |
| Once nflverse publishes participation data (2025 has it, 2026 doesn't yet) | also the route, man or zone, coverage, who was on the field, time to throw | |

Until then the route is a guess from the depth and direction of the throw, and the slide says so. When
the 2026 participation file appears, rerun the script to pick it up. Charting is
[FTN Data via nflverse](https://github.com/nflverse/nflverse-data), CC-BY-SA 4.0: keep the credit on the slide.
"Watch the real play" opens a YouTube search, because there is no public list of clips per play.

## Saving and sharing

The share button is on every slide. On a phone it opens the system share menu with the picture attached,
which is where Instagram, Messages and WhatsApp are; web pages can't put a picture into those apps directly.
On a computer it copies (or saves) the picture and opens the app's site. Sharing and copying only work over
**HTTPS** (or localhost), so a phone opening `http://<your computer's address>:5173` can only save.

## Visitor counts

`js/track.js` sends anonymous counts to [GoatCounter](https://www.goatcounter.com). Put your code in `SITE` to
turn it on; while it's empty nothing is sent. What shows up there:

| Name | Means |
|---|---|
| `/` | a visit, with the site it came from |
| `league/loaded/<season>`, `league/failed` | a league opened, or didn't |
| `story/opened`, `story/finished` | a team's story was started, or watched to the last slide |
| `slide/<slide>` | stayed on that slide for a second or more (where the numbers drop is where people leave) |
| `panel/<slide>` | opened Save or share |
| `save/button`, `save/held`, `save/right-click` | saved the picture, or held / right-clicked it (probably saving) |
| `share/instagram`, `whatsapp`, `messages`, `copy`, `phone-menu` | shared. Phones don't say which app was picked |
| `screenshot/<slide>` | the Print Screen key. Phones and Macs never tell a website about screenshots |
| `watch-real-play` | opened the video search |

League IDs, team names and usernames are never sent.

## Data notes and assumptions

- **Not available from Sleeper's public API:** trade offers that were proposed, declined or rejected
  (so "Most Trade Offers Declined", "Impossible to Please", "Most Requested/Shopped Player" and
  "Forbidden Partnership" can't be computed), slot vs outside alignment and routes run. Those are left
  out rather than invented. Completed trades and failed waiver
  claims *are* used.
- **Injuries** come from official injury reports and IR lists. A lost week is one where a player on the roster
  was on IR, PUP or the injury report, and didn't play. Only players who matter count: 7+ points a game, or
  drafted in the first eight rounds. Points lost = their usual score for each of those weeks (an estimate).
  "Left early" means under 60% of their usual snaps, and either the play-by-play says they were hurt or they
  were out or on IR the next game. Seasons without an injuries file skip the "Most injured" superlative.
- **Monday Night Miracles / garbage time** use each NFL game's date to split pre-Monday and Monday scoring.
- **Multiverse:** opponents' scores never change unless the scenario touches their roster; lineups in
  alternate timelines follow Sleeper projections (no hindsight); an added player starts only if they
  out-project a starter they can replace; no further moves cascade. Seeding is win % then points for.
- **Psychology and DNA** scores are percentiles within your league and exist for fun.
- In-progress seasons are recapped through the last completed week.
