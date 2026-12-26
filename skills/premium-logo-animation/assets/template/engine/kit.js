// Building blocks for a film of your own. You describe a world (shapes, materials, light); the kit renders it.
//   solid({...})  a path-traced 3D scene: real light, reflections, glass, daylight shadows
//   flat({...})   2D graphics: shapes, colour fields, layered paper, print. Same timing, motion blur and ending
// Both return { shoot(frame, {...}) } which gives A (the finished light) and B (a soft glow of it) to use in your last pass.
import * as G from "./gl.js";
import { LOGO } from "./data.mjs"; export { look, home } from "./view.mjs";
const { W, H, SPP, LIB, program, pass } = G, unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const num = (v) => Number(v).toFixed(5), v3 = (a) => `vec3(${a.map(num).join()})`;

/** GLSL for both kinds: the logo as a shape, common shapes, and easing. Logo units; negative distance = inside. */
export const SHAPES = `${LIB}
uniform sampler2D F, PARTS, PLATE; float SOFT = 0.;
float field(vec2 p){ vec2 c=clamp(p,-33.8,33.8); float d=textureLod(F,c/68.+.5,0.).r,e=length(p-c); return e>0.?length(vec2(max(d,0.),e)):d; }
// distance to the logo's mark. Normals read it softened, so rounded edges reflect smoothly
float mark(vec2 p){ if(SOFT<=0.) return field(p); vec2 o=vec2(SOFT,-SOFT); return .25*(field(p+o.xx)+field(p+o.xy)+field(p+o.yx)+field(p+o.yy)); }
// which separate part of the logo is nearest: 0., 1., 2. from left to right
float part(vec2 p){ return textureLod(PARTS,clamp(p/68.+.5,.001,.999),0.).r; }
// distance to one part only. Exact inside and close to it; far away it is the distance to that part's box
vec2 PAT(int i){ ${LOGO.pieces.slice(0, 24).map((q, i) => `if(i==${i}) return vec2(${num(q.at[0])},${num(q.at[1])});`).join(" ")} return vec2(0); }
vec2 PSZ(int i){ ${LOGO.pieces.slice(0, 24).map((q, i) => `if(i==${i}) return vec2(${num(q.size[0] / 2)},${num(q.size[1] / 2)});`).join(" ")} return vec2(${num(LOGO.hx)},${num(LOGO.hy)}); }
float box2(vec2 p, vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
float only(vec2 p, int i){ float b=box2(p-PAT(i),PSZ(i)); if(b>1.5) return b; return abs(part(p)-float(i))<.5?mark(p):max(b,.35); }
// the logo's own colour at a point, in linear light. Only meaningful on the mark or its container
vec3 brand(vec2 p){ return pow(textureLod(PLATE,plateUv(p),0.).rgb,vec3(2.2)); }
float box3(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float ball(vec3 p, float r){ return length(p)-r; }
float rod(vec3 p, vec3 a, vec3 b, float r){ vec3 q=p-a,k=b-a; return length(q-k*clamp(dot(q,k)/dot(k,k),0.,1.))-r; }
float ring(vec3 p, float R, float r){ return length(vec2(length(p.xy)-R,p.z))-r; }
float seg(vec2 p, vec2 a, vec2 b, float r){ vec2 q=p-a,k=b-a; return length(q-k*clamp(dot(q,k)/dot(k,k),0.,1.))-r; }
// a flat shape (distance d) given half thickness h, centred on height z, with rounded edges r
float slab(float d, float z, float h, float r){ vec2 e=vec2(d+r,abs(z)-h+r); return min(max(e.x,e.y),0.)+length(max(e,0.))-r; }
float melt(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }   // joins two shapes like soft clay
mat2 turn(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vno(p); p=p*2.03+17.; a*=.5; } return s/.9375; }
float ease(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
vec3 filmic(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 srgb(vec3 x){ return pow(max(x,0.),vec3(1./2.2)); }
`;
const TEX = { F: G.DIST, PARTS: G.PARTS, PLATE: G.PLATE };

/** Collects one frame's samples over the shutter time and never across a cut. */
const collect = (i, { cuts = [], shutter = .6, samples = SPP }, one) => { const t0 = i / 60, next = cuts.find((c) => c > t0 + 1e-6) ?? 1e9; for (let k = 0; k < samples; k++) { one(Math.min(t0 + G.shutter(k) / 60 * shutter, next - 1e-4), k); G.settle(); } };   // one pass at a time: a long queue makes the system reset the graphics card

