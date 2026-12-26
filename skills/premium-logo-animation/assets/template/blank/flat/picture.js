// WHAT, as graphics. An empty page: the logo as a plain grey shape. It is meant to look unfinished.
// Think like a poster designer: a few big shapes, few colours, strong timing. engine/kit.js explains every function used here.
import { flat, finish } from "../../engine/kit.js"; import { expose } from "../../engine/gl.js"; import * as T from "./time.mjs";

const page = flat({ uniforms: "uniform float time;", glsl: `
vec3 paint(vec2 q){ return mix(vec3(.5), vec3(.2), fill(mark(q))); }          // PLACEHOLDER: the shapes, their colours, and how they move
` });

const last = finish({ uniforms: "uniform float arrive;", glsl: `
vec3 finish(vec2 u, vec3 light, vec3 glow){ return mix(srgb(light), plate(u), arrive); }   // PLACEHOLDER: a plain cut. How does this story turn into the logo?
` });

expose((i) => { const t = i / 60, shot = (t) => ({ ...T.view(t), time: t });
  last({}, { ...page.shoot(i, { cuts: T.PLANNED, shot, samples: t >= T.ARRIVE - 1e-6 ? 1 : 0 }), arrive: t >= T.ARRIVE - 1e-6 ? 1 : 0 }); }, T.TOTAL);
