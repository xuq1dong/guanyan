"""Local bridge for Guanyan. Only a fixed, verified guandan-rl model is loaded."""
from pathlib import Path
import sys, os, json, time, random, math, hashlib, threading
from collections import Counter
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'rl'))
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
import guandan
from guandan import _core as core
from guandan.agents import GameAgent,ENDGAME_FAST
MODEL=Path(guandan.__file__).parent/'models'/'guandan-medium.pt'
if guandan.__version__!='1.16.2' or hashlib.sha256(MODEL.read_bytes()).hexdigest()!='832a58374d015a2cee74867fc3b0d21597ccebd5db184bba3aabfd94dd062ca0':
 raise RuntimeError('Invalid guandan-rl model or version')
agent=GameAgent(str(MODEL),'cpu',endgame=dict(ENDGAME_FAST))
if agent.fastnet is None or not agent.fastnet.has_oracle():raise RuntimeError('FastNet did not load')
LOCK=threading.Lock()
def check(x,reason='牌局信息不完整'):
 if not x:raise ValueError(reason)
def number(v,hi=53):
 return type(v) is int and 0<=v<=hi
def cards(v,limit=27):
 return isinstance(v,list) and len(v)<=limit and all(number(c) for c in v)
def move(m):
 return [m[0],m[1],sorted(m[2])] if m is not None else None
def check_move(m):
 check(isinstance(m,list) and len(m)==3 and number(m[0],10) and number(m[1],15) and cards(m[2],10))
 check((not m[0] and not m[1] and not m[2]) or (m[0] and m[2]))
 return move(m)
def play(g,m):
 if m[0]==0:check(not g.is_leading,'领出时不能过牌')
 else:check(m in [move(v) for v in g.legal_interpretations(m[2])],'桌面牌型不符合模型规则')
 g.apply(m[0],m[1],m[2])
def prepare(data):
 check(isinstance(data,dict))
 L=data['L'];h=data['h'];n=data['n'];dead=data['dead'];owner=data['owner'];seed=data['seed']
 check(number(L,12) and number(seed,2147483647) and number(owner,3) and owner>0)
 check(isinstance(h,list) and len(h)==4 and all(cards(c) for c in h) and cards(dead,108))
 check(isinstance(n,list) and len(n)==4 and all(number(x,27) for x in n) and len(h[0])==n[0]>0)
 check(all(len(x)<=z for x,z in zip(h,n)))
 out=data.get('out',[])
 check(isinstance(out,list) and len(out)<=2 and all(number(i,3) for i in out))
 check(sorted(out)==[i for i in range(4) if not n[i]],'请核对出完顺序')
 check(not out or data.get('replay'),'已有玩家出完且缺少逐手记录，改用掼研模拟保留名次与借风顺序')
 top=check_move(data['top']) if data.get('top') is not None else None
 check(not top or top[0] and len(top[2])+n[owner]<=27)
 used=Counter(dead+(top[2] if top else [])+sum(h,[]))
 check(max(used.values())<=2 and len(dead)+sum(n)+(len(top[2]) if top else 0)<=108)
 pool=list((Counter(list(range(54))*2)-used).elements())
 # A replay only contains public events and the current player's hand. Reconstruct
 # the start without disclosing any original hidden hand to the API.
 hist=data.get('replay')
 if hist is not None:
  check(isinstance(hist,dict) and number(hist.get('seat'),3) and number(hist.get('bank'),1))
  ev=hist['moves'];check(isinstance(ev,list) and 1<=len(ev)<=432)
  check(not any(h[1:]))
  by=[[] for _ in range(4)]
  for event in ev:
   check(isinstance(event,list) and len(event)==4 and number(event[0],3))
   m=check_move(event[1:]);by[event[0]].extend(m[2])
  check(Counter(sum(by,[]))==Counter(dead+(top[2] if top else [])),'历史出牌和已出牌不一致')
  check(all(len(by[(i+hist['seat'])%4])+n[i]==27 for i in range(4)),'牌谱与各家余牌不一致')
  check(len(pool)==sum(n[1:]))
 bank=data.get('bank',0)
 check(number(bank,1))
 if hist:check((hist['bank']-hist['seat'])%2==bank,'打级一方与记录不一致')
 limited=not hist and bool(dead or any(h[1:]))
 if limited and sum(n)>18:
  raise ValueError('当前局面含指定暗牌或已出牌，超过 18 张时由掼研模拟严格保留这些条件')
 def build(rng):
  deck=pool.copy();rng.shuffle(deck)
  holes=[x[:] for x in h]
  for i in range(1,4):
   holes[i].extend(deck.pop() for _ in range(n[i]-len(h[i])))
  g=core.Game(1)
  if hist:
   me=hist['seat']
   initial=[sorted(by[j]+holes[(j-me)%4]) for j in range(4)]
   g.set_view([L,L],hist['bank'],L,initial,ev[0][0])
   for e in ev:
    check(g.phase==1 and g.current==e[0],'上一步与当前座位不符')
    play(g,move(e[1:]))
  else:
   me=0
   if top:holes[owner]+=top[2]
   g.set_view([0,0] if limited else [L,L],bank,L,[sorted(cs) for cs in holes],owner if top else 0)
   if top:
    play(g,top)
    for _ in range(2):
     if g.current==0:break
     play(g,[0,0,[]])
  check(g.phase==1 and g.current==me and move(g.last_move())==top)
  check([(i-me)%4 for i in g.finished]==out,'牌谱与出完顺序不一致')
  check(not top or (g.last_player-me)%4==owner)
  check(all(g.hand_counts()[(i+me)%4]==n[i] for i in range(4)) and sorted(g.hand(me))==sorted(h[0]))
  return g
 kind='history' if hist else 'known' if limited else 'opening' if sum(n)==108 else 'snapshot'
 return build,kind
