// The engine: programs, float targets, logo fields, sample accumulation, denoiser, bloom and the video encoder.
// A film's picture.js imports this, writes its own shaders, and hands expose() a draw(frame) function.
import { FILM, LOGO } from "./data.mjs";
const query = new URLSearchParams(location.search);
/** Frame size and samples per pixel come from the command line (drafts are small and rough). */
export const W = +(query.get("w") || 1920), H = +(query.get("h") || 1080), SPP = +(query.get("spp") || 18);
export const cv = document.getElementById("gl"); cv.width = W; cv.height = H;
export const gl = cv.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
if (!gl) throw new Error("WebGL2 is not available in this browser");
for (const e of ["EXT_color_buffer_float", "OES_texture_float_linear", "EXT_float_blend"]) if (!gl.getExtension(e)) throw new Error("This graphics card lacks " + e);

const HEAD = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; out vec4 o;\n", VS = "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}";
/** Compiles a full-screen fragment shader. Start it with //MRT to write three outputs: o sharp light, o1 noisy light, o2 surface. */
export const program = (fs) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, (fs.includes("//MRT") ? HEAD.replace("out vec4 o;", "layout(location=0) out vec4 o; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;") : HEAD) + fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace("[0]", "")] = gl.getUniformLocation(p, n); } return { p, u }; };
export const target = (f = gl.RGBA16F, w = W, h = H, lin = true) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, lin ? gl.LINEAR : gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("target"); return { x, b, w, h }; };
gl.bindVertexArray(gl.createVertexArray());

/** Runs program P into fb (null = screen) with uniforms: numbers, arrays (vec2-4), {v4:[...]}, {i:n} or a target. */
export const pass = (P, fb, U = {}, blend) => {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb ? fb.b : null); gl.viewport(0, 0, fb ? fb.w : W, fb ? fb.h : H); gl.useProgram(P.p); let n = 0;
  if (P.u.SIL && SIL) U = { ...U, SIL };
  for (const k in U) { const l = P.u[k], v = U[k]; if (l === undefined) continue;
    if (typeof v === "number") gl.uniform1f(l, v); else if (v.x) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v.x); gl.uniform1i(l, n++); }
    else if (v.i !== undefined) gl.uniform1i(l, v.i); else if (v.v4) gl.uniform4fv(l, v.v4); else gl[`uniform${v.length}f`](l, ...v); }
  if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } gl.drawArrays(gl.TRIANGLES, 0, 3); if (blend) gl.disable(gl.BLEND); };

// ---- the logo, as measured by "node film.mjs logo"
const N = 2048, buf = await (await fetch(`/build/${FILM}/field.bin`)).arrayBuffer(), upload = (off, n) => { const t = target(gl.R32F, n, n); gl.bindTexture(gl.TEXTURE_2D, t.x); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RED, gl.FLOAT, new Float32Array(buf, off, n * n)); return t; };
/** Signed distance to the mark over [-34,34] squared, negative inside. Sample at p/68.+.5 */
export const DIST = upload(0, N);
/** The same for the silhouette: the container if the logo has one, otherwise the mark. */
export let SIL = null; SIL = upload(N * N * 4, N);
/** r = distance to the mark, g = travel distance along the strokes from the end of the route. */
export const FIELD = (() => { const f = target(gl.RG32F, N, N); pass(program(`uniform sampler2D D,G; void main(){ o=vec4(texelFetch(D,ivec2(gl_FragCoord.xy),0).r,texture(G,gl_FragCoord.xy/${N}.).r,0,1); }`), f, { D: DIST, G: upload(N * N * 8, 340) }); return f; })();
/** For every point, the number of the nearest separate part of the logo: 0 is the leftmost. */
export const PARTS = (() => { const t = upload(N * N * 8 + 340 * 340 * 4, 340); gl.bindTexture(gl.TEXTURE_2D, t.x); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; })();
/** The exact final frame: the untouched logo on its final background, at screen size. The film must end on it. */
export const PLATE = await (async () => { const im = await createImageBitmap(await (await fetch(`/build/${FILM}/plate.png`)).blob(), { imageOrientation: "flipY" }), t = target(gl.RGBA8, im.width, im.height); gl.bindTexture(gl.TEXTURE_2D, t.x); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im); return t; })();

