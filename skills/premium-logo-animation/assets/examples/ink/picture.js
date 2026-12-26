// "Ink", the picture: six inks fall, swirl into black, lift off the page and become the logo. Path traced on the graphics card.
// FLOW mixes the colours, BAKE makes the liquid surface, TRACE draws everything, FIN finishes. All timing lives in time.mjs.
import * as G from "../../engine/gl.js"; import * as T from "./time.mjs"; import { LOGO } from "../../engine/data.mjs"; const { gl, W, H, SPP, program, target, pass, clear, FIELD, PLATE, LIB } = G;
const NB = 40, DM = 1536, HN = 2048;
const NOI = `
vec2 g2(vec2 p){ float a=hash(p)*6.2831853; return vec2(cos(a),sin(a)); }
float gno(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(g2(i),f),dot(g2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(g2(i+vec2(0,1)),f-vec2(0,1)),dot(g2(i+1.),f-1.),u.x),u.y); }
`;
// the inks carried along by a swirling flow; alpha is the black that spreads from wherever two colours touch
const FLOW = program(`${LIB}${NOI} uniform sampler2D S; uniform float t,stir,blk; uniform vec4 D[6]; uniform vec3 I[6];
float psi(vec2 p){ float a=gno(p*.085+vec2(t*.10,3.))*78.+gno(p*.19-vec2(7.,t*.16))*30.+gno(p*.42+vec2(t*.2,t*.13))*6.; for(int i=0;i<3;i++){ float f=float(i); vec2 c=vec2(cos(t*.55+f*2.1),sin(t*.48+f*2.4))*(8.+3.*f); a+=(i==1?-1.:1.)*62.*exp(-dot(p-c,p-c)/60.); } return a; }
vec4 cub(vec2 u){ vec2 x=u*${DM}.-.5,i=floor(x),f=x-i; vec4 c=vec4(0),lo=vec4(1e9),hi=vec4(-1e9); for(int b=-1;b<3;b++){ float yb=float(b)-f.y,wy=abs(yb)<1.?1.5*abs(yb*yb*yb)-2.5*yb*yb+1.:-.5*abs(yb*yb*yb)+2.5*yb*yb-4.*abs(yb)+2.; for(int a=-1;a<3;a++){ float xa=float(a)-f.x,wx=abs(xa)<1.?1.5*abs(xa*xa*xa)-2.5*xa*xa+1.:-.5*abs(xa*xa*xa)+2.5*xa*xa-4.*abs(xa)+2.; vec4 s=texelFetch(S,clamp(ivec2(i)+ivec2(a,b),ivec2(0),ivec2(${DM - 1})),0); c+=s*wx*wy; if(a>=0&&a<2&&b>=0&&b<2){ lo=min(lo,s); hi=max(hi,s); } } } return clamp(c,lo,hi); }
void main(){ vec2 uv=gl_FragCoord.xy/${DM}.,p=(uv-.5)*68.; const float e=.05; vec2 v=vec2(psi(p+vec2(0,e))-psi(p-vec2(0,e)),-(psi(p+vec2(e,0))-psi(p-vec2(e,0))))/(2.*e)*stir;
  vec4 c=cub(uv-v/60./68.); vec2 q=vec2(1.5/${DM}.,0); vec4 l=texture(S,uv-v/60./68.-q),r=texture(S,uv-v/60./68.+q),d=texture(S,uv-v/60./68.-q.yx),u=texture(S,uv-v/60./68.+q.yx);
  for(int i=0;i<6;i++){ float a=t-D[i].z; if(a>0.&&a<1.3){ vec2 w=p-D[i].xy; float R=8.5*(1.-exp(-a*3.4))+.7*gno(w*.6+float(i)*9.); c.rgb=mix(c.rgb,I[i],smoothstep(.12,-.12,length(w)-R)*(a<.9?1.:exp(-(a-.9)*12.))); } }
  float g=length(r.rgb-l.rgb)+length(u.rgb-d.rgb),lap=l.a+r.a+d.a+u.a-4.*c.a; c.a+=blk*(.075*c.a*(1.-c.a)+.0022*min(g,1.5))+.16*lap*step(1e-5,blk); c.a=clamp(c.a+blk*.0002,0.,1.); o=c; }`);
