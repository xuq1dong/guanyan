const E=require('./core.cjs'),fs=require('fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const lib=['ai.js','recording.js','series.js','human-book.js','match-engine.js'].map(read).join('\n').replace('/*DRILLS*/','[]')
 .replace('/*HUMAN*/{}',()=>fs.existsSync(__dirname+'/human-deals.json')?read('human-deals.json'):'{}');
const {Match,rankKey,Series,HumanBook}=new Function('E','seat',lib+'\nreturn {Match,rankKey,Series,HumanBook}')(E,['我','下家','对家','上家']);
module.exports={E,Match,rankKey,Series,HumanBook};
if(require.main===module){
 const stream=process.argv.includes('--stream');
 const report={games:0,moves:0,passes:0,winds:0,spectate:0,bombs:0,ambiguous:0,results:{}};
 for(let i=0;i<(stream?52:520);i++){
  const g=Match.create({seed:712013+i*5791,L:i%13,first:i%4,bank:(i>>2)%2});
  const rng=E.random(i+93),initial=g.board.h;
  assert.deepEqual(E.sorted(initial.flat()),E.sorted(E.deck));
  assert.throws(()=>Match.step(g,[g.first,0,0,[]]));
  const steps=[];
  while(g.board.turn!==-1){
   const b=g.board,p=b.turn,h=b.h[p];
   if(b.out.includes(0))report.spectate++;
   if(g.wind)report.winds++;
   let entry=Match.rule(g);
   if(p===0&&rng()<.5){
    const choices=E.gen(h,g.L,true).filter(m=>E.beats(m,b.top,g.L));
    if(b.top)choices.push(E.pass);
    const m=choices[Math.floor(rng()*choices.length)];
    entry=[p,...rankKey(m,g.L)];
    if(E.identify(m.c,g.L,b.top).length>1)report.ambiguous++;
   }
   const req=Match.request(g,975021+steps.length);
   if(stream)steps.push({req,entry});
   assert.deepEqual(req.h,[h,[],[],[]]);
   assert.equal(req.seed!==g.seed,true);
   const other=(p+1)%4;
   if(b.h[other].length){
    const save=b.h[other];b.h[other]=save.map(()=>53);
    assert.deepEqual(Match.request(g,req.seed),req);b.h[other]=save;
   }
   const event=Match.step(g,entry);
   assert.equal(g.board.h[p].length,h.length-entry[3].length);
   assert.equal(g.board.h.flat().length+g.log.reduce((n,x)=>n+x[3].length,0),108);
   if(!entry[1])report.passes++;
   if(event.m.b)report.bombs++;
   report.moves++;
   if(g.log.length===23)assert.deepEqual(Match.resume(JSON.parse(JSON.stringify(Match.snapshot(g)))),g);
  }
  const end=Match.outcome(g);
  assert.equal(new Set(end.order.concat(end.unranked)).size,4);
  assert.equal(Math.abs(end.score)===3,end.unranked.length===2);
  report.games++;report.results[end.score]=(report.results[end.score]||0)+1;
  assert.deepEqual(Match.resume(JSON.parse(JSON.stringify(Match.snapshot(g)))),g);
  assert.throws(()=>Match.step(g,[0,0,0,[]]));
  if(stream)console.log(JSON.stringify({initial,end,steps}));
 }
 assert.equal(Object.keys(report.results).length,6);
 assert(report.winds>0&&report.spectate>0&&report.ambiguous>0);
 console.error(JSON.stringify(report));
}
