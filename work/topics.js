// One independent queue per topic. Actual hands never enter an AI request or
// a scoring decision. Only the exact, after-the-fact comparison uses them.
const phaseBank=/*PHASES*/{};
const topicBank={...phaseBank,.../*TOPICS*/{}};
const isPhase=k=>Object.hasOwn(phaseBank,k);
const topicKinds={
 opening:['首出规划','27 张牌在手，先走哪一组？比较手数、长牌和下一圈牌权。','layers'],
 reserve:['保炸拆牌','为了顺子、连对或跟牌，值得拆掉同点炸弹吗？','crown'],
 tempo:['中盘控牌','领出时控制节奏，跟牌时决定拿回牌权要花多少代价。','solve'],
 signals:['对家信号','读对家最近的出牌。该让他领出，还是帮他挡住上家？','repeat'],
 clash:['人机分歧','真人与两个 AI 选了不同的打法。你站哪一边？','layers'],
 bomb:['炸弹时机','对手掌握牌权。现在开炸，还是把炸弹留在手里？','crown'],
 team:['对家配合','判断该不该压对家，或怎样领出能送对家走。','repeat'],
 swing:['关键级差','两种普通出法，实际分牌下最优续打能相差两到三级。','chart']
};
const topicRefs=new Map(Object.entries(topicBank).flatMap(([k,rows])=>rows.map(ref=>[ref[0],{k,ref}])));
let topicLive=false,topicBack='',topicKind='',topicState={},topicItem=null,topicPicks=[],topicLook=null,topicStage='all';
const topicStages={all:'全部',start:'起手',mid:'中盘',end:'残局'};
const topicStageFor=k=>isPhase(k)?['opening','reserve'].includes(k)?'start':'mid':'end';
const topicCounts=[10,20,50,100];
function topicValidate(raw){
 const valid=(ok)=>{if(!ok)throw Error('真人专项记录与题库不匹配')};
 const res={};
 valid(raw&&typeof raw==='object'&&!Array.isArray(raw));
 for(const [k,b] of Object.entries(raw)){
  valid(Object.hasOwn(topicKinds,k)&&b?.history&&typeof b.history==='object'&&!Array.isArray(b.history));
  const history={};
  function check(id,i){
   const q=topicRefs.get(id);
   valid(q?.k===k&&Number.isInteger(i)&&i>=0&&i<(isPhase(k)?q.ref[6]:q.ref[6].length));
  }
  for(const [id,entry] of Object.entries(b.history)){
   valid(String(+id)===id&&Number.isSafeInteger(entry?.tries)&&entry.tries>0);
   check(+id,entry.picked);history[id]={tries:entry.tries,picked:entry.picked};
   if(isPhase(k)){
    if(entry.flag!=null){valid(Object.hasOwn(phaseLabels,entry.flag));history[id].flag=entry.flag}
    if(entry.pin!=null){valid(typeof entry.pin==='boolean');history[id].pin=entry.pin}
   }
  }
  const r=b.run;
  let run=null;
  if(r){
   const {ids,done,at}=r;
   valid(Array.isArray(ids)&&ids.length>=1&&ids.length<=100&&new Set(ids).size===ids.length&&Array.isArray(done)&&done.length<=ids.length);
   valid(Number.isInteger(at)&&at>=0&&at<=done.length&&done.length-at<=1);
   ids.forEach((id,i)=>check(id,i<done.length?done[i]:0));
   run={ids,done,at};
  }
  res[k]={history,run};
 }
 return res;
}
function topicRead(){
 try{return topicValidate(load('topic1',{}))}catch{toast('专项进度无法还原');return {}}
}
function topicMerge(raw){
 const state=topicRead();
 if(raw!=null)for(const [k,v] of Object.entries(topicValidate(raw))){
  const b=state[k]??={history:{}};
  b.history={...v.history,...b.history};b.run??=v.run;
 }
 return state;
}
let topicSaved=null;
function topicSave(){
 const old=JSON.stringify(load('topic1',{}));
 if(old!==topicSaved){
  toast('另一页已更新专项进度，已重新载入');topicEnter();return false;
 }
 if(!keep('topic1',topicState))return true;
 topicSaved=JSON.stringify(topicState);return true;
}
function topicRoute(hash){history.replaceState(null,'',hash||location.pathname+location.search)}
function topicEnter(resume=false,stage=null){
 const fromHome=atHome;
 homeHide();
 phaseStop();
 if(stage&&Object.hasOwn(topicStages,stage))topicStage=stage;
 else if(!topicLive)topicStage='all';
 if(!topicLive){
  topicBack=(fromHome||post&&matchBack==='#home')?'#home':matchLive?matchRoute():(location.hash.startsWith('#topics')?'':location.hash);
  if(matchLive)leaveMatch();
  closeModal();topicLive=true;
  $('workspace').parentElement.hidden=true;$('topics').hidden=false;nav();
 }
 topicSaved=JSON.stringify(load('topic1',{}));
 topicState=topicRead();topicLook=null;
 const k=load('topicLast','');
 if(resume&&Object.hasOwn(topicKinds,k)&&topicState[k]?.run)return topicResume(k);
 topicRoute('#topics'+(topicStage==='all'?'':'/'+topicStage));topicKind='';topicItem=null;topicMenu();window.scrollTo(0,0);
}
function topicLeave(back=true,hashChanged=false){
 phaseStop();
 const where=topicBack;topicLive=false;topicLook=null;topicItem=null;
 closeModal();$('topics').hidden=true;$('topics').innerHTML='';
 $('workspace').parentElement.hidden=false;
 if(!hashChanged)topicRoute(back?where:'');
 if(atHome)return;
 if(back&&where==='#home')return homeOpen();
 if(!$('left').children.length)setPos(pos,'train');else{nav();drawHand()}
 if(back&&['#human','#play'].includes(where))enterMatch(false,where==='#human'?'human1':'match1');
 window.scrollTo(0,0);
}
function topicGap(id,i){
 const v=topicRefs.get(id).ref[6];return Math.max(...v)-v[i];
}
function topicPending(k){
 return Object.entries(topicState[k]?.history||{}).filter(([id,x])=>isPhase(k)?phasePinned(x):topicGap(+id,x.picked)>0).map(([id])=>+id);
}
function topicShuffle(ids){
 for(let i=ids.length-1;i>0;i--){const j=matchRand()%(i+1);[ids[i],ids[j]]=[ids[j],ids[i]]}
 return ids;
}
function topicStart(k,redo=false,replace=false){
 if(!Object.hasOwn(topicKinds,k))return;
 const b=topicState[k]??={history:{}};
 const size=Number($('topicLength')?.value||load('topicLength',10));
 const n=topicCounts.includes(size)?size:10;keep('topicLength',n);
 if(!replace&&b.run&&b.run.at<b.run.ids.length){
  return modal('重新组题',`<p>本组已答 ${b.run.done.length} / ${b.run.ids.length} 题。换组会替换当前队列，已答记录仍保留。</p>`,
   btn('close','取消')+btn('topic:replace'+(redo?'Redo':'')+':'+k,'确认换组','repeat','primary'));
 }
 closeModal();
 const all=topicShuffle(topicBank[k].map(ref=>ref[0]));
 const pool=redo?topicShuffle(topicPending(k)):all.sort((a,c)=>Number(!!b.history[a])-Number(!!b.history[c]));
 if(!pool.length)return toast('暂无待重练题');
 b.run={ids:pool.slice(0,n),done:[],at:0};
 if(topicSave())topicResume(k);
}
function topicResume(k){
 if(!topicState[k]?.run)return;
 topicKind=k;topicLook=null;keep('topicLast',k);topicRoute('#topics/run');topicOpen();
}
function topicOpen(){
 phaseStop();
 const {ids,at}=topicState[topicKind].run,i=topicLook??at;
 topicPicks=[];window.scrollTo(0,0);
 if(i===ids.length){topicItem=null;topicReport();return}
 const {ref}=topicRefs.get(ids[i]);
 topicItem={...topicSpot(ref),ref,i};
 topicDraw();
}
function topicAnswer(index){
 const b=topicState[topicKind],r=b.run,x=topicItem;
 if(!x||!x.moves[index]||r.done.length!==r.at||topicLook!=null||r.ids[r.at]!==x.ref[0])return;
 const id=x.ref[0];r.done.push(index);
 b.history[id]={picked:index,tries:1+(b.history[id]?.tries||0)};
 if(isPhase(topicKind))b.history[id].flag=phaseStatus(x,index).flag;
 if(!topicSave())return;
 topicPicks=[];topicDraw();
 $('topicReview').scrollIntoView({block:'start'});
}
function topicClick(k,arg){
 if(k==='home')return topicEnter();
 if(!topicLive)return;
 const r=topicState[topicKind]?.run,x=topicItem,n=Number(arg);
 if(k==='stage'){
  if(!Object.hasOwn(topicStages,arg))return;
  keep('topicLength',Number($('topicLength').value));
  return topicEnter(false,arg);
 }
 if(isPhase(topicKind)&&k.startsWith('phase'))return phaseClick(k,arg);
 switch(k){
 case 'leave':return topicLeave();
 case 'help':return topicHelp();
 case 'start':case 'redo':case 'replace':case 'replaceRedo':
  return topicStart(arg,k==='redo'||k==='replaceRedo',k.startsWith('replace'));
 case 'resume':return topicResume(arg);
 case 'past':return topicPast();
 case 'pick':
  if(!x||x.i<r.done.length&&!x.trialMode)return;
  topicPicks=topicPicks.includes(n)?topicPicks.filter(j=>j!==n):[...topicPicks,n];
  return topicChoices();
 case 'clear':topicPicks=[];return topicChoices();
 case 'answer':return x?.trialMode?phaseCompare(x,n):topicAnswer(n);
 case 'next':
  if(!x||topicLook!=null||r.done.length!==r.at+1)return;
  r.at++;if(topicSave())topicOpen();return;
 case 'look':
  if(!r||!Number.isInteger(n)||n<0||n>=r.done.length)return;
  topicLook=n;return topicOpen();
 case 'report':topicLook=null;return topicOpen();
 case 'trace':return topicTrace();
 }
}