const INIT = program(`${LIB}${NOI} uniform vec4 D[6]; uniform vec3 I[6]; void main(){ vec2 p=(gl_FragCoord.xy/${DM}.-.5)*68.; p+=vec2(gno(p*.3),gno(p*.3+5.))*1.5; float m=1e9; vec3 c=I[0]; for(int i=0;i<6;i++){ float d=length(p-D[i].xy); if(d<m){ m=d; c=I[i]; } } o=vec4(c,0); }`);
const SHAPE = `
uniform float t,spr,mag,let_,flt,dr; uniform vec4 D[6];
vec2 fld(vec2 p){ return textureLod(F,clamp(p/68.+.5,.001,.999),0.).rg; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float lake(vec2 p){ float d=1e3; for(int i=0;i<6;i++){ float a=t-D[i].z; if(a<=0.) continue; vec2 w=p-D[i].xy; float r=7.4*(1.-exp(-a*3.2))*(1.+.05*sin(a*7.)*exp(-a*1.5)); d=smin(d,length(w)-r,2.2); } float n=gno(p*.11+t*.05)*3.2+gno(p*.31+7.)*1.1; float big=length(p)-mix(0.,27.5,spr)+dr*34.; if(spr>0.) { d=smin(d,big,mix(.5,6.,spr)); if(dr>0.) d=max(d,big-1.5); } return d<900.?d+n*mix(.35,1.,spr):d; }
float phi(vec2 p){ float a=lake(p); if(let_<=0.) return a; a=max(a,-5.); float b=fld(p).r,k=clamp(let_*1.45-.45*smoothstep(30.,3.,length(p)),0.,1.); k=k*k*(3.-2.*k); return let_>=1.?b:mix(a,b,k)+ (1.-k)*k*3.*gno(p*.35+t*.4); }
float height(vec2 p){ float f=phi(p); if(f>1.5&&t>${(T.DROPS[5][2] + 2).toFixed(2)}) return 0.; float w=mix(1.15,.5,flt),x=clamp(-f/w,0.,1.),h=mix(1.05,.075,flt)*sqrt(max(1.-(1.-x)*(1.-x),0.));
  if(t<${(T.DROPS[5][2] + 2).toFixed(2)}) for(int i=0;i<6;i++){ float a=t-D[i].z; if(a<=0.||a>2.) continue; vec2 q=p-D[i].xy; float r=length(q),g=atan(q.y,q.x)-float(i); if(r>14.) continue; float u=a/.72; if(u<1.){ float R=1.1+4.6*pow(u,.55),fi=pow(.5+.5*cos(g*${T.fingers}.+6.2831853*.5),2.),hh=4.1*sin(3.1416*pow(u,.62))*(1.-u*.35)*(.46+.54*fi*smoothstep(.05,.45,u))*(1.+.55*gno(vec2(g*1.7,a*1.6+float(i)*5.))),th=mix(.42,.17,smoothstep(0.,.4,u)); float s=(r-R)/th; h=max(h,hh*exp(-(sqrt(s*s+.10)-.316)*(s<0.?1.15:.8))); h+=.45*(1.-u)*exp(-pow((r-R*.72)/.7,2.)); }
      float j=clamp((a-.42)/.95,0.,1.); if(j>0.&&j<1.) h+=5.2*sin(3.1416*j)*exp(-r*r/(.16+.5*smoothstep(3.2,0.,h)))*(1.-j*.3)+.5*sin(3.1416*j)*exp(-r*r/2.4); h+=.22*sin(r*2.3-a*11.)*exp(-a*2.1)*exp(-r*.22)*smoothstep(.25,.7,a)*x; }
  else { float swell=.16*gno(p*.22+vec2(t*.5,0.))+.05*gno(p*.6-vec2(0,t*.7)); swell*=smoothstep(0.,1.1,t-${(T.DROPS[5][2] + 2).toFixed(2)}); h+=swell*x*(1.-flt)*(1.-let_*.7); if(dr>0.) h+=x*3.2*exp(-dot(p,p)/70.)*smoothstep(0.,.35,dr)*smoothstep(.98,.6,dr); }
  if(mag>0.){ float sp=mix(3.05,2.05,let_); vec2 q=p+vec2(gno(p*.09+3.),gno(p*.09+8.))*1.6*(1.-let_); q=q/sp; vec2 s=vec2(1.,1.7320508),a=mod(q,s)-s*.5,b=mod(q-s*.5,s)-s*.5,g=dot(a,a)<dot(b,b)?a:b,c=(q-g)*sp; float r=sqrt(dot(g,g)+.0036),pk=pow(clamp(1.-r/.56,0.,1.),1.75);
    float R=length(c),wave=clamp((t-${T.RISE.toFixed(2)})*26.-R,0.,6.)/6.; wave=wave*wave*(3.-2.*wave); float am=mix(1.7+6.2*exp(-R*R/140.),3.1,let_)*(.86+.22*sin(R*.42-t*4.2)+.16*sin(c.x*.6+t*2.3)*sin(c.y*.5-t*1.9))*(1.+.9*exp(-pow((R-(t-${T.RISE.toFixed(2)})*26.+5.)/4.,2.)));
    float in_=smoothstep(.2,mix(4.,2.2,let_),-phi(c)); h+=am*mag*wave*in_*pk; h*=1.-.35*mag*(1.-pk)*wave*in_; }
  return h; }`;
