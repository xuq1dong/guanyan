// Deterministic complete games. No player or local-storage data is needed.
const {E,Match,rankKey}=require('./match-audit.cjs'),fs=require('fs'),assert=require('node:assert/strict');
const lib='const pct=x=>(x*100).toFixed(1)+"%";\n'+['ai.js','recording.js','studies.js','guide.js','post-engine.js','post-view.js'].map(x=>fs.readFileSync(__dirname+'/'+x,'utf8')).join('\n')
.replace('/*DRILLS*/','[]').replace('/*DISTRIBUTION*/','[]').replace("window.addEventListener('resize',alignPostRow);",'');
const {PostEngine:P,postSamples,postReasons,moveStructure,postTitle,checkedLog}=new Function('E','Match','seat','matchNames',lib+'\nreturn {PostEngine,postSamples,postReasons,moveStructure,postTitle,checkedLog}')(E,Match,['我','下家','对家','上家'],['头游','二游','三游','末游']);
module.exports={P,postSamples};
if(require.main===module){
 const stats={games:0,moves:0,turns:0,forced:0,passByChoice:0,leads:0,wind:0,scored:0,distinct:0,restored:0};
 assert.throws(()=>P.timeline(Match.snapshot(Match.create({seed:11}))));
 const grade=(d,h,agree)=>P.grade({diff:d,half:h,method:'ai',agree});
 assert.equal(grade(0,0,false),'close');
 assert.equal(grade(.5,.2,false),'major');
 assert.equal(grade(.49,.2,false),'review');
 assert.equal(grade(-.49,.2,true),'good');
 assert.equal(grade(.45,.1,true),'split');
 assert.equal(grade(-.45,.1,false),'split');
 assert.equal(grade(.17,.18,false),'unclear');
 assert.equal(P.grade({method:'study',uniform:{diff:-.4,half:.1},diff:.7,half:.1}),'split');
 const counts=new Set();
 for(let i=0;i<156;i++){
  const g=Match.create({seed:249871+i*951,L:i%13,first:i%4,bank:(i>>2)%2});
  const rng=E.random(i+940);
  const view=[];
  while(g.board.turn!==-1){
   const b=g.board;
   let m=Match.rule(g);
   if(!b.turn){
    const cards=b.h[0];
    const opts=E.gen(cards,g.L,true).filter(z=>E.beats(z,b.top,g.L));
    if(b.top)opts.push(E.pass);
    if(rng()<.5)m=[0,...rankKey(opts[Math.floor(rng()*opts.length)],g.L)];
    view.push({turn:g.log.length,h:b.h,top:b.top,owner:b.owner,out:b.out,only:opts.length===1,wind:g.wind});
   }
   Match.step(g,m);stats.moves++;
  }
  const data=Match.snapshot(g),list=P.timeline(data);
  counts.add(Match.outcome(g).score);
  assert.equal(list.length,view.length);
  for(const [j,x] of list.entries()){
   const a=view[j];stats.turns++;
   assert.equal(x.t,a.turn);assert.equal(x.i,j);
   assert.deepEqual(x.p.h,[a.h[0],[],[],[]]);
   assert.deepEqual(x.p.n,a.h.map(h=>h.length));
   assert.deepEqual(x.p.out,a.out);assert.deepEqual(x.top,a.top);
   assert.equal(x.p.owner,a.top?a.owner:3);
   assert.deepEqual(x.p.publicLog||[],g.log.slice(0,x.t));
   assert.deepEqual(checkedLog(x.p)||[],g.log.slice(0,x.t));
   if(x.t)assert.throws(()=>checkedLog({...x.p,dead:[...x.p.dead,0]}));
   assert.deepEqual(x.req.replay?.moves||[],g.log.slice(0,x.t));
   assert.deepEqual(x.req.h,x.p.h);
   assert.deepEqual([0,...rankKey(x.m,g.L)],data.log[x.t]);
   assert.equal(x.wind,a.wind);stats.wind+=Number(x.wind);
   assert.equal(x.answer?.kind==='forced',a.only);
   if(a.only)stats.forced++;
   else if(!x.m.c.length)stats.passByChoice++;
   if(!x.top)stats.leads++;
   assert.deepEqual(E.sorted(x.p.dead.concat(x.p.table)),E.sorted(g.log.slice(0,x.t).flatMap(e=>e[3])));
   if(j===0||j===list.length-1){assert.deepEqual(P.reveal(data,x.t),a.h);stats.restored++}
   if(i<14&&!a.only){
    const state=E.normalize(x.p),moves=E.root(state),alt=moves.find(m=>!P.same(m,x.m));
    const choice={alt,agree:j%2===0},args={p:x.p,m:x.m,seed:x.req.seed,n:12,choice};
    const r=postSamples(E,args);
    const raw=E.playSamples(state,[x.m,alt],12,args.seed+312379).rows;
    const deltas=raw[1].ys.map((y,t)=>y-raw[0].ys[t]),diff=deltas.reduce((a,b)=>a+b)/12;
    assert.equal(r.diff,diff);assert(Math.abs(r.same+r.up+r.down-1)<1e-8);
    assert(Math.abs(r.half-1.96*Math.sqrt(deltas.reduce((s,d)=>s+(d-diff)**2,0)/132))<1e-9);
    for(const [n,z] of [r.mine,r.other].entries()){
     assert.equal(z.ev,raw[n].ys.reduce((s,y)=>s+y,0)/12);
     assert(z.partner<=z.us&&z.us+z.them<=1.00001);
     assert(z.earn2>=z.double&&z.earn2<=z.win);
     assert(z.fall2>=z.lose&&z.fall2<=1-z.win+.00001);
     const confirmed=E.playSamples(state,[x.m,alt],1,args.seed+312379,()=>{},true).rows[n].control;
     const trace=raw[n].trace,from=trace.findIndex((e,t)=>t>0&&e.fresh),leader=trace[from]?.p;
     assert.equal(confirmed.us,Number(leader%2===0));
     assert.equal(confirmed.partner,Number(leader===2));
     const before=state.n.slice();
     const gone=trace.slice(0,from<0?trace.length:from).some(e=>(before[e.p]-=e.m.c.length)===0&&e.p%2===1);
     assert.equal(confirmed.finish,Number(gone));
    }
    const typed={...x,answer:{...r,kind:P.grade(r)}};
    const text=postReasons(typed,moveStructure(x.p,x.m),moveStructure(x.p,alt));
    assert(text&&!/undefined|NaN/.test(text+postTitle(typed)));
    stats.scored++;
   }
  }
  const mirror=Match.create(data);
  while(mirror.board.turn!==-1){
   const b=mirror.board;
   if(!b.turn){
    const other=E.gen(b.h[0],g.L,true).find(m=>E.beats(m,b.top,g.L)&&!P.same(m,list[0].m));
    if(!other)break;
    Match.step(mirror,[0,...rankKey(other,g.L)]);
    while(mirror.board.turn!==-1)Match.step(mirror,Match.rule(mirror));
    const first=P.timeline(Match.snapshot(mirror))[0];
    assert.deepEqual(first.req,list[0].req);assert.deepEqual(first.p,list[0].p);stats.distinct++;
    break;
   }
   Match.step(mirror,g.log[mirror.log.length]);
  }
  stats.games++;
 }
 assert(counts.size===6&&stats.wind&&stats.forced&&stats.distinct>100);
 console.log(JSON.stringify(stats));
}
