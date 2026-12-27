let tally=null,tallyPending=null,tallySelection=[],tallyHand=false,tallySaved=false;
function tallyView(t){
 return importSteps(t.L,t.bank,t.first,t.hand,t.log,t.title,true);
}
function tallyDraft(raw){
 if(!raw||typeof raw.title!=='string'||!Array.isArray(raw.log)||raw.log.some(row=>!Array.isArray(row)))throw Error('草稿格式无效');
 const {L,bank,first,hand,title}=raw;
 const v=tallyView(raw);
 return {L,bank,first,hand:hand.slice(),title:title.slice(0,32),log:v.events,tracking:!!raw.tracking&&hand.length===v.n[0]};
}
function tallyStep(t,m){
 const {turn,top,n}=tallyView(t);
 if(turn<0)throw Error('本副已结束，请撤回到此前的决策');
 if(!m.c.length&&!top)throw Error('领出不能过牌');
 if(t.tracking&&t.hand.length!==n[0])throw Error('当前手牌还未补齐');
 if(!t.tracking&&t.hand.length)throw Error('请先补齐当前手牌');
 const log=t.log.concat([[turn,...rankKey(m,t.L)]]);
 const hand=turn===0&&t.tracking?E.minus(t.hand,m.c):t.hand.slice();
 const next={...t,hand,log};
 tallyView(next);
 return next;
}
function tallyUndo(t){
 if(!t.log.length)throw Error('还没有记录');
 const last=t.log[t.log.length-1],hand=last[0]===0&&t.tracking?t.hand.concat(last[3]):t.hand.slice();
 const prev={...t,hand,log:t.log.slice(0,-1)};
 tallyView(prev);
 return prev;
}
function tallyFromForm(blank=false){
 const title=blank?'我的实战牌谱':$('recName').value.trim().slice(0,32)||'我的实战牌谱';
 const L=+$('recL').value,bank=+$('recBank').value,first=+$('recStart').value;
 const hand=blank?[]:textCards($('recHand').value);
 const lines=blank?[]:$('recMoves').value.trim().split(/\r?\n/);
 const v=importSteps(L,bank,first,hand,lines,title,true);
 return {L,bank,first,hand,title,log:v.events,tracking:hand.length===v.n[0]};
}
function tallySave(){
 tallySaved=keep('tally2',tally);
}
function tallyBegin(t,resume=false){
 tally=t;const v=tallyView(t);
 tallyHand=v.turn!==-1&&v.n[0]>0&&!t.tracking&&(!t.log.length||t.hand.length>0);
 tallySelection=[];tallyPending=null;
 if(!resume)tallySave();else tallySaved=true;
 modal('点牌记谱','<div id="tally"></div>','<div id="tallyfoot"></div>','editor quickrecord');
 renderTally();
 document.querySelector('#dialog .content').scrollTop=0;
}
function tallyBack(){
 const t=tally;
 recordWindow();
 $('recL').value=t.L;$('recBank').value=t.bank;$('recStart').value=t.first;
 $('recName').value=t.title;$('recHand').value=t.hand.map(E.str).join(' ');
 $('recMoves').value=recordText(t.log,t.L);
 $('recMoves').scrollTop=$('recMoves').scrollHeight;
 checkRecord();
}
function tallyChoices(v){
 if(tallyHand||!tallySelection.length||v.turn<0)return [];
 return E.identify(tallySelection,tally.L,v.top);
}
function tallyCommand(command,b){
 const [action,s]=command.split('.'),i=Number(s);
 if(action==='start'||action==='blank'){
  let next;
  try{next=tallyFromForm(action==='blank')}catch(e){
   $('recordResult').textContent=e.message;$('recordResult').className='warn small';
   $('recordResult').scrollIntoView({block:'nearest'});return;
  }
  const old=load('tally2',null);
  if(old&&JSON.stringify(old)!==JSON.stringify(next)&&(old.hand?.length||old.log?.length)){
   tallyPending=next;
   let line=$('replaceTally');
   if(!line){line=document.createElement('div');line.id='replaceTally';document.querySelector('.tally-open').after(line)}
   line.innerHTML=`<p class="hint">已有一份本机草稿。开始这副会替换草稿，已保存到「我的牌谱」的牌局保留。</p><div class="inline">${btn('tally:resume','继续原草稿','','btn mini')}${btn('tally:replace','替换草稿','','btn mini')}</div>`;
   return;
  }
  return tallyBegin(next);
 }
 if(action==='replace'&&tallyPending)return tallyBegin(tallyPending);
 if(action==='resume')return tallyBegin(tallyDraft(load('tally2',null)),true);
 if(!tally||!$('tally'))return;
 const v=tallyView(tally),myTurn=v.turn===0&&tally.tracking;
 const pick=tallyHand?tally.hand:tallySelection;
 const allowed=tallyHand?v.pool:E.minus(myTurn?tally.hand:v.pool,tallySelection);
 switch(action){
  case 'text':return tallyBack();
  case 'hand':tallyHand=true;tallySelection=[];break;
  case 'done':
   if(tally.hand.length&&tally.hand.length!==v.n[0])return;
   tally.tracking=tally.hand.length===v.n[0];tallyHand=false;break;
  case 'add':
   if(!allowed.includes(i)||pick.length>=(tallyHand?v.n[0]:Math.min(10,v.n[v.turn])))return;
   pick.push(i);break;
  case 'remove':pick.splice(i,1);break;
  case 'clear':pick.length=0;break;
  case 'undo':
   if(tallyHand||!tally.log.length)return;
   tally=tallyUndo(tally);tallySelection=[];break;
  case 'pass':
  case 'play':{
   const m=action==='pass'?E.pass:tallyChoices(v)[Number($('tallyDecl')?.value||0)];
   if(!m||tallyHand)return;
   tally=tallyStep(tally,m);tallySelection=[];break;
  }
  case 'train':
  case 'solver':{
   if(tallyHand||tallySelection.length)return;
   const t=tally,p=importSteps(t.L,t.bank,t.first,t.hand,t.log,t.title);
   closeModal();setPos(p,action);return;
  }
  default:return;
 }
 if(tallyHand)tally.tracking=tally.hand.length===v.n[0];
 if(tallyHand||['done','undo','pass','play'].includes(action))tallySave();
 renderTally();
}
function renderTally(){
 const t=tally,L=t.L,v=tallyView(t),{n,turn,top,owner}=v;
 const me=turn===0&&t.tracking,end=turn<0,selecting=tallyHand;
 const pick=selecting?t.hand:tallySelection,cap=selecting?n[0]:end?0:Math.min(10,n[turn]);
 const allowed=selecting?v.pool:E.minus(me?t.hand:v.pool,tallySelection);
 const count=Array(54).fill(0);for(const x of allowed)count[x]++;
 const pill=x=>card(x,'pickcard'+(count[x]===1?' used':''),'tally:add.'+x,(count[x]&&pick.length<cap?'':'disabled')+' data-left="'+count[x]+'"',L);
 const moves=tallyChoices(v),ready=me&&!selecting&&!pick.length;
 const title=selecting?'录入我的当前手牌':end?'这副牌已结束':'轮到'+seat[turn]+(top?'跟牌':'领出');
 const stepInfo=top?`${seat[owner]}出 ${E.name(top)}　${faces(top.c,L)}`:end?'撤回可返回上一手':'新一轮领出';
 const last=t.log.slice(-4).map(([p,k,r,c],j)=>`<span><small>${seat[p]}</small> ${k?faces(c,L):'过'}</span>`).join('');
 const hint=selecting?'点牌加入手牌，点已选牌移除。也可不填手牌，先记出牌。':
  end?'请撤回到想复盘的手牌。':me?'点手牌选择本手出法。也可直接求解或训练。':'点牌记录这家的出法。灰色牌已用完，① 表示剩一张。';
 const keyboard=me&&!selecting?
  `<div class="myedit quickrack">${E.order(allowed,L).map(c=>card(c,'tiny','tally:add.'+c,pick.length>=cap?'disabled':'',L)).join('')}</div>`:
  `<div class="picker">${[0,1,2,3].map(s=>Array.from({length:13},(_,i)=>pill(4*(12-i)+s)).join('')).join('')}</div><div class="between"><div class="inline jokers">${pill(53)+pill(52)}</div><span class="muted small">♥${E.face(L)} 逢人配</span></div>`;
 const action=selecting?btn('tally:done',!pick.length?'先记出牌':pick.length===cap?'手牌录好了':'还差 '+(cap-pick.length)+' 张','check','primary',pick.length&&pick.length!==cap?'disabled':''):
 end?'':btn('tally:pass','过牌','','btn',top&&!pick.length?'':'disabled')+btn('tally:play','记下这手','check','primary',moves.length?'':'disabled');
 const label=selecting?'已选 '+pick.length+' / '+cap+' 张':!pick.length?'本手选牌':moves.length===0?'<span class="bad">牌型无效或压不过</span>':moves.length===1?E.name(moves[0]):select('tallyDecl',moves.map((m,i)=>[i,E.name(m)]),0,'声明牌型');
 $('tally').innerHTML=`<div class="between quickhead"><span>打 ${E.face(L)} · ${t.bank?'对方':'我方'}打级 · 已记 ${t.log.length} 步</span>${btn('tally:text','转文字编辑','edit','link small')}</div>
 <div class="quickseats">${seat.map((name,i)=>`<span class="${i===turn?'current':''}">${name} <b class="num">${n[i]}</b></span>`).join('')}</div>
 <div class="between quicktitle"><b>${title}</b>${!selecting&&n[0]&&!end?btn('tally:hand',t.tracking?'修改我的手牌':'补录我的手牌','','link small'):''}</div>
 ${!selecting?`<div class="qtop">${stepInfo}</div>`:''}
 ${end?'':`<div class="between qlabel"><div>${label}</div>${btn('tally:clear','清空所选','','link small',pick.length?'':'disabled')}</div>
 <div class="myedit">${pick.length?pick.map((c,i)=>card(c,'tiny','tally:remove.'+i,'',L)).join(''):`<span class="muted small">${selecting?'从下方点选手牌':top?'可点牌跟出或选择过牌':'领出时不能过牌'}</span>`}</div>
 <p class="hint">${hint}</p>${keyboard}`}
 ${last?`<div class="qhistory">${last}</div>`:''}
 <div class="between qstatus"><span>${tallySaved?'草稿已存本机':'草稿未保存'}${!selecting&&!end&&!t.tracking?' · 求解前请补录手牌':''}</span>${ready?`<div class="inline">${btn('tally:train','用这局训练','target','btn mini')}${btn('tally:solver','求解当前局面','play','btn mini')}</div>`:''}</div>`;
 $('tallyfoot').innerHTML=(selecting?'<span class="small muted">我还剩 '+n[0]+' 张</span>':btn('tally:undo','撤回','repeat','link',t.log.length?'':'disabled'))+'<div class="inline">'+action+'</div>';
}
