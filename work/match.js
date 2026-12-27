// Separate play table. The solver and the player's unfinished exercise stay mounted.
let matchLive=false,game=null,matchPicked=[],matchPaused=false,matchBusy=null,matchLost=false;
let matchSpeed=load('playSpeed',850),matchSort=load('playSort','rank'),matchBack='',matchSaved='',matchSynced=true;
const matchNames=['头游','二游','三游','末游'],matchDelays=[[850,'常速'],[420,'快速'],[75,'极速']];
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
 matchPicked=[];matchLost=matchPaused=false;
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
 if(!entry[0])matchPicked=[];
 if(fieldBranch){
  if(game.log.length===fieldBranch.row.t+1)fieldGrade(fieldBranch,event.m);
  drawMatch();queueBot();return;
 }
 saveMatch();archiveMatch(game);
 if(game.board.turn===-1)fieldQueue(Match.snapshot(game));
 drawMatch();queueBot();
}
async function queueBot(){
 if(!matchLive||post||matchBusy||matchLost||matchPaused||game.board.turn<=0||$('dialog').open)return;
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
 job.delay=setTimeout(()=>{
  if(matchBusy!==job||current!==game||!matchLive||matchPaused)return;
  matchBusy=null;
  try{applyMatch(entry||Match.rule(current),entry?'model':'rule')}
  catch{matchPaused=true;drawMatch();toast('这手没能完成，请点继续重试')}
 },Math.max(0,matchSpeed-(performance.now()-start)));
}
function matchConfig(){
 const b=game.board,discard=b.turn!==-1&&game.log.length;
 stopMatchBot();
 modal('新开一副',`<div class="m-settings">
 <label>本局级牌${select('mLevel',levels,game.L,'本局级牌')}</label>
 <label>打级方${select('mBank',[[0,'我方'],[1,'对方']],game.bank,'打级方')}</label>
 <label>首出座位${select('mFirst',[[0,'我'],[1,'下家'],[2,'对家'],[3,'上家'],[4,'随机']],game.first,'首出座位')}</label>
 </div><p class="hint">两副牌，每家 27 张。单副独立计分，不含进贡、还贡或连续升级。</p>
 ${discard?'<p class="m-alert">这副牌还没打完。确认发牌会替换当前实战进度。</p>':''}`,
 btn('close','返回牌桌','','btn')+btn('match:deal',discard?'放弃本副并发牌':'开始发牌','dice','primary'));
}
function matchHelp(){
 stopMatchBot();
 modal('整局实战',`<article>
 <h3>和对家一起争头游</h3><p>你坐在下方，左侧是上家，右侧是下家。每人 27 张牌，按我、下家、对家、上家的顺序行动。对家和你同队。其余三家由本机 guandan-rl 控制，各自只依据自己的手牌和公开记录决策。连接失败时该手用掼研规则代打，界面会标明。</p>
 <h3>选牌与跟牌</h3><p>点选手牌，再点「出牌」。可滑过多张选牌，点已选中的牌取消。红桃级牌是逢人配，有多种合法解释时可切换声明。能接时也可过牌。领出不能过牌。若无人再接，最后出牌的人领出，已出完时由其对家借风。</p>
 <h3>怎样结算</h3><p>拿到头游的一方，搭档是二游、三游、末游时分别升 3、2、1 级。双上立即结束。你先出完可以继续观战，选择「极速」可加快结算。每副单独计分。</p>
 <h3>续打和复盘</h3><p>浏览器保留一副当前进度，新开一副会替换它。打完后点「逐手复盘」，按当时已知的信息比较你的每次出牌和过牌。「往局复盘」保留最近 20 副已结束的实战，可用「我的牌谱」备份。实战中不展示模型建议或打分。</p></article>`,btn('close','回到实战','play','primary'));
}
$('dialog').addEventListener('close',()=>{if(matchLive)queueBot()});
function matchHand(){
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
 if(fieldBranch&&['new','deal','reload'].includes(k))return;
 if(k==='reload'){stopMatchBot();loadMatch();drawMatch();queueBot();return}
 if(matchLost)return;
 const board=game.board;
 switch(k){
 case 'help':return matchHelp();
 case 'new':return matchConfig();
 case 'deal':{
  const f=+$('mFirst').value;
  stopMatchBot();
  game=Match.create({seed:matchRand(),first:f===4?matchRand()%4:f,bank:+$('mBank').value,L:+$('mLevel').value});
  matchPaused=false;matchPicked=[];closeModal();saveMatch();drawMatch();queueBot();return;
 }
 case 'pause':
  stopMatchBot();matchPaused=!matchPaused;drawMatch();queueBot();return;
 case 'exit':leaveMatch();return;
 case 'fast':matchSpeed=75;drawMatch();return;
 case 'clear':matchPicked=[];paintPicked();return;
 case 'sort':{
  const old=matchHand(),cs=matchPicked.map(i=>old[i]);
  matchSort=matchSort==='rank'?'count':matchSort==='count'?'suit':'rank';keep('playSort',matchSort);
  const hand=matchHand();matchPicked=cs.map(c=>{const i=hand.indexOf(c);hand[i]=-1;return i});
  drawMatch();return;
 }
 }
 if(matchPaused||board.turn===-1)return;
 if(k==='card'){toggleMatchCard(+b.dataset.i);return}
 if(board.turn!==0)return;
 if(k==='pass'&&board.top)applyMatch([0,0,0,[]],'me');
 if(k==='play'){
  const m=matchChoices()[Number($('mChoice')?.value||0)];if(!m)return;
  applyMatch([0,...rankKey(m,game.L)],'me');
 }
}
document.addEventListener('change',e=>{
 if(e.target.id!=='mSpeed'||!matchLive)return;
 const v=+e.target.value;
 if(matchDelays.some(([ms])=>ms===v)){matchSpeed=v;keep('playSpeed',v)}
});
function toggleMatchCard(i){
 if(!matchLive||matchLost||matchPaused||game.board.turn===-1||!Number.isInteger(i)||i<0||i>=game.board.h[0].length)return;
 const idx=matchPicked.indexOf(i);
 if(idx<0)matchPicked.push(i);else matchPicked.splice(idx,1);
 paintPicked();
}
function paintPicked(){
 const rack=$('mCards');if(!rack)return;
 for(const el of rack.querySelectorAll('button')){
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
 d.last=j;d.moved=true;
 const set=new Set(d.before);
 for(let i=Math.min(j,d.first);i<=Math.max(j,d.first);i++)d.add?set.add(i):set.delete(i);
 matchPicked=[...set];paintPicked();
});
$('arena').addEventListener('pointerup',e=>{
 const d=matchDrag;matchDrag=null;
 if(d&&d.id===e.pointerId&&!d.moved&&d.game===game&&d.at===game.log.length)toggleMatchCard(d.first);
});
$('arena').addEventListener('pointercancel',()=>{matchDrag=null});
