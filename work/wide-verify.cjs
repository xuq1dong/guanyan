/* Re-evaluate untouched UI engine as a cross-check on independent validation rows. */
const fs=require('fs'),E=require('./core.cjs'),assert=require('node:assert/strict');
const js=fs.readFileSync(__dirname+'/ai.js','utf8').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const {rankKey,unpack}=new Function('E','clone',js+'\nreturn {rankKey,unpack}')(E,structuredClone);
function read(k,n){
 return Array.from({length:n},(_,i)=>fs.readFileSync(__dirname+'/'+k+i+'.jsonl','utf8').trim().split(/\r?\n/).map(JSON.parse)).flat().sort((a,b)=>a.i-b.i);
}
const base=read('paired',4),records=read('wide',2),out=[];
for(const i of [0,1,2,3,19,42]){
 const q=base[i],w=records.find(r=>r.i===i),L=q.L;
 assert(w&&w.seed!==q.base);
 const p={h:[q.view.mine,[],[],[]],L,n:q.view.n,dead:[],out:[],owner:3,table:[]};
 const pins=w.chosen.map(m=>unpack(m,L));
 const rows=E.run({p,pins,amount:1000,seed:w.seed}).rows;
 const direct=pins.map(m=>rows.find(r=>E.key(r.m)===E.key(m)).ys);
 const ev=direct.map(a=>a.reduce((s,n)=>s+n,0)/1000);
 assert.deepEqual(ev,w.validation);
 for(const [j,key] of [[1,'diff'],[2,'rl']]){
  const d=direct[j].map((x,i)=>x-direct[0][i]);
  const diff=d.reduce((s,x)=>s+x,0)/1000;
  let v=d.reduce((s,n)=>s+n*n,0);
  assert.equal(diff,w[key][0]);assert(Math.abs(1.96*Math.sqrt((v-1000*diff*diff)/999/1000)-w[key][1])<1e-10);
 }
 out.push({i,ev,method:'E.run',moves:pins.map(m=>E.name(m)+' '+m.c.map(E.str).join(''))});
 fs.writeFileSync(__dirname+'/wide-direct.json',JSON.stringify(out,null,2));
 console.log('verified opening',i+1,ev);
}
