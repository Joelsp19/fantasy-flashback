// More trophies in the style of the designed ones (data/scenes/art.json), so every award has its own.
const W = 74.4, H = 93;
const Y = '$highlight', R = '$accent', P = '$paper', K = '$ink';
const fill = (c, d) => ({ n: 'Vector', t: 'VECTOR', b: [0, 0, W, H], f: [c], p: [d] });
const draw = (c, w, d) => ({ n: 'Vector', t: 'VECTOR', b: [0, 0, W, H], s: [c, w, 'C', 0, 'ROUND'], tp: d });
const dot = (c, x, y, r) => ({ n: 'Dot', t: 'ELLIPSE', b: [x - r, y - r, r * 2, r * 2], f: [c] });
const box = (c, x, y, w, h, r = 2) => fill(c, `M${x + r} ${y} L${x + w - r} ${y} Q${x + w} ${y} ${x + w} ${y + r} L${x + w} ${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} L${x + r} ${y + h} Q${x} ${y + h} ${x} ${y + h - r} L${x} ${y + r} Q${x} ${y} ${x + r} ${y} Z`);
const ball = (x, y) => [fill(R, `M${x - 12} ${y} Q${x} ${y - 16} ${x + 12} ${y} Q${x} ${y + 16} ${x - 12} ${y} Z`), draw(P, 1.4, `M${x - 4.5} ${y} L${x + 4.5} ${y} M${x - 3} ${y - 2.2} L${x - 3} ${y + 2.2} M${x} ${y - 2.2} L${x} ${y + 2.2} M${x + 3} ${y - 2.2} L${x + 3} ${y + 2.2} M${x - 7.4} ${y - 3.6} L${x - 7.4} ${y + 3.6} M${x + 7.4} ${y - 3.6} L${x + 7.4} ${y + 3.6}`)];
const stand = () => [fill(R, 'M21.08 78.12 L53.32 78.12 L58.28 91.76 L16.12 91.76 Z'), box(P, 26.04, 82.46, 22.32, 4.96, 1.24), fill(Y, 'M31 69.44 L43.4 69.44 L45.88 78.12 L28.52 78.12 Z')];
const trophy = (name, ...k) => ({ n: `Trophy · ${name}`, t: 'FRAME', b: [62.8, 53, W, H], k: [...stand(), ...k.flat()] });

