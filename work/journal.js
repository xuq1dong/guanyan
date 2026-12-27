const journalCap=3000;
const skillNames=['我领出','跟牌','对家出牌','有炸可用','对手报单','起手','中段','残局'];
const skillKeys=['own','follow','partner','bomb','close','opening','middle','late'];
const skillSpecs=skillKeys.map(k=>topics.find(t=>t[0]===k));
const positionMap=new Map(choicesIndex.map((v,i)=>[v[0]+':'+v[1],i]));
const skillMask=x=>skillSpecs.reduce((s,t,j)=>s+(t[2](x)?1<<j:0),0);
function journalEntry(raw){
 const {id,t,idx,method,mask,review,same}=raw||{};
 if(typeof id!=='string'||!/^[a-zA-Z0-9-]{1,72}$/.test(id)||!Number.isSafeInteger(t)||t<0||t>8640000000000000||!Number.isInteger(idx)||idx< -1||idx>=choicesIndex.length||!['ai','sim','exact'].includes(method)||!Number.isInteger(mask)||mask<1||mask>255||typeof review!=='boolean'||typeof same!=='boolean')throw Error('训练档案记录无效');
 return {id,t,idx,method,mask:idx<0?mask:skillMask(choicesIndex[idx]),review,same};
}
function historicBook(book){
 const out=[];
 for(const [k,q] of Object.entries(book)){
  const idx=positionMap.get(k+':-1');if(idx==null)continue;
  out.push(journalEntry({id:'old-'+k+'-'+q.when,t:q.when,idx,mask:skillMask(choicesIndex[idx]),method:q.method,review:q.review,same:q.picked===q.ref}));
 }
 return out.sort((a,b)=>a.t-b.t);
}
function getJournal(){
 const raw=load('journal3',null);
 if(raw===null)return historicBook(storedProgress());
 return Array.isArray(raw)?raw.slice(-journalCap):[];
}
function mergeJournal(data){
 const incoming=data.journal??historicBook(data.progress);
 if(!Array.isArray(incoming)||incoming.length>journalCap)throw Error('训练档案条目过多');
 const current=getJournal(),seen=new Set(current.map(x=>x.id)),list=current.slice();
 for(const x of incoming.map(journalEntry))if(!seen.has(x.id)){list.push(x);seen.add(x.id)}
 const items=list.sort((a,b)=>a.t-b.t).slice(-journalCap);
 const known=new Set(current.map(x=>x.id));
 return {items,n:items.filter(x=>!known.has(x.id)).length,omitted:list.length-items.length};
}
function logAttempt(best,picked,method,review){
 if(mode!=='train'||revealed||result.rows.length<2)return;
 const idx=positionMap.get(pos.drill+':'+(pos.ply??-1))??-1;
 const visible=choicesIndex[idx]||[0,0,pos.n[0],pos.table.length?pos.owner:0,Number(trial?.some(m=>m.b)||result.rows.some(x=>x.m.b)),Number(pos.n[1]===1||pos.n[3]===1)];
 const list=getJournal();
 list.push({id:crypto.randomUUID(),t:Date.now(),idx,method,mask:skillMask(visible),review:!!review,same:E.key(best.m)===E.key(picked.m)});
 keep('journal3',list.slice(-journalCap));
}
function journalStats(days,list=getJournal(),now=Date.now()){
 const recent=list.filter(a=>!days||a.t>=now-days*86400000);
 const last=new Map();
 for(const a of recent)last.set(a.idx<0?a.id:a.idx,a);
 const spots=[...last.values()];
 const stats=skillNames.map((name,j)=>{
  const xs=spots.filter(x=>x.mask&(1<<j)),n=xs.length,r=xs.filter(x=>x.review).length;
  return {name,key:skillKeys[j],n,r,score:(r+1)/(n+4),eligible:n>=4&&r>0};
 });
 // Keep broad hand-size splits as context. Prefer specific, actionable situations.
 const sorted=stats.slice(0,5).filter(s=>s.eligible).sort((a,b)=>b.score-a.score||b.r-a.r||skillKeys.indexOf(b.key)-skillKeys.indexOf(a.key));
 const target=sorted[0]||null;
 return {recent,spots,target,stats};
}
function chooseFocused(key,list=getJournal(),rng=Math.random,from=0,scene=null){
 const test=topics.find(x=>x[0]===key)?.[2];if(!test)return [];
 const seen=new Map();
 for(const q of list)if(q.idx>=0)seen.set(q.idx,q);
 const picks=[],games=new Set(),pool=choicesIndex.map((x,i)=>i).filter(i=>test(choicesIndex[i])&&(!scene||scene(choicesIndex[i])));
 function add(i){
  if(games.has(choicesIndex[i][0])||picks.length===10)return;
  picks.push(i);games.add(choicesIndex[i][0]);
 }
 const redo=pool.filter(i=>seen.get(i)?.review&&seen.get(i).t>=from).sort((a,b)=>seen.get(a).t-seen.get(b).t);
 if(!scene)for(const i of redo){if(picks.length>=3)break;add(i)}
 const unseen=pool.filter(i=>!seen.has(i));
 for(let j=unseen.length-1;j>0;j--){const a=Math.floor(rng()*(j+1));[unseen[j],unseen[a]]=[unseen[a],unseen[j]]}
 for(const i of unseen){if(picks.length===10)break;add(i)}
 if(picks.length<10)for(const i of pool.filter(i=>seen.has(i)).sort((a,b)=>seen.get(a).t-seen.get(b).t))add(i);
 return picks;
}
let journalPeriod=30;
function focusedRound(key,confirmed=false){
 if(!confirmed&&round&&round.done.length<10){
  modal('还有一组练习没做完',`<p class="hint">${topicLabel(round.key)} 已练 ${round.done.length} / 10。新开一组会替换本组进度，已记录的作答仍保留在训练档案中。</p>`,btn('resumeRound','继续原练习','play','btn')+btn('replaceFocus:'+key,'开始新一组','target','primary'));
  return;
 }
 const ids=chooseFocused(key,getJournal(),Math.random,journalPeriod?Date.now()-journalPeriod*86400000:0);
 if(ids.length!==10)return toast('该场景可用的牌局不足十副');
 round={key,ids,done:[],focused:true};keep('run2',round);roundStart(0);
}
function openJournal(days=journalPeriod){
 journalPeriod=days;
 const plan=fieldPlan(days);
 const live=plan.all.map(({d,row,key})=>({id:'m-'+key,idx:-1,t:d.at,mask:row.mask,review:fieldRed(row.kind)&&!row.done}));
 const {recent,spots,target,stats}=journalStats(days,getJournal().concat(live));
 const count=spots.filter(a=>a.review).length;
 const activeDays=new Set(recent.map(a=>new Date(a.t).toDateString())).size;
 const summary=target?`${target.name}的 ${target.n} 个决策中有 ${target.r} 个待复盘。优先从时段内的题库记录取最多 3 个待复盘题，再从同类新题补齐。`:stats.slice(0,5).some(s=>s.n>=4)?'样本足够的场景都没有待复盘题，可以换一组新题巩固。':'每个场景积累至少 4 个决策后，再根据待复盘比例推荐专项。现在可以先练一组综合题。';
 const statsHTML=stats.map(s=>btn('focus:'+s.key,`<span>${s.name}${target===s?'<small>推荐</small>':''}</span><span class="jtrack"><i style="width:${s.n?100*s.r/s.n:0}%"></i></span><span class="num">${s.n?s.r+' / '+s.n:'—'}</span>${ic('arrowup')}`,'','jrow',`title="练十题 · ${s.name}"`)).join('');
 const pendingList=spots.filter(a=>a.review&&a.idx>=0).sort((a,b)=>b.t-a.t).slice(0,5);
 const last=pendingList.map(a=>{
  const [i,t,n]=choicesIndex[a.idx],date=new Date(a.t);
  return btn('journalRedo:'+a.idx,`<strong>${dnum(i)} · ${t<0?'指定残局':'第 '+(t+1)+' 手'}</strong><span>${n} 张　${a.method==='ai'?'AI':a.method==='sim'?'模拟':'明牌'}　${date.getMonth()+1}/${date.getDate()}</span>${ic('repeat')}`,'','jrecent');
 }).join('');
 const heading=`<div class="study-tabs">${[[7,'近 7 天'],[30,'近 30 天'],[0,'全部记录']].map(([i,k])=>btn('journal:'+i,k,'',days===i?'on':'')).join('')}</div>
 <div class="jsummary">${[['练习天数',activeDays],['累计作答',recent.length],['待复盘 / 决策',count+' / '+spots.length]].map(([label,v])=>`<div><small>${label}</small><b class="num">${v}</b></div>`).join('')}</div>
 ${fieldPanel(plan)}
 ${plan.target?'':'<div class="jtarget"><div class="between"><strong>'+ (target?'建议练习 · '+target.name:'先来一组综合练习')+'</strong>'+btn('focus:'+(target?.key||'mixed'),'练十题','target','primary mini')+'</div><p class="hint">'+summary+'</p></div>'}`;
 modal('训练档案',heading+`<div class="between jcaption"><b>分场景复盘</b><span>待复盘 / 决策数</span></div>
 ${statsHTML}<p class="hint">点场景可专项练习。题库内同一步按所选时段最近一次作答统计，自录与随机题按次统计。场景可重叠。AI 分歧只提示复盘，不能直接当作错误。</p>
 ${last?'<div class="jcaption"><b>最近待复盘</b></div>'+last:''}
 <details class="jinfo"><summary>推荐和记录规则</summary><p class="hint">从领出、跟牌、对家出牌、有炸可用和对手报单中，选择至少有 4 个决策且仍有待复盘题的场景。按（待复盘数 + 1）除以（决策数 + 4）排序，减小小样本的影响。新题不够时补入较早做过的题。每组选择十副不同的牌。</p><p class="hint">只计有选择的首次提交，切换引擎和揭牌不重复记录。本机保留最近 3,000 次，旧题库只迁移各题最后一次记录。自录题在档案中只记场景和结果。可通过「我的牌谱」备份。</p></details>`,
 btn('roundMenu','十题小练','target','link')+btn('scorecard:1','残局收益报告','chart','btn'),'bigger journal');
 document.querySelector('#dialog .content').scrollTop=0;fieldNotice();
}
