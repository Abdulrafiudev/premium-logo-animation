# The music for "Forged". One beat from start to end: layers join, none drop out, and nothing speeds up.
# Notes are MIDI numbers (62 = D). Everything rhythmic is placed at B(n) = beat n, so it cannot drift.
from sound import *
def signature(a,b):                                                             # a: short, low and dry. b: lower, wider, longer. A starting point: write your own for a real brand
    put(slam(41),a,1.25,0,.28); put(brass([38,45,50,57],b-a+.1,.004,.35,1500),a,.75,0,.4); put(bell(62,2.4),a,.16,0,.7); put(harp(50,2.5,.7),a,.55,0,.4)
    put(slam(31,3.4),b,1.6,0,.38); put(brass([26,38,50,57,62,66,69],2.9,.004,2.2,2400),b,1.05,0,.55); put(pad([38,50,57,62,66,69,74],LEN-b,.02,1.8,2200),b,.8,0,.6)
    for i,(m,g) in enumerate([(74,.6),(81,.45)]): put(harp(m,2.6,.7),b+.004,g,(-.25,.25)[i],.6); put(bell(m,3),b,.13*g*2,(.3,-.3)[i],.85)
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
d=2.0; q=np.linspace(0,1,int(d*F)); put(sweep(d,220,8000)*(q**2)[:,None],sn-d,.32,0,.3)        # rises INTO the hit, with the beat still playing
signature(sn,wo)                                                                              # the two closing hits; write your own version for a real brand
master()
