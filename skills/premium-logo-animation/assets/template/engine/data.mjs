// What the logo step measured, the project's settings, and the easing helpers. Works in Node and in the browser.
const node = typeof process !== "undefined" && process.versions?.node;
export const FILM = node ? globalThis.FILM : new URLSearchParams(location.search).get("film");
const read = async (p) => node
  ? JSON.parse((await import("fs")).readFileSync(new URL("../" + p, import.meta.url), "utf8"))
  : (await fetch("/" + p)).json();
const all = await read("film.config.json");
/** Settings for this film: the shared ones, with this film's own on top. */
export const CFG = { ...all, ...(all.films?.[FILM] || {}) };
/** Measurements of the logo, in "logo units": centred on 0,0, y up. See references/engine.md. */
export const LOGO = await read(`build/${FILM}/logo.json`);

export const FPS = 60;
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Smooth start and stop. */
export const sm = (x) => { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const mix = (a, b, k) => a + (b - a) * k;
/** 0 before time a, 1 after a+d, eased between. */
export const at = (t, a, d) => sm((t - a) / d);
/** Repeatable random number from two seeds. Never use Math.random in a film: pieces rendered separately must match. */
export const rnd = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
/** "#rrggbb" to linear light. */
export const linear = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
/** Snap a time to the nearest video frame. */
export const frame = (t) => Math.round(t * FPS) / FPS;
