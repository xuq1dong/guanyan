// No original deck, recorded move or future play enters screening or rollouts.
// Pair with the simulation leader on a separate, reproducible set of deals.
function phaseEvaluate(E,p,seed,choices,sim){
 const rows=E.playSamples(E.normalize(p),choices.map(row=>row[1]),512,seed+312379,()=>{},true).rows;
 const ref=rows[choices.findIndex(([id])=>id===sim)].ys;
 return rows.map(({ys,control:c},i)=>{
  const delta=ys.map((v,j)=>ref[j]-v),avg=delta.reduce((a,b)=>a+b,0)/512;
  const half=1.96*Math.sqrt(delta.reduce((s,d)=>s+(d-avg)**2,0)/512/511);
  return [choices[i][0],ys.reduce((a,b)=>a+b,0),ys.filter(v=>v>0).length,c.us,c.partner,c.finish,Math.ceil(half*1000)];
 });
}
function phaseBreaks(E,h,m){
 const ranks=h.map(E.rank),rest=E.minus(h,m.c).map(E.rank);
 return [...new Set(ranks)].filter(r=>r<13&&ranks.filter(v=>v===r).length>=4&&rest.includes(r)&&rest.filter(v=>v===r).length<4);
}
function phaseCandidates(E,{p,moves,top},kind){
 const s=E.normalize(p),index=new Map(moves.map((m,i)=>[E.key(m),i]));
 const list=E.shortlist(s).moves.map(m=>index.get(E.key(m)));
 if(kind==='reserve'){
  const split=moves.findIndex(m=>!m.b&&m.c.length>=5&&phaseBreaks(E,p.h[0],m).length);
  if(split>=0&&!list.includes(split))list.push(split);
 }
 if(kind==='tempo'&&top){
  const ordinary=moves.findIndex(m=>!m.b&&m.c.length);
  if(ordinary>=0&&!list.includes(ordinary))list.push(ordinary);
 }
 return list;
}
if(typeof module!=='undefined')module.exports={phaseEvaluate,phaseBreaks,phaseCandidates};
