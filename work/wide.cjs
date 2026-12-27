/* Offline candidate-budget validation, with independent public resampling.
 * Keep the original ranking, grouping, tie break, random deals and rollout policies.
 * The only alteration in the separate validation copy is which moves to evaluate.
 */
const fs=require('fs'),assert=require('node:assert/strict'),E=require('./core.cjs');
const source=fs.readFileSync(__dirname+'/core.cjs','utf8');
const needle='const {moves,groups,truncated}=shortlist(s,pins);';
assert.equal(source.split(needle).length,2);
const probe=new Function('module',source.replace(needle,'const moves=pins,groups=moves.length,truncated=false;')+'\nreturn makeEngine()')({});
const js=fs.readFileSync(__dirname+'/ai.js','utf8').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const {rankKey,unpack}=new Function('E','clone',js+'\nreturn {rankKey,unpack}')(E,structuredClone);
const qset=[0,1,2,3].flatMap(i=>fs.readFileSync(__dirname+'/paired'+i+'.jsonl','utf8').trim().split(/\r?\n/).map(JSON.parse)).sort((a,b)=>a.i-b.i);
const combine=list=>Array.from(new Map(list.map(m=>[E.key(m),m])).values());
const split=Number(process.argv[2]||0);
assert([0,1].includes(split));
const dest=__dirname+'/wide'+split+'.jsonl';
const past=new Set(fs.existsSync(dest)?fs.readFileSync(dest,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s).i):[]);
const avg=vals=>vals.reduce((s,n)=>s+n,0)/vals.length;
function summaries(xs){
 return xs.map(({ys,m})=>({m,score:avg(ys),win:avg(ys.map(y=>+(y>0)))})).sort((x,y)=>y.score-x.score||y.win-x.win);
}
for(const q of qset){
 if(q.i%2!==split||past.has(q.i))continue;
 const t=Date.now(),L=q.L;
 const p={h:[q.view.mine,[],[],[]],L,n:q.view.n,dead:[],out:[],owner:3,table:[]};
 const v=E.normalize(p),ss=E.shortlist(v),all=E.shortlist(v,[],10000);
 const moves=combine(ss.moves.concat(all.moves));
 assert.equal(ss.moves.length,12);assert.equal(moves.length,all.groups);assert(!all.truncated);
 const search=E.simulation(v,moves,500,q.base);
 assert.equal(search.rows.length,moves.length);
 const old=summaries(search.rows.slice(0,12))[0],wide=summaries(search.rows)[0];
 assert.deepEqual(rankKey(old.m,L),q.ours);assert.equal(old.score,q.gy_ev);
 const rl=unpack(q.rl,L),selected=[old.m,wide.m,rl];
 const extra=(q.base+10000339)>>>0;
 const test=probe.simulation(v,combine(selected),1000,extra);
 const row=m=>test.rows.find(x=>E.key(x.m)===E.key(m)).ys;
 const compare=(x,y)=>{
  const d=row(x).map((w,j)=>w-row(y)[j]),delta=avg(d);
  return [delta,1.96*Math.sqrt(d.reduce((a,b)=>a+(b-delta)**2,0)/999/1000)];
 };
 const r={i:q.i,seed:extra,groups:all.groups,chosen:selected.map(m=>rankKey(m,L)),search:[old.score,wide.score],validation:selected.map(m=>avg(row(m))),
 diff:compare(wide.m,old.m),rl:compare(rl,old.m),elapsed:(Date.now()-t)/1000};
 fs.appendFileSync(dest,JSON.stringify(r)+'\n');
 console.log('partition',split,'i',r.i,'groups',all.groups,'seconds',r.elapsed);
}
