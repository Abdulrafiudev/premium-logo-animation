// "Ink": every colour of ink, mixed together, makes black. Light to dark, 22 seconds.
// 1.55-4.7 six drops, a cut to each splash / 4.8 they swirl into black / 7.8 spikes / 10 the ink lifts off the page as a ball
// / 12 it bursts into spikes / 13.6 it becomes the logo in 3D / 16.8 it falls / 17.75 hit one, stamped / 18.27 hit two, the end colour.
// Times in seconds. Picture and sound both read this file, so they cannot drift apart.
import { CFG, LOGO, FPS, cl, sm, mix, at, rnd, linear, frame } from "../../engine/data.mjs"; export { cl, sm, mix, at };
export const TITLE = "Ink", LEN = 22, TOTAL = LEN * FPS;
/** Six colours as ink: how strongly each absorbs red, green and blue. */
export const INK = CFG.palette.map((h) => linear(h).map((v) => -Math.log(cl(v, .012, .96))));
// ---- the beat. It never changes speed; every splash, cut and hit sits on it. BAR0 is the first downbeat.
export const BEAT = .5225, BAR0 = 1.5525; const beat = (n) => frame(BAR0 + n * BEAT);
/** Drops: where (logo grid, centred), when they land, size. */
export const DROPS = [[-3, -2, beat(0), 1.5], [7.5, 6, beat(2), 1.3], [-9.5, 8, beat(3), 1.35], [6.5, -10, beat(4), 1.25], [-13, -7.5, beat(5), 1.2], [14.5, -3, beat(6), 1.3]];
export const FALL = .62, STIR = 4.8, BLACK = 6.45, RISE = beat(12), GATHER = 9.1, LIFT = 9.95, BURST = 12.0, FORM = 13.6, RIPPLE = 15.35, DROP = 16.75, LAND = 17.75, WORLD = beat(32);
/** A dark ending floods in as ink around a boxed logo; any other ending is revealed from the logo outward. */
export const FLOOD = LOGO.container && LOGO.endIsDark;
// the letters float higher and the camera stands further back when the logo is bigger
const FLOAT = Math.max(21.5, LOGO.hy + 2.5), BACK = cl(LOGO.mr / 29, .6, 1.5), THICK = cl(LOGO.stroke * .75, .7, 1.9);
export const fingers = 13;
/** Everything in the air at time t: falling drops, then beads thrown off each crown. [x, y, z, radius, ink] */
export const beads = (t) => { const o = []; DROPS.forEach(([x, y, T, r], i) => { const a = t - T; if (a > -FALL && a < .05) { const u = (a + FALL) / FALL; o.push([x, y, mix(26, 0, .35 * u + .65 * u * u), r, i]); } if (a > .1 && a < 1.5) for (let k = 0; k < fingers; k++) if (rnd(i, k) > .3) { const g = (k + .5) / fingers * 2 * Math.PI + i, v = 3.6 + 2.6 * rnd(k, i + 3), b = a - .1 - .1 * rnd(k, i + 5), z = 1.5 + (6.5 + 4 * rnd(k, i + 7)) * b - 11.5 * b * b, d = 1.7 + v * b; if (b > 0 && z > -.3) o.push([x + Math.cos(g) * d, y + Math.sin(g) * d, z, (.13 + .17 * rnd(k, i + 9)) * at(b, 0, .12), i]); } if (a > .62 && a < 1.42) { const b = a - .62, z = 2.4 + 6.2 * b - 11 * b * b; if (z > .2) o.push([x, y, z, .42 * at(b, 0, .1), i]); } }); if (t > LIFT + .4 && t < FORM + 1.6) for (let k = 0; k < 22; k++) { const u = cl((t - LIFT - .4 - 1.1 * rnd(k, 1)) / 1.3), v = at(t, FORM + .5 * rnd(k, 2), 1.0); if (u <= 0 || v >= 1) continue; const g = k * 2.4 + t * (.5 + .5 * rnd(k, 3)), R = mix(mix(4 + 9 * rnd(k, 4), 12.5 + 5 * rnd(k, 5), u), 4, v), z = mix(mix(.2, 21 + 15 * (rnd(k, 6) - .5), u * u * (3 - 2 * u)), 21.5, v); o.push([Math.cos(g) * R, Math.sin(g) * R, z, (.22 + .62 * rnd(k, 7) ** 2) * at(u, 0, .25) * (1 - v * .6), 6]); }
  if (t > LAND && t < LAND + .75) for (let k = 0; k < 34; k++) { const b = t - LAND, g = k / 34 * 2 * Math.PI + rnd(k, 8), v = 26 + 34 * rnd(k, 9), z = .3 + (7 + 13 * rnd(k, 10)) * b - 32 * b * b; if (z > .05) o.push([Math.cos(g) * (15 + v * b), Math.sin(g) * (17 + v * b), z, .28 + .75 * rnd(k, 11) ** 2, 6]); }
  return o.slice(0, 40); };
