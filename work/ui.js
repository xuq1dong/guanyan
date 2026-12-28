'use strict';
const E=makeEngine(),$=x=>document.getElementById(x);
const icons={
 solve:'M3 9V4h5 M16 4h5v5 M21 15v5h-5 M8 20H3v-5 M7 14l3-4 3 3 4-5',
 layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
 book:'M5 4a2 2 0 012-2h10a2 2 0 012 2v17l-7-5-7 5z',
 library:'M4 5v15 M9 5v15 M14 5l6 15 M3 9h7 M15 9l3-1',
 target:'M22 12a10 10 0 11-10-10 M18 12a6 6 0 11-6-6 M12 12L22 2 M17 3v4h4',
 help:'M22 12A10 10 0 112 12a10 10 0 1120 0 M9 9a3 3 0 116 0c0 2-3 2-3 5 M12 17v.2',
 info:'M22 12A10 10 0 112 12a10 10 0 1120 0 M12 11v5 M12 7v.4',
 chart:'M4 19V12 M11 19V5 M18 19V9',
 arrow:'M4 12h16 M14 6l6 6-6 6',
 arrowup:'M5 19L19 5 M5 5h14v14',
 chevron:'M6 9l6 6 6-6',
 edit:'M15 5l4 4 M4 16L17 3a2.8 2.8 0 014 4L8 20l-5 1z',
 plus:'M5 12h14 M12 5v14',close:'M5 5l14 14M5 19L19 5',
 play:'M6 4l13 8-13 8Z',
 stop:'M5 5h14v14H5Z',
 repeat:'M3 11a9 9 0 119 10 9 9 0 01-8-5 M3 4v7h7',
 sliders:'M3 7h3m6 0h9M3 17h9m6 0h3 M12 7a3 3 0 11-6 0 3 3 0 116 0 M18 17a3 3 0 11-6 0 3 3 0 116 0',
 crown:'M3 6l5 4 4-7 4 7 5-4-2 11H5z M6 21h12',
 cursor:'M5 3l15 8-7 2-2 7z M14 14l6 6',
 safe:'M12 2l8 3v6c0 5-5 9-8 11-3-2-8-6-8-11V5z M8 12l3 3 5-6',
 dice:'M3 6a3 3 0 013-3h12a3 3 0 013 3v12a3 3 0 01-3 3H6a3 3 0 01-3-3z M7 7h.3M12 12h.3M17 17h.3M7 17h.3M17 7h.3',
 down:'M12 2v13 M7 10l5 5 5-5 M4 15v6h16v-6',
 trash:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
 check:'M4 12l5 5L20 6',
 skip:'M5 5l10 7-10 7z M19 5v14',
 eye:'M2 12q10-16 20 0-10 16-20 0 M15 12a3 3 0 11-6 0 3 3 0 116 0'
};
function ic(k){return `<svg class="ico" viewBox="0 0 24 24" fill="${k==='play'||k==='stop'?'currentColor':'none'}" stroke="currentColor" stroke-width="${k==='chart'?3:1.75}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`}
const pip=(s,cl='')=>`<svg class="${cl}" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><path d="${[
 'M20 1C16 9 2 14 2 24A10 10 0 0018 31Q18 36 13 39H27Q22 36 22 31A10 10 0 0038 24C38 14 24 9 20 1',
 'M20 38C15 31 1 23 1 12C1 1 14-2 20 8C26-2 39 1 39 12C39 23 25 31 20 38',
 'M20 1A9 9 0 0014 17A9.5 9.5 0 1018 30Q18 35 13 39H27Q22 35 22 30A9.5 9.5 0 1026 17A9 9 0 0020 1',
 'M20 0L36 20 20 40 4 20Z','M2 10L11 19 20 4 29 19 38 10 33 32H7Z M9 35H31V39H9Z'
][s]}"/></svg>`;
const seat=['我','下家','对家','上家'],labels=['我的手牌','下家','对家','上家','桌面牌','已出牌'];
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=x=>(x*100).toFixed(1)+'%',signed=(x,n=2)=>(x>0?'+':'')+x.toFixed(n);
const btn=(a,t,i='',cl='btn',attrs='')=>`<button type="button" class="${cl}" data-a="${a}" ${attrs}>${i?ic(i):''}${t}</button>`;
function select(id,choices,cur,title,extra=''){return `<select id="${id}" aria-label="${title}" ${extra}>${choices.map(([v,t])=>`<option value="${v}" ${v==cur?'selected':''}>${t}</option>`).join('')}</select>`}
const levels=Array.from({length:13},(_,i)=>[i,'打 '+E.face(i)]);
function card(c,cls='',a='',extra='',L=pos.L){
 const tag=a?'button':'span',r=E.rank(c),s=c%4,w=c===4*L+1;
 return `<${tag} class="card ${s%2?'red':''} ${w?'wild':''} ${cls}" ${a?'data-a="'+a+'"':''} title="${E.str(c)}${w?' · 逢人配':''}" aria-label="${E.str(c)}" ${extra}>${r<13?`<span class="corner">${E.face(r)}${pip(s)}</span>${pip(s,'bigpip')}`:`<span class="joker">${E.face(r)}</span>${pip(4,'bigpip')}`}${w?'<span class="wildicon">★</span>':''}</${tag}>`;
}
const cards=(cs,cl='tiny',l=pos.L)=>cs.map(c=>card(c,cl,'','',l)).join('');
const faces=(cs,L=pos.L)=>cs.map(x=>`<span class="${x===L*4+1?'warn':x%2?'bad':''}">${E.str(x)}</span>`).join(' ');
const pack=(h,L)=>E.order(h,L);
const clone=o=>JSON.parse(JSON.stringify(o));
const example=(title,h,t,n,L=5,owner=3)=>({title,h:h.map(E.code),table:E.code(t),n,L,out:[],dead:[],owner,decl:''});
const cases=[
 example('跟对还是开炸？',['AS AD QC QH JS JH 6S 6H 6C 6D 3C','','',''],'9S 9H',[11,4,8,2]),
 example('逢人配怎么用？',['7H QS QD 4C','AC AD 9D','TS TD 2C','JC JH 6S'],'',[4,3,3,3]),
 example('要不要压队友？',['AS AH KS 4D 4C 9C 9S 9H 9D','','',''],'QH',[9,3,2,6],3,2),
 example('同花顺与五炸',['2S 3S 4S 5S 6S 9S 9H 9C 9D 9D AC','','',''],'8S 8D 8H 8C',[11,2,4,4],10,3),
 example('借风残局',['AD AH 5S 5C','JS 8D','', 'KD 7D'],'9C 9H',[4,2,0,2],0,2)
];
cases[4].out=[2];
let pos=clone(cases[0]),mode='solver',amount=500,sort='ev',result=null,active='',worker=null,pending='',failed='',selected=[],pins=[],seed=1928;
let trial=null,grading=null,arr=null,style='short',seenCount=0,edit=null,zone=0,restore=null,baseline='';
let timer,deepMode=false;
function toast(t){clearTimeout(timer);$('toast').textContent=t;$('toast').className='show';timer=setTimeout(()=>$('toast').className='',2900)}
function load(k,def){try{return JSON.parse(localStorage.getItem('gy1.'+k))??def}catch{return def}}
function keep(k,x){try{localStorage.setItem('gy1.'+k,JSON.stringify(x));return true}catch{toast('浏览器无法保存，请导出牌局文件');return false}}
function clean(p){
 let v=E.normalize(p);
 const drill=verifiedDrill(p);
 return {bank:p.bank===1?1:0,publicLog:drill===null?checkedLog(p):undefined,drill,ply:drill===null?null:p.ply??null,title:String(p.title||'自定义牌局').slice(0,32),h:p.h,n:v.n,L:p.L,owner:p.owner,out:p.out,dead:p.dead,table:p.table,decl:v.top?E.key(v.top):''};
}
function randomPos(full=false){
 const rng=Math.random,L=Math.floor(rng()*13);
 if(full){
  let h=E.deal({pool:E.deck,h:[[]],n:[27]},rng).h;
  return {...example('起手 27 张',['','','',''],'',[27,27,27,27],L),h:[h[0],[],[],[]]};
 }
 for(let z=0;z<80;z++){
  const n=Array.from({length:4},()=>3+Math.floor(rng()*6));
  n[0]=6+Math.floor(rng()*5);
  const a=E.deal({pool:E.deck,h:[[],[]],n:[n[0],1]},rng).h;
  const p={...example('实战练习 '+String(++seenCount).padStart(2,'0'),['','','',''],'',n,L,rng()<.35?2:3),h:[a[0],[],[],[]],table:rng()<.22?[]:a[1]};
  if(p.table.length&&rng()<.34&&a[1][0]<52)p.table.push((a[1][0]&~3)+(a[1][0]+1)%4);
  try{const size=E.shortlist(E.normalize(p)).moves.length;if(size>=3&&size<=10)return p}catch{}
  seenCount--;
 }
 return clone(cases[0]);
}
const workerCode=makeEngine.toString()+`
const engine=makeEngine();
onmessage=({data})=>{
 try{
  const result=data.job==='arrange'?engine.arrange(data.p.h[0],data.p.L,data.style):engine.run(data,(i,n,method)=>postMessage({i,n,method}));
  postMessage({result});
 }catch(e){postMessage({error:e.message})}
}`;
const url=URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'}));
function stop(){stopRecheck();if(requestCtl){const c=requestCtl;requestCtl=null;c.abort()}if(worker)worker.terminate();worker=null;pending=''}
function clear(){stop();comparison=null;revealed=null;liveStudy=null;aiNote='';marked=false;result=arr=trial=grading=null;selected=[];pins=[];active=failed='';sort='ev'}
function stored(title=pos.title){
 return {...clean({...pos,title}),analysis:{amount,seed,style,engine:engineMode,pins:pins.filter(m=>m.c.length).map(m=>({c:m.c,id:E.key(m)}))}};
}
function setPos(p,which=mode,within=false,openDepth=false,retry=null){
 const v=clean(p);
 if(matchLive)leaveMatch();
 clear();fieldRetry=retry;deepMode=false;mode=which;pos=v;inRound=within;engineMode='auto';seed=drills[v.drill]?.seed??1928;
 if(p.analysis&&which!=='train'){
  const data=p.analysis;
  if(['sim','rl'].includes(data.engine)&&modelType()!=='unavailable')engineMode=data.engine;
  if([100,500,2000,5000].includes(data.amount))amount=data.amount;
  if(Number.isInteger(data.seed)&&data.seed>=0&&data.seed<2147483648)seed=data.seed;
  if(['short','power'].includes(data.style))style=data.style;
  if(which==='solver'&&Array.isArray(data.pins)){
   const top=E.normalize(v).top;
   for(const a of data.pins.slice(0,6)){
    if(!Array.isArray(a?.c)||a.c.length>10||!a.c.length)continue;
    try{
     E.minus(v.h[0],a.c);
     const m=E.identify(a.c,v.L,top).find(m=>E.key(m)===a.id);
     if(m)pins.push(m)
    }catch{}
   }
  }
 }
 if(mode==='train')question();
 render();
 if(openDepth&&canDeep())depthMenu();
 else if(mode!=='train')solve();
}
function question(){
 const v=E.normalize(pos);
 allOptions=false;
 trial=(pos.drill!=null&&pos.ply==null?drills[pos.drill].options.map(x=>unpack(x,pos.L,v.top)).filter(Boolean):v.known&&v.total<=18?E.root(v):E.shortlist(v).moves).slice();
 shuffleOptions();fieldOptions();
 if(usingAI(v)&&(pos.publicLog||pos.ply!=null||pos.drill==null&&!pos.out.length&&(!pos.dead.length&&!pos.h.slice(1).flat().length||v.total<=18)))loadOptions(v);
}
function switchMode(which){
 if(mode===which)return;
 if(mode==='solver'&&which!=='solver')restore=stored();
 if(which==='arrange')setPos(pos.h[0].length===27?pos:randomPos(true),which);
 else if(which==='train')setPos(pos,which);
 else setPos(restore||pos,which);
}
function solve(fallback=false){
 if(!fallback)aiNote='';
 stop();failed='';result=null;active=pins.length?E.key(pins.at(-1)):'';arr=null;baseline='';
 const arranging=mode==='arrange';
 if(!fallback&&usingAI()){runAI();return}
 pending=arranging?'arrange':'solve';
 render();
 function fail(message){stop();failed=message;render()}
 try{
  const w=worker=new Worker(url);
  w.onmessage=({data:d})=>{
   if(w!==worker)return;
   if(d.error)return fail(d.error);
   if(d.result){
    stop();
    if(arranging)arr=d.result;
    else{
     result=d.result;
     for(const r of result.rows){
      let sum=0,win=0,both=0;
      r.count={'3':0,'2':0,'1':0,'-1':0,'-2':0,'-3':0};
      for(const x of r.ys){sum+=x;win+=+(x>0);both+=+(x===3);r.count[x]++}
      r.ev=sum/r.ys.length;r.win=win/r.ys.length;r.both=both/r.ys.length;
     }
     compareStart();
     if(mode==='train'&&grading){
      const best=ranking()[0],picked=result.rows.find(x=>E.key(x.m)===grading);
      active=grading;
      if(picked&&!marked){record(best,picked);marked=true}
     }
    }
    render();
    const body=document.querySelector('.tbody'),row=body?.querySelector('.sel');
    if(row&&row.offsetTop+row.clientHeight>body.clientHeight)body.scrollTop=row.offsetTop+row.clientHeight-body.clientHeight;
    return;
   }
   if($('progress')){
    $('progress').style.width=d.i/d.n*100+'%';
    $('progressText').textContent=(d.method==='exact'?'已搜索方案 ':'每种打法已模拟 ')+d.i+' / '+d.n;
   }
  };
  w.onerror=()=>fail('浏览器未能启动本地计算，请用新版 Chrome 或 Edge 打开。');
  w.postMessage({job:pending,p:pos,amount,pins,style,seed,wide:deepMode&&canDeep()});
 }catch(ex){fail(ex.message)}
}
function nav(){
 $('nav').innerHTML=[['solver','牌局求解','solve'],['arrange','起手理牌','layers'],['train','决策训练','target'],['play','整局实战','play']].map(([k,t,i])=>btn('mode:'+k,t,i,(matchLive?'play':mode)===k?'active':'')).join('');
 if(topicLive){
  for(const b of $('nav').children)b.classList.toggle('active',b.dataset.a==='mode:train');
  $('tools').innerHTML=btn('topic:help','专项说明','help','','aria-label="专项说明"');return;
 }
 if(matchLive){$('tools').innerHTML=(fieldBranch?'':btn('post:archive','往局复盘','book','', 'aria-label="往局复盘"'))+(post?btn('post:explain','评分说明','help','','aria-label="评分说明"'):btn('match:help','实战说明','help','','aria-label="实战说明"'));return}
 $('tools').innerHTML=btn('library','我的牌谱','book','')+'<i></i>'+btn('help','使用说明','help','');
 const a=mode==='arrange',t=mode==='train';
 $('title').innerHTML=`<div class="row"><h1>${esc(t?'决策训练':a?'起手理牌':pos.title)}</h1>${a?btn('random','换一手','dice','btn mini subtle'):t?btn('mistakes','错题本 '+(load('mistakes',[]).length+fieldPlan(0).pending.length),'book','btn mini subtle'):btn('examples','示例牌局 '+ic('chevron'),'','btn mini subtle')}</div><div class="actions">${t?btn('random',inRound&&roundAt===9&&round?.done.length===10?'本组小结':fieldRetry&&!inRound?'下一道错题':'下一题','skip'):btn('new','新建牌局','plus','ghost')}${btn('save','保存牌局','book')}</div>`;
 if(t)$('title').querySelector('.row').insertAdjacentHTML('beforeend',btn('journal','训练档案','chart','btn mini subtle journal-link'));
 if(t)$('title').querySelector('.row').insertAdjacentHTML('beforeend',btn('topic:home','真人专项','target','btn mini hb-open'));
 $('foot').innerHTML=ic('safe')+`<span>所有计算均在本机完成 · ${a?'按牌型组合估算手数，不考虑对手跟牌。':'明牌残局优先精算 · 暗牌建议与模拟结果仅供训练，不代表 GTO 均衡。'}</span>`;
}
function drawSeat(p){
 const n=pos.n[p],known=pos.h[p],full=known.length===n;
 const fan=n?full&&n<=6?`<span class="openhand">${cards(E.order(known,pos.L),'tiny')}</span>`:`<span class="backs">${[1,2,3].map(()=>`<span class="back">${pip(0,'crest')}</span>`).join('')}</span>`:'';
 return btn('edit:'+p,fan+`<span class="snam ${p!==2&&n<=2?'hot':''}">${seat[p]}${n?`<b>${n}</b> 张`:['头游','二游'][pos.out.indexOf(p)]}</span>`,'','seat seat'+p,`title="${seat[p]} · ${n} 张，已知 ${known.length} 张，点击编辑"`);
}
function table(){
 const v=E.normalize(pos),top=v.top;
 const p=top?`<span class="onboard ${top.c.length>=4?'many':''}">${top.c.map((x,i)=>card(x,'','','style="--tilt:'+((i-(top.c.length-1)/2)*(top.c.length>3?1.5:9))+'deg"')).join('')}</span><span class="tag">${seat[pos.owner]}出牌 · ${E.name(top)}</span>`:`<span class="lead">${ic('plus')}</span><span class="tag">本轮我领出</span>`;
 return `<div class="felt"><div class="oval"><svg class="grain" xmlns="http://www.w3.org/2000/svg"><filter id="felt"><feTurbulence type="fractalNoise" baseFrequency=".69" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#felt)" /></svg></div>
 <div class="tabletop"><label class="level">打 <strong>${E.face(pos.L)}</strong> ${ic('chevron')}${select('level',levels,pos.L,'本局级牌')}</label><div class="inline">${pos.drill!=null||pos.publicLog?btn('history',pos.publicLog?'公开牌谱':'牌谱 '+dnum(pos.drill),'book','btn mini'):''}${btn('edit:4','编辑牌局','sliders','btn mini')}</div></div>
 ${[1,2,3].map(drawSeat).join('')}${btn('edit:4',p,'','pot','title="编辑桌面出牌"')}<div class="turn"><i class="dot"></i>轮到我出牌</div><div class="direction">${ic('repeat')}逆时针</div></div>`;
}
function buildLeft(){
 const a=mode==='arrange',v=E.normalize(pos),ex=v.known&&v.total<=18;
 $('left').innerHTML=(a?'':table())+`<div class="handarea">
 <div class="handhead"><div class="inline"><h3>我的手牌 <span class="count">${pos.h[0].length} 张</span></h3>${a?select('level',levels,pos.L,'本局级牌'):''}</div>${btn('edit:0','编辑手牌','edit','link')}</div>
 <div class="pack" id="hand"></div><div class="handnote" id="handnote"></div><div id="remain"></div></div>
 ${a?`<div class="runbox">${select('style',[['short','手数优先'],['power','保炸优先']],style,'理牌偏好')}${btn('analyze','重新理牌','layers','primary')}</div><div class="detail"><h3>起手思路</h3><p class="hint">先找能连出的长牌和炸弹，再比较剩下的散牌。切换两种理牌偏好，看看保留炸弹要多出几手。选中牌组可指定首出，带入牌局求解器。</p></div>`:mode==='train'?`<div class="runbox">${engineControl(v)}${btn('use','转入求解','solve','btn')}${btn('drills','同牌训练 · 200','target','primary')}</div>`:`<div class="runbox">
 ${engineControl(v)}${usingAI(v)&&!aiNote?btn('help',pos.bank?'对方打级':'我方打级','info','mode'):''}
 ${ex||usingAI(v)&&!aiNote?'':select('amount',[[100,'100 次 / 方案'],[500,'500 次 / 方案'],[2000,'2,000 次 / 方案'],[5000,'5,000 次 / 方案']],amount,'每个方案的模拟次数')}
 ${pending?btn('cancel','停止计算','stop','btn grow'):btn('analyze',result?'重新求解':'开始求解','play','primary')}</div>`}`;
 if(canDeep(v))$('left').insertAdjacentHTML('beforeend',depthButton());
 drawHand();
}
function drawHand(){
 const hand=$('hand');if(!hand)return;
 const h=pack(pos.h[0],pos.L),n=h.length,w=hand.clientWidth||500;
 const per=Math.max(1,Math.floor((w-19)/(w<440?23:27)));
 const rows=Math.ceil(n/per),len=Math.ceil(n/rows);
 const size=Math.max(35,Math.min(w<440?46:58,Math.floor((w-(len-1)*4)/len)+1+Math.max(0,6-Math.floor(w/len/8))*2));
 const gap=len>1?Math.min(7,(w-2-size*len)/(len-1)):0;
 hand.style.cssText='--w:'+size+'px;--gap:'+gap+'px';
 hand.className='pack'+(gap<-11?' compact':'');
 hand.innerHTML=h.map((x,i)=>card(x,(selected.includes(i)?'chosen ':'')+(i%len===0?'first':''),`pick:${i}`,`aria-pressed="${selected.includes(i)}"`)).join('');
 if(rows>1&&len*(size+gap)-gap+size<=w){
  hand.style.display='grid';hand.style.gridTemplateColumns='repeat('+len+', '+size+'px)';hand.style.columnGap=Math.max(0,gap)+'px';hand.style.setProperty('--gap','0px');
 }
 const opts=chosen();
 const text=mode==='train'?(result?'点击策略行查看打完后剩余的组合':'选择候选出法作答，也可直接点选手牌'):mode==='arrange'?'点击手牌可指定首出，随后转入求解':'点选手牌，添加想比较的出法';
 $('handnote').innerHTML=selected.length?`<span class="grow">${opts.length?opts.length>1?select('decl',opts.map((x,i)=>[i,E.name(x)]),0,'声明牌型'):E.name(opts[0]):'无法这样出牌'}</span>${btn('clear','取消','','link')}${btn('pin',mode==='train'?'确认作答':mode==='arrange'?'求解首出':'加入对比','plus','btn mini',opts.length&&!pending&&!(mode==='train'&&result)?'':'disabled')}`:ic('cursor')+text+(pins.length&&mode==='solver'?btn('unpin','清除指定 ('+pins.length+')','','link small'):'');
}
function chosen(){
 const h=pack(pos.h[0],pos.L);
 return selected.length?E.identify(selected.map(i=>h[i]),pos.L,mode==='arrange'?null:E.normalize(pos).top):[];
}
