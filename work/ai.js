const drills=/*DRILLS*/;
const kinds=['pass','s','p','t','house','run','tube','plate','boom','flush','royal'];
function rankKey(m,L){
 const k=kinds.indexOf(m.k);
 const r=k===5||k===9?m.r-3:k===6?m.r-1:k===7?m.r:k===0||k===10?0:E.power(m.r,L);
 return [k,r,E.sorted(m.c)];
}
function unpack(a,L,top=null){
 if(!a[0])return top?E.pass:null;
 return E.identify(a[2],L,top).find(m=>{const [k,r]=rankKey(m,L);return k===a[0]&&r===a[1]});
}
const dnum=i=>String(i+1).padStart(3,'0');
function drillPos(i){
 const d=drills[i],m=d.top?unpack(d.top,d.L):null;
 if(d.top&&!m)throw Error('无法还原题目');
 return {title:'同牌训练 · '+dnum(i),h:clone(d.h),n:d.n.slice(),dead:d.dead.slice(),out:[],owner:d.owner,bank:d.bank,L:d.L,table:m?m.c.slice():[],decl:m?E.key(m):'',drill:i};
}
function verifiedDrill(p){
 if(!Number.isInteger(p.drill)||!drills[p.drill])return null;
 let x;
 try{x=p.ply==null?drillPos(p.drill):replayState(p.drill,p.ply)}catch{return null}
 return ['h','n','dead','table','out','owner','L','bank','decl'].every(k=>JSON.stringify(p[k])===JSON.stringify(x[k]))?p.drill:null;
}
function startDrill(i){
 if(!Number.isInteger(i)||i<0||i>=drills.length)return;
 closeModal();setPos(drillPos(i),'train');keep('lastDrill',i);
}
let engineMode='auto',aiNote='',requestCtl=null,marked=false,revealed=null;
let allOptions=false;
function shuffleOptions(){
 for(let i=trial.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[trial[i],trial[j]]=[trial[j],trial[i]]}
}
async function loadOptions(v){
 const ctl=requestCtl=new AbortController();
 pending='options';
 const timeout=setTimeout(()=>ctl.abort(),3500);
 try{
  const res=await fetch('/api/options',{method:'POST',headers:{'Content-Type':'application/json','X-Guanyan':'1'},body:JSON.stringify(aiPayload(pos)),signal:ctl.signal});
  const data=await res.json();
  if(ctl!==requestCtl||!res.ok)return;
  const allowed=data.options.map(x=>unpack(x,pos.L,v.top)).filter(Boolean);
  if(allowed.length){
   trial=allowed;shuffleOptions();
   if(trial.length>12){
    // Use rule-based representatives only. No ranking or recommendation is requested.
    const all=trial,preferred=E.shortlist(v).moves,chosen=[];
    for(const move of preferred){
     const x=all.find(m=>E.key(m)===E.key(move))||all.find(m=>E.group(m)===E.group(move));
     if(x&&!chosen.includes(x))chosen.push(x);
    }
    const others=all.filter(x=>!chosen.includes(x));
    trial=chosen.concat(others.splice(0,12-chosen.length));
    shuffleOptions();trial.push(...others);
   }
  }
 }catch(e){/* Retain the local list. The grading step will retry the model. */}
 finally{clearTimeout(timeout);if(ctl===requestCtl){pending='';requestCtl=null;fieldOptions();render()}}
}
function drillIndex(){return revealed?.original.drill??pos.drill}
async function openReview(b){
 if(pos.drill==null||pos.ply!=null||revealed||!grading||!result||mode!=='train')return;
 const original=pos,source=result;
 b.disabled=true;
 try{
  const res=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json','X-Guanyan':'1'},body:JSON.stringify({i:pos.drill}),signal:AbortSignal.timeout(6000)});
  if(!res.ok)throw Error();
  const data=await res.json();
  if(pos!==original||result!==source||mode!=='train')return;
  const revealedPos=clean({...original,h:data.h,drill:null,title:'揭牌复盘 · '+dnum(original.drill)});
  const v=E.normalize(revealedPos);
  if(!v.known||v.total>18||JSON.stringify(v.n)!==JSON.stringify(original.n)||JSON.stringify(original.h[0])!==JSON.stringify(data.h[0]))throw Error();
  revealed={original,source,active,aiNote,sort,baseline,reference:ranking()[0].m};
  pos=revealedPos;selected=[];sort='ev';marked=true;solve();
 }catch(e){if(pos===original)toast('暂时无法读取本题底牌，请检查本机服务')}
 finally{b.disabled=false}
}
function closeReview(){
 if(!revealed)return;
 stop();
 pos=revealed.original;result=revealed.source;active=revealed.active;aiNote=revealed.aiNote;
 sort=revealed.sort;baseline=revealed.baseline;revealed=null;failed='';selected=[];render();
}
function reviewBar(){
 if(eligibleStudy())return (mode==='train'&&pos.ply!=null?progressInHand():'')+`<div class="reviewbar"><span>按公开牌谱推测暗牌</span>${btn('liveStudy','分牌对照','chart','btn mini')}</div>`;
 if(mode==='train'&&pos.ply!=null)return progressInHand();
 if(drillIndex()==null||pos.ply!=null)return '';
 if(mode==='solver'&&result)return `<div class="reviewbar"><span>第 ${dnum(pos.drill)} 题 · 其他分法会怎样？</span>${btn('study:move','分牌对照','chart','btn mini')}</div>`;
 if(mode!=='train'||!grading)return '';
 if(!revealed)return result?`<div class="reviewbar">${btn('study:move','分牌对照','chart','btn mini')}${btn('reveal','揭牌精算','layers','btn mini')}</div>`:'';
 const row=result?.rows.find(x=>E.key(x.m)===E.key(revealed.reference));
 const label=revealed.source.method==='ai'?'AI':'模拟';
 return `<div class="reviewbar">${result?btn('study:move','分牌对照','chart','btn mini'):'<span>明牌复盘</span>'}${btn('hideReview','返回暗牌','','btn mini')}</div>
 <p class="reviewtext hint">第 ${dnum(drillIndex())} 题 · ${row&&result.method==='exact'?`${label} 首选<b>${E.name(row.m)}</b>，这副牌的净收益为 <b>${signed(row.ev,0)} 级</b>。`:''}明牌结果只反映这一次分牌，不改变暗牌答题记录。</p>`;
}
function defaultEngine(p){
 if(p.publicLog?.length||p.drill!=null||p.n.reduce((x,y)=>x+y,0)===108)return 'rl';
 return 'sim';
}
function effectiveEngine(){
 return engineMode==='auto'?defaultEngine(pos):engineMode;
}
function usingAI(v=E.normalize(pos)){return effectiveEngine()==='rl'&&!v.known&&mode!=='arrange'}
function modelType(v=E.normalize(pos)){
 if(v.known)return 'open';
 if(defaultEngine(pos)==='rl')return 'search';
 if(pos.out.length)return 'unavailable';
 if(pos.dead.length||pos.h.slice(1).some(h=>h.length))return v.total<=18?'limited':'unavailable';
 return 'network';
}
function simAdvice(){
 if(!result||result.method!=='sim'||aiNote||comparison||mode==='arrange')return '';
 const type=modelType();
 if(type==='open')return '';
 const explanation=type==='network'?'未录入完整牌谱，默认使用掼研模拟':type==='limited'?'已保留指定手牌和已出牌':type==='search'?'当前用掼研模拟对照':'按已知牌和出完顺序模拟';
 const link=type==='network'?'查看 guandan-rl 估值':type==='limited'?'用模型筛选并补牌':type==='search'?'查看 guandan-rl 首选':'录入完整牌谱';
 return `<div class="sim-advice"><span>${explanation}</span>${btn(type==='unavailable'?'recordWindow':'tryModel',link+' '+ic('arrowup'),'','link small')}</div>`;
}
function engineControl(v){
 if(v.known)return btn('help',v.total<=18?'明牌精算':'明牌模拟','info','mode');
 if(modelType(v)==='unavailable')return btn('help','掼研模拟','info','mode');
 return select('engine',[['rl','guandan-rl'],['sim','掼研模拟']],effectiveEngine(),'暗牌求解引擎');
}
function engineChange(which,compare=false){
 if(which===effectiveEngine())return;
 if(compare&&result?.method==='ai'){
  const add=[result.rows[0],choice()].map(r=>r.m).filter(m=>m.c.length);
  const all=[...new Map([...pins,...add].map(x=>[E.key(x),x])).values()];
  if(all.length>6)return toast('请先清除部分指定牌，再对照模拟');
  comparison={first:E.key(result.rows[0].m),selected:E.key(choice().m)};
  pins=all;
 }else comparison=null;
 deepMode=false;engineMode=which;aiNote='';sort='ev';baseline='';
 if(mode==='train'&&!grading){stop();question();render();return}
 solve();
}
function aiPayload(p){
 const top=E.normalize(p).top;
 return {L:p.L,h:p.h,n:p.n,dead:p.dead,owner:p.owner,out:p.out,bank:p.bank||0,seed,top:top?rankKey(top,p.L):null,replay:prefix(p)};
}
function adapt(z,p,chosen){
 const v=E.normalize(p),rows=[],seen=new Set(),top=unpack(z.top,p.L,v.top);
 if(!top)throw Error('模型首选无法对应当前规则');
 const key=E.key(top);
 for(const x of z.rows){
  const m=unpack(x.m,p.L,v.top);
  if(!m||seen.has(E.key(m)))continue;
  E.minus(p.h[0],m.c);
  if(!Number.isFinite(x.value)||!Number.isFinite(x.q))throw Error('模型未返回有效估值');
  seen.add(E.key(m));rows.push({m,q:x.q,value:x.value});
 }
 if(!seen.has(key))throw Error('模型未返回对应首选');
 if(chosen.some(m=>!seen.has(E.key(m))))throw Error('模型未单独评估指定的用牌组合');
 const best=rows.splice(rows.findIndex(x=>E.key(x.m)===key),1)[0];
 rows.unshift(best);
 const display=rows.filter((x,i)=>i<12||x.m.k==='pass'||chosen.some(m=>E.key(m)===E.key(x.m)));
 return {...z,method:'ai',rows:display};
}
async function runAI(){
 const ctl=requestCtl=new AbortController();
 pending='ai';render();
 const timeout=setTimeout(()=>ctl.abort(),16000);
 try{
  const res=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json','X-Guanyan':'1'},body:JSON.stringify(aiPayload(pos)),signal:ctl.signal});
  const data=await res.json();
  if(ctl!==requestCtl)return;
  if(!res.ok)throw Error(data.error||'本机模型不可用');
  result=adapt(data,pos,pins);
  pending='';
  if(mode==='train'&&grading){
   const best=result.rows[0],picked=result.rows.find(x=>E.key(x.m)===grading);
   active=grading;
   if(picked&&!marked){
    const list=load('mistakes',[]).filter(x=>JSON.stringify(x)!==JSON.stringify(pos));
    const review=picked!==best&&!tiedInAllDeals(best,picked);
    if(review)list.unshift(pos);
    markDrill(best,picked,'ai',review);
    if(!fieldRetry)keep('mistakes',list.slice(0,100));marked=true;
   }
  }
  render();
  const body=document.querySelector('.tbody'),row=body?.querySelector('.sel');
  if(row&&row.offsetTop+row.clientHeight>body.clientHeight)body.scrollTop=row.offsetTop+row.clientHeight-body.clientHeight;
 }catch(e){
  if(ctl!==requestCtl)return;
  aiNote=(ctl.signal.aborted?'模型响应超时':e instanceof TypeError||e instanceof SyntaxError?'暂时无法连接本机模型':e.message)+'。已切换为掼研模拟。';
  solve(true);
 }finally{
  clearTimeout(timeout);if(ctl===requestCtl)requestCtl=null;
 }
}
const aiLabels={history:'公开牌谱',snapshot:'仅网络估值',opening:'起手局面',known:'已知牌约束'};
function aiResults(){
 const rows=result.rows,best=rows[0],r=choice(),m=best.m,modeId=result.mode,sampled=modeId==='known',train=mode==='train';
 const picked=rows.find(x=>E.key(x.m)===grading);
 const metric=sampled?'样本净升级':'网络估值';
 const label=sampled?'抽样首选':modeId==='snapshot'?'网络首选':'AI 首选';
 let explain=sampled?'按已知牌补齐 48 副暗牌，对每个候选逐副搜索到终局。':rows.some(x=>x.q>best.q+.00001)?'模型搜索后调整了首选。表中是搜索前的网络估值，首选排在第一行。':'网络估值按净升级表示。点「对照模拟」可查看掼研模拟的头游率、双上率和收益分布。';
 if(modeId==='snapshot')explain='未录入完整牌谱，当前只看网络估值，未运行暗牌搜索。点击「对照模拟」比较头游率、双上率和收益分布。';
 const id=pos.drill!=null&&pos.ply==null?'第 '+dnum(pos.drill)+' 题 · ':'';
 return `<div class="resulthead"><div class="inline">${ic('chart')}<h2>${train?'决策复盘':'策略对比'}</h2></div><span class="enginebadge"><i></i>guandan-rl</span></div>
 ${picked?`<div class="grade hint">${id}你选了 <b>${E.name(picked.m)}</b>　${picked===best?'与首选一致':tiedInAllDeals(best,picked)?'首步后按明牌推演，所有分牌都与首选同分':'与首选不同，可对照模拟复盘'}</div>`:''}
 <div class="banner">${wave}<div class="inline">${m.c.length?`<div class="stack ${m.c.length>2?'multiple':''}">${cards(m.c.slice(0,5),'')}</div>`:''}<div><div class="head">${ic('crown')}${label}</div><div class="choice">${E.name(m)}</div></div></div>
 <div class="rightalign"><div class="head">${metric}</div><div class="num value ${best.value<0?'bad':''}">${signed(best.value)}<small>级</small></div></div></div>
 <div class="compare aitable"><div class="gridrow label"><span>出牌方案</span><span>具体用牌</span><span>${metric}（级）</span></div>
 <div class="tbody">${rows.map((x,i)=>btn('row:'+i,`<span class="move">${E.name(x.m)}${x===best?ic('crown'):''}${x===picked?'<small>你的选择</small>':''}</span><span class="pieces">${faces(x.m.c)||'—'}</span><span class="ev num ${x.value<0?'bad':x.value>0?'good':''}">${signed(x.value)}</span>`,'','gridrow'+(x===r?' sel':''))).join('')}</div></div>
 <div class="meta"><span>${aiLabels[modeId]} · ${sampled?result.sims+' 副 · ':''}${rows.length<result.legal?'展示 '+rows.length+' / '+result.legal:rows.length+' 种出法'} · ${Math.round(result.ms)} ms</span>${btn('details','计算详情 '+ic('info'),'','link small')}</div>
 <div class="detail"><div class="between"><h3>${E.name(r.m)} · ${r.m.c.length===pos.n[0]?'直接出完':'余 '+(pos.n[0]-r.m.c.length)+' 张'}</h3>${btn('simulate','对照模拟 '+ic('arrowup'),'','link small')}</div><p class="hint">${explain}</p>${sampledHint(best,r)}</div>`;
}
function aiDetails(){
 const r=choice(),left=E.minus(pos.h[0],r.m.c);
 modal('计算详情 · guandan-rl',`<article><h3>${E.name(r.m)}　${faces(r.m.c)}</h3><p>出完后剩余 ${left.length} 张　${faces(pack(left,pos.L))}</p>
 <h3>${aiLabels[result.mode]} · ${pos.bank?'对方':'我方'}打级</h3>
 <p>${({snapshot:'只录入了我方手牌、级牌、余牌张数和当前桌面。未录入的历史不会补造，其他人手牌未知。',history:'模型还原了从开局到现在的公开出牌和过牌顺序。没有提供其他三家的暗牌。',opening:'按 27 张起手和本局级牌评估首出。',known:'已录入其他家的部分手牌或无顺序的已出牌。先用网络筛选至多 12 种出法，再按这些条件随机补齐 48 副牌，各方案共用同一批牌。按明牌最优应对的平均净升级排序，未根据过牌反推手牌。'})[result.mode]}</p>
 <h3>估值与首选</h3><p>本行网络估值为 ${signed(r.q)} 级。正值偏向我方，负值偏向对方。${result.sims?'首选按样本均值确定。':result.mode==='snapshot'?'仅按原始网络估值排序，没有运行模型的暗牌搜索。':'首选由模型的选牌程序给出。它可能通过搜索更改网络排序，不提供搜索后的逐手收益。'} 估值不代表胜率或出牌频率，接近的方案建议用掼研模拟再比较。</p>
 <p>本地模型 guandan-medium · v${esc(result.version)} · 种子 ${seed}。共 ${result.legal} 个模型候选，展示 ${result.rows.length} 个。掼研模拟使用另一套后续出牌规则。</p></article>`,btn('help','查看方法与限制','info','link')+btn('close','知道了','','btn'));
}
