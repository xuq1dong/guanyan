let comparison=null;
function compareEngines(){
 if(!comparison||result?.method!=='sim')return '';
 const rs=ranking(),index=rs.findIndex(x=>E.key(x.m)===comparison.first);
 if(index<0)return '';
 const ai=rs[index],lead=rs.reduce((x,y)=>x.ev>y.ev||x.ev===y.ev&&x.win>=y.win?x:y);
 const gap=lead.ev-ai.ev,u=uncertainty(lead,ai);
 const a=btn('row:'+index,E.name(ai.m),'','link');
 let hint=lead===ai?'两种方法的首选一致。':gap===0?'模拟净收益与首选并列。':gap<=u?'两种首选的模拟差距在抽样误差内。':'按掼研模拟，'+E.name(lead.m)+' 比 AI 首选多 '+gap.toFixed(2)+' 级。';
 return `<div class="compareengines"><div class="between"><span>AI 首选　${a}</span>${btn('backAI','返回 AI','repeat','link small')}</div><p class="hint">${hint}</p></div>`;
}
function compareStart(){
 if(!comparison||result?.method!=='sim'||revealed)return;
 const ids=result.rows.map(x=>E.key(x.m));
 if(ids.includes(comparison.selected))active=comparison.selected;
 if(comparison.guide?.every(k=>ids.includes(k))){
  [active,baseline]=comparison.guide;return;
 }
 if(active!==comparison.first&&ids.includes(comparison.first))baseline=comparison.first;
 else if(comparison.selected!==comparison.first&&ids.includes(comparison.selected))baseline=comparison.selected;
}
function sampledHint(best,r){
 if(!result||result.method!=='ai'||pos.drill==null||pos.ply!=null)return '';
 const ctx=studyContext();if(!ctx)return '';
 const {rows,s}=ctx;
 const first=rows.find(x=>x.key===E.key(best.m));
 const chosen=rows.find(x=>x.key===E.key(r.m));
 if(!first||!chosen)return '';
 const ref=chosen===first?rows.slice().filter(x=>x!==first).sort((a,b)=>b.w-a.w)[0]:chosen;
 if(!ref)return '';
 const v=pairMetrics(s,first.i,ref.i,1),base=pairMetrics(s,first.i,ref.i,0);
 const comp=E.name(first.m)+' 和 '+E.name(ref.m);
 let title,body;
 if(v.up===0&&v.down===0&&base.up===0&&base.down===0){
  title='每种分牌下都同分';
  body=comp+' 的净升级在全部 '+s.totals[0].toLocaleString()+' 种分牌中相同。';
 }else if(Math.abs(v.diff)<=v.half){
  title='这两手差距很小';
  body=comp+' 的平均差为 '+Math.abs(v.diff).toFixed(3)+' 级，在当前抽样误差内。';
 }else{
  const a=v.diff>0?first:ref,b=v.diff>0?ref:first;
  title=base.diff*v.diff<0?'分牌假设会改变排序':v.diff<0?'分牌对照更看好另一手':'两手的收益差';
  const percent=pct(v.diff>0?v.up:v.down);
  body='按牌谱推测，'+E.name(a.m)+' 比 '+E.name(b.m)+' 平均多 '+Math.abs(v.diff).toFixed(2)+' 级，在 '+percent+' 的样本中更好。';
 }
 return `<div class="studyhint"><div class="between"><b>${title}</b>${btn('probePair:'+first.i+':'+ref.i,'查看对照','arrowup','link small')}</div>
 <p class="hint">${body}这里假设首步后全员明牌。</p></div>`;
}
function lineCue(r){
 if(!r?.trace)return '';
 const names=pos.n.slice(),initial=pos.out.length;
 let out=initial;
 for(const a of r.trace){
  if(!a.m.c.length)continue;
  names[a.p]-=a.m.c.length;
  if(!names[a.p]){
   const tag=['头游','二游','三游'][out++];
   if(!tag)break;
   return seat[a.p]+'以「'+E.name(a.m)+'」拿到'+tag;
  }
 }
 return '';
}
function exactHint(r){
 if(!revealed||result?.method!=='exact')return '';
 const ref=result.rows.find(x=>E.key(x.m)===E.key(revealed.reference));
 if(!ref||!r)return '';
 const src=revealed.source.method==='ai'?'AI':'模拟';
 const alt=r===ref?result.rows.find(x=>E.key(x.m)===grading&&r!==x):r;
 if(!alt)return '';
 const nextA=lineCue(ref),nextB=lineCue(alt);
 if(!nextA||!nextB||nextA===nextB)return '';
 return `<p class="hint actualcue">沿一条最优路线，采用 ${src} 首选「${E.name(ref.m)}」后，${nextA}。改成${E.name(alt.m)} 后，${nextB}。</p>`;
}
