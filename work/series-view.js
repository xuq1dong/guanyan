let tributePick=null,tributeIndex=-1; // Only the confirmed selection enters a saved deal.
const sideName=p=>p?'对方':'我方';
const seriesNumber=()=>1+(game.series?.orders.length||0);
function seriesBadge(){
 const s=Series.ledger(game);
 const label=i=>`<span class="${s.bank===i?'on':''}">${sideName(i)} <b>${E.face(s.levels[i])}${s.won===i?' ✓':''}</b></span>`;
 return btn('match:ledger',`<span>第 ${seriesNumber()} 副</span>${label(0)}${label(1)}${ic('chart')}`,'','s-badge','title="查看本场记分和贡牌记录"');
}
function seriesHeadline(out){
 const s=Series.ledger(game),team=sideName(s.bank),v=Math.abs(out.score);
 if(s.won!==null)return team+'过 A · 赢得整场';
 const from=s.steps.at(-1).before.levels[s.bank];
 return team+(v===3?'双上':'拿头游')+'　'+(from===12?'守在 A':E.face(from)+' → '+E.face(s.levels[s.bank]));
}
function seriesResult(){
 const s=Series.ledger(game),before=s.steps.at(-1).before;
 const n=s.steps.filter(x=>x.after.bank===0).length;
 const detail=s.won!==null?'共 '+s.steps.length+' 副 · 我方胜 '+n+' 副 · 对方胜 '+(s.steps.length-n)+' 副':
  (before.levels[before.bank]===12?'本副未过 A · ':'')+'下一副 '+sideName(s.bank)+'打 '+E.face(s.levels[s.bank]);
 return '<b class="s-summary">'+detail+'</b>';
}
function seriesActions(){
 const s=Series.ledger(game);
 const next=s.won===null?btn('match:next','下一副 · 打 '+E.face(s.levels[s.bank]),'arrow','primary'):btn('match:new','再开一场','dice','primary');
 return btn('match:ledger','本场记分','chart','btn')+btn('post:current','逐手复盘 · '+game.events.filter(e=>!e.p).length+' 手','book','btn')+next;
}
function seriesTransfers(x){
 if(x.anti)return `<div class="s-pair"><b>${x.donors.map(i=>seat[i]).join('、')}持有两张大王</b><span>本副免贡</span></div>`;
 return x.pairs.map(({from,to,give,back})=>{
  const grant=x.pending&&from===0?tributePick:give;
  const refund=x.pending?(to===0?tributePick:null):from===0||to===0?back:null;
  return `<div class="s-pair"><span>${seat[from]}　进贡　<b>${grant==null?'待选':E.str(grant)}</b>　→　${seat[to]}</span>
  <span>${refund!=null?'还 '+E.str(refund):to===0?'请选择还牌':x.pending?'待还贡':'已还贡'}</span></div>`;
 }).join('');
}
function seriesLedger(){
 stopMatchBot();
 const s=Series.ledger(game),x=game.exchange;
 const top=s.won===null?'第 '+seriesNumber()+' 副 · '+(game.board.turn===-1?'已结算':x?.pending?'待开打':'进行中'):sideName(s.won)+'过 A 获胜';
 const history=s.steps.map(({before,order,after},i)=>{
  const who=after.bank,a=before.levels[who],b=after.levels[who],gain=Math.abs(E.score(order));
  const result=after.won!==null?'过 A':a===b?'保留 A':E.face(a)+' → '+E.face(b);
  return `<div class="s-record"><span>第 ${i+1} 副</span><div><b>${sideName(before.bank)}打 ${E.face(before.levels[before.bank])}</b><small>${seat[order[0]]}头游 · 搭档${matchNames[4-gain]}</small></div>
  <b class="${who?'warn':'good'}">${sideName(who)}　${result}</b></div>`;
 }).reverse().join('');
 modal('本场记分',`<div class="s-totals"><div>我方　<b>${E.face(s.levels[0])}</b></div><strong>${top}</strong><div>对方　<b>${E.face(s.levels[1])}</b></div></div>
 ${x?'<h3>本副'+(x.anti?'抗贡':x.double?'双贡':'单贡')+' · '+seat[x.first]+'先出</h3>'+seriesTransfers(x):''}
 <h3>升级记录</h3>${history||'<p class="hint">首副结束后，这里会逐副记录双方级别。</p>'}
 <p class="hint">本场先过 A 获胜。打 A 时拿头游，搭档还需拿二游或三游。</p>`,btn('match:help','规则说明','help','link')+btn('close','回到牌桌','','primary'),'bigger s-ledger');
}
function seriesNext(){
 if(game.board.turn!==-1||matchLost||fieldBranch)return;
 const next=Series.next(game,matchRand());
 stopMatchBot();matchPaused=false;matchPicked=[];tributePick=null;
 game=next;saveMatch();drawMatch();window.scrollTo(0,0);
}
function seriesConfirm(){
 const x=game.exchange;
 if(!x?.pending||x.role&&tributePick===null)return;
 const g=Series.confirm(game,x.role?tributePick:-1);
 game=g;tributePick=null;saveMatch();drawMatch();window.scrollTo(0,0);queueBot();
}
function seriesReceipt(){
 const x=game.exchange;
 if(!x||x.pending||game.log.length>=4||fieldBranch)return '';
 const transfer=x.pairs.find(e=>e.from===0||e.to===0);
 const detail=transfer?transfer.from===0?'进贡 '+E.str(transfer.give)+'，收到还牌 '+E.str(transfer.back):
  '收贡 '+E.str(transfer.give)+'，还牌 '+E.str(transfer.back):x.anti?'两张大王抗贡':'贡牌已完成';
 return `<div class="s-receipt">${detail}　·　${seat[x.first]}先出</div>`;
}
function seriesPick(c,index){
 const x=game.exchange;
 if(!x?.pending||!x.options.includes(c))return;
 tributePick=c;tributeIndex=index;seriesTable();
}
function seriesTable(){
 const x=game.exchange,kind=x.anti?'抗贡':x.double?'双贡':'单贡';
 const incoming=x.pairs.find(e=>e.to===0)?.give;
 const hand=E.order(game.board.h[0].concat(incoming==null?[]:[incoming]),game.L);
 const label=x.role==='give'?'进贡':'还贡';
 const note=x.anti?'进贡方有两张大王，免贡。上副头游先出。':
   x.role==='give'?'选最大的一张进贡，红桃级牌除外。同点数时可以自己选花色。':
   x.role==='back'?'已收到 '+E.str(incoming)+'。选一张不超过 10 的牌还贡，级牌按大牌算。没有合适的小牌时还最小牌。':'本副无需你交牌，确认后开打。';
 if(x.options.length===1)tributePick=x.options[0];
 const action=x.role?'确认'+label+(tributePick==null?'':' '+E.str(tributePick)):'开始本副';
 const selected=hand[tributeIndex]===tributePick?tributeIndex:hand.indexOf(tributePick);
 const view=hand.map((c,i)=>x.role&&x.options.includes(c)?
   card(c,'s-eligible'+(selected===i?' chosen':''),'match:gift',`data-gift="${c}" data-slot="${i}" aria-pressed="${selected===i}"`,game.L):
   card(c,x.role?'s-dim':'','','',game.L)).join('');
 $('arena').innerHTML=`<div class="m-heading"><div class="inline"><h1>整局实战</h1>${seriesBadge()}</div>
 <div class="inline">${btn('match:human','真人同牌','book','btn mini hb-open')+btn('match:help','规则说明','help','btn mini')}${btn('match:new','新开一场','dice','btn mini')}</div></div>
 <section class="s-tribute"><div class="s-title"><span>第 ${seriesNumber()} 副　·　${sideName(game.bank)}打 ${E.face(game.L)}</span><h2>${kind}　·　${seat[game.first]}先出</h2></div>
 <div class="s-pairs">${seriesTransfers(x)}${x.tie?'<small>两张贡牌同大，头游的下家向头游进贡并先出。</small>':''}</div></section>
 <section class="m-hand s-select"><div class="between"><h3>${x.role?'点选亮起的牌'+label:'我的手牌'}</h3><span class="warn">♥ ${E.face(game.L)} 逢人配</span></div>
 <p>${note}</p><div class="s-hand">${view}</div>
 <div class="s-decide"><span>${x.role?(tributePick==null?'可选 '+x.options.length+' 种牌':'已选 '+E.str(tributePick)):'每家 27 张'}</span>${btn('match:confirm',action,'arrow','primary',x.role&&tributePick==null?'disabled':'')}</div></section>
 <div class="m-foot">${ic('safe')}${matchSynced?'已保存本副发牌和本场级别':'无法保存，请勿刷新'}<span>点击上方级别查看本场记分</span></div>`;
}