/** How far the inks spread into one lake, how much magnet, how much letter. */
export const spread = (t) => at(t, STIR - .2, 3), magnet = (t) => at(t, RISE, .9) * (1 - at(t, GATHER - .1, 1.0)), letter = () => 0, flat = () => 0;
/** The lake drains toward the middle: how far its edge has pulled in, from 0 to 1. */
export const drain = (t) => at(t, GATHER, 2.9);
export const world = (t) => t < WORLD || !FLOOD ? 400 : mix(92, -40, (1 - (1 - cl((t - WORLD) / .85)) ** 1.7));
/** The ink in the air: centre height, ball radius, spikes, how much it has become the letters, tilt (90 = standing up), half thickness, ripple. */
export const blob = (t) => { const fall = cl((t - DROP) / (LAND - DROP)), f3 = fall ** 2.6, sq = Math.exp(-Math.max(0, t - LAND) * 7), z = t < DROP ? mix(-11, mix(21.5, FLOAT, at(t, BURST, 2)), at(t, LIFT, 2.35)) + .5 * Math.sin(t * 1.7) * at(t, BURST, 1) * (1 - at(t, DROP - 1, 1)) : mix(FLOAT, .55, f3);
  return { z, r: 8.9 * mix(.72, 1, at(t, LIFT, 1.6)), sp: at(t, BURST, .55) * (1 - at(t, FORM + .1, 1.0)) * (1 + .35 * Math.exp(-Math.max(0, t - BURST - .3) * 3) * Math.sin((t - BURST) * 17)), let_: at(t, FORM, 1.75), tilt: t < DROP ? 90 : 90 * (1 - at(t, DROP + .1, LAND - DROP - .1)), h: t < LAND ? THICK * mix(1, .79, fall) : mix(.09, .5, sq), neck: 1 - at(t, LIFT + 1.55, .5), rip: at(t, RIPPLE - .2, .2) * (1 - at(t, RIPPLE + 1.35, .3)), wob: Math.exp(-Math.max(0, t - LIFT - 1.7) * 1.2) * at(t, LIFT + .6, .8), on: t > LIFT }; };
