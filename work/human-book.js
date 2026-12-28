// Static, non-commercial KSCB subset. The catalogue stays outside the model and review worker.
const HumanBook=(()=>{
 const pack=/*HUMAN*/{};
 const ids=Object.keys(pack).map(Number);
 function read(id,chair){
  if(!Number.isInteger(id)||!Object.hasOwn(pack,id)||!Number.isInteger(chair)||chair<0||chair>4)throw Error('真人牌谱编号或座位无效');
  const bytes=Uint8Array.from(atob(pack[id]),c=>c.charCodeAt(0));
  const [L,bank,lead,hi,lo,round]=bytes;
  const me=chair===4?lead:chair,rel=p=>(p+4-me)%4;
  const h=[0,1,2,3].map(p=>{
   const from=6+27*((p+me)%4);
   return Array.from(bytes.subarray(from,from+27));
  });
  const log=[];
  for(let i=114;i<bytes.length;){
   const code=bytes[i++],p=rel(code>>4),k=code&15,v=k?bytes[i++]:0,n=v&15;
   log.push([p,k,v>>4,Array.from(bytes.subarray(i,i+n))]);i+=n;
  }
  return {id,chair:me,match:hi*256+lo+1,round:round+1,L,first:rel(lead),bank:rel(bank)%2,h,log};
 }
 function reference(g){
  const q=g.book,refs=[],played=[];
  let b={h:q.h,owner:3,turn:q.first,out:[],top:null};
  for(const [t,row] of q.log.entries()){
   const m=recordedMove(row,q.L,b.turn,b.top);
   if(!b.turn){
    const table=b.top?.c||[];
    refs.push({t,m,aligned:g.split==null||t<=g.split,top:b.top,p:{h:[b.h[0],[],[],[]],n:b.h.map(a=>a.length),L:q.L,bank:q.bank,
     owner:b.top?b.owner:3,decl:b.top?E.key(b.top):'',table,dead:E.minus(played,table),out:b.out}});
   }
   played.push(...m.c);b=E.advance(b,m);
  }
  return refs;
 }
 return {ids,read,reference,has:id=>Number.isInteger(id)&&Object.hasOwn(pack,id)};
})();
