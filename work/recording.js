const facesText='23456789TJQKA',suitsText='SHCD';
function textCard(code){
 const c=code.toUpperCase().replace(/10/g,'T').replace('黑桃','S').replace('红桃','H').replace('红心','H').replace('梅花','C').replace('方块','D').replace('方片','D').replace('♠','S').replace('♥','H').replace('♣','C').replace('♦','D').replace(/\uFE0F/g,'');
 if(['X','小王'].includes(c))return 52;
 if(['Y','大王'].includes(c))return 53;
 if(c.length===2){
  const [s,r]=suitsText.includes(c[0])?[...c]:[c[1],c[0]];
  if(suitsText.includes(s)&&facesText.includes(r))return 4*facesText.indexOf(r)+suitsText.indexOf(s);
 }
 throw Error('无法识别「'+code.slice(0,14)+'」，请写花色和点数');
}
function textCards(line,cap=27){
 const parts=line.trim().split(/[\s，、,]+/).filter(Boolean);
 if(parts.length>cap)throw Error('本行最多 '+cap+' 张牌');
 return parts.map(textCard);
}
function recordedMove(row,L,turn,top){
 if(Array.isArray(row)){
  if(row.length!==4||turn!==row[0]||!Array.isArray(row[3])||row[3].length>10||row[3].some(x=>!Number.isInteger(x)||x<0||x>53))throw Error('出牌人或牌面无效');
  const m=unpack(row.slice(1),L,top);
  if(!m||JSON.stringify(rankKey(m,L))!==JSON.stringify(row.slice(1)))throw Error('声明或压牌关系不成立');
  return m;
 }
 const mark=row.match(/^(我|下家|对家|上家)\s*[:：]\s*/);
 if(mark){
  if(mark[1]!==seat[turn])throw Error('应轮到'+seat[turn]+'出牌');
  row=row.slice(mark[0].length);
 }
 if(/^(过|不出|过牌|pass|-)$/i.test(row.trim())){
  if(!top)throw Error('领出不能过牌');
  return E.pass;
 }
 const decl=row.match(/\s*@(\d+)$/);
 const cs=textCards(decl?row.slice(0,decl.index):row,10);
 const ms=E.identify(cs,L,top);
 if(!ms.length)throw Error(top?'牌型不成立或压不过'+E.name(top):'牌型不成立');
 if(!decl&&ms.length===1)return ms[0];
 if(decl&&ms[+decl[1]-1])return ms[+decl[1]-1];
 throw Error('请在行尾加声明　'+ms.map((m,i)=>'@'+(i+1)+' '+E.name(m)).join('，'));
}
function importSteps(L,bank,first,own,entries,title='我的实战牌谱',preview=false){
 if(!Number.isInteger(L)||L<0||L>12||![0,1].includes(bank)||![0,1,2,3].includes(first))throw Error('级牌、打级方或首出人无效');
 if(!Array.isArray(own)||(!preview&&own.length<1)||own.length>27||own.some(x=>!Number.isInteger(x)||x<0||x>53))throw Error('请录入当前 1 到 27 张手牌');
 if(!Array.isArray(entries)||entries.length>432)throw Error('出牌记录超过 432 步');
 let n=[27,27,27,27],turn=first,top=null,owner=3,out=[],pool,all=[],events=[];
 try{pool=E.minus(E.deck,own)}catch{throw Error('当前手牌有重复或无效牌')}
 for(let j=0;j<entries.length;j++){
  const entry=entries[j];
  if(typeof entry==='string'&&!entry.trim())continue;
  try{
   if(turn===-1)throw Error('这副牌已结束');
   const m=recordedMove(entry,L,turn,top);
   if(m.c.length>n[turn])throw Error(seat[turn]+'余牌不足');
   try{pool=E.minus(pool,m.c)}catch{throw Error('与手牌或前面的记录合计，某张牌超过两张')}
   events.push([turn,...rankKey(m,L)]);all.push(...m.c);
   // Use the ordinary Guanyan turn/finish rules with placeholders for
   // unobserved cards. No inference depends on these placeholders.
   const h=n.map(k=>Array(k).fill(-1));
   h[turn].splice(0,m.c.length,...m.c);
   const v=E.advance({h,turn,top,owner,out},m);
   n=v.h.map(x=>x.length);turn=v.turn;top=v.top;owner=v.owner;out=v.out;
  }catch(e){throw Error('第 '+(j+1)+' 行　'+e.message)}
 }
 if(preview){
  if(own.length>n[0])throw Error('按记录我应剩 '+n[0]+' 张，请减少当前手牌');
  return {n,turn,top,owner,out,events,pool};
 }
 if(turn===-1||n[0]===0)throw Error('我已出完或本副已经结束，请改到之前的决策点');
 if(turn!==0)throw Error('记录结束时轮到'+seat[turn]+'。请补齐或删减动作，停在轮到我出牌之前');
 if(n[0]!==own.length)throw Error('按记录我应剩 '+n[0]+' 张，当前填了 '+own.length+' 张');
 const table=top?top.c.slice():[];
 const p={title,L,bank,h:[E.sorted(own),[],[],[]],table,n,owner:top?owner:3,out,dead:all.slice(0,all.length-table.length),decl:top?E.key(top):''};
 if(events.length)p.publicLog=events;
 E.normalize(p);return p;
}
function checkedLog(p){
 if(p.publicLog==null)return undefined;
 if(!Array.isArray(p.publicLog)||!p.publicLog.length||p.publicLog.some(x=>!Array.isArray(x)))throw Error('牌谱记录格式不正确');
 const raw=importSteps(p.L,p.bank,p.publicLog[0][0],p.h[0],p.publicLog);
 // The order of dead cards may differ after removing a duplicate table card.
 // The chronological log above is still replayed and validated move by move.
 if(JSON.stringify(E.sorted(p.dead))!==JSON.stringify(E.sorted(raw.dead))||
    ['n','h','owner','table','decl','out'].some(k=>JSON.stringify(p[k])!==JSON.stringify(raw[k])))throw Error('牌谱与当前手牌、桌面或余牌数不一致');
 return raw.publicLog;
}
function recordText(events,L){
 let top=null,owner=3,out=[],n=[27,27,27,27];
 return events.map(([s,k,r,c],j)=>{
  const label=seat[s]+'：';
  const ms=k?E.identify(c,L,top):[E.pass];
  const i=ms.findIndex(m=>rankKey(m,L)[0]===k&&rankKey(m,L)[1]===r);
  if(i<0)throw Error('第 '+(j+1)+' 步的牌型无法还原');
  const h=n.map(size=>Array(size).fill(-1));
  h[s].splice(0,c.length,...c);
  const next=E.advance({h,turn:s,top,owner,out},ms[i]);
  n=next.h.map(x=>x.length);top=next.top;owner=next.owner;out=next.out;
  if(!k)return label+'过';
  return label+c.map(E.str).join(' ')+(ms.length>1?' @'+(i+1):'');
 }).join('\n');
}
function fillRecord(p){
 const events=p.publicLog||[];
 $('recL').value=p.L;$('recBank').value=p.bank||0;$('recStart').value=events[0]?.[0]??0;
 $('recHand').value=p.h[0].map(E.str).join(' ');
 $('recMoves').value=recordText(events,p.L);
 $('recName').value=p.title;
 checkRecord();
}
function readRecord(){
 const lines=$('recMoves').value.trim().split(/\r?\n/);
 return importSteps(+$('recL').value,+$('recBank').value,+$('recStart').value,textCards($('recHand').value),lines,$('recName').value.trim()||'我的实战牌谱');
}
function checkRecord(){
 const output=$('recordResult');if(!output)return;
 let v;
 try{
  v=readRecord();
  const top=E.normalize(v).top;
  output.className='good small';output.textContent='已核对 '+(v.publicLog?.length||0)+' 步　余牌 '+v.n.join(' / ')+'　'+(top?seat[v.owner]+'出'+E.name(top):'我领出');
 }catch(e){
  output.className='warn small';output.textContent=e.message;
 }
 for(const b of document.querySelectorAll('#dialog [data-a^="recordGo:"]'))b.disabled=!v;
 return v;
}
function recordExample(){
 const d=drills[23],h=d.replay;
 const events=h.moves.map(([s,...m])=>[(s+4-h.seat)%4,...m]);
 fillRecord(importSteps(d.L,d.bank,events[0][0],d.h[0],events,'实战录入示例 · 024'));
}
function recordWindow(){
 modal('录入公开牌谱',`<div class="record-form"><div class="between"><div class="inline">${select('recL',levels,pos.L,'级牌')}${select('recBank',[[0,'我方打级'],[1,'对方打级']],pos.bank||0,'打级一方')}${select('recStart',seat.map((t,i)=>[i,t+'首出']),0,'首出座位')}</div>${btn('recordExample','载入示例','book','link')}</div>
 <div class="tally-open">${btn('tally:start','点牌记谱','edit','btn mini')}${load('tally2',null)?btn('tally:resume','继续草稿','repeat','link small'):''}${btn('tally:blank','新开一副','','link small')}</div>
 <label>名称<input id="recName" type="text" maxlength="32" value="我的实战牌谱"></label>
 <label>我的当前手牌<textarea id="recHand" maxlength="230" rows="2" placeholder="例如 S6 H6 H6 C8 D8 D9" spellcheck="false"></textarea></label>
 <p class="hint">空格分隔。S 黑桃、H 红桃、C 梅花、D 方块，X 小王、Y 大王。也可写 ♠6、6♠ 或黑桃6。</p>
 <label>从首出到当前的公开记录<textarea id="recMoves" maxlength="24000" rows="8" placeholder="每行一手，过牌写「过」。可写座位名。&#10;我：S3 H3&#10;下家：过&#10;对家：过&#10;上家：S5 D5" spellcheck="false"></textarea></label>
 <p class="hint">从每家 27 张开始，停在自己行动之前。座位按我、下家、对家、上家轮转。逢人配若有多种声明，按提示在行尾加 @编号。</p>
 <div id="recordResult" aria-live="polite"></div></div>`,btn('recordGo:train','用这局训练','target','btn')+btn('recordGo:solver','求解当前局面','play','primary'),'bigger recording');
 if(pos.publicLog)fillRecord(pos);
 else if(pos.drill!=null&&pos.ply==null){
  const d=drills[pos.drill],h=d.replay;
  const ev=h.moves.map(([s,...m])=>[(s+4-h.seat)%4,...m]);
  fillRecord(importSteps(d.L,d.bank,ev[0][0],d.h[0],ev,'实战录入示例 · '+dnum(d.i)));
 }else checkRecord();
}
function ownTimeline(){
 const events=pos.publicLog;
 modal('我的公开牌谱',`<p class="hint">打 ${E.face(pos.L)}　·　${pos.bank?'对方':'我方'}打级　·　已走 ${events.length} 步。返回此前的决策点将保留当时能看到的记录。</p>
 <div class="log history">${events.map(([p,k,r,c],j)=>{
  const m=k?unpack([k,r,c],pos.L):E.pass;
  return `<div class="logrow ${p?'':'mine'}"><span class="muted small">${j+1}</span><strong>${seat[p]}</strong><b>${m?E.name(m):E.kind[kinds[k]]}</b><span>${faces(c)}</span><small></small>${p?'':btn('prior:'+j,'重练','','link small')}</div>`;
 }).join('')}</div>`,btn('recordWindow','编辑记录','edit','link')+btn('close','返回牌桌','','btn'),'bigger');
 const panel=document.querySelector('#dialog .content');panel.scrollTop=panel.scrollHeight;
}
function ownPrior(j){
 const ev=pos.publicLog;
 if(!ev||ev[j]?.[0]!==0)return;
 const cards=pos.h[0].concat(...ev.slice(j).filter(x=>x[0]===0).map(x=>x[3]));
 const p=importSteps(pos.L,pos.bank,ev[0][0],cards,ev.slice(0,j),'回练 · 第 '+(j+1)+' 步');
 closeModal();setPos(p,'train');
}
