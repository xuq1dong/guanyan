from guanyan_ai import core,prepare,move,play
import random,json
from pathlib import Path
w=Path(__file__).parent
records={}
for f in w.glob('end[0-9].jsonl'):
 for s in f.read_text().splitlines():
  r=json.loads(s)
  records[r['i']]=r
current=None
passed=0
for s in (w/'replay-states.jsonl').read_text().splitlines():
 q=json.loads(s);i=q['i'];t=q['t'];x=q['x'];r=records[i]
 if current!=i:
  current=i
  hist=r['hist'];me=r['player']
  cards=[r['hands'][(j-me)%4].copy() for j in range(4)]
  for actor,k,key,c in hist:cards[actor].extend(c)
  g=core.Game(1)
  g.set_view([r['L']]*2,r['bank'],r['L'],list(map(sorted,cards)),hist[0][0])
  step=0
 while step<t:
  play(g,move(hist[step][1:]));step+=1
 assert g.current==me
 masked=prepare(x)[0](random.Random(1))
 assert g.hand(me)==masked.hand(masked.current),(i,t)
 assert g.encode()==masked.encode(),(i,t,'mismatch')
 passed+=1
print('All',passed,'prefix encodings match reference')
