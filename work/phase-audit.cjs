// Exhaustive static checks complement the full model replay in phase-build.cjs.
const fs=require('node:fs'),assert=require('node:assert/strict'),{E,Match,rankKey}=require('./match-audit.cjs');
const {topicSpot}=require('./topic-build.cjs');
const {phaseBreaks,phaseCandidates}=require('./phase-engine.js');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const {rackPlans,phaseSignals,phaseStatus}=new Function('E','phaseBreaks',
 read('rack-engine.js')+'\n'+read('phase-view.js').replace(/const phaseJobURL=[\s\S]*?let phaseJob=null;/,'')+'\nreturn {rackPlans,phaseSignals,phaseStatus}')(E,phaseBreaks);
let count=0,legal=0,layouts=0,dual=0;
for(const [kind,rows] of Object.entries(require('./phase-bank.json'))){
 assert.equal(rows.length,100);
 for(const ref of rows){
  const [id,chair,t,tag,rl,sim,size,lines,beam]=ref;
  const x=topicSpot(ref),{p,moves,top,g,req}=x;x.ref=ref;
  assert.equal(g.log.length,t);assert.equal(g.board.turn,0);
  assert(!p.h.slice(1).flat().length&&!req.h.slice(1).flat().length);
  assert.equal(p.n.reduce((s,n)=>s+n,0)+p.dead.length+p.table.length,108);
  assert.equal(size,moves.length);
  assert.equal(new Set(moves.map(E.key)).size,size);
  const candidates=phaseCandidates(E,x,kind);
  assert(candidates.includes(sim));assert.equal(beam,candidates.length);
  assert.equal(new Set(lines.map(row=>row[0])).size,lines.length);
  for(const [i,sum,w,us,partner,finish,half] of lines){
   assert(moves[i]&&partner<=us&&us<=512&&finish<=512&&w<=512&&Math.abs(sum)<=1536&&half>=0);
   assert.notEqual(phaseStatus(x,i).flag,'pending');
  }
  assert.equal(phaseStatus(x,sim).difference,0);
  if(E.group(moves[rl])===E.group(moves[sim]))dual++;
  const tags=phaseSignals(x);
  assert.equal(!!tags,kind==='signals');assert(!tags.includes('undefined'));
  const prior=g.book.log.slice(0,t);
  assert.deepEqual(prior,req.replay?.moves||[]);
  for(const m of moves){
   E.minus(p.h[0],m.c);
   if(m.c.length)assert(E.identify(m.c,p.L,top).some(y=>E.key(m)===E.key(y)),id);
   else assert(top);
   legal++;
  }
  const forms=rackPlans(E,p.h[0],p.L),keys=new Set(moves.map(E.key));
  for(const plan of forms){
   assert.deepEqual(E.sorted(plan.moves.flatMap(m=>m.c)),E.sorted(p.h[0]));
   for(const m of plan.moves)if(E.beats(m,top,p.L))assert(keys.has(E.key(m)));
   layouts++;
  }
  for(const j of new Set([x.human,rl,sim])){
   const data=Match.snapshot(g),copy=Match.resume(data);
   Match.step(copy,[0,...rankKey(moves[j],p.L)],'me');
   assert.equal(copy.log.length,t+1);
  }
  count++;
 }
}
console.log({count,legal,layouts,dual});
