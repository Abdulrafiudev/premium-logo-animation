# The music for "Light": six notes, one per colour, stack upward. The beat never stops and never changes speed.
from sound import *
def signature(a,b):                                                             # a: short, low and dry. b: lower, wider, longer. A starting point: write your own for a real brand
    put(slam(41),a,1.25,0,.28); put(brass([38,45,50,57],b-a+.1,.004,.35,1500),a,.75,0,.4); put(bell(62,2.4),a,.16,0,.7); put(harp(50,2.5,.7),a,.55,0,.4)
    put(slam(31,3.4),b,1.6,0,.38); put(brass([26,38,50,57,62,66,69],2.9,.004,2.2,2400),b,1.05,0,.55); put(pad([38,50,57,62,66,69,74],LEN-b,.02,1.8,2200),b,.8,0,.6)
    for i,(m,g) in enumerate([(74,.6),(81,.45)]): put(harp(m,2.6,.7),b+.004,g,(-.25,.25)[i],.6); put(bell(m,3),b,.13*g*2,(.3,-.3)[i],.85)
ig,go,hit,ci,hg,sn,wo=[C[k] for k in('ignite','go','hit','city','high','snap','world')]; J=[ig]+[on(j,4) for j in C['joins']]; M=len(C['speed']); ft=np.arange(M)/60; bt=BT; sn,wo=on(sn),on(wo)
put(drone(hit+.2)*env(int((hit+.2)*F),2,.2),0,.15,0,.2); put(sweep(ig+.15,300,5200),0,.18,0,.5); put(bell(74,4),ig,.20,-.1,.8); put(bell(86,3),ig+.02,.07,.2,.9); put(slam(40,1.6),ig,.42,0,.35)
v=np.interp(T,ft,C['speed'])/26; x=noise(LEN); air=np.zeros((N,2)); bands=[(120,260),(260,560),(560,1200),(1200,2600),(2600,6000)]; fl=np.clip(np.interp(T,ft,C['fly'])/3.2,0,1.25); lv=v+fl; w_=np.hanning(int(.5*F)); lv=fftconvolve(lv,w_/w_.sum(),'same')
for i,(a,b) in enumerate(bands): air+=bp(x,a,b)*(np.exp(-((lv*4.0-i)/1.15)**2)*np.clip(lv*1.6,0,1))[:,None]
put(air,0,.46,0,.25)
put(slam(38,1.4),go,.55,0,.3); k=0                                          # the ride: pulse, bass and only the notes that have joined
while go+k*bt<hit-.3:
    t=go+k*bt; u=(t-go)/(hit-go); put(kick(.62+.2*u),t,1,0,.06); put(bass([26,26,29,24][(k//4)%4]+12,.42),t+(0 if k%2 else .25),.34,0,.05)
    if k%2 and t>3.6: put(clap(),t,.20+.12*u,0,.25)
    have=[m for m,j in zip(SIX,J) if j<=t+.02]
    for h in range(4): m=have[(k*3+h*2)%len(have)]+(12 if h==3 else 0); put(harp(m,1.6,.5+.4*u),t+h*bt/4,(.20+.14*u)*(1 if h%2==0 else .25+.75*u),.6*np.sin((k*4+h)*1.3),.35)
    if t>5.6:
        for h in range(4): put(hp(noise(.05),7000)*np.exp(-np.arange(int(.05*F))/F*90)[:,None],t+h*bt/4,.11 if h%2 else .17,.3*(-1)**h,.1)
    k+=1
for a,b in C['cuts']:
    for z in(a,b): put(hp(noise(.22),900)*np.exp(-np.arange(int(.22*F))/F*22)[:,None],z,.36,0,.35)
for i,(m,j) in enumerate(zip(SIX,J)):
    if i: put(bell(m+12,3),j,.11,(-1)**i*.5,.8)
    put(pad([m-12 if m>62 else m],hit-j+.05,1.4,.06,1000+280*i),j,.20,0,.4)
d=2.0; n=int(d*F); q=np.linspace(0,1,n); put(sweep(d,250,8000)*(q**2.4)[:,None],hit-d,.9,0,.3); put(slam(33,3.6),hit,1.1,0,.35); put(boom(120,31,4,1.1),hit,.5,0,.25)
put(brass([38,50,57,62,66],3.2,.01,2.4,2600),hit,.7,0,.6); put(pad([38,45,50,57,62,66,69,76],ci-hit+1.2,.03,1.3,3000),hit,.8,0,.6)
for i in range(36): put(harp([62,66,69,74,76,78,81,86][i%8]+(12 if 12<i<18 else 0),2.2,.6),hit+bt+i*bt/4,.17,np.sin(i*.8)*.7,.6)
for k in range(1,10):                                                       # the beat keeps walking under the open sky
    t=hit+k*bt; put(kick(.50+.03*k),t,1,0,.08); put(bass([38,38,41,36][(k//2)%4],.42),t+bt/2,.26+.015*k,0,.05)
    for h in(0,2): put(hp(noise(.05),7000)*np.exp(-np.arange(int(.05*F))/F*90)[:,None],t+h*bt/4,.06+.008*k,.3*(-1)**(h//2),.1)
# the city: towers punch up, then a harder groove, then everything climbs into one held breath
for i in range(26): a=on(ci+.5,4)+(i//2)*bt/4; put(boom(85+R.uniform(-15,40),45,.5,8),a,.13+.10*R.uniform(),R.uniform(-.8,.8),.4); put(bell(SIX[i%6]+12,1.4),a,.045,R.uniform(-.8,.8),.7)
g0=on(ci+1.5); k=0; put(sweep(1.4,200,5000)*(np.linspace(0,1,int(1.4*F))**2)[:,None],g0-1.4,.5,0,.3); put(slam(36,1.8),g0,.75,0,.3); put(brass([38,45,50],2,.004,1.5,1800),g0,.6,0,.4)
while g0+k*bt<sn-.05:
    t=g0+k*bt; put(kick(.95),t,1,0,.06); put(bass([38,38,41,36][(k//2)%4],.24),t+bt/2,.5,0,.05); put(bass([38,38,41,36][(k//2)%4],.12),t+bt*.75,.36,0,.05)
    if k%2: put(clap(),t,.42,0,.3)
    for h in range(4): put(harp(([62,69,74,78],[62,69,76,78],[65,69,72,77],[60,67,72,76])[(k//2)%4][h]+(12 if h==2 else 0),1.3,.9),t+h*bt/4,.30,.7*np.sin((k*4+h)*1.1),.35); put(hp(noise(.05),7000)*np.exp(-np.arange(int(.05*F))/F*80)[:,None],t+h*bt/4,.14 if h%2 else .22,.35*(-1)**h,.1)
    if k%2==0 and t<17.9: put(brass(([50,57,62],[50,57,64],[53,57,60],[48,55,60])[(k//2)%4],1.0,.01,.5,1700+150*k),t,.42,0,.35)
    k+=1
t0=on(17.7); d=sn-t0; n=int(d*F); q=np.linspace(0,1,n); put(sweep(d,220,9500)*(q**1.9)[:,None],t0,.30,0,.3); put(np.sin(2*np.pi*np.cumsum(hz(38)*2**(3*q**1.5))/F)*q**2*.8,t0,.11,0,.4); put(brass([38,50,57,62,66,69,74],d,d*.95,.03,3200),t0,.28,0,.4)
for i in range(round(d/bt*4)):                                              # the climb: even sixteenths that grow louder, never faster
    t=t0+i*bt/4; u=i*bt/4/d; put(kick(.10+.34*u*u,60,.2),t,1,0,.1); put(harp(62+[0,2,4,7,9,12,14,16,19,21,24][min(10,int(11*u))]+(12 if i%4==2 else 0),1,.9),t,.08+.15*u,.6*np.sin(i*1.9),.4)
put(sweep(1.1,6000,300),wo,.55,0,.5); signature(sn,wo)
master()
