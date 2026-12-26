// "Light": every colour of light, added together, makes white. Dark to light, about 24 seconds.
// 0.7 a light wakes / 1.7 the ride through the logo's strokes / 9.7 it floods white, camera rises / 13.2 a city of logo blocks
// / 18-21 up into the sky, the city is the logo / 21.2 hit one, solid logo / 21.7 hit two, daylight.
// Times in seconds. Picture and sound both read this file, so they cannot drift apart.
import { CFG, LOGO, FPS, cl, sm, mix, at, linear } from "../../engine/data.mjs"; export { cl, sm, mix, at };
export const TITLE = "Light", LEN = 24.5, TOTAL = LEN * FPS, DEPTH = 10;

// ---- the beat. It never changes speed; every cut and hit below sits on it.
export const BEAT = .5, BAR0 = 1.7;
export const IGNITE = .7, GO = 1.7, HIT = 9.7, CITY = 13.2, HIGH = 20.75, SNAP = 21.2, WORLD = 21.7;
/** Hard cuts on the beat during the ride: [from, to, kind]. "front" lets the lights charge at the lens, "above" looks straight down. */
export const CUTS = [[3.7, 4.2, "front"], [5.7, 6.2, "above"], [7.7, 8.2, "front"], [8.7, 9.2, "above"]];
/** For the checks: moments where the picture is meant to jump, and the two final hits. The ident is the short cut. */
export const PLANNED = [IGNITE, GO, ...CUTS.flatMap((c) => c.slice(0, 2)), HIT, SNAP, WORLD], HITS = [SNAP, WORLD], IDENT = [17.7, 23.7];

/** Six colours as light, each scaled to the same strength. */
export const COL = CFG.palette.map((h) => { const c = linear(h).map((v) => Math.max(v, .012)), m = .25 * c[0] + .55 * c[1] + .35 * c[2]; return c.map((v) => v / m * .62); });

