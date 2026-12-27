// Move consequences use the acting hand and public seat counts alone.
function afterMove(p,m){
 const v=E.normalize(p);
 let s=E.advance({...v,h:p.n.map((n,i)=>i?Array(n).fill(-1):p.h[0].slice())},m);
 const turn=s.turn,hand=s.h[0].slice();
 let passes=0;
 const responders=[],target=s.top;
 while(s.turn>=0&&s.top&&passes<4){responders.push(s.turn);s=E.advance(s,E.pass);passes++}
 return {hand,turn,leader:s.turn,passes,responders,target};
}
function replyExamples(p,state){
 if(!state.target)return [];
 const v=E.normalize(p),answers=[];
 for(const who of state.responders){
  if(!(who%2))continue;
  const known=p.h[who],n=p.n[who],pool=n===known.length?known:v.pool.concat(known);
  if(n>10||pool.length>18)continue;
  const allowed=[];
  for(const z of E.gen(E.sorted(pool),p.L,true)){
   if(z.c.length!==n||!E.beats(z,state.target,p.L))continue;
   if(allowed.some(m=>E.group(z)===E.group(m)))continue;
   try{E.minus(z.c,known)}catch{continue}
   if(!E.identify(z.c,p.L,state.target).some(k=>E.key(k)===E.key(z)))continue;
   allowed.push(z);if(allowed.length===2)break;
  }
  if(allowed.length)answers.push({who,n,known:known.length===n,allowed});
 }
 return answers;
}
function moveStructure(p,m){
 const state=afterMove(p,m),{hand,turn,leader,passes}=state,notes=[];
 const wild=p.L*4+1;
 const rankCount=h=>{const a=Array(15).fill(0);for(const c of h)a[E.rank(c)]++;return a};
 const before=rankCount(p.h[0]),after=rankCount(hand);
 const parts=[];
 before.forEach((n,r)=>{
  if(after[r]===n||!after[r])return;
  const what=n===2?'对子':n===3?'三张':after[r]<4?'同点炸弹':'大炸弹';
  parts.push(E.face(r)+' 的'+what+'余 '+after[r]+' 张');
 });
 if(!m.c.length)notes.push('保留全部手牌。');
 if(m.b)notes.push('动用'+E.name(m)+'。');
 if(parts.length)notes.push('拆开后，'+parts.join('，')+'。');
 const used=m.c.filter(x=>x===wild).length;
 if(used)notes.push('用掉 '+used+' 张红桃级牌，还剩 '+hand.filter(x=>x===wild).length+' 张逢人配。');
 if(!hand.length)notes.push('本手出完，取得'+(['头游','二游','三游'][p.out.length]||'名次')+'。');
 const layout=hand.length?E.arrange(hand,p.L,'short',2800):null;
 if(turn<0)notes.push('本副结束。');
 else if(!passes)notes.push('本圈结束，'+seat[leader]+(p.n[p.owner]===0?'借风':'')+'领出。');
 else{
  const owner=m.c.length?0:p.owner;
  notes.push('接着轮到'+seat[turn]+'。若后续都过，'+seat[leader]+(owner!==leader?'借风':'')+'领出。');
 }
 return {hand,leader,notes,layout,answers:replyExamples(p,state)};
}
function guideSituation(x,y){
 const v=E.normalize(pos),moves=[x.m,y.m];
 const passing=moves.some(m=>!m.c.length);
 if(v.top&&pos.owner===2&&passing){
  if(!pos.n[2])return '对家已经出完。留意借风的座位，再决定是否还需要接手。';
  const taking=moves.find(m=>m.c.length);
  if(taking&&taking.c.length===pos.n[0])return '这手能压过对家，直接出完。过牌则让对家保留领出的机会。比较自己先走与帮对家先走，哪一种更有利于全队。';
  if(pos.n[2]===1)return '对家只剩一张。你过牌后，若其余人也不接，对家就能领出最后一张。压住对家会打断这条路线，看看能否换来更高的团队收益。';
  if(pos.n[1]===1&&v.top.c.length===1)return '下家还剩一张，可能接住对家的单张直接走完。压高这手可以拦住部分单张，但也可能抢走对家的领出机会。';
  return '对家暂时压住这一圈。让过可以把下一轮领出的机会留给对家，接手则有机会改由你领出。先比较两边剩下的牌。';
 }
 if(v.top&&passing){
  if(pos.n[pos.owner]===1)return '对手只剩一张。若让对方拿回牌权，下一轮可能直接走完。比较接手的代价与失去牌权的风险。';
  return '过牌保留当前组合，跟出有机会抢回领出权。先看过牌之后还有谁能接手。';
 }
 if(!!x.m.b!==!!y.m.b)return '炸弹能争取牌权，也可能是之后唯一的拦截手段。比较现在用炸与留炸的收益，以及出完后还需要几手。';
 if(moves.some(m=>m.c.includes(pos.L*4+1)))return '红桃级牌可以补多种组合。看它用掉之后，剩下的牌是否还能顺利接上。';
 if(moves.some(m=>m.c.includes(52)||m.c.includes(53)))return '先看出王能否争取领出权，再看余牌还留了哪些接手的机会。';
 return v.top?'比较接住这一圈后剩下的组合，以及为此拆开的牌。':'先比较出完后剩几手，再看哪种出法更可能拿回牌权。一次出得多不一定更快走完。';
}
function guideEvidence(a,b){
 const method=result.method;
 let heading='',body='',note='',ha=null,hb=null,u=0;
 if(method==='exact'){
  heading='明牌最优应对';body='左边相对右边的净升级差为 '+signed(a.ev-b.ev,0)+' 级。';
  note='各展示一条最优路线，可能存在同分出法。';
 }else if(method==='sim'){
  const bins=[-3,-2,-1,1,2,3];
  ha=bins.map(z=>a.count[z]);hb=bins.map(z=>b.count[z]);
  u=uncertainty(a,b);const d=a.ev-b.ev;
  heading='相同分牌下模拟 '+result.amount.toLocaleString()+' 次';
  body='左边相对右边平均 '+signed(d,3)+' 级，抽样误差约 ±'+u.toFixed(3)+' 级。'+(Math.abs(d)<=u?'两手暂时分不出明显高低。':'');
  note='后续按掼研规则出牌，误差只包括配对抽样的波动。';
 }else{
  const ctx=(!revealed&&pos.drill!=null&&pos.ply==null||liveStudy)?studyContext():null;
  const row=x=>ctx?.rows.find(z=>z.key===E.key(x.m));
  const A=row(a),B=row(b);
  if(A&&B){
   const s=ctx.s,d=pairMetrics(s,A.i,B.i,1),base=pairMetrics(s,A.i,B.i,0);
   ha=s.hist[1][A.i];hb=s.hist[1][B.i];
   heading='按公开牌谱推测其他三家的牌';
   body='左边相对右边平均 '+signed(d.diff,3)+' ± '+d.half.toFixed(3)+' 级。均匀分牌时为 '+signed(base.diff,3)+' 级。';
   if(!s.sampled&&base.same===1)body+='所有分牌都同分。';
   else if(Math.abs(d.diff)<=d.half)body+='两手的差距在抽样误差内。';
   else if(d.diff*base.diff<0)body+='两种分牌假设给出了相反的排序。';
   note='抽样 '+s.totals[1].toLocaleString()+' 次，首手以后按四家明牌最优应对计算。± 只反映配对抽样波动。';
  }else if(result.mode==='known'){
   heading='按已知牌约束抽样';body='左边相对右边平均 '+signed(a.value-b.value,3)+' 级。';note='仅依据 '+result.sims+' 副满足条件的样本，结果可能波动。';
  }else{
   heading='网络估值';body='左边 '+signed(a.q,2)+' 级，右边 '+signed(b.q,2)+' 级。';
   note='这是搜索前的估值。无法据此确定实际少拿几级。可用「对照模拟」比较两种出法的收益分布。';
  }
 }
 if(ha&&hb){
  const n=ha.reduce((a,b)=>a+b,0);
  const items=[['我方头游',h=>h[3]+h[4]+h[5]],['我方双上',h=>h[5]],['对方双上',h=>h[0]]].map(([label,f])=>[label,f(ha)/n,f(hb)/n]).sort((a,b)=>Math.abs(b[1]-b[2])-Math.abs(a[1]-a[2]));
  const [label,p,q]=items[0];
  if(Math.abs(p-q)>=.001)body+='其中，'+label+'的比例左边为 '+pct(p)+'，右边为 '+pct(q)+'。';
 }
 return `<div class="guide-evidence"><b>${heading}</b><p>${body}</p><small>${note}</small></div>`;
}
function guideSide(x){
 const {hand,notes,layout,answers}=moveStructure(pos,x.m);
 const finish=result.method==='exact'?lineCue(x):'';
 return `<section><div class="guide-cards">${faces(x.m.c)||'过牌'}</div><b>${hand.length?'余 '+hand.length+' 张 · '+(layout.limited?'约 ':'')+layout.moves.length+' 手':'手牌出完'}</b>
 <div class="guide-rest">${layout?layout.moves.map(m=>`<span title="${m.c.map(E.str).join(' ')}">${E.name(m)}</span>`).join(''):''}</div>
 ${notes.map(t=>`<p>${t}</p>`).join('')}
 ${answers.map(r=>`<p class="guide-risk">若此前无人接，${seat[r.who]}剩 ${r.n} 张，${r.known?'可以用':'若持有'}${r.allowed.map(z=>'「'+E.name(z)+'」').join('或')}${r.known?'':'就能'}一次出完。${r.known?'':'这里只列可能的牌。'}</p>`).join('')}
 ${finish?`<p class="good">${finish}。</p>`:''}</section>`;
}
function guideOpen(i,j){
 if(!result||result.rows.length<2)return;
 const rows=ranking(),sel=choice();
 if(!rows[i])i=rows.indexOf(sel);
 if(!rows[j]||j===i){
  j=rows.findIndex((r,k)=>k!==i&&E.key(r.m)===baseline);
  if(j<0)j=i!==0?0:pos.owner===2&&pos.table.length?rows.findIndex((x,k)=>k!==i&&!x.m.c.length):1;
  if(j<0)j=1;
 }
 const opts=rows.map(({m},k)=>[k,(k===0?'首选 · ':E.key(m)===grading?'你选 · ':'')+E.name(m)+' '+m.c.map(E.str).join('')]);
 const a=rows[i],b=rows[j];
 modal('拆牌与牌权',`<p class="guide-lead">${guideSituation(a,b)}</p>
 <div class="guide-select">${select('guideFirst',opts,i,'左边出法')}${select('guideSecond',opts.filter(([k])=>k!==i),j,'右边出法')}</div>
 <div class="guide-grid">${guideSide(a)}${guideSide(b)}</div>
 ${guideEvidence(a,b)}<p class="hint">余牌手数按手数优先理牌，未考虑能否取得领出权。以上是两种出法可核对的后果，无法还原模型内部的想法。</p>`,
 btn('close','返回牌桌','','btn')+(result.method==='ai'?btn('guideSim','对照模拟','chart','primary'):btn('guideTrace',result.method==='exact'?'查看左边推演':'左边样本复盘','play','primary')),'bigger guide');
}
function guideCompare(asTrace){
 const rows=ranking(),a=rows[+$('guideFirst').value],b=rows[+$('guideSecond').value];
 if(!a||!b)return;
 if(asTrace){active=E.key(a.m);closeModal();drawRight();trace();return}
 const both=[...new Map([...pins,a.m,b.m,rows[0].m].filter(m=>m.c.length).map(x=>[E.key(x),x])).values()];
 if(both.length>6)return toast('请先清除部分指定牌再对照');
 pins=both;active=E.key(a.m);closeModal();engineChange('sim',true);
 if(comparison)comparison.guide=[E.key(a.m),E.key(b.m)];
}
function canDeep(v=E.normalize(pos)){
 return mode==='solver'&&v.total===108&&!v.known&&!v.top;
}
function depthButton(){
 if(!canDeep()||pending)return '';
 const size=E.shortlist(E.normalize(pos),[],Infinity).groups;
 return `<div class="depthbox"><div><strong>起手深度分析</strong><small>${result?.expanded?'已覆盖所有分组，各组保留一个代表':'模拟覆盖 '+size+' 个出牌分组，可随时停止'}</small></div>
 <div class="inline">${deepMode?btn('depthOff','常规模拟','','link small'):''}${btn('depth',deepMode?'调整次数':'扩大候选','layers','btn mini')}</div></div>`;
}
function depthMenu(){
 if(!canDeep()||pending)return;
 const n=E.shortlist(E.normalize(pos),[],Infinity).groups;
 modal('起手深度分析',`<div class="deep-numbers"><b>12</b> → <b>${n}</b> 个出牌分组</div>
 <p class="hint">按牌型、点数、张数和带牌分组，每组选择一个代表出法，另保留你指定的出法。不同花色和逢人配的用法没有全部穷举。</p>
 <div class="deepoptions">${[100,500,2000].map(k=>btn('deepRun:'+k,`<b>每种 ${k.toLocaleString()} 次</b><small>约 ${(n*k).toLocaleString()} 次模拟</small>`,'','roundtopic')).join('')}</div>
 <p class="hint">首选按掼研模拟净收益排序。各组共用相同的随机分牌，后续都按掼研规则出牌。分组数和次数越多，需要的时间越长。可以停止计算。</p>`,btn('close','返回牌桌','','btn'),'bigger');
}
let recheckWorker=null;
function stopRecheck(){if(recheckWorker)recheckWorker.terminate();recheckWorker=null}
function depthPair(){
 const cmp=(a,b)=>b.ev-a.ev||b.win-a.win;
 return [result.rows.slice(0,result.regular).sort(cmp)[0],result.rows.slice().sort(cmp)[0]];
}
function recheckOpening(){
 if(!result?.expanded||recheckWorker||result.freshCheck)return;
 const source=result,moves=depthPair().map(x=>x.m);
 const other=(seed+10000339)>>>0;
 const w=recheckWorker=new Worker(url);
 function fail(){if(w!==recheckWorker)return;stopRecheck();drawRight();toast('复核未完成，请重试')}
 w.onerror=fail;
 w.onmessage=({data})=>{
  if(w!==recheckWorker||source!==result)return;
  if(data.error)return fail();
  if(!data.result){if($('recheckProgress'))$('recheckProgress').textContent=data.i+' / '+data.n;return}
  const [a,b]=data.result.rows;
  for(const item of [a,b])item.ev=item.ys.reduce((s,n)=>s+n,0)/item.ys.length;
  result.freshCheck={diff:b.ev-a.ev,margin:uncertainty(b,a),seed:other};
  stopRecheck();drawRight();
 };
 w.postMessage({p:pos,pins:moves,seed:other,recheck:true});drawRight();
}
function depthResult(){
 if(!result?.expanded)return '';
 const [original,current]=depthPair();
 const diff=current.ev-original.ev,margin=uncertainty(current,original);
 const v=result.freshCheck;
 const fresh=v?`<p class="fresh-result">另用 1,000 次新分牌复核，扩大后的首选相对常规首选 ${signed(v.diff,3)} ± ${v.margin.toFixed(3)} 级。${Math.abs(v.diff)<=v.margin?'差距在抽样误差内。':v.diff<0?'这批分牌更看好常规首选。':'这批分牌仍看好扩大后的首选。'}</p>`:recheckWorker?`<span id="recheckProgress">0 / 1000</span>${btn('endRecheck','停止复核','','link small')}`:btn('recheck','换新分牌复核','repeat','link small');
 return `<div class="depthnote"><b>深度分析 · ${result.groups} 组</b>
 <p>${original===current?'按净收益比较，扩展前后首选一致。':`常规首选 ${E.name(original.m)}，扩大后 ${E.name(current.m)}。本批模拟相差 ${diff.toFixed(3)} ± ${margin.toFixed(3)} 级。${diff<=margin?'差距在抽样误差内。':'从多种候选中挑出的最高值可能偏高。'}`}</p>${original===current?'':`<div class="deep-check">${btn('standardRef','对照原首选','chart','link small')}${fresh}</div>`}</div>`;
}
