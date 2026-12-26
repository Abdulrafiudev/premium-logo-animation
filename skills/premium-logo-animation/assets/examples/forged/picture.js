// "Forged", the picture. Rays leave the camera, bounce off the metal and the glass floor, and end in the studio lights.
// Written to be read and changed: replace the scene with your own idea and keep the rest.
import * as G from "../../engine/gl.js";
import * as T from "./time.mjs";
import { CFG, LOGO, linear, cl, at } from "../../engine/data.mjs";
const { W, H, SPP, program, pass, DIST, PLATE, LIB } = G;
const vec3 = (c) => `vec3(${c.map((v) => v.toFixed(3)).join()})`;

// Two of the three lights take the brand's colours, brightened. A black, white or grey logo gets the first palette colours instead.
const vivid = (h) => { const c = linear(h), m = Math.max(...c, .001); return (m - Math.min(...c)) / m > .35 ? c.map((v) => v / m * .8 + .2) : null; };
const GELS = [...LOGO.colors, LOGO.silhouette, ...CFG.palette].map(vivid).filter(Boolean).map(vec3), METAL = vec3(CFG.metal || [.93, .92, .90]);

// ---------------------------------------------------------------- the scene
const SCENE = program(`//MRT
${LIB}
uniform sampler2D F;                       // the logo's distance field
uniform vec3 C, ex, ey, ez;                // camera: place, right, up, forward
uniform vec2 J;                            // sub-pixel offset of this sample
uniform float foc, fd, ap, lamp, swell;    // focal length, focus distance, lens opening, angle of the lights, build-up before hit one
uniform int fr;
const float THICK = clamp(STROKE*.8, .8, 2.6), BEV = min(THICK*.35, STROKE*.35);
const float TOP = THICK + .01, LOW = BOXED ? -THICK-3. : -THICK, FLOOR = LOW;

// Distance to the mark in 2D, also correct outside the measured area.
float mark(vec2 p){
  vec2 c = clamp(p, -33.8, 33.8); float d = textureLod(F, c/68.+.5, 0.).r, e = length(p-c);
  return e > 0. ? length(vec2(max(d, 0.), e)) : d; }

// A flat shape given thickness (h is half of it) and rounded edges (r).
float slab(float d, float z, float h, float r){
  vec2 e = vec2(d+r, abs(z)-h+r); return min(max(e.x, e.y), 0.) + length(max(e, 0.)) - r; }

// The solid logo. A container becomes a plate of black glass underneath the mark.
float solid(vec3 p, float m){
  float d = slab(m, p.z, THICK, BEV);
  if (BOXED) d = min(d, slab(sdTile(p.xy), p.z+THICK+1.5, 1.4, .5));
  return d; }
float map(vec3 p){ return solid(p, mark(p.xy)); }

// Direction of the surface. The logo is read four times and averaged, so rounded edges reflect as smooth curves.
float fine(vec3 p){ const vec2 o = vec2(.025, -.025); return solid(p, .25*(mark(p.xy+o.xx)+mark(p.xy+o.xy)+mark(p.xy+o.yx)+mark(p.xy+o.yy))); }
vec3 normal(vec3 p){ const vec2 e = vec2(.08, -.08); return normalize(e.xyy*fine(p+e.xyy) + e.yyx*fine(p+e.yyx) + e.yxy*fine(p+e.yxy) + e.xxx*fine(p+e.xxx)); }

// Walks along the ray in safe steps, only between the two planes that contain the logo. Returns the distance, or -1.
float march(vec3 p, vec3 d){
  vec2 z = (vec2(LOW, TOP)-p.z) / (abs(d.z) < 1e-5 ? 1e-5 : d.z);
  float s = max(0., min(z.x, z.y)), end = min(400., max(z.x, z.y));
  for (int i = 0; i < 110; i++) {
    if (s >= end) return -1.;
    float g = map(p+d*s); if (g < .003) return s;
    s += max(g*.9, .004); }
  return -1.; }

// The studio, as seen in reflections. Design this first: polished things look like whatever surrounds them.
vec3 studio(vec3 d){
  float a = atan(d.y, d.x); vec3 strips = vec3(0);
  for (int i = 0; i < 3; i++) {                                                        // three tall lights that circle the logo
    float u = abs(mod(a-lamp-float(i)*2.0944+PI, 2.*PI)-PI), w = i == 0 ? .17 : .12;
    vec3 c = i == 0 ? vec3(1., .98, .95) : i == 1 ? ${GELS[0]}*1.3 : ${GELS[1] || GELS[0]}*1.3;
    strips += c * smoothstep(w, w*.5, u); }
  strips *= smoothstep(-.05, .12, d.z) * smoothstep(.97, .80, d.z);
  if (d.z <= 0.) return vec3(.022, .025, .034) + strips*5.5;
  vec2 q = d.xy/max(d.z, .05) - vec2(cos(lamp*.7), sin(lamp*.7))*.55;                  // overhead: a soft panel and a gentle gradient
  float panel = smoothstep(.34, .20, abs(q.x*.8+q.y*.6)) * smoothstep(.55, .95, d.z);
  float sky = smoothstep(-.9, 1.1, dot(q, vec2(.6, .8))) * smoothstep(.2, 1., d.z);
  return vec3(.022, .025, .034) + strips*5.5 + vec3(.95, .97, 1.)*(panel*1.5 + sky*.34)
       + vec3(1., .99, .97) * swell * smoothstep(.70, 1., d.z); }

void main(){
  seed(ivec2(gl_FragCoord.xy), fr+1);
  vec2 uv = (gl_FragCoord.xy+J-.5*vec2(${W}, ${H})) / ${H / 2}.;
  vec3 d = normalize(ex*uv.x + ey*uv.y + ez*foc);
  float a = 2.*PI*rnd0(), r = sqrt(rnd0())*ap;                                         // lens blur: start from a random point on the lens
  vec3 focus = C + d*fd/dot(d, ez), p = C + (ex*cos(a)+ey*sin(a))*r; d = normalize(focus-p);

  vec3 col = vec3(0), T = vec3(1);                                                     // light collected, and how much the next bounce counts
  vec4 first = vec4(0, 0, 1, 7.);                                                      // direction and log distance of the first surface, for the denoiser
  for (int b = 0; b < 4; b++) {
    float s = march(p, d); bool glass = false;
    if (s < 0. && d.z < -1e-4) { s = (FLOOR-p.z)/d.z; glass = s > 0.; if (!glass) s = -1.; }
    if (s < 0.) { col += T * (b == 0 ? vec3(0) : studio(d)); break; }
    vec3 x = p+d*s, n = glass ? vec3(0, 0, 1) : normal(x);
    if (BOXED && x.z < -THICK-.05) glass = true;                                       // the container is glass too
    if (b == 0) first = vec4(n, log(s));
    float rough = glass ? (x.z > FLOOR+.01 ? .10 : .26) : .16;
    vec3 shine = glass ? vec3(x.z > FLOOR+.01 ? .06 : .035) : ${METAL};
    if (!glass && n.z > .9) n = normalize(n + vec3((vno(x.xy*vec2(1.5, 38.))-.5)*.05, (vno(x.xy*vec2(1.2, 44.)+7.)-.5)*.09, 0.));   // brushed top, mirror edges
    // pick the next direction: a mirror reflection, spread by the roughness
    float q = rnd0(), t = 2.*PI*rnd0(), al = rough*rough, ct = sqrt((1.-q)/(1.+(al*al-1.)*q)), st = sqrt(1.-ct*ct);
    vec3 m = basis(n) * vec3(cos(t)*st, sin(t)*st, ct);
    T *= shine + (1.-shine) * pow(1.-max(dot(-d, m), 0.), 5.);
    if (b == 0 && glass) T *= exp(-max(s-fd*1.5, 0.)/(fd*.9)) * (1.-.28*swell);         // the floor fades into the dark, so it has no visible end
    d = reflect(d, m); if (dot(d, n) <= 0.) break; p = x+n*.02; }
  col = min(col, vec3(9.)); if (any(isnan(col))) col = vec3(0);
  // Three layers. o: sharp light, such as a lamp seen directly. o1: everything that needs denoising, with its squared brightness. o2: the first surface.
  o = vec4(0, 0, 0, 1); o1 = vec4(col, pow(dot(col, vec3(.3333)), 2.)); o2 = first; }`);

