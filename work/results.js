function ranking(){
 if(result.method==='ai')return result.rows;
 return result.rows.slice().sort((a,b)=>b[sort]-a[sort]||b.ev-a.ev||b.win-a.win);
}
function choice(){const rows=ranking();return rows.find(r=>E.key(r.m)===active)||rows[0]}
const wave=`<svg viewBox="0 0 480 104" class="wave" preserveAspectRatio="none" fill="none" stroke="#52bb91" stroke-width=".75">${Array.from({length:18},(_,i)=>`<path d="M75 ${114+i*5} Q 170 ${24+i*6} 242 ${64+i*3} T 398 ${42+i*6} T 520 ${12+i*4}"/>`).join('')}</svg>`;
const output=(r)=>sort==='ev'?signed(r.ev,result.method==='exact'?0:2):pct(r[sort]);
function remainder(){
 if(!result||mode==='arrange')return '';
 const r=choice(),cards=E.minus(pos.h[0],r.m.c);
 if(!cards.length)return '<div class="rest"><b>打完这手后，你已出完全部手牌</b></div>';
 if(cards.length>15)return '';
 if(!r.layout)r.layout=E.arrange(cards,pos.L,'short',8000);
 const parts=r.layout.moves;
 return '<div class="rest"><span>'+E.name(r.m)+' 后 · '+(r.layout.limited?'约 ':'')+parts.length+' 手</span>'+
 parts.map(m=>'<b title="'+m.c.map(E.str).join(' ')+'">'+E.name(m)+'</b>').join('')+'</div>';
}
function uncertainty(a,b){
 const n=a.ys.length;
 if(n<2)return '';
 let sq=0,d=a.ev-b.ev;
 for(let i=0;i<n;i++)sq+=(a.ys[i]-b.ys[i]-d)**2;
 return 1.96*Math.sqrt(sq/n/(n-1));
}
function breakdown(r,rows){
 const exact=result.method==='exact',best=rows[0],ref=rows.find(x=>x!==r&&E.key(x.m)===baseline)||(best===r?rows[1]:best);
 const colors=['#57e4b7','#2caf91','#28746f','#a45554','#da7868','#ffac8c'],vals=[3,2,1,-1,-2,-3];
 const delta=ref?r.ev-ref.ev:0,band=ref?uncertainty(r,ref):0;
 let message=ref?`相比<b>${E.name(ref.m)}</b>，${E.name(r.m)}${delta===0?'的净收益相同':'的净收益'+(delta>0?'高':'低')+' <b>'+Math.abs(delta).toFixed(2)+' 级</b>'}。`:'当前仅有这一种合法选择。';
 if(ref&&!exact&&band>=Math.abs(delta)&&band>0)message+='两种出法差距在抽样误差内。';
 else if(ref&&!exact&&band)message+=`收益差的抽样误差约为 ±${band.toFixed(2)} 级。`;
 const a=E.minus(pos.h[0],r.m.c),left=a.length;
 let extra=r.m.k==='pass'?(pos.owner===2?'这次不压对家。':'本次让过，仍需等其他玩家行动。'):left?'出完余 '+left+' 张。':'这手可以直接出完。';
 if(r.m.k==='pass'&&pos.owner===1)extra='过牌后本圈结束。';
 return `<div class="detail">
 <div class="between"><h3>${E.name(r.m)} · ${exact?'最优应对结果':'收益分布'}</h3>${btn('trace',(exact?'查看推演':'样本复盘')+' '+ic('arrowup'),'','link small')}</div>
 ${exact?`<div class="exactout">${r.out.map((x,i)=>['头游','二游','三游'][i]+' · '+seat[x]).join('　→　')}　<b class="${r.ev>0?'good':'bad'}">${r.ev>0?'我':'对'}方升 ${Math.abs(r.ev)} 级</b></div>`:`<div class="hist">${vals.map((x,i)=>r.count[x]?`<span style="flex:${r.count[x]};background:${colors[i]}" title="${signed(x,0)} 级 · ${r.count[x]} 次"></span>`:'').join('')}</div>
 <div class="legend">${vals.map((x,i)=>`<span><i style="background:${colors[i]}"></i>${signed(x,0)} 级<b>${pct(r.count[x]/r.ys.length)}</b></span>`).join('')}</div>`}
 <div class="vstext"><p class="hint">${message}${extra}</p>${rows.length>2?select('baseline',[['','换对照'],...rows.filter(x=>x!==r).map(x=>[E.key(x.m),E.name(x.m)+' '+x.m.c.map(E.str).join('')])],baseline,'选择对照方案'):''}</div></div>`;
}
function results(){
 if(result.method==='ai')return aiResults();
 const rows=ranking(),best=rows[0],r=choice(),exact=result.method==='exact',train=mode==='train',m=best.m;
 const picked=rows.find(x=>E.key(x.m)===grading);
 const metric={ev:exact?'净升级':'预期净收益',win:'我方头游率',both:'我方双上率'};
 const duplicates=ms=>rows.some(x=>x.m!==ms&&E.name(x.m)===E.name(ms));
 const title=train?'决策复盘':'策略对比';
 const tie=rows.filter(x=>x[sort]===best[sort]).length;
 const band=rows.length>1&&uncertainty(best,rows[1]);
 const rankTitle=(exact?'最优出法':sort==='ev'&&tie===1&&band&&best.ev-rows[1].ev<=band?'模拟前两名接近':'模拟首选')+(tie>1?' · 并列 '+tie+' 种':'');
 const meta=exact?`穷举 ${result.nodes.toLocaleString()} 个节点 · ${rows.length} 种出法`:`每种 ${result.amount.toLocaleString()} 次 · ${rows.length} 种出法${result.truncated?'（已筛选）':''}${result.fallback?' · 搜索超限转模拟':''}`;
 return `<div class="resulthead"><div class="inline">${ic('chart')}<h2>${title}</h2></div>
 ${exact||train?'':select('sort',[['ev','按净收益'],['win','按头游率'],['both','按双上率']],sort,'排序指标')}</div>
 ${picked?`<div class="grade hint">你的选择 <b>${E.name(picked.m)}</b>　${picked.ev===best.ev?'与首选收益相同':`比首选少 <b>${(best.ev-picked.ev).toFixed(2)}</b> 级${!exact&&uncertainty(best,picked)>=best.ev-picked.ev?'，差异不明确':''}`}</div>`:''}
 <div class="banner">${wave}
 <div class="inline">${m.c.length?`<div class="stack ${m.c.length>2?'multiple':''}">${cards(m.c.slice(0,5),'')}</div>`:''}<div><div class="head">${ic('crown')}${rankTitle}</div><div class="choice">${E.name(m)}</div></div></div>
 <div class="rightalign"><div class="head">${metric[sort]}</div><div class="num value ${best[sort]<0?'bad':''}">${output(best)}${sort==='ev'?'<small>级</small>':''}</div></div></div>
 <div class="compare">
 <div class="gridrow label"><span>出牌方案</span><span>${exact?'头游归属':'我方头游率'}</span><span>${exact?'双上':'双上率'}</span><span>净收益</span></div>
 <div class="tbody">${rows.map((x,i)=>btn('row:'+i,`<span class="move">${E.name(x.m)}${x===best?ic('crown'):''}${duplicates(x.m)||x.m.c.includes(pos.L*4+1)?`<small>${faces(x.m.c)}</small>`:''}</span>
 <span class="rate">${exact?seat[x.out[0]]:`<span class="track"><i style="width:${100*x.win}%"></i></span><span class="num">${pct(x.win)}</span>`}</span>
 <span class="num">${exact?Math.abs(x.ev)===3?x.ev>0?'我方':'对方':'—':pct(x.both)}</span>
 <span class="ev num ${x.ev<0?'bad':x.ev>0?'good':''}">${signed(x.ev,exact?0:2)}</span>`,'','gridrow'+(x===r?' sel':''),`title="${x.m.c.map(E.str).join(' ')} · 点击查看分布"`)).join('')}</div></div>
 <div class="meta"><span>${meta}</span>${btn('details','计算详情 '+ic('info'),'','link small')}</div>
 ${breakdown(r,rows)}${exactHint(r)}`;
}
function handGroups(){
 return `<div class="resulthead"><div class="inline">${ic('layers')}<h2>理牌方案</h2></div><b class="good">${arr.moves.length} 手 · ${arr.moves.filter(m=>m.b).length} 炸</b></div>
 <div class="groups">${arr.moves.map((m,i)=>btn('group:'+i,`<span class="label">${E.name(m)}</span><span class="cardline">${cards(m.c)}</span>${ic('arrowup')}`,'','group','title="指定这手为首出并比较"')).join('')}</div>
 <div class="detail"><p class="hint">${arr.limited?'搜索达到预算，展示当前找到的方案。':style==='power'?'保炸模式会给每组炸弹额外权重，允许增加手数。':'优先减少手数，同等手数优先保留炸弹。'} 点击任意一组，比较以这组牌首出的收益。</p>${btn('use','比较首出','solve','primary wide')}${E.normalize(pos).total===108&&!E.normalize(pos).known?btn('arrangeDepth','起手深度分析','layers','btn wide'):''}</div>`;
}
function record(best,picked){
 const list=load('mistakes',[]),i=list.findIndex(x=>JSON.stringify(x)===JSON.stringify(pos));
 if(i>=0)list.splice(i,1);
 const miss=best.ev-picked.ev>(uncertainty(best,picked)||0)+.0001;
 if(miss)list.unshift(pos);
 markDrill(best,picked,result.method,miss);
 if(!fieldRetry)keep('mistakes',list.slice(0,100));
}
function questions(){
 return `<div class="resulthead"><div class="inline">${ic('target')}<h2>这手你会怎么出？</h2></div>${inRound?'':btn('roundMenu','十题小练','target','btn mini')}</div>
 <div class="detail"><p class="hint">${pos.drill!=null&&pos.ply==null?'同牌训练 '+dnum(pos.drill)+' / 200。可在牌桌上查看公开牌谱。':''}选择一种打法，或点选手牌自由作答。提交后查看${usingAI()?modelType()==='network'?' guandan-rl 网络估值':' guandan-rl 首选和估值':'收益与推演'}。</p></div>
 <div class="groups">${trial.slice(0,allOptions?trial.length:12).map((m,i)=>btn('answer:'+i,`<span class="label">${E.name(m)}</span><span class="cardline">${cards(m.c)}</span>${ic('arrow')}`,'','group')).join('')}${trial.length>12?btn('allOptions',allOptions?'收起候选':'展开全部 '+trial.length+' 种出法','layers','btn mini wide'):''}</div>
 <div class="detail"><p class="hint">${fieldRetry?'按原复盘建议记录改正进度，其他选择可保留再练。':usingAI()?'与 AI 首选不同的出法会收入错题本，供复盘。已验证所有分牌下都同分的出法除外。':'精算时按净升级判分。模拟时，收益差超过抽样误差才加入错题本。'}</p></div>`;
}
function drawRight(){
 if($('remain'))$('remain').innerHTML=remainder();
 $('right').innerHTML=pending?`<div class="empty">${ic('chart')}<h3>${pending==='options'?'正在整理候选出法':pending==='ai'?'guandan-rl 正在评估':pending==='arrange'?'正在搜索理牌组合':'正在计算各打法收益'}</h3><div class="progress"><i id="progress"></i></div><p id="progressText">在本机计算中…</p>${btn('cancel','停止计算','stop','btn mini')}</div>`:failed?`<div class="empty">${ic('info')}<h3>${esc(failed)}</h3>${btn('analyze','重新计算','repeat')}</div>`:mode==='arrange'&&arr?handGroups():result?results():mode==='train'&&trial?questions():`<div class="empty">${ic('chart')}<h3>牌局已就绪</h3><p class="hint">设置完成后，开始比较出牌收益。</p>${btn('analyze','开始计算','play','primary')}</div>`;
 if(aiNote)$('right').insertAdjacentHTML('afterbegin',`<div class="fallback">${esc(aiNote)}</div>`);
 const comparisonText=compareEngines();if(comparisonText)$('right').insertAdjacentHTML('afterbegin',comparisonText);
 const engineHint=simAdvice();if(engineHint)$('right').insertAdjacentHTML('afterbegin',engineHint);
 const bar=roundBar()+reviewBar()+fieldFeedback();if(bar)$('right').insertAdjacentHTML('afterbegin',bar);
 if(result?.rows?.length>1&&!pending){
  const spot=$('right').querySelector('.meta');
  if(spot)spot.insertAdjacentHTML('afterend',`<div class="reason-link"><span>${choice().m.c.length?'比较拆牌代价和下一轮领出':'让过后谁能拿到牌权？'}</span>${btn('guide','拆牌与牌权','arrowup','link small')}</div>`);
 }
 if(result?.expanded)$('right').querySelector('.banner')?.insertAdjacentHTML('afterend',depthResult());
 if(deepMode&&pending==='solve'){
  const count=E.shortlist(E.normalize(pos),[],Infinity).groups;
  $('right').querySelector('h3').textContent='起手深度分析 · '+count+' 组';
 }
}
function render(){nav();buildLeft();drawRight()}
