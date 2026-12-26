// "Light", the picture: a ride through the logo carved into black glass, then a city built from it. Path traced on the graphics card.
// TRACE draws the carved logo, CITY the city, FIN the finishing and the flat ending. All timing lives in time.mjs.
import * as G from "../../engine/gl.js"; import * as T from "./time.mjs"; import { LOGO } from "../../engine/data.mjs"; const { gl, W, H, SPP, program, target, pass, clear, FIELD, DIST, PLATE, LIB } = G;
const NL = 6, NS = 9, EB = [1, 3, 5].map((i) => parseInt(LOGO.end.slice(i, i + 2), 16) / 255);
const TRACE = program(`//MRT
${LIB}
uniform sampler2D F,DS; uniform vec3 C, ex, ey, ez; uniform vec2 J; uniform float foc, fd, ap, lev, front, glow, wf, t; uniform int fr,nOn; uniform vec4 L[${NL * NS}], B[${NL}]; uniform float gH; uniform vec3 K[${NL}];
const float DEP=${T.DEPTH.toFixed(1)};
vec2 fld(vec2 p){ return textureLod(F,p/68.+.5,0.).rg; }
float ds(vec2 p){ return textureLod(DS,p/68.+.5,0.).r; }
vec2 nrm(vec2 p){ float e=.05; return normalize(vec2(ds(p+vec2(e,0))-ds(p-vec2(e,0)),ds(p+vec2(0,e))-ds(p-vec2(0,e)))+1e-6); }
// 0 nothing, 1 top, 2 wall, 3 channel floor, 4 outer side
int trace(vec3 p,vec3 d,out float t,out vec3 n){ t=0.; n=vec3(0,0,1); float h=length(d.xy)+1e-6;
  if(p.z>1e-3){ if(d.z>=0.) return 0; t=-p.z/d.z; vec2 q=p.xy+d.xy*t; float b=sdTile(q); if(b<0.){ if(ds(q)>0.) return 1; } else { for(int i=0;i<40;i++){ float s=sdTile(q); if(s<.01){ vec2 e=vec2(.02,0); n=vec3(normalize(vec2(sdTile(q+e)-sdTile(q-e),sdTile(q+e.yx)-sdTile(q-e.yx))),0); return p.z+d.z*t<-DEP-3.?0:4; } t+=max(s,.02)/h; q=p.xy+d.xy*t; if(s>90.) return 0; } return 0; } }
  float tf=d.z<0.?(lev-p.z)/d.z:1e9, tt=d.z>0.?-p.z/d.z:1e9;
  for(int i=0;i<44;i++){ vec2 q=p.xy+d.xy*t; float s=-ds(q); if(t>=tf){ t=tf; n=vec3(0,0,1); return 3; } if(t>=tt) return 0; if(s<.012){ n=vec3(-nrm(q),0); return 2; } t+=max(s,.012)/h; }
  if(t>=tf){ t=tf; return 3; } n=vec3(-nrm(p.xy+d.xy*t),0); return 2; }
bool clearTo(vec3 p,vec3 q){ vec3 d=q-p; float l=length(d); d/=l; float h=length(d.xy)+1e-6,t=.05; for(int i=0;i<22;i++){ if(t>=l) return true; vec3 x=p+d*t; if(x.z>0.) { return d.z>0.||q.z>0.; } float s=-ds(x.xy); if(s<.004) return false; t+=max(s,.05)/h; } return true; }
// thin bright tubes plus their glow in the haze
vec3 tubes(vec3 p,vec3 d,float tm,bool haze){ vec3 c=vec3(0); for(int k=0;k<${NL};k++){ vec4 S=B[k]; if(S.w<0.) continue; vec3 H=L[k*${NS}].xyz-p; float on=L[k*${NS}].w;
    if(haze){ float t0=dot(H,d),D=sqrt(max(dot(H,H)-t0*t0,.03)); c+=K[k]*on*(atan((tm-t0)/D)+atan(t0/D))/D*(.011-.0012*float(nOn)); }
    vec3 q=S.xyz-p; float tq=dot(q,d); if(tq<-S.w||dot(q,q)-tq*tq>S.w*S.w) continue; float a=0.;
    for(int i=0;i<${NS - 1};i++){ vec4 A=L[k*${NS}+i],Z=L[k*${NS}+i+1]; if(A.w+Z.w<.002) continue; vec3 u=Z.xyz-A.xyz,w=A.xyz-p; { vec3 q0=w+u*.5; float q1=dot(q0,d),q2=length(u)*.5+.22; if(dot(q0,q0)-q1*q1>q2*q2) continue; } float uu=dot(u,u)+1e-6,ud=dot(u,d),uw=dot(u,w),dw=dot(d,w),s=clamp((ud*dw-uw)/max(uu-ud*ud,1e-5),0.,1.); vec3 m=w+u*s; float tt=clamp(dot(m,d),0.,tm); vec3 e=m-d*tt; float r2=dot(e,e),st=mix(A.w,Z.w,s); st*=st; float r=.03+.05*st; a=max(a,exp(-r2/(r*r))*st); }
    vec3 e=H-d*clamp(dot(H,d),0.,tm); float h2=dot(e,e); c+=K[k]*(a*9.+on*exp(-h2/.02)*16.)+(K[k]*.4+.6)*on*exp(-h2/.004)*22.; } return c; }
// what the flooded channels give off
vec3 flood(vec2 p){ float g=fld(p).g,x=front-g+1.6*sin(g*.55+t*2.)+1.1*sin(p.x*.9-p.y*.7+t*3.); if(x<0.) return vec3(0); float q=x/15.; vec3 w=vec3(glow),c=w; if(q<6.){ int i=int(q); c=mix(K[i]*1.15,i==5?w:K[i+1]*1.15,smoothstep(.35,1.,fract(q))); } return c*smoothstep(0.,1.2,x); }
vec3 back(vec3 p,vec3 d){ if(d.z>-.02) return vec3(0); float t=(-DEP-3.-p.z)/d.z; vec2 q=p.xy+d.xy*t; float s=sdTile(q),x=wf-s; if(x<0.) return vec3(0); float a=x/9.; vec3 c=vec3(2.2); if(a<6.){ int i=int(a); c=mix(K[i]*1.4,i==5?vec3(2.2):K[i+1]*1.4,fract(a)); } return c*smoothstep(0.,3.,x)*(1.-.3*exp(-max(s+1.5,0.)/5.)); }
void main(){ seed(ivec2(gl_FragCoord.xy),0); float r1=rnd0(),r2=rnd0(),r3=rnd0(),r4=rnd0(),r5=rnd0(),r6=rnd0(); float f=float(fr);
#define Q(a,k) fract(a+f*k)
  seed(ivec2(gl_FragCoord.xy),fr+1);
  vec2 uv=(gl_FragCoord.xy+J-.5*vec2(${W},${H}))/${H / 2}.; vec3 d=normalize(ex*uv.x+ey*uv.y+ez*foc); float la=Q(r1,.7548776662)*2.*PI,lr=sqrt(Q(r2,.5698402910))*ap; vec3 fp=C+d*fd/dot(d,ez),p=C+(ex*cos(la)+ey*sin(la))*lr; d=normalize(fp-p);
  vec3 col=vec3(0),T=vec3(1),sharp=vec3(0); vec4 G=vec4(0,0,1,6.);
  for(int b=0;b<3;b++){ float tm; vec3 n; int h=trace(p,d,tm,n); if(h==0) tm=400.; { vec3 q=T*tubes(p,d,min(tm,90.),b==0); if(b==0) sharp+=q; else col+=q; } if(h==0){ vec3 q=T*back(p,d); if(b==0) sharp+=q; else col+=q; break; }
    vec3 x=p+d*tm; float z=x.z,rough=.12,f0=.09; vec3 alb=vec3(.02),e=vec3(0);
    if(h==3){ e=flood(x.xy); float k=smoothstep(.02,.4,dot(e,vec3(.33))); if(b==0) sharp+=e; else col+=T*e*.8; if(k>.6) break; rough=.05+.10*vno(x.xy*1.7); f0=.22; vec2 w=vec2(vno(x.xy*2.3+t*.2)-.5,vno(x.xy*2.3+9.)-.5)*.05; n=normalize(vec3(w,1)); }
    else if(h==2){ float g=fld(x.xy).g, zz=z+DEP, bay=floor(g/4.2), v=min(fract(g/4.2),1.-fract(g/4.2))*4.2, rz=zz/1.25, fl=floor(rz), fz=fract(rz)-.5; float hh=hash(vec2(bay,fl)+3.1), big=hash(vec2(floor(g/8.4),floor(fl/3.)));
      rough=.05+.10*hh; f0=.20+.30*hh; alb=vec3(.022); float bev=smoothstep(.36,.5,abs(fz))*sign(fz); n=normalize(n+vec3(0,0,bev*.55)+vec3(vec2(-n.y,n.x)*(hh-.5)*.03,0)); if(v<.05){ f0=.02; alb=vec3(.004); } if(abs(fz)>.485) f0*=.1;
      if(big>.55){ float ln=abs(fract(zz*2.4)-.5); f0*=ln<.17?.12:1.; }
      // inlaid lines that wake up as the lights go by
      float be=g-gH, w=step(0.,be)*exp(-be/9.)*smoothstep(0.,.6,be); if(w>.003){ float id=hash(vec2(bay,fl)+21.7), on=step(.60,id)*step(.14,v), y=abs(fz+.12), dash=step(.5,fract(g*(id>.86?1.9:.24)+id*9.)); float ink=on*(id>.8?dash:1.)*smoothstep(.055,.03,y); vec3 kc=K[int(hash(vec2(bay*1.7,fl+4.))*float(max(nOn,1)))%6]; e=kc*ink*w*5.; if(b==0) sharp+=e; else col+=T*e; } }
    else if(h==1){ rough=.10; f0=.05; alb=vec3(.012); if(b==0){ float s=fld(x.xy).r; e=vec3(0); } }
    else { rough=.2; f0=.08; alb=vec3(.02); }
    if(b==0) G=vec4(n,log(tm)); vec3 y=x+n*.02;
    // direct light from one random point on the six lights
    { int k=int(Q(b==0?r3:rnd0(),.6180339887)*${NL}.),i=int((b==0?Q(r4,.8191725134):rnd0())*${NS}.); vec4 A=L[k*${NS}+i]; if(A.w>.002){ vec3 l=A.xyz+(vec3(rnd0(),rnd0(),rnd0())-.5)*.5-y; float dd=dot(l,l); vec3 u=l/sqrt(dd); float nl=dot(n,u); if(nl>0.&&clearTo(y,y+l)){ vec3 hv=normalize(u-d); float a=max(rough*rough,.012),nh=dot(n,hv),D=a*a/(PI*pow(nh*nh*(a*a-1.)+1.,2.)); col+=T*min(K[k]*A.w*${NL * NS}.*1.5*nl/(dd+.35)*(alb+min(f0*D*.18,3.)),vec3(10.)); } } }
    if(rnd0()<.3&&h!=1){ T*=alb/.3*1.2; float a=2.*PI*rnd0(),s=sqrt(rnd0()); d=basis(n)*vec3(cos(a)*s,sin(a)*s,sqrt(1.-s*s)); }
    else { float a=2.*PI*(b==0?Q(r5,.7548776662):rnd0()),q=b==0?Q(r6,.5698402910):rnd0(),al=rough*rough,ct=sqrt((1.-q)/(1.+(al*al-1.)*q)),st=sqrt(1.-ct*ct); vec3 m=basis(n)*vec3(cos(a)*st,sin(a)*st,ct); float c=max(dot(-d,m),0.); T*=(f0+(1.-f0)*pow(1.-c,5.))/(h!=1?.7:1.); d=reflect(d,m); if(dot(d,n)<=0.) break; }
    if(max(T.x,max(T.y,T.z))<.012) break; p=y; }
  if(any(isnan(col))) col=vec3(0); col=min(col,vec3(9.)); float l=dot(col,vec3(.3333)); o=vec4(min(sharp,vec3(60.)),1); o1=vec4(col,l*l); o2=G; }`);