// ---------------------------------------------------------------- 3D
/**
 * glsl: your world. Write these functions (SHAPES above is available):
 *   vec2 map(vec3 p)                    distance to the nearest surface, and a number that names its material
 *   Mat look(float id, vec3 p, vec3 n)  the material: matte(c) satin(c,rough) gloss(c) metal(c,rough) glass(c,rough) glow(c). Choose between materials with if, not ? :
 *   vec3 sky(vec3 d)                    the light arriving from direction d. This decides the mood more than anything else
 *   vec3 backdrop(vec2 u, vec3 d)       what the camera sees where there is nothing. u = 0..1 across the frame
 *   vec3 lamp(int i, vec3 p, out vec3 L) only with lamps: 1 or more. Light number i as it reaches point p; L is the direction towards it.
 *                                       Make it depend on p for a moving line, a spot, or light that falls on one part of the logo only
 * planes: endless flat surfaces as [nx, ny, nz, height]; plane 0 has material -1, the next -2, and so on
 * bounds: a box [low, high] that contains everything in map(). Smaller is faster. step: lower it (.5) if blended or bent shapes show holes. steps: raise it (400) if surfaces seen almost edge-on show dark strips
 */
export const solid = ({ glsl, uniforms = "", planes = [], bounds = [[-60, -60, -20], [60, 60, 20]], bounces = 5, lamps = 0, step = .9, steps = 220, near = .06, denoise = 3.4 }) => {
  const P = program(`//MRT
${SHAPES}
uniform vec3 C,ex,ey,ez,sun,sunLight; uniform vec2 J; uniform float foc,fd,ap,sunSize; uniform int fr;
${uniforms}
struct Mat { vec3 color; float metal, rough, coat, glass; vec3 glow; };
Mat matte(vec3 c){ return Mat(c,0.,1.,0.,0.,vec3(0)); }                       // paper, plaster, clay, stone
Mat satin(vec3 c,float r){ return Mat(c,0.,r,1.,0.,vec3(0)); }                // painted wood, plastic, ceramic, skin of a fruit
Mat gloss(vec3 c){ return Mat(c,0.,.04,1.,0.,vec3(0)); }                      // lacquer, wet paint, enamel
Mat metal(vec3 c,float r){ return Mat(c,1.,r,0.,0.,vec3(0)); }
Mat glass(vec3 c,float r){ return Mat(c,0.,r,1.,1.,vec3(0)); }                // c tints the light by the thickness it passes
Mat glow(vec3 c){ return Mat(vec3(0),0.,1.,0.,0.,c); }                        // a lamp: 4 is soft, 11 a filament
${glsl}
const vec3 LO=${v3(bounds[0])}, HI=${v3(bounds[1])}; const int NP=${planes.length};
vec4 PL(int i){ ${planes.map((q, i) => `if(i==${i}) return vec4(${q.map(num).join()});`).join(" ")} return vec4(0,0,1,-1e6); }
float trace(vec3 p,vec3 d,float side,out float id,out vec3 n){ id=0.; n=vec3(0,0,1); float best=1e9;
  if(side>0.) for(int i=0;i<NP;i++){ vec4 q=PL(i); float k=dot(d,q.xyz),s=(q.w-dot(p,q.xyz))/k; if(k<-1e-5&&s>1e-3&&s<best){ best=s; id=-1.-float(i); n=q.xyz; } }
  vec3 iv=1./(d+vec3(equal(d,vec3(0)))*1e-7),a=(LO-p)*iv,b=(HI-p)*iv,lo=min(a,b),hi=max(a,b); float s=max(0.,max(lo.x,max(lo.y,lo.z))),e=min(best,min(hi.x,min(hi.y,hi.z)));
  for(int i=0;i<${steps};i++){ if(s>=e) break; vec2 m=map(p+d*s); float g=m.x*side; if(g<.003+.00002*s){ id=m.y; vec3 x=p+d*s; const vec2 h=vec2(${num(near)},-${num(near)}); SOFT=.025; n=normalize(h.xyy*map(x+h.xyy).x+h.yyx*map(x+h.yyx).x+h.yxy*map(x+h.yxy).x+h.xxx*map(x+h.xxx).x)*side; SOFT=0.; return s; } s+=max(g*${num(step)},.004); }
  return best<1e8?best:-1.; }
bool clear_(vec3 p,vec3 d){ float id; vec3 n; float s=trace(p,d,1.,id,n); return s<0.; }
vec3 cone(vec3 a,float w){ float r=sqrt(rnd0())*w,t=2.*PI*rnd0(); return normalize(a+basis(a)*vec3(cos(t)*r,sin(t)*r,0)); }
vec3 facet(vec3 n,float r){ float q=rnd0(),t=2.*PI*rnd0(),al=max(r*r,1e-4),c=sqrt((1.-q)/(1.+(al*al-1.)*q)),s=sqrt(max(1.-c*c,0.)); return basis(n)*vec3(cos(t)*s,sin(t)*s,c); }
void main(){ seed(ivec2(gl_FragCoord.xy),fr+1); vec2 u=(gl_FragCoord.xy+J)/vec2(${W},${H}),uv=(gl_FragCoord.xy+J-.5*vec2(${W},${H}))/${H / 2}.; vec3 d=normalize(ex*uv.x+ey*uv.y+ez*foc);
  float a=2.*PI*rnd0(),r=sqrt(rnd0())*ap; vec3 at_=C+d*fd/dot(d,ez),p=C+(ex*cos(a)+ey*sin(a))*r; d=normalize(at_-p);
  vec3 col=vec3(0),lit=vec3(0),T=vec3(1); vec4 first=vec4(-d,9.); float side=1.; bool mirror=false;
  for(int b=0;b<${bounces};b++){ float id; vec3 n; float s=trace(p,d,side,id,n);
    if(s<0.){ if(b==0) lit=backdrop(u,d); else { col+=T*sky(d); if(mirror&&sunSize>0.&&dot(d,sun)>cos(sunSize)) col+=T*min(sunLight/(sunSize*sunSize),vec3(40.)); } break; }
    vec3 x=p+d*s; Mat m=look(id,x,n); if(b==0) first=vec4(n,log(s)); if(side<0.) T*=pow(max(m.color,vec3(.002)),vec3(s*.12));
    if(dot(m.glow,vec3(1))>0.){ if(b==0) lit=m.glow; else col+=T*m.glow; break; }
    vec3 h=facet(n,m.rough); float c=max(dot(-d,h),0.),f=pow(1.-c,5.);
    if(m.metal>.5){ T*=m.color+(1.-m.color)*f; d=reflect(d,h); if(dot(d,n)<=0.) break; p=x+n*.02; mirror=true; continue; }
    if(m.glass>.5){ float k=side>0.?1./1.5:1.5; vec3 q=refract(d,h,k); float fr0=.04+.96*pow(1.-(side>0.?c:abs(dot(q,h))),5.); if(dot(q,q)<.5||rnd0()<fr0){ d=reflect(d,h); p=x+n*.02; } else { d=q; p=x-n*.03; side=-side; } mirror=true; continue; }
    float F=m.coat*(.04+.96*f*(1.-m.rough*.7)); if(rnd0()<F){ d=reflect(d,h); if(dot(d,n)<=0.) break; p=x+n*.02; mirror=true; continue; }
    T*=m.color; p=x+n*.03; mirror=false;
    if(dot(sunLight,vec3(1))>0.){ vec3 L=cone(sun,sunSize); float g=dot(L,n); if(g>0.&&clear_(p,L)) col+=T*sunLight*g; }${lamps ? `
    for(int i=0;i<${lamps};i++){ vec3 L=n,E=lamp(i,x,L); L=normalize(L); float g=dot(L,n); if(g>0.&&dot(E,vec3(1))>.001&&clear_(p,L)) col+=T*E*g; }` : ""}
    float t=2.*PI*rnd0(),q=rnd0(); d=basis(n)*vec3(cos(t)*sqrt(q),sin(t)*sqrt(q),sqrt(1.-q)); }
  col=min(col,vec3(9.)); if(any(isnan(col))) col=vec3(0); if(any(isnan(lit))) lit=vec3(0);
  o=vec4(lit,1); o1=vec4(col,pow(dot(col,vec3(.3333)),2.)); o2=first; }`);
  const ACC = G.layers();
  /** opt.shot(t) returns the camera (from look()), your uniforms, and optionally sun (direction towards it), sunLight (colour), sunSize (.01 hard shadows, .15 hazy). */
  return { shoot(i, opt) { const n = opt.samples || SPP; G.wipe(ACC); collect(i, { ...opt, samples: n }, (t, k) => { const u = opt.shot(t); pass(P, ACC, { sun: [0, 0, 1], sunLight: [0, 0, 0], sunSize: .02, ap: 0, ...TEX, ...u, ...(u.sun ? { sun: unit(u.sun) } : {}), J: G.jitter(k), fr: { i: (i * 61 + k) % 65536 } }, true); }); const A = G.clean(ACC, n, denoise); return { A, B: G.bloom(A) }; } };
};

