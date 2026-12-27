// Separate play table. The solver and the player's unfinished exercise stay mounted.
let matchLive=false,game=null,matchPicked=[],matchPaused=false,matchBusy=null,matchLost=false;
let matchSpeed=load('playSpeed',850),matchSort=load('playSort','rank'),matchBack='',matchSaved='',matchSynced=true;
const matchNames=['头游','二游','三游','末游'],matchDelays=[[2000,'慢速'],[850,'常速'],[420,'快速'],[75,'极速']];
if(!matchDelays.some(([ms])=>ms===matchSpeed))matchSpeed=850;
if(!['rank','count','suit'].includes(matchSort))matchSort='rank';
const matchRand=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function saveMatch(){
 const data=JSON.stringify(Match.snapshot(game));
 try{
  const prev=localStorage.getItem('gy1.match1');
  if(matchSynced&&prev!==matchSaved){matchConflict();return}
  localStorage.setItem('gy1.match1',data);
  matchSaved=data;matchSynced=true;
 }catch{matchSynced=false}
}
function matchConflict(){
 stopMatchBot();matchPaused=true;matchLost=true;
 if(!post)drawMatch();toast('其他标签页已更改这副牌，请重新载入');
}
window.addEventListener('storage',e=>{
 if(matchLive&&!fieldBranch&&(e.key===null||e.key==='gy1.match1')&&e.newValue!==matchSaved)matchConflict();
});
function loadMatch(){
 rackLeave();
 tributePick=null;matchPicked=[];matchLost=matchPaused=false;
 try{matchSaved=localStorage.getItem('gy1.match1');matchSynced=true}
 catch{matchSaved=null;matchSynced=false}
 if(matchSaved){
  try{game=Match.resume(JSON.parse(matchSaved));archiveMatch(game);return}
  catch{toast('原实战进度无法还原，已重新发牌')}
 }
 game=Match.create({seed:matchRand()});saveMatch();
}
function enterMatch(forReview=false){
 if(matchLive)return;
 closeModal();matchLive=true;
 matchBack=['#play','#review','#review/demo'].includes(location.hash)?'':location.hash;
 if(location.hash!=='#play')history.replaceState(null,'','#play');
 $('workspace').parentElement.hidden=true;$('arena').hidden=false;
 loadMatch();
 if(!forReview&&game.board.turn===-1)fieldQueue(Match.snapshot(game));
 nav();drawMatch();window.scrollTo(0,0);if(!forReview)queueBot();
}
function leaveMatch(){
 rackLeave();
 const resume=fieldBranch||post&&!post.demo;
 stopPost();
 fieldBranch=null;
 stopMatchBot();matchLive=false;matchPicked=[];matchPaused=false;
 if(location.hash==='#play')history.replaceState(null,'',matchBack||location.pathname+location.search);
 $('workspace').parentElement.hidden=false;$('arena').hidden=true;$('arena').innerHTML='';
 if(!$('left').children.length)setPos(pos,'solver');
 else {nav();drawHand()}
 if(resume)fieldQueue();
 window.scrollTo(0,0);
}
function stopMatchBot(){
 const job=matchBusy;matchBusy=null;
 if(job){job.ctl.abort();clearTimeout(job.timeout);clearTimeout(job.delay)}
}
function applyMatch(entry,source){
 const event=Match.step(game,entry,source);
 if(!entry[0]){matchPicked=[];rackManual()}
 if(fieldBranch){
  if(game.log.length===fieldBranch.row.t+1)fieldGrade(fieldBranch,event.m);
  drawMatch();queueBot();return;
 }
 saveMatch();archiveMatch(game);
 if(game.board.turn===-1)fieldQueue(Match.snapshot(game));
 drawMatch();queueBot();
}
async function queueBot(){
 if(!matchLive||post||matchBusy||matchLost||matchPaused||game.exchange?.pending||game.board.turn<=0||$('dialog').open)return;
 const current=game,p=current.board.turn,start=performance.now(),job=matchBusy={ctl:new AbortController()};
 let entry=null;
 try{
  job.timeout=setTimeout(()=>job.ctl.abort(),6500);
  const payload=Match.request(current,matchRand()>>>1);
  const r=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json','X-Guanyan':'1'},body:JSON.stringify(payload),signal:job.ctl.signal});
  if(!r.ok)throw Error('模型未就绪');
  const data=await r.json();entry=[p,...data.top];
  const m=recordedMove(entry,current.L,p,current.board.top);
  E.minus(current.board.h[p],m.c);
 }catch{entry=null}
 finally{clearTimeout(job.timeout)}
 if(matchBusy!==job)return;
 job.schedule=()=>{
 clearTimeout(job.delay);
 job.delay=setTimeout(()=>{
  if(matchBusy!==job||current!==game||!matchLive||matchPaused)return;
  matchBusy=null;
  try{applyMatch(entry||Match.rule(current),entry?'model':'rule')}
  catch{matchPaused=true;drawMatch();toast('这手没能完成，请点继续重试')}
 },Math.max(0,matchSpeed-(performance.now()-start)));
 };
 job.schedule();
}
function matchConfig(){
 const discard=(game.series||game.log.length)&&Series.ledger(game).won===null;
 stopMatchBot();
 modal('新开一场',`<div class="m-settings">
 <label>起始级牌${select('mLevel',levels,0,'起始级牌')}</label>
 <label>打级方${select('mBank',[[0,'我方'],[1,'对方']],0,'打级方')}</label>
 <label>首出座位${select('mFirst',[[0,'我'],[1,'下家'],[2,'对家'],[3,'上家'],[4,'随机']],0,'首出座位')}</label>
 </div><p class="hint">双方默认从 2 起打，先过 A 的一方赢得整场。也可自选起始级牌练习，另一方从 2 开始。首副不进贡。</p>
 ${discard?'<p class="m-alert">这场牌还没打完。确认发牌会重置双方级别，已结束的牌局仍可复盘。</p>':''}`,
 btn('close','返回牌桌','','btn')+btn('match:deal',discard?'重置并发牌':'开始发牌','dice','primary'));
}
function matchHelp(){
 stopMatchBot();
 modal('整局实战',`<article>
 <h3>和对家一起争头游</h3><p>你坐在下方，左侧是上家，右侧是下家。每人 27 张牌，按我、下家、对家、上家的顺序行动。对家和你同队。其余三家由本机 guandan-rl 控制，各自只依据自己的手牌和公开记录决策。连接失败时该手用掼研规则代打，界面会标明。</p>
 <h3>选牌与跟牌</h3><p>点选手牌，再点「出牌」。可滑过多张选牌，点已选中的牌取消。红桃级牌是逢人配，有多种合法解释时可切换声明。能接时也可过牌。领出不能过牌。若无人再接，最后出牌的人领出，已出完时由其对家借风。</p>
 <h3>一键理牌与帮我选牌</h3><p>点「一键理牌」自动分组，点方案名或「换个理法」切换。相同分组会合并。点组名选中整组，仍可逐张调整，点「恢复排序」退回原牌序。跟牌时点「帮我选牌」挑一组能压住的牌，再点换一组。同牌型优先，炸弹排在后面。请核对牌型声明，点「出牌」才会打出。这两个工具只用手牌和桌面，按规则选牌，不评估胜率。</p>
 <h3>从 2 打到过 A</h3><p>双方各自升级。拿头游的一方，搭档是二游、三游、末游时分别升 3、2、1 级。双上立即结束本副。下一副打赢家的新级别，最高到 A。必须在自己打 A 时拿头游且搭档不是末游才过关。未过关保留 A，可再打，不限次数。</p>
 <h3>进贡与还贡</h3><p>末游向头游进最大牌，红桃级牌除外。双下时两人各进一张，大的给头游，小的给二游。同大时头游的下家给头游。收贡者还一张不超过 10 的牌，级牌按大牌算，没有可还的小牌时还最小牌。给头游进贡的人先出。进贡方合计持有两张大王时抗贡，头游先出。</p>
 <h3>进度和复盘</h3><p>选「慢速」每家至少停留两秒。点双方级别看本场记分。浏览器自动保存当前场次，点「下一副」保留升级进度。「新开一场」会清零。赛后可逐手复盘，往局保留 20 副。原局续打仅练该副，不计入本场。</p></article>`,btn('close','回到实战','play','primary'));
}
$('dialog').addEventListener('close',()=>{if(matchLive)queueBot()});
function matchHand(){
 const groups=rackActive();
 if(groups)return groups.moves.flatMap(m=>m.c);
 const h=E.order(game.board.h[0],game.L);
 if(matchSort==='count'){
  const count=Array(15).fill(0);for(const c of h)count[E.rank(c)]++;
  h.sort((a,b)=>count[E.rank(b)]-count[E.rank(a)]);
 }else if(matchSort==='suit'){
  const suit=x=>x>=52?-2:x===game.L*4+1?-1:x%4;
  h.sort((a,b)=>suit(a)-suit(b)||E.rank(b)-E.rank(a));
 }
 return h;
}
function matchChoices(){
 const h=matchHand();
 return matchPicked.length?E.identify(matchPicked.map(i=>h[i]),game.L,game.board.top):[];
}
function matchClick(k,b){
 if(!matchLive)return;
 if(fieldBranch&&['new','deal','reload','next','confirm','gift','ledger'].includes(k))return;
 if(k==='reload'){stopMatchBot();loadMatch();drawMatch();queueBot();return}
 if(matchLost)return;
 const board=game.board;
 switch(k){
 case 'ledger':return seriesLedger();
 case 'next':return seriesNext();
 case 'confirm':return seriesConfirm();
 case 'gift':return seriesPick(+b.dataset.gift,+b.dataset.slot);
 case 'help':return matchHelp();
 case 'new':return matchConfig();
 case 'deal':{
  const f=+$('mFirst').value;
  rackLeave();
  stopMatchBot();
  game=Match.create({seed:matchRand(),first:f===4?matchRand()%4:f,bank:+$('mBank').value,L:+$('mLevel').value});
  tributePick=null;matchPaused=false;matchPicked=[];closeModal();saveMatch();drawMatch();queueBot();return;
 }
 case 'pause':
  stopMatchBot();matchPaused=!matchPaused;drawMatch();queueBot();return;
 case 'exit':leaveMatch();return;
 case 'fast':matchSpeed=75;matchBusy?.schedule?.();drawMatch();return;
 case 'clear':rackManual();matchPicked=[];paintPicked();return;
 case 'arrange':return rackArrange();
 case 'layout':return rackArrange(+b.dataset.plan);
 case 'group':return rackGroup(+b.dataset.group);
 case 'suggest':return rackSuggest();
 case 'sort':{
  return rackChange(()=>{
   if(rackSession){rackReset();return}
   matchSort=matchSort==='rank'?'count':matchSort==='count'?'suit':'rank';keep('playSort',matchSort);
  });
 }
 }
 if(game.exchange?.pending||matchPaused||board.turn===-1)return;
 if(k==='card'){toggleMatchCard(+b.dataset.i);return}
 if(board.turn!==0)return;
 if(k==='pass'&&board.top)applyMatch([0,0,0,[]],'me');
 if(k==='play'){
  const m=matchChoices()[Number($('mChoice')?.value||0)];if(!m)return;
  applyMatch([0,...rankKey(m,game.L)],'me');
 }
}
document.addEventListener('change',e=>{
 if(e.target.id==='mChoice'&&matchLive){
  const m=matchChoices()[+e.target.value];
  if(m){rackManual();rackDeclaration=E.key(m);paintPicked()}
  return;
 }
 if(e.target.id!=='mSpeed'||!matchLive)return;
 const v=+e.target.value;
 if(matchDelays.some(([ms])=>ms===v)){matchSpeed=v;keep('playSpeed',v);matchBusy?.schedule?.()}
});
function toggleMatchCard(i){
 if(!matchLive||matchLost||matchPaused||game.board.turn===-1||!Number.isInteger(i)||i<0||i>=game.board.h[0].length)return;
 rackManual();const idx=matchPicked.indexOf(i);
 if(idx<0)matchPicked.push(i);else matchPicked.splice(idx,1);
 paintPicked();
}
function paintPicked(){
 const rack=$('mCards');if(!rack)return;
 for(const el of rack.querySelectorAll('[data-i]')){
  const on=matchPicked.includes(+el.dataset.i);
  el.setAttribute('aria-pressed',String(on));el.classList.toggle('picked',on);
 }
 $('mActions').innerHTML=matchActions();
}
let matchDrag=null;
$('arena').addEventListener('pointerdown',e=>{
 const card=e.target.closest('[data-i]');
 if(!card||card.disabled||e.button!==0||!e.isPrimary)return;
 const first=+card.dataset.i;
 matchDrag={id:e.pointerId,first,last:first,before:matchPicked.slice(),add:!matchPicked.includes(first),moved:false,game,at:game.log.length};
 $('arena').setPointerCapture(e.pointerId);
});
$('arena').addEventListener('pointermove',e=>{
 const d=matchDrag;
 if(!d||d.id!==e.pointerId||d.game!==game||d.at!==game.log.length)return;
 const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-i]');if(!target)return;
 const j=+target.dataset.i;
 if(j===d.last)return;
 d.last=j;d.moved=true;rackManual();
 const set=new Set(d.before);
 for(let i=Math.min(j,d.first);i<=Math.max(j,d.first);i++)d.add?set.add(i):set.delete(i);
 matchPicked=[...set];paintPicked();
});
$('arena').addEventListener('pointerup',e=>{
 const d=matchDrag;matchDrag=null;
 if(d&&d.id===e.pointerId&&!d.moved&&d.game===game&&d.at===game.log.length)toggleMatchCard(d.first);
});
$('arena').addEventListener('pointercancel',()=>{matchDrag=null});
