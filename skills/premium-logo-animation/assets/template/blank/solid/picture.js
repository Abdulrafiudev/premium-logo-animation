// WHAT, in 3D. An empty stage: the logo as a plain grey block in even light. It is meant to look unfinished.
// Decide the world first (light, place, material), then the camera. engine/kit.js explains every function used here.
import { solid, finish } from "../../engine/kit.js"; import { expose } from "../../engine/gl.js"; import * as T from "./time.mjs";

const scene = solid({
  bounds: [[-36, -36, -3], [36, 36, 3]], uniforms: "uniform float time;",
  glsl: `
vec2 map(vec3 p){ return vec2(slab(mark(p.xy), p.z, 1.5, .3), 1.); }          // PLACEHOLDER: the shapes, and how they move
Mat look(float id, vec3 p, vec3 n){ return matte(vec3(.5)); }                 // PLACEHOLDER: what they are made of
vec3 sky(vec3 d){ return vec3(.8); }                                          // PLACEHOLDER: where the light comes from
vec3 backdrop(vec2 u, vec3 d){ return vec3(.5); }                             // PLACEHOLDER: what is behind everything
` });

const last = finish({ uniforms: "uniform float arrive;", glsl: `
vec3 finish(vec2 u, vec3 light, vec3 glow){ return mix(srgb(light), plate(u), arrive); }   // PLACEHOLDER: a plain cut. How does this story turn into the logo?
` });

expose((i) => { const t = i / 60, shot = (t) => ({ ...T.camera(t), time: t });
  last(shot(t), { ...scene.shoot(i, { cuts: T.PLANNED, shot, samples: t >= T.ARRIVE - 1e-6 ? 1 : 0 }), arrive: t >= T.ARRIVE - 1e-6 ? 1 : 0 }); }, T.TOTAL);