const f1 = (v) => v.toFixed(4), Q = LOGO.tile;
/** Shader helpers. sdTile = distance to the container (or to a rounded block that stands in for one). Logo units throughout. */
export const LIB = `
#define PI 3.14159265
const float MARK_R=${f1(LOGO.mr)}, STROKE=${f1(LOGO.stroke)}, PLATE_PX=${f1(LOGO.fill / 64)}; const bool BOXED=${LOGO.container};
${Q.exact ? `float sdTile(vec2 p){ vec2 q=abs(p)-vec2(${f1(Q.hw)},${f1(Q.hh)})+${f1(Q.r)}; return length(max(q,0.))+min(max(q.x,q.y),0.)-${f1(Q.r)}; }`
    : `uniform sampler2D SIL; float sdTile(vec2 p){ vec2 c=clamp(p,-33.9,33.9); float d=textureLod(SIL,c/68.+.5,0.).r,e=length(p-c); return e>0.?length(vec2(max(d,0.),e)):d; }`}
// where a point of the logo sits on the final frame, 0..1
vec2 plateUv(vec2 q){ return vec2(q.x*PLATE_PX*${H}./${W}.,q.y*PLATE_PX)+.5; }
uint HS; void seed(ivec2 p,int f){ HS=uint(p.x)*1973u+uint(p.y)*9277u+uint(f)*26699u+1u; HS^=HS>>16; HS*=0x7feb352du; HS^=HS>>15; HS*=0x846ca68bu; HS^=HS>>16; }
float rnd0(){ HS=HS*747796405u+2891336453u; uint w=((HS>>((HS>>28)+4u))^HS)*277803737u; return float((w>>22)^w)/4294967296.; }
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float vno(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
mat3 basis(vec3 n){ vec3 a=abs(n.z)<.9?vec3(0,0,1):vec3(1,0,0),u=normalize(cross(a,n)); return mat3(u,cross(n,u),n); }
float hg(float c,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5)); }
`;
/** Three layers summed over a frame's samples: sharp light (a = count), noisy light (a = sum of brightness squared), first surface (normal, log distance). */
export const layers = () => { const t = [0, 1, 2].map(() => target(gl.RGBA32F, W, H)), b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); t.forEach((q, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, q.x, 0)); gl.drawBuffers([0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i)); return { b, w: W, h: H, t }; };
const VARI = program(`uniform sampler2D N; uniform float k; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(N,p,0)*k; float m=0.,m2=0.,n=0.; for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ ivec2 q=clamp(p+ivec2(x,y),ivec2(0),ivec2(${W - 1},${H - 1})); vec4 s=texelFetch(N,q,0)*k; float l=dot(s.rgb,vec3(.3333)); m+=l; m2+=s.a; n+=1.; } float l=dot(c.rgb,vec3(.3333)),v=max(c.a-l*l,0.)*k,vs=max(m2/n-(m/n)*(m/n),0.)*k; o=vec4(c.rgb,mix(v,vs,.6)); }`);
const ATR = program(`uniform sampler2D S,G; uniform float k,st,sc; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(S,p,0),g=texelFetch(G,p,0)*k; float gv=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++) gv+=texelFetch(S,clamp(p+ivec2(x,y),ivec2(0),ivec2(${W - 1},${H - 1})),0).a*float((2-abs(x))*(2-abs(y)))/16.; float sg=sc*sqrt(gv)+.003+.01*dot(c.rgb,vec3(.333)); vec3 a=c.rgb; float w=.35,v=c.a*.1225; a*=.35; vec3 gn=g.xyz/max(length(g.xyz),1e-4);
  for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ if(x==0&&y==0) continue; ivec2 q=p+ivec2(x,y)*int(st); if(any(lessThan(q,ivec2(0)))||q.x>=${W}||q.y>=${H}) continue; vec4 s=texelFetch(S,q,0),h=texelFetch(G,q,0)*k; vec3 hn=h.xyz/max(length(h.xyz),1e-4); float r=float(x*x+y*y),kw=exp(-r*.45)*pow(clamp(dot(gn,hn),0.,1.),48.)*exp(-abs(g.w-h.w)/(.012*st*sqrt(r)+.004))*exp(-dot(abs(s.rgb-c.rgb),vec3(.3333))/sg); a+=s.rgb*kw; w+=kw; v+=s.a*kw*kw; } o=vec4(a/w,v/(w*w)); }`);
