// A match is one deal. Keep the deck and the observer-specific AI request separate.
const Match=(()=>{
 const ok=(v)=>{if(!v)throw Error('实战存档或出牌有误')};
 const int=(v,n)=>Number.isInteger(v)&&v>=0&&v<=n;
 function create({seed,L=0,bank=0,first=0,series=null,human}){
  ok(int(seed,4294967295)&&int(L,12)&&int(bank,1)&&int(first,3));
  if(human){
   ok(!series&&int(human.chair,3));
   const book=HumanBook.read(human.id,human.chair);
   const {h,L,bank,first}=book;
   return {seed,L,bank,first,book,split:null,series:null,exchange:null,board:{h,turn:first,owner:3,top:null,out:[]},log:[],events:[],trick:1,wind:false};
  }
  const {h}=E.deal({h:[[],[],[],[]],n:[27,27,27,27],pool:E.deck},E.random(seed));
  let exchange=null;
  if(series){
   ({series,L,bank}=Series.parse(series));
   exchange=Series.exchange(h,L,series.orders.at(-1),series.choice);
   first=exchange.first;
  }
  return {seed,L,bank,first,series,exchange,board:{h,turn:first,owner:3,top:null,out:[]},log:[],events:[],trick:1,wind:false};
 }
 function step(g,entry,source='model'){
  const b=g.board,p=b.turn;
  ok(p>=0&&g.log.length<432&&!g.exchange?.pending);
  const m=recordedMove(entry,g.L,p,b.top);
  const next=E.advance(b,m);
  if(g.book&&g.split==null){
   const original=g.book.log[g.log.length];
   if(!original||original.join()!==[p,...rankKey(m,g.L)].join()){
    ok(p===0);
    g.split=g.log.length;
   }else if(p)source='record';
  }
  const ended=next.turn<0;
  const closed=!ended&&!next.top;
  const wind=closed&&next.turn!==next.owner;
  const event={p,m,source:p?source:'me',trick:g.trick,lead:!b.top,wind:g.wind,place:b.h[p].length===m.c.length?next.out.length:0};
  g.log.push([p,...rankKey(m,g.L)]);g.events.push(event);
  g.board=next;g.trick+=Number(closed);g.wind=wind;
  return event;
 }
 function snapshot(g){
  return {v:g.book?3:g.series?2:1,...(g.book?{human:{id:g.book.id,chair:g.book.chair}}:g.series?{series:g.series}:{}),seed:g.seed,L:g.L,bank:g.bank,first:g.first,log:g.log,rule:g.events.flatMap((e,i)=>e.source==='rule'?[i]:[])};
 }
 function resume(data){
  ok((data?.v===3&&data.human&&!data.series||!data?.human&&(data?.v===1&&!data.series||data?.v===2&&data.series))&&Array.isArray(data.log)&&data.log.length<=432&&Array.isArray(data.rule)&&data.rule.length<=data.log.length);
  const g=create(data),rule=new Set(data.rule);
  ok(g.first===data.first&&g.L===data.L&&g.bank===data.bank);
  for(const [i,row] of data.log.entries()){
   ok(Array.isArray(row));step(g,row,rule.has(i)?'rule':'model');
  }
  return g;
 }
 // Only the current actor's cards and publicly observable actions cross this boundary.
 // The AI's sampling seed is independent of the actual shuffle.
 function request(g,seed){
  const b=g.board,me=b.turn;ok(!g.exchange?.pending&&me>=0&&int(seed,2147483647));
  const rel=i=>(i+4-me)%4;
  const dead=g.log.flatMap(x=>x[3]);
  return {L:g.L,bank:(g.bank+me)%2,h:[b.h[me].slice(),[],[],[]],n:[0,1,2,3].map(i=>b.h[(i+me)%4].length),
   owner:b.top?rel(b.owner):3,top:b.top?rankKey(b.top,g.L):null,out:b.out.map(rel),dead:b.top?E.minus(dead,b.top.c):dead,
   seed,replay:g.log.length?{seat:me,bank:g.bank,moves:g.log.slice()}:undefined};
 }
 function rule(g){
  ok(!g.exchange?.pending);
  const b=g.board;
  // Policy uses the actor's hand and other players' remaining counts only.
  const h=b.h.map((cs,p)=>p===b.turn?cs:Array(cs.length).fill(-1));
  const m=E.policy({...b,h},g.L,new Map(),E.random(2779+g.log.length));
  return [b.turn,...rankKey(m,g.L)];
 }
 function outcome(g){
  const b=g.board;if(b.turn!==-1)return null;
  const score=E.score(b.out);ok(score!==0);
  const order=b.out.slice(),rest=[0,1,2,3].filter(i=>!order.includes(i));
  // Once a team has the top two places the other two seats are not ranked.
  if(rest.length===1)order.push(rest[0]);
  return {score,order,unranked:rest.length===2?rest:[]};
 }
 function scripted(g){return g.book&&g.split==null?g.book.log[g.log.length]:null}
 return {create,step,snapshot,resume,request,rule,outcome,scripted,reference:g=>HumanBook.reference(g)};
})();