// ---- the ride: the measured route, sampled every .05 units, rounded so the camera can take the corners
const raw = []; { let left = 0; const R = LOGO.route; for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = left; for (; s < l; s += .05) raw.push([mix(a[0], b[0], s / l), mix(a[1], b[1], s / l)]); left = s - l; } }
const soft = (P, sig) => { const n = Math.round(sig * 2.6 / .05), w = Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-.5 * ((i - n) * .05 / sig) ** 2)); return P.map((_, i) => { let x = 0, y = 0, k = 0; for (let j = -n; j <= n; j += 2) { const g = w[j + n], e = i + j, p = e < 0 ? [2 * P[0][0] - P[-e][0], 2 * P[0][1] - P[-e][1]] : e >= P.length ? [2 * P[P.length - 1][0] - P[2 * P.length - 2 - e][0], 2 * P[P.length - 1][1] - P[2 * P.length - 2 - e][1]] : P[e]; x += p[0] * g; y += p[1] * g; k += g; } return [x / k, y / k]; }); };
export const PATH = soft(raw, 1.5), S_END = (PATH.length - 1) * .05;
export const on = (P, s) => { const f = cl(s / .05, 0, P.length - 1.001), i = Math.floor(f), k = f - i; return [mix(P[i][0], P[i + 1][0], k), mix(P[i][1], P[i + 1][1], k)]; };
const yawRaw = PATH.map((_, i) => { const a = PATH[Math.max(0, i - 8)], b = PATH[Math.min(PATH.length - 1, i + 8)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }); for (let i = 1; i < yawRaw.length; i++) while (Math.abs(yawRaw[i] - yawRaw[i - 1]) > Math.PI) yawRaw[i] += Math.sign(yawRaw[i - 1] - yawRaw[i]) * 2 * Math.PI;
export const YAW = soft(yawRaw.map((v) => [v, 0]), 1.1), yaw = (s) => on(YAW, s)[0];
/** Distance travelled by the leading light. */
const RIDE = 6.6, S0 = 2.2, Z = S_END - 1.2, N0 = 2400, slow = (s) => { let m = 0; for (let k = -2; k <= 2; k++) m += Math.abs(yaw(s + k * 1.2 + 1.5) - yaw(s + k * 1.2 - 1.5)) / 5; return 1 + 1.9 * Math.min(1, m / 1.1); };
// brakes into corners, accelerates out of them
const TAB = (() => { const w = [0]; for (let i = 1; i <= N0; i++) { const s = mix(S0, Z, i / N0); w.push(w[i - 1] + slow(s - RIDE + 2.6) * (1 + 2.6 * Math.exp(-(s - S0) / 3.5))); } return w.map((v) => v / w[N0]); })();
export const lead = (t) => { const u = cl((t - GO) / (HIT - GO)); let a = 0, b = N0; while (b - a > 1) { const m = (a + b) >> 1; TAB[m] <= u ? a = m : b = m; } return mix(S0, Z, (a + (u - TAB[a]) / (TAB[b] - TAB[a])) / N0); };
const when = (s) => { let a = GO, b = HIT; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; lead(m) < s ? a = m : b = m; } return a; };
/** Where each colour drops in from above and joins the ride. */
export const JOIN = [null, .075, .195, .315, .41, .54].map((f, i) => { if (!f) return null; const s = f * S_END, p = on(PATH, s), y = yaw(s), d = i % 2 ? 12 : -12; return { s, t: when(s), from: [p[0] - Math.sin(y) * d, p[1] + Math.cos(y) * d, 26] }; });
const ROOM = cl(LOGO.routeWidth / 3, .25, 1.3);                  // narrow strokes keep the lights closer together
/** Position and strength of light i at time t. */
export const light = (i, t) => { const s = lead(t) - i * .55 + (i ? 0 : .5), p = on(PATH, s), y = yaw(s), k = i ? at(t, JOIN[i].t - .75, .85) : 1, wide = (i ? 1 : .25 + .75 * at(t, GO + 1.6, 1)) * 1.25 * ROOM, a = s * .3 + i * Math.PI / 3, n = Math.cos(a) * wide, h = -6.1 + Math.sin(a) * wide * .95; let q = [p[0] - Math.sin(y) * n, p[1] + Math.cos(y) * n, h]; if (i && k < 1) { const f = JOIN[i].from; q = [mix(f[0], q[0], k), mix(f[1], q[1], k), mix(f[2], q[2], k * k * (2 - k))]; } if (!i && t < GO) q[2] = -6.1 - .4 * Math.cos(t * 2.4) * (1 - at(t, GO - .6, .6)); const on1 = i ? at(t, JOIN[i].t - .75, .25) : at(t, IGNITE, .18) * (1 + 1.6 * Math.exp(-Math.max(0, t - IGNITE) * 5)); return [...q, on1 * (1 - at(t, HIT + .02, .12))]; };
/** The flood: how far white light has run back through the mark, and how full the channels are. */
export const flood = (t) => t < HIT ? -30 : (LOGO.gmax + 96) * cl((t - HIT) / 3.6) ** 1.2 - 3, level = (t) => -DEPTH * (1 - at(t, HIT + 1.5, 2.35)), glowUp = (t) => 1.7 + 3 * Math.exp(-Math.max(0, t - HIT) * 1.6);
export const world = () => -20;
/** The city: every block is the logo, PITCH apart. Seen from HIGH it is the logo again, GS times bigger, centred on GC (chosen so the first block lies inside the mark). Thin logos get a bigger city, so their strokes are still several blocks wide. */
export const PITCH = 96, GS = Math.round(150 * cl(2.6 / LOGO.stroke, 1, 2.4)), GC = LOGO.deep.map((v) => -v * GS);
const FAR = 3.1 * 32 / LOGO.fill * GS;                           // height at which the city fills exactly the logo's place in the final frame
// camera over the city: x, y, height, pitch in degrees, focal length, roll
const CK = [[13.2, 0, 0, 165.3, -90, 3.1, 0], [13.35, 0, 0, 165.3, -90, 3.1, 0], [14.75, 48, -330, 150, -25, 1.55, 0], [15.6, 48, -90, 42, -10, 1.15, .05], [16.5, 48, 480, 2, -1, .9, -.05], [17.4, 48, 1230, 14, 2, .85, .04], [18.0, 48, 1600, 150, -14, .95, 0], [18.8, -60, 1500, 1500, -66, 1.35, 0], [19.7, GC[0] * .8, GC[1] * .8 + 420, FAR * .306, -89, 2.2, 0], [21, ...GC, FAR, -90, 3.1, 0], [40, ...GC, FAR, -90, 3.1, 0]];
const ck = (t) => { let i = 0; while (i < CK.length - 2 && CK[i + 1][0] < t) i++; const [a, b] = [CK[i], CK[i + 1]], u = cl((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, k) => k === 2 ? mix(Math.log(v + 60), Math.log(b[3] + 60), u) : mix(v, b[k + 1], u)); };
const CG = Array.from({ length: 13 * 60 + 60 }, (_, i) => ck(CITY + i / 60)), CS = CG.map((_, i) => { const t = CITY + i / 60, s = 60 * .30 * Math.min(1, (t - CITY) / .5 + .02) * (t > 20.25 ? Math.max(.02, 1 - (t - 20.25) / .8) : 1), n = Math.ceil(s * 2.8), o = [0, 0, 0, 0, 0, 0]; let k = 0; for (let j = -n; j <= n; j++) { const g = Math.exp(-.5 * (j / s) ** 2), v = CG[cl(i + j, 0, CG.length - 1)]; for (let c = 0; c < 6; c++) o[c] += v[c] * g; k += g; } return o.map((v) => v / k); });
export const cityCam = (t) => { const f = cl((t - CITY) * 60, 0, CS.length - 1.001), i = Math.floor(f), [x, y, z, p, foc, r] = CS[i].map((v, k) => mix(v, CS[i + 1][k], f - i)), h = Math.exp(z) - 60; return { p: [x, y, h], y: Math.PI / 2, pi: p * Math.PI / 180, r, f: foc * (1 + .07 * (t >= SNAP ? Math.exp(-(t - SNAP) * 7) : 0) + .035 * (t >= WORLD ? Math.exp(-(t - WORLD) * 7) : 0)), d: p < -60 ? Math.max(h, 20) : 220 }; };
/** Camera: position, heading, pitch, roll, focal length, focus distance. */
const rideAt = (t) => { const back = mix(5.2, RIDE, at(t, GO, 2.5)), s = Math.max(0, lead(t) - back), p = on(PATH, s + .0), a = yaw(s + 2.6), b = yaw(s + 5) - yaw(s), sway = Math.sin(t * 1.3) * .25; const ride = { p: [p[0], p[1], -5.3 - 1.2 * (1 - at(t, 0, GO + .5)) + sway * .5 + 1.1 * at(t, GO + 4, 1.2) * (1 - at(t, HIT - 1.6, 1.4))], y: a, pi: -.06 + .03 * Math.sin(t * .9), r: -b * .15, f: mix(1.25, .82, at(t, GO, 1.6)), d: back + 1 };
  return ride; };
