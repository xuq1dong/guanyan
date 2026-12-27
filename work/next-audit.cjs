// Check the public explanations against the actual, separately held deals.
// Fake histories stay in memory and never touch a player's stored progress.
const fs=require('fs'),E=require('./core.cjs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const lib=['ai.js','replay.js','rounds.js','practice.js','journal.js','guide.js'].map(read).join('\n')
.replace('/*DRILLS*/',()=>read('drills.json')).replace('/*TURNS*/',()=>read('turns.json'));
const api=new Function('E','clone','seat','load',lib+'\nreturn {afterMove,replyExamples,moveStructure,drills,drillPos,unpack,chooseFocused,choicesIndex,topics,journalStats,journalEntry,historicBook,mergeJournal}')(E,structuredClone,['我','下家','对家','上家'],(k,d)=>d);
const opens=JSON.parse(read('review.json'));
let checks=0,examples=0,verified=0;
for(const d of api.drills){
 const p=api.drillPos(d.i),full={...p,h:opens[d.i]};
 const v=E.normalize(p),all=E.normalize(full);
 assert(all.known);
 for(const a of d.options){
  const m=api.unpack(a,p.L,v.top),state=api.afterMove(p,m);
  let u=E.advance(all,m);
  assert.deepEqual(E.sorted(state.hand),u.h[0]);assert.equal(state.turn,u.turn);
  const seats=[];
  while(u.turn!==-1&&u.top){seats.push(u.turn);u=E.advance(u,E.pass)}
  assert.equal(state.leader,u.turn);assert.deepEqual(seats,state.responders);
  const side=api.moveStructure(p,m);
  assert.deepEqual(E.sorted(side.layout?.moves.flatMap(x=>x.c)||[]),E.sorted(state.hand));
  for(const z of side.answers){
   assert(!z.known&&z.who%2===1&&seats.includes(z.who));
   for(const b of z.allowed){
    assert.equal(b.c.length,p.n[z.who]);E.minus(v.pool,b.c);
    assert(E.identify(b.c,p.L,state.target).some(k=>E.key(k)===E.key(b)));
    examples++;
   }
  }
  const known=api.replyExamples(full,state);
  for(const s of seats.filter(x=>x%2)){
   const legal=E.identify(full.h[s],p.L,state.target);
   assert.equal(!!legal.length,known.some(x=>x.who===s));
   for(const z of known.filter(x=>x.who===s)){
    assert(z.known);
    for(const b of z.allowed){
     assert.deepEqual(E.sorted(b.c),all.h[s]);assert(legal.some(k=>E.key(k)===E.key(b)));
     verified++;
    }
   }
  }
  checks++;
 }
}
const data=api.choicesIndex.map((x,idx)=>api.journalEntry({id:'fake-'+idx,t:1000+idx,idx,method:'ai',mask:1,review:idx%3===0,same:idx%3!==0}));
for(const [key,name,test] of api.topics){
 for(const list of [[],data.slice(0,875),data]){
  const picks=api.chooseFocused(key,list,E.random(27));
  assert.equal(picks.length,10);
  assert(picks.every(i=>test(api.choicesIndex[i])));
  assert.equal(new Set(picks.map(i=>api.choicesIndex[i][0])).size,10);
 }
}
const old=api.historicBook(Object.fromEntries(api.drills.map(({i})=>[i,{when:10000+i,method:'sim',review:true,picked:'x',ref:'y'}])));
assert.equal(old.length,200);
const repeat=old.map(x=>({...x,t:x.t+1,id:x.id+'-2',review:false,same:true}));
const all=api.journalStats(0,old.concat(repeat));
assert.equal(all.recent.length,400);assert.equal(all.spots.length,200);
assert(!all.target);assert(all.stats.every(s=>s.r===0));
assert.throws(()=>api.journalEntry({...old[0],idx:99999}));
assert.equal(api.mergeJournal({journal:old.concat(old)}).n,200);
const stored=JSON.stringify(data.slice(0,1000));
const merge=new Function('E','load',lib+'\nreturn mergeJournal')(E,(k,d)=>k==='journal3'?JSON.parse(stored):d);
const capped=merge({journal:data.slice(750)});
assert.equal(capped.items.length,3000);assert.equal(capped.omitted,data.length-3000);
assert.equal(capped.items.at(-1).idx,data.length-1);
const r=JSON.parse(read('paired0.jsonl').split('\n')[0]),w=JSON.parse(read('wide0.jsonl').split('\n')[0]);
const p={h:[r.view.mine,[],[],[]],L:r.L,n:r.view.n,dead:[],out:[],owner:3,table:[]};
assert.equal(w.i,r.i);
const pins=w.chosen.slice(0,2).map(m=>api.unpack(m,p.L));
assert.throws(()=>E.run({p,pins:[pins[0],pins[0]],seed:w.seed,recheck:true}));
const check=E.run({p,pins,seed:w.seed,recheck:true});
assert.deepEqual(check.rows.map(row=>row.ys.reduce((s,n)=>s+n,0)/1000),w.validation.slice(0,2));
const stats={drills:api.drills.length,checks,examples,verified,topics:api.topics.length,positions:data.length,legacy:old.length,resamples:check.rows[0].ys.length};
fs.writeFileSync(__dirname+'/next-results.json',JSON.stringify(stats,null,2));
console.log(stats);
