const fs=require('fs'),E=require('./core.cjs'),assert=require('node:assert/strict');
const read=x=>fs.readFileSync(__dirname+'/'+x,'utf8');
const env=new Function('E','clone',read('ai.js').replace('/*DRILLS*/',()=>read('drills.json'))+'\n'+read('replay.js')+'\nreturn {unpack,replayState,drillPos,rankKey,drills}') (E,structuredClone);
const {unpack,replayState,drillPos,rankKey,drills}=env;
const offers=read('prefix-offers.jsonl').trim().split('\n').map(JSON.parse);
const qs=read('replay-states.jsonl').trim().split('\n').map(y=>{const z=JSON.parse(y);return replayState(z.i,z.t)}).concat(drills.map(x=>drillPos(x.i)));
const ix=require('./turns.json');
let bad=[],dup=0,active=0,count=0;
assert.equal(qs.length,offers.length);
for(let j=0;j<qs.length;j++){
 const p=qs[j],opts=offers[j],v=E.normalize(p),seen=new Set();
 if(opts.length>=2){
  const [id,t,n,who,bomb,danger,len]=ix[active++];
  assert.deepEqual([p.drill,p.ply??-1,p.n[0],v.top?p.owner:0,Number(opts.some(a=>a[0]>=8)),Number(p.n[1]===1||p.n[3]===1),opts.length],[id,t,n,who,bomb,danger,len]);
 }
 for(const a of opts){
  count++;
  const m=unpack(a,p.L,v.top);
  if(!m){bad.push({j,i:p.drill,t:p.ply,L:p.L,a});continue}
  E.minus(p.h[0],m.c);
  assert.deepEqual(rankKey(m,p.L),a);
  if(seen.has(E.key(m)))dup++;
  seen.add(E.key(m));
 }
}
const s={spots:qs.length,active,count,missing:bad.length,dup};
console.log(s,bad.slice(0,8));
fs.writeFileSync(__dirname+'/offer-results.json',JSON.stringify({s,bad}));assert.equal(bad.length,0);assert.equal(dup,0);assert.equal(active,ix.length);
