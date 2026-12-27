"""Compare identical incomplete information on the same 400 held-out states."""
import json,random,time,statistics
from pathlib import Path
import numpy as np
from compare import D,generate,gy,ipc,legal
from guanyan_ai import prepare,agent,move
src=[json.loads(l) for l in (D/'holdout.jsonl').read_text(encoding='utf8').splitlines()]
dest=D/'snapshot-check.jsonl'
seen={json.loads(l)['i'] for l in dest.read_text().splitlines()} if dest.exists() else set()
try:
 start=time.perf_counter()
 with dest.open('a',encoding='utf8') as f:
  for a in src:
   i=a['i']
   if i in seen:continue
   g,r=generate(i);v=r['view']
   assert str(r['seed'])==a['seed'] and v['n']==a['n']
   v['dead']=[];base=77321+i*197
   p=dict(L=r['L'],h=[v['mine'],[],[],[]],n=v['n'],top=v['top'],owner=v['owner'],dead=[],out=[],seed=base,bank=(r['bank']-r['player'])%2)
   game=prepare(p)[0](random.Random(base))
   net=move(agent.evaluate(game)[0][0])
   our=gy(dict(**v,amount=500,seed=base))['m']
   rl=a['actions'][2]
   assert all(legal(g,m) for m in [our,net,rl])
   y=g.solve_moves([tuple(m) for m in [our,net,rl]])
   assert y[2]==a['opt']-a['losses'][2]
   f.write(json.dumps(dict(i=i,src=a['src'],loss=[a['opt']-s for s in y],our=our,net=net),separators=(',',':'))+'\n');f.flush()
   if i%50==49:print(i-199,'elapsed',round(time.perf_counter()-start,1),flush=True)
finally:
 ipc.stdin.close();ipc.wait()
z=[json.loads(l) for l in dest.read_text(encoding='utf8').splitlines()]
assert len(z)==400 and [r['i'] for r in z]==list(range(200,600))
def summary(rows):
 loss=np.array([r['loss'] for r in rows]);d=loss[:,0]-loss[:,2]
 rng=np.random.default_rng(27814);s=np.zeros(20000)
 for cat in ['rule','network']:
  a=d[np.array([r['src']==cat for r in rows])]
  if len(a):s+=a[rng.integers(len(a),size=(len(s),len(a)))].sum(1)
 return dict(n=len(rows),hits=(loss==0).sum(0).tolist(),loss=loss.mean(0).tolist(),rl_gain=d.mean(),win_tie_loss=[int((d>0).sum()),int((d==0).sum()),int((d<0).sum())],interval=np.quantile(s/len(rows),[.025,.975]).round(5).tolist())
report={'names':['gy_snapshot','network_snapshot','rl_snapshot'],'all':summary(z),'rule':summary(z[::2]),'network':summary(z[1::2])}
(D/'snapshot-stats.json').write_text(json.dumps(report,indent=2))
print(report)
