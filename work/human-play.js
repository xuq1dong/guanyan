// Separate resume slots let an upgrade match and a recorded single deal coexist.
let matchSlot='match1';
const matchRoute=()=>matchSlot==='human1'?'#human':'#play';
function humanRandom(except){
 const ids=HumanBook.ids;
 let id;do{id=ids[matchRand()%ids.length]}while(id===except);
 return id;
}
function humanDeal(id,chair=4){
 const book=HumanBook.read(id,chair);
 return Match.create({seed:matchRand(),human:{id,chair:book.chair}});
}
function humanConfig(){
 stopMatchBot();
 const q=game.book,active=q&&game.board.turn!==-1;
 modal('真人同牌训练',`<div class="hb-intro"><strong>11,925 副真人牌谱</strong><p>从进还贡后的手牌开始，沿用这副的级牌、四家手牌和首出顺序。每副独立结算，随机实战的升级进度单独保留。</p></div>
 <div class="hb-pick"><label>全库副号<input id="hbId" type="number" inputmode="numeric" min="1" max="14823" step="1" placeholder="留空随机抽一副"></label>
 <label>我坐哪里${select('hbChair',[[4,'首出位置'],[0,'原座位 1'],[1,'原座位 2'],[2,'原座位 3'],[3,'原座位 4']],4,'选择原座位')}</label></div>
 <div class="hb-presets">试一副　${[[170,3],[3193,2],[9662,1]].map(([n,s])=>btn('match:sample','#'+n,'','btn mini','data-hand="'+n+'" data-seat="'+s+'"')).join('')}</div>
 <p class="hint" id="hbNote" role="status">副号沿用原库 1 至 14,823，已排除出牌声明有歧义的牌谱。</p>
 <p class="hint">另外三家先按原谱出牌。一旦你的用牌或声明改变，三家改由本机 AI 续打。赛后逐手对照你、真人、guandan-rl 和掼研模拟的选择。</p>
 ${active?'<p class="m-alert">开新副会替换当前未完成的同牌训练。</p>':''}
 <small class="hb-credit">来源　CardKS / KSCB · Lin 等 · CC BY-NC 4.0 · 已筛选并转换牌面编码</small>`,
 btn('close','返回牌桌','','btn')+btn('match:beginHuman',active?'替换并开始':'开始同牌','play','primary'));
}
function humanBegin(){
 const raw=$('hbId');
 const id=raw.value===''&&!raw.validity.badInput?humanRandom(game.book?.id):raw.valueAsNumber;
 if(!HumanBook.has(id)){
  const next=HumanBook.ids.find(n=>n>id)||HumanBook.ids[0];
  $('hbNote').innerHTML='该副号无效或含歧义，未收录。'+btn('match:sample','选用 #'+next,'','link','data-hand="'+next+'"');
  raw.focus();return;
 }
 switchMatch('human1',humanDeal(id,+$('hbChair').value));
}
function switchMatch(slot,fresh=null){
 if(fieldBranch||post||matchLost)return;
 stopMatchBot();rackLeave();closeModal();
 if(fresh){
  if(matchSlot!==slot){
   try{matchSaved=localStorage.getItem('gy1.'+slot);matchSynced=true}
   catch{matchSaved=null;matchSynced=false}
   if(matchSaved){
    loadMatch(slot);drawMatch();queueBot();toast('已恢复之前的同牌训练，请确认后再换副');return;
   }
  }
  matchSlot=slot;game=fresh;tributePick=null;matchPicked=[];matchLost=matchPaused=false;saveMatch();
 }else loadMatch(slot);
 keep('playSlot',matchSlot);
 history.replaceState(null,'',matchRoute());
 if(game.board.turn===-1)fieldQueue(Match.snapshot(game));
 drawMatch();window.scrollTo(0,0);queueBot();
}
function humanHeading(){
 const q=game.book;
 return `<span class="hb-id">#${q.id} · 座位 ${q.chair+1}</span>`;
}
function humanActions(){
 return btn('post:current','逐手复盘 · '+game.events.filter(e=>!e.p).length+' 手','book','primary')+
  btn('match:repeatHuman','重打这副','repeat','btn')+btn('match:nextHuman','再抽一副','arrow','btn');
}
function humanStatus(){
 if(game.split==null)return game.board.turn===-1?'全程与原谱一致':'按原谱跟打';
 return '第 '+(game.split+1)+' 步分岔 · AI 续打';
}
function humanControls(){
 if(fieldBranch)return btn('field:back','回错题本','','btn mini');
 if(matchLost)return '';
 const practice=btn('topic:home','真人专项','target','btn mini hb-open');
 if(game.book)return btn('match:random','随机实战','','btn mini')+btn('match:pickHuman','选牌谱','book','btn mini hb-open')+practice;
 return btn('match:human','真人同牌','book','btn mini hb-open')+practice+btn('match:new','新开一场','dice','btn mini');
}
