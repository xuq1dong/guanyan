// One destination per task. The home example never writes a game or an answer.
let atHome=false;
const hubSections={
 learn:['训练','target','单独练一手，答完马上看讲解。',[
  ['topics','真人专项','从 800 副真人牌局中选起手、中盘或残局。','layers'],
  ['round','十题小练','选一个主题，每局练一手，打完看本组小结。','target'],
  ['drills','经典残局','200 道模拟题，按题号或牌型挑选。','book'],
  ['train','自由练习','沿用当前牌面，也可以自己编辑或随机换题。','dice']]],
 play:['实战','play','打完整副牌，名次确定后自动打开逐手复盘。',[
  ['random','随机升级赛','从打 2 到过 A，和三家 AI 连续打，自动保存双方级别。','crown'],
  ['human','真人同牌','抽一副真人比赛牌谱，或自己选副号和座位。每副单独结算。','layers']]],
 review:['复盘','chart','回看每一步，再练一次没打好的牌。',[
  ['past','往局复盘','查看最近 20 副实战，回到出牌时的局面。','book'],
  ['mistakes','错题本','重练一手，或从原来的局面继续打。','repeat'],
  ['journal','训练档案','查看薄弱环节，安排针对性练习。','chart'],
  ['demo','示例复盘','还没有打完一副？先看一份完整示例。','eye']]],
 tools:['工具','sliders','研究自己的牌，或把线下牌局记下来。',[
  ['solver','牌局求解','输入手牌和桌面，比较不同出法，支持明牌精算。','solve'],
  ['arrange','起手理牌','录入 27 张牌，比较少手数与保炸弹两种分组。','layers'],
  ['record','录入牌谱','点牌或用文字记录出牌过程，转入训练或求解。','edit'],
  ['library','我的牌谱与备份','查看保存的牌局，导出或导入本机训练记录。','library']]]
};
const hubDirect={learn:'topics',play:'random',review:'past',tools:'solver'};
function homeNav(){
 const active=atHome?'home':post?'review':matchLive?'play':topicLive||mode==='train'?'learn':'tools';
 const item=(key,name,icon)=>btn('hub:'+key,name,icon,active===key?'active':'',key===active?'aria-current="page"':'');
 $('nav').innerHTML=item('home','首页','home')+Object.entries(hubSections).map(([k,[name,icon]])=>item(k,name,icon)).join('');
 if(atHome)$('tools').innerHTML=btn('hub:guide','入门指南','help','','aria-label="入门指南"');
}
function hubMenu(key){
 if(key==='home')return homeOpen();
 if(matchLive)stopMatchBot();
 if(key==='guide')return homeGuide();
 const [title,,info,entries]=hubSections[key];
 modal(title,`<p class="hh-intro">${info}</p><div class="hh-list">${entries.map(([id,name,desc,icon])=>
  btn('go:'+id,`<span class="hh-badge">${ic(icon)}</span><span><strong>${name}</strong><small>${desc}</small></span>${ic('arrow')}`,'','hh-row')).join('')}</div>`,
 btn('hub:guide','入门指南','help','link')+btn('close','返回','','btn'),'hh-modal');
}
function homeGuide(){
 modal('第一次用掼研',`<article class="hh-guide">
  <h3>先试一手</h3><p>首页有一道真人比赛题。你和正对面的「对家」是一队，两侧是对手。点一种出法，马上看原因。练习示例不计入成绩。</p>
  <h3>想练牌，就选「训练」</h3><p>建议从「真人专项 → 残局 → 对家配合」开始。点手牌再确认出牌，或点「过牌」。在起手和中盘题里，点组合只会选中，确认后才提交。</p>
  <h3>想打完整一副，就选「实战」</h3><p>「随机升级赛」可以连打到过 A。「真人同牌」从真实比赛开始，你改出后由 AI 续打。两个模式各自存档。想慢慢看，可以把牌速调成「慢速」。</p>
  <h3>打完去「复盘」</h3><p>整副名次确定后自动逐手分析。先看「可改进」，再去错题本重练。暗牌模拟是估计，明牌精算看原底牌，两者的结论有时不同。</p>
  <h3>有自己的牌，就选「工具」</h3><p>只想理牌就选「起手理牌」。想问某手怎么打就选「牌局求解」。数据存在当前浏览器，换设备前请到「我的牌谱与备份」导出。</p>
  </article>`,btn('close','知道了','','btn')+btn('hub:home','去首页试一手','play','primary'),'bigger hh-modal');
}
function homeOpen(){
 closeModal();atHome=true;
 if(topicLive)topicLeave(false,true);
 if(matchLive)leaveMatch();
 history.replaceState(null,'',location.pathname+location.search);
 $('workspace').parentElement.hidden=true;$('arena').hidden=true;$('topics').hidden=true;
 $('home').hidden=false;homeNav();homeDraw();window.scrollTo(0,0);
}
function homeHide(){
 if(!atHome)return;
 atHome=false;$('home').hidden=true;$('home').innerHTML='';
 $('workspace').parentElement.hidden=false;
}
function homeWorkspace(which){
 homeHide();
 if(matchLive)leaveMatch();
 if(topicLive)topicLeave(false,true);
 history.replaceState(null,'','#'+which);
 if(which!==mode)switchMode(which);
 else if(!$('left').children.length)setPos(pos,which);
 else{nav();drawHand()}
 window.scrollTo(0,0);
}
function homeGo(id){
 closeModal();
 if(id==='home')return homeOpen();
 if(['solver','train','arrange'].includes(id))return homeWorkspace(id);
 if(['topics','resume','team'].includes(id)){
  const last=load('topicLast','');
  if(id==='resume'&&topicLive)topicLeave(false);
  topicEnter(id==='resume',id==='team'?'end':id==='resume'?topicStageFor(last):'all');
  if(id==='team')topicState.team?.run&&topicState.team.run.at<topicState.team.run.ids.length?topicResume('team'):topicStart('team');
  return;
 }
 if(id==='random'||id==='human'){
  if(topicLive)topicLeave(false,true);
  const slot=id==='human'?'human1':'match1';
  if(fieldBranch)leaveMatch();
  if(post)closePost();
  if(!matchLive)enterMatch(false,slot);
  else if(slot!==matchSlot)switchMatch(slot);
  return;
 }
 if(id==='demo'||id==='past'||id==='last'){
  if(topicLive)topicLeave(false,true);
  if(fieldBranch)leaveMatch();
  if(id==='demo')return postWelcome(true);
  if(id==='last'&&archivedDeals()[0]){
   if(!matchLive)enterMatch(true);
   return openPost(archivedDeals()[0].data);
  }
  return postArchive();
 }
 if(topicLive||matchLive)homeOpen();
 if(id==='round')return roundMenu();
 if(id==='drills')return pickDrill();
 if(id==='journal')return openJournal();
 if(id==='record')return recordWindow();
 if(id==='library'||id==='mistakes')return library(id==='mistakes');
}
function homeResume(){
 const rows=[];
 const match=slot=>{
  const data=load(slot,null);
  if(!data)return;
  try{
   const g=Match.resume(data);
   if(g.board.turn===-1&&!g.book&&Series.ledger(g).won===null)rows.push(['random','继续升级赛','第 '+seriesCount(g)+' 副已结算']);
   else if(g.board.turn!==-1)rows.push([g.book?'human':'random',g.book?'真人同牌 #'+g.book.id:'随机升级赛','打 '+E.face(g.L)+' · '+(g.exchange?.pending?'待进还贡':'第 '+g.trick+' 圈')]);
  }catch{}
 };
 const seriesCount=g=>(g.series?.orders.length||0)+1;
 match('match1');match('human1');
 const k=load('topicLast',''),r=topicRead()[k]?.run;
 if(r&&r.at<r.ids.length)rows.push(['resume',topicKinds[k][0],'第 '+(r.at+1)+' / '+r.ids.length+' 题']);
 if(round?.done?.length<10)rows.push(['round','十题小练','已练 '+round.done.length+' 题']);
 return rows.length?`<div class="hh-resume"><b>${ic('repeat')} 继续上次</b>${rows.map(([id,name,step])=>btn('go:'+id,`${name} <span>${step}</span>${ic('arrow')}`,'','hh-pick')).join('')}</div>`:'';
}
function homeDraw(){
 const ref=topicBank.team.find(row=>row[0]===5153);
 const {p,top}=topicSpot(ref);
 const hand=[...p.h[0]].sort((a,b)=>a-b);
 const picks={
  learn:['练一手','按场景做题，答完看真人和两个 AI 怎么选。','真人专项','十题小练','round'],
  play:['打一局','和三家 AI 从头打到尾，结束后自动复盘。','随机升级赛','真人同牌','human'],
  review:['看复盘','逐手找出关键选择，回到原来的局面再练。',archivedDeals().length?'最近一副':'示例复盘','错题本','mistakes'],
  tools:['研究手牌','录入自己的牌，理清组合，比较不同打法。','牌局求解','起手理牌','arrange']
 };
 $('home').innerHTML=homeResume()+`<section class="hh-lesson" aria-label="新手试打">
 <div class="hh-copy"><div class="hh-kicker">${ic('play')} 新手试打 <span>真人牌谱 #5153 · 不计成绩</span></div>
 <h1>对家只剩一张，<br>这手要炸吗？</h1>
 <p>对家是你的队友。他刚出了一对 K，上家过牌。你可以用红桃 9 配成四张 5，也可以让过。</p>
 <div id="hhDecision" aria-live="polite">${homeOptions()}</div></div>
 <div class="hh-table"><div class="hh-felt"></div>
 <div class="hh-opposite">对家 <b>剩 1 张</b></div>
 <div class="hh-opponent left">上家<span>过牌</span></div><div class="hh-opponent right">下家<span>剩 7 张</span></div>
 <div class="hh-dealt">${cards(top.c,'',p.L)}</div>
 <div class="hh-hand">${cards(hand,'',p.L)}</div>
 <div class="hh-caption">我的手牌　·　打 9　<span>♥ 9 逢人配</span></div></div></section>
 <section class="hh-start"><div class="between"><h2>你想怎么练？</h2>${btn('hub:guide','第一次使用？看指南','help','link')}</div>
 <div class="hh-grid">${Object.entries(picks).map(([k,[label,desc,primary,secondary,link]])=>{
  const [name,icon]=hubSections[k],first=k==='review'?archivedDeals().length?'last':'demo':hubDirect[k];
  return `<article class="hh-tile hh-${k}">${btn('hub:'+k,`<span class="hh-badge">${ic(icon)}</span><strong>${label}</strong><small>${name}${ic('chevron')}</small>`,'','hh-more')}
  <p>${desc}</p><div>${btn('go:'+first,primary,'','hh-link')+btn('go:'+link,secondary,'','hh-link')}</div></article>`;
 }).join('')}</div></section>
 <footer class="hh-foot"><span>${ic('safe')} v0.7.0　可离线使用 · 进度保存在本机浏览器</span>${btn('go:library','我的牌谱与备份','library','link')}</footer>`;
}
function homeOptions(){
 return `<div class="hh-buttons">${btn('try:pass','过牌','','primary')+btn('try:bomb','炸四张 5','','btn')}</div><small>点一种出法，马上看讲解</small>`;
}
function homeAnswer(k){
 if(!atHome)return;
 const pass=k==='pass',reset=k==='reset';
 $('home').querySelector('.hh-table').classList.toggle('fire',k==='bomb');
 $('hhDecision').innerHTML=reset?homeOptions():`<div class="hh-answer"><b>${pass?'你选了过牌，和真人及两个 AI 一致。':'你选了开炸，这手更适合过牌。'}</b>
 <p>下家若不接，对家就能领出最后一张。开炸会抢走队友的牌权，你还剩两张单牌。</p>
 <div class="hh-buttons">${btn('go:team','练对家配合','arrow','primary')+btn('try:reset','再试一次','repeat','link')}</div></div>`;
}