// ---------------------------------------------------------------- finishing: glow, film curve, grain, and the flat ending
const FINISH = program(`${LIB}
uniform sampler2D A, B, F, PL; uniform vec3 C, ex, ey, ez; uniform float foc, flat1, glow, day, fade, fi;
vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
void main(){
  vec2 u = gl_FragCoord.xy/vec2(${W}, ${H}), c = u-.5;
  vec3 x = (texture(A, u).rgb + texture(B, u).rgb*.07) * fade * (1.-.7*dot(c, c));
  x = pow(film(x*1.05), vec3(1./2.2));
  if (flat1 > .5) {
    vec2 uv = (gl_FragCoord.xy-.5*vec2(${W}, ${H})) / ${H / 2}.; vec3 d = ex*uv.x + ey*uv.y + ez*foc;
    vec2 q = C.xy - d.xy*C.z/d.z;                                                      // where this pixel is on the logo
    float px = C.z/foc/${H / 2}., e = textureLod(F, clamp(q/68.+.5, .002, .998), 0.).r + max(0., length(max(abs(q)-33.8, 0.)));
    float m = clamp(.5-e/px, 0., 1.);
    // hit one: solid white, with a burst of glow
    x = vec3(m) + glow*(1.-m)*(.75*exp(-max(e, 0.)/2.2) + .35*exp(-max(e, 0.)/15.));
    // hit two: the studio light passes over once more, and what it has passed is daylight. The plate is the original logo file.
    x = mix(x, texture(PL, plateUv(q)).rgb, smoothstep(0., 1., (day - dot(q, vec2(.88, -.47)))/34.)); }
  seed(ivec2(gl_FragCoord.xy), int(fi)); x += (rnd0()+rnd0()-1.)*mix(.012, .003, flat1);
  o = vec4(x, 1); }`);

