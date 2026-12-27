import json,time,random
from pathlib import Path
from distribution import live,prepare
w=Path(__file__).parent
qs=json.loads((w/'drills.json').read_text(encoding='utf8'))
pre=json.loads((w/'distribution.json').read_text(encoding='utf8'))
recorded=[json.loads(l)['payload'] for l in (w/'recorded.jsonl').read_text(encoding='utf8').splitlines()]
exact=sampled=post=0;peak=0;total=0
for i in [23,3,7,0,9,10]+random.Random(1971).sample(list(range(200,600)),30):
 q=recorded[i];g=prepare(q)[0](random.Random(q['seed']))
 if len(g.legal_moves())<2:continue
 t=time.perf_counter();z=live(q);t=time.perf_counter()-t
 peak=max(peak,t);total+=t
 if q['out']:post+=1
 if i<200:print(i,z['sampled'],z['unique'],round(t,3),flush=True)
 if not z['sampled']:
  assert z['hist'][0]==pre[i]['hist'][0]
  assert z['presence'][0]==pre[i]['presence'][0]
  exact+=1
 else:sampled+=1
 assert all(sum(x)==2048 for x in z['hist'][1])
print('all',exact,sampled,'including finished',post,'elapsed',round(total,3),'peak',round(peak,3))