export const MORE = {
  heart: trophy('heart', // Heartbreaker: split down the middle
    fill(R, 'M35 68 C14 52 3 39 3 23 C3 11 11 4 20 4 C27 4 32 7 35 12 L29 24 L39 35 L30 46 Z'),
    fill(Y, 'M41 67 C61 52 71.4 39 71.4 23 C71.4 11 63 4 54 4 C48 4 43 6.500 40 11 L34.500 23 L45 34.500 L36 46 Z')),
  bandit: trophy('bandit', // Robbed
    dot(Y, 37.2, 37, 32), fill(K, 'M5.500 29 C16 24 58 24 68.900 29 C69.600 34 69.600 39 68.500 44 C60 51 46 50 40.500 43 C38.500 41 35.900 41 33.900 43 C28.400 50 14.400 51 5.900 44 C4.800 39 4.800 34 5.500 29 Z'),
    dot(P, 22.500, 36.500, 6.200), dot(P, 51.900, 36.500, 6.200), dot(K, 24.500, 37.500, 2.600), dot(K, 53.900, 37.500, 2.600), draw(K, 3.200, 'M29 58 Q37.200 53 45.400 58')),
  bench: trophy('bench', // Bench Hoarder
    ball(21, 31), ball(53.400, 31), ball(37.200, 14), box(Y, 1, 43, 72.400, 9), box(P, 1, 54, 72.400, 4, 1), fill(R, 'M10 58 L18 58 L16 69.440 L8 69.440 Z'), fill(R, 'M56.400 58 L64.400 58 L66.400 69.440 L58.400 69.440 Z')),
  metronome: trophy('metronome', // Old Reliable
    fill(Y, 'M27 4 L47.400 4 L62 69.440 L12.400 69.440 Z'), fill(P, 'M30.500 11 L43.900 11 L52 50 L22.400 50 Z'), box(K, 18, 56, 38.400, 4, 1), draw(R, 3.800, 'M37.200 50 L56 8'), fill(R, 'M44.500 19 L56.500 24.400 L52 34 L41 29 Z')),
  medkit: trophy('medkit', // Field Hospital
    draw(P, 5, 'M25 17 L25 9 Q25 5 29 5 L45.400 5 Q49.400 5 49.400 9 L49.400 17'), box(Y, 3, 16, 68.400, 52, 6), dot(P, 37.2, 42, 20), fill(R, 'M32 28 L42.400 28 L42.400 36.800 L51.200 36.800 L51.200 47.200 L42.400 47.200 L42.400 56 L32 56 L32 47.200 L23.200 47.200 L23.200 36.800 L32 36.800 Z')),
  swap: trophy('swap', // Deal Maker
    fill(Y, 'M3 17 L45 17 L45 5 L71.400 23.500 L45 42 L45 30 L3 30 Z'), fill(R, 'M71.400 46 L71.400 57 L30 57 L30 68 L4 51.500 L30 35 L30 46 Z')),
  vault: trophy('vault', // Safe Hands
    box(Y, 5, 3, 64.400, 62, 5), box(R, 11, 64, 10, 5.440, 1), box(R, 53.400, 64, 10, 5.440, 1), box(P, 12, 10, 50.400, 48, 3), dot(R, 37.2, 34, 15), draw(Y, 3.600, 'M37.200 23 L37.200 45 M26.200 34 L48.200 34'), dot(K, 37.2, 34, 4.500), box(K, 56, 18, 4, 9, 1), box(K, 56, 41, 4, 9, 1)),
  clipboard: trophy('clipboard', // Deep Roster
    box(Y, 9, 6, 56.400, 63.440, 5), box(P, 15, 14, 44.400, 49, 2), box(R, 25, 1, 24.400, 12, 3), ...[24, 34, 44, 54].flatMap((y, i) => [dot(i === 3 ? Y : R, 22, y, 2.800), draw(K, 2.800, `M29 ${y} L${[53, 49, 53, 45][i]} ${y}`)])),
  kettlebell: trophy('kettlebell', // Heavyweight
    draw(R, 8, 'M24 30 L20.500 13 Q20 6 27 6 L47.400 6 Q54.400 6 53.900 13 L50.400 30'), fill(Y, 'M22 69.440 C2 58 4 23 37.200 23 C70.400 23 72.400 58 52.400 69.440 Z'), dot(P, 37.2, 46, 13.500), fill(R, 'M37.200 35.500 L40 42.400 L47.200 42.900 L41.700 47.600 L43.400 54.600 L37.200 50.800 L31 54.600 L32.700 47.600 L27.200 42.900 L34.400 42.400 Z')),
  razor: trophy('razor', // Close Shave
    fill(P, 'M34.200 20 L40.200 20 L40.200 31 L34.200 31 Z'), box(Y, 31.200, 29, 12, 40.440, 4), draw(R, 2.600, 'M34 36 L40.400 36 M34 43 L40.400 43 M34 50 L40.400 50 M34 57 L40.400 57'), box(R, 14, 3, 46.400, 8, 4), ...[9.500, 13].map((y, i) => box(i ? Y : P, 11.500, y, 51.400, 4, 1)), fill(R, 'M16 17 L58.400 17 L54 23 L20.400 23 Z'), dot(P, 63, 33, 4.500), dot(P, 56, 41, 3), dot(P, 12, 36, 3.500)),
  door: trophy('door', // Early Exit
    box(Y, 12, 1, 50.400, 68.440, 2), fill(P, 'M18 7 L56.400 7 L56.400 69.440 L18 69.440 Z'), fill(R, 'M18 7 L41 14 L41 76 L18 69.440 Z'), dot(Y, 36, 44, 2.600), fill(K, 'M45 35 L51 35 L51 30 L60 38.500 L51 47 L51 42 L45 42 Z')),
  cat: trophy('cat', // Nine Lives
    fill(Y, 'M8 3 L27 14 Q37.200 11 47.400 14 L66.400 3 L68 36 C68 56 54 68 37.200 68 C20.400 68 6.400 56 6.400 36 Z'), fill(R, 'M13 11 L22.500 17 L13.500 25 Z'), fill(R, 'M61.400 11 L51.900 17 L60.900 25 Z'), dot(K, 23.500, 36, 4.800), dot(K, 50.900, 36, 4.800), dot(P, 31, 51, 8), dot(P, 43.400, 51, 8), fill(R, 'M32.200 43 L42.200 43 L37.200 49 Z'), draw(K, 2, 'M4 47 L19 49 M4 56 L19 54 M70.400 47 L55.400 49 M70.400 56 L55.400 54')),
};