// ---------------------------------------------------------------- a lookup table
/**
 * For anything that is the same across a whole tile, block or letter: its height, its turn, whether it is lit. map() runs hundreds of times per pixel,
 * so work such values out once per pass here and look them up. A field of 36,000 blocks drew ten times faster this way.
 * glsl: write vec4 cell(vec2 c), c = the centre of a square in logo units. n squares of size pitch along each side, centred on 0,0.
 * const heights = table({ n: 200, pitch: 4.4, uniforms, glsl }); in shot(t): { ..., HEIGHTS: heights(yourUniforms) }
 * In your world: uniform sampler2D HEIGHTS; ... texelFetch(HEIGHTS, ivec2(floor(p.xy / 4.4)) + 100, 0)
 */
export const table = ({ n = 128, pitch = 4, uniforms = "", glsl }) => { const P = program(`${SHAPES}
${uniforms}
${glsl}
void main(){ o=cell((floor(gl_FragCoord.xy)-float(${n / 2})+.5)*${num(pitch)}); }`), X = G.target(G.gl.RGBA32F, n, n, false); return (U = {}) => { pass(P, X, { ...TEX, ...U }); return X; }; };

// ---------------------------------------------------------------- 2D
/**
 * glsl: write vec3 paint(vec2 q) which returns the colour (linear light) at q, in logo units with y up. The final logo has its final size and place.
 * Helpers: fill(distance) is 1 inside and 0 outside with a clean edge; shade(distance, softness) for shadows between layers of paper.
 * zoom and centre move the view; leave them at 1 and [0,0] for the ending.
 */
