const assert=require('node:assert/strict');
const {E,Match,Series}=require('./match-audit.cjs'),{P}=require('./post-audit.cjs');
const clone=x=>JSON.parse(JSON.stringify(x));
const stats={games:0,deals:0,moves:0,single:0,double:0,tie:0,anti:0,splitKings:0,missAce:0,back:0,give:0,restored:0};
const winners=new Set();
for(const team of [0,1]){
 const s=Series.begin(team,11),a=team,b=(team+1)%4,c=(team+2)%4,d=(team+3)%4;
 const almost=Series.award(s,[a,c]);
 assert.equal(almost.levels[team],12);assert.equal(almost.won,null);
 assert.equal(Series.award(almost,[a,c]).won,team);
 assert.equal(Series.award(almost,[a,b,c,d]).won,team);
 assert.equal(Series.award(almost,[a,b,d,c]).won,null);
 const turned=Series.award(almost,[b,d]);assert.equal(turned.levels[team],12);
 assert.equal(Series.award(turned,[a,c]).won,null);
 assert.throws(()=>Series.award(s,[a,a]));
}
assert.deepEqual(Series.gifts([0,5,4,7,48],1),[4,7]);
assert.deepEqual(Series.gifts([0,5,4,7,52,53],1),[53]);
assert.deepEqual(Series.returns([0,4,5,32,35,36,52],1),[0,32,35]);
assert.deepEqual(Series.returns([4,36,37,48,53],1),[36,37]);
const power=(c,L)=>E.rank(c)===L?13:c===53?15:c===52?14:E.rank(c);
for(let i=0;i<42;i++){
 let g=Match.create({seed:21800+i,first:i%4,bank:i%2});
 let levels=[0,0],count=0;
 while(++count<=100){
  const start=g.board.h,bank=g.bank;
  assert.equal(g.L,levels[bank]);assert.deepEqual(E.sorted(start.flat()),E.sorted(E.deck));
  assert(start.every(h=>h.length===27));
  while(g.board.turn!==-1){
   if(g.log.length===4||g.log.length===0){
    const req=Match.request(g,9373);
    assert.deepEqual(req.h,[g.board.h[g.board.turn],[],[],[]]);
    assert(!('series' in req)&&!('exchange' in req));
    assert.deepEqual(Match.resume(clone(Match.snapshot(g))),g);
   }
   Match.step(g,Match.rule(g),'rule');stats.moves++;
  }
  stats.deals++;
  const data=clone(Match.snapshot(g)),out=Match.outcome(g),winner=out.order[0]%2;
  const gain=out.order.length===2?3:out.order[2]%2===winner?2:1;
  const won=bank===winner&&levels[bank]===12&&gain>1;
  if(levels[bank]===12&&!won)stats.missAce++;
  levels[winner]=Math.min(12,levels[winner]+gain);
  const state=Series.ledger(g);
  assert.equal(state.won,won?winner:null);
  assert.equal(state.steps.length,count);
  assert.deepEqual(state.levels,levels);assert.equal(state.bank,winner);
  const restored=Match.resume(data);
  assert.deepEqual(restored,g);assert.deepEqual(Series.ledger(restored),state);
  if(g.series&&count===3){
   const turns=P.timeline(data);
   assert.deepEqual(P.reveal(data,turns[0].t)[0],start[0]);
   assert.deepEqual(turns.map(x=>x.m.c),g.events.filter(e=>!e.p).map(e=>e.m.c));
   stats.restored++;
  }
  if(won){assert.throws(()=>Series.next(g,51));winners.add(winner);break}
  const stage=Series.next(g,4120073+103*i+count);
  assert.equal(stage.L,levels[winner]);assert.equal(stage.bank,winner);
  assert.deepEqual(Match.resume(clone(Match.snapshot(stage))),stage);
  assert.throws(()=>Match.request(stage,1));assert.throws(()=>Match.step(stage,[stage.first,0,0,[]]));
  assert.throws(()=>Series.confirm(stage,66));
  const x=stage.exchange,top=out.order[0],h=stage.board.h;
  const donors=gain===3?[(top+1)%4,(top+3)%4]:out.order.slice(3);
  const kings=donors.map(p=>h[p].filter(c=>c===53).length);
  assert.equal(x.anti,kings.reduce((a,b)=>a+b)===2);
  if(x.anti){stats.anti++;if(kings.every(n=>n===1))stats.splitKings++;assert.equal(x.first,top);assert(!x.pairs.length)}
  else{
   stats[x.double?'double':'single']++;
   if(x.role)stats[x.role]++;
   const expected=donors.map(from=>Math.max(...h[from].filter(c=>c!==stage.L*4+1).map(c=>power(c,stage.L))));
   assert.equal(stage.first,donors[expected.indexOf(Math.max(...expected))]);
   assert.equal(x.tie,expected.length===2&&expected[0]===expected[1]);if(x.tie)stats.tie++;
  }
  g=Series.confirm(stage,x.options.at(-1)??-1);
  assert.throws(()=>Series.confirm(g,-1));
  assert.throws(()=>Match.resume({...Match.snapshot(g),first:(g.first+1)%4}));
  assert.deepEqual(g.exchange.pairs.map(e=>e.to),x.anti?[]:out.order.slice(0,donors.length));
  for(const {give,back,from,to} of g.exchange.pairs){
   assert(donors.includes(from));assert.notEqual(give,g.L*4+1);
   const max=Math.max(...h[from].filter(c=>c!==g.L*4+1).map(c=>power(c,g.L)));
   assert.equal(power(give,g.L),max);
   const incoming=h[to].concat(give);
   assert(power(back,g.L)<=8||power(back,g.L)===Math.min(...incoming.map(c=>power(c,g.L))));
   assert.deepEqual(g.board.h[from],E.sorted(E.minus(h[from],[give]).concat(back)));
   assert.deepEqual(g.board.h[to],E.sorted(E.minus(incoming,[back])));
  }
 }
 assert(count<=100);stats.games++;
}
assert.equal(winners.size,2);
assert(Object.values(stats).every(x=>x>0));
console.log(JSON.stringify(stats));