// The city. Every block is the logo; blocks grow out of the dark as the light reaches them.
const CITY = program(`//MRT
${LIB}
uniform sampler2D DS; uniform vec3 C, ex, ey, ez; uniform vec2 J; uniform float foc, fd, ap, glow, wht, t, alt; uniform int fr; uniform vec3 K[${NL}];
const float P=${T.PITCH.toFixed(1)},GND=110.,ZM=96.;
float ds(vec2 p){ return max(abs(p.x),abs(p.y))>33.9?9.:textureLod(DS,p/68.+.5,0.).r; }
vec2 big(vec2 c){ return (c*P-vec2(${T.GC.map((v) => v.toFixed(1)).join()}))/${T.GS.toFixed(1)}; }
float born(vec2 c){ return ${(T.CITY + .42).toFixed(2)}+.56*log(1.+length(c*P)/70.)+.4*hash(c+3.7); }
float topOf(vec2 c){ if(dot(c,c)<.5) return 0.; if(sdTile(big(c))>-.2) return -999.; float u=clamp((t-born(c))/1.25,0.,1.),h=hash(c*1.7+11.),v=1.-pow(1.-u,3.)*(1.+2.2*u); float H=mix(-62.,34.,h)+(hash(c+40.)>.84?46.:0.); return mix(-GND-1.,H,v); }
// 0 nothing, 1 roof, 2 wall, 3 street
int trace(vec3 p,vec3 d,int N,out float tm,out vec3 n,out vec2 c,out vec2 q){ tm=0.; n=vec3(0,0,1); c=vec2(0); q=vec2(0); vec2 dd=d.xy+vec2(lessThan(abs(d.xy),vec2(1e-6)))*1e-6; float h=length(dd); if(p.z>ZM){ if(d.z>=0.) return 0; tm=(ZM-p.z)/d.z; } float tg=d.z<0.?(-GND-p.z)/d.z:1e9;
  for(int i=0;i<N;i++){ vec2 x=p.xy+dd*tm; c=floor(x/P+.5); vec2 e=((c+.5*sign(dd))*P-p.xy)/dd; float te=min(e.x,e.y),zc=topOf(c); 
    if(min(p.z+d.z*tm,p.z+d.z*te)<zc){ float s=tm; bool k=false; for(int j=0;j<18;j++){ float a=sdTile(p.xy+dd*s-c*P); if(a<.02){ k=true; break; } s+=max(a,.03)/h; if(s>te) break; }
      if(k){ if(p.z+d.z*s<=zc){ if(s<tg){ tm=s; q=p.xy+dd*s-c*P; vec2 o=vec2(.05,0); n=vec3(normalize(vec2(sdTile(q+o)-sdTile(q-o),sdTile(q+o.yx)-sdTile(q-o.yx))),0); return 2; } } else if(d.z<0.){ s=(zc-p.z)/d.z; q=p.xy+dd*s-c*P; if(s<=te+.01&&sdTile(q)<.02){ tm=s; return 1; } } } }
    if(tg<=te){ tm=tg; q=p.xy+dd*tg-c*P; return 3; } if(d.z>0.&&p.z+d.z*te>ZM) return 0; tm=te+4e-3+te*3e-7; } return 0; }
vec3 tint(vec2 c){ return K[int(hash(c*3.1+5.)*5.999)]; }
float lit(vec2 c){ return dot(c,c)<.5?1.:smoothstep(.35,-.35,ds(big(c))); }
vec3 haze(vec3 p,vec3 d,float tm){ float k=d.z/75.; if(abs(k)<1e-6) k=1e-6; float od=exp(-(p.z+GND)/75.)*(1.-exp(-clamp(k*tm,-60.,60.)))/k; return vec3(.020,.018,.050)*(1.-exp(-max(od,0.)/900.))*(1.-alt)*smoothstep(${(T.CITY + .6).toFixed(2)},${(T.CITY + 3.4).toFixed(2)},t)*1.5; }
void main(){ seed(ivec2(gl_FragCoord.xy),0); float r1=rnd0(),r2=rnd0(),r5=rnd0(),r6=rnd0(),f=float(fr);
#define Q(a,k) fract(a+f*k)
  seed(ivec2(gl_FragCoord.xy),fr+1); vec2 uv=(gl_FragCoord.xy+J-.5*vec2(${W},${H}))/${H / 2}.; vec3 d=normalize(ex*uv.x+ey*uv.y+ez*foc); float la=Q(r1,.7548776662)*2.*PI,lr=sqrt(Q(r2,.5698402910))*ap; vec3 fp=C+d*fd/dot(d,ez),p=C+(ex*cos(la)+ey*sin(la))*lr; d=normalize(fp-p);
  vec3 col=vec3(0),T=vec3(1),sharp=vec3(0); vec4 G=vec4(0,0,1,9.);
  for(int b=0;b<3;b++){ float tm; vec3 n; vec2 c,q; int h=trace(p,d,b==0?90:26,tm,n,c,q); vec3 fg=haze(p,d,h==0?9e3:tm); if(b==0) sharp+=fg; else col+=T*fg; if(h==0) break; float fade=exp(-max(tm-max(p.z-ZM,0.)/max(-d.z,.02),0.)/5200.); T*=fade;
    vec3 x=p+d*tm,e=vec3(0); float rough=.12,f0=.06,L=lit(c),on=dot(c,c)<.5?1.:smoothstep(.25,.9,(t-born(c))/1.25); vec3 kc=tint(c); if(dot(c,c)<.5) kc=vec3(1);
    if(h==1){ float s=ds(q); vec3 full=mix(kc*1.55,vec3(glow),dot(c,c)<.5?1.:wht); float m=smoothstep(.05,-.05,s); e=full*(L*m*on+(1.-L)*.022*m*on*(1.-alt)); e+=full*L*on*alt*1.2*(1.-m); e+=full*L*on*.10*exp(-max(s,0.)/1.6)*(1.-m)*(dot(c,c)<.5?smoothstep(0.,1.2,t-${T.CITY.toFixed(2)}):1.); rough=.09; f0=.06; }
    else if(h==2){ float u=dot(q,vec2(-n.y,n.x)),z=x.z+GND,fl=floor(z/4.),fz=fract(z/4.)-.5,ba=floor(u/7.),id=hash(vec2(fl,c.x*7.+c.y*3.)),hh=hash(vec2(ba+c.x*13.,fl+c.y*5.)); vec2 nn=n.xy; rough=.05+.09*hh; f0=.16+.26*hh; n=normalize(n+vec3(vec2(-nn.y,nn.x)*(hh-.5)*.02,smoothstep(.38,.5,abs(fz))*sign(fz)*.4));
      float band=step(.84,id)*smoothstep(.13,.08,abs(fz+.1)),win=step(.955,hash(vec2(floor(u/2.2)+c.y*17.,fl*3.+c.x)))*smoothstep(.30,.24,abs(fz))*smoothstep(.46,.40,abs(fract(u/2.2)-.5)); float w=mix(.10,1.,L)*on*(1.-alt*.9);
      e=kc*(band*3.8+win*1.1)*w; float up=topOf(c)-x.z; e+=kc*L*on*(2.6*smoothstep(.55,.35,up)+.16*exp(-up/7.)); }
    else { vec2 a=P*.5-abs(q); bool ns=a.x<a.y; float off=ns?q.x-sign(q.x)*P*.5:q.y-sign(q.y)*P*.5,al=ns?x.y:x.x; rough=.05+.16*vno(x.xy*.11); f0=.10; vec2 st=floor(x.xy/P); float line=ns?st.x+step(P*.5,mod(x.x,P)):st.y+step(P*.5,mod(x.y,P));
      if(sdTile(big(c))<0.){ for(int k=-1;k<=1;k+=2){ float o_=off-float(k)*(4.+0.*al); for(int m=0;m<2;m++){ float y=o_-float(k*m)*4.6,v=float(k)*(150.+60.*hash(vec2(line,float(k*3+m)))),s=(al-v*t)/170.+hash(vec2(line+9.,float(k+m*5)))*7.,i=floor(s),g=fract(s); if(k<0) g=1.-g; float len=.25+.5*hash(vec2(i,line+float(m)*3.)); float tr=step(.35,hash(vec2(i*3.,line+float(k*2+m))))*smoothstep(1.-len,1.,g)*step(g,.995); tr*=tr; e+=K[int(hash(vec2(i,line*3.+float(m)))*5.999)]*tr*exp(-y*y/.5)*7.*on*(1.-.85*alt); } } }
      e+=kc*L*on*.05*exp(-max(sdTile(q),0.)/9.); }
    if(b==0){ sharp+=e*fade; G=vec4(n,log(tm)); } else col+=T*min(e,vec3(6.));
    if(h==1&&dot(e,vec3(.33))>.5) break; p=x+n*.06;
    float a=2.*PI*(b==0?Q(r5,.7548776662):rnd0()),qq=b==0?Q(r6,.5698402910):rnd0(),al=rough*rough,ct=sqrt((1.-qq)/(1.+(al*al-1.)*qq)),st=sqrt(1.-ct*ct); vec3 m=basis(n)*vec3(cos(a)*st,sin(a)*st,ct); float cc=max(dot(-d,m),0.); T*=f0+(1.-f0)*pow(1.-cc,5.); d=reflect(d,m); if(dot(d,n)<=0.) break; if(max(T.x,max(T.y,T.z))<.012) break; }
  if(any(isnan(col))) col=vec3(0); col=min(col,vec3(9.)); float l=dot(col,vec3(.3333)); o=vec4(min(sharp,vec3(60.)),1); o1=vec4(col,l*l); o2=G; }`);
