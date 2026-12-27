"""Regenerate held-out public inputs and compare production routing to recorded decisions.
Exercises the final integrated engine, not the unsafe upstream resampler on a partial deal.
"""
from pathlib import Path
import json,random,time,hashlib
from unittest.mock import patch
from compare import D,generate,gy,ipc,legal
import guanyan_ai as ai
read=lambda file:[json.loads(s) for s in (D/file).read_text(encoding='utf8').splitlines()]
ho=read('holdout.jsonl');ss=read('snapshot-check.jsonl')
assert len(ho)==len(ss)==400
out=D/'routing-check.jsonl'
prev={q['i'] for q in read(out.name)} if out.exists() else set()
try:
 ai.agent.endgame['threads']=1
 start=time.perf_counter()
 with out.open('a',encoding='utf8') as fp:
  for a,b in zip(ho,ss):
   i=a['i']
   if i in prev:continue
   g,r=generate(i);v=r['view'];base=77321+i*197
   assert i==b['i'] and int(a['seed'])==r['seed'] and a['n']==v['n'] and a['level']==r['L']
   q=dict(L=r['L'],h=[v['mine'],[],[],[]],n=v['n'],top=v['top'],owner=v['owner'],dead=v['dead'],out=[],seed=base,bank=(r['bank']-r['player'])%2,replay=dict(seat=r['player'],bank=r['bank'],moves=r['hist']))
   state=ai.prepare(q)[0](random.Random(base))
   assert state.encode()==g.encode()
   final=ai.analyse(q)
   assert final['mode']=='history' and final['top']==a['actions'][3] and legal(g,final['top'])
   snap={k:z for k,z in q.items() if k!='replay'};snap['dead']=[]
   with patch.object(ai.agent,'choose',side_effect=AssertionError('forbidden on incomplete view')):
    z=ai.analyse(snap)
   assert z['mode']=='snapshot' and z['top']==b['net']==z['rows'][0]['m'] and legal(g,z['top'])
   ours=gy(dict(**{**v,'dead':[]},amount=500,seed=base))
   assert ours['m']==b['our']
   v_ref=gy(dict(**v,full=r['hands'],kind='exact'))
   assert not v_ref.get('failed') and v_ref['v']==a['opt']
   chosen=[ours['m'],z['top'],final['top']]
   loss=[v_ref['v']-next(val for m,val,_ in v_ref['vals'] if m==act) for act in chosen]
   assert loss==[b['loss'][0],b['loss'][1],a['losses'][3]]
   fp.write(json.dumps(dict(i=i,loss=loss,hash=hashlib.sha256(json.dumps(q,sort_keys=True).encode()).hexdigest()),separators=(',',':'))+'\n');fp.flush()
   if i%50==49 or i==200:print(i-199,round(time.perf_counter()-start,1),flush=True)
finally:
 ipc.stdin.close();ipc.wait()
records=read(out.name)
assert len(records)==400 and len({r['hash'] for r in records})==400
print('Production yes',len(records),'hits',[sum(x['loss'][j]==0 for x in records) for j in range(3)])
