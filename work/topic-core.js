// Saved references are [deal, original seat, zero-based action]. No game saves
// or original player identifiers are needed to rebuild a question.
function topicSpot([id,chair,t]){
 const g=Match.create({human:{id,chair},seed:0});
 for(let i=0;i<t;i++)Match.step(g,g.book.log[i]);
 if(g.board.turn!==0)throw Error('专项牌谱轮次不符');
 const top=g.board.top,req=Match.request(g,(513607+7919*t+101*g.L)%2147483647);
 const {L,bank,h,n,out,dead,owner}=req;
 const p={L,bank,h,n,out,dead,owner,table:top?.c||[],decl:top?E.key(top):''};
 const moves=E.root(E.normalize(p)).sort((a,b)=>E.key(a)<E.key(b)?-1:1);
 const original=PostEngine.checkMove(g.book.log[t].slice(1),{p,top});
 const human=moves.findIndex(m=>PostEngine.same(m,original));
 if(human<0)throw Error('专项原谱未匹配');
 return {g,p,top,req,moves,human,t};
}
// Evaluate only public inputs. Use identical seeds and tie breaking to the
// regular post-game comparison, with a fresh paired sample for ALL legal moves.
function topicBlind({p,req,moves}){
 const r=E.run({p,amount:500,seed:req.seed+972449,method:'sim'});
 const sum=a=>a.reduce((s,x)=>s+x,0),wins=a=>a.filter(v=>v>0).length;
 r.rows.sort((a,b)=>sum(b.ys)-sum(a.ys)||wins(b.ys)-wins(a.ys));
 const sim=moves.findIndex(m=>PostEngine.same(m,r.rows[0].m));
 const metrics=E.playSamples(E.normalize(p),moves,512,req.seed+312379,()=>{},true).rows.map(({ys,control})=>
  [sum(ys),wins(ys),control.us,control.partner,control.finish]);
 return {sim,metrics};
}
function topicProof({p,g,moves},budget=380000){
 const r=E.exact(E.normalize({...p,h:g.board.h}),()=>{},budget);
 return moves.map(m=>r.rows.find(x=>PostEngine.same(m,x.m)).ys[0]);
}
function topicCanFeed(x,m){
 return !x.top&&E.identify(x.g.board.h[2],x.p.L,m).length>0;
}
// A drill needs a genuine choice and a material difference on the actual deal.
// A swing is a 2–3 level difference between ordinary non-pass plays.
function topicClass(x,values){
 const {moves,top,p}=x,hi=Math.max(...values),lo=Math.min(...values);
 const best=fn=>Math.max(...values.filter((v,i)=>fn(moves[i])));
 const both=fn=>Math.sign(best(fn)-best(m=>!fn(m)));
 const tags=[];
 if(hi>lo)tags.push('clash');
 if(top&&p.owner!==2&&moves.some(m=>m.b)){
  const d=both(m=>m.b);
  if(d)tags.push(d>0?'bomb':'hold');
 }
 if(top&&p.owner===2&&p.n[2]){
  const d=both(m=>m.c.length);
  if(d)tags.push(d>0?'cover':'yield');
 }
 if(!top&&p.n[2]&&p.n[2]<=2&&p.n[1]&&p.n[3]){
  const feed=m=>topicCanFeed(x,m);
  if(moves.some(feed)&&moves.some(m=>!feed(m))&&both(feed)>0)tags.push('feed');
 }
 const normal=m=>m.c.length&&!m.b;
 if(best(normal)===hi&&moves.some((m,i)=>normal(m)&&[2,3].includes(hi-values[i])))tags.push('swing');
 return tags;
}