const FIN = program(`${LIB}
uniform sampler2D A,B,F,PL; uniform vec3 C, ex, ey, ez, eb; uniform float foc,k,gl,flat1,ex0,fi,fl,dw,sn; uniform vec3 go;
float mk(vec2 p){ vec2 c=clamp(p,-33.8,33.8); float d=textureLod(F,c/68.+.5,0.).r,e=length(p-c); return e>0.?length(vec2(max(d,0.),e)):d; }
float sil(vec2 p){ return BOXED?sdTile(p):mk(p); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=gl_FragCoord.xy/vec2(${W},${H}); vec2 c=u-.5; vec3 a=texture(A,u).rgb*k, b=texture(B,u).rgb*k; 
  float ca=dot(c,c)*.006*(1.-flat1); a.r=texture(A,.5+c*(1.-ca)).r*k; a.b=texture(A,.5+c*(1.+ca)).b*k;
  vec3 x=(a+b*gl)*ex0+fl*vec3(1.,.97,1.)*(6.*exp(-dot(c,c)*9.)+1.4); x*=1.-.55*dot(c,c)*(1.-flat1); x=pow(aces(x*.82),vec3(1./2.2)); 
  if(flat1>0.){ vec2 uv=(gl_FragCoord.xy-.5*vec2(${W},${H}))/${H / 2}.; vec3 d=ex*uv.x+ey*uv.y+ez*foc; vec2 q=(C.xy-d.xy*C.z/d.z-go.xy)/go.z; float px=C.z/go.z/foc/${H / 2}.; vec3 P=texture(PL,plateUv(q)).rgb;
    // daybreak: plain sunlight comes over the edge, the logo throws one long shadow, and it shortens as the sun climbs
    float m=clamp(.5-mk(q)/px,0.,1.),s=clamp(.5-sil(q)/px,0.,1.),sh=BOXED?.16*exp(-max(sil(q+vec2(0,2.2)),0.)/4.5):0.,ri=smoothstep(0.,1.,dw); vec2 sd=normalize(vec2(.80,-.60)); float s0=dot(q,sd),day=smoothstep(0.,1.,(mix(-95.,330.,1.-pow(1.-dw,1.9))-s0)/110.); day=day*day*(3.-2.*day)*(.80+.20*smoothstep(.1,.7,dw));
    float len=170.*pow(1.-ri,1.6)+2.,lo=0.; for(int i=0;i<40;i++){ float j=(float(i)+.5)/40.,w=.35+7.*j*(len/170.); lo=max(lo,smoothstep(w,-w,sil(q-sd*len*j))*(1.-.55*j)); }
    float g=day*(1.-lo*.93*(1.-smoothstep(.62,1.,dw)))*mix(1.,1.-sh,smoothstep(.5,1.,dw)); vec2 o_=vec2(.05,0),nn=normalize(vec2(sil(q+o_)-sil(q-o_),sil(q+o_.yx)-sil(q-o_.yx))+1e-6); float rim=BOXED?exp(-abs(sil(q)+.22)/.16)*max(dot(nn,-sd),0.)*day*(1.-smoothstep(.55,1.,dw)):0.;
    vec3 dark=mix(vec3(0.),vec3(1.),m),Pin=BOXED?texture(PL,plateUv(q-nn*max(sil(q)+.22,0.))).rgb:P,in_=mix(dark,Pin,smoothstep(.05,.5,day))+rim*.8*(1.-m); vec3 e=mix(g*mix(vec3(1.,.985,.96),vec3(1),smoothstep(.4,1.,dw))*eb,in_,s); e=mix(e,P*(1.-(1.-s)*sh),smoothstep(.9,1.,dw));
    float hd=max(mk(q),0.); e+=sn*(1.-m)*(.75*exp(-hd/2.2)+.38*exp(-hd/15.)); x=mix(x,e,flat1); }
  seed(ivec2(gl_FragCoord.xy),int(fi)); x+=(rnd0()+rnd0()-1.)*mix(.012,.003,flat1); o=vec4(x,1); }`);
