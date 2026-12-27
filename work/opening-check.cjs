const fs=require('fs'),E=require('./core.cjs'),assert=require('node:assert/strict');
const script=fs.readFileSync(__dirname+'/ai.js','utf8').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const {unpack,rankKey}=new Function('E','clone',script+'\nreturn {unpack,rankKey}')(E,structuredClone);
const dest=__dirname+'/opening-check.jsonl';
const rows=fs.existsSync(dest)?fs.readFileSync(dest,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const qs=[0,1,2,3].flatMap(i=>fs.readFileSync(__dirname+'/paired'+i+'.jsonl','utf8').trim().split(/\r?\n/).map(JSON.parse)).sort((a,b)=>a.i-b.i);
for(const q of qs){
 if(rows.some(r=>r.i===q.i))continue;
 const L=q.L,p={h:[q.view.mine,[],[],[]],L,n:q.view.n,dead:[],out:[],owner:3,table:[]};
 const v=E.normalize(p),ss=E.shortlist(v),m=unpack(q.rl,L),key=E.key(m);
 const inList=ss.moves.some(a=>E.key(a)===key);
 const original=unpack(q.ours,L);
 let r={i:q.i,inList,same:key===E.key(original),groups:ss.groups};
 if(!inList){
  // Use common deals for the original twelve alternatives and the excluded RL play.
  const sim=E.simulation(v,ss.moves.concat(m),500,q.base);
  const a=sim.rows.map(({m,ys})=>({m,ev:ys.reduce((s,n)=>s+n,0)/500,win:ys.filter(z=>z>0).length/500}));
  const extra=a.pop();assert.equal(E.key(extra.m),key);assert.equal(a.length,12);
  a.sort((a,b)=>b.ev-a.ev||b.win-a.win);
  assert.deepEqual(rankKey(a[0].m,L),q.ours);assert.equal(a[0].ev,q.gy_ev);
  const diff=sim.rows.at(-1).ys.map((x,j)=>x-sim.rows.find(y=>E.key(y.m)===E.key(original)).ys[j]);
  const gap=diff.reduce((s,n)=>s+n,0)/500,half=1.96*Math.sqrt(diff.reduce((s,n)=>s+(n-gap)**2,0)/499/500);
  Object.assign(r,{gap,half,promoted:gap>0||gap===0&&extra.win>a[0].win,old:a[0].ev,add:extra.ev});
 }
 rows.push(r);fs.appendFileSync(dest,JSON.stringify(r)+'\n');
}
assert.equal(new Set(rows.map(r=>r.i)).size,72);
const extra=rows.filter(x=>!x.inList);
assert.equal(extra.length,24);
const summary={n:rows.length,matched:rows.filter(r=>r.same).length,omitted:extra.length,
 promoted:extra.filter(x=>x.promoted).length,significant:extra.filter(x=>x.gap>x.half).length,
 uncertain:extra.filter(x=>Math.abs(x.gap)<=x.half).length,behind:extra.filter(x=>x.gap< -x.half).length,
 meanGroups:rows.reduce((s,r)=>s+r.groups,0)/rows.length};
fs.writeFileSync(__dirname+'/opening-results.json',JSON.stringify(summary,null,2));console.log(summary);
