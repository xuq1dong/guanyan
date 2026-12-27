"""Build independent full-deal diagnostics for the 200 public training positions.
No original hidden cards, grades or historical opponent choices after the query are used.
"""
from pathlib import Path
import math, json, time, sys, random, itertools
from collections import Counter
from guanyan_ai import core,agent,prepare,LOCK,check,move
import threading
D=Path(__file__).parent
STUDY_LOCK=threading.Lock()
def as_key(game):
 return tuple(tuple(sorted(game.hand((game.current+j)%4))) for j in [1,2,3])
def pool_for(q):
 cards=Counter(list(range(54))*2)
 cards.subtract(q['h'][0]+q['dead']+(q['top'][2] if q['top'] else []))
 assert min(cards.values())>=0 and sum(cards.values())==sum(q['n'][1:])
 return tuple(sorted(cards.elements()))
def splits(cards,n):
 seen=set()
 for h in itertools.combinations(cards,n):
  if h in seen:continue
  seen.add(h)
  rem=list(cards)
  for c in h:rem.remove(c)
  w=math.prod(math.comb(cards.count(c),h.count(c)) for c in set(h))
  yield h,tuple(rem),w
def states(cards,ns):
 for p,r,w in splits(cards,ns[0]):
  for op,left,y in splits(r,ns[1]):
   yield (p,op,left),w*y
def reconstruct(q,hidden,game):
 h=[q['h'][0]]+list(map(list,hidden))
 top=q['top'];owner=q['owner']
 if top:h[owner]+=top[2]
 game.set_view([q['L']]*2,q['bank'],q['L'],[sorted(cs) for cs in h],owner if top else 0)
 if top:
  game.apply(*top)
  for k in range(3-owner):game.apply(0,0,[])
 assert game.current==0 and game.hand_counts()==q['n']
 return game
def evaluate(q,draws=8192):
 t=time.perf_counter()
 cards=pool_for(q);pool=sorted(set(cards))
 x=prepare(q)[0](random.Random(q['seed']))
 _,_,logits=agent.fastnet.evaluate_game(x,True)
 assert len(logits)==324
 L=q['L'];rng=random.Random(310754+q['i'])
 freq=Counter();audit={};moves=[tuple(m) for m in q['options']]
 for j in range(draws):
  g=x.determinize_belief(rng.randrange(1<<63),logits,floor=0.02,bomb_gamma=0.25)
  key=as_key(g)
  freq[key]+=1
  if len(audit)<5 and key not in audit:
   audit[key]=g.solve_moves(moves,max_nodes=2000000)
 m=len(moves)
 totals=[0,0];count=0
 hist=[[[0]*6 for k in moves] for _ in range(2)]
 prior=[[[0]*len(pool) for r in range(3)] for _ in range(2)]
 spread=Counter()
 table=core.Game(1)
 for state,n in states(cards,q['n'][1:]):
  count+=1
  g=reconstruct(q,state,table)
  ys=g.solve_moves(moves,max_nodes=2000000)
  assert len(ys)==m and all(y in [-3,-2,-1,1,2,3] for y in ys),(q['i'],state,ys)
  if state in audit:assert audit.pop(state)==ys,(q['i'],state,ys)
  ys=tuple(int(y) for y in ys)
  b=freq.pop(state,0)
  for mode,w in enumerate([n,b]):
   if not w:continue
   totals[mode]+=w
   for k,v in enumerate(ys):
    hist[mode][k][v+3-(v>0)]+=w
   for j,h in enumerate(state):
    for c in set(h):prior[mode][j][pool.index(c)]+=w
  if ys not in spread:spread[ys]=[0,0]
  spread[ys][0]+=n;spread[ys][1]+=b
 assert not freq and not audit
 want=math.factorial(len(cards))//math.prod(math.factorial(k) for k in q['n'][1:])
 assert totals==[want,draws]
 assert all(sum(h)==totals[j] for j in range(2) for h in hist[j])
 return dict(i=q['i'],totals=totals,unique=count,cards=pool,hist=hist,presence=prior,outcomes=[[*w,*ys] for ys,w in sorted(spread.items())],sec=round(time.perf_counter()-t,4))
