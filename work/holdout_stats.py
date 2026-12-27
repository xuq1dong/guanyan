import json
from pathlib import Path
import numpy as np
from stats import read
w=Path(__file__).parent
rows=[json.loads(line) for line in (w/'holdout.jsonl').read_text(encoding='utf8').splitlines()]
assert [r['i'] for r in rows]==list(range(200,600))
assert len(set(r['seed'] for r in rows))==len(rows)
assert not set(r['seed'] for r in rows).intersection(str(q['seed']) for q in read('end')+read('full'))
def summary(rr):
 y=np.array([r['losses'] for r in rr])
 b=np.array([r['brier'] for r in rr])
 mask=np.array([r['spread']>0 for r in rr])
 grp=np.array([r['src']=='network' for r in rr])
 # Paired, stratified, independent dealing seeds. No repeated decisions per deal.
 rng=np.random.default_rng(85508)
 def band(a):
  cols=[]
  for g in np.unique(grp):
   rs=a[grp==g];cols.append(rs[rng.integers(len(rs),size=(20000,len(rs)))].sum(axis=1))
  return [round(float(y),5) for y in np.quantile(sum(cols)/len(a),[.025,.975])]
 def pair(i,j):
  delta=y[:,j]-y[:,i]
  return dict(diff=round(float(delta.mean()),5),bounds=band(delta),counts=[int((delta>0).sum()),int((delta==0).sum()),int((delta<0).sum())])
 return dict(n=len(rr),useful=int(mask.sum()),exact=(y==0).sum(0).tolist(),exact_useful=(y[mask]==0).sum(0).tolist(),avg=y.mean(0).round(5).tolist(),loss_useful=y[mask].mean(0).round(5).tolist(),rl_against_gy=pair(3,0),rl_against_partial=pair(3,2),belief_against_uniform=pair(5,4),belief_against_rl=pair(5,3),brier=b.mean(0).round(5).tolist(),brier_diff=band(b[:,0]-b[:,1]))
result={'names':['guanyan500','network','rl_no_history','rl','uniform','belief'],'all':summary(rows)}
for name in ['rule','network']:result[name]=summary([q for q in rows if q['src']==name])
(w/'holdout_stats.json').write_text(json.dumps(result,indent=2))
print(result['all'])
