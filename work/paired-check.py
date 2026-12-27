"""Audit fully paired games by making a new game from its seed and replaying all actions."""
from collections import Counter
import json,sys,random,statistics
from stats import D,read,summary,bounds
from replay_check import restore,check
from compare import public,fullhands,rl,ipc,move
def audit(q):
 assert q['amount']==500 and q['left']==108 and not q['hist']
 count=check(q)
 start=restore(q)
 a=Counter(actions=count)
 for z in q['played']:
  g=start.copy()
  stages=set()
  for j,(s,k,r,cards) in enumerate(z['trace']):
   if s%2==z['rl_side'] and len(g.legal_moves())>1:
    a['choices']+=1
    seed=q['base']+j*37
    h=g.determinize(seed+8343809)
    assert public(g)==public(h) and g.encode()==h.encode()
    if fullhands(h)!=fullhands(g):
     a['changed']+=1
     stage='early' if g.cards_left()>56 else 'mid' if g.cards_left()>28 else 'late'
     if stage not in stages:
      stages.add(stage)
      random.seed(seed)
      x=move(rl.choose(h))
      a['checked']+=1
      if x!=[k,r,cards]:
       random.seed(seed)
       y=move(rl.choose(g))
       assert x==y,('hidden allocation mismatch',q['i'],j,stage,x,y)
       a['different']+=1
   g.apply(k,r,cards)
 return dict(i=q['i'],**a)
def run():
 rl.endgame['threads']=2
 batch=read('paired')
 base=read('full')
 assert len(base)==24
 old=read('extra')
 fout=D/'paired-check.jsonl'
 rows={}
 if fout.exists():rows={s['i']:s for s in map(json.loads,fout.read_text().splitlines())}
 with fout.open('a') as f:
  for q in batch:
   i=q['i']
   if i<24:
    assert all(q[k]==base[i][k] for k in ['seed','hands','base','view','L','bank','player'])
   if i in rows:continue
   rows[i]=r=audit(q)
   f.write(json.dumps(r)+'\n');f.flush()
 assert sorted(rows)==[q['i'] for q in batch]
 print('verified',len(rows),'of 72',flush=True)
 if len(batch)!=72:return
 assert [x['i'] for x in batch]==list(range(72))
 total={k:sum(r.get(k,0) for r in rows.values()) for k in ['actions','choices','changed','checked','different']}
 def score(q):return statistics.mean(r['score'] for r in q['played'])
 delta=bounds([score(hi)-score(lo) for lo,hi in zip(base,batch)])
 total.update(summary=summary(batch),low=summary(base),high=summary(batch[:24]),fresh=summary(batch[24:]),delta=delta,
   previous_trace_matches=sum(x['trace']==y['trace'] for o,n in zip(old,batch) for x,y in zip(o['played'],n['played'])))
 (D/'paired-results.json').write_text(json.dumps(total,indent=2))
 print('RL wins, scores, delta',total['summary']['win'],total['summary']['score'],delta)
if __name__=='__main__':
 try:run()
 finally:ipc.stdin.close();ipc.wait()