def live(q,draws=2048):
 # Only a full public prefix and the acting hand are accepted here. No
 # stored reference deal is accessed by either of the two samplers.
 start=time.perf_counter()
 build,mode=prepare(q)
 check(mode=='history' and sum(q['n'])<=14,'分牌对照需要完整出牌记录且合计余牌不超过 14 张')
 g=build(random.Random(q['seed']))
 with LOCK:
  _,_,logits=agent.fastnet.evaluate_game(g,True)
 cards=pool_for(q);pool=sorted(set(cards))
 opts=sorted(move(m) for m in g.legal_moves())
 check(len(opts)>=2,'本局只有一种合法选择')
 moves=[tuple(m) for m in opts]
 expected=math.factorial(len(cards))//math.prod(math.factorial(k) for k in q['n'][1:])
 sample=bool(q['out']) or expected>draws
 outcomes={};cache={}
 hist=[[[0]*6 for k in opts] for _ in range(2)]
 presence=[[[0]*len(pool) for r in range(3)] for _ in range(2)]
 pos={c:i for i,c in enumerate(pool)}
 def update(world,k,w):
  state=as_key(world)
  if state not in cache:
   check(time.perf_counter()-start<20,'本局分牌搜索超出时间预算')
   check(tuple(sorted(sum(state,())))==cards,'补牌条件不一致，已停止计算')
   y=world.solve_moves(moves,max_nodes=500000)
   check(len(y)==len(moves) and all(t in [-3,-2,-1,1,2,3] for t in y),'分牌搜索超过节点预算')
   cache[state]=tuple(int(v) for v in y)
  y=cache[state]
  outcomes.setdefault(y,[0,0])[k]+=w
  for j,v in enumerate(y):hist[k][j][v+3-(v>0)]+=w
  for r,h in enumerate(state):
   for c in set(h):presence[k][r][pos[c]]+=w
 if sample:
  rng=random.Random(q['seed']+883765)
  for _ in range(draws):update(g.determinize(rng.randrange(1<<63)),0,1)
 else:
  table=core.Game(1)
  for hidden,n in states(cards,q['n'][1:]):update(reconstruct(q,hidden,table),0,n)
 rng=random.Random(q['seed']+98051)
 for _ in range(draws):update(g.determinize_belief(rng.randrange(1<<63),logits,floor=0.02,bomb_gamma=0.25),1,1)
 totals=[draws if sample else expected,draws]
 check(all(sum(h)==totals[j] for j in range(2) for h in hist[j]))
 return dict(options=opts,sampled=sample,expected=expected,totals=totals,unique=len(cache),cards=pool,hist=hist,presence=presence,outcomes=[[*w,*y] for y,w in sorted(outcomes.items())])
if __name__=='__main__':
 qs=json.loads((D/'drills.json').read_text(encoding='utf8'))
 if len(sys.argv)>1 and sys.argv[1]=='pilot':
  for i in [0,23,3,7]:
   r=evaluate(qs[i],2048)
   print(i,r['totals'],r['unique'],r['sec'],len(r['outcomes']),r['hist'][0][:2],flush=True)
 else:
  out=D/'dist'
  out.mkdir(exist_ok=True)
  def cost(q):
   n=q['n'][1:];return math.factorial(sum(n))//math.prod(math.factorial(x) for x in n)
  for j,q in enumerate(sorted(qs,key=cost,reverse=True)):
   path=out/('%03d.json'%q['i'])
   if path.exists() and json.loads(path.read_text(encoding='utf8'))['totals'][1]==8192:continue
   r=evaluate(q)
   path.write_text(json.dumps(r,separators=(',',':')),encoding='utf8')
   if j<12 or j%10==0:print(j+1,q['i'],r['totals'],r['sec'],flush=True)
  raw=[json.loads(f.read_text()) for f in sorted(out.glob('*.json'))]
  assert [x['i'] for x in raw]==list(range(len(qs)))
  (D/'distribution.json').write_text(json.dumps(raw,separators=(',',':')),encoding='utf8')
  print('Completed',sum(x['unique'] for x in raw),sum(x['totals'][0] for x in raw),sum(x['sec'] for x in raw),flush=True)
