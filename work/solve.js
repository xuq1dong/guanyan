// Search from the perspective of seats 0 and 2. Store only proven exact entries
// or safe bounds, and reopen a full window for each candidate at the root.
function exact(s,report=()=>{},budget=380000){
 if(!s.known)throw Error('精算需要补齐所有人的手牌');
 const table=new Map(), hc=new Map();
 let nodes=0;
 function actions(h){
  const k=String.fromCharCode(...h);
  if(!hc.has(k)){
   const a=gen(h,s.L,true).sort((a,b)=>b.c.length-a.c.length||a.b-b.b);
   const seen=new Set();
   hc.set(k,a.filter(m=>{
    const f=key(m);
    if(seen.has(f))return false;
    seen.add(f);return true;
   }));
  }
  return hc.get(k);
 }
 function id(v){
  const m=v.top;
  return v.h.map(x=>String.fromCharCode(...x)).join('|')+':'+v.turn+':'+v.out.join('')+':'+(m?v.owner+m.k+m.b+'-'+m.r:'');
 }
 function walk(v,lo,hi){
  if(v.turn===-1)return score(v.out);
  if(++nodes>budget)throw Error('SEARCH_LIMIT');
  const hash=id(v),hit=table.get(hash);
  if(hit){
   if(hit.type===0)return hit.val;
   if(hit.type===1&&hit.val>=hi||hit.type===-1&&hit.val<=lo)return hit.val;
  }
  const up=v.turn%2===0;
  let val=up?-4:4,best=null,alpha=lo,beta=hi;
  const opts=actions(v.h[v.turn]).filter(m=>beats(m,v.top,s.L));
  if(v.top)opts[mates(v.turn,v.owner)?'unshift':'push'](pass);
  for(const m of opts){
   const x=walk(advance(v,m),alpha,beta);
   if(up?x>val:x<val){val=x;best=m}
   if(up)alpha=Math.max(alpha,x);else beta=Math.min(beta,x);
   if(beta<=alpha||val===(up?3:-3))break;
  }
  table.set(hash,{val,best,type:val<=lo?-1:val>=hi?1:0});
  return val;
 }
 const moves=root(s),rows=[];
 for(const m of moves){
  let v=advance(s,m);
  const x=walk(v,-4,4),trace=[{p:0,m,fresh:!s.top}];
  while(v.turn!==-1){
   walk(v,-4,4);
   const b=table.get(id(v)).best;
   trace.push({p:v.turn,m:b,fresh:!v.top});v=advance(v,b);
  }
  rows.push({m,ys:[x],trace,out:v.out});
  report(rows.length,moves.length);
 }
 return {method:'exact',nodes,hands:s.h,rows,amount:1,groups:moves.length};
}
function simulation(s,pins,N,seed=1928,report=()=>{},fallback=false,wide=false){
 const expanded=!!wide&&s.total===108&&!s.top&&!s.known;
 let regular=0;
 if(expanded){
  const first=shortlist(s,pins).moves;
  regular=first.length;
  // Keep the entire default list (including manual selections) as a prefix.
  pins=first.concat(shortlist(s,[],Infinity).moves);
 }
 const {moves,groups,truncated}=shortlist(s,pins);
 return {method:'sim',...playSamples(s,moves,N,seed,report),amount:N,seed,groups,truncated,fallback,expanded,regular};
}
function playSamples(s,moves,N,seed,report=()=>{},trackTrick=false){
 const rng=random(seed),rows=moves.map(m=>({m,ys:[],trace:[]}));
 if(trackTrick)for(const row of rows)row.control={us:0,partner:0,them:0,finish:0};
 let hands;
 const cache=new Map();
 for(let i=0;i<N;i++){
  const start=deal(s,rng);
  if(!i)hands=start.h;
  const z=Math.floor(rng()*0x100000000);
  for(const row of rows){
   const jitter=random(z);
   let v=start,m=row.m,watch=trackTrick,enemyOut=false;
   for(let d=0;d<450;d++){
    if(i===0)row.trace.push({p:v.turn,m,fresh:!v.top});
    if(watch&&v.turn%2===1&&m.c.length===v.h[v.turn].length)enemyOut=true;
    v=advance(v,m);
    if(watch&&(!v.top||v.turn<0)){
     watch=false;
     if(v.turn>=0)row.control[v.turn%2?'them':'us']++;
     if(v.turn===2)row.control.partner++;
     if(enemyOut)row.control.finish++;
    }
    if(v.turn===-1)break;
    m=policy(v,s.L,cache,jitter);
   }
   if(v.turn!==-1)throw Error('本次模拟未正常结束');
   if(i===0)row.out=v.out;
   row.ys.push(score(v.out));
  }
  if(i===0||(i+1)%Math.max(1,Math.floor(N/40))===0)report(i+1,N);
 }
 return {rows,hands};
}
function run({p,pins=[],amount=300,seed,method='auto',wide=false,recheck=false},report=()=>{}){
 const s=normalize(p);
 if(recheck){
  if(s.total!==108||s.known||pins.length!==2||key(pins[0])===key(pins[1]))throw Error('复核需要两个不同的起手方案');
  for(const m of pins){
   minus(s.h[0],m.c);
   if(!identify(m.c,s.L).some(x=>key(x)===key(m)))throw Error('复核出法无效');
  }
  return playSamples(s,pins,1000,seed,(a,b)=>report(a,b,'sim'));
 }
 let fallback=false;
 if(s.known&&s.total<=18&&method!=='sim'){
  try{return exact(s,(a,b)=>report(a,b,'exact'))}catch(err){if(err.message!=='SEARCH_LIMIT')throw err;fallback=true}
 }
 return simulation(s,pins,amount,seed,(a,b)=>report(a,b,'sim'),fallback,wide);
}
// Partition a hand with a bounded memoized search over feasible disjoint melds.
function arrange(cards,L,style='short',budget=70000){
 const h=sorted(cards),ms=gen(h,L,true),n=h.length;
 const index=Array.from({length:54},()=>[]),freq=new Uint8Array(54);
 for(const x of h)freq[x]++;
 const registered=new Set(),memo=new Map();
 for(const m of ms){
  const f=sorted(m.c).join('.')+(m.b?'b':'');
  if(registered.has(f))continue;
  registered.add(f);
  for(const x of new Set(m.c))index[x].push(m);
 }
 const priority=m=>m.c.length+(m.b?style==='power'?12:1:0);
 for(const a of index)a.sort((x,y)=>priority(y)-priority(x));
 const cost=m=>100-(m.b?style==='power'?130:2:0)-(m.k==='flush'?0.1:0);
 let nodes=0,limited=false;
 function split(left){
  if(!left.length)return {v:0,moves:[]};
  const id=String.fromCharCode(...left);
  if(memo.has(id))return memo.get(id);
  nodes++;
  let first=left[0];
  for(let x of left)if(index[x].length<index[first].length)first=x;
  let best=null;
  outer:for(const m of index[first]){
   if(best&&nodes>budget){limited=true;break}
   const r=left.slice();
   for(const c of m.c){const i=r.indexOf(c);if(i<0)continue outer;r.splice(i,1)}
   const a=split(r),v=cost(m)+a.v;
   if(!best||v<best.v)best={v,moves:[m,...a.moves]};
  }
  memo.set(id,best);return best;
 }
 let result=split(h);
 result.moves.sort((x,y)=>Number(!!y.b)-Number(!!x.b)||y.c.length-x.c.length||power(x.r,L)-power(y.r,L));
 return {moves:result.moves,limited,nodes};
}
return {code,face,rank,name,kind,str,pass,power,beats,key,group,gen,identify,normalize,shortlist,root,order,random,deal,advance,score,policy,playSamples,simulation,exact,run,deck,minus,arrange,sorted};
}
if(typeof module!=='undefined')module.exports=makeEngine();
