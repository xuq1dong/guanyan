// Explanations report observable consequences, not a reconstruction of the network's reasoning.
function postTone(kind){
 if(kind==='good')return 'ok';
 if(kind==='major')return 'redflag';
 if(kind==='review')return 'amber';
 if(kind==='split'||kind==='unclear')return 'blue';
 return '';
}
function postBadge(x){
 const k=x.answer?.kind;
 return `<span class="pr-badge ${postTone(k)}">${k?PostEngine.labels[k]:post.busy===x?'分析中':'待分析'}</span>`;
}
const postNum=n=>n.toFixed(2),postDiff=n=>signed(n,2);
function postMove(m,L,full=false){
 if(!m.c.length)return '过牌';
 return E.name(m)+(full?'（'+m.c.map(E.str).join(' ')+'）':'');
}
function postTitle(x){
 const r=x.answer,m=E.name(x.m);
 if(r?.guide?.veto)return r.kind==='close'?'实际底牌下同分，不判错':'暗牌估算和明牌结果相反，不判错';
 if(r?.guide?.rl&&r.kind==='split')return '两种判断有分歧，先不判错';
 if(!r)return '正在还原当时的选择';
 if(r.kind==='forced')return !x.m.c.length?'只能过牌，这手没有失误':'只有这一手能出';
 if(r.kind==='error')return '没能算完，暂不评价';
 const a=E.name(r.alt),d=postNum(Math.abs(r.diff));
 switch(r.kind){
 case 'good':return '建议保留你的选择 · '+m;
 case 'major':case 'review':return '建议改为'+(a===m?'另一组用牌':a)+'，预计多拿 '+d+' 级';
 case 'split':return r.method==='study'?'两种分牌假设给出了不同答案':'AI 和模拟的判断不同';
 case 'unclear':return '证据还不够，先不判好坏';
 default:return r.same===1?'这两手在本次比较中始终同分':'两手收益相近，可以保留原打法';
 }
}
function postFactor(x){
 const r=x.answer,{mine:a,other:b}=r;
 const items=[['我方至少升两级','earn2'],['对方至少升两级','fall2'],['我方拿头游','win'],['我方双上','double'],['对方双上','lose']];
 if(r.method!=='study'){
  if(x.p.owner===2&&x.top)items.push(['对家下圈领出','partner']);
  items.push(['我方下圈领出','us'],['对手本圈走完','finish'],['对方下圈领出','them']);
 }
 return items.map(([name,k])=>({name,k,a:a[k],b:b[k],s:Math.abs(a[k]-b[k])})).sort((u,v)=>v.s-u.s);
}
function postReasons(x,own,other){
 const {m,p,top}=x,r=x.answer,b=r?.alt;
 if(!r)return '';
 if(r.kind==='error')return '<p>你仍可查看当时的牌面和已知动作。稍后可重新分析。</p>';
 if(r.kind==='forced'){
  const cause=!m.c.length?`桌面是${seat[p.owner]}的${E.name(top)}。手里没有能压住它的牌，包括可用的炸弹。`:'领出时不能过牌，你的手里只剩这一种合法出法。';
  return `<p>${cause}${own.notes.at(-1)}这手不计好坏。</p>`;
 }
 const facts=[],moves=[m,b],pass=moves.find(z=>!z.c.length);
 if(r.guide?.audit){
  const {mine,other}=r.guide.audit;
  facts.push('赛后固定实际底牌，假设四家都最优续打，你的'+E.name(m)+'为 '+signed(mine,0)+' 级，'+E.name(b)+'为 '+signed(other,0)+' 级。'+(r.guide.veto?'这和暗牌估算的判断不同，这手不收进错题本。':'这项核验不参与两个 AI 选牌。'));
 }
 const short=z=>E.name(z),take=moves.find(z=>z.c.length);
 const focus=r.kind==='review'||r.kind==='major'?b:r.kind==='good'?m:null;
 if(p.out[0]===2)facts.push('对家已经拿到头游。'+(p.out.length===1?'你能第二个走完就双上，赶在任一对手前走完也能保住两级。':'现在争的是三游。你先走就升两级，落到末游只能升一级。'));
 else if(p.out.length){
  const first=seat[p.out[0]];
  facts.push(first+'已经拿到头游。'+(p.out.length===1?'先争取拦住对方双上，再看能否让另一名对手落到末游。':'对家已经第二个走完。现在抢到三游就能让对方只升一级。'));
 }
 if(pass&&top){
  const keep=m.c.length?other:own;
  const leader=keep.leader;
  const next=leader===p.owner?'继续领出':'借风领出';
  if(!p.n[p.owner]){
   facts.push(seat[p.owner]+'已出完。过牌且本圈无人再接，'+seat[leader]+'将'+next+'。打出'+short(take)+'可以争取改变领出顺序。');
  }else if(p.owner===2){
   facts.push('现在是对家压住这一圈。过牌后若没人再接，'+(p.n[2]===1?'对家能领出最后一张。':'对家可以继续领出。')+
    (take.c.length===p.n[0]?'你接手则能直接出完。':'你出'+short(take)+'会把这次领出的机会转到自己手上，前提是没人再压。'));
  }else if(p.n[p.owner]===1){
   facts.push(seat[p.owner]+'只剩一张。放过后如果没人再接，对方下次领出就能走完。'+short(take)+'能打断这条路线。');
  }else{
   const last=afterMove(p,pass).passes===0;
   facts.push((last?'你是本圈最后一个能接牌的人。过牌后，'+seat[leader]+'直接拿回牌权。':'过牌能保留手里的组合，但若没人再接，'+seat[leader]+'会'+next+'。')+'打出'+short(take)+'可以争取接管这一圈。');
  }
 }
 if(pass&&top.k==='s'&&take.k==='s'&&take.r===p.L){
  facts.push('本局打 '+E.face(p.L)+'。'+E.str(take.c[0])+' 是级牌，单出能压住 '+E.name(top)+'，再往上只有大小王能用单张接。');
 }
 if(!own.hand.length||!other.hand.length){
  const finish=!own.hand.length?m:b;
  facts.push('打出'+short(finish)+'就能走完，拿到'+matchNames[p.out.length]+'。'+(p.out[0]===2?'这会和对家直接双上。':p.out.length===0?'头游归我方，接下来由对家的名次决定升几级。':''));
 }
 if(!!m.b!==!!b.b){
  const bomb=m.b?m:b,save=m.b?other:own;
  let left=true;try{E.minus(save.hand,bomb.c)}catch{left=false}
  facts.push('打出'+E.name(bomb)+'会用掉这组炸弹。'+(left?'另一手可以把整组留下，以后再拦截或接手。':'另一手也会动到这组牌，不能完整保留原炸弹。'));
 }
 const wild=p.L*4+1,used=z=>z.c.filter(c=>c===wild).length;
 if(used(m)!==used(b))facts.push('你的出法用掉 '+used(m)+' 张逢人配，对照出法用掉 '+used(b)+' 张。保留下来的红桃 '+E.face(p.L)+' 还可补成其他组合。');
 const splitA=own.notes.find(s=>s.startsWith('拆开')),splitB=other.notes.find(s=>s.startsWith('拆开'));
 if(splitA!==splitB){
  if(splitA)facts.push('你的出法会拆牌。'+splitA);
  else if(splitB)facts.push('对照出法需要拆牌。'+splitB);
 }
 const risk=own.answers.find(a=>!other.answers.some(z=>z.who===a.who))||other.answers.find(a=>!own.answers.some(z=>z.who===a.who));
 if(risk){
  const z=own.answers.includes(risk)?m:b;
  facts.push('选择'+E.name(z)+'后，若之前没人再接，'+seat[risk.who]+'手里只要是'+E.name(risk.allowed[0])+'就能一次走完。这里只举一种可能的分牌。');
 }
 if(own.layout&&other.layout&&own.layout.moves.length!==other.layout.moves.length){
  const a=own.layout.moves.length,c=other.layout.moves.length;
  facts.push('按手数优先理牌，你出完约剩 '+a+' 手，对照方案约剩 '+c+' 手。'+(focus&&(focus===m?a>c:c>a)?'收益较高的一手余牌更多，关键还要看谁能领出。':'这还没算中途能否拿回牌权。'));
 }
 if(!facts.length&&m.k===b.k&&m.r!==b.r){
  const strength=z=>['run','tube','plate','flush'].includes(z.k)?z.r:E.power(z.r,p.L);
  const larger=strength(m)>strength(b)?m:b;
  facts.push('两手都是'+E.kind[m.k]+'。'+short(larger)+'的点数更高，能压过它的同类牌更少，但现在打掉也会消耗这组大牌。');
 }
 if(!facts.length)facts.push('你打出后余 '+own.hand.length+' 张，另一手余 '+other.hand.length+' 张。看看两种余牌组合，以及谁更有机会拿到头游。');
 const lead=postFactor(x)[0];
 if(lead.s>=.01)facts.splice(1,0,'在这 '+r.n.toLocaleString()+' 次'+(r.method==='study'?'分牌推演':'模拟')+'中，'+lead.name+'的比例差别最大。你的出法为 '+pct(lead.a)+'，对照出法为 '+pct(lead.b)+'，相差 '+(lead.s*100).toFixed(1)+' 个百分点。');
 else if(r.same===1)facts.push('所比较的每种分牌里，两种出法的最终净升级都一样。');
 else facts.push('两手在头游、双上等主要结果上的比例都很接近。');
 return facts.slice(0,4).map(s=>'<p>'+s+'</p>').join('');
}
function postSide(x,m,s,mine){
 const r=x.answer,who=mine?'你的选择':r.kind==='review'||r.kind==='major'?'建议出法':'对照出法';
 const best=mine?r.kind==='good':['major','review'].includes(r.kind);
 const items=s.layout?.moves.map(z=>`<span title="${z.c.map(E.str).join(' ')}">${E.name(z)}</span>`).join('');
 return `<section class="pr-side ${best?'better':''}"><div class="pr-who">${who}${best?ic('check'):''}</div>
 <strong>${E.name(m)}</strong><div class="pr-faces">${faces(m.c,x.p.L)||'保留手牌'}</div>
 <div class="pr-rest">${s.hand.length?'余 '+s.hand.length+' 张 · 约 '+s.layout.moves.length+' 手':'手牌出完'}</div>
 <div class="pr-melds">${items||''}</div><p>${s.notes.at(-1)}</p></section>`;
}
function postEvidence(x){
 const r=x.answer,study=r.method==='study',ai=r.method==='ai';
 const d=r.diff,larger=d>0?'对照出法':'你的出法';
 const sentence=d===0?'两手平均净升级相同。':larger+'平均多拿 '+postNum(Math.abs(d))+' 级。';
 const vote=r.guide?'这里比较你的「'+E.name(x.m)+'」和「'+E.name(r.alt)+'」。':study?'按牌谱推测其余三家的手牌，首手以后按明牌最优应对，比较了 '+r.candidates+' 个候选。':
  ai?'guandan-rl 首选'+(r.agree?'与你一致。另选一手备选来比较。':'是对照出法「'+E.name(r.alt)+'」。'):'本机 AI 未能提供可对照的出法，先用规则模拟筛选，再换独立分牌比较。';
 const note=study?'换成均匀分牌'+(r.sampled?'抽样 ':'遍历 ')+r.count.toLocaleString()+' 次，对照出法相对你为 '+postDiff(r.uniform.diff)+' 级。':
 '双方共用相同的均匀分牌，后续都用掼研规则出牌。';
 const metrics=postFactor(x).slice(0,3);
 return `<section class="pr-proof"><h3>收益与依据</h3>
 <p>${vote}${sentence}</p>
 <div class="pr-table">
 <span>${study?'牌谱分牌':'配对模拟'} · ${r.n.toLocaleString()} 次</span><span>你的选择</span><span>对照出法</span>
 <b>平均净升级</b><strong>${postDiff(r.mine.ev)} 级</strong><strong>${postDiff(r.other.ev)} 级</strong>
 ${metrics.map(u=>`<span>${u.name}</span><b>${pct(u.a)}</b><b>${pct(u.b)}</b>`).join('')}</div>
 <p class="pr-fine">对照减原选为 ${postDiff(d)} ± ${postNum(r.half)} 级。${note}误差仅反映配对抽样波动。</p></section>`;
}
function postHand(h,L,m){
 const used=m.c.slice();
 return E.order(h,L).map(c=>{
  const idx=used.indexOf(c);if(idx>=0)used.splice(idx,1);
  return card(c,idx>=0?'p-used':'','','',L);
 }).join('');
}
function postDetail(){
 const ctx=post,x=ctx.list[ctx.index],{p,m,top,answer:r}=x;
 const rows=postVisible(),j=rows.indexOf(x),g=ctx.match;
 const go=`<div class="pr-prevnext">${btn('post:step:-1','上一手','','btn mini',j>0?'':'disabled')}${btn('post:step:1','下一手','','btn mini',j>=0&&j+1<rows.length?'':'disabled')}</div>`;
 const prior=g.events.slice(0,x.t);
 const history=prior.map((a,i)=>`<div class="pr-line"><small>${a.lead?'第 '+a.trick+' 圈':''}</small><b class="${a.p%2?'':'good'}">${seat[a.p]}</b><span>${E.name(a.m)}</span><span>${faces(a.m.c,p.L)}</span></div>`).join('');
 const current=top?seat[p.owner]+'出'+E.name(top):x.wind?'我借风领出':'我领出';
 const action=`<div class="pr-at"><div class="pr-topline"><b>我的第 ${x.i+1} 手</b>${postBadge(x)}${go}</div>
 <div class="pr-context"><span>第 ${x.trick} 圈 · 全局第 ${x.t+1} 步</span><strong>${current}</strong>${top?'<span class="pr-topcards">'+faces(top.c,p.L)+'</span>':''}</div>
 <div class="pr-counts">${p.n.map((n,i)=>`<span class="${n===1?'warn':''}">${seat[i]} <b>${n?n+' 张':matchNames[p.out.indexOf(i)]}</b></span>`).join('')}</div>
 <div class="pr-cards">${postHand(p.h[0],p.L,m)}</div>
 <div class="pr-acted"><span>${m.c.length?'标记的是你打出的牌':'你选择了过牌'}　·　♥ ${E.face(p.L)} 逢人配</span>
 ${prior.length?btn('post:past','此前 '+prior.length+' 步','book','link small'):''}</div></div>`;
 let analysis='';
 if(r){
  const A=moveStructure(p,m),B=r.alt?moveStructure(p,r.alt):null;
  analysis=`<div class="pr-explain"><h2 class="${postTone(r.kind)}">${r.method==='rules'?'仅规则模拟 · ':''}${postTitle(x)}</h2>
  <section class="pr-why"><h3>为什么</h3>${postReasons(x,A,B)}</section>
  ${r.alt&&g.book?'<details class="hb-evidence"><summary>查看配对模拟和余牌</summary>':''}
  ${r.alt?`<div class="pr-versus">${postSide(x,m,A,true)}${postSide(x,r.alt,B,false)}</div>`:''}
  ${r.alt?postEvidence(x):''}${r.alt&&g.book?'</details>':''}
  ${!ctx.demo&&fieldRed(r.kind)?'<div class="field-tools">'+fieldActions(fieldId(ctx.data)+'-'+x.t)+'</div>':''}
  <div class="pr-check" id="prReveal">${btn('post:reveal',p.n.reduce((a,b)=>a+b)<=18?'揭牌核验 · 明牌精算':'查看当时四家手牌','eye','btn mini')}
  <small>${g.book?'事后核对，两个 AI 的盲打首选保持不变':'只作事后核对，原评价保持不变'}</small></div></div>`;
 }else analysis=`<div class="pr-wait">${ic('chart')}<b>你选了${E.name(m)}</b><p>${ctx.busy===x?'正在比较两种出法，先看看当时的手牌。':'当前分析结束后优先计算这一手。'}</p></div>`;
 const target=$('prDetail');
 target.innerHTML=action+(g.book?humanPanel(x):'')+analysis;
 target.past=history;
}
function postReveal(){
 const ctx=post,x=ctx.list[ctx.index],hands=PostEngine.reveal(ctx.data,x.t),box=$('prReveal');
 box.innerHTML=`<div class="between"><b>事后揭牌 · 不参与评分</b>${btn('post:hide','收起','','link')}</div>
 ${hands.map((h,i)=>`<p><b>${seat[i]}　</b>${faces(E.order(h,x.p.L),x.p.L)||'已出完'}</p>`).join('')}<p class="pr-fine" id="prExact"></p>`;
 const hint=$('prExact');
 if(hands.flat().length>18){hint.textContent='合计余牌超过 18 张，仅查看真实手牌。';return}
 hint.textContent='正在按当时真实底牌计算双方最优应对…';
 const w=ctx.revealJob=new Worker(postWorkerURL);
 function finish(s){w.terminate();if(ctx.revealJob===w){ctx.revealJob=null;hint.textContent=s}}
 w.onerror=()=>finish('本次精算未完成。');
 w.onmessage=({data})=>{
  if(data.error)return finish('精算超出预算。本次不显示明牌结论。');
  const best=data.exact.slice().sort((a,b)=>b.ev-a.ev)[0],played=data.exact.find(a=>PostEngine.same(a.m,x.m));
  if(!played)return finish('没有找到完全相同的原出法。');
  const other=data.exact.find(a=>x.answer?.alt&&PostEngine.same(a.m,x.answer.alt));
  const score=(label,m)=>{
   const z=m&&data.exact.find(a=>PostEngine.same(a.m,m));
   return z?label+'为 '+signed(z.ev,0)+' 级。':'';
  };
  const refs=ctx.match.book?score('真人原谱',x.original?.aligned&&x.original.m)+score('guandan-rl',x.answer?.guide?.rl)+score('掼研',x.answer?.guide?.sim):score('对照出法',other?.m);
  finish('若从这里开始明牌最优应对，你的选择为 '+signed(played.ev,0)+' 级。'+refs+(best.ev===played.ev?'你的出法与明牌最优同分。':'明牌最优之一为 '+postMove(best.m,x.p.L,true)+'，净升级 '+signed(best.ev,0)+' 级。')+'这只反映实际分牌下的推演。');
 };
 if(x.answer?.guide?.audit)w.onmessage({data:{exact:x.answer.guide.audit.rows}});
 else w.postMessage({reveal:true,dual:!!ctx.match.book,p:{...x.p,h:hands}});
}
function postMount(){
 const g=post.match,end=Match.outcome(g);
 $('arena').innerHTML=`<div id="post">
 <div class="pr-heading"><div class="inline"><h1>${post.demo?'示例复盘':'逐手复盘'}</h1><span>打 ${E.face(g.L)}　·　${g.bank?'对方':'我方'}打级　·　我方 ${signed(end.score,0)} 级</span></div>
 <div class="field-tools">${post.demo?'':'<div id="prField"></div>'+btn('journal','训练档案','chart','btn mini')}${btn('post:back',matchBack==='#home'?'返回首页':'返回牌桌','','btn mini')}</div></div>
 ${postSettlement()}<div id="prSummary"></div>
 <div class="pr-columns"><aside class="pr-sidebar"><div class="pr-listhead"><b>我的每一步</b><span id="prRatio"></span></div>
 <div id="prList"></div></aside><article id="prDetail"></article></div>
 <div class="pr-foot">按当时已知信息评价。各手的收益差不能相加。${btn('post:explain','评分说明','info','link small')}</div></div>`;
 postRefresh(true,true);
}
function postProgress(){
 const {list,filter,busy}=post;
 if($('prField'))$('prField').innerHTML=btn('mistakes','错题本'+(post.synced?' · 本副 '+post.synced.items:post.synced===null?' · 未保存':''),'book','btn mini');
 fieldNotice();
 const n=list.length,finished=list.filter(x=>x.answer).length;
 const count=(...k)=>list.filter(x=>k.includes(x.answer?.kind)).length;
 const best=list.filter(x=>['major','review'].includes(x.answer?.kind)).sort((a,b)=>b.answer.diff-a.answer.diff)[0];
 const redo=list.some(x=>x.answer?.method==='rules'||x.answer?.kind==='error');
 const summary=[['all','全部',n],['decision','有选择',n-count('forced')],['good','打得好',count('good')],['improve','可改进',count('major','review')],['other','接近或待定',count('close','unclear','split','error')],['forced','唯一选择',count('forced')]];
 $('prSummary').innerHTML=`<div class="pr-stats">${summary.map(([key,label,total])=>btn('post:filter:'+key,`<span>${label}</span><b>${total}</b>`,'','pr-filter '+key+(key===filter?' active':''),(total?'':'disabled')+' aria-pressed="'+(key===filter)+'"')).join('')}</div>
 <div class="pr-bar"><i style="width:${finished/n*100}%"></i></div>
 <div class="pr-call"><span>${finished<n?'分析 '+finished+' / '+n+' 手'+(busy?'　·　正在看第 '+(busy.i+1)+' 手':''):count('error')?'已处理 '+n+' 手，'+count('error')+' 手未能评估':'已看完 '+n+' 手，'+(n-count('forced'))+' 手有选择'}</span>
 ${best?btn('post:key','先看第 '+(best.i+1)+' 手 · 可多拿约 '+postNum(best.answer.diff)+' 级','arrowup','link small'):''}
 ${redo&&finished===n?btn('post:retry','重试模型分析','repeat','link small'):''}</div>`;
 $('prRatio').textContent=postVisible().length+' 手';
 if(busy){
  const badge=elForPost(busy.i)?.querySelector('.pr-badge');
  if(badge)badge.textContent='分析中';
  if(post.index===busy.i&&$('prDetail').querySelector('.pr-wait'))postDetail();
 }
}
function elForPost(i){return $('prList').querySelector('[data-a="post:jump:'+i+'"]')}
function alignPostRow(){
 if(!post||!$('prList'))return;
 const el=$('prList'),cur=el.querySelector('.chosen');
 if(!cur)return;
 const b=cur.getBoundingClientRect(),c=el.getBoundingClientRect();
 if(b.top<c.top||b.bottom>c.bottom)el.scrollTop+=b.top-c.top;
 if(b.left<c.left||b.right>c.right)el.scrollLeft+=b.left-c.left;
}
window.addEventListener('resize',alignPostRow);
function postRefresh(detail=false,scroll=false){
 const el=$('prList'),offset=el.scrollTop,across=el.scrollLeft;
 postProgress();
 el.innerHTML=postVisible().map(x=>{
  const r=x.answer,tag=x.top?seat[x.p.owner]+'出'+E.name(x.top):x.wind?'借风领出':'我领出';
  return btn('post:jump:'+x.i,`<i>${String(x.i+1).padStart(2,'0')}</i><div><b>${E.name(x.m)}</b><small>第 ${x.trick} 圈 · ${tag}</small></div>
   <div class="pr-grade">${postBadge(x)}${['major','review'].includes(r?.kind)?'<small>可多拿 '+postNum(r.diff)+' 级</small>':''}</div>`,'','pr-row'+(x.i===post.index?' chosen':''),'aria-current="'+(x.i===post.index?'step':'false')+'"');
 }).join('');
 el.scrollTop=offset;el.scrollLeft=across;
 if(detail)postDetail();
 if(scroll){
  alignPostRow();
  if($('prDetail').getBoundingClientRect().top<0)$('prDetail').scrollIntoView({block:'start'});
 }
}
function postHelp(){
 if(post?.match.book)return humanExplain();
 modal('怎么看逐手评价',`<article>
 <h3>每手独立判断</h3><p>只看你行动前的手牌、余牌张数和此前公开动作。强制过牌或唯一合法出法单列。该手之后发生的动作、真实底牌和本副输赢不参与评分。每手差值都是当时的估计，不能相加计算总损失。</p>
 <h3>怎么选对照出法</h3><p>通常对照 guandan-rl 的首选。首选与你完全相同时，再取一手模型备选，优先比较不同牌组。两手共用 512 次均匀分牌，后续由掼研规则出牌。模型不可用时先用 48 次规则模拟选一手，再换样本比较，页面会标出。</p>
 <p>合计不超过 14 张时，优先按牌谱推测其余三家手牌，抽样 2,048 次，首手后按明牌最优应对，另用均匀分牌核对。若原出法没有完全匹配或计算未完成，改用上面的两手模拟。</p>
 <h3>标签代表什么</h3><p>平均净升级差不超过 0.10 级记为差距很小。大于 0.10 级但仍在配对抽样误差内，记为难分高低。如果两个判断方向相反且证据足够，记为意见不一。其余情况中，原选更优记为打得好，对照更优记为可以改进，差距达到 0.50 级记为重点改进。</p>
 <p>打得好表示在本次比较中占优。分差可能超过 3 级，例如从对方升 2 级变为我方升 2 级，相差 4 级。误差约为配对差均值标准误的 1.96 倍，未计入模型、后续策略和筛选候选带来的偏差。牌权比例按下一圈实际领出计算，本圈已结束整副时双方都不计入。</p></article>`,btn('close','知道了','','primary'),'bigger');
}
