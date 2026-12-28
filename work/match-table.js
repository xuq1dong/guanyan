function matchActions(){
 const b=game.board;
 if(matchLost)return btn('match:reload','载入最新进度','repeat','primary');
 if(matchPaused)return btn('match:pause','继续实战','play','primary');
 if(b.turn===-1&&fieldBranch)return btn('field:branch:'+fieldBranch.key,'重新续打','repeat','btn')+btn('field:back','返回错题本','arrow','primary');
 if(b.turn===-1)return game.book?humanActions():seriesActions();
 if(!b.h[0].length)return '<span class="muted">你已出完，正在观战</span>'+(matchSpeed===75?'':btn('match:fast','极速观战','skip','btn mini'));
 const my=b.turn===0,sel=matchPicked.length,opts=my?matchChoices():[];
 const pass=!!b.top&&my;
 const hints=rackHints(),impossible=pass&&!hints.moves.length;
 const declared=Math.max(0,opts.findIndex(m=>E.key(m)===rackDeclaration));
 let note=my?!b.top?'点选手牌，自由领出':impossible?'没有能接的牌':'跟出更大的牌，或过牌':'等待出牌时可以先选牌';
 if(sel)note=!my?'已预选 '+sel+' 张':opts.length>1?select('mChoice',opts.map((a,i)=>[i,E.name(a)]),declared,'声明出牌类型'):opts.length?E.name(opts[0]):E.identify(matchPicked.map(i=>matchHand()[i]),game.L).length?'不能压过桌面的牌':'所选牌不能组成一手';
 return `<div class="m-declare"><span class="${sel&&my&&!opts.length?'bad':opts.length?'good':''}">${note}</span>${sel?btn('match:clear','取消选择','','link small'):''}</div>
 <div class="m-controls">${rackAssistButton(hints)}${btn('match:pass','过牌','',impossible?'primary':'btn',pass?'':'disabled')}${btn('match:play','出牌','arrow','primary',my&&opts.length?'':'disabled')}</div>`;
}
function matchSeat(i){
 const b=game.board,n=b.h[i].length,partner=i===2;
 const last=game.events.findLast(e=>e.p===i&&e.trick===game.trick);
 const move=b.turn===i?(matchPaused||matchLost?'等待继续':'思考中…'):!last?'':!last.m.c.length?'过牌':E.name(last.m);
 return `<div class="m-seat ms${i} ${partner?'mate':''} ${b.turn===i?'acting':''}">
 <div class="ms-chip"><span class="ms-icon">${pip(partner?2:i===1?3:0)}</span>
 <div class="ms-label"><strong>${seat[i]}</strong><span class="${n<=2?'warn':''}">${n?'剩 <b>'+n+'</b> 张':matchNames[b.out.indexOf(i)]}</span></div></div>
 ${n&&move?'<span class="ms-move">'+move+'</span>':''}</div>`;
}
function matchStatus(){
 const b=game.board;
 if(matchLost)return '已在其他标签页更新';
 if(matchPaused)return '已暂停';
 if(b.turn===-1)return '本副结束';
 if(b.turn===0)return game.wind?'对家出完，我借风领出':b.top?'轮到我跟牌':'轮到我领出';
 return seat[b.turn]+(game.wind?'借风领出':b.top?'跟牌':'领出')+'中';
}
function matchResult(out){
 const win=out.score>0,value=Math.abs(out.score);
 const rows=out.order.map((p,j)=>`<div class="m-place ${p%2===0?'mine':''}"><small>${matchNames[j]}</small><b>${seat[p]}</b></div>`);
 const note=value===3?'双上，另外两家不再排名':value===2?'头游与三游同队':'头游与末游同队';
 return `<div class="m-end"><span class="m-award">${ic('crown')}</span><h2>${fieldBranch?(win?'我方':'对方')+'续打获胜':game.book?(win?'我方':'对方')+'拿头游':seriesHeadline(out)}</h2>
 <div class="m-places">${rows.join('')}</div>
 ${fieldBranch?'':game.book?'<b class="s-summary">'+humanStatus()+'</b>':seriesResult()}
 <p>${note} · 我方单副得分 ${signed(out.score,0)}</p><small>共 ${game.trick} 圈　我出牌 ${game.events.filter(e=>!e.p&&e.m.c.length).length} 次　过牌 ${game.events.filter(e=>!e.p&&!e.m.c.length).length} 次</small></div>`;
}
function matchMiddle(){
 const b=game.board,m=b.top;
 if(matchLost||matchPaused)return `<div class="m-hold"><b>${matchStatus()}</b><span>${matchLost?'载入最新进度后继续':'留在本桌，点继续后恢复出牌'}</span></div>`;
 if(m)return `<div class="m-played ${m.c.length>=6?'spread':''}" style="--played:${m.c.length}"><div>${cards(m.c,'',game.L)}</div>
 <p><b>${seat[b.owner]}</b>　${E.name(m)}</p></div>`;
 return `<div class="m-empty"><span class="m-emblem">${pip(0)}</span><strong>${seat[b.turn]}${game.wind?'借风领出':'领出'}</strong>
 <small>${game.wind?'上一圈无人再接':!game.log.length?'本副首出':'上一圈结束'}</small></div>`;
}
function matchFeed(){
 const events=game.events.slice(-7);
 return `<aside class="m-feed"><div class="m-feed-head"><h3>最近出牌</h3><span>第 ${game.trick} 圈</span></div>
 ${events.length?'<div class="m-trail">'+events.map(e=>`<div class="m-event ${e.trick===game.trick?'now':''} ${e.p%2?'':'friend'}">
 <span class="me-who">${seat[e.p]}</span><div><b>${E.name(e.m)}</b>${e.m.c.length?'<small>'+faces(e.m.c,game.L)+'</small>':''}</div>
 <em>${e.source==='record'?'原谱':e.place?matchNames[e.place-1]:e.wind?'借风':e.lead?'领出':e.source==='rule'?'规则':''}</em></div>`).join('')+'</div>':
 `<div class="m-primer">${ic('layers')}<b>新的一副</b><p>你和对家是一队。<br>拿到头游后，对家名次<br>决定我方升几级。</p>
 <div>${['二游','三游','末游'].map((n,i)=>'<span>'+n+'<strong>+'+(3-i)+' 级</strong></span>').join('')}</div></div>`}
 </aside>`;
}
function drawMatch(){
 if(!matchLive)return;
 rackSync();
 if(game.exchange?.pending&&!matchLost)return seriesTable();
 const b=game.board,out=Match.outcome(game),n=b.h[0].length;
 const errors=game.events.filter(e=>e.source==='rule').length;
 const live=!out&&!matchLost,wait=matchPaused||matchLost;
 $('arena').innerHTML=`<div class="m-heading"><div class="inline"><h1>${fieldBranch?'原局续打 · 第 '+(fieldBranch.row.i+1)+' 手':game.book?'真人同牌':'整局实战'}</h1>
 ${fieldBranch?'':game.book?humanHeading():seriesBadge()}<span class="m-sub ${errors?'warn':''}">${errors?'规则代打 '+errors+' 手':game.book?humanStatus():'guandan-rl'}</span></div>
 <div class="inline">${live?select('mSpeed',matchDelays,matchSpeed,'电脑出牌速度')+btn('match:pause',matchPaused?'继续':'暂停',matchPaused?'play':'stop','btn mini'):''}
 ${humanControls()}</div></div>
 <div class="m-main"><section class="m-felt ${out?'settled':''}">
 <div class="m-ring"></div><div class="m-badge">打 <b>${E.face(game.L)}</b><span>${game.bank?'对方':'我方'}打级</span></div>
 <div class="m-trick">第 ${game.trick} 圈</div>
 ${out?matchResult(out):[1,2,3].map(matchSeat).join('')+matchMiddle()+`<div class="m-turn ${b.turn===0&&!wait?'on':''}" role="status"><i></i>${matchStatus()}</div>`}
 </section>${matchFeed()}</div>
 <section class="m-hand">
 ${!out&&n?`<div class="between r-heading"><div class="inline"><h3>我的手牌</h3><span class="muted">${n} 张</span><small class="warn">♥ ${E.face(game.L)} 逢人配</small></div>
 ${rackCommands()}</div>
 ${seriesReceipt()}${rackTabs()}<div id="mCards"></div>`:''}
 <div id="mActions" class="${out||wait||!n?'solo':''}">${matchActions()}</div>
 </section>
 ${out&&!fieldBranch?fieldEnd():''}
 <div class="m-foot">${ic('safe')}${fieldBranch?'续打不保存，原局不变':matchLost?'另一标签页已更改本副进度':matchSynced?(out?'本副已结束':game.book?'同牌进度已保存':'本场进度已自动保存'):'无法保存，请勿刷新'}<span>${errors?'模型未能出牌的回合由掼研规则接手':game.book?'KSCB · 第 '+game.book.match+' 场第 '+game.book.round+' 副 · 进还贡后起打':'从 2 到过 A · 对家与你同队'}</span></div>`;
 const trail=$('arena').querySelector('.m-trail');
 if(trail)trail.scrollTop=trail.scrollHeight;
 drawRack();
}
function drawRack(){
 const rack=$('mCards');if(!rack)return;
 const plan=rackActive();if(plan)return drawGrouped(rack,plan);
 const width=rack.clientWidth||800,h=matchHand();
 const minStep=width<305?18:width<355?20:width<380?22:width<580?25:width<840?29:32;
 const maximum=width<305?36:width<355?44:width<580?52:width<965?62:72;
 const perRow=Math.max(1,Math.floor((width-maximum)/minStep)+1);
 const rows=Math.ceil(h.length/perRow),per=Math.ceil(h.length/rows);
 const step=Math.min(maximum+7,(width-maximum)/Math.max(1,per-1));
 const size=Math.min(maximum,Math.floor(step*1.72));
 rack.style.cssText='--step:'+step+'px;--size:'+size+'px;';
 const inactive=matchLost||matchPaused;
 const parts=[];
 for(let i=0;i<rows;i++){
  parts.push('<div class="m-row">'+h.slice(i*per,i*per+per).map((c,k)=>{
   const j=i*per+k,on=matchPicked.includes(j);
   return card(c,on?'picked':'','match:card',`data-i="${j}" aria-pressed="${on}" ${inactive?'disabled':''}`,game.L);
  }).join('')+'</div>');
 }
 rack.innerHTML=parts.join('');
}
window.addEventListener('resize',()=>{if(matchLive)drawRack()});
