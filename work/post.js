let post=null;
const postCap=20,postMemory=new Map();
const postKey=data=>JSON.stringify([data.seed,data.L,data.bank,data.first,data.series,data.log,data.human]);
function archivedDeals(){
 const data=load('post1',[]);
 return Array.isArray(data)?data.slice(0,postCap):[];
}
function archiveMatch(g){
 if(!g||g.board.turn!==-1)return;
 const data=Match.snapshot(g),list=archivedDeals(),key=postKey(data);
 if(list.some(x=>x?.data&&postKey(x.data)===key))return;
 if(!keep('post1',[{at:Date.now(),data},...list].slice(0,postCap)))toast('存储空间不足，本副暂未加入往局');
}
function mergeDeals(rows){
 if(!Array.isArray(rows)||rows.length>postCap)throw Error('实战备份数量异常');
 const old=archivedDeals(),items=old.slice(),seen=new Set(old.map(x=>postKey(x.data)));
 for(const raw of rows){
  if(!Number.isSafeInteger(raw?.at)||raw.at<0||raw.at>8640000000000000)throw Error('实战日期有误');
  const g=Match.resume(raw.data);
  if(g.board.turn!==-1)throw Error('往局中不能包含未结束的实战');
  const data=Match.snapshot(g),key=postKey(data);
  if(!seen.has(key)){seen.add(key);items.push({at:raw.at,data})}
 }
 const kept=items.sort((a,b)=>b.at-a.at).slice(0,postCap);
 return {items:kept,added:kept.filter(x=>!old.includes(x)).length,omitted:items.length-kept.length};
}
function postArchive(){
 stopMatchBot();
 const rows=archivedDeals();
 const entries=rows.map(({at,data},i)=>{
  try{
   const g=Match.resume(data),r=Match.outcome(g);if(!r)return '';
   const n=g.events.filter(e=>!e.p).length;
   return btn('post:open:'+i,`<div><b>${g.book?'同牌 #'+g.book.id+' · 座位 '+(g.book.chair+1)+' · ':''}打 ${E.face(g.L)}　·　我的 ${n} 手</b><small>${esc(new Date(at).toLocaleString('zh-CN',{hour12:false}))}</small></div><strong class="${r.score>0?'good':'warn'}">${signed(r.score,0)} 级</strong>${ic('arrow')}`,'','post-record');
  }catch{return ''}
 }).join('');
 modal('往局复盘',`<p class="hint">保留本机最近 ${postCap} 副已结束的实战，按归档时间排列。可在「我的牌谱」中全部备份。</p>${entries||'<div class="empty">还没有打完的牌局。结算后就可以逐手复盘。</div>'}`,btn('post:demo','看示例复盘','eye','link')+btn('close','返回','','btn'));
}
function postWelcome(demo=false){
 if(fieldBranch)leaveMatch();
 if(!matchLive)enterMatch(true);
 if(demo){
  const sample=Match.create({seed:200,L:3});
  while(sample.board.turn!==-1)Match.step(sample,Match.rule(sample),'rule');
  return openPost(Match.snapshot(sample),true);
 }
 if(game.board.turn===-1)return openPost(Match.snapshot(game));
 const last=archivedDeals()[0];
 if(last)return openPost(last.data);
 postArchive();
}
const postWorkerURL=URL.createObjectURL(new Blob([makeEngine.toString(),'\n',postSamples.toString(),`
 const E=makeEngine();
 onmessage=({data})=>{
  try{
   if(data.reveal){
    const solved=E.exact(E.normalize(data.p),()=>{},data.dual?2000000:380000);
    postMessage({exact:solved.rows.map(({m,ys})=>({m,ev:ys[0]}))});
   }else postMessage({score:postSamples(E,data)});
  }catch(e){postMessage({error:e.message})}
 };`],{type:'text/javascript'}));
