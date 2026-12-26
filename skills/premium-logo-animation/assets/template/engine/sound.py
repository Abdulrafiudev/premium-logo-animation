# The orchestra and the mixing desk. Every sound is made from scratch here, so there is nothing to license.
# A score does "from sound import *", places sounds with put(sound, time, gain, pan, reverb), and ends with master().
import sys,json,numpy as np
from scipy.signal import fftconvolve,butter,sosfilt,lfilter
from scipy.io import wavfile
F=48000; film=sys.argv[1]; C=json.load(open(f'build/{film}/cues.json')); LEN=float(C['len']); N=int(LEN*F); T=np.arange(N)/F; R=np.random.default_rng(7)
KEY=float(C.get('key',0))                                                       # semitones up or down, from film.config.json
dry=np.zeros((N+F*6,2)); wet=np.zeros((N+F*6,2))
BT,Z=C['bt'],C['bar0']
def on(t,d=1):
    """Nearest beat to t (d=4: nearest sixteenth). Put EVERY rhythmic sound through this: one tempo, no exceptions."""
    return Z+round((t-Z)/BT*d)/d*BT
hz=lambda m:440*2**((m+KEY-69)/12)                                              # MIDI note number to pitch; 62 is the D above middle C
SIX=[50,57,62,66,69,76]                                                         # one note per colour: D3 A3 D4 F#4 A4 E5
def put(x,t,g=1.,pan=0.,send=.35):
    """Places sound x (mono or stereo) at t seconds: gain, pan -1..1, reverb 0..1."""
    i=int(t*F)
    if i<0: x=x[-i:]; i=0
    x=x[:len(dry)-i]; p=np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])*1.414; y=x[:,None]*p if x.ndim==1 else x*p; dry[i:i+len(x)]+=y*g*(1-send*.4); wet[i:i+len(x)]+=y*g*send
def bp(x,a,b,o=2): return sosfilt(butter(o,[a/(F/2),min(b/(F/2),.98)],'band',output='sos'),x,axis=0)
def lp(x,a,o=2): return sosfilt(butter(o,a/(F/2),'low',output='sos'),x,axis=0)
def hp(x,a,o=2): return sosfilt(butter(o,a/(F/2),'high',output='sos'),x,axis=0)
def env(n,a,r,p=1.6): t=np.arange(n)/F; d=n/F; return np.clip(t/max(a,1e-4),0,1)**p*np.clip((d-t)/max(r,1e-4),0,1)**p
def harp(m,d=3.2,b=.5):                                                         # plucked string
    f=hz(m); n=int(d*F); P=F/f-.5; k=int(P); fr=P-k; e=np.zeros(n); q=lp(R.uniform(-1,1,k),900+5200*b+f*2,1); q-=q.mean(); e[:k]=q; s=.4985 if m<60 else .4965
    a=np.zeros(k+3); a[0]=1; a[k]-=s*(1-fr); a[k+1]-=s; a[k+2]-=s*fr; y=lfilter([1],a,e); y=y/np.abs(y).max(); return y*np.clip(np.arange(n)/60,0,1)*env(n,.0005,.6)+.25*np.sin(2*np.pi*f*np.arange(n)/F)*np.exp(-np.arange(n)/F*3.5)
def bell(m,d=4,g=1.): n=int(d*F); t=np.arange(n)/F; f=hz(m); return g*sum(a*np.sin(2*np.pi*f*r*t+i)*np.exp(-t*k) for i,(r,a,k) in enumerate([(1,1,1.1),(2.0,.35,1.8),(3.01,.18,2.8),(4.2,.09,4.5),(6.8,.04,7)]))*np.clip(t/.004,0,1)
def pad(ms,d,a,r,br=1400,vib=.12):                                              # warm detuned voices
    n=int(d*F); t=np.arange(n)/F; o=np.zeros((n,2))
    for m in ms:
        for j,c in enumerate((-7,-3,2,6)):
            f=hz(m+c/100); ph=2*np.pi*f*t+vib*np.sin(2*np.pi*(.17+.05*j)*t+j+m); w=sum(np.sin(h*ph+j*h)/h**1.7 for h in range(1,7)); p=(-.7,.35,-.35,.7)[j]; o+=w[:,None]*np.array([1-p,1+p])*.5
    return lp(o,br)/len(ms)**.6*env(n,a,r)[:,None]*.25
def noise(d): return R.normal(0,1,(int(d*F),2))*.3
def boom(f0=95,f1=33,d=3.4,k=1.5): n=int(d*F); t=np.arange(n)/F; f=f1+(f0-f1)*np.exp(-t*9); return np.tanh(1.5*np.sin(2*np.pi*np.cumsum(f)/F))*np.exp(-t*k)*np.clip(t/.003,0,1)
def sweep(d,a,b,q=.5,up=True):                                                  # filtered air that opens or closes
    x=noise(d); n=len(x); o=np.zeros_like(x); K=28; e=n//K
    w=np.hanning(2*e)
    for i in range(K+1):
        s=(i-1)*e; u=i/K; c=a*(b/a)**u; lo=max(0,s); hi=min(n,s+2*e)
        if hi<=lo: continue
        y=bp(x[max(0,lo-2000):hi],c*(1-q*.5),c*(1+q)); o[lo:hi]+=y[-(hi-lo):]*w[lo-s:hi-s,None]
    return o
