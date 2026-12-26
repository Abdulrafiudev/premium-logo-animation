// "Forged": the logo as a block of polished metal in a dark studio. 11 seconds.
// Copy this folder to begin a film of your own: three files, time.mjs (when), picture.js (what), score.py (sound).
// This file is the single source of truth for timing. Picture and sound both read it, so they cannot drift apart.
import { LOGO, FPS, cl, mix, at } from "../../engine/data.mjs";
export const TITLE = "Forged", LEN = 11, TOTAL = LEN * FPS;

// 1. The beat comes first. One tempo for the whole film; every cut and hit is a whole number of beats.
export const BEAT = .5, BAR0 = .5; const beat = (n) => BAR0 + n * BEAT;

// 2. The moments.
export const WIDE = beat(8), SNAP = beat(14), WORLD = beat(15);   // full view / hit one: solid logo / hit two: brand colours
/** Shots before the full view: [from, to, place along the route 0..1, heading in degrees, distance, light angle] */
export const SHOTS = [[0, beat(4), .12, 35, 17, -.9], [beat(4), beat(6), .62, 150, 21, .2], [beat(6), beat(7), .9, 80, 15, 1.1], [beat(7), WIDE, .36, 215, 24, 2.0]];

// 3. The camera. Orbit = where it looks, heading, pitch, distance, focal length. The logo lies flat, facing +z.
const RAD = Math.PI / 180, orbit = ([x, y, z], head, pitch, dist, f) => { const a = head * RAD, b = pitch * RAD; return { p: [x - Math.cos(a) * Math.cos(b) * dist, y - Math.sin(a) * Math.cos(b) * dist, z - Math.sin(b) * dist], y: a, pi: b, r: 0, f, d: dist }; };
const along = (u) => { const R = LOGO.route, f = cl(u) * (R.length - 1), i = Math.min(R.length - 2, Math.floor(f)); return [mix(R[i][0], R[i + 1][0], f - i), mix(R[i][1], R[i + 1][1], f - i), 1.5]; };
const END = 3.1 * 32 / LOGO.fill;                                 // this distance with focal length 3.1 is exactly the final framing
export const camera = (t) => {
  const s = SHOTS.find(([a, b]) => t >= a - 1e-6 && t < b - 1e-6);
  if (s) { const [a, b, u, head, dist] = s, k = (t - a) / (b - a); return orbit(along(u + .07 * k * (b - a)), head + 9 * k * (b - a), mix(-24, -31, k), dist * mix(1.08, .94, k) * cl(Math.max(LOGO.stroke, LOGO.routeWidth) / 3, .6, 1.5), 1.6); }
  const k = at(t, WIDE - .9, SNAP - WIDE + .9), punch = 1 + (t >= SNAP ? .06 * Math.exp(-(t - SNAP) * 7) : 0) + (t >= WORLD ? .035 * Math.exp(-(t - WORLD) * 7) : 0);
  const c = orbit([0, 0, 0], mix(48, 90, k), mix(-26, -90, k), mix(END * .44, END, k), mix(2.1, 3.1, k)); c.f *= punch; return c; };
/** Where the strip lights stand. They keep moving, so reflections always travel over the metal. */
export const lamps = (t) => { const s = SHOTS.find(([a, b]) => t >= a - 1e-6 && t < b - 1e-6); return s ? s[5] + (t - s[0]) * .75 : -1.5 + (t - WIDE) * .95; };

// 4. For the command line: planned jumps (anything else is reported as a fault), the two hits, and the short cut.
export const PLANNED = [...SHOTS.map((s) => s[1]), SNAP, WORLD], HITS = [SNAP, WORLD], IDENT = [beat(8), beat(20)];
/** What the score needs. */
export const cues = () => ({ len: LEN, bt: BEAT, bar0: BAR0, cuts: SHOTS.map((s) => s[1]), wide: WIDE, snap: SNAP, world: WORLD });
