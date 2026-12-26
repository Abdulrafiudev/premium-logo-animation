// Cameras for films made with kit.js. Works in Node and in the browser.
import { LOGO } from "./data.mjs";
const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
/** The distance from which the logo, seen straight on with focal length f, has exactly its final size. */
export const home = (f = 3.1) => f * 32 / LOGO.fill;
/** Camera at `from`, looking at `to`. up: [0,1,0] for a logo that stands, [0,0,1] for one that lies on a table. f: focal length (1.2 wide, 3.1 normal, 7 long lens). blur: size of the lens opening. */
export const look = (from, to = [0, 0, 0], { up = [0, 1, 0], f = 3.1, roll = 0, focus, blur = 0 } = {}) => { const ez = unit(sub(to, from)); let ex = cross(ez, up); ex = unit(Math.hypot(...ex) < 1e-4 ? [1, 0, 0] : ex); let ey = cross(ex, ez); const c = Math.cos(roll), s = Math.sin(roll);
  return { C: from, ez, ex: ex.map((v, i) => v * c + ey[i] * s), ey: ey.map((v, i) => v * c - ex[i] * s), foc: f, fd: focus ?? Math.hypot(...sub(to, from)), ap: blur }; };