def options(req):
 # Give the training board unranked legal moves only, without inference.
 build,mode=prepare(req)
 g=build(random.Random(req['seed']))
 return dict(mode=mode,options=sorted(move(m) for m in g.legal_moves()))
def analyse(req):
 t=time.perf_counter()
 build,mode=prepare(req)
 seed=req['seed']
 rng=random.Random(seed)
 g=build(rng)
 ranked=agent.evaluate(g)
 check(0<len(ranked)<=30000)
 vals=[(move(m),3.0*q) for m,q in ranked]
 check(all(math.isfinite(x[1]) for x in vals))
 sims=0
 if mode=='known':
  # set_view does not encode unordered historical discards. Constrain the
  # remaining pool explicitly instead of allowing the built-in resampler
  # to silently put an excluded card back. Solve each common deal to the end.
  chosen=vals[:12]
  total=[0.0]*len(chosen)
  for _ in range(48):
   state=g if _==0 else build(rng)
   scores=state.solve_moves([tuple(m) for m,v in chosen],max_nodes=220000)
   if any(x is None for x in scores):
    raise ValueError('约束残局搜索超出预算，转用掼研模拟')
   sims+=1
   total=[x+y for x,y in zip(total,scores)]
  rows=[dict(m=m,q=v,value=tally/sims) for (m,v),tally in zip(chosen,total)]
  rows.sort(key=lambda r:(-r['value'],-r['q']))
  best=rows[0]['m']
 elif mode=='snapshot':
  # With missing past plays, upstream belief resampling assigns the
  # entire unobserved deck to live seats. Never run search on a snapshot.
  best=vals[0][0]
  rows=[dict(m=m,q=v,value=v) for m,v in vals]
 else:
  random.seed(seed)
  best=move(agent.choose(g))
  # Q belongs to the single neural forward pass; the upstream search returns
  # an action only. Do not invent post-search EVs, frequencies or a win rate.
  rows=[dict(m=m,q=v,value=v) for m,v in vals]
  check(any(r['m']==best for r in rows),'模型未返回有效首选')
 return dict(version=guandan.__version__,mode=mode,top=best,rows=rows,legal=len(vals),sims=sims,ms=round(1000*(time.perf_counter()-t),2))
