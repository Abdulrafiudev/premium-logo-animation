// "True North", the picture. The logo is polished metal on black glass; a needle of light turns above it on the logo's own dot.
import * as G from "../../engine/gl.js"; import * as T from "./time.mjs"; import { CFG, at } from "../../engine/data.mjs";
const { gl, W, H, SPP, program, pass, DIST, PLATE, LIB } = G;

// --- the scene
// the needle is the only colour in the film until the end; every other light is white
const METAL = CFG.metal || [.93, .92, .90], SCENE = program(`//MRT
${LIB}
uniform sampler2D F; uniform vec3 C, ex, ey, ez; uniform vec2 J; uniform float foc, fd, ap, lamp, dim, ang, fill, nw; uniform int fr;
const float THICK=clamp(STROKE*.8,.8,2.6), BEV=min(THICK*.35,STROKE*.35), TOP=THICK+.01, LOW=BOXED?-THICK-3.:-THICK-.01;
const vec2 PIN=vec2(${T.PIN.map((v) => v.toFixed(3)).join()}); const float ZN=TOP+1.6, FL=-THICK;
// the needle: a thin blade of light, amber to the north and teal to the south. Returns its light where a ray crosses its plane, or -1
vec3 blade(vec2 q){ q-=PIN; float s=sin(ang),c=cos(ang); vec2 u=vec2(q.x*c-q.y*s,q.x*s+q.y*c); float len=u.y>0.?25.:14.,w=nw*(1.-abs(u.y)/len); if(abs(u.x)>w) return vec3(-1); return u.y>0.?vec3(1.,.50,.12)*11.:vec3(.10,.85,.78)*4.; }
// the dial engraved in the glass: 72 marks, longer every 30 degrees
float dial(vec2 q){ q-=PIN; float r=length(q),a=atan(q.x,q.y)/(2.*PI)*72.,k=abs(a-round(a))*r*2.*PI/72.; bool big=mod(abs(round(a))+.5,6.)<1.; return r>(big?31.:33.)&&r<35.&&k<(big?.17:.10)?1.:0.; }
// distance to the mark in 2D, also correct outside the measured area
float mk(vec2 p){ vec2 c=clamp(p,-33.8,33.8); float d=textureLod(F,c/68.+.5,0.).r,e=length(p-c); return e>0.?length(vec2(max(d,0.),e)):d; }
// a flat shape given thickness and rounded edges
float slab(float d,float z,float h,float r){ vec2 e=vec2(d+r,abs(z)-h+r); return min(max(e.x,e.y),0.)+length(max(e,0.))-r; }
float solid(vec3 p,float m){ float d=slab(m,p.z,THICK,BEV); if(BOXED) d=min(d,slab(sdTile(p.xy),p.z+THICK+1.5,1.4,.5)); return d; }
float map(vec3 p){ return solid(p,mk(p.xy)); }
// for directions the logo is read four times and averaged, so rounded edges reflect as smooth curves
float fine(vec3 p){ const vec2 o=vec2(.025,-.025); return solid(p,.25*(mk(p.xy+o.xx)+mk(p.xy+o.xy)+mk(p.xy+o.yx)+mk(p.xy+o.yy))); }
vec3 normal(vec3 p){ const vec2 e=vec2(.08,-.08); return normalize(e.xyy*fine(p+e.xyy)+e.yyx*fine(p+e.yyx)+e.yxy*fine(p+e.yxy)+e.xxx*fine(p+e.xxx)); }
// walks along the ray in safe steps; only between the two planes that contain the logo
float march(vec3 p,vec3 d){ float a=0.,b=400.; vec2 z=(vec2(LOW,TOP)-p.z)/(abs(d.z)<1e-5?1e-5:d.z); a=max(a,min(z.x,z.y)); b=min(b,max(z.x,z.y)); float s=a; for(int i=0;i<110;i++){ if(s>=b) return -1.; float g=map(p+d*s); if(g<.003) return s; s+=max(g*.9,.004); } return -1.; }
// the studio: three tall strip lights that circle the logo (one white, two in brand colours), and a soft graded ceiling so the metal is never dead black
vec3 studio(vec3 d){ float a=atan(d.y,d.x); vec3 b=vec3(0); for(int i=0;i<3;i++){ float u=abs(mod(a-lamp-float(i)*2.0944+PI,2.*PI)-PI),w=i==0?.17:.12; b+=(i==0?vec3(1.,.98,.95):vec3(.20,.24,.28))*smoothstep(w,w*.5,u); } b*=smoothstep(-.05,.12,d.z)*smoothstep(.97,.80,d.z);
  vec2 q=d.xy/max(d.z,.05)-vec2(cos(lamp*.7),sin(lamp*.7))*.55; float top=d.z>0.?smoothstep(.34,.20,abs(q.x*.8+q.y*.6)):0.; float sky=d.z>0.?smoothstep(-.9,1.1,dot(q,vec2(.6,.8)))*smoothstep(.2,1.,d.z):0.; return vec3(.022,.025,.034)+b*5.5*dim+vec3(.95,.97,1.)*(top*smoothstep(.55,.95,d.z)*1.5+sky*.34)+vec3(.80,.86,.92)*fill*smoothstep(.75,1.,d.z)*(.75+.5*dot(q,vec2(.3,.9))); }
void main(){
  seed(ivec2(gl_FragCoord.xy),fr+1); vec2 uv=(gl_FragCoord.xy+J-.5*vec2(${W},${H}))/${H / 2}.; vec3 d=normalize(ex*uv.x+ey*uv.y+ez*foc);
  float a=2.*PI*rnd0(),r=sqrt(rnd0())*ap; vec3 focus=C+d*fd/dot(d,ez),p=C+(ex*cos(a)+ey*sin(a))*r; d=normalize(focus-p);              // lens blur
  vec3 col=vec3(0),lit=vec3(0),T=vec3(1); vec4 g=vec4(0,0,1,7.);
  for(int b=0;b<4;b++){ float s=march(p,d); bool glass=false; if(s<0.&&d.z<-1e-4){ s=(FL-p.z)/d.z; glass=s>0.; if(!glass) s=-1.; }
    float sn=abs(d.z)<1e-4?-1.:(ZN-p.z)/d.z; if(sn>.01&&(s<0.||sn<s)){ vec3 e=blade(p.xy+d.xy*sn); if(e.x>=0.){ if(b==0) lit=e; else col+=T*e; break; } }
    if(s<0.){ col+=T*(b==0?vec3(0):studio(d)); break; }
    vec3 x=p+d*s,n=glass?vec3(0,0,1):normal(x); if(b==0) g=vec4(n,log(s));                                             // the denoiser needs the first surface
    float mark_=glass?dial(x.xy):0.; float rough=glass?(mark_>.5?.42:.24):.16; vec3 f0=glass?(mark_>.5?vec3(.75):vec3(.045)):vec3(${METAL.map((v) => v.toFixed(3)).join()}); if(!glass&&n.z>.9) n=normalize(n+vec3((vno(x.xy*vec2(1.5,38.))-.5)*.05,(vno(x.xy*vec2(1.2,44.)+7.)-.5)*.09,0.)); // brushed faces, mirror edges
    float q=rnd0(),t=2.*PI*rnd0(),al=rough*rough,ct=sqrt((1.-q)/(1.+(al*al-1.)*q)),st=sqrt(1.-ct*ct); vec3 m=basis(n)*vec3(cos(t)*st,sin(t)*st,ct); T*=f0+(1.-f0)*pow(1.-max(dot(-d,m),0.),5.); d=reflect(d,m); if(dot(d,n)<=0.) break; p=x+n*.02; if(glass&&b==0) T*=(1.-.35*max(fill-.5,0.))*exp(-max(s-fd*1.9,0.)/(fd*1.6)); }
  col=min(col,vec3(9.)); if(any(isnan(col))) col=vec3(0); o=vec4(lit,1); o1=vec4(col,pow(dot(col,vec3(.3333)),2.)); o2=g; }`);