// ---------------------------------------------------------------- one frame
const ACC = G.layers(), EDGE = 32 / LOGO.fill * 1.1;                                   // how far the picture reaches from its centre, in logo units
const REACH = EDGE * (.88 * Math.max(1, W / H) + .47);
const draw = async (i) => {
  const t0 = i / 60, flat1 = t0 >= T.SNAP - 1e-6 ? 1 : 0, n = flat1 ? 1 : SPP; G.wipe(ACC);
  for (let k = 0; k < n; k++) {                                                        // many samples spread over the shutter time: this is the motion blur
    const next = T.PLANNED.find((c) => c > t0 + 1e-6) ?? 1e9, t = Math.min(t0 + G.shutter(k) / 60 * .6, next - 1e-4);   // which must not reach across a cut
    pass(SCENE, ACC, { F: DIST, ...G.rig(T.camera(t)), J: G.jitter(k), ap: t < T.WIDE ? .16 : .05, lamp: T.lamps(t), swell: 2.4 * at(t, T.SNAP - 1.5, 1.5) ** 2, fr: { i: (i * 61 + k) % 65536 } }, true);
    if (k % 6 === 5) G.settle(); }
  const A = G.clean(ACC, n, 3), B = G.bloom(A), d = cl((t0 - T.WORLD + 2 / 60) / .5);
  pass(FINISH, null, { A, B, F: DIST, PL: PLATE, ...G.rig(T.camera(t0)), flat1, glow: Math.exp(-Math.max(0, t0 - T.SNAP) * 5.5), day: t0 < T.WORLD - 1e-6 ? -1e4 : -REACH + (2 * REACH + 34) * (1 - (1 - d) ** 2), fade: Math.min(1, (t0 + .05) / .5), fi: i });
  G.settle(); };
G.expose(draw, T.TOTAL);
