# The music for "True North". One beat from start to end: layers join, none drop out, and nothing speeds up.
# Notes are MIDI numbers (62 = D). Everything rhythmic is placed at B(n) = beat n, so it cannot drift.
from sound import *
B=lambda n:Z+n*BT; sn,wo=on(C['snap']),on(C['world']); last=round((sn-Z)/BT)
CHORDS=[([50,57,62,65],38),([46,53,62,65],34),([53,57,60,69],41),([48,55,64,67],36)]          # D minor, B flat, F, C: (voices, bass note), four beats each

put(pad([38,45,50,57,62],B(4)+.8,.8,.8,900),0,.55,0,.5)                                       # the room before anything moves
for n in range(last):
    ch,root=CHORDS[(n//4)%4]; u=n/last
    put(kick(.55+.40*u),B(n),1,0,.06)                                                         # the pulse, a little stronger every beat
    if n>=2: put(bass(root,.24),B(n)+BT/2,.30+.2*u,0,.05)
    if n>=4 and n%2: put(clap(),B(n),.22+.2*u,0,.3)
    for h in range(4): put(harp(ch[(n+h)%4]+12*(h==2),1.4,.5+.4*u),B(n)+h*BT/4,(.16+.16*u)*(1 if h%2==0 else .3+.7*u),.6*np.sin((n*4+h)*1.1),.35)
    if n>=4:
        for h in range(4): put(hp(noise(.05),7000)*np.exp(-np.arange(int(.05*F))/F*85)[:,None],B(n)+h*BT/4,.08+.10*u,.3*(-1)**h,.1)
    if n%4==0: put(pad(ch,4*BT+.6,.08,.6,1100+900*u),B(n),.34+.2*u,0,.45)
for c in C['cuts']: put(hp(noise(.3),900)*np.exp(-np.arange(int(.3*F))/F*16)[:,None],on(c),.34,0,.35)   # a tick of air on every cut
put(slam(38,1.6),on(C['wide']),.65,0,.3); put(brass([38,45,50,57],1.8,.01,1.4,1700),on(C['wide']),.55,0,.4)
for i,t in enumerate(C['swings']): put(bell(74 if i%2 else 69,1.6),on(t),.10,.5*(-1)**i,.6)               # the needle turns: a small bell on the beat, left and right
d=2.0; q=np.linspace(0,1,int(d*F)); put(sweep(d,220,8000)*(q**2)[:,None],sn-d,.32,0,.3)        # rises INTO the hit, with the beat still playing
# North's own two hits: a dry low lock, then daylight. The two bright notes climb a fifth and an octave above the root: the way up.
put(slam(41),sn,1.25,0,.28); put(brass([38,45,50,57],wo-sn+.1,.004,.35,1500),sn,.75,0,.4); put(harp(62,2.5,.7),sn,.5,0,.4)
put(slam(31,3.4),wo,1.6,0,.38); put(brass([26,38,50,57,62,66,69],2.9,.004,2.2,2400),wo,1.05,0,.55); put(pad([38,50,57,62,66,69,74],LEN-wo,.02,1.8,2200),wo,.8,0,.6)
put(harp(69,2.6,.7),wo+.004,.5,-.25,.6); put(harp(74,2.6,.8),on(wo+BT/2),.5,.25,.6); put(bell(81,3),on(wo+BT),.13,0,.85)
master()
