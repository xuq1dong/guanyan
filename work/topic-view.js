function topicMenu(){
 const size=load('topicLength',10);
 const tiles=Object.entries(topicKinds).map(([k,[title,desc,icon]],i)=>{
  const stage=topicStageFor(k);
  if(topicStage!=='all'&&stage!==topicStage)return '';
  const b=topicState[k],run=b?.run,n=Object.keys(b?.history||{}).length,redo=topicPending(k).length;
  const active=run&&run.at<run.ids.length;
  return `<section class="tp-tile tp-${k}">
  <div class="between"><span class="tp-icon">${ic(icon)}</span><small>${topicStages[stage]}　/　100 题</small></div>
  <h2>${title}</h2><p>${desc}</p>
  <div class="tp-meter"><i style="width:${n}%"></i></div>
  <div class="between tp-fine"><span>已练 ${n} / 100</span>${redo?btn('topic:redo:'+k,'对照重练 · '+redo,'repeat','link small'):''}</div>
  <div class="row">${active?btn('topic:resume:'+k,'继续练习 · '+(run.at+1)+' / '+run.ids.length,'play','primary'):''}
  ${btn('topic:start:'+k,active?'换一组':'开始训练',active?'dice':'arrow',active?'btn':'primary')}
  ${run&&!active?btn('topic:resume:'+k,'上组小结','chart','btn'):''}</div></section>`;
 }).join('');
 $('topics').innerHTML=`<div class="between tp-heading"><div><h1>真人牌局专项训练</h1>
 <p>800 副真人牌局，每副只练一个决策。先出牌，再看真人和两套 AI 的选择。</p></div>
 <div class="row"><label>每组 ${select('topicLength',topicCounts.map(x=>[x,x+' 题']),size,'每组题数')}</label>
 ${btn('topic:leave',topicBack==='#play'||topicBack==='#human'?'回到牌桌':topicBack==='#home'?'返回首页':'返回训练','','btn')}</div></div>
 <div class="ph-stages">${Object.entries(topicStages).map(([key,label])=>btn('topic:stage:'+key,label+' '+Object.keys(topicKinds).filter(k=>key==='all'||topicStageFor(k)===key).length*100,'','ph-stage','aria-pressed="'+(topicStage===key)+'"')).join('')}</div>
 <div class="tp-tiles">${tiles}</div>
 <div class="tp-fine tp-bottom">${ic('safe')} 未练题优先，同组不重复。起手和中盘按暗牌模拟复核，残局另有原底牌精算。${btn('topic:help','选题和评分说明','info','link small')}</div>
 <div class="tp-fine">牌谱改编自 CardKS / KSCB · Lin 等 · CC BY-NC 4.0</div>`;
}
function topicHelp(){
 modal('真人专项如何选题',`<article>
 <h3>先按当时能看到的信息出牌</h3><p>从 11,925 副可唯一还原的牌谱里选出 800 副，每副只取一手。每组优先抽未做题，进度保存在浏览器，导出训练备份可一并带走。</p>
 <h3>起手和中盘</h3><p>起手保留自己的 27 张牌，练首出或第一圈跟牌。中盘全桌剩 40 至 72 张，四家都在场，从第 4 圈起取题。对家信号只分析公开动作的后果，无法确定对家的真实意图。</p>
 <p>可以换理牌方案、点组选中或逐张选牌。guandan-rl 与掼研分别独立选牌。只有两个 AI 的首选同组、你的选择不同组，而且复核净差超过 0.1 级和抽样误差，才会自动列入建议重练。还可以自己选择加入或移出。</p>
 <h3>四类残局</h3><p>全桌共余 8 至 17 张。人机分歧要求两个 AI 首选同组，真人选择不同组，单换花色不算分歧。炸弹时机要求能用炸弹或同花顺压住对手。对家配合包括决定是否压对家，以及对家剩一两张时怎样送走。关键级差要求有普通出法与明牌最优相差 2 或 3 级。</p>
 <h3>暗牌与明牌分开看</h3><p>guandan-rl 1.16.2 和掼研模拟分别用自己的手牌与当时的公开信息选牌。两个推荐和模拟数据已提前算好，可断网查看。暗牌收益按同样的 512 组随机分牌比较，未按过牌推测牌力。</p>
 <p>残局揭牌后按原底牌计算双方都最优应对时的单副净升级。比如从我方升 1 级变成对方升 1 级，净差为 2 级。小结记录原底牌下的差距，供你重练。即便两套 AI 都选了另一手，也不会据此判错或写进实战错题本。</p></article>`,btn('close','知道了','','primary'),'bigger');
}
function topicHeading(title,detail){
 return `<div class="between tp-heading"><div class="row"><h1>${title}</h1><span class="tp-fine">${detail}</span></div>
 ${btn('topic:home','返回专项','layers','btn mini')}</div>`;
}
function topicTable(x){
 const {p,g,top}=x,L=p.L;
 const seats=[1,2,3].map(i=>`<div class="seat seat${i}">${p.n[i]?`<span class="backs">${[1,2,3].map(()=>`<span class="back">${pip(0,'crest')}</span>`).join('')}</span>`:''}
 <span class="snam ${p.n[i]<=2?'hot':''}">${seat[i]} ${p.n[i]?' <b>'+p.n[i]+'</b> 张':matchNames[p.out.indexOf(i)]}</span></div>`).join('');
 const desk=top?`<span class="onboard ${top.c.length>=4?'many':''}">${cards(top.c,'',L)}</span><b class="tag">${seat[p.owner]}出${E.name(top)}</b>`:
 `<span class="lead">${ic('play')}</span><b class="tag">${g.wind?'我借风领出':'我自由领出'}</b>`;
 return `<div class="felt"><div class="oval"></div><div class="tabletop"><span class="level">打 <strong>${E.face(L)}</strong></span>
 ${g.events.length?btn('topic:past','公开牌谱','book','btn mini'):'<span class="ph-first">本副首出</span>'}</div>${seats}<div class="pot">${desk}</div>
 <div class="turn">第 ${g.trick} 圈 · ${sideName(p.bank)}打级</div></div>`;
}
function topicPast(){
 const {g}=topicItem;
 modal('此前的公开动作',`<div class="pr-past">${g.events.map(e=>`<div class="pr-line"><small>${e.lead?'第 '+e.trick+' 圈':''}</small><b class="${e.p%2?'':'good'}">${seat[e.p]}</b><span>${E.name(e.m)}</span><span>${faces(e.m.c,g.L)}</span></div>`).join('')}</div>`,btn('close','返回题目','','btn'),'bigger');
 $('dialog').querySelector('.content').scrollTop=99999;
}
function topicDraw(){
 if(isPhase(topicKind))return phaseDraw();
 const x=topicItem,{p,ref,i}=x,r=topicState[topicKind].run,picked=r.done[i];
 const show=picked!==undefined,L=p.L;
 const title=topicHeading(topicKinds[topicKind][0],'第 '+(i+1)+' / '+r.ids.length+' 题　·　#'+ref[0]+'　座位 '+(ref[1]+1));
 const hand=E.order(p.h[0],L).map((c,j)=>card(c,j?'':'first',show?'':'topic:pick:'+j,'',L)).join('');
 const history=x.g.events.slice(-4).map(e=>`<div><b class="${e.p%2?'':'good'}">${seat[e.p]}</b>${E.name(e.m)}<small>${e.lead?'领出':e.m.c.length?'跟牌':''}</small></div>`).join('');
 const ask={clash:'只看公开信息，你会怎么出？',bomb:'现在值得交炸弹吗？',team:x.top?'接管这一圈，还是让给对家？':'对家剩 '+p.n[2]+' 张，你怎么领出？',swing:'哪一手更能保护我方收益？'};
 $('topics').innerHTML=title+`<div class="tp-meter"><i style="width:${100*(i+Number(show))/r.ids.length}%"></i></div>
 <div class="tp-play"><section>${topicTable(x)}<div class="tp-hand"><div class="between"><b>我的手牌 · ${p.n[0]} 张</b>
 <span class="warn small">♥ ${E.face(L)} 逢人配</span></div><div class="pack" id="topicHand">${hand}</div><div id="topicChoices"></div></div></section>
 <aside><h2>${show?'本手已作答':ask[topicKind]}</h2><div class="tp-recent">${history}</div>
 ${show?`<div class="tp-played">你选了 <b>${E.name(x.moves[picked])}</b><p>${faces(x.moves[picked].c,L)||'保留手牌'}</p></div>`:
 '<p>点选手牌再确认。也可以直接点下方的合法出法作答。</p><div class="tp-options">'+x.moves.map((m,j)=>btn('topic:answer:'+j,`<b>${E.name(m)}</b><span>${faces(m.c,L)||'保留手牌'}</span>`,'','tp-option')).join('')+'</div>'}</aside></div>
 ${show?topicReview(x,picked):'<p class="tp-fine">只使用当时公开的信息。提交后揭晓真人出法、双 AI 建议和原底牌精算。</p>'}`;
 if(!show)topicChoices();
}
function topicChoices(){
 const {p,moves}=topicItem,hand=E.order(p.h[0],p.L);
 $('topicHand').querySelectorAll('button').forEach((b,i)=>{
  b.classList.toggle('chosen',topicPicks.includes(i));b.setAttribute('aria-pressed',topicPicks.includes(i));
 });
 const selected=E.sorted(topicPicks.map(j=>hand[j])).join();
 const choices=moves.map((m,j)=>m.c.length&&E.sorted(m.c).join()===selected?btn('topic:answer:'+j,'出'+E.name(m),'arrow','primary'):'').join('');
 $('topicChoices').innerHTML=`<div class="row">${topicItem.top?btn('topic:answer:'+moves.indexOf(E.pass),'过牌'):''}
 ${choices||'<span class="tp-fine">'+(topicPicks.length?'这组牌不能出':'请点选手牌')+'</span>'}${topicPicks.length?btn('topic:clear','清空','','link'):''}</div>`;
}
function topicInsight(x,picked,best){
 const {ref,p,moves,human}=x,[,,,tag,rl,sim,v,metrics]=ref;
 const val=i=>E.name(moves[i])+'（'+signed(v[i],0)+' 级）';
 const bestOf=fn=>moves.map((m,i)=>i).filter(i=>fn(moves[i])).sort((i,j)=>v[j]-v[i])[0];
 const swing=()=>moves.findIndex((m,i)=>m.c.length&&!m.b&&[2,3].includes(v[best]-v[i]));
 const swingBest=()=>bestOf(m=>!m.b&&m.c.length);
 const label=i=>E.name(moves[i]);
 const control=i=>pct(metrics[i][2]/512);
 let why;
 if(tag==='clash'){
  const b=v[human]-v[rl];
  why='真人选了'+val(human)+'，两个 AI 都选了'+label(rl)+'。这副底牌下，'+(v[rl]!==v[sim]?'两套 AI 用牌不同，分别为 '+signed(v[rl],0)+' 和 '+signed(v[sim],0)+' 级。':!b?'两条路线同分。':(b>0?'真人路线':'AI 路线')+'多拿 '+Math.abs(b)+' 级。');
 }else if(tag==='bomb'||tag==='hold'){
  const fire=bestOf(m=>m.b),wait=bestOf(m=>!m.b);
  why='开炸一侧最好是'+val(fire)+'，不开炸最好是'+val(wait)+'。按暗牌模拟，我方下圈领出的比例分别为 '+control(fire)+' 和 '+control(wait)+'，本圈结束整副时不计领出。';
 }else if(tag==='feed'){
  const rest=bestOf(m=>!topicCanFeed(x,m));
  why='对家最后是 '+faces(x.g.board.h[2],p.L)+'。领出'+label(best)+'，若下家过牌，对家能直接接完。改出'+label(rest)+'就无法这样送走对家，两手净差 '+(v[best]-v[rest])+' 级。';
 }else if(tag==='swing'){
  const a=swingBest(),b=swing();
  why='只看普通出牌，'+val(a)+'和'+val(b)+'的净差是 '+(v[a]-v[b])+' 级。'+(Math.sign(v[a])!==Math.sign(v[b])?'这会改变拿头游的一方。':'两条路线的搭档名次不同。');
 }else{
  const pass=bestOf(m=>!m.c.length),play=bestOf(m=>m.c.length);
  why='对家还剩 '+p.n[2]+' 张。'+val(pass)+'能保留对家的领出机会，若改为接管，最好是'+val(play)+'。在这副底牌下，'+(v[pass]>v[play]?'让过':'接管')+'更好。';
 }
 const m=metrics[picked],d=m[0]-metrics[sim][0];
 const blind=picked===sim?'你和掼研模拟选择相同。':Math.abs(d)<5.12?'你的选择与掼研模拟首选在复核中相差不到 0.01 级。':'你选的'+label(picked)+'比掼研首选'+label(sim)+'平均'+(d>0?'多':'少')+'拿 '+(Math.abs(d)/512).toFixed(2)+' 级。';
 return `<p><b>暗牌复核</b>　${blind}512 组分牌仅作估算。</p><p><b>揭牌对照</b>　${why}</p>`;
}
// Show two concrete continuations even if the player's choice tied for best.
function topicPair(x,mine){
 const {p,g,ref,moves}=x,v=ref[6],hi=Math.max(...v),best=v.indexOf(hi);
 const other=v[mine]!==hi?best:moves.findIndex((m,i)=>v[i]<hi&&(
  ref[3]==='swing'?m.c.length&&!m.b&&[2,3].includes(hi-v[i]):
  ref[3]==='clash'?[ref[4],x.human].includes(i):
  ['hold','bomb'].includes(ref[3])?Boolean(m.b)!==Boolean(moves[mine].b):
  ref[3]==='feed'?!topicCanFeed(x,m):Boolean(m.c.length)!==Boolean(moves[mine].c.length)));
 const proof=x.proof??=E.exact(E.normalize({...p,h:g.board.h}),()=>{},45000);
 return [mine,other<0?v.indexOf(Math.min(...v)):other].map(i=>{
  const z=proof.rows.find(a=>PostEngine.same(a.m,moves[i]));
  return {z,title:i===mine?'你的选择':v[i]===hi?'最优路线之一':'另一种出法'};
 });
}
function topicLines(x,picked){
 return '<div class="tp-lines">'+topicPair(x,picked).map(({z,title})=>{
  const steps=z.trace.slice(1).filter(a=>a.m.c.length);
  const route=steps.slice(0,3).map(a=>seat[a.p]+(a.fresh?'领出':'接')+E.name(a.m));
  const end=z.out.map((p,i)=>seat[p]+matchNames[i]).join(' · ');
  return `<div><small>${title}　·　${signed(z.ys[0],0)} 级</small><p>${[E.name(z.m),...route].join(' → ')}${steps.length>3?' …':''}</p><span>${end}</span></div>`;
 }).join('')+'</div>';
}
function topicReview(x,picked){
 const {moves,p,top,human,ref}=x,[,,,,rl,sim,v,stats]=ref;
 const best=v.indexOf(Math.max(...v)),gap=v[best]-v[picked];
 const r=topicState[topicKind].run;
 const go=topicLook!=null?btn('topic:report','返回小结','chart','primary'):
  btn('topic:next',r.done.length===r.ids.length?'本组小结':'下一题','arrow','primary');
 const metrics=stats.map(([sum,w],i)=>({key:E.key(moves[i]),ev:sum/512,win:w/512}));
 const guide={count:E.shortlist(E.normalize(p)).moves.length,amount:500,rl:moves[rl],sim:moves[sim],metrics,
  audit:{best:v[best],rows:moves.map((m,i)=>({m,ev:v[i]}))}};
 const review={...x,legal:moves.length,m:moves[picked],original:{aligned:true,m:moves[human],p,top},answer:{n:512,guide}};
 const table=moves.map((m,i)=>`<div class="tp-values ${i===picked?'mine':''}"><span>${E.name(m)} ${i===picked?'· 你选':''}<small>${faces(m.c,p.L)||'保留手牌'}</small></span><b>${signed(metrics[i].ev)}</b><b class="${v[i]===v[best]?'good':''}">${signed(v[i],0)}</b></div>`).join('');
 return `<section id="topicReview"><div class="tp-take"><div class="between"><h2>${gap?'原底牌下，和最优相差 '+gap+' 级':'原底牌下，和最优同分'}</h2>${go}</div>
 <p>你选了 <b>${E.name(moves[picked])}</b>，明牌最优出法之一为 <b>${postMove(moves[best],p.L,true)}</b>。这项差距不直接判作盲打失误。</p>
 ${topicInsight(x,picked,best)}</div>
 ${humanPanel(review,x.g.book)}
 <div class="tp-proof"><h3>两条明牌路线</h3><p class="tp-fine">固定第一手后，双方都按最优打法续打。这里只列后续前三次出牌，省略过牌。</p>
 ${topicLines(x,picked)}<details><summary>查看全部 ${moves.length} 种出法的净升级</summary>
 <div class="tp-values"><span>出法</span><span>暗牌估算</span><span>明牌精算</span></div>${table}</details>
 <div class="between">${btn('topic:trace','看底牌与最优续打','eye','btn')}${go}</div></div></section>`;
}
function topicTrace(){
 const x=topicItem,{p,g}=x,r=topicState[topicKind].run;
 const path=({z,title})=>{
  return `<h3>${title} · ${E.name(z.m)}　${signed(z.ys[0],0)} 级</h3>
   <p>${z.out.map((a,j)=>seat[a]+matchNames[j]).join(' · ')}</p>
   <div class="tp-path">${z.trace.map(a=>`<span class="${a.fresh?'fresh':''}"><b class="${a.p%2?'':'good'}">${seat[a.p]}</b> ${E.name(a.m)} ${faces(a.m.c,p.L)}</span>`).join('')}</div>`;
 };
 modal('原底牌 · 明牌推演',`<article><p>固定首手，之后四家按各自阵营最优续打。同分时仅列一种走法，与原谱后续可能不同。</p>
 ${g.board.h.map((h,i)=>`<p><b>${seat[i]}</b>　${faces(E.order(h,p.L),p.L)||'已出完'}</p>`).join('')}
 ${topicPair(x,r.done[x.i]).map(path).join('')}</article>`,btn('close','回到对照','','primary'),'bigger');
}
function topicReport(){
 if(isPhase(topicKind))return phaseReport();
 const k=topicKind,{ids,done}=topicState[k].run;
 let equal=0,human=0,rl=0,sim=0;
 const rows=ids.map((id,i)=>{
  const ref=topicRefs.get(id).ref,x=topicSpot(ref),pick=done[i],gap=topicGap(id,pick);
  const same=j=>E.group(x.moves[j])===E.group(x.moves[pick]);
  if(!gap)equal++;if(same(x.human))human++;if(same(ref[4]))rl++;if(same(ref[5]))sim++;
  return btn('topic:look:'+i,`<span>第 ${i+1} 题　<small>#${id}</small></span><b>${E.name(x.moves[pick])}</b>
  <span class="${gap?'warn':'good'}">${gap?'差 '+gap+' 级':'最优同分'} ${ic('arrow')}</span>`,'','tp-record');
 }).join('');
 const redo=topicPending(k).length;
 $('topics').innerHTML=topicHeading(topicKinds[k][0]+' · 本组小结','已答 '+ids.length+' 题')+
 `<div class="tp-take"><div class="between"><h2>${equal} / ${ids.length} 题与原底牌最优同分</h2><div class="row">${redo?btn('topic:redo:'+k,'专项重练 · '+redo,'repeat','btn'):''}${btn('topic:start:'+k,'再来一组','arrow','primary')}</div></div>
 <p>与真人同组 ${human} 题　·　与 guandan-rl 同组 ${rl} 题　·　与掼研模拟同组 ${sim} 题</p>
 <p>同组只比较牌型、点数和带牌。原底牌结果只供事后对照。点任一行看讲解，专项重练会从本专项历次仍有差距的题中抽取。</p></div>
 <section class="tp-records">${rows}</section>`;
}
