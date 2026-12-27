"""Frozen first-decision experiment on 400 new deals outside the practice bank.
No grades are used to select the positions. Run after building the JavaScript core.
"""
import json,sys,math,random,time,statistics
from pathlib import Path
from compare import D,generate,decide,grade,ipc,public,rl
from guanyan_ai import analyse,agent
from distribution import live
N=400
out=D/'holdout.jsonl'
def grade_row(i):
 g,r=generate(i);v=r['view'];base=77321+i*197
 d=decide(g,base,500)
 ref=grade(g,d)
 assert ref['agree_ref']
 p=dict(L=r['L'],h=[v['mine'],[],[],[]],n=v['n'],top=v['top'],owner=v['owner'],dead=v['dead'],out=[],seed=base,bank=(r['bank']-r['player'])%2,replay=dict(seat=r['player'],bank=r['bank'],moves=r['hist']))
 deployed=analyse(p)
 assert deployed['top']==d['rl']
 reduced={k:z for k,z in p.items() if k!='replay'};reduced['dead']=[]
 snapshot=analyse(reduced)
 study=live(p)
 def best(k):
  scores=[sum(x*y for x,y in zip(h,[-3,-2,-1,1,2,3])) for h in study['hist'][k]]
  return study['options'][scores.index(max(scores))]
 actions=[d['ours'],d['net'],snapshot['top'],d['rl'],best(0),best(1)]
 values=g.solve_moves([tuple(m) for m in actions])
 assert all(v in [-3,-2,-1,1,2,3] for v in values)
 assert values[3]==ref['rl_true'] and values[0]==ref['gy_true']
 losses=[ref['opt']-x for x in values]
 n=sum(v['n'][1:]);actual=r['hands'][1:]
 b1=[];b2=[]
 for idx,c in enumerate(study['cards']):
  cnt=sum(row.count(c) for row in actual)
  for s,h in enumerate(actual):
   uniform=1-math.comb(n-cnt,len(h))/math.comb(n,len(h))
   weighted=study['presence'][1][s][idx]/study['totals'][1]
   b1.append((int(c in h)-uniform)**2);b2.append((int(c in h)-weighted)**2)
 return dict(i=i,src=r['src'],seed=str(r['seed']),n=v['n'],level=r['L'],spread=ref['spread'],actions=actions,opt=ref['opt'],losses=losses,brier=[statistics.mean(b1),statistics.mean(b2)])
if __name__=='__main__':
 start=time.perf_counter()
 try:
  seen={json.loads(s)['i'] for s in out.read_text().splitlines()} if out.exists() else set()
  # Each decision uses its own seed. Limit this audit to one search worker.
  for obj in [agent,rl]:obj.endgame['threads']=1
  with out.open('a',encoding='utf8') as f:
   for i in range(200,200+N):
    if i in seen:continue
    r=grade_row(i)
    f.write(json.dumps(r,separators=(',',':'))+'\n');f.flush()
    if i%20==19 or i==200:print(i-199,'of',N,'elapsed',round(time.perf_counter()-start,1),flush=True)
 finally:
  ipc.stdin.close();ipc.wait()
