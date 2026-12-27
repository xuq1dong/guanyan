const assert=require('node:assert/strict'),fs=require('fs');
const {E,Match}=require('./match-audit.cjs');
const api=new Function(fs.readFileSync(__dirname+'/rack-engine.js','utf8')+'\nreturn {rackPlans,rackReplies}')();
const {rackPlans,rackReplies}=api;
const stats={plans:0,hands:0,turns:0,suggestions:0,wild:0,ambiguous:0,onlyBomb:0,none:0,types:new Set()};
function validate(m,h,L,top){
 E.minus(h,m.c);
 const options=E.identify(m.c,L,top);
 assert(options.some(x=>E.key(x)===E.key(m)),JSON.stringify({m,L,top,h}));
 if(options.length>1)stats.ambiguous++;
 if(m.c.includes(L*4+1))stats.wild++;
}
function plans(h,L){
 const input=h.slice(),out=rackPlans(E,h,L);
 assert.deepEqual(h,input);assert(out.length>0&&out.length<=5);
 const seen=new Set();
 for(const p of out){
  assert.deepEqual(E.sorted(p.moves.flatMap(m=>m.c)),E.sorted(h));
  for(const m of p.moves)validate(m,h,L,null);
  const k=p.moves.map(E.key).sort().join('|');assert(!seen.has(k));seen.add(k);
  assert(out[0].moves.length<=p.moves.length);stats.plans++;
 }
 stats.hands++;
}
function responses(h,L,top){
 const input=h.slice(),items=rackReplies(E,h,L,top);
 assert.deepEqual(input,h);
 const legal=E.gen(E.sorted(h),L,true).filter(m=>E.beats(m,top,L));
 const patterns=new Set(legal.map(E.group));
 assert.equal(items.length,patterns.size);
 if(!items.length)stats.none++;
 else if(items.every(m=>m.b))stats.onlyBomb++;
 let bomb=false;
 for(const m of items){
  assert(patterns.has(E.group(m)));patterns.delete(E.group(m));
  if(bomb)assert(m.b);if(m.b)bomb=true;
  validate(m,h,L,top);stats.suggestions++;stats.types.add(m.k);
 }
 stats.turns++;return items;
}
assert.deepEqual(rackReplies(E,[0,2],0,null),[]);
const triple={k:'t',r:1,a:-1,c:[4,5,6],b:0};
const first=responses(Match.create({seed:41,L:10}).board.h[0],10,triple)[0];
assert.deepEqual(first.c,[24,27,27]);
plans([0,1,1,2,2,3,3,0,52,52,53,53],0);
plans([1,1],0);plans([1],0);
responses([52,52,53,53],0,triple);
responses([0,1,1,2,2,3,3,4,4,5,6,6,7,9,13,17,21],0,{k:'s',r:12,a:-1,c:[48],b:0});
for(let i=0;i<42;i++){
 const g=Match.create({seed:i+135,L:i%13,first:i%4,bank:i%2});
 for(const n of [27,13,5])plans(g.board.h[0].slice(0,n),g.L);
 while(g.board.turn!==-1){
  const b=g.board;
  if(!b.turn&&b.top)responses(b.h[0],g.L,b.top);
  Match.step(g,Match.rule(g));
 }
}
const answer=[24,25,26,28,29,30,32,33,36,40,44];
for(const lead of [[4],[4,5],[4,5,6],[4,5,6,8,9],[4,5,8,9,12,13],[4,5,6,8,9,10],[4,9,12,16,20],[4,5,6,7]]){
 const top=E.identify(lead,0)[0];assert(top);
 const reply=responses(answer,0,top);
 assert(reply.length>0);
}
assert.equal(stats.types.size,10);
console.log(JSON.stringify({...stats,types:[...stats.types]}));
