const assert=require('node:assert/strict'),fs=require('fs');
const {E,Match,HumanBook,rankKey}=require('./match-audit.cjs');
const {P,postSamples}=require('./post-audit.cjs');
const file=__dirname+'/kscb/all-hands.jsonl';
const truth=fs.existsSync(file)?fs.readFileSync(file,'utf8').trim().split('\n'):null;
assert.equal(HumanBook.ids.length,11925);
assert(!HumanBook.has(13027));
assert.throws(()=>Match.create({seed:0,human:{id:13027,chair:0}}));
let games=0,steps=0,refs=0;
for(const id of HumanBook.ids){
 const source=truth&&JSON.parse(truth[id-1]);
 if(source){
  assert(!source.amb.length);
  const a=HumanBook.read(id,0);
  assert.deepEqual([a.h,a.log,a.first,a.bank,a.L],[source.h,source.log,source.first,source.bank,source.L]);
 }
 for(let chair=0;chair<4;chair++){
  const g=Match.create({seed:id,human:{id,chair}});
  assert.equal(E.sorted(g.board.h.flat()).join(),E.sorted(E.deck).join());
  assert(g.board.h.every(x=>x.length===27));
  for(const entry of g.book.log){
   assert.equal(g.board.turn,entry[0]);assert.equal(Match.scripted(g),entry);
   Match.step(g,entry);steps++;
  }
  assert(g.split===null&&g.board.turn===-1);
  if(source)assert.equal(Math.abs(Match.outcome(g).score),source.v);
  if(id%173===0){
   const data=Match.snapshot(g),list=P.timeline(data);
   assert.deepEqual(data,Match.snapshot(Match.resume(data)));
   for(const x of list){
    assert(x.original.aligned);assert.equal(x.t,x.original.t);
    assert(P.same(x.m,x.original.m));assert.deepEqual(x.p.h,x.original.p.h);
    assert.deepEqual(E.normalize(x.p).pool,E.normalize(x.original.p).pool);
    assert(!x.req.h.slice(1).flat().length);refs++;
   }
  }
  games++;
 }
}
console.log({games,steps,refs,checkedAgainstSource:!!truth});