// --- finishing: glow, film curve, grain, and the flat ending
const FIN = program(`${LIB}
uniform sampler2D A,B,F,PL; uniform vec3 C, ex, ey, ez; uniform float foc,flat1,glow,open_,fade,fi;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=gl_FragCoord.xy/vec2(${W},${H}),c=u-.5; vec3 x=(texture(A,u).rgb+texture(B,u).rgb*.07)*fade; x*=1.-.7*dot(c,c); x=pow(aces(x*1.05),vec3(1./2.2));
  if(flat1>.5){ vec2 uv=(gl_FragCoord.xy-.5*vec2(${W},${H}))/${H / 2}.; vec3 d=ex*uv.x+ey*uv.y+ez*foc; vec2 q=C.xy-d.xy*C.z/d.z; float px=C.z/foc/${H / 2}.,e=textureLod(F,clamp(q/68.+.5,.002,.998),0.).r+max(0.,length(max(abs(q)-33.8,0.))),m=clamp(.5-e/px,0.,1.);
    x=vec3(m)+glow*(1.-m)*(.75*exp(-max(e,0.)/2.2)+.35*exp(-max(e,0.)/15.));                                                            // hit one: solid white, a burst of glow
    x=mix(x,texture(PL,plateUv(q)).rgb,smoothstep(0.,14.,open_-abs(q.x-${T.PIN[0].toFixed(3)}))); }                                                               // hit two: daylight opens from the line the needle stopped on
  seed(ivec2(gl_FragCoord.xy),int(fi)); x+=(rnd0()+rnd0()-1.)*mix(.012,.003,flat1); o=vec4(x,1); }`);

// --- one frame: many samples spread over the shutter time, cleaned, then finished
const ACC = G.layers();
const draw = async (i) => { const t0 = i / 60, flat1 = t0 >= T.SNAP - 1e-6 ? 1 : 0, n = flat1 ? 1 : SPP; G.wipe(ACC);
  for (let k = 0; k < n; k++) { const next = T.PLANNED.find((c) => c > t0 + 1e-6) ?? 1e9, t = Math.min(t0 + G.shutter(k) / 60 * .6, next - 1e-4);          // motion blur never reaches across a cut
    pass(SCENE, ACC, { F: DIST, ...G.rig(T.camera(t)), J: G.jitter(k), ap: t < T.WIDE ? .16 : .05, lamp: T.lamps(t), ang: T.needle(t), dim: t < T.WIDE ? .8 : .45, nw: t < T.WIDE ? .62 : 1.0, fill: t < T.WIDE ? 0 : .5 * at(t, T.WIDE + .5, 2) + 1.6 * at(t, T.SNAP - 1.5, 1.5) ** 2, fr: { i: (i * 61 + k) % 65536 } }, true); if (k % 6 === 5) G.settle(); }
  const A = G.clean(ACC, n, 3), B = G.bloom(A);
  pass(FIN, null, { A, B, F: DIST, PL: PLATE, ...G.rig(T.camera(t0)), flat1, glow: Math.exp(-Math.max(0, t0 - T.SNAP) * 5.5), open_: t0 < T.WORLD - 1e-6 ? -1 : (1 - (1 - Math.min(1, (t0 - T.WORLD + 1 / 60) / .5)) ** 3) * 106, fade: Math.min(1, (t0 + .05) / .3), fi: i }); G.settle(); };
G.expose(draw, T.TOTAL);
