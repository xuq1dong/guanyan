"""Paired, fresh full deals. Only the opening lead changes between two teams.
All subsequent seats follow a common policy, evaluated separately under two styles.
"""
import json,sys,os,subprocess,random,statistics,hashlib
from pathlib import Path
w=Path(__file__).resolve().parent
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
N=64
def setup():
 sys.path.insert(0,str(w/'rl'))
 from guandan import _core, __version__
 from guandan.agents import GameAgent
 import guandan
 model=Path(guandan.__file__).parent/'models'/'guandan-medium.pt'
 assert __version__=='1.16.2' and hashlib.sha256(model.read_bytes()).hexdigest()=='832a58374d015a2cee74867fc3b0d21597ccebd5db184bba3aabfd94dd062ca0'
 return _core, GameAgent(str(model),'cpu')
def start(C,i):
 rng=random.Random(801777229+i*7187)
 seed=rng.randrange(1,2**60)
 L=i%12
 bank=rng.randrange(2)
 g=C.Game(seed);g.set_levels([L,L],bank)
 assert not g.history() and g.phase==1 and g.cards_left()==108
 return g,seed,L,bank
def canonical(m):return [m[0],m[1],sorted(m[2])]
def play(g,first,model,method,side,verify=None):
 game=g.copy()
 assert first in [canonical(m) for m in g.legal_interpretations(first[2])]
 trace=[]
 while game.phase==1:
  if not trace:m=first
  elif verify is not None:
   event=verify['trace'][len(trace)]
   assert event[0]==game.current
   m=event[1:]
   assert (not m[0] and not game.is_leading) or m in [canonical(t) for t in game.legal_interpretations(m[2])]
  elif method=='net':m=canonical(model.choose(game))
  else:m=canonical(game.legal_moves()[game.rule_choice()])
  trace.append([game.current,*m]);game.apply(*m)
  assert len(trace)<=432
 order,win,gain,*_=game.last_result()
 assert gain in (1,2,3) and win==order[0]%2
 return dict(side=side,score=gain if win==side else -gain,order=list(order),trace=trace)
def worker(k):
 C,net=setup()
 out=w/f'independent{k}.jsonl'
 old={q['i'] for q in map(json.loads,out.read_text().splitlines())} if out.exists() else set()
 proc=subprocess.Popen(['node',str(w/'independent.cjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding='utf8')
 try:
  with out.open('a') as f:
   for i in range(k,N,3):
    if i in old:continue
    g,seed,L,bank=start(C,i)
    req=dict(hand=list(g.hand(g.current)),L=L,amount=500,seed=1754240+i*83)
    proc.stdin.write(json.dumps(req)+'\n');proc.stdin.flush()
    decision=json.loads(proc.stdout.readline())
    row=dict(i=i,seed=str(seed),bank=bank,player=g.current,req=req,decision=decision)
    for method in ('net','rule'):
     row[method]=[play(g,decision['wide' if g.current%2==s else 'base']['m'],net,method,s) for s in (0,1)]
    f.write(json.dumps(row,separators=(',',':'))+'\n');f.flush()
    print('deal',i,decision['n'],decision['ms'],flush=True)
 finally:
  proc.stdin.close();proc.wait()
def audit():
 C,net=setup()
 from stats import bounds,read
 rows=read('independent')
 assert [q['i'] for q in rows]==list(range(N))
 prev={int(q['seed']) for nm in ['paired','full','end'] for q in read(nm)}
 prev.update(int(json.loads(l)['seed']) for l in (w/'holdout.jsonl').read_text().splitlines())
 assert not prev.intersection(int(r['seed']) for r in rows)
 checks=steps=changed=0
 for i,r in enumerate(rows):
  g,seed,L,bank=start(C,i)
  assert (str(seed),bank,L,g.current,list(g.hand(g.current)))==(r['seed'],r['bank'],r['req']['L'],r['player'],r['req']['hand'])
  d=r['decision'];different=d['base']['m']!=d['wide']['m']
  changed+=different
  for method in ['net','rule']:
   for s,t in enumerate(r[method]):
    m=d['wide' if g.current%2==s else 'base']['m']
    assert play(g,m,net,method,s,verify=t)==t
    assert play(g,m,net,method,s)==t
    steps+=len(t['trace']);checks+=1
   if not different:assert r[method][0]['trace']==r[method][1]['trace']
 report=dict(n=N,changed=changed,steps=steps,checks=checks,groups=sum(r['decision']['n'] for r in rows))
 for method in ['net','rule']:
  scores=[sum(t['score'] for t in r[method])/2 for r in rows]
  report[method]=dict(win=sum(t['score']>0 for r in rows for t in r[method]),score=bounds(scores),pairs=[sum(x>0 for x in scores),scores.count(0),sum(x<0 for x in scores)])
 (w/'independent-results.json').write_text(json.dumps(report,indent=2))
 print(report)
if __name__=='__main__':
 if len(sys.argv)>1:worker(int(sys.argv[1]))
 else:
  jobs=[subprocess.Popen([sys.executable,'-X','utf8',__file__,str(k)],creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0)) for k in range(3)]
  assert [job.wait() for job in jobs]==[0]*3
  audit()