const GEO = (() => { const N = T.PATH.length, px = new Float32Array(2048 * 2048 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, FIELD.b); gl.readPixels(0, 0, 2048, 2048, gl.RGBA, gl.FLOAT, px); return T.PATH.map(([x, y]) => px[(Math.round((y / 68 + .5) * 2048) * 2048 + Math.round((x / 68 + .5) * 2048)) * 4 + 1]); })(), geo = (s) => GEO[Math.round(T.cl(s / .05, 0, GEO.length - 1))];
const ball = (L) => Array.from({ length: NL }, (_, k) => { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], on = 0; for (let j = 0; j < NS; j++) { const q = L.slice((k * NS + j) * 4, (k * NS + j) * 4 + 4); if (q[3] < .002) continue; on = 1; for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], q[c]); hi[c] = Math.max(hi[c], q[c]); } } return on ? [...lo.map((v, c) => (v + hi[c]) / 2), Math.hypot(...lo.map((v, c) => hi[c] - v)) / 2 + .45] : [0, 0, 0, -1]; }).flat();
const ACC = G.layers(), K = new Float32Array(T.COL.flatMap((c, i) => c));
const rig = (t) => G.rig(T.camera(t));
const draw = async (i) => { const t0 = i / 60, city = t0 > T.CITY, alt = T.at(t0, 18.3, 2), end = T.at(t0, T.SNAP - .02, .035), n = end >= 1 ? 1 : SPP; G.wipe(ACC);
  for (let k = 0; k < n; k++) { const t = t0 + ((k * .6180339887 + .5) % 1) / 60 * .62, R = rig(t), L = []; for (let a = 0; a < NL; a++) for (let j = 0; j < NS; j++) { const tau = .27 * (j / (NS - 1)) ** 1.25, q = T.light(a, t - tau); L.push(q[0], q[1], q[2], q[3] * (1 - j / (NS - 1)) ** 1.1 * (t < T.GO ? Math.exp(-j * .3) : 1)); }
    if (city) pass(CITY, ACC, { DS: DIST, ...R, J: [(k * .7548776662) % 1, (k * .5698402910) % 1], ap: .12 * T.at(t, T.CITY + 1, 1) * (1 - T.at(t, 17.8, .6)), glow: T.glowUp(t), wht: T.at(t, 18.9, 1.5), alt, t, fr: { i: (i * 7 + k) % 4096 } }, true); else
    pass(TRACE, ACC, { F: FIELD, DS: DIST, ...R, J: [(k * .7548776662) % 1, (k * .5698402910) % 1], ap: t < T.HIT ? .035 : .03 * (1 - T.at(t, T.HIT, 1.5)), lev: Math.min(T.level(t), -.002), front: T.flood(t), glow: T.glowUp(t), wf: T.world(t), t, fr: { i: (i * 7 + k * 1) % 4096 }, L: { v4: new Float32Array(L) }, B: { v4: new Float32Array(ball(L)) }, gH: t < T.IGNITE ? 999 : geo(T.lead(t) + .5) - (t < T.GO ? 1.5 : 0), nOn: { i: T.JOIN.filter((j) => !j || t > j.t).length } }, true); if (k % 4 === 3) { gl.flush(); if (k % 12 === 11) G.settle(); } }
  const CL = G.clean(ACC, n), B = G.bloom(CL), R = rig(t0); pass(FIN, null, { A: CL, B, F: FIELD, PL: PLATE, eb: EB, ...R, k: 1, gl: .055 * (1 - .75 * T.at(t0, T.HIT + 2.4, 1.5)), flat1: end, dw: T.cl((t0 - T.WORLD) / 1.45) ** .72, sn: Math.exp(-Math.max(0, t0 - T.SNAP) * 5.5), go: city ? [...T.GC, T.GS] : [0, 0, 1], ex0: (T.CUTS.some(([a, b, k]) => k === "above" && t0 >= a - 1e-6 && t0 < b - 1e-6) ? 1.7 : 1) + 2.2 * Math.exp(-Math.max(0, t0 - T.HIT) * 3.2) * T.at(t0, T.HIT - .03, .06), fi: i, fl: T.at(t0, T.HIT - .05, .07) * Math.exp(-Math.max(0, t0 - T.HIT - .03) * 11.) }); G.settle(); };
for (const P of [TRACE, CITY]) { gl.useProgram(P.p); gl.uniform3fv(P.u.K, K); }
G.expose(draw, T.TOTAL);