function stopPost(){
 if(!post)return;
 const ctx=post;post=null;
 ctx.abort.abort();ctx.worker?.terminate();ctx.revealJob?.terminate();ctx.reject?.(Error('停止复盘'));
 if(['#review','#review/demo'].includes(location.hash))history.replaceState(null,'',matchRoute());
}
function closePost(){
 if(!game)return homeOpen();
 stopPost();closeModal();nav();drawMatch();window.scrollTo(0,0);queueBot();
 fieldQueue();
}
function currentReview(){
 return post&&!post.demo&&!matchLost&&game?.board.turn===-1&&postKey(post.data)===postKey(Match.snapshot(game));
}
function postSettlement(){
 if(!currentReview())return '';
 const out=Match.outcome(game),book=game.book,s=book?null:Series.ledger(game);
 const next=book?'再抽一副':s.won!==null?'再开一场':'下一副 · 打 '+E.face(s.levels[s.bank]);
 const title=book?'同牌 #'+book.id+' · '+sideName(out.score<0)+'拿头游':seriesHeadline(out);
 const order=out.order.map((p,i)=>seat[p]+matchNames[i]).join(' · ');
 return `<div class="pr-settlement"><div><b>本副结束　${title}</b><span>${order}${out.unranked.length?' · 其余不排名':''}</span></div>
  ${btn('post:continue',next,'arrow','primary mini')}</div>`;
}
function openPost(data,demo=false){
 stopFieldJob();
 const match=Match.resume(data),key=postKey(data),list=postMemory.get(key)||PostEngine.timeline(data);
 if(!Match.outcome(match)||!list.length)throw Error('本副尚无可复盘的动作');
 stopMatchBot();stopPost();closeModal();
 if(!postMemory.has(key)){
  postMemory.set(key,list);
  if(postMemory.size>4)postMemory.delete(postMemory.keys().next().value);
 }
 const index=demo&&list[10]?10:list.findIndex(x=>x.legal>1);
 const ctx=post={data,match,list,demo,index:index<0?0:index,filter:'all',busy:null,abort:new AbortController()};
 history.replaceState(null,'',demo?'#review/demo':'#review');
 nav();postMount();window.scrollTo(0,0);postRun(ctx);
}
async function postFetch(ctx,path,req,ms){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Guanyan':'1'},body:JSON.stringify(req),
  signal:AbortSignal.any([ctx.abort.signal,AbortSignal.timeout(ms)])});
 if(!r.ok)throw Error('模型未就绪');
 return r.json();
}
async function postScore(ctx,x){
 const total=x.p.n.reduce((a,b)=>a+b,0);
 const dual=!!ctx.data.human;
 if(!dual&&total<=14&&x.t){
  try{
   const data=await postFetch(ctx,'study',x.req,22000);
   const answer=PostEngine.fromStudy(x,data);
   if(answer)return answer;
  }catch{}
 }
 if(ctx.abort.signal.aborted)return;
 let choice=null,rl=null;
 try{
  const data=await postFetch(ctx,'analyze',x.req,dual?30000:7800);
  rl=PostEngine.checkMove(data.top,x);choice=PostEngine.chooseAI(x,data);
  if(dual&&rl&&!ctx.abort.signal.aborted){
   x.rl=rl;
   if(ctx===post&&post.index===x.i)postDetail();
  }
 }catch{}
 if(ctx.abort.signal.aborted)return;
 const scored=await new Promise((resolve,reject)=>{
  ctx.reject=reject;
  const w=ctx.worker??=new Worker(postWorkerURL);
  w.onerror=()=>{w.terminate();ctx.worker=null;reject(Error('模拟失败'))};
  w.onmessage=({data})=>{
   try{
    if(data.error)throw Error(data.error);
    const r=data.score;
    r.kind=PostEngine.grade(r);
    if(r.guide&&['review','major','good'].includes(r.kind)){
     if(!r.guide.rl)r.kind='unclear';
     else if(E.group(r.guide.rl)!==E.group(r.guide.sim))r.kind='split';
    }
    resolve(r);
   }catch(e){reject(e)}
  };
  w.postMessage({p:x.p,m:x.m,seed:x.req.seed,choice,dual,rl});
 });
 if(dual&&total<=18&&!ctx.abort.signal.aborted){
  const rows=await humanAfterCheck(ctx,x);
  if(rows){
   const value=m=>rows.find(z=>PostEngine.same(z.m,m))?.ev;
   const mine=value(x.m),other=value(scored.alt);
   if(Number.isFinite(mine)&&Number.isFinite(other)){
    scored.guide.audit={mine,other,best:Math.max(...rows.map(z=>z.ev)),rows};
    if((fieldRed(scored.kind)&&mine>=other)||(scored.kind==='good'&&mine<other)){
     scored.guide.veto=true;scored.kind=mine===other?'close':'split';
    }
   }
  }else if(fieldRed(scored.kind))scored.kind='unclear';
 }
 return scored;
}
// After blind scoring has finished, use an isolated worker with the actual deal.
// This only screens uncertain teaching labels. It never ranks the blind candidates.
function humanAfterCheck(ctx,x){
 const hands=PostEngine.reveal(ctx.data,x.t);
 return new Promise(resolve=>{
  const w=new Worker(postWorkerURL),signal=ctx.abort.signal;
  const done=rows=>{signal.removeEventListener('abort',cancel);w.terminate();resolve(rows)};
  const cancel=()=>done(null);
  signal.addEventListener('abort',cancel,{once:true});
  w.onmessage=e=>done(e.data.exact);w.onerror=cancel;
  w.postMessage({reveal:true,dual:true,p:{...x.p,h:hands}});
 });
}
async function postRun(ctx){
 if(ctx.busy)return;
 while(ctx===post){
  const first=ctx.list[ctx.index],x=!first.answer?first:ctx.list.find(v=>!v.answer);
  if(!x)break;
  ctx.busy=x;postProgress();
  try{
   const result=await postScore(ctx,x);
   if(ctx!==post)return;
   x.answer=result;
  }catch{
   if(ctx!==post)return;
   x.answer={kind:'error'};
  }
  ctx.busy=null;ctx.reject=null;
  fieldSync(ctx);
  postRefresh(x.i===ctx.index);
 }
 if(ctx!==post)return;
 ctx.worker?.terminate();ctx.worker=null;fieldSync(ctx);postProgress();
}
function postVisible(){
 const {list,filter}=post;
 return list.filter(x=>{
  const k=x.answer?.kind;
  return filter==='all'||filter==='decision'&&x.legal>1||filter==='improve'&&['major','review'].includes(k)||
   filter==='good'&&k==='good'||filter==='forced'&&k==='forced'||filter==='other'&&['close','unclear','split','error'].includes(k);
 });
}
function postSelect(index){
 const ctx=post;
 if(!ctx?.list[index])return;
 ctx.revealJob?.terminate();ctx.revealJob=null;
 ctx.index=index;postRefresh(true,true);
}
function postClick(action,arg){
 if(action==='demo'){postWelcome(true);return}
 if(action==='archive'){postArchive();return}
 if(action==='open'){
  const item=archivedDeals()[Number(arg)];
  if(item){if(!matchLive)enterMatch(true);openPost(item.data)}return;
 }
 if(action==='current'&&game?.board.turn===-1){openPost(Match.snapshot(game));return}
 if(!post)return;
 switch(action){
 case 'continue':{
  if(!currentReview())return toast('实战已更新，请返回牌桌查看');
  const next=game.book?'nextHuman':Series.ledger(game).won!==null?'new':'next';
  closePost();matchClick(next);return;
 }
 case 'back':matchBack==='#home'?homeOpen():closePost();break;
 case 'jump':postSelect(Number(arg));break;
 case 'key':{
  const k=post.list.filter(x=>['major','review'].includes(x.answer?.kind)).sort((a,b)=>b.answer.diff-a.answer.diff)[0];
  if(k){post.filter='all';postSelect(k.i)}break;
 }
 case 'filter':{
  const prev=post.filter;post.filter=arg;const visible=postVisible();
  if(!visible.length){post.filter=prev;return}
  postSelect(visible[0].i);break;
 }
 case 'step':{
  const rows=postVisible(),i=rows.indexOf(post.list[post.index])+Number(arg);
  if(rows[i])postSelect(rows[i].i);break;
 }
 case 'retry':{
  for(const x of post.list)if(['rules'].includes(x.answer?.method)||x.answer?.kind==='error'){x.answer=null;x.rl=null}
  post.filter='all';postRefresh(true);postRun(post);break;
 }
 case 'explain':postHelp();break;
 case 'source':if(post.match.book)humanSource();break;
 case 'past':modal('这手之前的公开动作','<div class="pr-past">'+$('prDetail').past+'</div>',btn('close','返回复盘','','btn'),'bigger');document.querySelector('#dialog .content').scrollTop=99999;break;
 case 'reveal':postReveal();break;
 case 'hide':postSelect(post.index);break;
 }
}
