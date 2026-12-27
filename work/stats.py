"""Aggregate duplicates by starting deal, not by game or decision."""
import sys,json,time,statistics,random,math
from pathlib import Path
import numpy as np
D=Path(__file__).resolve().parent
def read(name):
 files=sorted(D.glob(name+'[0-9].jsonl'))
 out=sorted([json.loads(l) for f in files for l in f.read_text(encoding='utf8').splitlines() if l],key=lambda a:a['i'])
 assert len(set(q['seed'] for q in out))==len(out) and len({q['i'] for q in out})==len(out)
 return out
def bounds(vals,groups=None):
 vals=np.asarray(vals,float)
 gen=np.random.default_rng(20261227)
 if groups is None:groups=[0]*len(vals)
 groups=np.asarray(groups)
 means=np.zeros(20000)
 for grp in set(groups):
  u=vals[groups==grp]
  means+=gen.choice(u,(len(means),len(u))).sum(axis=1)/len(vals)
 return [round(float(i),6) for i in [vals.mean(),*np.quantile(means,[.025,.975])]]
def speed(a,field):
 vals=np.array([p[field] for p in a])
 return [round(float(v),3) for v in [np.median(vals),np.quantile(vals,.90),vals.mean()]]
def detail(a):
 if not a:return {}
 def diff(q):return q['rl_true']-q['gy_true']
 def err(m):return [q['opt']-q[m+'_true'] for q in a]
 result={'n':len(a),'gyHits':err('gy').count(0),'rlHits':err('rl').count(0),'netHits':err('net').count(0),
  'rlBetter':sum(diff(q)>0 for q in a),'gyBetter':sum(diff(q)<0 for q in a),
  'diff':bounds([diff(q) for q in a],[q['src'] for q in a]),
  'gyLoss':statistics.mean(err('gy')),'rlLoss':statistics.mean(err('rl')),'netLoss':statistics.mean(err('net'))}
 return result
def summary(a):
 short=a[0]['left']!=108
 strata=[q['src'] if short else 'full' for q in a]
 y=np.asarray([[p['score'] for p in q['played']] for q in a])
 assert y.shape==(len(a),2) and set(np.abs(y.ravel())).issubset({1,2,3})
 result=dict(n=len(a),win=int((y>0).sum()),gywin=int((y<0).sum()),rlDouble=int((y==3).sum()),gyDouble=int((y==-3).sum()),score=bounds(y.mean(axis=1),strata),rates=bounds((y>0).mean(axis=1),strata),counts=[int((y==k).sum()) for k in [-3,-2,-1,1,2,3]],
    up=int((y.sum(axis=1)>0).sum()),tie=int((y.sum(axis=1)==0).sum()),down=int((y.sum(axis=1)<0).sum()),
    rolloutMs=speed(a,'gy_ms'),rlMs=speed(a,'rl_ms'),netMs=speed(a,'net_ms'),
    agree=sum(q['rl']==q['ours'] for q in a),agreeRank=sum(q['rl'][:2]==q['ours'][:2] and len(q['rl'][2])==len(q['ours'][2]) for q in a),
    cut=sum(q['cut'] for q in a),changed=sum(q['net']!=q['rl'] for q in a))
 if short:
  result.update(first=detail(a),useful=detail([q for q in a if q['spread']>0]),oracleDiff=sum(q['agree_ref']==False for q in a),ungraded=sum(q['agree_ref']==None for q in a))
 return result
def allstats(o,a,f):
 return dict(open=dict(n=len(o),moves=sum(x['moves'] for x in o),extra=sum(x['extra'] for x in o),bad=sum(x['different'] for x in o),diff=sum(x['rl_opt']!=x['gy_opt'] for x in o),rlMs=speed(o,'rl_ms'),gyMs=speed(o,'gy_ms')),
   end=summary(a),rule=summary([q for q in a if q['src']=='rule']),network=summary([q for q in a if q['src']=='network']),full=summary(f))
if __name__=='__main__':
 a=read('end');f=read('full');o=json.loads((D/'open200.json').read_text(encoding='utf8'))
 s=allstats(o,a,f)
 (D/'stats.json').write_text(json.dumps(s,indent=2),encoding='utf-8')
 for name,r in s.items():
  if name in ['rule','network']:r={k:v for k,v in r.items() if k in ['n','score','rates','win','first']}
  print(name,r)
 for q in sorted(a,key=lambda q:-abs(q['gy_true']-q['rl_true']))[:8]:
  print(q['i'],q['src'],q['L'],q['hands'],q['view']['top'],q['view']['owner'],q['gy_name'],q['gy_true'],q['rl_name'],q['rl_true'],q['opt'],[p['score'] for p in q['played']])
