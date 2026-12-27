let menuGroup='all',sessionIds=null;
const storedProgress=()=>load('drillProgress2',{});
function markDrill(best,picked,method,needsReview){
 if(fieldRetry&&!revealed){
  const entry=fieldFind(fieldRetry);
  if(entry){
   const {same,ref}=fieldGrade(entry,picked.m);
   markRound({m:ref},picked,method,!same);
  }
  return;
 }
 logAttempt(best,picked,method,needsReview);
 markRound(best,picked,method,needsReview);
 if(mode!=='train'||pos.drill==null||pos.ply!=null||revealed)return;
 const book=storedProgress(),i=pos.drill;
 const old=book[i];
 book[i]={attempts:(old?.attempts||0)+1,when:Date.now(),picked:E.key(picked.m),ref:E.key(best.m),method,review:!!needsReview};
 keep('drillProgress2',book);
}
const filters=[
 ['all','全部',()=>true],
 ['todo','未练',(q,b)=>!b[q.i]],
 ['review','待复盘',(q,b)=>b[q.i]?.review],
 ['lead','我领出',q=>!q.top],
 ['follow','跟牌',q=>!!q.top],
 ['partner','对家出牌',q=>q.top&&q.owner===2],
 ['danger','对手报单',q=>q.n[1]===1||q.n[3]===1],
 ['team','对家报单',q=>q.n[2]===1],
 ['bomb','可以开炸',q=>q.options.some(m=>m[0]>=8)],
 ['wild','手有逢人配',q=>q.h[0].includes(q.L*4+1)]
];
function questionIds(key,book=storedProgress()){
 const f=filters.find(x=>x[0]===key)||filters[0];
 return drills.filter(q=>f[2](q,book)).map(q=>q.i);
}
function pickDrill(group=menuGroup){
 const book=storedProgress(),current=drillIndex()??load('lastDrill',0);
 const ids=questionIds(group,book);
 menuGroup=group;
 const total=drills.length,completed=total-questionIds('todo',book).length,review=questionIds('review',book).length;
 const ai=Object.values(book).filter(x=>x.method==='ai'),matches=ai.filter(x=>x.picked===x.ref).length;
 const info=`<div class="practice-head"><div class="between"><b>已练 ${completed} / ${total}</b><span>待复盘 ${review} 题</span></div>
 <div class="practice-meter"><i style="width:${completed/total*100}%"></i></div>
 <p class="hint">${ai.length?'最近一次用 AI 评估的 '+ai.length+' 题中，有 '+matches+' 题与首选一致。':''}每题按最后一次作答记录。不同出法可能同样好。</p></div>`;
 const grid=ids.map(i=>{
  const d=drills[i],s=book[i],legend=s?s.review?'待复盘':'已练':'未练';
  const cls=i===current?' current':'';
  return btn('practice:'+i,dnum(i),'','btn mini'+cls+(s?s.review?' revisit':' tried':''),`title="第 ${dnum(i)} 题 · ${legend} · 打 ${E.face(d.L)} · ${d.n[0]} 张手牌" aria-label="第 ${dnum(i)} 题，${legend}"`);
 }).join('');
 const start=ids.find(i=>!book[i])??ids[0];
 modal('同牌训练 · 200 题',`${info}<div class="round-jump">${btn('scorecard:1','练习报告','chart','btn mini')}${btn('roundMenu','十题小练','target','btn mini')}</div>
 <div class="practice-tags">${filters.map(([k,t])=>btn('filterDrills:'+k,t+' '+questionIds(k,book).length,'',k===group?'chosen':'' )).join('')}</div>
 <div class="practice-key"><span>未练</span><span class="good">已练</span><span class="warn">待复盘</span></div>
 ${ids.length?`<div class="drillgrid">${grid}</div>`:'<p class="hint">这个分类暂时没有题目，可切换其他分类。</p>'}
 <p class="hint">这 200 道残局都来自同牌对比实验。选题后，「下一题」会在所选分类内继续。牌桌上可打开公开牌谱，回到之前的决策点。</p>`,
 btn('randomNew','生成新题','dice','link')+(ids.length?btn('practice:'+ids[Math.floor(Math.random()*ids.length)],'随机抽题','','btn')+btn('practice:'+start,group==='review'?'开始复盘':'练第 '+dnum(start)+' 题','skip','primary'):btn('filterDrills:all','全部题目','','btn')),'bigger practice');
 if($('dialog').open)document.querySelector('#dialog .content').scrollTop=0;
}
function chooseFromList(i){
 sessionIds=menuGroup==='all'?null:questionIds(menuGroup);
 startDrill(i);
}
function nextDrill(){
 const i=drillIndex();
 if(sessionIds?.includes(i)){
  const remaining=sessionIds.slice(sessionIds.indexOf(i)+1).concat(sessionIds.slice(0,sessionIds.indexOf(i)));
  if(menuGroup==='todo'||menuGroup==='review'){
   const eligible=questionIds(menuGroup),j=remaining.find(x=>eligible.includes(x));
   if(j===undefined){pickDrill(menuGroup);return}
   startDrill(j);return;
  }
  if(remaining.length){startDrill(remaining[0]);return}
 }
 startDrill((i+1)%drills.length);
}
