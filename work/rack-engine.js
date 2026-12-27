// Only the player's cards, level and current play are needed for these controls.
function rackPlans(E,cards,L){
 const hand=E.sorted(cards),wild=4*L+1;
 const order=(x,y)=>y.b-x.b||y.c.length-x.c.length||E.power(y.r,L)-E.power(x.r,L);
 function natural(left){
  const groups=[];
  if(left.filter(x=>x>=52).length===4){
   const kings=[52,52,53,53];
   groups.push(E.identify(kings,L).find(m=>m.k==='royal'));
   left=E.minus(left,kings);
  }
  for(const r of new Set(left.map(E.rank))){
   const part=left.filter(x=>E.rank(x)===r);
   groups.push(E.identify(part,L).find(m=>m.r===r));
  }
  return groups;
 }
 function chains(){
  let left=hand.slice();
  const moves=[];
  while(left.length>=5){
   const seq=E.gen(left,L).filter(m=>['flush','run','tube','plate'].includes(m.k));
   if(!seq.length)break;
   const cost=m=>{
    const rest=E.minus(left,m.c);
    const singles=new Set(rest.map(E.rank));
    return Number(m.k!=='flush')*100+singles.size*3+m.c.filter(c=>c===wild).length*2-m.c.length;
   };
   const chosen=seq.map(m=>[m,cost(m)]).sort((a,b)=>a[1]-b[1])[0][0];
   moves.push(chosen);left=E.minus(left,chosen.c);
  }
  return moves.concat(natural(left));
 }
 const short=E.arrange(hand,L,'short',6500),power=E.arrange(hand,L,'power',4500);
 const sets=natural(hand),seq=chains();
 const bombs=a=>a.filter(m=>m.b).length;
 const all=[short.moves,power.moves,seq,sets];
 const best=all.slice().sort((a,b)=>a.length-b.length||bombs(b)-bombs(a))[0];
 const strong=all.slice().sort((a,b)=>bombs(b)-bombs(a)||a.length-b.length)[0];
 const plans=[],seen=new Set();
 function offer(label,moves){
  const signature=moves.map(m=>E.group(m)+'-'+m.c.filter(c=>c===wild).length).sort().join('/');
  if(seen.has(signature))return;
  seen.add(signature);
  plans.push({label,moves:moves.slice().sort(order)});
 }
 offer('少手数',best);offer('保炸弹',strong);
 if(seq.some(m=>['run','tube','plate','flush'].includes(m.k)))offer('连牌优先',seq);
 offer('同点分组',sets);
 if(hand.includes(wild)){
  const rest=hand.filter(c=>c!==wild),keep=hand.filter(c=>c===wild);
  const own=E.arrange(rest,L,'short',2500).moves;
  offer('留逢人配',own.concat(natural(keep)));
 }
 return plans;
}

// Return one concrete example per declaration. Avoid breaking a natural bomb or
// consuming a wild card when a plain example is available. Bombs come last.
function rackReplies(E,hand,L,top){
 if(!top||!hand.length)return [];
 const wild=4*L+1,h=E.sorted(hand),count=Array(15).fill(0);
 for(const c of h)if(c!==wild)count[E.rank(c)]++;
 const seen=new Map(),seq=new Set(['run','tube','plate','flush']);
 function compare(a,b){
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];
  return 0;
 }
 for(const m of E.gen(h,L,true)){
  if(!E.beats(m,top,L))continue;
  const n=Array(15).fill(0);
  let w=0,broken=0,split=0;
  for(const c of m.c)if(c===wild)w++;else n[E.rank(c)]++;
  for(let i=0;i<15;i++)if(n[i]&&n[i]<count[i]){
   if(count[i]>=4)broken++;
   split++;
  }
  if(m.k!=='royal'&&count[13]===2&&count[14]===2&&(n[13]||n[14]))broken++;
  const r=seq.has(m.k)?m.r:E.power(m.r,L),a=m.a<0?-1:E.power(m.a,L);
  const cost=m.b?[1,m.b,r,w,broken,split]:[0,broken,w,split,r,a];
  const key=E.group(m),old=seen.get(key);
  if(!old||compare(cost,old.cost)<0)seen.set(key,{cost,m});
 }
 return [...seen.values()].sort((a,b)=>compare(a.cost,b.cost)).map(v=>v.m);
}
