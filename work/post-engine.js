// Public decision reconstruction. Hidden hands are only available through the
// separate opt-in reveal, never to the scorer or its sampling seed.
const PostEngine=(()=>{
 const labels={forced:'唯一选择',good:'打得好',close:'差距很小',unclear:'难分高低',review:'可以改进',major:'重点改进',split:'意见不一',error:'未能评估'};
 const same=(a,b)=>E.key(a)===E.key(b);
 function timeline(data){
  const g=Match.resume(data);
  if(!Match.outcome(g))throw Error('本副尚未结束');
  const start=Match.create(data),list=[],refs=g.book?Match.reference(g):null;
  for(let t=0;t<g.log.length;t++){
   const row=g.log[t],b=start.board;
   if(!row[0]){
    const req=Match.request(start,(513607+7919*t+101*g.L)%2147483647);
    const p={title:'整局实战 · 我的第 '+(list.length+1)+' 手',bank:req.bank,L:req.L,h:req.h,n:req.n,
     owner:req.owner,out:req.out,dead:req.dead,table:b.top?.c.slice()||[],decl:b.top?E.key(b.top):'',publicLog:req.replay?.moves};
    const m=recordedMove(row,g.L,0,b.top);
    const legal=E.root(E.normalize(p));
    if(!legal.some(x=>same(x,m)))throw Error('原出法无法还原');
    list.push({i:list.length,t,p,m,top:b.top,trick:start.trick,wind:start.wind,req,legal:legal.length,
     ...(refs?{original:refs[list.length]||null}:{}),
     answer:legal.length===1?{kind:'forced'}:null});
   }
   Match.step(start,row);
  }
  return list;
 }
 function reveal(data,t){
  const g=Match.create(data);
  for(const entry of data.log.slice(0,t))Match.step(g,entry);
  if(g.board.turn!==0)throw Error('这一步未轮到我');
  return g.board.h;
 }
 function grade(r){
  const {diff:d,half:h}=r;
  if(!Number.isFinite(d)||!Number.isFinite(h))throw Error('收益无效');
  if(Math.abs(d)<=.1)return 'close';
  if(Math.abs(d)<=h)return 'unclear';
  if(r.method==='ai'&&(r.agree?d>0:d<0))return 'split';
  if(r.method==='study'&&r.uniform.diff*d<0&&Math.abs(r.uniform.diff)>r.uniform.half)return 'split';
  return d<0?'good':d>=.5?'major':'review';
 }
 function checkMove(raw,spot){
  if(!raw||!Array.isArray(raw[2]))return null;
  try{
   const m=recordedMove([0,...raw],spot.p.L,0,spot.top);
   E.minus(spot.p.h[0],m.c);return m;
  }catch{return null}
 }
 function chooseAI(spot,data){
  const best=checkMove(data.top,spot);
  if(!best)return null;
  const agree=same(spot.m,best);
  if(!agree)return {alt:best,agree};
  // Prefer a different play over a mere change of suits.
  let other;
  for(const row of data.rows){
   const alt=checkMove(row.m,spot);
   if(!alt||same(alt,best))continue;
   if(E.group(alt)!==E.group(best))return {alt,agree};
   other??=alt;
  }
  return other?{alt:other,agree}:null;
 }
 function fromStudy(spot,s){
  const options=s.options.map(x=>checkMove(x,spot));
  if(options.some(m=>!m))return null;
  const a=options.findIndex(m=>same(m,spot.m));if(a<0)return null;
  const ev=s.hist[1].map(gradeEV);
  const rest=options.map((m,i)=>i).filter(i=>i!==a).sort((i,j)=>ev[j]-ev[i]);
  if(!rest.length)return null;
  const b=rest[0];
  const dist=i=>{
   const h=s.hist[1][i],n=s.totals[1];
   return {ev:ev[i],win:(h[3]+h[4]+h[5])/n,double:h[5]/n,lose:h[0]/n,earn2:(h[4]+h[5])/n,fall2:(h[0]+h[1])/n};
  };
  const pair=pairMetrics(s,b,a,1),uniform=pairMetrics(s,b,a,0);
  const r={method:'study',n:s.totals[1],sampled:s.sampled,count:s.totals[0],candidates:options.length,uniform,alt:options[b],mine:dist(a),other:dist(b),...pair};
  r.kind=grade(r);return r;
 }
 return {labels,same,timeline,reveal,grade,checkMove,chooseAI,fromStudy};
})();

// Executed identically in a browser worker and in the offline test suite.
function postSamples(E,{p,m,seed,choice,n=512,dual=false,rl=null,amount=500}){
 const s=E.normalize(p);
 let alt=choice?.alt;
 let guide=null;
 if(dual){
  // Neither original actions nor original hidden hands enter either search.
  const result=E.run({p,amount,seed:seed+972449,method:'sim'});
  const rows=result.rows.map(row=>({m:row.m,v:row.ys.reduce((a,b)=>a+b,0),w:row.ys.filter(y=>y>0).length}))
   .sort((a,b)=>b.v-a.v||b.w-a.w);
  const sim=rows[0].m,other=x=>x&&E.key(x)!==E.key(m);
  alt=other(rl)?rl:other(sim)?sim:alt||rows.find(x=>other(x.m))?.m;
  guide={sim,rl,amount,count:rows.length,truncated:result.truncated};
 }
 if(!alt){
  // If the server is unavailable choose a comparison on a pilot sample,
  // then evaluate it on a separate set of deals.
  const others=E.shortlist(s,[m]).moves.filter(x=>E.key(x)!==E.key(m));
  if(!others.length){
   const spare=E.root(s).find(x=>E.key(x)!==E.key(m));
   if(!spare)throw Error('没有对照出法');others.push(spare);
  }
  const pilot=E.playSamples(s,others,48,seed+972449).rows;
  const sum=row=>row.ys.reduce((s,x)=>s+x,0);
  alt=pilot.sort((a,b)=>sum(b)-sum(a))[0].m;
 }
 const moves=[m,alt];
 if(guide)for(const z of [guide.rl,guide.sim])if(z&&!moves.some(a=>E.key(a)===E.key(z)))moves.push(z);
 const results=E.playSamples(s,moves,n,seed+312379,()=>{},true).rows;
 const [a,b]=results;
 function info(row){
  const values=row.ys;
  const out={ev:values.reduce((s,x)=>s+x,0)/n,win:values.filter(x=>x>0).length/n,
   double:values.filter(x=>x===3).length/n,lose:values.filter(x=>x===-3).length/n,
   earn2:values.filter(x=>x>=2).length/n,fall2:values.filter(x=>x<=-2).length/n};
  for(const [k,v] of Object.entries(row.control))out[k]=v/n;
  return out;
 }
 const delta=b.ys.map((x,i)=>x-a.ys[i]),diff=delta.reduce((s,x)=>s+x,0)/n;
 const half=1.96*Math.sqrt(delta.reduce((s,x)=>s+(x-diff)**2,0)/n/(n-1));
 if(guide)guide.metrics=results.map(row=>({key:E.key(row.m),...info(row)}));
 return {method:(dual?rl:choice)?'ai':'rules',agree:dual?!!rl&&E.key(rl)===E.key(m):choice?.agree,alt,mine:info(a),other:info(b),diff,half,n,...(guide?{guide}:{}),
  up:delta.filter(x=>x>0).length/n,down:delta.filter(x=>x<0).length/n,same:delta.filter(x=>!x).length/n};
}
