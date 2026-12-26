# The music for "Ink": six notes, one per colour, fall. The beat never stops and never changes speed.
from sound import *
def signature(a,b):                                                             # a: short, low and dry. b: lower, wider, longer. A starting point: write your own for a real brand
    put(slam(41),a,1.25,0,.28); put(brass([38,45,50,57],b-a+.1,.004,.35,1500),a,.75,0,.4); put(bell(62,2.4),a,.16,0,.7); put(harp(50,2.5,.7),a,.55,0,.4)
    put(slam(31,3.4),b,1.6,0,.38); put(brass([26,38,50,57,62,66,69],2.9,.004,2.2,2400),b,1.05,0,.55); put(pad([38,50,57,62,66,69,74],LEN-b,.02,1.8,2200),b,.8,0,.6)
    for i,(m,g) in enumerate([(74,.6),(81,.45)]): put(harp(m,2.6,.7),b+.004,g,(-.25,.25)[i],.6); put(bell(m,3),b,.13*g*2,(.3,-.3)[i],.85)
st,bl,ri,ga,li,bu,fo,rp,dr,sn,wo=[C[k] for k in('stir','black','rise','gather','lift','burst','form','ripple','drop','snap','world')]; bt=BT; ri,bu,sn,wo=[on(x) for x in(ri,bu,sn,wo)]
put(pad([62,69,76],4.6,1.2,1.4,1500),0,.15,0,.6)
for i,(t,x,r) in enumerate(C['drops']):
    t=on(t)
    m=SIX[5-i]+12; p=0 if i else -.15; n=int(.5*F); q=np.arange(n)/F; f0=330+75*i; f=f0+(f0*1.7)*(1-np.exp(-q*22)); put(np.sin(2*np.pi*np.cumsum(f)/F)*np.exp(-q*13)*np.clip(q/.004,0,1),t+.02,.40,p,.35)
    put(bp(noise(.7),700,6500)*np.exp(-np.arange(int(.7*F))/F*8)[:,None]*np.clip(np.arange(int(.7*F))/F/.008,0,1)[:,None],t,.50,p,.4); put(slam(46,1.0),t,.48+.05*i,p,.25); put(harp(m,3,.8),t,.62,p,.5); put(bell(m,3),t,.10,p,.8); put(sweep(.4,900,5000)*(np.linspace(0,1,int(.4*F))**2.5)[:,None],t-.41,.20,p,.3)
b1=on(C['drops'][0][0])+BT; put(kick(.55),b1,1,0,.12); put(harp(69,2.4,.6),b1,.34,.2,.5); put(harp(74,2.4,.6),b1+BT/2,.30,-.2,.5)   # keeps the pulse between the first two drops
d=ri-st+.3; n=int(d*F); q=np.arange(n)/F; l=np.zeros((n,2))
for i in range(46): a=R.uniform(0,d-.35); e=int(R.uniform(.12,.3)*F); w=np.arange(e)/F; ff=R.uniform(170,620); y=np.sin(2*np.pi*(ff*w+R.uniform(.5,2.2)*ff*w*w))*np.hanning(e); s_=int(a*F); p=R.uniform(-.8,.8); l[s_:s_+e]+=y[:len(l)-s_,None]*np.array([1-p,1+p])*.5
put(l*env(n,.6,.6)[:,None],st+.2,.12,0,.45); k=0; g0=on(C['drops'][-1][0])+bt
put(slam(38,1.6),g0,.6,0,.3)
while g0+k*bt<ri-.3:                                                         # the stir: slow heavy pulse, darkening
    t=g0+k*bt; u=(t-g0)/(ri-g0); put(kick(.7),t,1,0,.08); put(bass([38,36,33,31,29,26][min(k,5)],.42),t,.36,0,.06)
    for h in range(4): put(harp([88,81,78,74,69,66,64,62,57,54,50,45,45,42,38,38,33,33,30,30,26,26,26,26][min(k*4+h,23)],1.8,.6),t+h*bt/4,.30,.6*np.sin((k*4+h)*.9),.45)
    if k%2: put(clap(),t,.22,0,.3)
    k+=1
