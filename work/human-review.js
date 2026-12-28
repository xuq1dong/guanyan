// Explanations use public, checkable consequences and independent paired rollouts.
// The reference is UI-only. It is never a label for rating the user's choice.
function humanWhy(p,top,m,info){
 const s=moveStructure(p,m),n=s.hand.length,parts=[];
 if(!m.c.length){
  const has=E.gen(E.sorted(p.h[0]),p.L,true).some(a=>E.beats(a,top,p.L));
  if(!has)parts.push('没有牌能压住'+E.name(top)+'，只能过牌。');
  else if(p.owner===2&&p.n[2])parts.push('不抢对家的牌权。若无人再接，对家可以'+(p.n[2]===1?'领出最后一张。':'拿回牌权，手里还有 '+p.n[2]+' 张。'));
  else parts.push('保留手牌。'+(!p.n[p.owner]?'若无人再接，'+seat[s.leader]+'借风。':'若无人再接，'+seat[p.owner]+(p.n[p.owner]===1?'可以领出最后一张。':'将继续领出。')));
 }else if(!n){
  parts.push('这一手直接走完，拿到'+matchNames[p.out.length]+'。'+(p.out[0]===2&&p.out.length===1?'对家已拿头游，我方双上。':''));
 }else{
  if(m.b)parts.push('花掉'+E.name(m)+'争取领出，普通牌型无法再压。');
  else if(top&&p.owner===2&&p.n[2])parts.push('若无人再压，领出权会从对家转到自己手里。');
  else if(top&&p.owner!==2&&p.n[p.owner]===1)parts.push('拦住只剩一张的'+seat[p.owner]+'，避免对方直接领出走完。');
  else if(top)parts.push('压过'+seat[p.owner]+'的'+E.name(top)+'，争取下一圈领出。');
  else if(m.c.length>=4)parts.push('一次走掉 '+m.c.length+' 张，余 '+n+' 张。');
  else parts.push('先出'+E.name(m)+'，余 '+n+' 张。');
  const cost=s.notes.find(a=>a.startsWith('拆开')||a.startsWith('用掉'));
  if(cost)parts.push(cost);
  if(s.layout?.moves.length===1)parts.push('余牌能用'+E.name(s.layout.moves[0])+'一次走完。');
  else if(s.layout)parts.push('余牌约 '+s.layout.moves.length+' 手。');
 }
 const value=info?`<div class="hb-stat">暗牌估算 <b>${postDiff(info.ev)}</b> 级 · 我方头游 ${pct(info.win)}</div>`:'';
 return '<p>'+parts.join('')+'</p>'+value;
}
function humanPanel(x,practice=null){
 const r=x.answer,o=x.original,q=practice||post.match.book,forced=x.legal===1,guide=r?.guide;
 const rl=forced?x.m:guide?.rl||x.rl,sim=forced?x.m:guide?.sim;
 const cards=(title,m,source=false)=>{
  const separate=source&&!o?.aligned;
  const {p,top}=source&&o?o:x;
  const metric=m&&!separate&&guide?.metrics.find(a=>a.key===E.key(m));
  const actual=m&&!separate&&guide?.audit?.rows.find(z=>PostEngine.same(z.m,m));
  const fixed=actual?`<div class="hb-real">原底牌精算　<b>${signed(actual.ev,0)} 级</b>${actual.ev===guide.audit.best?' · 最优同分':''}</div>`:'';
  let tag='';
  if(source)tag=separate?'原局参照':'同一局面';
  else if(m&&title!=='你的选择')tag=forced?'唯一合法':PostEngine.same(m,x.m)?'与你一致':E.group(m)===E.group(x.m)?'同型换牌':'不同出法';
  const fallback=source?'原谱中这位牌手已没有下一手。':!r?'待计算':title==='guandan-rl'?'模型未返回建议，可重试分析。':'计算未完成。';
  const ctx=separate&&o?`<div class="hb-original">原谱第 ${o.t+1} 步 · ${top?seat[p.owner]+'出'+E.name(top):'自己领出'}</div>`:'';
  return `<article class="hb-line ${separate?'foreign':''}"><div class="hb-caption"><b>${title}</b><small>${tag}</small></div>
   ${m?`${ctx}<strong>${E.name(m)}</strong><div class="pr-faces">${faces(m.c,p.L)||'保留手牌'}</div>
    ${humanWhy(p,top,m,metric)}${fixed}
    ${separate?`<details><summary>看原谱手牌与桌面</summary><p>原手牌　${faces(E.order(p.h[0],p.L),p.L)}</p><p>桌面　${top?faces(top.c,p.L):'自由领出'}</p><p>四家余牌　${p.n.join(' / ')}</p></details>`:''}`:`<p>${fallback}</p>`}</article>`;
 };
 const split=practice?null:post.match.split,diverged=split!=null&&x.t>split;
 const label=diverged?'你和原谱在第 '+(split+1)+' 步分岔。真人栏仅列原谱中这个座位的第 '+(x.i+1)+' 手，桌面和手牌可能不同，不参与比较。两个 AI 都按你实际打到的局面分析。':
  x.t===split?'这是与原谱分岔的第一手。四种选择基于同一局面。':'此时仍与原谱同步，真人的选择只供对照。';
 return `<section class="hb-compare"><div class="hb-caption"><h3>同牌对照 · #${q.id} · 座位 ${q.chair+1}</h3>${practice?'原谱第 '+(x.t+1)+' 步':btn('post:source','看真人全程','book','link small')}</div>
  <div class="hb-path ${diverged?'apart':''}">${practice?'同一局面，真人选择仅供参照。两个 AI 只看你的手牌和之前的公开动作。':label}</div>
  <div class="hb-grid">${cards('你的选择',x.m)}${cards('真人原谱',o?.m,true)}${cards('guandan-rl',rl)}${cards('掼研模拟',sim)}</div>
  <p class="hb-note">${forced?'只有一种合法选择，无须运行模型。':guide?'掼研初选 '+guide.count+' 个候选，每个模拟 '+guide.amount+' 次。再用 '+r.n+' 组新暗牌对照，统一由掼研规则续打。':'先还原出牌，再独立计算两个 AI 的建议。'}${guide?.audit?' 原底牌精算假设此后四家明牌最优应对。':''} 解释依据牌面后果，无法得知真人或模型的真实想法。</p></section>`;
}
function humanSource(){
 const {match:g}=post,refs=Match.reference(g);
 const body=refs.map((x,i)=>{
  const context=x.top?seat[x.p.owner]+'出'+E.name(x.top):'自由领出';
  return `<div class="hb-entry"><b>第 ${i+1} 手 · ${context}</b><span>${E.name(x.m)}　${faces(x.m.c,g.L)}</span><small>${x.aligned?'同一局面':'原谱独立路线'} · 第 ${x.t+1} 步</small></div>`;
 }).join('');
 modal('真人原谱 · #'+g.book.id,`<p class="hint">第 ${g.book.match} 场第 ${g.book.round} 副，原座位 ${g.book.chair+1}。只列这个座位在原局中的全部行动，分岔后的动作不作为当前局面的答案。</p>${body}`,btn('close','返回复盘','','btn'),'bigger');
}
function humanExplain(){
 modal('真人同牌如何复盘',`<article>
 <h3>先检查是否同一局面</h3><p>原谱按同一个座位的行动顺序排列。第一次改变出法前以及改变当手，可以直接比较。此后显示原谱当时的手牌和桌面作参照。真人选择不参与评分或错题收录。</p>
 <h3>两个 AI 各自计算</h3><p>guandan-rl 按你的手牌和公开历史独立推荐。掼研从常规候选中按每种 500 次暗牌模拟的平均净升级排序。两者都看不到其他三家的底牌或原谱后续动作。唯一合法时直接列这手。</p>
 <h3>怎么看分数</h3><p>再取相同的 512 组新暗牌核对不同的建议，按掼研规则续打。先比较你和 guandan-rl。若一致，优先对照掼研的不同首选，再用备选。净级差在 0.1 以内或误差范围内暂不判失误。选择不同可能来自续打策略的偏好。</p>
 <p>两套 AI 首选的牌型或点数不一致、模型缺席或证据不足，都不自动收为错题。当总余牌不超过 18 张时，另按原底牌独立核验。若实际同分、结论相反或核验超时，不据此判错。此项检查不改变任何一方的盲打首选。</p></article>`,btn('close','知道了','','primary'));
}
