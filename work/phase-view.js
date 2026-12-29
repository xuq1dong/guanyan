// These positions are not small enough for exact play. Keep decisions, paired
// estimates, and optional study flags separate from the endgame scorebook.
const phaseLabels={pending:'复核中',near:'差距不明确',watch:'建议重练',split:'AI 有分歧',agree:'双 AI 同组',ahead:'复核偏向你的选择'};
const phasePinned=entry=>entry.pin??(entry.flag==='watch');
const phaseJobURL=URL.createObjectURL(new Blob([makeEngine.toString(),'\n',phaseEvaluate.toString(),`
 const E=makeEngine();
 onmessage=({data:q})=>{
  try{postMessage({rows:phaseEvaluate(E,q.p,q.seed,q.choices,q.sim)})}
  catch(e){postMessage({error:e.message})}
 };`],{type:'text/javascript'}));
let phaseJob=null;
function phaseStop(){phaseJob?.terminate();phaseJob=null}
function phaseRows(x){
 return x.extra?[...x.ref[7],x.extra]:x.ref[7];
}
function phaseStatus(x,pick){
 const [,,,,rl,sim]=x.ref,rows=phaseRows(x),mine=rows.find(a=>a[0]===pick),best=rows.find(a=>a[0]===sim);
 if(!mine)return {flag:'pending'};
 const difference=(best[1]-mine[1])/512,half=mine[6]/1000;
 const group=i=>E.group(x.moves[i]);
 const flag=group(rl)!==group(sim)?'split':group(pick)===group(sim)?'agree':
  Math.abs(difference)<=Math.max(.1,half)?'near':difference>0?'watch':'ahead';
 return {flag,difference,half};
}
function phaseRecheck(x,pick){
 phaseStop();
 const sim=x.ref[5],w=phaseJob=new Worker(phaseJobURL);
 function finish(rows){
  if(phaseJob!==w||topicItem!==x||!topicLive)return;
  phaseStop();
  const line=rows?.find(row=>row[0]===pick);
  if(!line||rows.find(r=>r[0]===sim)?.[1]!==x.ref[7].find(r=>r[0]===sim)[1]){
   $('phPending').innerHTML='暂未完成暗牌复核。 '+btn('topic:phaseRetry','重试','repeat','btn mini');
   return;
  }
  x.extra=line;
  const entry=topicState[topicKind].history[x.ref[0]];
  if(entry&&entry.picked===pick&&entry.flag==='pending'){
   entry.flag=phaseStatus(x,pick).flag;
   if(!topicSave())return;
  }
  $('topicReview').outerHTML=phaseReview(x,pick);
 }
 w.onmessage=e=>finish(e.data.rows);
 w.onerror=()=>finish(null);
 // Only one's own hand, public state and the two candidate actions.
 w.postMessage({p:x.p,seed:x.req.seed,sim,choices:[sim,pick].map(i=>[i,x.moves[i]])});
}
function phasePrompt(x){
 const n=x.p.n;
 switch(x.ref[3]){
 case 'plan':return '第一手出什么，才能让余牌更好走？';
 case 'split':return '先走长牌，值得拆一组炸弹吗？';
 case 'protect':return '第一圈跟牌，怎么保留后面的强牌？';
 case 'lead':return '轮到你控牌，下一圈想让谁领出？';
 case 'contest':return '对手在控牌，要不要现在接管？';
 case 'support':return '对家还剩 '+n[2]+' 张，应该接手吗？';
 case 'intercept':return '上家压住了对家，这一手怎么帮？';
 }
}
function phaseEvents(x){
 const {g,p}=x,steps=g.events.slice(-5);
 if(!steps.length)return `<p class="ph-origin">进还贡已完成，你是首出。先看手里的长牌、炸弹和需要单独走的牌。</p>`;
 return `<div class="tp-recent">${steps.map(e=>`<div><b class="${e.p%2?'':'good'}">${seat[e.p]}</b><span>${E.name(e.m)}　${faces(e.m.c,p.L)}</span><small>${e.lead?'领出':e.m.c.length?'跟牌':''}</small></div>`).join('')}</div>`;
}
function phaseSignals(x){
 if(x.ref[3]!=='support'&&x.ref[3]!=='intercept')return '';
 const turns=x.g.events.filter(e=>e.p===2),plays=turns.filter(e=>e.m.c.length);
 const latest=turns.slice(-4);
 const prev=plays.at(-2),now=plays.at(-1);
 const clue=prev&&prev.lead&&prev.m.k===now.m.k?
  '对家上一次主动领出的也是'+E.kind[prev.m.k]+'。留意对家能否接回这种牌型，但不能断定仍有同型牌。':
  now.lead?'这一手是对家主动领出的。先看对家一次走掉几张，再考虑是否替他挡牌。':
  '这一手是对家跟出的。跟得上这种牌型，不能说明他还想继续走这种牌。';
 return `<div class="ph-mate"><div class="between"><b>对家最近的动作</b><span>余 ${x.p.n[2]} 张</span></div>
 <div class="ph-sequence">${latest.map(e=>`<span>第 ${e.trick} 圈<b>${e.lead?'领':e.m.c.length?'跟':''}${E.name(e.m)}</b></span>`).join('')}</div>
 <small>${clue}</small></div>`;
}
function phaseOptions(x,index=0){
 const {p,top}=x;
 if(!x.plans){
  const plans=rackPlans(E,p.h[0],p.L);
  if(top){
   const replies=E.shortlist(E.normalize(p),[],Infinity).moves.filter(m=>m.c.length);
   replies.sort((a,b)=>a.b-b.b||E.power(a.r,p.L)-E.power(b.r,p.L));
   plans.unshift({label:'可跟牌型',moves:replies,reply:true});
  }
  x.plans=plans;
 }
 const plan=x.plans[index];x.plan=index;
 const slots=plan.moves.map((m,j)=>{
  const ok=!top||E.beats(m,top,p.L);
  return btn('topic:phaseGroup:'+j,`<b>${E.name(m)}</b><small>${faces(m.c,p.L)}</small>`,'','ph-group'+(m.b?' strong':''),ok?'':'disabled');
 }).join('');
 return `<div class="ph-plans">${x.plans.map((z,i)=>btn('topic:phasePlan:'+i,z.label,'','ph-stage','aria-pressed="'+(i===index)+'"')).join('')}</div>
 <p class="tp-fine">${plan.reply?'每组展示一种用牌，可自行改选花色。':plan.moves.length+' 组 · '+plan.moves.filter(m=>m.b).length+' 组炸弹或同花顺。'}点组合只选牌，确认后才提交。</p>
 <div class="ph-groups">${slots}</div>`;
}
function phaseClick(k,arg){
 const x=topicItem;if(!x)return;
 const picked=x.trialMode?null:topicState[topicKind].run.done[x.i],idx=Number(arg);
 if(k==='phaseCancel'&&x.trialMode){
  x.trialMode=false;topicPicks=[];topicDraw();$('topicReview').scrollIntoView({block:'start'});return;
 }
 if(k==='phasePlan'&&picked==null&&x.plans?.[idx]){$('phOptions').innerHTML=phaseOptions(x,idx);return}
 if(k==='phaseGroup'&&picked==null){
  const m=x.plans[x.plan].moves[idx],h=E.order(x.p.h[0],x.p.L);
  if(!m||!E.beats(m,x.top,x.p.L))return;
  topicPicks=m.c.map(c=>{const j=h.indexOf(c);h[j]=-1;return j});
  topicChoices();
  if(innerWidth<=960)$('topicChoices').scrollIntoView({block:'center'});
  return;
 }
 if(picked==null)return;
 if(k==='phaseTry'){
  phaseStop();x.trialMode=true;topicPicks=[];topicDraw();
  $('topicHand').scrollIntoView({block:'center'});return;
 }
 if(k==='phaseRetry'){$('phPending').textContent='正在复核这手出牌…';phaseRecheck(x,picked);return}
 if(k==='phaseStory')return phaseStory(x);
 if(k==='phasePin'){
  const record=topicState[topicKind].history[x.ref[0]];
  record.pin=!phasePinned(record);
  if(topicSave())$('phPin').innerHTML=phasePin(record);
 }
}
function phaseDraw(){
 const x=topicItem,{p,ref,i}=x,r=topicState[topicKind].run,pick=r.done[i],show=pick!=null&&!x.trialMode,L=p.L;
 const title=topicHeading(topicKinds[topicKind][0],'第 '+(i+1)+' / '+r.ids.length+' 题　·　#'+ref[0]+'　座位 '+(ref[1]+1));
 const hand=show?postHand(p.h[0],L,x.moves[pick]):E.order(p.h[0],L).map((c,j)=>card(c,'','topic:pick:'+j,'',L)).join('');
 const chosen=show?`<div class="tp-played">你选了 <b>${E.name(x.moves[pick])}</b><p>${faces(x.moves[pick].c,L)||'保留手牌'}</p></div>`:'';
 $('topics').innerHTML=title+`<div class="tp-meter"><i style="width:${100*(i+Number(pick!=null))/r.ids.length}%"></i></div>
 <div class="tp-play ph-play"><section>${topicTable(x)}
 <div class="tp-hand"><div class="between"><b>我的手牌 · ${p.n[0]} 张</b><span class="warn small">♥ ${E.face(L)} 逢人配</span></div>
 ${x.trialMode?`<div class="ph-try between"><div>换一手试算 · 首答 ${postMove(x.moves[pick],L,true)}<small>只做对照，不更改首答和重练记录。</small></div>${btn('topic:phaseCancel','回到首答','','btn mini')}</div>`:''}
 <div class="ph-cards" id="topicHand" style="--n:${p.n[0]}">${hand}</div><div id="topicChoices"></div>${phaseSignals(x)}</div></section>
 <aside><h2>${phasePrompt(x)}</h2>${phaseEvents(x)}
 ${show?chosen:'<div id="phOptions">'+phaseOptions(x)+'</div>'}</aside></div>
 ${show?phaseReview(x,pick):x.trialMode?'':'<p class="tp-fine">可逐张选牌或用理牌方案选组。有多种声明时，请选择要出的牌型。提交后对照原谱、两个 AI 和独立暗牌模拟。</p>'}`;
 if(!show)topicChoices();
 else if(phaseStatus(x,pick).flag==='pending')phaseRecheck(x,pick);
}
function phaseStory(x){
 const {g,p,t}=x;
 const next=Match.create({human:{id:g.book.id,chair:g.book.chair},seed:0});
 const steps=[];
 for(const [j,row] of g.book.log.entries()){
  const e=Match.step(next,row);
  if(j<t)continue;
  if(e.trick>g.trick+1)break;
  steps.push(`<div class="pr-line"><small>${j===t?'原选':e.lead?'第 '+e.trick+' 圈':''}</small><b class="${e.p%2?'':'good'}">${seat[e.p]}</b><span>${E.name(e.m)}</span><span>${faces(e.m.c,p.L)}</span></div>`);
 }
 modal('真人后续 · 第 '+(t+1)+' 步起',`<p class="hint">原谱这一圈余下的动作和下一圈。若你选了不同的牌，后续局面就可能改变。这条记录只供参考。</p><div class="pr-past">${steps.join('')}</div>`,btn('close','返回讲解','','primary'),'bigger');
}
function phasePin(entry){
 return btn('topic:phasePin',phasePinned(entry)?'移出重练':'加入重练','book','btn mini');
}
function phasePlanAfter(x,j){
 const m=x.moves[j],p=x.p,rest=E.minus(p.h[0],m.c),plan=E.arrange(rest,p.L,'short',4500);
 const bombs=E.arrange(rest,p.L,'power',4500).moves.filter(a=>a.b);
 const broken=phaseBreaks(E,p.h[0],m),wild=rest.filter(c=>c===p.L*4+1).length;
 const note=broken.length?'拆开同点炸弹 '+broken.map(E.face).join('、'):m.b?'本手用掉'+E.name(m):'未拆同点炸弹';
 return `<div class="ph-after"><b>${E.name(m)}</b>　余 ${rest.length} 张，约 ${plan.moves.length} 手
 <p>${note}。余 ${wild} 张逢人配。按保炸理法，${bombs.length?'可留 '+bombs.map(E.name).join('、'):'没有可留的炸弹或同花顺'}。</p>
 <div class="pr-melds">${plan.moves.map(z=>'<span title="'+z.c.map(E.str).join(' ')+'">'+E.name(z)+'</span>').join('')}</div></div>`;
}
function phaseFocus(x,pick,other){
 const {moves,p,ref,g}=x,[,,,tag]=ref;
 const facts=[],a=moves[pick],b=moves[other],stats=phaseRows(x);
 const find=j=>stats.find(z=>z[0]===j);
 const one=find(pick),two=find(other);
 if(tag==='protect'||tag==='split'){
  const exposed=[...new Set(p.h[0].map(E.rank))].filter(r=>p.h[0].filter(c=>E.rank(c)===r).length>=4);
  const split=moves.find(m=>!m.b&&(tag==='protect'||m.c.length>=5)&&phaseBreaks(E,p.h[0],m).length);
  const breaks=phaseBreaks(E,p.h[0],a);
  facts.push('你手里的 '+exposed.map(E.face).join('、')+' 各有至少四张。'+(breaks.length?
   '这手拆开了 '+breaks.map(E.face).join('、')+'，换来一次走 '+a.c.length+' 张的机会。':
   '例如打出'+postMove(split,p.L,true)+'会拆开 '+phaseBreaks(E,p.h[0],split).map(E.face).join('、')+'。')+'对照两种余牌理法，看看省下的手数值不值得。');
 }else if(tag==='plan'){
  const free=E.arrange(p.h[0],p.L,'short',4500).moves,locked=E.arrange(p.h[0],p.L,'power',4500).moves;
  const count=ms=>ms.filter(m=>m.b).length;
  facts.push('出牌前，少手数理法约 '+free.length+' 手，含 '+count(free)+' 组炸弹或同花顺。保炸理法约 '+locked.length+' 手，含 '+count(locked)+' 组。首出还要考虑谁更容易领下一圈。');
 }else if(tag==='support'||tag==='intercept'){
  const last=g.events.findLast(e=>e.p===2&&e.m.c.length),before=p.n[2]+last.m.c.length;
  facts.push('对家刚才'+(last.lead?'领出':'跟出')+E.name(last.m)+'，从 '+before+' 张减到 '+p.n[2]+' 张。'+
    (tag==='support'?'现在对家最大。若你和下家都不接，对家就能继续领出。':'上家用'+E.name(x.top)+'压住了对家。你过牌后轮到下家，若本圈无人再接，上家继续领出。')+
    '这只能说明牌权走向，不能确定对家想让你出什么。');
 }else{
  const short=p.n[1]<=p.n[3]?1:3;
  facts.push('两名对手里，'+seat[short]+'剩 '+p.n[short]+' 张。'+(x.top?'目前是'+seat[p.owner]+'的'+E.name(x.top)+'最大。比较抢回牌权和留住大牌的代价。':'你有领出权。比较不同领出长度对剩余组合和下一圈牌权的影响。'));
 }
 if(one&&two&&pick!==other){
  const who=topicKind==='signals'?'对家':'我方',metric=topicKind==='signals'?4:3;
  facts.push('模拟中，选'+E.name(a)+'后'+who+'下圈领出占 '+pct(one[metric]/512)+'，选'+E.name(b)+'占 '+pct(two[metric]/512)+'。'+
   (one[metric]>two[metric]&&one[1]<two[1]||one[metric]<two[metric]&&one[1]>two[1]?'较常拿回牌权的一手，平均净升级反而偏低。':'这项比例只看下一圈，净升级还要看后面怎么走。'));
 }
 return facts.map(s=>'<p>'+s+'</p>').join('');
}
function phaseReview(x,pick){
 const {ref,moves,p,human,top}=x,[,,,,rl,sim]=ref;
 const rows=phaseRows(x),m=moves[pick],record=topicState[topicKind].history[ref[0]];
 const {flag,difference:d,half}=phaseStatus(x,pick),pending=flag==='pending';
 const go=topicLook!=null?btn('topic:report','返回小结','chart','primary'):btn('topic:next',x.i+1===topicState[topicKind].run.ids.length?'本组小结':'下一题','arrow','primary');
 const metrics=rows.map(([i,sum,w])=>({key:E.key(moves[i]),ev:sum/512,win:w/512}));
 const guide={count:ref[8],amount:500,rl:moves[rl],sim:moves[sim],metrics};
 const review={...x,legal:moves.length,m,original:{aligned:true,m:moves[human],p,top},answer:{n:512,guide}};
 const other=[sim,rl,human,...rows.map(r=>r[0])].find(i=>E.group(moves[i])!==E.group(m))??pick;
 const title={pending:'正在复核你的选择',agree:'你的出法与两套 AI 同组',watch:'建议再练一次这手',split:'两套 AI 有分歧',near:'这两手暂时难分高低',ahead:'复核更偏向你的选择'}[flag];
 const detail=pending?'<span id="phPending">正在本机用相同的 512 组暗牌补算，你可以先看出牌对照。</span>':
  (pick===sim?'你与掼研模拟首选用牌完全相同。':'掼研首选相对你这手的平均净升级差为 <b>'+signed(d)+' ± '+half.toFixed(2)+' 级</b>。')+
  (flag==='split'?'两套 AI 首选不同组，先不判错。':flag==='watch'?'两个 AI 首选同组，复核差距超过 0.1 级和抽样误差。':'只根据当时可见的信息比较。');
 const comparisons=[...new Set([pick,human,rl,sim])].map(i=>{
  const row=rows.find(z=>z[0]===i);
  const who=[[pick,'你'],[human,'真人'],[rl,'RL'],[sim,'掼研']].filter(z=>z[0]===i).map(z=>z[1]).join(' / ');
  return `<div><span>${who}<small>${E.name(moves[i])}</small></span><b>${row?signed(row[1]/512):'…'}</b><span>${row?pct(row[3]/512):'…'}</span><span>${row?pct(row[4]/512):'…'}</span></div>`;
 }).join('');
 return `<section id="topicReview"><div class="tp-take"><div class="between"><h2>${title}</h2>
 <div class="row">${pending?'':btn('topic:phaseTry','换一手试算','repeat','btn mini')}<span id="phPin">${phasePin(record)}</span>${go}</div></div><p>${detail}</p>${phaseFocus(x,pick,other)}</div>
 <div id="phComparison" role="status">${x.trialHtml||''}</div>
 ${humanPanel(review,x.g.book)}
 <div class="tp-proof"><h3>牌权与收益</h3><div class="ph-comparison"><div><span>同一出法</span><span>净升级</span><span>我方领出</span><span>对家领出</span></div>${comparisons}</div>
 <p class="tp-fine">领出比例看下一圈，我方包含对家。掼研从代表出法中初选，按未见牌均匀分配，未根据过牌反推牌力。误差约为配对差值的 1.96 倍标准误，只反映抽样波动。起手和中盘不做明牌精算。</p>
 <h3>出完以后怎么理</h3><p class="tp-fine">下方列出少手数理法。保炸理法可能需要多走几手。</p>
 <div class="tp-lines">${phasePlanAfter(x,pick)}${other===pick?'':phasePlanAfter(x,other)}</div>
 <div class="between ph-bottom">${btn('topic:phaseStory','看真人接下来怎么打','book','btn')}${go}</div></div></section>`;
}
function phaseReport(){
 const k=topicKind,{history,run:{ids,done}}=topicState[k];
 let aligned=0,split=0,repeat=0,withHuman=0;
 const rows=ids.map((id,i)=>{
  const ref=topicRefs.get(id).ref,x=topicSpot(ref),pick=done[i],entry=history[id];
  const flag=entry?.flag||'pending',pin=entry&&phasePinned(entry);
  if(flag==='agree')aligned++;if(flag==='split')split++;if(pin)repeat++;
  if(E.group(x.moves[x.human])===E.group(x.moves[pick]))withHuman++;
  return btn('topic:look:'+i,`<span>第 ${i+1} 题　<small>#${id}</small></span><b>${E.name(x.moves[pick])}</b>
  <span class="${pin?'warn':''}">${pin?'已列重练':flag==='pending'?'待复核':phaseLabels[flag]} ${ic('arrow')}</span>`,'','tp-record');
 }).join('');
 const redo=topicPending(k).length;
 $('topics').innerHTML=topicHeading(topicKinds[k][0]+' · 本组小结','已答 '+ids.length+' 题')+
 `<div class="tp-take"><div class="between"><h2>本组 ${repeat} 题列入重练</h2><div class="row">${redo?btn('topic:redo:'+k,'专项重练 · '+redo,'repeat','btn'):''}${btn('topic:start:'+k,'再来一组','arrow','primary')}</div></div>
 <p>与真人同组 ${withHuman} 题　·　与双 AI 都同组 ${aligned} 题　·　两个 AI 分歧 ${split} 题</p>
 <p>同组只看牌型、点数和带牌。与真人或 AI 的一致率不能当作正确率。重练会合并本专项历次仍需练习的题。点一行可以重新看讲解。</p></div>
 <section class="tp-records">${rows}</section>`;
}
// Optional counterfactuals are session-only. They never grade the original answer.
function phaseCompare(x,trial){
 const first=topicState[topicKind].run.done[x.i];
 if(!x.moves[trial]||!x.moves[first])return;
 if(first===trial){toast('这是首次出法，换一组牌再试');return}
 phaseStop();x.trialMode=false;topicPicks=[];
 x.trialHtml=`<p class="ph-try">正在比较首答和${E.name(x.moves[trial])}，两手使用相同的 512 组分牌…</p>`;
 topicDraw();$('topicReview').scrollIntoView({block:'start'});
 const w=phaseJob=new Worker(phaseJobURL);
 function finish(rows){
  if(phaseJob!==w||topicItem!==x||!topicLive)return;
  phaseStop();
  if(!rows||rows[0][1]!==phaseRows(x).find(z=>z[0]===first)?.[1]){
   x.trialHtml='<p class="ph-try">未能完成试算，首答不变。请点「换一手试算」重试。</p>';
  }else{
   const [a,b]=rows,d=(b[1]-a[1])/512,half=b[6]/1000;
   const verdict=Math.abs(d)<=Math.max(0.1,half)?'两手差距不明确':d>0?'试算出法在这批暗牌中收益更高':'首答在这批暗牌中收益更高';
   x.trialHtml=`<div class="tp-proof ph-trial">
    <h3>换一手试算 · ${verdict}</h3><p>试算减首答为 <b>${signed(d)} ± ${half.toFixed(2)} 级</b>。共用 512 组暗牌，首答和训练档案不变。</p>
    <div class="tp-lines">${rows.map(([j,sum,w,us,partner],i)=>`<div>
     <small>${i?'试算':'首答'} · ${signed(sum/512)} 级</small><p>${postMove(x.moves[j],x.p.L,true)}</p>
     <span>我方头游 ${pct(w/512)}　我方领出 ${pct(us/512)}　对家领出 ${pct(partner/512)}</span>
     ${phasePlanAfter(x,j)}</div>`).join('')}</div>
    <div class="between ph-bottom"><span class="tp-fine">试算只保留到离开本题。</span>${btn('topic:phaseTry','换一手试算','repeat','btn mini')}</div></div>`;
  }
  $('phComparison').innerHTML=x.trialHtml;
 }
 w.onmessage=e=>finish(e.data.rows);w.onerror=()=>finish(null);
 w.postMessage({p:x.p,seed:x.req.seed,sim:first,choices:[first,trial].map(i=>[i,x.moves[i]])});
}
