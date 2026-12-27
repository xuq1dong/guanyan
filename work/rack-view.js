// Rebuild groupings in a worker. Ignore results for a different deal or hand.
let rackSession=null,replySession=null,rackDeclaration='';
const rackURL=URL.createObjectURL(new Blob([makeEngine.toString(),'\n',rackPlans.toString(),`
 const E=makeEngine();
 onmessage=({data})=>postMessage(rackPlans(E,data.hand,data.L));
`],{type:'text/javascript'}));
function rackReset(){
 rackSession?.worker?.terminate();rackSession=null;
}
function rackManual(){
 if(replySession)replySession.index=-1;
 rackDeclaration='';
}
function rackLeave(){
 rackReset();replySession=null;rackDeclaration='';
}
function rackActive(){
 const s=rackSession;
 return s?.game===game&&s.hand===game.board.h[0]?s.plans[s.index]:null;
}
function rackIndices(hand,cards){
 const left=hand.slice();
 return cards.map(c=>{
  const i=left.indexOf(c);
  if(i<0)throw Error('手牌已更新，请重新选牌');
  left[i]=-1;return i;
 });
}
function rackChange(fn){
 const old=matchHand(),picked=matchPicked.map(i=>old[i]);
 fn();matchPicked=rackIndices(matchHand(),picked);drawMatch();
 rackRevealActions();
}
function rackRevealActions(){
 const actions=$('mActions');
 if(rackActive()&&actions&&actions.getBoundingClientRect().bottom>innerHeight)
  actions.scrollIntoView({block:'nearest'});
}
function rackBegin(label='少手数'){
 rackReset();
 const hand=game.board.h[0],worker=new Worker(rackURL);
 const s=rackSession={game,hand,worker,index:0,plans:[],label};
 function fail(){
  if(s!==rackSession)return;
  rackReset();
  if(matchLive&&!post){drawMatch();toast('这次理牌未完成，可重试或按点数排列')}
 }
 worker.onerror=fail;
 worker.onmessage=({data})=>{
  worker.terminate();
  const apply=()=>{
   if(s!==rackSession||!matchLive||game!==s.game||game.board.h[0]!==hand)return;
   if(matchDrag?.game===game&&matchDrag.at===game.log.length){setTimeout(apply,60);return}
   if(!data.length)return fail();
   const old=matchHand(),picked=matchPicked.map(i=>old[i]);
   s.worker=null;s.plans=data;
   s.index=Math.max(0,data.findIndex(p=>p.label===s.label));
   matchPicked=rackIndices(matchHand(),picked);
   if(!post){
    drawMatch();
    if(!$('dialog').open&&game.board.turn===0)rackRevealActions();
   }
  };
  apply();
 };
 worker.postMessage({hand,L:game.L});
}
function rackSync(){
 if(replySession&&(replySession.game!==game||replySession.at!==game.log.length))replySession=null;
 if(!rackSession)return;
 if(rackSession.game!==game||game.board.turn<0||!game.board.h[0].length||game.exchange?.pending){rackReset();return}
 if(rackSession.hand!==game.board.h[0])rackBegin(rackSession.label);
}
function rackArrange(index){
 if(matchLost||matchPaused||game.exchange?.pending||game.board.turn<0||!game.board.h[0].length)return;
 const s=rackSession;
 if(!s){rackBegin();drawMatch();return}
 if(s.worker)return;
 const i=index??(s.index+1)%s.plans.length;
 if(!s.plans[i])return;
 rackChange(()=>{s.index=i;s.label=s.plans[i].label});
}
function rackHints(){
 const b=game.board;
 if(b.turn!==0||!b.top)return null;
 if(!replySession||replySession.game!==game||replySession.at!==game.log.length)
  replySession={game,at:game.log.length,index:-1,moves:rackReplies(E,b.h[0],game.L,b.top)};
 return replySession;
}
function rackSuggest(){
 if(matchLost||matchPaused||game.exchange?.pending||post)return;
 const s=rackHints();
 if(!s?.moves.length)return;
 const index=(s.index+1)%s.moves.length,m=s.moves[index];
 const hand=matchHand(),plan=rackActive();
 // If an entire visible group is the requested play, pick those exact copies.
 const j=plan?.moves.findIndex(a=>E.key(a)===E.key(m))??-1;
 matchPicked=j<0?rackIndices(hand,m.c):rackRange(plan,j);
 s.index=index;rackDeclaration=E.key(m);paintPicked();
}
function rackRange(plan,j){
 const start=plan.moves.slice(0,j).reduce((n,m)=>n+m.c.length,0);
 return plan.moves[j].c.map((_,k)=>start+k);
}
function rackGroup(j){
 const plan=rackActive();if(!plan?.moves[j]||matchLost||matchPaused)return;
 const range=rackRange(plan,j);
 const clear=range.length===matchPicked.length&&range.every(i=>matchPicked.includes(i));
 rackManual();matchPicked=clear?[]:range;
 if(!clear)rackDeclaration=E.key(plan.moves[j]);
 paintPicked();
}
function rackAssistButton(hints){
 const n=hints?.moves.length||0,j=hints?.index??-1;
 const label=j<0?'帮我选牌':n===1?'仅此一组':'换一组 '+(j+1)+'/'+n;
 const title=!hints?'轮到你跟牌时可选':!n?'没有能接的牌':'仅选中手牌，点出牌才会打出';
 return btn('match:suggest',label,'repeat','btn r-assist',`title="${title}" ${!n||j===0&&n===1?'disabled':''}`);
}
function rackCommands(){
 const s=rackSession,plan=rackActive(),off=matchPaused||matchLost;
 const arrange=s?.worker?'理牌中…':plan?s.plans.length>1?'换个理法 '+(s.index+1)+'/'+s.plans.length:'已理牌':'一键理牌';
 const toggle=btn('match:arrange',arrange,'layers','btn mini r-arrange',s?.worker||off||plan&&s.plans.length===1?'disabled':'');
 const sort=btn('match:sort',s?'恢复排序':{rank:'按点数',count:'按张数',suit:'按花色'}[matchSort],'','link small',off?'disabled':s?'title="返回理牌前的顺序"':'title="切换到另一种排序"');
 return `<div class="r-commands">${sort}${toggle}</div>`;
}
function rackTabs(){
 const s=rackSession,p=rackActive();
 if(!p)return '';
 const count=p.moves.filter(m=>m.b).length;
 return `<div class="r-tabs"><div>${s.plans.map((a,i)=>btn('match:layout',a.label,'',s.index===i?'on':'',`data-plan="${i}" aria-pressed="${s.index===i}" ${matchPaused||matchLost?'disabled':''}`)).join('')}</div>
 <small>${p.moves.length} 手 · ${count} 炸　点组名选整组</small></div>`;
}
function drawGrouped(rack,plan){
 const width=rack.clientWidth||800,total=game.board.h[0].length,n=plan.moves.length;
 const max=width<390?40:width<640?46:width<960?53:63;
 const min=width<360?17:width<590?20:width<850?24:19;
 const gap=width<640?7:width<1080?8:11;
 const fit=Math.floor((width-gap*(n-1)-3)/(total+n));
 const step=Math.max(min,Math.min(fit,Math.ceil(max*.58)));
 const size=Math.min(step*2-2,max);
 rack.className='r-groups';
 rack.style.cssText='--step:'+step+'px;--size:'+size+'px;--gap:'+gap+'px';
 const off=matchPaused||matchLost?'disabled':'';
 let start=0;
 rack.innerHTML=plan.moves.map((m,i)=>{
  const title=E.name(m);
  const label=m.c.length===1?E.kind.s:m.k==='p'?'对 '+E.face(m.r):title;
  const hand=m.c.map(c=>{
   const j=start++,on=matchPicked.includes(j);
   return card(c,on?'picked':'','match:card',`data-i="${j}" aria-pressed="${on}" ${off}`,game.L);
  }).join('');
  return `<div class="r-set ${m.b?'bomb':''}"><div class="m-row">${hand}</div>${btn('match:group',label,'','r-label',`data-group="${i}" title="选中${title}" aria-label="选中${title}" ${off}`)}</div>`;
 }).join('');
}
