function trace(){
 const r=choice(),exact=result.method==='exact',d=r.trace;
 let count=0;
 modal(exact?'明牌推演 · '+E.name(r.m):'样本复盘 · '+E.name(r.m),`<p class="hint">${exact?'在双方都以净升级为目标时，展示一条最优应对路线。同分时可能有多条路线。':'展示第 1 次抽样，所有方案使用相同的初始分牌。未录入的手牌为系统随机补全，单次结果不代表平均水平。'}</p>
 <div class="lineup">${result.hands.map((h,i)=>`<div><b>${seat[i]} ${h.length}</b><span>${h.length?faces(pack(h,pos.L)):'已出完'}</span></div>`).join('')}</div>
 <div class="log">${pos.table.length?`<div class="logrow"><span>桌面</span><strong>${seat[pos.owner]}</strong><b>${E.name(E.normalize(pos).top)}</b><span>${faces(pos.table)}</span></div>`:''}${d.map(a=>`<div class="logrow ${a.fresh?'new':''}"><span class="muted small">${a.fresh?'第 '+(++count+(pos.table.length?1:0))+' 圈':''}</span><strong class="${a.p%2?'':'good'}">${seat[a.p]}</strong><b>${E.name(a.m)}</b><span>${faces(a.m.c)}</span></div>`).join('')}</div>`,`<span>${r.out.map(x=>seat[x]).join(' → ')}　净收益 <b class="num">${signed(r.ys[0],0)} 级</b></span>${btn('close','完成','','btn')}`,'bigger');
}
function details(){
 if(result.method==='ai')return aiDetails();
 const exact=result.method==='exact',s=E.normalize(pos),r=choice(),u=E.minus(pos.h[0],r.m.c);
 const n=s.n.reduce((a,b)=>a+b,0)-s.h.flat().length;
 modal('计算详情',`<article><h3>${E.name(r.m)} · ${r.m.c.length?faces(r.m.c):'不出牌'}</h3>
 <p>出完后剩余 ${u.length} 张　${faces(pack(u,pos.L))}</p>
 <h3>${exact?'全明牌搜索':'样本与范围'}</h3>
 ${exact?`<p>四家手牌已知。程序对 ${result.rows.length} 种出法搜索到本副结束，共访问 ${result.nodes.toLocaleString()} 个非终局节点（含缓存命中）。我方最大化净升级，对方最小化净升级。结果只适用于当前单副规则。</p>`:`<p>每个出法模拟 ${result.amount} 次，随机种子 ${result.seed}。${n?'从 '+s.pool.length+' 张未指定牌中无放回抽取 '+n+' 张补齐余牌，其他牌视为此前已出。':'四家均已知，不再随机补牌。'} 同一轮所有出法共用相同手牌，后续均用启发式策略，并在选牌分数中加入少量随机变化。</p>
 <p>常规候选按牌型、点数、张数和带牌归组，优先使用自然牌。快速生成 ${result.groups} 组，含你指定的出法共评估 ${result.rows.length} 种。${result.truncated?'自动筛选优先覆盖不同牌型，再按规则评分补足。':''}未穷举拆牌花色与所有逢人配用法，可以手选补充。</p>
 <p>收益差误差用同轮两种打法的差值计算，约为 1.96 倍均值标准误。它只反映抽样波动，未修正多方案筛选偏差，也不包含模型偏差。重新求解会更换随机种子。</p>`}
 <h3>如何理解收益</h3><p>我方拿头游，按搭档二游、三游、末游分别记 +3、+2、+1，对方同理记负值。净收益是各次结果的平均。双上率指我方包揽前两名的比例。</p></article>`,btn('help','查看方法与限制','info','link')+btn('close','知道了','','btn'));
}
function help(){
 modal('使用说明',`<article>
 <h3>1　还原轮到你出牌的一刻</h3>
 <p>先选「新建牌局」，设置打几，点牌录入。点击各家的座位，填写<b>当前剩余</b>张数，已知的牌也可直接录入。右边是下家，对面是队友，左边是上家。已出完的玩家填 0。</p>
 <p>「桌面牌」录入本圈最后一次有效出牌和出牌者。其后的玩家视作已过牌。若你领出，请清空桌面。记得的其他已出牌放入「已出牌」，每张只录一次。♥ 级牌标星，可替代非王的牌参与组合，单出算级牌。多种解释可切换声明。</p>
 <p>有完整记录时，可从「我的牌谱 → 录入牌谱」填入自己的当前手牌和从首出到当前的公开动作。牌谱只填已经打出的牌和过牌。未出完的三家暗牌不需要录入。点击牌桌上的「公开牌谱」可以重练先前的某一步。</p>
 <h3>2　比较你想打的方案</h3>
 <p>选「示例牌局 → 起手深度分析」，可比较每个出牌分组的代表。若扩大后换了首选，点「换新分牌复核」，再用 1,000 次新分牌核对两手的差距。点「拆牌与牌权」比较余牌、谁能领出和两手的收益依据。</p>
 <p>点选手牌后按「加入对比」。切换到「掼研模拟」后，表格可按净收益、我方头游率、我方双上率排序。每行可点开看分布和复盘。暗牌会筛选代表性出法，手动指定最多 6 种。</p>
 <h3>3　区分模型、精算和模拟</h3>
 <p><b>guandan-rl</b>　完整公开牌谱和 27 张起手默认使用本机模型。模型搜索可能改变网络首选。只有手录局面时，默认采用掼研模拟，可以切换到 guandan-rl 查看单次网络估值。缺少历史的局面不会送入模型自带的暗牌搜索。选择「对照模拟」可比较首选与当前行。编辑时请选打级方，默认我方。</p>
 <p>有零散已出牌或指定暗牌时，剩余不超过 18 张会按约束补牌并搜索。更大的这类局面、已有玩家出完且没有逐手记录、模型未覆盖的指定打法或连接中断时，自动启用掼研模拟并说明原因。</p>
 <p><b>明牌精算</b>　当四家手牌全部录入且共剩不超过 18 张时，采用双方最优应对搜索。如果访问超过 38 万个节点，自动切到模拟并标明。得分只看这一副的净升级，不含过 A、进贡或后续牌局。</p>
 <p><b>暗牌／明牌模拟</b>　暗牌从余池均匀随机分配，不根据历史过牌反推牌力。后续动作通过手牌长度、拆牌代价、炸弹、对家牌权、对手余牌等规则评分。模拟使用掼研原有规则。比较时请关注误差和样本走法。</p>
 <h3>4　理牌与训练</h3>
 <p>打开「复盘 → 训练档案」，查看不同时段各场景的待复盘比例，选十副不同的牌练习。AI 分歧不一定代表失误。备份包含档案记录。</p>
 <p>起手理牌会搜索 27 张牌的组合。手数优先减少组合数，保炸优先给每个炸弹折算 1.3 手的额外奖励。决策训练可沿用当前牌局，也可从「训练 → 经典残局」选取带公开历史的 200 道残局或随机生成新题。修改题目的牌局条件会移除原牌谱。首次答题按所选引擎记录，切换引擎对照不会重复判分。待复盘标记代表与 AI 首选不同或模拟差异超过误差，并不代表一定打错。错题与保存的牌谱存在当前浏览器。</p>
 <h3>5　用同一题复盘</h3>
 <p>选择「十题小练」，按手牌张数或场景从十副牌各抽一手。退出后可再打开「十题小练」续练。从「同牌训练」按场景或题号选指定残局。点击牌桌上的「牌谱」可选之前自己的某一步重练。下一手沿原牌谱前进。回到每题的指定残局后，作答可选择「分牌对照」，比较均匀分牌和模型推测。点「揭牌精算」查看这副实际分牌中各打法的后果。牌谱回练不会覆盖指定残局的练习进度。</p>
 <p class="small">规则参考 <a href="https://gd.lingti.com/rules/jingji-guandan-2022" target="_blank" rel="noopener noreferrer">《竞技掼蛋竞赛规则（试行）》转载全文</a> 第 2–5、8、9 条。演练采用两副牌，四王炸最高，同花顺高于五炸、低于六炸。</p></article>`,btn('close','知道了','','primary'),'bigger');
}
function pin(m){
 if(!m)return;
 if(mode==='arrange'){
  clear();mode='solver';engineMode='auto';pos=clean({...pos,table:[],title:'起手首出比较'});
 }
 if(!pins.some(x=>E.key(x)===E.key(m))){
  if(pins.length>=6)return toast('最多手动指定 6 种打法');
  pins.push(m);
 }
 selected=[];
 if(mode==='train')grading=E.key(m);
 else active=E.key(m);
 solve();
}
function click(a,k,n,b){
 if(a==='hub')return hubMenu(k);
 if(a==='go')return homeGo(k);
 if(a==='try')return homeAnswer(k);
 if(atHome&&a==='random'){closeModal();return setPos(randomPos(),'train')}
 if(a==='topic')return topicClick(k,b.dataset.a.split(':')[2]);
 if(topicLive&&a==='mode')topicLeave(false);
 if(a==='field')return fieldClick(k,...b.dataset.a.split(':').slice(2));
 if(a==='post')return postClick(k,b.dataset.a.split(':')[2]);
 if(a==='mode'&&k==='play'&&post)return closePost();
 if(a==='match')return matchClick(k,b);
 if(a==='mode'&&k==='play')return enterMatch();
 if(a==='mode'&&matchLive)leaveMatch();
 if(a==='tally')return tallyCommand(k,b);
 if(['zone','add','remove','clearseat','clearall','fill','apply'].includes(a))return editEvent(a,n);
 switch(a){
 case 'guide':guideOpen();break;
 case 'guideSim':guideCompare(false);break;
 case 'guideTrace':guideCompare(true);break;
 case 'depth':depthMenu();break;
 case 'depthDemo':closeModal();setPos(replayState(6,0),'solver',false,true);break;
 case 'arrangeDepth':setPos(pos,'solver',false,true);break;
 case 'recheck':recheckOpening();break;
 case 'endRecheck':stopRecheck();drawRight();break;
 case 'deepRun':
  if(!canDeep()||pending||![100,500,2000].includes(n))break;
  closeModal();deepMode=true;engineMode='sim';comparison=null;amount=n;sort='ev';solve();break;
 case 'depthOff':deepMode=false;comparison=null;sort='ev';solve();break;
 case 'standardRef':{
  const rows=ranking(),byValue=(a,b)=>b.ev-a.ev||b.win-a.win;
  const first=result.rows.slice().sort(byValue)[0],old=result.rows.slice(0,result.regular).sort(byValue)[0];
  guideOpen(rows.indexOf(first),rows.indexOf(old));break;
 }
 case 'journal':openJournal(k===undefined?journalPeriod:n);break;
 case 'journalRedo':closeModal();setPos(roundItem(n),'train');break;
 case 'focus':case 'replaceFocus':focusedRound(k,a==='replaceFocus');break;
 case 'roundMenu':roundMenu();break;
 case 'newRound':newRound(k);break;
 case 'resumeRound':if(round&&round.done.length<10)roundStart(round.done.length);break;
 case 'stepRound':roundNext();break;
 case 'repeatRound':repeatRound(n);break;
 case 'reportRound':showRound();break;
 case 'drills':pickDrill();break;
 case 'scorecard':showScorecard(n===0?0:1);break;
 case 'scoreRedo':sessionIds=null;startDrill(n);break;
 case 'filterDrills':pickDrill(k);break;
 case 'practice':chooseFromList(n);break;
 case 'allOptions':allOptions=!allOptions;drawRight();break;
 case 'reveal':openReview(b);break;
 case 'hideReview':closeReview();break;
 case 'drill':startDrill(n);break;
 case 'history':showHistory();break;
 case 'jump':jumpTo(n);break;
 case 'study':studyDialog(k);break;
 case 'liveStudy':loadStudy();break;
 case 'studyPick':studyDialog('move',n,Number($('studyB')?.value));break;
 case 'simulate':engineChange('sim',true);break;
 case 'backAI':engineChange('rl');break;
 case 'tryModel':engineChange('rl');break;
 case 'demoAI':closeModal();setPos({...drillPos(n),title:n===23?'打 8，三带对还是单出？':'保留对 A 还是先出？'},'solver');break;
 case 'probePair':studyDialog('move',n,Number(b.dataset.a.split(':')[2]));break;
 case 'randomNew':closeModal();setPos(randomPos(false),'train');break;
 case 'mode':switchMode(k);break;
 case 'library':library();break;
 case 'backup':downloadBackup();break;
 case 'restoreBackup':restoreBackup();break;
 case 'recordWindow':recordWindow();break;
 case 'recordExample':recordExample();break;
 case 'prior':ownPrior(n);break;
 case 'recordGo':{
  const p=checkRecord();if(p){closeModal();setPos(p,k)}break;
 }
 case 'help':help();break;
 case 'new':editor(0,true);break;
 case 'edit':editor(n);break;
 case 'close':closeModal();break;
 case 'examples':examples();break;
 case 'case':closeModal();setPos(clone(cases[n]));break;
 case 'details':details();break;
 case 'trace':trace();break;
 case 'save':save();break;
 case 'saveok':{
  const v=stored($('name').value.trim()||'自定义牌局');
  const data=load('library',[]);data.unshift(v);if(!keep('library',data))break;
  pos=clean(v);closeModal();nav();toast('已保存到我的牌谱');break;
 }
 case 'delete':{
  if(!b.dataset.again){b.dataset.again=1;b.textContent='确认删除';return}
  const x=b.dataset.a.split(':')[2],data=load(x,[]);data.splice(n,1);keep(x,data);library(x==='mistakes');nav();break;
 }
 case 'open':case 'redo':{
  const v=load(a==='open'?'library':'mistakes',[])[n];closeModal();setPos(v,a==='open'?'solver':'train');break;
 }
 case 'export':exportPos(stored($('name').value.trim()||pos.title));break;
 case 'download':exportPos(load('library',[])[n]);break;
 case 'random':if(fieldRetry&&!inRound){fieldNext();break}if(inRound){roundNext();break}if(mode==='train'&&drillIndex()!=null){nextDrill();break}closeModal();setPos(randomPos(mode==='arrange'));break;
 case 'use':setPos(pos,'solver');break;
 case 'pick':{
  const i=selected.indexOf(n);if(i<0)selected.push(n);else selected.splice(i,1);drawHand();break;
 }
 case 'clear':selected=[];drawHand();break;
 case 'pin':pin(chosen()[+($('decl')?.value||0)]);break;
 case 'unpin':comparison=null;pins=[];solve();break;
 case 'group':pin(arr.moves[n]);break;
 case 'mistakes':library(true);break;
 case 'answer':pin(trial[n]);break;
 case 'analyze':liveStudy=null;seed=usingAI()&&pos.drill!=null?drills[pos.drill].seed:Math.floor(Math.random()*2147483647);solve();break;
 case 'cancel':if(revealed){closeReview();break}stop();if(mode==='train'){grading=null;pins=[];marked=false}aiNote='';render();break;
 case 'row':{
   const body=document.querySelector('.tbody'),old=body.scrollTop;
   active=E.key(ranking()[n].m);drawRight();document.querySelector('.tbody').scrollTop=old;break;
 }
 }
}
document.addEventListener('click',event=>{
 const b=event.target.closest('button[data-a]');
 if(!b||b.disabled)return;
 if(b.dataset.a==='match:card'&&event.detail>0)return;
 const [a,k]=b.dataset.a.split(':');
 try{click(a,k,Number(k),b)}catch(e){toast(e.message)}
});
document.addEventListener('change',async e=>{
 const el=e.target,v=el.value;
 try{
  if(el.closest('.record-form')){checkRecord();return}
  switch(el.id){
   case 'guideFirst':guideOpen(Number(v),Number($('guideSecond').value));break;
   case 'guideSecond':guideOpen(Number($('guideFirst').value),Number(v));break;
   case 'studyA':case 'studyB':studyDialog('move',Number($('studyA').value),Number($('studyB').value));break;
   case 'engine':engineChange(v);break;
   case 'editBank':edit.bank=+v;break;
   case 'sort':sort=v;active='';baseline='';drawRight();break;
   case 'baseline':{
    baseline=v;
    const old=document.querySelector('.tbody').scrollTop;
    drawRight();document.querySelector('.tbody').scrollTop=old;break;
   }
   case 'style':style=v;solve();break;
   case 'amount':amount=Number(v);solve(!!aiNote);break;
   case 'level':if(pos.publicLog)toast('级牌已变更，移除原来的逐手记录');setPos({...pos,L:+v,publicLog:undefined,decl:'',title:'自定义牌局'});break;
   case 'editL':edit.L=+v;edit.decl='';updateEditor();break;
   case 'editOwner':edit.owner=+v;updateEditor();break;
   case 'editTop':edit.decl=v;checkEditor();break;
   case 'first':edit.out.sort((a,b)=>a===+v?-1:1);updateEditor();break;
   case 'file':{
    const f=el.files[0];if(!f)break;
    if(f.size>8*1024*1024)throw Error('文件超过 8 MB');
    const p=JSON.parse(await f.text());
    if(p.format==='guanyan-backup-2'){previewBackup(p);break}
    if(f.size>80000)throw Error('牌局文件过大');
    clean(p);
    closeModal();setPos(p,'solver');break;
   }
  }
 }catch(err){
  if(el.id==='level')el.value=pos.L;
  if($('dialog').open&&el.id==='file')closeModal();
  toast('无法应用，'+err.message);
 }
});
document.addEventListener('input',e=>{
 if(e.target.closest('.record-form')){checkRecord();return}
 if(e.target.id!=='leftnum')return;
 setLeftNum(e.target.value===''?-1:Number(e.target.value));checkEditor();
 document.querySelector('.zones .on b').textContent=e.target.value||'—';
});
$('dialog').addEventListener('click',e=>{
 if(e.target!==$('dialog'))return;const x=e.target.getBoundingClientRect();
 if(e.clientX<x.left||e.clientX>x.right||e.clientY<x.top||e.clientY>x.bottom)closeModal();
});
let prevWidth=0;
new ResizeObserver(([entry])=>{if(prevWidth!==entry.contentRect.width){prevWidth=entry.contentRect.width;drawHand()}}).observe($('left'));
window.addEventListener('hashchange',openRoute);
if(!openRoute())homeOpen();
