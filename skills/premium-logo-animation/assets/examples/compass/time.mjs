// "True North": the logo already contains a compass. Its dot is the pin, its arc is the dial, and the arc's two ends sit exactly
// north and south of the dot. A needle of light hunts, settles on north, and the logo locks. 11 seconds, 120 beats a minute.
import { LOGO, FPS, cl, mix, at } from "../../engine/data.mjs";
export const TITLE = "True North", LEN = 11, TOTAL = LEN * FPS;

// 1. The beat comes first. One tempo for the whole film; every cut and hit is a whole number of beats.
export const BEAT = .5, BAR0 = .5; const beat = (n) => BAR0 + n * BEAT;

// 2. The moments.
export const WIDE = beat(8), SNAP = beat(14), WORLD = beat(15);   // full view / hit one: solid logo / hit two: brand colours
/** The compass pin: the centre of the logo's dot, in logo units ("node film.mjs logo" prints it). */
export const PIN = [8.846, -4.423];
/** Shots before the full view: [from, to, look at, heading, distance, light angle] */
export const SHOTS = [[0, beat(4), [PIN[0], PIN[1], 2], 62, 21, -.9], [beat(4), beat(6), [-6, 1, 1.5], 140, 31, .2], [beat(6), WIDE, [PIN[0] + 3, 4, 2], 20, 19, 1.1]];
/** The needle: [beat, degrees clockwise from north]. It swings once a beat at the end, each swing smaller, like a real compass. */
const SWING = [[-1, 255], [1, 170], [3, 55], [4, 20], [6, -95], [8, 105], [10, -62], [11, 30], [12, -13], [13, 4], [13.5, 0]];
export const needle = (t) => { const n = (t - BAR0) / BEAT, i = SWING.findIndex((k) => k[0] > n); if (i < 1) return 0; const [a, x] = SWING[i - 1], [b, y] = SWING[i]; return mix(x, y, .5 - .5 * Math.cos(Math.PI * (n - a) / (b - a))) * Math.PI / 180; };

// 3. The camera. Orbit = where it looks, heading, pitch, distance, focal length. The logo lies flat, facing +z.
const RAD = Math.PI / 180, orbit = ([x, y, z], head, pitch, dist, f) => { const a = head * RAD, b = pitch * RAD; return { p: [x - Math.cos(a) * Math.cos(b) * dist, y - Math.sin(a) * Math.cos(b) * dist, z - Math.sin(b) * dist], y: a, pi: b, r: 0, f, d: dist }; };
const END = 3.1 * 32 / LOGO.fill;                                 // this distance with focal length 3.1 is exactly the final framing
export const camera = (t) => {
  const s = SHOTS.find(([a, b]) => t >= a - 1e-6 && t < b - 1e-6);
  if (s) { const [a, b, look, head, dist] = s, k = (t - a) / (b - a); return orbit(look, head + 10 * k * (b - a), mix(-27, -34, k), dist * mix(1.06, .95, k), 1.6); }
  const k = at(t, WIDE - .9, SNAP - WIDE + .9), punch = 1 + (t >= SNAP ? .06 * Math.exp(-(t - SNAP) * 7) : 0) + (t >= WORLD ? .035 * Math.exp(-(t - WORLD) * 7) : 0);
  const c = orbit([0, 0, 0], mix(48, 90, k), mix(-26, -90, k), mix(END * .5, END, k), mix(2.1, 3.1, k)); c.f *= punch; return c; };
/** Where the strip lights stand. They keep moving, so reflections always travel over the metal. */
export const lamps = (t) => { const s = SHOTS.find(([a, b]) => t >= a - 1e-6 && t < b - 1e-6); return s ? s[5] + (t - s[0]) * .75 : -1.5 + (t - WIDE) * .95; };

// 4. For the command line: planned jumps (anything else is reported as a fault), the two hits, and the short cut.
export const PLANNED = [...SHOTS.map((s) => s[1]), SNAP, WORLD], HITS = [SNAP, WORLD], IDENT = [beat(8), beat(20)];
/** What the score needs. */
export const cues = () => ({ len: LEN, bt: BEAT, bar0: BAR0, cuts: SHOTS.map((s) => s[1]), wide: WIDE, snap: SNAP, world: WORLD, swings: SWING.map((k) => k[0]).filter((n) => n >= 1 && n < 14 && n % 1 === 0).map(beat) });