const BAKE = program(`${LIB}${NOI} uniform sampler2D F; uniform vec3 win; ${SHAPE} void main(){ vec2 p=win.xy+(gl_FragCoord.xy/${HN}.-.5)*win.z; o=vec4(height(p),0,0,1); }`);
const MAXI = program(`uniform sampler2D HT; void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*16; float m=0.; for(int y=-1;y<17;y++)for(int x=-1;x<17;x++) m=max(m,texelFetch(HT,clamp(b+ivec2(x,y),ivec2(0),ivec2(${HN - 1})),0).r); o=vec4(m+.0005); }`), MXT = target(gl.R32F, 128, 128, false);
const TRACE = program(`//MRT
${LIB}
uniform sampler2D HT,MX,DY,F; uniform vec3 C, ex, ey, ez, win; uniform vec2 J; uniform float foc, fd, ap, top, wf, t, flt; uniform int fr, nb; uniform vec4 B[${NB}]; uniform float BI[${NB}]; uniform vec3 I[6];
float ht(vec2 p){ vec2 u=(p-win.xy)/win.z+.5; return any(greaterThan(abs(u-.5),vec2(.4995)))?0.:textureLod(HT,u,0.).r; }
vec3 env(vec3 d){ float el=d.z; vec3 c=mix(vec3(.62,.63,.66),vec3(.085,.09,.10),smoothstep(-.02,.42,el)); vec2 q=d.xy/max(d.z,.05); float a=.52,ca=cos(a),sa=sin(a); q=mat2(ca,-sa,sa,ca)*q; float b=0.; for(int i=0;i<4;i++){ float f=float(i); vec2 k=abs(q-vec2(-1.5+f*.98,.25*sin(f*2.)))-vec2(i==1?.20:.085,1.5); b+=(i==1?1.:.75)*smoothstep(.045,-.03,max(k.x,k.y)); } { vec2 k=abs(q-vec2(.2,-2.9))-vec2(2.2,.16); b+=.6*smoothstep(.07,-.05,max(k.x,k.y)); } return el<=0.?vec3(.8):c+vec3(1.,.985,.96)*b*5.2*step(.05,d.z); }
// tall strip lights around the horizon, seen only in the floating ink
vec3 env2(vec3 d){ float a=atan(d.y,d.x)/(2.*PI),s=abs(fract(a*5.+.18)-.5),w=mix(.10,.04,step(.5,fract(floor(a*5.+.18)*.5))); return env(d)*.8+vec3(1.,.99,.97)*4.6*smoothstep(w+.012,w-.012,s)*smoothstep(-.01,.05,d.z)*smoothstep(.86,.74,d.z); }
// exact surface search: skips whole blocks that are lower than the ray, then walks texel by texel. Returns distance or -1.
float find(vec3 p,vec3 d,float a,float b,float tx){ float h=length(d.xy)+1e-6,s=a,ps=a; vec2 iv=1./(abs(d.xy)+1e-7),sg=sign(d.xy); 
  for(int i=0;i<220;i++){ if(s>=b) return -1.; vec3 x=p+d*s; vec2 u=(x.xy-win.xy)/win.z+.5; if(any(greaterThan(abs(u-.5),vec2(.4995)))){ if(x.z<0.) return -1.; vec2 lo=(win.xy-win.z*.499-p.xy)/d.xy,hi=(win.xy+win.z*.499-p.xy)/d.xy,n=min(lo,hi),f=max(lo,hi); float e=max(n.x,n.y); if(e>s&&e<min(f.x,f.y)){ s=ps=e+1e-3; continue; } return -1.; }
    vec2 c=u*128.,fc=fract(c); vec2 k=mix(fc,1.-fc,step(0.,sg))/128.*win.z*iv; float ex=min(k.x,k.y)+1e-4,m=texelFetch(MX,ivec2(c),0).r; if(min(x.z,x.z+d.z*ex)>m){ ps=s; s+=ex; continue; }
    float g=x.z-textureLod(HT,u,0.).r; if(g<=0.){ if(i==0) return -1.; for(int j=0;j<7;j++){ float q=(ps+s)*.5; vec3 y=p+d*q; if(y.z<ht(y.xy)) s=q; else ps=q; } return ps; }
    ps=s; s+=min(clamp(g*.22,tx*1.1,tx*5.)/h,max(g*.6,.004)/max(abs(d.z),.02)); } return -1.; }
uniform vec4 bp,bq,br; uniform float bw; // z, r, spikes, letters | cos tilt, sin tilt, half thickness, neck | ripple, wobble, time, on
vec3 loc(vec3 p){ p.z-=bp.x; return vec3(p.x,p.y*bq.x+p.z*bq.y,-p.y*bq.y+p.z*bq.x); }
float mk(vec2 p){ vec2 c=clamp(p,-33.8,33.8); return textureLod(F,c/68.+.5,0.).r+length(p-c); }
// nearest of N evenly spread points on the ball (spherical Fibonacci), returns the angle to it
float sfi(vec3 p,float n){ const float PH=1.61803398875; float m=1.-1./n,ph=min(atan(p.y,p.x),PI),k=max(2.,floor(log(n*PI*sqrt(5.)*(1.-p.z*p.z)+1e-6)/log(PH+1.))),Fk=pow(PH,k)/sqrt(5.); vec2 Fv=vec2(round(Fk),round(Fk*PH)),ka=2.*Fv/n,kb=2.*PI*(fract((Fv+1.)*PH)-(PH-1.)); mat2 iB=mat2(ka.y,-ka.x,kb.y,-kb.x)/(ka.y*kb.x-ka.x*kb.y); vec2 c=floor(iB*vec2(ph,p.z-m)); float b=-1.; for(int s=0;s<4;s++){ float i=clamp(dot(Fv,vec2(float(s&1),float(s>>1))+c),0.,n-1.),pi=2.*PI*fract(i*PH),co=m-2.*i/n,si=sqrt(max(1.-co*co,0.)); b=max(b,dot(vec3(cos(pi)*si,sin(pi)*si,co),p)); } return acos(clamp(b,-1.,1.)); }
float blob(vec3 w){ vec3 p=loc(w); float R=length(w-vec3(0,0,bp.x)),L=bp.w,d=1e3; vec3 u=(w-vec3(0,0,bp.x))/max(R,1e-3);
  if(L<1.){ float rr=bp.y+br.y*(.9*sin(br.z*7.)*(1.5*u.z*u.z-.5)+.45*sin(br.z*9.+u.x*3.)*u.y)+.22*sin(u.x*4.+br.z*2.)*sin(u.y*3.7-br.z*1.6)*sin(u.z*3.+br.z); if(bp.z>.001&&R<bp.y+7.&&R>bp.y-1.5){ float a=sfi(u,150.),k=pow(clamp(1.-a/.165,0.,1.),1.7); rr+=bp.z*(k*(3.5+1.0*sin(u.z*5.-br.z*5.))-.45); } d=R-rr; }
  if(L>0.){ float m=mk(p.xy),h=bq.z,r=min(min(.85,h*.8),STROKE*.4); if(br.x>.001&&abs(p.z)<h+3.5&&m<.5){ const float sp=1.55; vec2 q=p.xy/sp,s=vec2(1.,1.7320508),a=mod(q,s)-s*.5,b=mod(q-s*.5,s)-s*.5,g=dot(a,a)<dot(b,b)?a:b,c=(q-g)*sp; float bx=(c.x+c.y*.35-(br.z-${T.RIPPLE.toFixed(2)})*58.+34.)/8.5,band=exp(-bx*bx); h+=br.x*band*(3.8*pow(clamp(1.-length(g)/.56,0.,1.),1.6)-.12)*smoothstep(.2,1.4,-mk(c)); }
    vec2 e=vec2(m+r,abs(p.z)-h+r); float l=min(max(e.x,e.y),0.)+length(max(e,0.))-r; if(L>=1.) d=l; else { float k=clamp(L*1.35-.35*clamp(length(p.xy)/24.,0.,1.),0.,1.); k=k*k*(3.-2.*k); d=mix(d,l,k)-1.1*k*(1.-k)*sin(p.x*.55+br.z*3.)*sin(p.y*.5-br.z*2.4); } }
  return d; }
float smn(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float air(vec3 p){ float d=blob(p); if(bq.w>.001&&p.z<14.){ float g=(p.z-ht(p.xy))*.55; if(ht(p.xy)<.01) g=max(g,p.z*.55+.6); d=smn(d,g,5.*bq.w); } return d; }
float lip(){ return bp.z>.001?.30:(br.x>.001?.42:(bp.w>0.&&bp.w<1.?.62:.80)); }
float bR(){ return bp.w>0.?max(MARK_R+1.5,14.):bp.y+4.+3.*bp.z*1.6+(bq.w>.001?9.:0.); }
bool ball(vec3 p,vec3 d,out float a,out float b){ vec3 w=p-vec3(0,0,bp.x); float k=dot(w,d),R=bR(),q=k*k-dot(w,w)+R*R; if(br.w<.5||q<=0.) return false; q=sqrt(q); a=max(-k-q,0.); b=-k+q; return b>0.; }
float march(vec3 p,vec3 d,float far,int N){ float a,b; if(!ball(p,d,a,b)) return -1.; b=min(b,far); float s=a,L=lip(); for(int i=0;i<N;i++){ if(s>=b) return -1.; float g=air(p+d*s); if(g<.006+.0002*s) return s; s+=max(g*L,.012); } return -1.; }
vec3 nair(vec3 p){ const vec2 e=vec2(.035,-.035); return normalize(e.xyy*air(p+e.xyy)+e.yyx*air(p+e.yyx)+e.yxy*air(p+e.yxy)+e.xxx*air(p+e.xxx)); }
// 0 sky, 1 surface, 2 bead, 3 the ink in the air
int trace(vec3 p,vec3 d,out float tm,out vec3 n,out int id){ tm=1e9; n=vec3(0,0,1); id=0; int hit=0; for(int i=0;i<nb;i++){ vec3 w=p-B[i].xyz; float b=dot(w,d),c=dot(w,w)-B[i].w*B[i].w,q=b*b-c; if(q>0.){ float s=-b-sqrt(q); if(s>1e-3&&s<tm){ tm=s; n=(w+d*s)/B[i].w; id=i; hit=2; } } }
  { float s=march(p,d,min(tm,400.),110); if(s>=0.){ tm=s; n=nair(p+d*s); hit=3; } }
  float a=0.,b=d.z<0.?-p.z/d.z:1e9; if(p.z>top){ if(d.z>=0.) return hit; a=(top-p.z)/d.z; } else if(d.z>0.) b=min(b,(top-p.z)/d.z+.01); if(a>tm) return hit; b=min(b,tm); float s=find(p,d,a,b,win.z/${HN}.);
  if(s>=0.){ tm=s; float e=win.z/${HN}.*1.3; vec2 q=(p+d*tm).xy; n=normalize(vec3(ht(q-vec2(e,0))-ht(q+vec2(e,0)),ht(q-vec2(0,e))-ht(q+vec2(0,e)),2.*e)); return 1; }
  if(d.z<0.&&-p.z/d.z<tm){ tm=-p.z/d.z; n=vec3(0,0,1); return 1; } return hit; }
bool lit(vec3 p,vec3 d){ for(int i=0;i<nb;i++){ vec3 w=p-B[i].xyz; float b=dot(w,d),q=b*b-dot(w,w)+B[i].w*B[i].w; if(q>0.&&-b+sqrt(q)>0.) return false; } if(march(p,d,90.,48)>=0.) return false; return find(p,d,.015,d.z>0.?(top-p.z)/d.z:60.,win.z/${HN}.*1.6)<0.; }
void main(){ seed(ivec2(gl_FragCoord.xy),0); float r1=rnd0(),r2=rnd0(),r3=rnd0(),r4=rnd0(),r5=rnd0(),r6=rnd0(),f=float(fr);
#define Q(a,k) fract(a+f*k)
  seed(ivec2(gl_FragCoord.xy),fr+1); vec2 uv=(gl_FragCoord.xy+J-.5*vec2(${W},${H}))/${H / 2}.; vec3 d=normalize(ex*uv.x+ey*uv.y+ez*foc); float la=Q(r1,.7548776662)*2.*PI,lr=sqrt(Q(r2,.5698402910))*ap; vec3 fp=C+d*fd/dot(d,ez),p=C+(ex*cos(la)+ey*sin(la))*lr; d=normalize(fp-p); vec3 col=vec3(0),T=vec3(1); vec4 G=vec4(0,0,1,7.); bool wet=false;
  for(int b=0;b<4;b++){ float tm; vec3 n; int id,h=trace(p,d,tm,n,id); if(h==0){ col+=T*(b==0?vec3(.86):(wet?env2(d):env(d))); break; } vec3 x=p+d*tm; float far=smoothstep(60.,260.,length(x.xy)); if(b==0&&far>=1.){ col+=T*.86; break; }
    vec3 alb=vec3(.88); float ink=0.,f0=.04,hh=x.z; 
    if(h==3){ alb=vec3(.0055); ink=1.; f0=.055; } else if(h==2){ alb=BI[id]>5.5?vec3(.0055):exp(-I[int(BI[id])]); ink=1.; } else { hh=ht(x.xy); ink=smoothstep(.008,.035,hh); if(ink>0.){ vec4 c=textureLod(DY,x.xy/68.+.5,0.); float bk=c.a; vec3 ab=mix(c.rgb,vec3(5.2),smoothstep(.25,.8,bk)); vec3 k=exp(-ab*mix(clamp(.25+hh*1.25,0.,1.15),1.,smoothstep(.5,1.,bk))); alb=mix(alb,k,ink); f0=mix(.045,.055,bk); }
      float sd=sdTile(x.xy); if(sd>0.&&wf<101.) sd+=smoothstep(0.,14.,sd)*(9.*(vno(x.xy*.07+3.)-.5)+4.*(vno(x.xy*.19)-.5)); if(sd>0.&&sd>wf&&wf<101.){ alb=mix(alb,vec3(.0055),smoothstep(0.,.35,sd-wf)); ink=exp(-max(sd-max(wf,0.),0.)/2.6)*smoothstep(-6.,14.,wf); f0=.055; float ed=exp(-(sd-max(wf,0.))/1.2)*smoothstep(-6.,8.,wf); vec2 e=vec2(.05,0); n=normalize(vec3(vec2(sdTile(x.xy+e)-sdTile(x.xy-e),sdTile(x.xy+e.yx)-sdTile(x.xy-e.yx))/.1*-ed*.9+vec2(0.),1.)); } }
    if(b==0) G=vec4(n,log(tm)); vec3 y=x+n*.012; float c=max(dot(-d,n),0.),Fr=(f0+(1.-f0)*pow(1.-c,5.))*ink*(1.-flt);
    float u=b==0?Q(r3,.6180339887):rnd0(); float ps=clamp(Fr*1.6+.08*ink,0.,.6)*step(1e-4,Fr); 
    if(u<ps){ T*=Fr/ps; d=reflect(d,n); wet=h==3; if(wet&&d.z<0.) T*=mix(.55,.16,smoothstep(0.,-.5,d.z)); if(d.z<=0.&&n.z>.999) d.z=abs(d.z); p=y; continue; }
    T*=alb*(1.-Fr)/(1.-ps);
    // key softbox, then one bounce of everything else
    { float a=(b==0?Q(r4,.7548776662):rnd0())-.5,g=(b==0?Q(r5,.5698402910):rnd0())-.5; vec3 l=normalize(vec3(-.62+a*.62,.62+g*.7,1.)); float nl=dot(n,l); if(nl>0.&&lit(y,l)) col+=T*vec3(1.,.985,.96)*nl*.62; }
    float a=2.*PI*(b==0?Q(r6,.8191725134):rnd0()),q=rnd0(),s=sqrt(q); d=basis(n)*vec3(cos(a)*s,sin(a)*s,sqrt(1.-q)); p=y; if(b>=1){ if(d.z>0.) col+=T*.5; break; }
    if(max(T.x,max(T.y,T.z))<.012) break; if(br.w>.5&&b==0&&h==3) { if(d.z>0.) col+=T*.5; break; } float t2; vec3 n2; int i2; if(trace(p,d,t2,n2,i2)==0){ col+=T*.5; break; } }
  if(any(isnan(col))) col=vec3(0); col=min(col,vec3(7.)); float l=dot(col,vec3(.3333)); o=vec4(0,0,0,1); o1=vec4(col,l*l); o2=G; }`);
