/* Guanyan engine. Cards 0..51 are rank*4+suit, 52/53 small/big jokers.
   Seats 0..3 follow the order of play. A state always points at a live seat. */
function makeEngine(){
'use strict';
const ranks='23456789TJQKA', suits='SHCD', pass={k:'pass',r:-1,c:[],b:0,a:-1};
const rank=x=>x<52?x>>2:x-39, face=r=>r===13?'小王':r===14?'大王':r===8?'10':ranks[r],
str=c=>c>51?face(rank(c)):'♠♥♣♦'[c%4]+face(rank(c)),
deck=Array.from({length:108},(_,i)=>i%54);
const code=s=>s.trim()?s.trim().split(/\s+/).map(x=>x==='X'?52:x==='Y'?53:ranks.indexOf(x[0])*4+suits.indexOf(x[1])):[];
const cmp=(a,b)=>a-b, sorted=cs=>cs.slice().sort(cmp);
function minus(h,c){
 const o=h.slice();
 for(const x of c){const i=o.indexOf(x); if(i<0) throw Error('所选牌超过两副牌的数量'); o.splice(i,1)}
 return o;
}
function power(r,L){return r===L?13:r>=13?r+1:r}
function order(h,L){return h.slice().sort((x,y)=>power(rank(y),L)-power(rank(x),L)||+(y===L*4+1)-+(x===L*4+1)||x-y)}
const key=m=>m.k+'-'+m.r+'-'+m.a+'-'+sorted(m.c).join('.'), group=m=>m.k+'-'+m.r+'-'+m.a+'-'+m.c.length;
const same=(m,t)=>m.k===t.k&&m.r===t.r&&m.b===t.b;
function beats(m,t,L){
 if(!t)return m.k!=='pass';
 if(m.k==='pass')return true;
 if(m.b!==t.b)return m.b>t.b;
 if(m.k!==t.k)return false;
 return ['run','flush','tube','plate'].includes(m.k)?m.r>t.r:power(m.r,L)>power(t.r,L);
}
const kind={s:'单张',p:'对子',t:'三张',house:'三带对',tube:'三连对',plate:'钢板',run:'顺子',boom:'炸弹',flush:'同花顺',royal:'四王炸',pass:'过牌'};
function name(m){
 let h=face(m.r),lo=n=>face((m.r+14-n)%13);
 switch(m.k){
 case 's':return h.length>1&&m.r>12?h:'单 '+h;
 case 'p':return '对 '+h;
 case 't':return '三张 '+h;
 case 'house':return '三 '+h+' 带对 '+face(m.a);
 case 'tube':return lo(3)+'–'+h+' 连对';
 case 'plate':return lo(2)+'–'+h+' 钢板';
 case 'run':case 'flush':return lo(5)+'–'+h+' '+kind[m.k];
 case 'boom':return m.c.length+' 张 '+h+' 炸';
 default:return kind[m.k];
 }
}
function choices(a,n){
 if(n>a.length)return [];
 if(n===0)return [[]];
 if(a.length===n)return [a.slice()];
 const out=[],t=[];
 function rec(i){
  if(t.length===n){out.push(t.slice());return}
  for(let j=i;j<=a.length-n+t.length;j++)if(j===i||a[j]!==a[j-1]){t.push(a[j]);rec(j+1);t.pop()}
 }
 rec(0);return out;
}
const seq=(r,n)=>Array.from({length:n},(_,i)=>(r+i+14-n)%13);
const sequences=[['run',5,1],['tube',3,2],['plate',2,3]].flatMap(([k,n,size])=>
 Array.from({length:15-n},(_,i)=>({k,size,r:i+n-2,rs:seq(i+n-2,n)})));
// all=true enumerates distinct physical sets, including optional wildcard substitutions.
// In rollouts take one representative per rank pattern plus every available straight flush.
function gen(h,L,all=false,only=false){
 const wild=4*L+1,B=Array.from({length:15},()=>[]),M=[];
 let W=0;
 for(let x of h)if(x===wild)W++;else B[rank(x)].push(x);
 const n=h.length;
 function add(k,r,c,b=0,a=-1){if(!only||c.length===n)M.push({k,r,c,b,a})}
 if(n===0)return M;
 if(n===1)return [{k:'s',r:rank(h[0]),c:h.slice(),b:0,a:-1}];
 if(B[13].length===2&&B[14].length===2)add('royal',14,[52,52,53,53],11);
 if(!only){
  for(let i=0;i<15;i++)for(let x of (all?new Set(B[i]):B[i].slice(0,1)))add('s',i,[x]);
  if(W)add('s',L,[wild]);
 }
 let pairs=[],triples=[];
 for(let i=0;i<15;i++){
  const z=B[i],w=i<13?W:0;
  if(!z.length&&!(i===L&&w===2)&&!(n>=5&&w===2&&i<13))continue;
  for(let a=2;a<=z.length+w;a++){
   if(only&&a!==n&&!(n===5&&a<=3))continue;
   const low=Math.max(0,a-z.length),hi=all?Math.min(a,w):low;
   for(let j=low;j<=hi;j++){
    if(a===j&&i!==L&&n<5)continue;
    const sets=all?choices(z,a-j):[z.slice(0,a-j)];
    for(const v of sets){
     const c=j?v.concat(Array(j).fill(wild)):v;
     if(a===2){if(j<2||i===L)add('p',i,c);if(n>=5)pairs.push({i,c,j})}
     else if(a===3){add('t',i,c);if(n>=5)triples.push({i,c,j})}
     else add('boom',i,c,a);
    }
   }
  }
 }
 if(n>=5&&(!only||n===5))for(const t of triples)for(const p of pairs)
  if(p.i!==t.i&&p.j+t.j<=W&&(p.j!==2||p.i===(t.i===L?(L+1)%13:L)))add('house',t.i,t.c.concat(p.c),0,p.i);
 if(n<5)return M;
 for(const {k,r,size,rs} of sequences){
  const len=rs.length*size;
  if(n<len||only&&n!==len)continue;
  let need=0;
  for(const i of rs){need+=Math.max(0,size-B[i].length);if(need>W)break}
  if(need>W)continue;
  if(!all){
   const c=[];
   for(const i of rs)for(let a=0;a<size;a++)c.push(B[i][a]??wild);
   if(k!=='run'){add(k,r,c);continue}
   let suit=-1,mixed=false;
   for(const x of c)if(x!==wild){if(suit===-1)suit=x%4;else if(suit!==x%4)mixed=true}
   if(mixed||need)add('run',r,c);
   else {
    let v=rs.findIndex(i=>B[i].some(x=>x%4!==suit));
    if(v>=0){const u=c.slice();u[v]=B[rs[v]].find(x=>x%4!==suit);add('run',r,u)}
   }
   for(let s=0;s<4;s++){
    let left=W,v=[];
    for(const i of rs){let x=i*4+s;if(B[i].includes(x))v.push(x);else if(--left>=0)v.push(wild);else break}
    if(v.length===5)add('flush',r,v,5.5);
   }
   continue
  }
  function rec(d,w,c){
   if(d===rs.length){
    if(k==='run'){
     const x=c.find(x=>x!==wild);
     if(c.every(a=>a===wild||a%4===x%4)){
      add('flush',r,c,5.5);
      if(!c.includes(wild))return;
     }
    }
    add(k,r,c);return
   }
   let bucket=B[rs[d]];
   for(let a=Math.max(0,size-bucket.length);a<=Math.min(w,size);a++)
    for(const v of choices(bucket,size-a))rec(d+1,w-a,c.concat(v,Array(a).fill(wild)));
  }
  rec(0,W,[]);
 }
 return M;
}
function identify(cards,L,top=null){
 const seen=new Set(),out=[];
 for(const m of gen(sorted(cards),L,true,true)){
  const id=key(m);
  if(!seen.has(id)&&beats(m,top,L)){out.push(m);seen.add(id)}
 }
 return out.sort((a,b)=>b.b-a.b||power(b.r,L)-power(a.r,L));
}
const mates=(x,y)=>(x%2)===(y%2);
function normalize(p){
 if(!p||!Number.isInteger(p.L)||p.L<0||p.L>12)throw Error('请选择本局级牌');
 if(![p.h,p.n].every(a=>Array.isArray(a)&&a.length===4)||!p.h.every(Array.isArray)||![p.dead,p.table].every(Array.isArray))throw Error('牌局格式不正确');
 if(!p.h[0].length)throw Error('请先添加我的手牌');
 if(![1,2,3].includes(p.owner))throw Error('请指定最后出牌的人');
 if(!Array.isArray(p.out)||new Set(p.out).size!==p.out.length||p.out.some(x=>![1,2,3].includes(x)||p.n[x]!==0))throw Error('请检查出完顺序');
 const n=p.n.slice();n[0]=p.h[0].length;
 for(let i=0;i<4;i++){
  if(!Number.isInteger(n[i])||n[i]<0||n[i]+(i===p.owner?p.table.length:0)>27)throw Error(['我','下家','对家','上家'][i]+'的余牌与本轮出牌合计不能超过 27 张');
  if(n[i]<p.h[i].length)throw Error('已知手牌多于该家余牌数');
  if(!n[i]&&!p.out.includes(i))throw Error('请检查出完顺序');
 }
 if(p.out.length>2||p.out.length===2&&mates(...p.out))throw Error('这副牌已经结束');
 if(p.table.length&&!n[p.owner]&&p.out.at(-1)!==p.owner)throw Error('本轮最后出牌者应为最近出完的人');
 const pool=minus(deck,p.h.flat().concat(p.dead,p.table));
 if(pool.length<n.reduce((a,x,i)=>a+x-p.h[i].length,0))throw Error('余牌和已出牌超过 108 张');
 const options=identify(p.table,p.L);
 const top=options.find(m=>key(m)===p.decl)||options[0]||null;
 if(!top&&p.table.length)throw Error('桌面牌型不成立，请修改桌面牌');
 return {h:p.h.map(sorted),n,L:p.L,pool,top,owner:top?p.owner:0,out:p.out.slice(),turn:0,known:n.every((x,i)=>x===p.h[i].length),total:n.reduce((a,b)=>a+b,0)};
}
function score(out){
 if(out.length<2)return 0;
 const sign=out[0]%2?-1:1;
 if(mates(out[0],out[1]))return sign*3;
 if(out.length===2)return 0;
 return sign*(mates(out[0],out[2])?2:1);
}
function advance(s,m){
 const who=s.turn,playing=m.k!=='pass';
 let h=s.h,out=s.out,owner=playing?who:s.owner,top=playing?m:s.top;
 if(playing){
  h=h.slice();h[who]=minus(h[who],m.c);
  if(!h[who].length){out=out.concat(who);if(score(out))return {h,out,turn:-1,top:null,owner}}
 }
 let turn=who;
 for(let k=0;k<4;k++){
  turn=(turn+1)%4;
  if(turn===owner){
   if(!h[turn].length)turn=(turn+2)%4;
   top=null;break;
  }
  if(h[turn].length)break;
 }
 return {h,out,turn,top,owner};
}
function random(seed){
 return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);
  t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
}
function deal(s,rng){
 const a=s.pool.slice();let i=a.length;
 const h=s.h.map((cs,p)=>{
  const v=cs.slice();
  while(v.length<s.n[p]){const k=Math.floor(rng()*i--);v.push(a[k]);a[k]=a[i]}
  return v.sort(cmp);
 });
 return {h,turn:0,top:s.top,owner:s.owner,out:s.out};
}
function context(h,L){
 const count=new Uint8Array(15),lock=new Set();
 for(const x of h)count[rank(x)]++;
 if(h.length>=5){
  const u=new Set(h);
  for(let s=0;s<4;s++){
   let chain=0;
   for(let j=-1;j<13;j++){
    if(u.has(((j+13)%13)*4+s)){if(++chain>=5)for(let k=j-4;k<=j;k++)lock.add(((k+13)%13)*4+s)}
    else chain=0;
   }
  }
 }
 return {count,lock,n:h.length,w:L*4+1};
}
function quality(m,C,L){
 let split=0,broken=0,bonus=0,usedWild=0,heavy=0;
 const use={};
 for(const c of m.c){
  if(c===C.w)usedWild++;
  else{
   const i=rank(c);use[i]=(use[i]||0)+1;
   if(c>51||i===L)heavy++;
   if(C.lock.has(c)&&m.k!=='flush')broken=1;
  }
 }
 for(const i in use){
  const left=C.count[i]-use[i];
  if(left>0)split+=C.count[i]>=4?16:left===1?3:1.6;
  if(C.count[i]>=4&&!m.b)split+=4;
 }
 if(m.k==='house')bonus+=1;
 const cost=split+broken*11+heavy*1.1+usedWild*4.5;
 const pow=['run','tube','plate','flush'].includes(m.k)?m.r:power(m.r,L);
 const end=m.c.length===C.n;
 const q=m.c.length*2.35-cost+bonus-pow*.55-(m.b?13+m.b:0)+(end?200:0);
 return {m,q,cost,pow,end};
}
function rolloutMoves(h,L){
 const C=context(h,L);
 const all=gen(h,L).map(m=>quality(m,C,L));
 const by={};
 for(const a of all)(by[a.m.b?'bomb':a.m.k]??=[]).push(a);
 return {all,by};
}
function policy(s,L,cache,rng){
 const t=s.turn,h=s.h[t],top=s.top,friendly=top&&mates(s.owner,t);
 const id=String.fromCharCode(...h);
 let data=cache.get(id);
 if(!data){data=rolloutMoves(h,L);if(cache.size>2400)cache.clear();cache.set(id,data)}
 const danger=Math.min(s.h[(t+1)%4].length||99,s.h[(t+3)%4].length||99);
 const partner=s.h[(t+2)%4].length;
 const near=danger<=2, protect=near&&top&&!friendly;
 let value=top?(friendly?13:protect?-18:-3.8):-Infinity,choice=pass;
 const scan=list=>{
  if(!list)return;
  for(const a of list){
   const m=a.m;
   if(top&&!beats(m,top,L))continue;
   if(a.end)return m;
   if(friendly&&(partner<=2||!near||m.b))continue;
   const rest=h.length-m.c.length;
   let v=a.q;
   if(top){
    v-=m.c.length*1.6;
    if(protect)v+=a.pow*.85+3;
    if(m.b)v+=protect?13:rest<=2?17:0;
    if(friendly)v+=6;
   } else{
    if(near&&m.c.length===danger)v-=6;
    if(near&&partner>0&&partner<=2&&m.c.length===partner)v+=3;
    if(m.b&&rest<=2)v+=15;
   }
   if(rest<=2)v+=3;
   v+=rng()*2.6;
   if(v>value){value=v;choice=m}
  }
 };
 if(!top)return scan(data.all)||choice;
 const normal=!top.b&&scan(data.by[top.k]);
 return normal||scan(data.by.bomb)||choice;
}
function shortlist(s,pins=[],limit=12){
 const C=context(s.h[0],s.L),map=new Map();
 for(const m of gen(s.h[0],s.L)){
  if(!beats(m,s.top,s.L))continue;
  const a=quality(m,C,s.L),k=group(m);
  if(!map.has(k)||a.q>map.get(k).q)map.set(k,a)
 }
 const arr=[...map.values()].sort((a,b)=>b.q-a.q);
 let selected=[],seen=new Set();
 const put=m=>{if(!seen.has(key(m))){seen.add(key(m));selected.push(m)}};
 if(s.top)put(pass);
 for(const m of pins)put(m);
 if(arr.length+selected.length>limit){
  const types=new Set();
  for(const a of arr)if(!types.has(a.m.k)&&selected.length<limit){put(a.m);types.add(a.m.k)}
 }
 for(const a of arr)if(selected.length<limit)put(a.m);
 return {moves:selected,groups:arr.length+(s.top?1:0),truncated:arr.some(a=>!seen.has(key(a.m)))};
}
function root(s){
 const seen=new Set(),moves=[];
 if(s.top)moves.push(pass);
 for(const m of gen(s.h[0],s.L,true)){
  const k=key(m);
  if(!seen.has(k)&&beats(m,s.top,s.L)){moves.push(m);seen.add(k)}
 }
 return moves;
}
