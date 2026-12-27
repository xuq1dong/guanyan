const E=require('./core.cjs'),fs=require('fs'),assert=require('node:assert/strict');
const ai=fs.readFileSync(__dirname+'/ai.js','utf8').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const study=fs.readFileSync(__dirname+'/studies.js','utf8').replace('/*DISTRIBUTION*/',()=>fs.readFileSync(__dirname+'/distribution.json','utf8'));
const js=new Function('E','clone',ai+'\n'+study+'\nreturn {drillPos,rankKey,drills,studies,unpack,gradeEV,pairMetrics}');
const {drillPos,rankKey,drills,studies,unpack,gradeEV,pairMetrics}=js(E,structuredClone);
const hands=require('./review.json'),rng=E.random(4031887),scores=[];
const all=Array.from({length:4},(_,j)=>fs.readFileSync(__dirname+'/end'+j+'.jsonl','utf8').trim().split('\n').map(JSON.parse)).flat().sort((a,b)=>a.i-b.i);
let ref=0,probes=0,maxDelta=0,full=0;
function choose(n,k){
 let v=1;
 for(let a=1;a<=k;a++)v=v*(n-a+1)/a;return v;
}
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
for(const q of drills){
 const id=q.i,s=studies[id],p=drillPos(id),v=E.normalize(p);
 assert.equal(s.i,id);assert.deepEqual(s.cards,[...new Set(v.pool)].sort((a,b)=>a-b));
 const n=v.pool.length,expected=choose(n,p.n[1])*choose(n-p.n[1],p.n[2]);
 assert.equal(s.totals[0],expected);assert.equal(s.totals[1],8192);full+=expected;
 const U=[],W=[];
 for(let seat=0;seat<3;seat++)for(let j=0;j<s.cards.length;j++){
  const c=s.cards[j],cnt=v.pool.filter(x=>x===c).length;
  const prob=1-choose(n-cnt,p.n[seat+1])/choose(n,p.n[seat+1]);
  const actual=Number(hands[id][seat+1].includes(c)),u=s.presence[0][seat][j]/s.totals[0],w=s.presence[1][seat][j]/s.totals[1];
  assert(Math.abs(prob-u)<1e-10);
  assert(w>=0&&w<=1);U.push((u-actual)**2);W.push((w-actual)**2);probes++;
 }
 const moves=q.options.map(x=>unpack(x,q.L,v.top));
 for(let k=0;k<2;k++){
  const hist=moves.map(()=>Array(6).fill(0));
  for(let row of s.outcomes)for(let i=0;i<moves.length;i++)hist[i][[-3,-2,-1,1,2,3].indexOf(row[i+2])]+=row[k];
  assert.deepEqual(hist,s.hist[k]);
  for(let i=0;i<moves.length;i++)for(let j=0;j<moves.length;j++){
   const r=pairMetrics(s,i,j,k);
   maxDelta=Math.max(maxDelta,Math.abs(gradeEV(hist[i])-gradeEV(hist[j])-r.diff));
   assert(Number.isFinite(r.half)&&Math.abs(r.up+r.down+r.same-1)<1e-12);
  }
 }
 const mKey=m=>JSON.stringify(rankKey(m,p.L));
 const exact=(h)=>{const a=E.exact(E.normalize({...p,h}));return moves.map(m=>a.rows.find(r=>mKey(r.m)===mKey(m)).ys[0])};
 const y=exact(hands[id]);
 assert.equal(Math.max(...y),all[id].opt);
 const hit=g=>g.findIndex(m=>same(all[id].rl,m));
 const pick=q.options.findIndex(m=>same(all[id].rl,m));
 assert(pick>=0&&y[pick]===all[id].rl_true);
 const rank=k=>s.hist[k].map((h,i)=>({i,val:gradeEV(h)})).sort((a,b)=>b.val-a.val||a.i-b.i);
 const u=rank(0),w=rank(1);
 const best=Math.max(...y),loss=j=>best-y[j];
 scores.push({id,u:avg(U),w:avg(W),different:Math.abs(u[0].val-u.find(x=>x.i===w[0].i).val)>1e-10,uni:loss(u[0].i),weighted:loss(w[0].i),model:loss(pick),useful:best!==Math.min(...y),visible:s.cards.length});
 for(let k=0;k<5;k++){
  const h=k?E.deal(v,rng).h:hands[id];
  const a=k?exact(h):y;
  assert(s.outcomes.some(z=>z[0]>0&&same(z.slice(2),a)),id+' unexpected actual score vector');
  ref+=a.length;
 }
}
const stats={n:scores.length,physical:full,pairs:scores.filter(x=>x.different).length,probes,ref,maxDelta,combos:studies.reduce((a,x)=>a+x.unique,0),brier:['u','w'].map(k=>avg(scores.map(x=>x[k]))),byMethod:['uni','weighted','model'].map(k=>[k,avg(scores.map(x=>x[k])),scores.filter(x=>x[k]===0).length])};
console.log(stats);assert(maxDelta<1e-10);
fs.writeFileSync(__dirname+'/distribution-audit.json',JSON.stringify({stats,scores}));
