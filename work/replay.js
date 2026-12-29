function naturalTurns(i){
 const h=drills[i].replay;
 return h.moves.flatMap((m,t)=>m[0]===h.seat?[t]:[]).concat(h.moves.length);
}
function replayState(i,t){
 const d=drills[i],h=d.replay;
 if(!Number.isInteger(t)||h.moves[t]?.[0]!==h.seat)throw Error('这一步没有轮到我出牌');
 const past=h.moves.slice(0,t),n=[27,27,27,27],hand=d.h[0].slice(),dead=[];
 let last=-1,passes=0,owner=3;
 for(let j=0;j<t;j++){
  const [actor,k,r,c]=past[j],rel=(actor+4-h.seat)%4;
  n[rel]-=c.length;
  if(k){last=j;owner=rel;passes=0}
  else if(++passes===3){last=-1;owner=3}
 }
 for(let j=0;j<t;j++)if(j!==last)dead.push(...past[j][3]);
 // Restore only the acting hand. None of the other seats' later cards
 // or actions are included in the decision request.
 for(const e of h.moves.slice(t))if(e[0]===h.seat)hand.push(...e[3]);
 if(hand.length!==n[0]||Math.min(...n)<=0)throw Error('牌谱余牌数不一致');
 const m=last>=0?unpack(past[last].slice(1),d.L):null;
 if(last>=0&&!m)throw Error('该步牌型无法还原');
 return {title:'牌谱 '+dnum(i)+' · 第 '+(t+1)+' 步',h:[E.sorted(hand),[],[],[]],n,dead,out:[],owner,bank:d.bank,L:d.L,table:m?m.c.slice():[],decl:m?E.key(m):'',drill:i,ply:t};
}
function prefix(p){
 if(p.publicLog)return {seat:0,bank:p.bank,moves:p.publicLog};
 const h=drills[p.drill]?.replay;
 if(!h||p.ply===0)return undefined;
 return p.ply==null?h:{...h,moves:h.moves.slice(0,p.ply)};
}
function jumpTo(t){
 const i=pos.drill,h=drills[i]?.replay;
 if(!h)return;
 if(t===h.moves.length)return startDrill(i);
 const p=replayState(i,t);
 closeModal();setPos(p,'train');
}
function progressInHand(){
 if(pos.ply==null||pos.drill==null)return '';
 const i=pos.drill,h=drills[i].replay,turns=naturalTurns(i),idx=turns.indexOf(pos.ply);
 const next=turns[idx+1],done=!!result&&!!grading;
 const lead=E.normalize(pos).top,played=done?unpack(h.moves[pos.ply].slice(1),pos.L,lead):null;
 return `<div class="turnview">
 <div class="between"><b>第 ${dnum(i)} 题　·　我的第 ${idx+1} 次决策</b>${inRound?'':btn('drill:'+i,'回到残局','','link small')}</div>
 ${done?`<div class="between"><span>原局打出 <b>${played?E.name(played):'—'}</b> ${played?faces(played.c):''}</span>${inRound?'':btn('jump:'+next,'下一手','skip','btn mini')}</div>${inRound?'':'<small>下一手沿原牌谱继续，不会用你的答案改写后续。</small>'}`:'<small>当前只显示这一步之前的公开信息。答题后可看原局出法。</small>'}
 </div>`;
}
function showHistory(){
 if(pos.publicLog)return ownTimeline();
 const d=drills[pos.drill],h=d.replay,played=h.moves.slice(0,pos.ply??h.moves.length);
 const n=[27,27,27,27];
 let passes=0,round=1;
 modal('牌谱 '+dnum(d.i)+' · 公开出牌',`<p class="hint">打 ${E.face(pos.L)}　·　${pos.bank?'对方':'我方'}打级　·　已走 ${played.length} 步。点「重练」回到当时的决策。</p><div class="log history">${played.map(([s,k,r,c],j)=>{
 const p=(s-h.seat+4)%4,m=k?unpack([k,r,c],pos.L):E.pass;
 const fresh=j===0||passes===3;
 if(j>0&&fresh)round++;
 passes=k?0:passes+1;
 n[p]-=c.length;
 return `<div class="logrow ${fresh?'new':''} ${!p?'mine':''}"><span class="muted small">${fresh?'第 '+round+' 圈':j+1}</span><strong class="${p%2?'':'good'}">${seat[p]}</strong><b>${m?E.name(m):E.kind[kinds[k]]}</b><span>${faces(c)}</span><small>余 ${n[p]}</small>${p===0?btn('jump:'+j,'重练','','link small'):''}</div>`
 }).join('')||'<p class="hint">本副由我首出，暂无出牌记录。</p>'}</div>`,btn('jump:'+naturalTurns(d.i)[0],'从第一手练','repeat','link')+btn('close','返回牌桌','','btn'),'bigger');
 const container=document.querySelector('#dialog .content');if(container)container.scrollTop=container.scrollHeight;
}
function parseDecision(hash){
 if(hash.length>18000||!/^#decision\/[a-zA-Z0-9_-]+$/.test(hash))throw Error('无效的牌局链接');
 const data=JSON.parse(atob(hash.slice(10).replace(/-/g,'+').replace(/_/g,'/')));
 if(!Array.isArray(data)||data.length!==5||!Array.isArray(data[4])||data[4].some(row=>!Array.isArray(row)))throw Error('无效的公开记录');
 return importSteps(...data,'换边复盘 · 第 '+(data[4].length+1)+' 手');
}
function openRoute(){
 if(!location.hash||location.hash==='#home'){homeOpen();return true}
 if(['#solver','#arrange','#train'].includes(location.hash)){homeWorkspace(location.hash.slice(1));return true}
 if(atHome&&!['#journal','#mistakes'].includes(location.hash))homeHide();
 if(/^#topics\/(start|mid|end)$/.test(location.hash)){topicEnter(false,location.hash.slice(8));return true}
 if(['#topics','#topics/run'].includes(location.hash)){topicEnter(location.hash==='#topics/run');return true}
 if(topicLive)topicLeave(false,true);
 if(location.hash==='#journal'||location.hash==='#mistakes'){
  if(!atHome&&!$('left').children.length)setPos(pos,'train');
  if(location.hash==='#journal')openJournal();else library(true);
  return true;
 }
 if(location.hash==='#review/demo'){postWelcome(true);return true}
 if(location.hash==='#review'){postWelcome();return true}
 if(['#play','#human'].includes(location.hash)){
  const slot=location.hash==='#human'?'human1':'match1';
  if(post)closePost();
  if(!matchLive)enterMatch(false,slot);else if(slot!==matchSlot)switchMatch(slot);
  return true;
 }
 if(location.hash.startsWith('#decision/')){
  try{
   const p=parseDecision(location.hash);
   closeModal();setPos(p,'train');return true;
  }catch{toast('复盘链接不完整或牌谱有误，请从对比报告重新打开');return false}
 }
 const m=/^#train\/(\d{1,3})$/.exec(location.hash);
 if(m&&Number(m[1])>=1&&Number(m[1])<=drills.length){startDrill(Number(m[1])-1);return true}
 return false;
}
