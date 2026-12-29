const chooseMode=require('./nav-test.cjs');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {E,Match,rankKey}=require('./match-audit.cjs');
const url='http://127.0.0.1:18765/#play';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const errors=[];
 const ctx=await browser.newContext({hasTouch:true,viewport:{width:375,height:720}});
 const p=await ctx.newPage();p.setDefaultTimeout(7500);
 p.on('pageerror',e=>errors.push(String(e)));
 const act=k=>p.locator('[data-a="match:'+k+'"]').first(),tap=k=>act(k).tap();
 const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gy1.match1')));
 const put=async g=>{await p.evaluate(x=>localStorage.setItem('gy1.match1',JSON.stringify(x)),Match.snapshot(g));await p.reload();await p.waitForSelector('#arena:visible')};
 const shot=k=>p.screenshot({path:__dirname+'/play-check-'+k+'.png'});
 const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'screen wider than viewport');
 await p.goto(url);await p.waitForSelector('#mCards button');
 await chooseMode(p,'solver',true);await p.waitForSelector('.sim-advice');
 await chooseMode(p,'play',true);await p.waitForSelector('#mCards button');
 const cards=p.locator('#mCards button');
 await cards.first().tap();assert.equal(await p.locator('.picked').count(),1);
 await cards.first().tap();assert.equal(await p.locator('.picked').count(),0);
 await p.setViewportSize({width:320,height:680});await fit();await shot('phone');
 const g=Match.create({seed:444,L:4});
 const dup=E.gen(g.board.h[0],g.L,true).find(m=>E.identify(m.c,g.L).length>1);
 assert(dup);await put(g);
 const hand=E.order(g.board.h[0],g.L);
 for(const c of dup.c){const i=hand.indexOf(c);hand[i]=-1;await cards.nth(i).tap()}
 await p.waitForSelector('#mChoice');await fit();
 await p.selectOption('#mChoice',{index:1});await shot('decl');
 await p.route('**/api/analyze',route=>route.abort());
 await tap('play');await p.waitForSelector('.m-turn.on');
 const after=await save();
 assert.deepEqual(after.log[0],[0,...rankKey(E.identify(dup.c,g.L)[1],g.L)]);
 assert(after.rule.length>=3);assert.match(await p.locator('.m-foot').innerText(),/规则/);
 await p.unroute('**/api/analyze');
 await tap('new');assert.match(await p.locator('#dialog').innerText(),/还没打完/);await p.getByRole('button',{name:'返回牌桌'}).tap();
 assert.deepEqual(await save(),after);
 await p.selectOption('#mSpeed','75');
 let watch=null,wind=null,doubles=null;
 for(let i=0;i<120&&!(watch&&wind&&doubles);i++){
  const t=Match.create({seed:i+735,L:i%13,first:i%4,bank:i%2});
  while(t.board.turn!==-1){
   if(t.wind&&t.board.turn===0&&!wind)wind=Match.resume(Match.snapshot(t));
   const before=t.board.turn===0?structuredClone(Match.snapshot(t)):null;
   Match.step(t,Match.rule(t));
   if(before&&t.board.turn!==-1&&t.board.out.includes(0)&&!watch)watch=Match.resume(before);
  }
  if(Math.abs(Match.outcome(t).score)===3)doubles=t;
 }
 assert(watch&&wind&&doubles);
 await put(wind);await p.waitForSelector('.m-turn.on');assert.match(await p.locator('.m-turn').innerText(),/借风/);
 assert(await act('pass').isDisabled());await fit();
 await put(doubles);assert.equal(await p.locator('.m-place').count(),2);await fit();
 await put(watch);await p.waitForSelector('#mCards button');
 const move=Match.rule(watch),h=E.order(watch.board.h[0],watch.L);
 for(const c of move[3]){const i=h.indexOf(c);h[i]=-1;await cards.nth(i).tap()}
 await tap('play');await p.waitForSelector('#mActions.solo');
 await p.waitForSelector('.pr-settlement',{timeout:24000});
 await p.locator('[data-a="post:back"]').tap();await p.waitForSelector('.m-end');
 const finished=await save();assert.deepEqual(finished.rule,[]);assert(Match.outcome(Match.resume(finished)));
 await p.setViewportSize({width:1366,height:768});await fit();await shot('watch');
 await tap('new');await p.selectOption('#mFirst','0');await tap('deal');
 const tab=await ctx.newPage();await tab.goto(url);await tab.locator('#mCards button').first().click();await tab.locator('[data-a="match:play"]').click();
 await act('reload').waitFor({state:'visible'});await tab.close();await tap('reload');await p.waitForSelector('.m-turn.on');
 assert((await save()).log.length>0);
 assert.deepEqual(errors,[]);console.log('Direct link, touch, wild declarations, offline continuity, cancel, wind, doubles, spectate, concurrent tabs OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
