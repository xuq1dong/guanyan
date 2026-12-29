function modal(title,body,foot='',cls=''){
 const d=$('dialog');
 d.className=cls;
 d.innerHTML=`<div class="modalhead"><h2>${title}</h2>${btn('close','','close','x','aria-label="关闭"')}</div><div class="content">${body}</div>${foot?`<div class="modalfoot">${foot}</div>`:''}`;
 if(!d.open)d.showModal();
}
function closeModal(){if($('dialog').open)$('dialog').close()}
const zones=()=>edit.h.concat([edit.table,edit.dead]);
function editor(to,newgame=false){
 edit=newgame?example('自定义牌局',['','','',''],'',[0,27,27,27],pos.L):clone(pos);
 zone=to;
 modal('编辑牌局','<div id="editor"></div>',`<div class="small bad grow" id="err"></div>${btn('close','取消','','ghost')}${btn('apply',mode==='train'?'保存并出题':mode==='arrange'?'保存并理牌':'保存并求解','check','primary')}`,'editor');
 updateEditor();
}
function updateEditor(focus=false){
 const all=zones(),h=all[zone],L=edit.L,t=E.identify(edit.table,L),total=all.flat(),remain=108-total.length;
 const inHand=zone>0&&zone<4,board=zone===4;
 const used=Array(54).fill(0);for(let x of total)used[x]++;
 const pill=x=>card(x,'pickcard'+(used[x]===1?' used':''),'add:'+x,(used[x]===2?'disabled':'')+' aria-label="添加'+E.str(x)+'" data-left="'+(2-used[x])+'"',L);
 const seats=[[3,'上家出牌'],[2,'对家出牌'],[1,'下家出牌']];
 $('editor').innerHTML=`<div class="between"><div class="inline"><label for="editL">本局级牌</label>${select('editL',levels,L,'本局级牌')}${select('editBank',[[0,'我方打级'],[1,'对方打级']],edit.bank||0,'打级一方')}<span class="warn small">♥${E.face(L)} 逢人配</span></div>${btn('clearall','清空牌局','repeat','link')}</div>
 <div class="zones">${labels.map((x,i)=>btn('zone:'+i,`${x} <b class="num">${i>0&&i<4?edit.n[i]:all[i].length}</b>`,'',i===zone?'on':'')).join('')}</div>
 <div class="between panelrow"><div class="row">
 ${inHand?`<label class="inline">余牌数 <input id="leftnum" type="number" min="0" max="27" value="${edit.n[zone]}"></label> <span class="muted small">含已知 ${h.length} 张，填 0 表示已出完</span>`:board?`${select('editOwner',seats,edit.owner,'上一次出牌的人')}${!h.length?'<span class="muted small">桌面为空，由我领出</span>':t.length?select('editTop',t.map(m=>[E.key(m),E.name(m)]),edit.decl,'指定牌型'):'<span class="warn small">待组成合法牌型</span>'}`:zone===0?`<b>已选 ${h.length} / 27 张</b>${btn('fill','随机补至 27 张','dice','link small')}`:'<span class="small muted">录入记得的历史出牌，不含桌面牌，用于排除暗牌。</span>'}
 </div>${btn('clearseat',board?'改为领出':'清空所选','','link small')}</div>
 <div class="myedit">${h.length?h.map((c,i)=>card(c,'tiny','remove:'+i,'',L)).join(''):`<span class="muted">${inHand?'只知道余牌张数时，这里可留空':'从下方点牌添加，点击已选牌移除'}</span>`}</div>
 <div class="between hint small"><span>选牌区 · 每张可选两次，右上角 ① 表示仅剩 1 张</span><span>未指定 ${remain} 张</span></div>
 <div class="picker">${[0,1,2,3].map(s=>Array.from({length:13},(_,i)=>pill(4*(12-i)+s)).join('')).join('')}</div>
 <div class="between"><div class="inline jokers">${pill(53)+pill(52)}</div>${edit.out.length===2?`<div class="inline">先出完 ${select('first',edit.out.map(i=>[i,seat[i]]),edit.out[0],'头游归属')}</div>`:`<span class="muted small">我 → 下家 → 对家 → 上家</span>`}</div>`;
 checkEditor();
}
function checkEditor(){
 let err='';
 try{
  E.normalize(edit);
  if(mode==='arrange'&&(edit.table.length||edit.h[0].length!==27))err='起手理牌需要 27 张手牌且由我领出';
 }catch(e){err=e.message}
 $('err').textContent=err;
 document.querySelector('[data-a="apply"]').disabled=!!err;
}
function setLeftNum(n){
 edit.n[zone]=n;
 edit.out=edit.out.filter(x=>x!==zone);
 if(!n)edit.out.push(zone);
}
function editEvent(a,n){
 const h=zones()[zone];
 switch(a){
 case 'zone':zone=n;break;
 case 'add':
  if(zone<4&&h.length>=27)return toast('每家最多 27 张');
  if(zone===4&&h.length>=10)return toast('单手最多 10 张');
  h.push(n);
  if(zone>0&&zone<4&&h.length>edit.n[zone])setLeftNum(h.length);
  if(zone===4&&edit.n[edit.owner]>27-h.length&&edit.h[edit.owner].length<=27-h.length)edit.n[edit.owner]=27-h.length;
  break;
 case 'remove':h.splice(n,1);break;
 case 'clearseat':h.length=0;break;
 case 'clearall':edit=example('自定义牌局',['','','',''],'',[0,27,27,27],edit.L);zone=0;break;
 case 'fill':{
  const pool=E.minus(E.deck,zones().flat());
  if(pool.length+h.length<27)return toast('余牌不足');
  edit.h[0]=E.deal({h:[h],n:[27],pool},Math.random).h[0];break;
 }
 case 'apply':{
  if(edit.title===pos.title)edit.title='自定义牌局';
  if(edit.publicLog){try{checkedLog(edit)}catch{delete edit.publicLog;toast('已更改牌局条件，移除原来的逐手记录')}}
  const p=clean(edit);
  closeModal();setPos(p);return;
 }
 default:return;
 }
 updateEditor();
}
function examples(){
 modal('示例牌局',`<div class="list">
 ${btn('depthDemo',`<div><h3>起手深度分析</h3><div class="muted small">第 007 副　·　我领出　·　27 张手牌</div></div><div class="inline good">扩大候选 ${ic('arrow')}</div>`,'','item')}
 ${[[23,'打 8，三带对还是单出？'],[3,'保留对 A 还是先出？']].map(([i,t])=>btn('demoAI:'+i,`<div><h3>${t}</h3><div class="muted small">完整公开牌谱　·　第 ${dnum(i)} 题　·　${drills[i].n[0]} 张手牌</div></div><div class="inline good">guandan-rl ${ic('arrow')}</div>`,'','item')).join('')}
 ${cases.map((p,i)=>btn('case:'+i,`<div><h3>${p.title}</h3><div class="muted small">打 ${E.face(p.L)}　·　${p.h[0].length} 张手牌　·　${p.table.length?seat[p.owner]+'出'+E.name(E.normalize(p).top):'我领出'}</div></div><div class="inline good">${E.normalize(p).known?'明牌精算':'掼研模拟'} ${ic('arrow')}</div>`,'','item')).join('')}</div>`)
}
function save(){
 modal('保存牌局',`<label>牌局名称<input id="name" maxlength="32" value="${esc(pos.title)}"></label><p class="hint">牌局、模拟次数、随机种子和指定出法会保存在当前浏览器。需要跨设备使用时，可在「我的牌谱」导出牌局文件。</p>`,btn('export','导出文件','down','link')+btn('saveok','确认保存','book','primary'));
 $('name').select();
}
function exportPos(p){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}));
 a.download=p.title.replace(/[\\/:*?"<>|]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function library(mist=false){
 const key=mist?'mistakes':'library',items=load(key,[]);
 modal(mist?'错题本':'我的牌谱',`${mist?'<p class="hint">这里也收录与 AI 首选不同的出法，方便重练。意见不同不一定代表失误。</p>':`<div class="backup-line"><div>牌谱、错题和练习进度<small>备份可用「导入牌局文件」合并</small></div>${btn('backup','全部备份','down','link')}</div>`}<div class="list">${items.length?items.map((p,i)=>`<div class="item"><button class="grow" data-a="${mist?'redo':'open'}:${i}"><strong>${esc(p.title)}</strong><span class="muted small">打 ${E.face(p.L)} · ${p.h[0].length} 张</span></button>${mist?btn('redo:'+i,'重练','repeat','link'):btn('download:'+i,'','down','link','title="导出"')}${btn('delete:'+i+':'+key,'','trash','link','title="删除"')}</div>`).join(''):`<div class="empty">${ic('book')}${mist?'暂无错题':'还没有保存的牌局'}</div>`}</div>`,mist?btn('random','继续训练','arrow','primary'):`${btn('recordWindow','录入牌谱','edit','link')}<label class="btn file">导入牌局文件<input id="file" type="file" accept=".json,application/json"></label>${atHome?'':btn('save','保存当前牌局','book','primary')}`);
 if(mist)fieldMountBook();
}