put(sweep(1.3,200,6500)*(np.linspace(0,1,int(1.3*F))**2.4)[:,None],ri-1.3,.8,0,.3); put(slam(33,3),ri,1.05,0,.35); put(brass([26,38,45,50],2.4,.006,2.0,1500),ri,.95,0,.45)
for i in range(420): a=ri+.02+abs(R.normal(0,.45))+R.uniform(0,.3); e=int(.05*F); w=np.arange(e)/F; ff=R.uniform(2300,7800); put((np.sin(2*np.pi*ff*w)+.5*np.sin(2*np.pi*ff*1.53*w))*np.exp(-w*R.uniform(90,220)),a,.055*R.uniform(.3,1),R.uniform(-.9,.9),.4)
k=1
while ri+k*bt<bu-.05:                                                        # the spikes' march carries on, softer, while the ink leaves the page
    t=ri+k*bt; f=t<ga+.4; put(kick(.75 if f else .55,40),t,1,0,.1); put(brass([26,38],.4,.004,.3,700+160*k),t,.6 if f else .34,0,.2); k+=1
ga=on(ga); d=bu-ga; n=int(d*F); q=np.linspace(0,1,n); put(sweep(d,150,7000)*(q**2)[:,None],ga,.75,0,.4); put(pad([38,45,50,57,62],d+.3,1.8,.15,1300,.3),ga,.7,0,.5); put(np.sin(2*np.pi*np.cumsum(hz(26)*2**(2*q**1.4))/F)*np.clip(q*4,0,1)*np.clip((1-q)*30,0,1),ga,.24,0,.25)   # lifting off the page
for i in range(16): put(harp([38,45,50,52,57,62,64,66,69,74,76,78,81,86,88,90][i],2,.6),bu-4*bt+i*bt/4,.30,np.sin(i*1.1)*.7,.6)
put(slam(35,3),bu,1.15,0,.35); put(brass([38,45,50,57,62],1.8,.004,1.5,2600),bu,1.0,0,.45); put(hp(noise(1.2),2600)*np.exp(-np.arange(int(1.2*F))/F*6)[:,None],bu,.35,0,.6)
for i in range(160): a=bu+abs(R.normal(0,.12)); e=int(.05*F); w=np.arange(e)/F; ff=R.uniform(2300,8200); put(np.sin(2*np.pi*ff*w)*np.exp(-w*R.uniform(80,180)),a,.085*R.uniform(.3,1),R.uniform(-.9,.9),.4)
k=0; g0=bu+bt
while g0+k*bt<sn-.05:                                                        # the letters: the hardest groove in the film
    t=g0+k*bt; c=(k//2)%4; put(kick(.95),t,1,0,.06); put(bass([38,41,36,38][c],.24),t+bt/2,.5,0,.05); put(bass([38,41,36,38][c],.12),t+bt*.75,.36,0,.05)
    if k%2: put(clap(),t,.42,0,.3)
    for h in range(4): put(harp(([62,69,74,78],[65,69,72,77],[60,67,72,76],[62,69,76,81])[c][h],1.3,.9),t+h*bt/4,.29,.7*np.sin((k*4+h)*1.1),.35); put(hp(noise(.05),7000)*np.exp(-np.arange(int(.05*F))/F*80)[:,None],t+h*bt/4,.14 if h%2 else .22,.35*(-1)**h,.1)
    if k%2==0: put(brass(([50,57,62],[53,57,60],[48,55,60],[50,57,64])[c],1.0,.01,.5,1700+150*k),t,.42,0,.35)
    k+=1
for i in range(240): u=R.uniform(); a=rp+1.25*u; e=int(.045*F); w=np.arange(e)/F; put(np.sin(2*np.pi*R.uniform(2600,8000)*w)*np.exp(-w*140),a,.05*R.uniform(.3,1),-.9+1.8*u,.4)
d=sn-dr; put(sweep(d,7000,300)*(np.linspace(0,1,int(d*F))**1.5)[:,None],dr,.70,0,.3); n=int(d*F); q=np.linspace(0,1,n); put(np.sin(2*np.pi*np.cumsum(hz(74)*2**(-3*q**1.6))/F)*q**1.5,dr,.20,0,.3)
put(sweep(.62,300,6000)*(np.linspace(0,1,int(.62*F))**2)[:,None],wo-.62,.35,0,.3); put(sweep(.9,2600,160),wo,.6,0,.5); signature(sn,wo)
master()
