"""Cross-check deal pairing, blind seeds, changed decisions, intervals and signed means."""
from stats import read,bounds
from pathlib import Path
import json,math,statistics
w=Path(__file__).parent
qs=read('paired')
rs=sorted((json.loads(s) for i in [0,1] for s in (w/f'wide{i}.jsonl').read_text().splitlines()),key=lambda x:x['i'])
a=json.loads((w/'wide-results.json').read_text())
direct=json.loads((w/'wide-direct.json').read_text(encoding='utf8'))
assert len(qs)==len(rs)==72 and [q['i'] for q in direct]==[0,1,2,3,19,42]
assert set(r['seed'] for r in rs).isdisjoint(q['base'] for q in qs)
assert len(set(r['seed'] for r in rs))==72
for j,(q,r) in enumerate(zip(qs,rs)):
 assert j==q['i']==r['i']
 assert q['ours']==r['chosen'][0] and q['rl']==r['chosen'][2]
 assert q['gy_ev']==r['search'][0] and r['search'][1]>=r['search'][0]
 for i,k in [(1,'diff'),(2,'rl')]:
  assert math.isclose(r['validation'][i]-r['validation'][0],r[k][0],abs_tol=1e-10)
 if r['chosen'][0]==r['chosen'][1]:
  assert r['diff']==[0,0]
assert [rs[x['i']]['validation'] for x in direct]==[x['ev'] for x in direct]
d=[r['diff'][0] for r in rs]
assert bounds(d)==a['validation']
a.update(direct=len(direct),mean=[round(statistics.mean(r['validation'][j] for r in rs),6) for j in range(3)],
          significant=[sum(r['diff'][0]>r['diff'][1] for r in rs),sum(r['diff'][0] < -r['diff'][1] for r in rs)],
          groups_range=[min(r['groups'] for r in rs),max(r['groups'] for r in rs)],seed_count=72)
(w/'wide-audit.json').write_text(json.dumps(a,indent=2))
print(a)