export const flat = ({ glsl, uniforms = "" }) => {
  const P = program(`${SHAPES}
uniform vec2 J,centre; uniform float zoom; ${uniforms} float PX;
float fill(float d){ return clamp(.5-d/PX,0.,1.); }
float shade(float d,float s){ return exp(-pow(max(d,0.)/s,2.)*2.); }
${glsl}
void main(){ seed(ivec2(gl_FragCoord.xy),int(J.x*9999.)); PX=${num(1 / H)}/PLATE_PX/zoom; vec2 q=(gl_FragCoord.xy+J-.5*vec2(${W},${H}))*PX+centre; o=vec4(max(paint(q),0.),1); }`), ADD = G.target(G.gl.RGBA32F), OUT = G.target(), AVG = program("uniform sampler2D A; void main(){ vec4 c=texelFetch(A,ivec2(gl_FragCoord.xy),0); o=vec4(c.rgb/c.a,1); }");
  return { shoot(i, opt) { const { gl } = G; gl.bindFramebuffer(gl.FRAMEBUFFER, ADD.b); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); collect(i, opt, (t, k) => pass(P, ADD, { zoom: 1, centre: [0, 0], ...TEX, ...opt.shot(t), J: G.jitter(k) }, true)); pass(AVG, OUT, { A: ADD }); return { A: OUT, B: G.bloom(OUT) }; } };
};

/** The last pass: your grade, grain and ending. glsl writes `vec3 finish(vec2 u, vec3 light, vec3 glow)` and returns a display colour (use srgb() or srgb(filmic())). `plate(u)` is the exact final frame: mix to it, and stay there. */
export const finish = ({ glsl, uniforms = "" }) => { const P = program(`${SHAPES} uniform sampler2D A,B; uniform vec3 C,ex,ey,ez; uniform float foc; ${uniforms}
vec3 plate(vec2 u){ return texture(PLATE,u).rgb; }
vec2 onLogo(vec2 u){ vec2 uv=(u-.5)*vec2(${num(2 * W / H)},2.); vec3 d=ex*uv.x+ey*uv.y+ez*foc; return C.xy-d.xy*C.z/(abs(d.z)<1e-5?-1e-5:d.z); }   // the point of the logo's plane under this pixel (3D films)
vec2 flatLogo(vec2 u){ return (u-.5)*vec2(${num(W / H)},1.)/PLATE_PX; }                                                                          // the same for the final framing
${glsl}
void main(){ vec2 u=gl_FragCoord.xy/vec2(${W},${H}); o=vec4(finish(u,texture(A,u).rgb,texture(B,u).rgb),1); }`); return (shot, U = {}) => { pass(P, null, { ...TEX, C: [0, 0, 100], ex: [1, 0, 0], ey: [0, 1, 0], ez: [0, 0, -1], foc: 3.1, ...shot, ...U }); G.settle(); }; };