const ADD2 = program("uniform sampler2D A,B; uniform float k; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); o=vec4(texelFetch(A,p,0).rgb*k+texelFetch(B,p,0).rgb,1); }"); let DN = null;
/** Cleans the noisy layer only, never across an edge, and returns the finished light. */
export const clean = (L, n, sc = 3.8) => { DN ||= [target(gl.RGBA32F), target(gl.RGBA32F), target(gl.RGBA32F)]; const k = 1 / n; pass(VARI, DN[0], { N: L.t[1], k }); let a = 0; for (const st of [1, 2, 1, 4, 8, 1]) { pass(ATR, DN[1 - a], { S: DN[a], G: L.t[2], k, st, sc }); a = 1 - a; } pass(ADD2, DN[2], { A: L.t[0], B: DN[a], k }); return DN[2]; };
export const wipe = (L) => { gl.bindFramebuffer(gl.FRAMEBUFFER, L.b); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
const DOWN = program("uniform sampler2D s; uniform vec2 r; uniform float first; void main(){ vec2 u=gl_FragCoord.xy*r; vec2 h=r*.5; vec3 c=texture(s,u).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i%2*2-1,i/2*2-1); c+=texture(s,u+d*h).rgb; } c/=8.; if(first>.5) c=min(c,vec3(24.)); o=vec4(c,1); }"), UP = program("uniform sampler2D s; uniform vec2 r; uniform float k; void main(){ vec2 u=gl_FragCoord.xy*r; vec2 h=r*1.; vec3 c=vec3(0); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++) c+=texture(s,u+vec2(x,y)*h).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.*k,1); }");
const MIP = [2, 4, 8, 16, 32, 64].map((k) => target(gl.RGBA16F, Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k))));
/** Wide soft glow from src; returns the half-size glow target. */
export const bloom = (src) => { let p = src; MIP.forEach((m, i) => { pass(DOWN, m, { s: p, r: [1 / m.w, 1 / m.h], first: i ? 0 : 1 }); p = m; }); for (let i = MIP.length - 2; i >= 0; i--) pass(UP, MIP[i], { s: MIP[i + 1], r: [1 / MIP[i].w, 1 / MIP[i].h], k: 1 }, true); return MIP[0]; };

const px1 = new Uint8Array(4);
/** Waits for the graphics card. Call every few heavy passes so the computer stays usable. */
export const settle = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); };
/** Fractional offsets for sample k that cover a pixel evenly. */
export const jitter = (k) => [(k * .7548776662) % 1, (k * .5698402910) % 1];
/** Shutter time for sample k, 0..1, evenly spread. */
export const shutter = (k) => (k * .6180339887 + .5) % 1;
/** Camera {p, y heading, pi pitch, r roll, f focal length, d focus} to shader uniforms C, ex, ey, ez, foc, fd. */
export const rig = (c) => { const cy = Math.cos(c.y), sy = Math.sin(c.y), cp = Math.cos(c.pi), sp = Math.sin(c.pi), r = c.r || 0, cr = Math.cos(r), sr = Math.sin(r), r0 = [sy, -cy, 0], u0 = [-cy * sp, -sy * sp, cp];
  return { C: c.p, ez: [cy * cp, sy * cp, sp], ex: r0.map((v, i) => v * cr + u0[i] * sr), ey: u0.map((v, i) => v * cr - r0[i] * sr), foc: c.f, fd: c.d }; };

/** Hands draw(frame) to the command line. */
export const expose = (draw, total) => {
  const encoder = async () => { if (query.has("noenc") || typeof VideoEncoder === "undefined") return null;
    for (const [codec, hw] of [["avc1.640033", "prefer-hardware"], ["avc1.640033", "no-preference"]]) { const c = { codec, width: W, height: H, bitrate: Math.round(120e6 * W * H / (1920 * 1080)), framerate: 60, avc: { format: "annexb" }, latencyMode: "quality", hardwareAcceleration: hw }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { } } return null; };
  // after a graphics card reset everything draws black without any error, so ask after every frame
  const raw = draw; draw = async (i) => { await raw(i); if (gl.isContextLost()) throw new Error("the graphics card was reset"); };
  window.draw = draw; window.TOTAL = total;
  const post = async (path, parts) => { const r = await fetch(path, { method: "POST", body: new Blob(parts) }); if (!r.ok) throw new Error("the video writer stopped"); };
  /** Renders frames [from, to) to path. Without an H.264 encoder it sends stills and ffmpeg does the encoding. */
  window.run = async (from, to, path) => { const cfg = window.encoderConfig; let q = [], fail = null; const beat = (what, i) => { fetch("/beat", { method: "POST", body: `${what} frame ${i}` }).catch(() => { }); };   // tells the command line that work is moving
    if (!cfg) { for (let i = from; i < to; i++) { beat("drawing", i); await draw(i); await post(path, [await new Promise((ok) => cv.toBlob(ok, "image/jpeg", .98))]); } return; }
    const enc = new VideoEncoder({ output: (c) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); q.push(d); }, error: (e) => { fail = e; } }); enc.configure(cfg);
    for (let i = from; i < to; i++) { beat("drawing", i); await draw(i); gl.finish(); beat("encoding", i); const v = new VideoFrame(cv, { timestamp: Math.round((i - from) * 1e6 / 60), duration: 16667 }); enc.encode(v, { keyFrame: (i - from) % 30 === 0 }); v.close(); while (enc.encodeQueueSize > 4 && !fail) await new Promise((r) => setTimeout(r, 4)); if (fail) throw fail; if (i % 20 === 0 && q.length) { const b = q; q = []; await post(path, b); } }
    await enc.flush(); if (q.length) await post(path, q); enc.close(); };
  encoder().then((c) => { window.encoderConfig = c; const d = gl.getExtension("WEBGL_debug_renderer_info"); window.gpu = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : "unknown"; window.isReady = true; }); };