drone=lambda d,m=38: (lambda t:(np.sin(2*np.pi*hz(m-12)*t)+.5*np.sin(2*np.pi*hz(m)*t+.3*np.sin(t))+.22*np.sin(2*np.pi*hz(m+7)*t)))(np.arange(int(d*F))/F)
def kick(g=1.,f1=44,d=.55): n=int(d*F); q=np.arange(n)/F; f=f1+190*np.exp(-q*38); return g*np.tanh(2.2*np.sin(2*np.pi*np.cumsum(f)/F))*np.exp(-q*7)*np.clip(q/.001,0,1)
def clap(d=.35): n=int(d*F); q=np.arange(n)/F; e=sum(np.exp(-np.abs(q-o)*160)*(q>=o) for o in(0,.011,.023))*.6+np.exp(-np.maximum(q-.03,0)*20)*(q>=.03); return bp(noise(d),900,6500)*e[:,None]
def slam(f1=36,d=2.6): # one hit of the signature: chest thump, crack and a short metal ring
    n=int(d*F); q=np.arange(n)/F; x=np.tanh(2.6*np.sin(2*np.pi*np.cumsum(f1+150*np.exp(-q*30))/F))*np.exp(-q*2.3)*np.clip(q/.0012,0,1); c=hp(noise(d),1500)*np.exp(-q*30)[:,None]; m=bp(noise(d),180,900)*np.exp(-q*9)[:,None]
    return x[:,None]*.95+c*.9+m*.8
def brass(ms,d,a,r,br=2600): # wide bright swell under the hits
    n=int(d*F); q=np.arange(n)/F; o=np.zeros((n,2))
    for m in ms:
        for j,c in enumerate((-9,-3,4,10)): f=hz(m+c/100); w=2*((f*q+j*.37)%1)-1; p=(-.8,.3,-.3,.8)[j]; o+=w[:,None]*np.array([1-p,1+p])*.5
    return lp(o,br,3)/len(ms)**.6*env(n,a,r)[:,None]*.22
def bass(m,d): n=int(d*F); q=np.arange(n)/F; f=hz(m); return np.tanh(1.8*(np.sin(2*np.pi*f*q)+.45*np.sin(4*np.pi*f*q)+.2*np.sin(6*np.pi*f*q)))*np.clip(q/.004,0,1)*np.exp(-q*3.2/d)*np.clip((d-q)/.02,0,1)
# --- quieter, warmer and stranger instruments, so that two brands need not share an orchestra
def _t(d): return np.arange(int(d*F))/F
def marimba(m,d=1.2): t=_t(d); f=hz(m); return (np.sin(2*np.pi*f*t)*np.exp(-t*(3.5+f/260))+.35*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*16)+.12*np.sin(2*np.pi*f*9.2*t)*np.exp(-t*38))*np.clip(t/.002,0,1)*np.clip((d-t)/.05,0,1)
def felt(m,d=2.5,b=.4):                                                         # soft piano, hammers wrapped in felt
    t=_t(d); f=hz(m); o=np.zeros(len(t))
    for h in range(1,9): fh=f*h*np.sqrt(1+.0004*h*h); o+=(b+.12)**(h-1)*sum(np.sin(2*np.pi*fh*(1+c)*t+h) for c in(-.0006,.0005))*np.exp(-t*(.9+.35*h+f/900))*(fh<F/2.2)
    return .5*(o*np.clip(t/.006,0,1)+.25*lp(R.normal(0,1,len(t)),700,1)*np.exp(-t*55))*np.clip((d-t)/.15,0,1)
def upright(m,d=.7): t=_t(d); f=hz(m); return np.tanh(1.3*(np.sin(2*np.pi*f*t+.5*np.exp(-t*14)*np.sin(2*np.pi*f*2*t))+.3*np.sin(4*np.pi*f*t)*np.exp(-t*5)+.25*lp(R.normal(0,1,len(t)),1400,1)*np.exp(-t*70)))*np.exp(-t*2.2/d)*np.clip(t/.005,0,1)*np.clip((d-t)/.05,0,1)
def strings(ms,d,a=.4,r=.8,br=2200):                                            # bowed ensemble, slow vibrato
    t=_t(d); o=np.zeros((len(t),2))
    for m in ms:
        for j,c in enumerate((-8,-3,2,7,11)): f=hz(m+c/100); q=np.cumsum(f*(1+.0028*np.sin(2*np.pi*(4.7+.23*j)*t+j*1.7)*np.clip(t/.6,0,1)))/F; w=2*((q+j*.31)%1)-1; p=(-.8,-.4,0,.4,.8)[j]; o+=w[:,None]*np.array([1-p,1+p])*.4
    return hp(lp(o,br,2),110,1)/len(ms)**.6*env(len(t),a,r,1.2)[:,None]*.25
