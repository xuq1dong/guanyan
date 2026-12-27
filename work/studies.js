const studies=/*DISTRIBUTION*/;
let liveStudy=null;
function eligibleStudy(){
 return result&&(!!pos.publicLog||pos.ply!=null)&&pos.n.reduce((a,b)=>a+b,0)<=14&&result.rows.length>1;
}
async function loadStudy(){
 if(!eligibleStudy())return;
 if(liveStudy){studyDialog();return}
 const here=pos,source=result;
 modal('分牌对照',`<p class="hint" id="studying">在本机补齐其他三家的牌，比较各打法。通常需要几秒钟。</p>`,btn('close','返回牌桌','','btn'));
 const marker=$('studying');
 try{
  const res=await fetch('/api/study',{method:'POST',headers:{'Content-Type':'application/json','X-Guanyan':'1'},body:JSON.stringify(aiPayload(here)),signal:AbortSignal.timeout(24000)});
  const data=await res.json();
  if(pos!==here||result!==source)return;
  if(!res.ok)throw Error(data.error||'本机没有返回完整结果');
  if(data.options.some(x=>!unpack(x,pos.L,E.normalize(pos).top)))throw Error('部分出法无法映射，已停止对照');
  liveStudy=data;
  if($('dialog').open&&marker===$('studying'))studyDialog();
 }catch(e){if(marker===$('studying'))marker.textContent=e.name==='TimeoutError'?'计算超时，请稍后重试':e instanceof TypeError?'暂时无法连接本机服务':e.message}
}
const scorebins=[-3,-2,-1,1,2,3];
const gradeEV=h=>h.reduce((s,n,i)=>s+n*scorebins[i],0)/h.reduce((a,b)=>a+b,0);
function studyContext(){
 const id=liveStudy?null:drillIndex(),s=liveStudy||studies[id],d=liveStudy?{L:pos.L,options:liveStudy.options}:drills[id];
 if(!s||!d)return null;
 const v=E.normalize(revealed?.original||pos);
 const rows=d.options.map((x,i)=>{
  const m=unpack(x,d.L,v.top);
  return {m,i,key:E.key(m),u:gradeEV(s.hist[0][i]),w:gradeEV(s.hist[1][i])};
 });
 return {id,s,d,rows};
}
function pairMetrics(s,a,b,k){
 let n=s.totals[k],up=0,down=0,sum=0,squares=0;
 for(const z of s.outcomes){
  const count=z[k],delta=z[a+2]-z[b+2];
  if(delta>0)up+=count;
  if(delta<0)down+=count;
  sum+=count*delta;squares+=count*delta*delta;
 }
 const diff=sum/n;
 const half=k||s.sampled?1.96*Math.sqrt(Math.max(0,squares-n*diff*diff)/n/(n-1)):0;
 return {up:up/n,down:down/n,same:(n-up-down)/n,diff,half};
}
function studyPair(s,a,b){
 const label=x=>E.name(x.m)+' '+faces(x.m.c);
 return `<div class="duel-summary"><div class="pairnames"><strong>${label(a)}</strong><span>对比</span><strong>${label(b)}</strong></div>
 ${[0,1].map(k=>{
  const w=pairMetrics(s,a.i,b.i,k);
  return `<div class="study-subhead"><b>${k?'按牌谱推测':'均匀分牌'}</b><span>前者平均差 <strong class="${w.diff>0?'good':w.diff<0?'bad':''} num">${signed(w.diff,3)}</strong> 级${k||s.sampled?'　± '+w.half.toFixed(3):''}</span></div>
  <div class="comparestrip"><i style="flex:${w.up}"></i><i style="flex:${w.same}"></i><i style="flex:${w.down}"></i></div>
  <div class="tri"><span>前者好 ${pct(w.up)}</span><span>同分 ${pct(w.same)}</span><span>后者好 ${pct(w.down)}</span></div>`
 }).join('')}</div>`;
}
function studyCards(s){
 const change=(j,r)=>s.presence[1][r][j]/s.totals[1]-s.presence[0][r][j]/s.totals[0];
 const list=s.cards.map((c,j)=>({c,j,delta:Math.max(...[0,1,2].map(r=>Math.abs(change(j,r))))})).sort((a,b)=>b.delta-a.delta);
 return `<p class="hint">每个格子显示这家至少持有一张该牌的概率。左侧按余牌张数均匀分，右侧按牌谱推测。按变化幅度从大到小排。</p>
 <div class="belief-table"><div><b>未知牌</b>${seat.slice(1).map(x=>`<b>${x}</b>`).join('')}</div>
 ${list.map(({c,j})=>`<div><b>${faces([c])}</b>${[0,1,2].map(r=>`<span class="num">${Math.round(100*s.presence[0][r][j]/s.totals[0])}% <em>→</em> <b class="${change(j,r)>.01?'good':change(j,r)<-.01?'bad':''}">${Math.round(100*s.presence[1][r][j]/s.totals[1])}%</b></span>`).join('')}</div>`).join('')}</div>
 <p class="hint">两副牌里可能有两张相同的牌，多个座位可能同时持有，所以一行的概率之和可能大于 100%。这里没有显示真实底牌。</p>`;
}
function studyDialog(tab='move',a=null,b=null){
 const ctx=studyContext();if(!ctx||!result)return;
 const {s,d,rows,id}=ctx;
 const bestOf=k=>rows.reduce((l,r)=>r[k]>l[k]?r:l);
 const weighted=bestOf('w'),unif=bestOf('u');
 const source=revealed?revealed.source:result;
 const preferred=source.method==='ai'?E.key(source.rows[0].m):'';
 const byKey=k=>rows.find(x=>x.key===k);
 const current=byKey(E.key(choice().m));
 const first=rows[a]||byKey(grading)||current||weighted;
 const second=[rows[b],byKey(preferred),weighted,unif,...rows].find(x=>x&&x!==first);
 const color=x=>x>0?'good':x<0?'bad':'';
 const opts=rows.map(x=>[x.i,E.name(x.m)+' '+x.m.c.map(E.str).join('')]);
 const methods=`<article>
 <h3>如何补齐其他三家的牌</h3>
 <p><b>均匀分牌</b>　扣掉你的手牌和所有公开牌，按各家余牌张数${s.sampled?'从 '+s.expected.toLocaleString()+' 种分法中均匀随机抽取 '+s.totals[0].toLocaleString()+' 次。':'遍历 '+s.totals[0].toLocaleString()+' 种分法。相同牌的两张实体牌分别计数，合并后只求解 '+s.unique.toLocaleString()+' 组不同手牌。'}</p>
 <p><b>按牌谱推测</b>　用 guandan-rl 对当前手牌和公开历史的估计，按三家余牌张数抽 ${s.totals[1].toLocaleString()} 次。逐手比较时共用这批分牌。这里用模型的手牌分布抽样，没有复刻最终选牌用的二次筛选和估值混合，结果可能和 AI 首选不同。</p>
 <h3>衡量的是哪一步</h3>
 <p>仅比较当前第一步。每种分牌下，假设此后四家都看得到手牌并以团队净升级为目标，逐手搜索到结束。只在模型实际列出的候选之间比较。计算未读取本副真实暗牌。</p>
 <p>误差幅度为配对差值约 1.96 倍均值标准误，描述分牌抽样的波动。它不包括模型误差、同时挑选多个候选的偏差或现实中看不见暗牌的影响。${s.sampled?'':'均匀分牌已全部遍历，没有抽样波动。'}</p>
 </article>`;
 const main=()=>`<p class="hint">表中是各打法的平均净升级。每种分牌下，出完第一手后按四家明牌最优应对计算。亮色标出每列最高值。</p>
 <div class="study-grid"><div><b>出法</b><b>均匀分牌</b><b>按牌谱推测</b></div>
 ${rows.slice().sort((x,y)=>y.w-x.w).map(x=>btn('studyPick:'+x.i,`<span>${E.name(x.m)} ${x.key===preferred?ic('crown'):''} ${x.key===grading?'<em>你选</em>':''}<small>${faces(x.m.c)}</small></span><span class="num ${x.u===unif.u?'good':''}">${signed(x.u,3)}</span><span class="num ${x.w===weighted.w?'good':''}">${signed(x.w,3)}</span>`,'',x===first?'isfirst':'')).join('')}</div>
 <div class="duel-pick">${select('studyA',opts,first.i,'第一种打法')}<span>对比</span>${select('studyB',opts.filter(([i])=>i!==first.i),second.i,'第二种打法')}</div>
 ${studyPair(s,first,second)}
 <p class="hint">均匀分牌${s.sampled?'抽样':'共'} ${s.totals[0].toLocaleString()} ${s.sampled?'次':'种'}，牌谱推测抽样 ${s.totals[1].toLocaleString()} 次。± 只反映抽样波动。${preferred?'皇冠标出 AI 首选，可能与这里的均值排序不同。':''}</p>`;
 const nav=`<div class="study-tabs">${[['move','出法收益'],['cards','谁可能有牌'],['info','计算方法']].map(([k,t])=>btn('study:'+k,t,'',tab===k?'on':'')).join('')}</div>`;
 const old=$('dialog').open&&document.querySelector('.study-content')?.dataset.tab===tab?document.querySelector('#dialog .content')?.scrollTop||0:0;
 modal(id==null?'分牌对照 · 当前牌谱':'分牌对照 · 第 '+dnum(id)+' 题',nav+`<div class="study-content" data-tab="${tab}">${tab==='move'?main():tab==='cards'?studyCards(s):methods}</div>`,btn('close','返回牌桌','','btn'),'bigger study');
 document.querySelector('#dialog .content').scrollTop=old;
}
