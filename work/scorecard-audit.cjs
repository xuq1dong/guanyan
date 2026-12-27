const E=require('./core.cjs'),fs=require('fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const lib=['ai.js','studies.js','scorecard.js'].map(read).join('\n')
.replace('/*DRILLS*/',()=>read('drills.json')).replace('/*DISTRIBUTION*/',()=>read('distribution.json'));
const api=new Function('E','clone',lib+'\nlet pos;return {drills,studies,unpack,drillScore,test:(i,a,b)=>{pos=drillPos(i);return tiedInAllDeals({m:a},{m:b})}}')(E,structuredClone);
let acts=0,pairs=0,ties=0,all=0;
for(const d of api.drills){
 const top=d.top?api.unpack(d.top,d.L):null;
 const moves=d.options.map(x=>api.unpack(x,d.L,top));
 const s=api.studies[d.i],patterns=s.outcomes.filter(r=>r[0]>0);
 const flat=patterns.every(r=>new Set(r.slice(2)).size===1);
 all+=Number(flat);
 let some=false;
 moves.forEach((m,i)=>{
  acts++;
  for(const k of [0,1]){
   const got=api.drillScore(d.i,{picked:E.key(m)},k);
   const best=Math.max(...moves.map((_,j)=>s.outcomes.reduce((t,z)=>t+z[k]*(z[j+2]-z[i+2]),0)/s.totals[k]));
   assert(Math.abs(got.diff-best)<1e-10);
   assert.equal(got.informative,!flat);
   assert(Number.isFinite(got.half)&&got.half>=0);
   if(k===0)assert.equal(got.half,0);
  }
  for(let j=0;j<i;j++){
   const eq=patterns.every(r=>r[2+j]===r[2+i]);
   assert.equal(api.test(d.i,m,moves[j]),eq);
   some||=eq;pairs++;
  }
 });
 ties+=Number(some);
}
assert.equal(ties,51);assert.equal(all,8);
console.log({acts,pairs,ties,all});
