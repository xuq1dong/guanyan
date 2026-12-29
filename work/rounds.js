const choicesIndex=/*TURNS*/;
const topics=[
 ['mixed','综合练习',x=>true],
 ['opening','起手 · 19 到 27 张',x=>x[2]>=19],
 ['middle','中段 · 8 到 18 张',x=>x[2]>=8&&x[2]<19],
 ['late','残局 · 1 到 7 张',x=>x[2]<8],
 ['own','我领出',x=>x[3]===0],
 ['follow','需要跟牌',x=>x[3]!==0],
 ['partner','对家出牌',x=>x[3]===2],
 ['bomb','有炸可用',x=>x[4]===1],
 ['close','对手只剩一张',x=>x[5]===1]
];
const topicLabel=k=>topics.find(x=>x[0]===k)?.[1]||'综合练习';
let inRound=false;
function validRun(r){
 if(!r||!topics.some(t=>t[0]===r.key)||!Array.isArray(r.ids)||!Array.isArray(r.done))return false;
 return r.ids.length===10&&new Set(r.ids).size===10&&r.ids.every(x=>Number.isInteger(x)&&x>=0&&x<choicesIndex.length||typeof x==='string'&&/^\d{1,10}-\d{1,2}-[01]-[0-3]-\d{1,10}-\d{1,3}$/.test(x))&&r.done.length<=10&&r.done.every(x=>x&&['ai','sim','exact'].includes(x.method)&&typeof x.mine==='string'&&typeof x.ref==='string'&&x.mine.length<=120&&x.ref.length<=120&&typeof x.review==='boolean'&&typeof x.same==='boolean');
}
function readRun(){const r=load('run2',null);return validRun(r)?r:null}
let round=readRun(),roundAt=0;
function roundItem(ix){
 if(typeof ix==='string')return fieldQuestion(fieldFind(ix)).p;
 const [id,t]=choicesIndex[ix];
 return t<0?drillPos(id):replayState(id,t);
}
function roundStart(index){
 if(!round||index<0||index>=10)return;
 let id=round.ids[index];
 if(typeof id==='string'&&!fieldRed(fieldFind(id)?.row.kind)){
  id=chooseFocused(round.key).find(n=>!round.ids.includes(n));
  if(id==null)return toast('原局已过期，请重新生成专项');
  round.ids[index]=id;keep('run2',round);toast('原局已过期，补入一道同类题');
 }
 roundAt=index;closeModal();setPos(roundItem(id),'train',true,false,typeof id==='string'?id:null);
 if(window.innerWidth<900)document.getElementById('title').scrollIntoView({block:'start'});
}
function newRound(key){
 const spec=topics.find(x=>x[0]===key);if(!spec)return;
 const all=new Map();
 choicesIndex.forEach((v,i)=>{
  if(!spec[2](v))return;
  if(!all.has(v[0]))all.set(v[0],[]);
  all.get(v[0]).push(i);
 });
 const available=Array.from(all.values()),ids=[];
 while(ids.length<10&&available.length){
  const [g]=available.splice(Math.floor(Math.random()*available.length),1);
  ids.push(g[Math.floor(Math.random()*g.length)]);
 }
 if(ids.length<10)return toast('目前这类不同牌局不足十副');
 round={key,ids,done:[]};keep('run2',round);roundStart(0);
}
function markRound(best,picked,method,review){
 if(!inRound||revealed||!round||round.done.length!==roundAt)return;
 const id=round.ids[roundAt];
 if(typeof id==='string'){
  if(fieldRetry!==id)return;
 }else{
  const [i,t]=choicesIndex[id];
  if(pos.drill!==i||(pos.ply??-1)!==t)return;
 }
 const name=m=>E.name(m)+(m.c.length?' '+m.c.map(E.str).join(''):'');
 round.done.push({method,mine:name(picked.m),ref:name(best.m),review:!!review,same:E.key(best.m)===E.key(picked.m)});
 keep('run2',round);
}
function roundNext(){
 if(!inRound||!round)return;
 if(round.done.length===10)return showRound();
 if(round.done.length===roundAt){
  if(pending&&pending!=='options')return toast('本题还在计算，可先点停止计算');
  if(roundAt===9)return showRound();
  round.ids.push(...round.ids.splice(roundAt,1));
  keep('run2',round);toast('已移到本组最后');
 }
 roundStart(round.done.length);
}
function roundMenu(){
 const current=round?.done.length;
 const prompt=round?`<div class="practice-head"><div class="between"><div><b>${topicLabel(round.key)}</b><p class="hint">已练 ${current} / 10　·　${round.done.filter(x=>x.review).length} 题待复盘</p></div>${current===10?btn('reportRound','查看小结','chart','btn mini'):btn('resumeRound','继续练习','play','btn mini')}</div><div class="practice-meter"><i style="width:${current*10}%"></i></div></div>`:'';
 modal('十题小练',`${prompt}<p class="hint">每次从十副不同牌里各抽一手，只选至少两种出法的决策点。保留你当时能看到的手牌和公开记录。${round?'新开一组会替换上组小结，错题本和题库进度保留。':''}</p>
 <div class="roundtopics">${topics.map(([key,t,f])=>btn('newRound:'+key,`<strong>${t}</strong><small>${choicesIndex.filter(f).length.toLocaleString()} 个决策点</small>`,'','roundtopic')).join('')}</div>`,btn('drills','按题号练','book','link')+(round?btn('reportRound','查看本组记录','chart','btn'):btn('close',atHome?'返回首页':'返回牌桌','','btn')),'bigger rounds');
}
function roundBar(){
 if(!inRound||mode!=='train'||!round)return '';
 const ready=roundAt<round.done.length;
 const msg=roundAt===9&&ready?'查看小结':ready?'下一题':'稍后再练';
 return `<div class="roundbar"><div class="between"><b>${round.theme&&Object.hasOwn(fieldThemes,round.theme)?'实战专项':topicLabel(round.key)} · ${roundAt+1} / 10</b><div class="inline">${btn('reportRound','本组','','link small')}${btn('stepRound',msg,ready?'skip':'','btn mini')}</div></div>
 <div class="roundmeter">${round.ids.map((_,j)=>`<i class="${j===roundAt?'here ':''}${j<round.done.length?round.done[j].review?'again':'ok':''}"></i>`).join('')}</div></div>`;
}
function showRound(){
 if(!round)return roundMenu();
 const n=round.done.length,r=round.done.filter(o=>o.review).length;
 const body=round.done.map((a,j)=>{
  const id=round.ids[j],personal=typeof id==='string';
  const [i,t,ncard]=choicesIndex[id]||[];
  const label=personal?'实战原题':dnum(i)+' · '+ncard+' 张';
  return btn('repeatRound:'+j,`<span class="small">${j+1}. ${label} <b class="${a.review?'warn':'good'}">${a.review?'待复盘':a.same?'一致':'接近'}</b></span>
   <span><b>${esc(a.mine)}</b><small>${personal?'原建议':(a.method==='ai'?'AI':a.method==='exact'?'精算':'模拟')+'首选'}　${esc(a.ref)}</small></span>${ic('repeat')}`,'','attempt',`title="回看第 ${j+1} 手"`);
 }).join('');
 const matches=round.done.filter(x=>x.same).length;
 modal('本组小结 · '+topicLabel(round.key),`<div class="practice-head"><div class="between"><b>已练 ${n} / 10</b><span>与首选一致 ${matches} 题　·　待复盘 ${r} 题</span></div><div class="practice-meter"><i style="width:${n*10}%"></i></div><p class="hint">按每题第一次提交时的引擎记录。与首选不同也可能同样好。点一行重新练习。</p></div>
 <div class="attempts">${body||'<p class="hint">答完第一手后，这里会显示出法和首选。</p>'}</div>`,
 btn('roundMenu','选练习主题','target','link')+(n<10?btn('resumeRound','继续练习','play','primary'):btn('journal','训练档案','chart','link')+btn((round.focused?'focus:':'newRound:')+round.key,'再练十题','repeat','primary')),'bigger rounds');
}
function repeatRound(i){
 if(!round||!round.done[i])return;
 if(typeof round.ids[i]==='string')return fieldClick('retry',round.ids[i]);
 closeModal();setPos(roundItem(round.ids[i]),'train');
}
