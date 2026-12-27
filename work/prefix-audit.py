"""Audit every pre-answer observation and canonical offer in the training corpus."""
from guanyan_ai import agent,prepare,move
from collections import Counter
import json,time,random
from pathlib import Path
w=Path(__file__).parent
qs=json.loads((w/'drills.json').read_text(encoding='utf8'))
ds=[json.loads(line)['x'] for line in (w/'replay-states.jsonl').read_text(encoding='utf8').splitlines()]+qs
checks=Counter();start=time.perf_counter()
with (w/'prefix-offers.jsonl').open('w',encoding='utf8') as f:
 for j,q in enumerate(ds):
  assert not any(q['h'][1:])
  create,mode=prepare(q)
  assert mode in ('history','opening')
  g=create(random.Random(190+j));ref=create(random.Random(70588+j))
  assert g.encode()==ref.encode()
  checks['encoded']+=1
  if any(g.hand(k)!=ref.hand(k) for k in range(4)):checks['different_hidden']+=1
  ms,_,lg=agent.fastnet.evaluate_game(g,True)
  assert len(lg)==324
  mv=sorted(list(move(m) for m in g.legal_moves()))
  assert mv==sorted(list(move(m) for m in ms))
  if 'options' in q:assert mv==q['options']
  f.write(json.dumps(mv,separators=(',',':'))+'\n')
  checks['offers']+=len(mv)
  checks['forced' if len(mv)==1 else 'active']+=1
  used=Counter(q['h'][0]+q['dead']+(q['top'][2] if q.get('top') else []))
  for seed in range(3):
   sample=g.determinize_belief(202631045+j*11+seed,lg,floor=.02,bomb_gamma=.25)
   assert sample.hand_counts()==g.hand_counts(),(j,sample.hand_counts(),g.hand_counts())
   assert sample.current==g.current and sample.hand(sample.current)==g.hand(g.current)
   rem=Counter(c for k in range(4) if k!=sample.current for c in sample.hand(k))
   assert used+rem==Counter(list(range(54))*2)
   checks['samples']+=1
  if j%500==499:print(j+1,round(time.perf_counter()-start,1),flush=True)
(w/'prefix-results.json').write_text(json.dumps(checks))
print(checks)