def choir(ms,d,a=.5,r=.9,vowel='a'):                                            # voices without words: a, o or u
    x=strings(ms,d,a,r,6000); return sum(g*bp(x,c*.88,c*1.13,1) for c,g in {'a':((750,1.3),(1150,.9),(2700,.3)),'o':((430,1.5),(820,.8),(2600,.15)),'u':((330,1.7),(720,.45),(2500,.08))}[vowel])*1.8
def synth(m,d=.4,cut=1800,res=.6,wave='saw'):                                   # analogue bass or lead with a closing filter
    t=_t(d); f=hz(m); q=f*t; w=2*(q%1)-1 if wave=='saw' else np.sign(np.sin(2*np.pi*q))*.7; w=w+.6*(2*((q*1.004+.3)%1)-1); k=np.exp(-t*6/d); y=lp(w,cut,2)*k+lp(w,max(120,cut*.22),2)*(1-k); return np.tanh(1.2*(y+res*bp(w,cut*.8,cut*1.2)*k))*np.clip(t/.003,0,1)*np.clip((d-t)/.02,0,1)*.6
def organ(ms,d,a=.03,r=.2): t=_t(d); return sum(g*np.sin(2*np.pi*hz(m)*h*t+h) for m in ms for h,g in((.5,.4),(1,1),(2,.6),(3,.25),(4,.3),(8,.08)))/len(ms)**.6*.3*(1+.06*np.sin(2*np.pi*6.1*t))*env(len(t),a,r)
def wood(f=1100,d=.12): t=_t(d); return (np.sin(2*np.pi*f*t)+.5*np.sin(2*np.pi*f*1.51*t))*np.exp(-t*60)*np.clip(t/.0006,0,1)
def tom(m=45,d=.6): t=_t(d); f=hz(m); return np.sin(2*np.pi*np.cumsum(f*(1+1.2*np.exp(-t*28)))/F)*np.exp(-t*4.5/d*.6)*np.clip(t/.0015,0,1)*np.clip((d-t)/.03,0,1)+.12*lp(R.normal(0,1,len(t)),2500,1)*np.exp(-t*60)
def shaker(d=.09): t=_t(d); return hp(noise(d),5200)*(np.clip(t/(d*.35),0,1)*np.exp(-np.maximum(t-d*.35,0)*70))[:,None]
def snap(d=.16): t=_t(d); return bp(noise(d),1500,5200)*(np.exp(-t*75)+.35*np.exp(-np.abs(t-.012)*420))[:,None]*1.6
def brush(d=.3): t=_t(d); return bp(noise(d),1800,9000)*(np.clip(t/.03,0,1)*np.exp(-t*13))[:,None]
MODES=dict(major=[0,2,4,5,7,9,11],minor=[0,2,3,5,7,8,10],dorian=[0,2,3,5,7,9,10],lydian=[0,2,4,6,7,9,11],mixolydian=[0,2,4,5,7,9,10],phrygian=[0,1,3,5,7,8,10],pentatonic=[0,2,4,7,9],whole=[0,2,4,6,8,10])
def note(root,mode,k): s=MODES[mode]; return root+12*(k//len(s))+s[k%len(s)]    # the k-th note of a scale, counted from 0. It cannot be out of tune
def master(room=.5,size=1.,bright=1.15,drive=2.4):
    """Writes build/<film>/raw.wav. room: how much reverb (.1 a dry studio, .9 a cathedral); size: how long it rings; bright: treble; drive: .8 gentle and dynamic, 2.4 dense and loud."""
    t=np.arange(int(3.6*F))/F; ir=R.normal(0,1,(len(t),2))*np.exp(-t*1.75/size)[:,None]; ir=lp(hp(ir,220,1),5200,1); ir[:int(.018*F)]*=0; ir/=np.sqrt((ir**2).sum(0)); rev=np.stack([fftconvolve(wet[:,c],ir[:,c])[:len(wet)] for c in(0,1)],1)
    m=(dry+rev*room)[:N]; m=hp(m,28); m=m-.42*lp(m,170,1)+bright*hp(m,1900,1); m*=np.clip((LEN-T)/1.1,0,1)[:,None]**1.4*np.clip(T/.03,0,1)[:,None]; m/=np.abs(m).max(); m=np.tanh(m*drive)/np.tanh(drive)*.8
    wavfile.write(f'build/{film}/raw.wav',F,(m*32767).astype(np.int16))
    s=[20*np.log10(np.sqrt((m[i*F:(i+1)*F]**2).mean())+1e-6) for i in range(int(LEN))]; print(film,'level each second (dB):',' '.join(f'{x:.0f}' for x in s))
