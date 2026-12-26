# THE SOUND. An empty stage: a dry tick on every beat, so a rough draft can be watched in time. It is not music yet.
# Choose the tempo, the family of instruments, the harmony and the ending for this brand. references/sound.md has the choices.
from sound import *
B=lambda n:Z+n*BT; hit=on(C['arrive'])
for n in range(round((hit-Z)/BT)): put(tom(38,.3),B(n),.5,0,.1)               # PLACEHOLDER
put(tom(33,1.2),hit,1,0,.3); put(wood(1500),hit,.5,0,.2)                      # PLACEHOLDER
master()