const GRID = Array.from({ length: Math.round((HIT + 1) * 120) }, (_, i) => rideAt(i / 120)), steady = (t, get, sig) => { let x = 0, k = 0; const c = t * 120; for (let j = Math.floor(c - sig * 300); j <= c + sig * 300; j++) { const g = Math.exp(-.5 * ((j - c) / 120 / sig) ** 2); x += get(GRID[cl(j, 0, GRID.length - 1)]) * g; k += g; } return x / k; };
const cutCam = (t, a, b, kind) => { const u = (t - a) / (b - a); if (kind === "front") { const s = Math.min(S_END - .5, lead(t) + mix(5.6, 2.6, u)), p = on(PATH, s); let y = 0; for (let k = -4; k <= 4; k++) y += yaw(s + k * .5 - 2) / 9; return { p: [p[0], p[1], -7.4 + .5 * u], y: y + Math.PI, pi: .10, r: .12 - .2 * u, f: .82, d: mix(5, 2.6, u) }; }
  const s = lead(t) - 2.2, p = on(PATH, s); return { p: [p[0], p[1], mix(4.5, 8, u)], y: yaw(lead(a) - 1) + mix(-.5, -.2, u), pi: -Math.PI / 2 + .001, r: 0, f: 1.05, d: mix(10.5, 14, u) }; };
export const camera = (t) => { if (t > CITY) return cityCam(t); for (const [a, b, k] of CUTS) if (t >= a - 1e-6 && t < b - 1e-6) return cutCam(t, a, b, k); const w = Math.min(t, HIT), ride = { p: [0, 1, 2].map((k) => steady(w, (g) => g.p[k], .09)), y: steady(w, (g) => g.y, .15), pi: steady(w, (g) => g.pi, .1), r: steady(w, (g) => g.r, .2), f: steady(w, (g) => g.f, .1), d: steady(w, (g) => g.d, .1) };
  const e = t - HIT + .05; if (e <= 0) return ride; const F = 3.1, D = F * 32 / .60, u = at(t, HIT - .05, 3.8), f = mix(ride.f, F, at(t, HIT + .9, 2.8)), v = at(t, HIT + .55, 2.7);
  return { p: [mix(ride.p[0], 0, v), mix(ride.p[1], 0, v), mix(ride.p[2], 0, at(t, HIT, .8)) + (D / F) * f * u], y: mix(ride.y, Math.PI / 2, at(t, HIT + .35, 3.2)), pi: mix(ride.pi, -Math.PI / 2, at(t, HIT + .1, 1.75)), r: ride.r * (1 - at(t, HIT, 1.5)), f, d: Math.max(6, (D / F) * f * u) }; };

/** What the score needs to know. */
export const cues = () => { const d = (f, t) => (f(t + .01) - f(t - .01)) / .02, n = Math.round(LEN * FPS) + 1, city = (t) => { const a = camera(t - .01).p, b = camera(t + .01).p; return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .02 / Math.max(60, b[2]); };
  return { len: LEN, bt: BEAT, bar0: BAR0, ignite: IGNITE, go: GO, hit: HIT, city: CITY, high: HIGH, snap: SNAP, world: WORLD, cuts: CUTS.map((c) => c.slice(0, 2)), joins: JOIN.slice(1).map((j) => j.t), speed: Array.from({ length: n }, (_, i) => i / 60 < HIT ? Math.max(0, d(lead, i / 60)) : 0), fly: Array.from({ length: n }, (_, i) => i / 60 > CITY + .1 && i / 60 < HIGH ? city(i / 60) : 0) }; };