/** Hard cuts to each splash: [from, to, drop]. */
export const CUTS = [1, 2, 3, 4, 5].map((i) => [beat(i + 1), beat(i + 2), i]);
// camera: target x, y, z, azimuth, elevation, distance, focal length
const D2 = Math.PI / 180, END = [0, 0, 0, 270, 89.99, 3.1 * 32 / LOGO.fill, 3.1], KEYS = [[0, -3, -2, 1.9, -128, 13, 12.5, 2.1], [1.3, -3, -2, 1.7, -121, 15, 12, 2.1], [2.1, -1, 0, 1.2, -113, 22, 17, 2], [2.9, -1.5, 1.5, .8, -104, 29, 25, 1.9], [3.7, 0, -1, .4, -92, 38, 33, 1.9], [4.6, 0, -1, 0, -80, 47, 35, 1.9], [5.8, 0, 0, 0, -58, 52, 27, 1.9], [6.9, 0, 0, .8, -40, 30, 23, 1.8], [7.8, 0, 0, 2.6, -26, 13, 23, 1.6], [9.0, 0, 0, 2.6, -4, 14, 23, 1.6], [10.2, 0, 0, 4, 22, 11, 34, 1.6], [11.3, 0, 0, 10, 62, 5, 40, 1.7], [12.1, 0, 0, 19, 96, 0, 34, 1.75], [13.5, 0, 0, 21, 150, -8, 33, 1.75], [14.8, 0, 0, FLOAT - .5, 212, 3, 66 * BACK, 1.8], [16.0, 0, 0, FLOAT - .5, 246, 5, 68 * BACK, 1.85], [16.8, 0, 0, FLOAT - 2.5, 258, 12, 74 * BACK, 2.0], [17.75, ...END], [40, ...END]];
const key = (t) => { let i = 0; while (KEYS[i + 1][0] < t) i++; const [a, b] = [KEYS[i], KEYS[i + 1]], u = cl((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, k) => mix(v, b[k + 1], u)); }, GRID = Array.from({ length: LEN * 60 + 61 }, (_, i) => key(i / 60));
const smooth = GRID.map((_, i) => { const s = 60 * .34 * (i / 60 > 16.7 ? Math.max(.02, 1 - (i / 60 - 16.7) / 1.05) : 1), n = Math.ceil(s * 2.8), o = [0, 0, 0, 0, 0, 0, 0]; let k = 0; for (let j = -n; j <= n; j++) { const g = Math.exp(-.5 * (j / s) ** 2), v = GRID[cl(i + j, 0, GRID.length - 1)]; for (let c = 0; c < 7; c++) o[c] += v[c] * g; k += g; } return o.map((v) => v / k); });
const cut = (t, a, b, i) => { const u = (t - a) / (b - a), [x, y, , r] = DROPS[i], az = (-90 + [0, 40, -35, 25, 200, 88][i] + 16 * u) * D2, e = (9 + 5 * u) * D2, d = mix(12.5, 10.5, u), z = 1.7; return { p: [x + Math.cos(az) * Math.cos(e) * d, y + Math.sin(az) * Math.cos(e) * d, z + Math.sin(e) * d], y: az + Math.PI, pi: -e, r: 0, f: 1.9, d }; };
export const camera = (t) => { for (const [a, b, i] of CUTS) if (t >= a - 1e-6 && t < b - 1e-6) return cut(t, a, b, i); const f = cl(t * 60, 0, smooth.length - 1.001), i = Math.floor(f), [x, y, z, a, e, d, foc] = smooth[i].map((v, k) => mix(v, smooth[i + 1][k], f - i)), A = a * D2, E = e * D2; return { p: [x + Math.cos(A) * Math.cos(E) * d, y + Math.sin(A) * Math.cos(E) * d, z + Math.sin(E) * d], y: A + Math.PI, pi: -E, r: 0, f: foc * (1 + .07 * (t >= LAND ? Math.exp(-(t - LAND) * 7) : 0) + .035 * (t >= WORLD ? Math.exp(-(t - WORLD) * 7) : 0)), d: d }; };

/** For the checks: planned jumps, the two final hits, and the short cut. */
export const PLANNED = [...CUTS.flatMap((c) => c.slice(0, 2)), LAND, WORLD], HITS = [LAND, WORLD], IDENT = [14.1, 20.1];
/** What the score needs to know. */
export const cues = () => ({ len: LEN, bt: BEAT, bar0: BAR0, drops: DROPS.map((q) => [q[2], q[0], q[3]]), stir: STIR, black: BLACK, rise: RISE, gather: GATHER, lift: LIFT, burst: BURST, form: FORM, ripple: RIPPLE, drop: DROP, snap: LAND, world: WORLD });
