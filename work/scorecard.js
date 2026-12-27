function tiedInAllDeals(a,b){
 if(pos.drill==null||pos.ply!=null||revealed||liveStudy)return false;
 const ctx=studyContext();
 if(!ctx||ctx.s.sampled)return false;
 const i=ctx.rows.findIndex(x=>x.key===E.key(a.m)),j=ctx.rows.findIndex(x=>x.key===E.key(b.m));
 return i>=0&&j>=0&&ctx.s.outcomes.every(r=>r[0]===0||r[i+2]===r[j+2]);
}
// Compare each recorded action only to candidates in its own public distribution.
function drillScore(id,record,k){
 const d=drills[id],s=studies[id];
 if(!d||!s||!record)return null;
 const top=d.top?unpack(d.top,d.L):null;
 const moves=d.options.map(x=>unpack(x,d.L,top));
 const pick=moves.findIndex(m=>E.key(m)===record.picked);
 if(pick===-1)return null;
 const means=s.hist[k].map(gradeEV),best=means.indexOf(Math.max(...means));
 const pair=pairMetrics(s,best,pick,k);
 return {id,d,m:moves[pick],diff:pair.diff,half:pair.half,informative:s.outcomes.some(z=>z[0]>0&&z.slice(3).some(y=>y!==z[2]))};
}
function showScorecard(k){
 const book=storedProgress(),ids=Object.keys(book).map(Number);
 const all=ids.map(i=>drillScore(i,book[i],k)).filter(Boolean);
 const sorted=all.filter(x=>x.informative).sort((a,b)=>b.diff-a.diff||a.id-b.id);
 const gaps=sorted.filter(x=>x.diff>x.half);
 const mean=xs=>xs.length?(xs.reduce((s,x)=>s+x.diff,0)/xs.length).toFixed(3):'—';
 const groups=filters.filter(x=>['lead','follow','partner','danger','team','bomb','wild'].includes(x[0]));
 const split=groups.map(([key,title,filter])=>{
  const xs=sorted.filter(x=>filter(x.d));
  if(!xs.length)return '';
  return `<div><span>${title}</span><span class="num">${xs.length}</span><span class="num">${mean(xs)}</span></div>`;
 }).join('');
 const rows=gaps.slice(0,8).map(x=>btn('scoreRedo:'+x.id,`<span class="small">第 ${dnum(x.id)} 题<small>${x.d.top?seat[x.d.owner]+'出牌':'我领出'}</small></span><span><b>${E.name(x.m)}</b><small>${x.m.c.map(E.str).join('')}</small></span><span class="num warn">${x.diff.toFixed(3)} 级${k?`<small>± ${x.half.toFixed(3)}</small>`:''}</span>`,'','attempt scoreitem',`title="重练第 ${dnum(x.id)} 题"`)).join('');
 const header=`<div class="study-tabs">${[1,0].map(t=>btn('scorecard:'+t,t?'按牌谱推测':'均匀分牌','',k===t?'on':'')).join('')}</div>
 <div class="practice-head"><div class="between"><b>已练 ${ids.length} / 200</b><span>计入比较 ${sorted.length} 题</span></div>
 <div class="practice-meter"><i style="width:${ids.length/2}%"></i></div>
 <div class="scorepair"><div>平均少拿的级数<strong>${mean(sorted)}</strong></div><div>${k?'差距超过抽样误差':'低于最高均值'}<strong>${gaps.length} 题</strong></div></div></div>`;
 const intro=`<p class="hint">用每道指定残局最近一次作答，和当前分牌假设下平均净升级最高的候选相比。${k?'每题按模型推测抽样 8,192 次。':'每题遍历所有分牌。'}假设打出第一手后四家明牌最优应对，差值仅用于复盘。${all.length>sorted.length?'已排除 '+(all.length-sorted.length)+' 道所有出法始终同分的题。':''}${ids.length>all.length?'另有 '+(ids.length-all.length)+' 道自选组合未列入对照。':''}</p>`;
 const detail=sorted.length?`<h3>按场景看</h3><div class="scoregrid"><div><b>场景</b><b>题数</b><b>平均少拿 / 级</b></div>${split}</div>
 <p class="hint">同一题可以属于多个场景。题数少时，平均值容易随一两手牌变化。</p>
 <h3>${gaps.length?'优先重练':'本组暂未发现明显差距'}</h3>
 ${gaps.length?`<p class="hint">按差值从大到小，显示最多 8 题。点击一行重练。${k?'± 约为配对差值的 1.96 倍标准误，仅反映抽样波动，不包含模型误差和选择偏差。':''}</p><div class="attempts">${rows}</div>`:''}`:
 `<p class="hint">从「同牌训练」选一题开始。十题小练中只有到达指定残局的题目才会计入报告。</p>`;
 modal('同牌训练 · 练习报告',header+intro+detail,
 btn('drills','返回题库','book','link')+(gaps.length?btn('scoreRedo:'+gaps[0].id,'重练第 '+dnum(gaps[0].id)+' 题','repeat','primary'):btn('filterDrills:todo','选未练题','target','primary')),'bigger practice scorecard');
 document.querySelector('#dialog .content').scrollTop=0;
}
