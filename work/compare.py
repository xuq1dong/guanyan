"""Fixed-seed, paired evaluation for guandan-rl 1.16.2 vs Guanyan 1.
Run after installing the official wheel in work/rl and building core.cjs."""
import os,sys,subprocess,json,random,time,statistics,collections,hashlib
from pathlib import Path
D=Path(__file__).resolve().parent
os.environ['GUANDAN_HOME']=str(D/'rl_home')
sys.path.insert(0,str(D/'rl'))
import guandan
from guandan import _core as C
from guandan.agents import GameAgent,ENDGAME_FAST
model=Path(guandan.__file__).parent/'models'/'guandan-medium.pt'
assert guandan.__version__=='1.16.2'
assert hashlib.sha256(model.read_bytes()).hexdigest()=='832a58374d015a2cee74867fc3b0d21597ccebd5db184bba3aabfd94dd062ca0'
net=GameAgent(str(model),'cpu')
rl=GameAgent(str(model),'cpu',endgame=dict(ENDGAME_FAST))
assert rl.fastnet is not None and rl.fastnet.has_oracle()
ipc=subprocess.Popen(['node',str(D/'duel.cjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding='utf-8',bufsize=1)
def gy(q):
 ipc.stdin.write(json.dumps(q,separators=(',',':'))+'\n');ipc.stdin.flush()
 r=json.loads(ipc.stdout.readline())
 if isinstance(r,dict) and 'error' in r:raise ValueError((r,q))
 return r
def tick():return time.perf_counter()*1000
def move(m):
 return [m[0],m[1],sorted(m[2])] if m is not None else None
def public(g):
 p=g.current
 dead=[c for i in range(4) for c in g.played(i)]
 top=move(g.last_move())
 if top:
  for c in top[2]:dead.remove(c)
 n=[g.hand_counts()[(i+p)%4] for i in range(4)]
 assert len(dead)+sum(n)+(len(top[2]) if top else 0)==108
 return dict(mine=list(g.hand(p)),n=n,dead=dead,L=g.level,top=top,owner=(g.last_player-p)%4 if top else 3,out=[(i-p)%4 for i in g.finished])
def fullhands(g):
 return [list(g.hand((g.current+i)%4)) for i in range(4)]
def legal(g,m):
 if m[0]==0:return not g.is_leading
 return m in [move(x) for x in g.legal_interpretations(m[2])]
def check(g,r):
 assert not r.get('failed')
 legalrows=[(m,v) for m,v,label in r['vals'] if legal(g,m)]
 t=tick()
 vs=g.solve_moves([tuple(m) for m,v in legalrows],max_nodes=2000000)
 ms=tick()-t
 assert all(v is not None for v in vs)
 rx=g.solve_moves(g.legal_moves(),max_nodes=2000000)
 assert all(v is not None for v in rx)
 return dict(rl_ms=ms,gy_ms=r['ms'],gy_opt=r['v'],rl_opt=max(rx),moves=len(legalrows),extra=len(r['vals'])-len(legalrows),
             different=sum(v!=z for (m,v),z in zip(legalrows,vs)),bad=[(m,v,z) for (m,v),z in zip(legalrows,vs) if v!=z])
def previous():
 cases=gy({'kind':'old'});results=[]
 for i,r in enumerate(cases):
  g=C.Game(1)
  # Fix the score level below A independently of the trump rank to exclude passing-A bonuses.
  g.set_view([0,0],0,r['L'],r['h'],0)
  a=check(g,r);a.update(i=i,L=r['L'],h=r['h'],scores=r['vals']);results.append(a)
 print('200 old',sum(x['moves'] for x in results),'actions, mismatched',sum(x['different'] for x in results),'extra',sum(x['extra'] for x in results),'opt mismatch',sum(x['gy_opt']!=x['rl_opt'] for x in results),flush=True)
 (D/'open200.json').write_text(json.dumps(results,ensure_ascii=False),encoding='utf8')
def starting(seed,L,bank):
 g=C.Game(seed)
 g.set_levels([L,L],bank)
 assert g.level==L and g.phase==1
 return g
def generate(i,lo=10,hi=14):
 # Do not use competing judgements to select examples.
 policy='rule' if i%2==0 else 'network'
 rng=random.Random(38473101+i+100000*hi)
 for att in range(1000):
  L=rng.randrange(12);bank=rng.randrange(2)
  seed=rng.randrange(1,2**60)
  g=starting(seed,L,bank)
  take=[]
  while g.phase==1 and not g.finished and g.cards_left()>=lo:
   if g.cards_left()<=hi and len(g.legal_moves())>=2:
    take.append(g.copy())
    if lo==108:break
   m=g.legal_moves()[g.rule_choice()] if policy=='rule' else net.choose(g)
   g.apply(*m)
  if take:
   g=rng.choice(take)
   return g,dict(i=i,src=policy,attempts=att+1,L=L,bank=bank,seed=seed,player=g.current,
    lead=g.is_leading,left=g.cards_left(),hist=[[m[0],*move(m[1:])] for m in g.history()],
    hands=fullhands(g),view=public(g),legal=len(g.legal_moves()))
 raise ValueError('no cases')
def decide(g,seed,amt):
 q=public(g)
 # Only actual information at the decision point is supplied to the two policies.
 random.seed(seed)
 start=tick()
 m=move(rl.choose(g))
 rt=tick()-start
 start=tick()
 pure=move(net.choose(g))
 nt=tick()-start
 ours=gy(dict(**q,amount=amt,seed=seed))
 assert legal(g,ours['m']),(ours['m'],g.legal_moves(),g.legal_interpretations(ours['m'][2]),q)
 return dict(ours=ours['m'],rl=m,net=pure,gy_ms=ours['ms'],rl_ms=rt,net_ms=nt,gy_name=ours['name'],
             rl_name=g.describe(*m),net_name=g.describe(*pure),gy_ev=ours['ev'],gy_choices=ours['choices'],cut=ours['truncated'])
def grade(g,r):
 ms=[r[a] for a in ('ours','rl','net')]
 v=g.solve_moves(list(map(tuple,ms))+g.legal_moves())
 assert all(x is not None for x in v)
 t=gy(dict(**public(g),kind='exact',full=fullhands(g)))
 best=max(v)
 stats=dict(gy_true=v[0],rl_true=v[1],net_true=v[2],opt=best,spread=best-min(v),gy_ref=None,agree_ref=None)
 if not t.get('failed'):
  stats['gy_ref']=t['v']
  stats['agree_ref']=all(any(k==m and val==x for k,val,_ in t['vals']) for m,x in zip(ms,v[:3])) and best==t['v']
 return stats
def play(g0,r,side,seed,amt):
 g=g0.copy()
 trace=[]
 rl_ms=gy_ms=rn=gn=0
 while g.phase==1:
  opts=g.legal_moves()
  onrl=g.current%2==side
  if len(opts)==1:
   m=move(opts[0])
  elif not trace:m=r['rl'] if onrl else r['ours']
  else:
   local=seed+len(trace)*37
   if onrl:
    random.seed(local);t=tick();m=move(rl.choose(g));rn+=1;rl_ms+=tick()-t
   else:
    x=gy(dict(**public(g),amount=amt,seed=local))
    m=x['m'];gy_ms+=x['ms'];gn+=1
    assert legal(g,m),(m,g.legal_interpretations(m[2]),public(g))
  trace.append([g.current,*m]);g.apply(*m)
  assert len(trace)<=432
 order,win,gain,*_=g.last_result()
 assert gain in (1,2,3) and win==order[0]%2
 score=gain if win==side else -gain
 return dict(score=score,rl_side=side,order=list(order),trace=trace,rn=rn,gn=gn,rl_time=rl_ms,gy_time=gy_ms)
def batch(name,start,count,step,amt,lo,hi,duel=True,gradeit=True):
 t=tick()
 path=D/(name+'.jsonl')
 prev={j['i'] for j in map(json.loads,path.read_text(encoding='utf8').splitlines())} if path.exists() else set()
 print(name,'start',start,count,step,amt,lo,hi,flush=True)
 with path.open('a',encoding='utf8') as f:
  for idx,i in enumerate(range(start,count,step)):
   if i in prev:continue
   g,a=generate(i,lo,hi)
   seed=77321+i*197
   r=decide(g,seed,amt)
   a.update(r);a.update(base=seed,amount=amt)
   if gradeit:a.update(grade(g,r))
   if duel:a['played']=[play(g,r,side,seed,amt) for side in [0,1]]
   f.write(json.dumps(a,ensure_ascii=False,separators=(',',':'))+'\n');f.flush()
   if idx<2 or idx%20==19 or i+step>=count:print(name,i,'elapsed sec',round((tick()-t)/1000,2),'n',a['left'],'rl/gy',round(a['rl_ms'],1),round(a['gy_ms'],1),[p['score'] for p in a.get('played',[])],flush=True)
if __name__=='__main__':
 try:
  if sys.argv[1]=='old':previous()
  else:batch(sys.argv[1],*map(int,sys.argv[2:]))
 finally:
  ipc.stdin.close();ipc.wait()
