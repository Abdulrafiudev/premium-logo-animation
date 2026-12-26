# Tests a finished film: planned cuts only, exact logo at the end, steady sound, hits on time, right loudness.
import sys,json,re,subprocess,numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfiltfilt
C=json.load(open(sys.argv[1])); f=C['file']; bad=0; SW,SH=C.get('small',[480,270])
def say(ok,name,detail=''):
    global bad; bad+=not ok; print(('PASS  ' if ok else 'LOOK  ')+name+(': '+detail if detail else ''))
ff=lambda *a:subprocess.run(['ffmpeg','-nostdin',*a],capture_output=True)
if C.get('idea'): print('IDEA  '+C['idea'])
if 'left' in C: say(not C['left'],'nothing of the empty stage is left','still marked PLACEHOLDER: '+', '.join(C['left']) if C['left'] else '')
v=np.frombuffer(ff('-v','error','-i',f,'-vf',f'scale={SW}:{SH}','-fps_mode','passthrough','-f','rawvideo','-pix_fmt','gray','-').stdout,np.uint8).reshape(-1,SH,SW).astype(np.int16)
say(len(v)==C['total'],'length',f"{len(v)} of {C['total']} frames")
d=np.array([np.abs(v[i]-v[i-1]).mean() for i in range(1,len(v))]); med=lambda i:np.median(np.r_[d[max(0,i-4):i],d[i+1:i+5]])
j=[(i+1)/60 for i in range(4,len(d)-4) if d[i]>2.2*med(i)+1.2]; un=[round(t,2) for t in j if all(abs(t-p)>.09 for p in C['planned'])]
say(not un,'every sudden jump is a planned cut or hit',f'unplanned at {un} s: look at the frames on both sides' if un else f'{len(j)} jumps, all planned')
q=[n/60 for n in range(60,len(v)-4,60) if d[n-1]>1.7*med(n-1)+.35 and all(abs(n/60-p)>.09 for p in C['planned'])]
say(not q,'one-second pieces join cleanly',f'check around {q} s' if q else '')
say(d[-30:].max()<.25,'the closing logo stands still',f'largest change {d[-30:].max():.2f}')
import tempfile,os; t=tempfile.mkdtemp(); raw=lambda *a:np.frombuffer(ff('-v','error',*a,'-f','rawvideo','-pix_fmt','rgb24','-').stdout,np.uint8).astype(int)
Z2=['-vf','scale=960:-2:flags=area']; a=raw('-sseof','-0.02','-i',f,*Z2); b=raw('-i',C['plate'],*Z2); n=min(len(a),len(b)); a=a[-len(b):] if len(a)>=len(b) else a
e=np.abs(a-b).reshape(-1,3).max(1) if len(a)==len(b) else np.array([255]); say((e>60).mean()<.002,'the film ends on the exact logo',f'{(e>60).mean()*100:.3f}% of pixels differ clearly')
if len(a)==len(b):                                                                                              # away from the edges, even a small shift of a brand colour counts
    from scipy.ndimage import maximum_filter,minimum_filter
    P=b.reshape(-1,960,3); even=(maximum_filter(P,(7,7,1))-minimum_filter(P,(7,7,1))).max(2).ravel()<6; c=(e[even]>12).mean() if even.any() else 0; say(c<.001,'the closing colours are the logo\'s own',f'{c*100:.2f}% of the even areas are off' if c>=.001 else '')
def loud(p): r=ff('-i',p,'-vn','-af','ebur128=peak=true','-f','null','-').stderr.decode(); return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',r)[-1]),float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS',r)[-1])
for p in [f]+([C['ident']] if C['ident'] else []): i,k=loud(p); say(-17<i<-12.5 and k<-1,'loudness of '+('the ident' if p!=f else 'the film'),f'{i} LUFS, peak {k} dBFS (aim for about -14, peak below -1)')
F,m=wavfile.read(C['raw']); m=m.astype(float).mean(1)/32768; B,Z=C['beat'],C['bar0']; H=C['hits']; end=H[-1] if H else len(m)/F-3; db=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-6)
lo=sosfiltfilt(butter(4,[35/(F/2),160/(F/2)],'band',output='sos'),m); g=np.sqrt(np.convolve(lo**2,np.ones(720)/720,'same'))[::48]; a=np.r_[np.zeros(6),np.clip(g[12:]-g[:-12],0,None),np.zeros(6)]; th=.33*np.percentile(a,99)
t=np.array([i for i in range(150,len(a)-150) if a[i]==a[i-150:i+151].max() and a[i]>th])/1000; t=t[(t>Z-.3)&(t<end+.4)]; top=lambda c:g[max(0,int(c*1000)-10):int(c*1000)+90].max(); usual=np.median([top(x) for x in t]) if len(t) else 0
rise=lambda c:20*np.log10((g[max(0,int(c*1000)-10):int(c*1000)+90].max()+1e-6)/(g[max(0,int(c*1000)-70):int(c*1000)+5].min()+1e-6))
beats=lambda x,y:[b for b in Z+np.arange(round((end-Z)/B)+1)*B if x+.2*B<b<x+y-.2*B]                              # the beats that should sound inside a gap
w=[(round(float(x),1),round(float(y),2)) for x,y in zip(t,np.diff(t)) if y>1.45*B and (y>2.5*B or not beats(x,y) or min(rise(b) for b in beats(x,y))<5 or min(top(b) for b in beats(x,y))<.4*usual)]
if C.get('pulse',True): say(not w,'the beat never drops out',f'no low hit for a while at {w} (second, length)' if w else f'{len(t)} low hits')
x=np.arange(Z,end-.03,.025); l=np.array([db(m[int(s*F):int((s+.05)*F)]) for s in x]); dip=[round(float(x[i]),2) for i in range(4,len(l)-4) if l[i]<np.median(l[max(0,i-20):i+20])-11 and l[i]<l[max(0,i-4):i].max()-7]   # a sudden drop, not a note dying away
say(not dip,'no sudden holes in the sound',f'at {dip[:8]} s' if dip else '')
hi=sosfiltfilt(butter(3,[2500/(F/2),12000/(F/2)],'band',output='sos'),m); r=np.sqrt(np.convolve(hi**2,np.ones(144)/144,'same'))[::48]
for n,h in enumerate(H): c=int(round(h*1000)); s=r[c-100:c+108]; o=int((s[8:]-s[:-8]).argmax())+4-100; say(abs(o)<=25,f'hit {n+1} lands with the picture',f'{o:+d} ms at {h:.2f} s')
print('\nAll measurable checks pass. Now watch it, and listen: numbers cannot judge taste.' if not bad else f'\n{bad} thing(s) to look at before showing this to anyone.'); sys.exit(1 if bad else 0)
