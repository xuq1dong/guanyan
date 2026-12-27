// The active deal stores prior finishes, not a mutable "points awarded" flag.
// Replaying the same settlement always yields the same two independent levels.
const Series=(()=>{
 function check(test){if(!test)throw Error('整场进度或贡牌记录有误')}
 const within=(v,n)=>Number.isInteger(v)&&v>=0&&v<=n;
 function begin(bank,L){
  check(within(bank,1)&&within(L,12));
  const levels=[0,0];levels[bank]=L;
  return {levels,bank,won:null};
 }
 function award(state,order){
  check(state.won===null&&Array.isArray(order)&&[2,4].includes(order.length)&&order.every(p=>within(p,3))&&new Set(order).size===order.length);
  const score=E.score(order),gain=Math.abs(score),team=order[0]%2;
  check(gain>0&&(order.length===2)===(gain===3));
  const levels=state.levels.slice(),atAce=state.bank===team&&levels[team]===12;
  const won=atAce&&gain>=2?team:null;
  levels[team]=Math.min(12,levels[team]+gain);
  return {levels,bank:team,won};
 }
 function initial(g){return g.series||{opening:g.bank,start:g.L,orders:[],choice:null}}
 function ledger(g,include=true){
  const s=initial(g),steps=[];
  let state=begin(s.opening,s.start);
  const orders=s.orders.slice();
  if(include&&g.board.turn===-1)orders.push(Match.outcome(g).order);
  for(const order of orders){
   const before=state;state=award(before,order);
   steps.push({before,order,after:state});
  }
  return {...state,steps};
 }
 function parse(raw){
  check(raw&&Array.isArray(raw.orders)&&raw.orders.length&&raw.orders.length<=4096);
  const {opening,start,choice}=raw;
  const orders=raw.orders.map(a=>{check(Array.isArray(a));return a.slice()});
  let state=begin(opening,start);
  for(const order of orders)state=award(state,order);
  check(state.won===null&&(choice===null||choice===-1||within(choice,53)));
  return {series:{opening,start,orders,choice},bank:state.bank,L:state.levels[state.bank]};
 }
 const power=(c,L)=>E.power(E.rank(c),L);
 function gifts(h,L){
  const legal=h.filter(c=>c!==4*L+1),n=Math.max(...legal.map(c=>power(c,L)));
  return [...new Set(legal.filter(c=>power(c,L)===n))];
 }
 function returns(h,L){
  const low=h.filter(c=>power(c,L)<=8);
  const n=Math.min(...h.map(c=>power(c,L)));
  return [...new Set(low.length?low:h.filter(c=>power(c,L)===n))];
 }
 // Computer choices depend only on the giver's own hand and received card.
 function pick(h,options,L){
  const cost=c=>h.filter(x=>E.rank(x)===E.rank(c)).length*20+power(c,L);
  return options.slice().sort((a,b)=>cost(a)-cost(b)||a-b)[0];
 }
 function exchange(h,L,order,choice){
  const head=order[0],double=order.length===2;
  const donors=double?[(head+1)%4,(head+3)%4]:[order[3]];
  const anti=donors.flatMap(p=>h[p]).filter(c=>c===53).length===2;
  let first=head,options=[],role='',tie=false;
  const pairs=[];
  if(!anti){
   const giftsBySeat=donors.map(from=>{
    const candidates=gifts(h[from],L);
    if(from===0){role='give';options=candidates}
    const give=from===0&&choice!==null?choice:pick(h[from],candidates,L);
    check(candidates.includes(give));
    return {from,give};
   });
   // With equal gifts, the player to the head's right gives to the head.
   giftsBySeat.sort((a,b)=>power(b.give,L)-power(a.give,L));
   first=giftsBySeat[0].from;
   tie=double&&power(giftsBySeat[0].give,L)===power(giftsBySeat[1].give,L);
   for(const [i,{from,give}] of giftsBySeat.entries()){
    const to=order[i],hand=h[to].concat(give),candidates=returns(hand,L);
    if(to===0){role='back';options=candidates}
    const back=to===0&&choice!==null?choice:pick(hand,candidates,L);
    check(candidates.includes(back));
    pairs.push({from,to,give,back});
   }
  }
  const pending=choice===null;
  check(pending||(role?options.includes(choice):choice===-1));
  if(!pending)for(const {from,to,give,back} of pairs){
   h[from]=E.sorted(E.minus(h[from],[give]).concat(back));
   h[to]=E.sorted(E.minus(h[to].concat(give),[back]));
  }
  return {pending,first,head,donors,double,anti,tie,role,options,pairs};
 }
 function next(g,seed){
  check(g.board.turn===-1);
  const state=ledger(g);
  check(state.won===null);
  const {opening,start,orders}=initial(g);
  return Match.create({seed,series:{opening,start,orders:orders.concat([Match.outcome(g).order]),choice:null}});
 }
 function confirm(g,choice){
  check(g.exchange?.pending&&choice!==null&&g.log.length===0);
  return Match.create({seed:g.seed,series:{...g.series,choice}});
 }
 return {parse,ledger,award,begin,exchange,gifts,returns,next,confirm};
})();
