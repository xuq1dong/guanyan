// JSON-lines adapter. The decision path receives only public cards and the acting hand.
'use strict';
const E=require('./core.cjs');
const kinds=['pass','s','p','t','house','run','tube','plate','boom','flush','royal'];
const rankKey=(m,L)=>{
 let k=kinds.indexOf(m.k);
 let r=k===5||k===9?m.r-3:k===6?m.r-1:k===7?m.r:k===0||k===10?0:E.power(m.r,L);
 return [k,r,E.sorted(m.c)];
};
const label=m=>E.name(m);
function makePublic(q){
 const p={h:[q.mine,[],[],[]],n:q.n,dead:q.dead,table:q.top?q.top[2]:[],owner:q.owner||3,out:q.out,L:q.L};
 if(q.top){
  const m=E.identify(p.table,p.L).find(m=>rankKey(m,p.L)[0]===q.top[0]&&rankKey(m,p.L)[1]===q.top[1]);
  if(!m)throw Error('Unknown top '+JSON.stringify(q.top)+' level '+p.L);
  p.decl=E.key(m)
 }
 return p;
}
function exact(p){
 let t=performance.now();
 const s=E.normalize(p);
 let r;
 try{r=E.exact(s)}catch(e){if(e.message==='SEARCH_LIMIT')return {failed:true};throw e}
 const ms=performance.now()-t;
 return {ms,v:Math.max(...r.rows.map(x=>x.ys[0])),vals:r.rows.map(x=>[rankKey(x.m,p.L),x.ys[0],label(x.m)])};
}
function run(q){
 if(q.kind==='old'){
  const rng=E.random(23885),cases=[];
  for(let i=0;i<200;i++){
   const n=[3,3,3,3],h=E.deal({h:[[],[],[],[]],n,pool:E.deck},rng).h;
   const p={h,n,L:i%13,dead:[],out:[],owner:3,table:[]};
   cases.push({h,L:p.L,...exact(p)});
  }
  return cases;
 }
 if(q.kind==='exact')return exact({...makePublic(q),h:q.full});
 const t=performance.now(),p=makePublic(q),r=E.run({p,amount:q.amount,seed:q.seed});
 if(r.method!=='sim')throw Error('wrong mode');
 const rank=r.rows.map(x=>({m:x.m,ev:x.ys.reduce((a,b)=>a+b)/r.amount,win:x.ys.filter(y=>y>0).length/r.amount})).sort((a,b)=>b.ev-a.ev||b.win-a.win);
 const ms=performance.now()-t;
 return {ms,m:rankKey(rank[0].m,p.L),name:label(rank[0].m),ev:rank[0].ev,choices:rank.length,truncated:r.truncated};
}
require('readline').createInterface({input:process.stdin,crlfDelay:Infinity}).on('line',s=>{
 try{console.log(JSON.stringify(run(JSON.parse(s))))}catch(e){console.log(JSON.stringify({error:e.message}))}
});
