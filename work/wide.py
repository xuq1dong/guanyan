from pathlib import Path
import subprocess,sys,os
from stats import bounds
import json
w=Path(__file__).resolve().parent
if __name__=='__main__':
 runs=[subprocess.Popen(['node',str(w/'wide.cjs'),str(i)],creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0)) for i in [0,1]]
 assert [p.wait() for p in runs]==[0,0]
 rows=sorted([json.loads(r) for i in range(2) for r in (w/f'wide{i}.jsonl').read_text().splitlines()],key=lambda r:r['i'])
 assert [r['i'] for r in rows]==list(range(72))
 delta=[q['diff'][0] for q in rows]
 n=[q for q in rows if q['chosen'][0]!=q['chosen'][1]]
 s=dict(n=len(rows),groups=sum(q['groups'] for q in rows),changed=len(n),train=bounds([q['search'][1]-q['search'][0] for q in rows]),validation=bounds(delta),rl=bounds([q['rl'][0] for q in rows]),
 agree=[sum(q['chosen'][i]==q['chosen'][2] for q in rows) for i in (0,1)],counts=[sum(d>0 for d in delta),sum(d==0 for d in delta),sum(d<0 for d in delta)],conditional=bounds([q['diff'][0] for q in n]))
 print(s)
 (w/'wide-results.json').write_text(json.dumps(s,indent=2))