const FIN = program(`${LIB}
uniform sampler2D A,B,PL; uniform vec3 C, ex, ey, ez; uniform float foc,k,gl,flat1,fi,wh,rv; vec3 curve(vec3 x){ x=max(x,0.); return clamp((x*(2.1*x+.05))/(x*(1.95*x+.42)+.09),0.,1.); }
void main(){ vec2 u=gl_FragCoord.xy/vec2(${W},${H}),c=u-.5; vec3 a=texture(A,u).rgb*k,b=texture(B,u).rgb*k; vec3 x=a*(1.-gl)+b*gl*.17; x*=1.-.16*dot(c,c); x=pow(curve(x*1.2),vec3(1./2.2)); x=mix(x,x*x*(3.-2.*x),.35); x=mix(x,vec3(1.),wh); 
  if(rv>0.){ vec2 uv=(gl_FragCoord.xy-.5*vec2(${W},${H}))/${H / 2}.; vec3 d=ex*uv.x+ey*uv.y+ez*foc; vec2 q=C.xy-d.xy*C.z/d.z; float px=C.z/foc/${H / 2}.; vec3 P=texture(PL,plateUv(q)).rgb;
    // hit two: the real colours arrive from the logo outward, pushed along by one wave of black ink
    float r=length(q),w=5.*(vno(q*.09+2.)-.5)+2.2*(vno(q*.27)-.5),f=rv*${(1.15 * Math.hypot(W / H, 1) * 32 / LOGO.fill + 14).toFixed(1)}-r-w; float mask=smoothstep(-.8,.8,${T.FLOOD ? "f" : "f-13."}),wave=${T.FLOOD ? "0." : "smoothstep(-.5,.5,f)*(1.-mask)"};
    ${T.FLOOD ? "mask*=clamp(.5-sdTile(q)/px,0.,1.);" : ""} x=mix(x,vec3(10./255.),wave); x=mix(x,P,max(mask,flat1)); }
  seed(ivec2(gl_FragCoord.xy),int(fi)); x+=(rnd0()+rnd0()-1.)*mix(.008,.003,flat1); o=vec4(x,1); }`);
