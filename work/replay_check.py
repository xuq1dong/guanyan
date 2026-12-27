import sys,json,random,hashlib,time
from pathlib import Path
import numpy as np
from compare import D,public,legal,move,fullhands,starting,net,rl,ipc,decide
from stats import read
def restore(q):
 g=starting(q['seed'],q['L'],q['bank'])
 for s,k,v,c in q['hist']:
  assert g.current==s and legal(g,[k,v,c])
  g.apply(k,v,c)
 assert g.current==q['player'] and fullhands(g)==q['hands'] and public(g)==q['view']
 return g
def check(q):
 g=restore(q)
 assert {p['rl_side'] for p in q['played']}=={0,1}
 act=0
 for p in q['played']:
  f=g.copy()
  assert p['trace'][0][1:]==q['rl' if f.current%2==p['rl_side'] else 'ours']
  for s,k,v,c in p['trace']:
   assert f.phase==1 and f.current==s and legal(f,[k,v,c]),(q['i'],s,k,v,c)
   f.apply(k,v,c)
   act+=1
  assert f.phase!=1 and list(f.last_result()[0])==p['order']
  assert f.round_reward(p['rl_side'])==p['score']
 return act
def main():
 a=read('end');b=read('full')
 assert len(a)==200 and len(b)==24
 assert all(x['agree_ref'] for x in a)
 moves=sum(check(x) for x in a+b)
 print('verified actions',moves,flush=True)
 # Repeat determinization with a different sampled hidden deal. No exposure of unseen cards
 # is expected at the input of the Q network.
 changed=rechecks=0
 for x in a+b:
  g=restore(x)
  h=g.determinize(x['seed']+900)
  if fullhands(h)!=fullhands(g):
   changed+=1
   assert g.encode()==h.encode(),x['i']
   if x['i']%10==0:
    assert net.evaluate(g)==net.evaluate(h)
    rechecks+=1
 print('re-deals',changed,'identical net',rechecks,flush=True)
 # Endgame latency on all 200 positions sequentially. Opening latency on 8 fixed positions.
 sample=random.Random(137).sample(b,8)
 tests={}
 for name,subset in [('end',a),('full',sample)]:
  scores=[]
  for j,x in enumerate(subset):
   g=restore(x)
   y=decide(g,x['base'],x['amount'])
   assert x['ours']==y['ours']
   scores.append(dict(i=x['i'],rl_ms=y['rl_ms'],gy_ms=y['gy_ms'],net_ms=y['net_ms'],same_rl=x['rl']==y['rl']))
   if j%50==0:print(name,j,flush=True)
  tests[name]=scores
  print(name,len(scores),'repeat',sum(1 for x in scores if x['same_rl']),'median',[(k,np.median([x[k] for x in scores])) for k in ['gy_ms','rl_ms','net_ms']],flush=True)
 (D/'validation.json').write_text(json.dumps(dict(actions=moves,changed=changed,rechecks=rechecks,latency=tests),indent=2),encoding='utf8')
if __name__=='__main__':
 try:main()
 finally:ipc.stdin.close();ipc.wait()
