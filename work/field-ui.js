function fieldEnd(){
 return `<div class="field-end"><b>${fieldStatus(game)}</b><div class="field-tools">${btn('mistakes','错题本','book','btn mini')}${btn('journal','训练档案','chart','btn mini')}</div></div>`;
}
function fieldFeedback(){
 if(!fieldRetry||mode!=='train')return '';
 const entry=fieldFind(fieldRetry);
 if(!entry)return '';
 const {row,d}=entry,L=d.data.L;
 if(!result||!grading)return `<div class="field-note"><b>原局重练 · 我的第 ${row.i+1} 手</b>${btn('mistakes','回错题本','','link small')}</div>`;
 const x=fieldQuestion(entry),ref=fieldRef(entry,x.top);
 return `<div class="field-note"><b>${E.key(ref)===grading?'与复盘建议一致 · 已改正':'与复盘建议不同'}</b>${btn('mistakes','回错题本','','link small')}
 <p>原出法　${postMove(x.m,L,true)}<br>原建议　${postMove(ref,L,true)}<br>当时估计可多拿 ${postNum(row.diff)} 级。下方为本次重新分析，结论可能不同。</p>
 ${btn('field:review:'+entry.key,'回看原因','chart','link small')}${btn('field:branch:'+entry.key,'从这里续打','play','link small')}</div>`;
}
function fieldActions(key){
 return btn('field:retry:'+key,'重练这手','repeat','btn mini')+btn('field:branch:'+key,'从这里续打','play','btn mini');
}
function fieldMountBook(done=false,page=0){
 const box=$('dialog').querySelector('.content'),plan=fieldPlan(0);
 if(!box.querySelector('#fieldBook')){
  if(!load('mistakes',[]).length)box.innerHTML='';
  else box.insertAdjacentHTML('afterbegin','<h3>其他练习</h3>');
  box.insertAdjacentHTML('afterbegin','<div id="fieldBook"></div>');
  $('dialog').classList.add('bigger');
 }
 const fixed=plan.misses.filter(x=>x.row.done).sort((a,b)=>b.row.last-a.row.last);
 const list=done?fixed:plan.pending,limit=6,pages=Math.max(1,Math.ceil(list.length/limit));
 page=Math.max(0,Math.min(pages-1,page));
 const rows=list.slice(page*limit,(page+1)*limit).map(({d,row,key})=>{
  const date=new Date(d.at).toLocaleString('zh-CN',{hour12:false,month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
  return `<div class="field-line"><div><strong>打 ${E.face(d.data.L)} · 我的第 ${row.i+1} 手</strong>
  <small>${date}　<span class="${done?'good':'warn'}">${done?'已改正':PostEngine.labels[row.kind]}</span> · ${row.tries?'已练 '+row.tries+' 次':'未练'}${row.method==='rules'?' · 规则模拟':''}</small></div>
  <div class="field-tools">${fieldActions(key)}${btn('field:review:'+key,'复盘','','link small')}</div></div>`;
 }).join('');
 const route='field:book:'+Number(done)+':';
 $('fieldBook').innerHTML=`<div class="between"><h3>实战错题</h3>${btn('journal:0','训练档案与专项','chart','link small')}</div>
 <div class="study-tabs">${btn('field:book:0','待重练 '+plan.pending.length,'',done?'':'on')}${btn('field:book:1','已改正 '+fixed.length,'',done?'on':'')}</div>
 ${rows||'<p class="hint">'+(done?'重练选中原建议后会移到这里。':'目前没有待练实战题。打完一副后自动分析，只有明确可改进的手会收入。')+'</p>'}
 ${pages>1?'<div class="between">'+btn(route+(page-1),'上一页','','btn mini',page?'':'disabled')+'<span>'+ (page+1)+' / '+pages+'</span>'+btn(route+(page+1),'下一页','','btn mini',page+1<pages?'':'disabled')+'</div>':''}
 <p class="hint">重练只答这一手，续打可从原局打到结束。两种方式都按第一手记录改正进度，选中原建议即标为已改正。续打不会覆盖原局。</p>
 <div class="field-progress"></div>`;
 box.scrollTop=0;fieldNotice();
}
function fieldNotice(){
 if(!$('dialog').open)return;
 const el=$('dialog').querySelector('.field-progress');
 if(!el)return;
 const pending=fieldPlan(0).pending.length;
 if($('fieldBook')&&pending&&!$('fieldBook').querySelector('.field-line')&&$('fieldBook').querySelector('[data-a="field:book:0"].on'))return fieldMountBook();
 el.innerHTML=(post?.busy||fieldWorker?'正在分析，':'')+'全部待练 '+pending+' 手　'+btn('field:refresh','刷新记录','repeat','link small');
}
function fieldNext(){
 const next=fieldPlan(0).pending.find(x=>x.key!==fieldRetry);
 if(next)return fieldClick('retry',next.key);
 library(true);
}
function fieldPanel(plan){
 if(!plan.all.length)return '';
 const {target:t,misses,pending,all,themes}=plan;
 const games=new Set(all.map(x=>x.d.id)).size,n=t?Math.min(3,new Set(t.active.map(x=>x.d.id)).size):0;
 return `<section class="field-panel"><div class="between"><h3>实战跟踪 · ${games} 副</h3>${btn('mistakes','错题本','book','link small')}</div>
 <p class="hint">${all.length} 手有选择　·　${pending.length} 手待练　·　${misses.length-pending.length} 手已改正</p>
 ${t?`<div class="jtarget"><div class="between"><strong>${n?'优先练':'巩固'} · ${t.label}</strong>${btn('field:start:'+t.id,'专项 10 题','target','primary mini')}</div>
 <p class="hint">${t.games>1?'在 '+t.games+' 副牌中出现 '+t.total+' 次':'仅在 1 副牌中出现 '+t.total+' 次，先试练'}。${n?'先重做 '+n+' 道原局题，再练 '+(10-n)+' 道':'练 10 道'}「${topicLabel(t.key)}」题库题。</p></div>
 <div class="field-themes">${themes.map(a=>btn('field:start:'+a.id,`<b>${a.label}</b><span>${a.games} 副 · ${a.total} 手 · ${a.active.length} 待练</span>${ic('arrowup')}`,'','field-theme')).join('')}</div>`:'<p class="hint">当前没有明确需要改进的实战手。</p>'}
 <p class="hint">按出现的副数、手数和估计差距依次排序。每副最多选一道原局题，补题优先同场景未练题。仅统计最近 ${fieldCap} 副有记录的实战，重练不重复计入。</p><div class="field-progress"></div></section>`;
}
function fieldStart(id,confirmed=false){
 const theme=fieldPlan(journalPeriod).themes.find(t=>t.id===id);
 if(!theme)return openJournal();
 if(!confirmed&&round&&round.done.length<10){
  modal('还有一组练习没做完',`<p class="hint">已练 ${round.done.length} / 10。开始「${theme.label}」专项会替换当前小组，保留错题和作答记录。</p>`,btn('resumeRound','继续原练习','play','btn')+btn('field:replace:'+id,'开始新一组','target','primary'));
  return;
 }
 const ids=fieldMix(theme);
 if(ids.length!==10)return toast('该场景可用的牌局不足十副');
 round={ids,key:theme.key,theme:id,focused:true,done:[]};keep('run2',round);roundStart(0);
}
function fieldClick(action,id,page){
 if(action==='book')return fieldMountBook(id==='1',+page||0);
 if(action==='refresh')return $('fieldBook')?fieldMountBook():openJournal();
 if(action==='start'||action==='replace')return fieldStart(id,action==='replace');
 if(action==='back'){leaveMatch();library(true);return}
 const entry=fieldFind(id);
 if(!entry||!fieldRed(entry.row.kind))return toast('该题已更新，请重新选择');
 if(action==='branch')return fieldContinue(entry);
 if(action==='review'){
  if(!matchLive)enterMatch(true);
  openPost(entry.d.data);postSelect(entry.row.i);return;
 }
 if(action==='retry'){
  const x=fieldQuestion(entry);
  closeModal();setPos(x.p,'train',false,false,id);window.scrollTo(0,0);
 }
}