const ACC = G.layers(), HTX = target(gl.R32F, HN, HN), Dv = new Float32Array(T.DROPS.flat()), I3 = new Float32Array(T.INK.flat()); let dye = [target(gl.RGBA16F, DM, DM), target(gl.RGBA16F, DM, DM)], at = -1;
for (const P of [FLOW, TRACE, INIT]) { gl.useProgram(P.p); gl.uniform3fv(P.u.I, I3); }
// one step of the ink per frame, always from the first frame, so every render gives the same swirl
const advance = (i) => { if (at < 0 || i < at) { at = 0; pass(INIT, dye[0], { D: { v4: Dv } }); } while (at < i) { at++; const t = at / 60; if (t < 9) { pass(FLOW, dye[1], { S: dye[0], t, stir: T.at(t, T.STIR - .6, 1.1) * (1 - .8 * T.at(t, T.RISE - .4, 1.2)), blk: T.at(t, T.BLACK - .9, .9), D: { v4: Dv } }); dye.reverse(); } if (at % 60 === 0) G.settle(); } };
const rig = (t) => G.rig(T.camera(t));
const draw = async (i) => { const t0 = i / 60, end = T.at(t0, T.WORLD + .95, .45), n = end >= 1 ? 1 : SPP; advance(i); G.wipe(ACC); const splashy = T.DROPS.some((q) => t0 > q[2] - .02 && t0 < q[2] + 1.2), G4 = Math.max(1, Math.ceil(n / (splashy ? 16 : 8)));
  for (let k = 0; k < n; k++) { const grp = Math.floor(k / G4), ng = Math.ceil(n / G4), t = t0 + (grp + .5) / ng / 60 * (splashy ? .3 : .6), m = T.magnet(t), S = { t, spr: T.spread(t), mag: m, let_: 0, flt: 0, dr: T.drain(t), D: { v4: Dv } }, b = T.blob(t), cutTo = T.CUTS.find(([a, z]) => t0 >= a - 1e-6 && t0 < z - 1e-6), win = t0 < 2.2 ? [-3, -2, 26] : cutTo && [0, 0, 68] || [0, 0, 68];
    if (k % G4 === 0) { gl.useProgram(BAKE.p); pass(BAKE, HTX, { F: FIELD, ...S, win }); pass(MAXI, MXT, { HT: HTX }); }
    const bd = T.beads(t), bv = new Float32Array(NB * 4), bi = new Float32Array(NB); bd.forEach((q, j) => { bv.set(q.slice(0, 4), j * 4); bi[j] = q[4]; }); gl.useProgram(TRACE.p); gl.uniform1fv(TRACE.u.BI, bi);
    const splash = T.DROPS.some((q) => t > q[2] && t < q[2] + 2), top = (splash ? 6.6 : 1.5) + (m > 0 ? 14.5 : 0) + (S.dr > 0 ? 3.4 : 0);
    pass(TRACE, ACC, { HT: HTX, MX: MXT, DY: dye[0], F: FIELD, ...rig(t), win, J: [(k * .7548776662) % 1, (k * .5698402910) % 1], ap: .16 * (1 - T.at(t, T.DROP, .8)), bp: [b.z, b.r, b.sp, b.let_], bq: [Math.cos(b.tilt * Math.PI / 180), Math.sin(b.tilt * Math.PI / 180), b.h, b.neck], br: [b.rip, b.wob, t, b.on ? 1 : 0], top, wf: T.world(t), t, flt: S.flt, fr: { i: (i * 7 + k) % 4096 }, nb: { i: bd.length }, B: { v4: bv } }, true); if (k % 4 === 3) G.settle(); }
  const CL = G.clean(ACC, n, 2.8), B = G.bloom(CL); pass(FIN, null, { A: CL, B, PL: PLATE, ...rig(t0), k: 1, gl: .10, rv: T.FLOOD ? T.cl((t0 - T.WORLD - .42) / .3) : t0 < T.WORLD ? 0 : 1 - (1 - T.cl((t0 - T.WORLD + 1 / 60) / .75)) ** 2.2, flat1: end, fi: i, wh: 1 - T.at(t0, 0, .8) }); G.settle(); };
G.expose(draw, T.TOTAL);
