const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {E,Match,rankKey}=require('./match-audit.cjs');
const url='http://127.0.0.1:18765/';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const errors=[],bad=[];
 const page=await browser.newPage({viewport:{width:1366,height:800}});
 const outside=[],calls=[];
 // Preserve local HTTP and workers, block all browser requests to the Internet.
 await page.context().route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin===new URL(url).origin||['data:','blob:'].includes(u.protocol)){
   if(u.pathname==='/api/analyze')calls.push(u.pathname);
   return route.continue();
  }
  outside.push(u.origin);return route.abort();
 });
 page.setDefaultTimeout(7500);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('response',async r=>{if(r.url().includes('analyze')&&!r.ok()){bad.push(r.status());console.error('AI response',r.status(),await r.text())}});
 const act=k=>page.locator('[data-a="match:'+k+'"]').first(),click=k=>act(k).click();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gy1.match1')));
 const screen=name=>page.screenshot({path:__dirname+'/play-'+name+'.png'});
 const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
 const hand=page.locator('#mCards button'),selected=page.locator('#mCards .picked');
 const ready=async()=>page.waitForFunction(()=>document.querySelector('.m-turn.on,.m-end,.pr-settlement'),{},{timeout:35000});
 const level={seed:444,L:4,bank:1,first:0};
 const put=async g=>{await page.evaluate(x=>localStorage.setItem('gy1.match1',JSON.stringify(x)),Match.snapshot(g));await page.reload();await page.waitForSelector('#arena:visible')};
 await page.goto(url);await page.waitForSelector('.sim-advice');
 await page.locator('[data-a="mode:play"]').click();await ready();
 assert.equal(await hand.count(),27);
 await put(Match.create(level));await ready();await screen('start');
 assert(await act('pass').isDisabled());assert(await act('play').isDisabled());
 await hand.first().click();assert.equal(await selected.count(),1);assert(await act('play').isEnabled());
 await click('sort');assert.equal(await selected.count(),1);
 await click('sort');await click('sort');await click('clear');
 const a=await hand.first().boundingBox(),b=await hand.nth(3).boundingBox();
 await page.mouse.move(a.x+6,a.y+20);await page.mouse.down();await page.mouse.move(b.x+5,b.y+20,{steps:10});await page.mouse.up();
 assert.equal(await selected.count(),4);await click('clear');
 for(const w of [1024,961,768,651,390,320]){
  await page.setViewportSize({width:w,height:820});await fit();
  if(w<400)await screen('start'+w);
 }
 await page.setViewportSize({width:1366,height:800});
 await click('new');await page.selectOption('#mLevel','5');await page.selectOption('#mFirst','1');await click('deal');
 await click('pause');const paused=await saved();assert.equal(paused.L,5);assert.equal(paused.first,1);
 await page.waitForTimeout(1000);assert.deepEqual(await saved(),paused);
 await click('pause');await ready();await screen('reply');
 assert.deepEqual((await saved()).rule,[]);
 const prior=await saved();await page.reload();await ready();assert.deepEqual(await saved(),prior);
 await page.locator('[data-a="mode:train"]').click();await page.waitForSelector('#left:visible');
 await page.locator('[data-a="mode:play"]').click();await ready();assert.deepEqual(await saved(),prior);
 console.log('Navigation, controls, pause and restore OK');
 await put(Match.create(level));await ready();
 await page.selectOption('#mSpeed','75');
 let decisions=0,passed=0;
 while(++decisions<110){
  await ready();
  let g=Match.resume(await saved());
  if(g.board.turn===-1)break;
  assert.equal(g.board.turn,0);
  assert.equal(await hand.count(),g.board.h[0].length);
  assert.deepEqual(await hand.evaluateAll(els=>els.map(x=>x.getAttribute('aria-label'))),E.order(g.board.h[0],g.L).map(E.str));
  const move=Match.rule(g);
  if(!move[1]){await click('pass');passed++}
  else{
   const h=E.order(g.board.h[0],g.L);
   for(const c of move[3]){
    const i=h.indexOf(c);assert(i>=0);h[i]=-1;await hand.nth(i).click();
   }
   const opts=E.identify(move[3],g.L,g.board.top);
   if(opts.length>1)await page.selectOption('#mChoice',String(opts.findIndex(m=>JSON.stringify(rankKey(m,g.L))===JSON.stringify(move.slice(1)))));
   assert(await act('play').isEnabled());await click('play');
  }
  assert.deepEqual((await saved()).log[g.log.length],move);
  if(decisions===4){await ready();await screen('game');await page.setViewportSize({width:390,height:844});await fit();await screen('game390');await page.setViewportSize({width:1366,height:800})}
 }
 const finished=await saved(),final=Match.resume(finished),result=Match.outcome(final);
 assert(result&&passed);assert.equal(finished.rule.length,0);
 await page.waitForSelector('.pr-settlement');assert(page.url().endsWith('#review'));
 await page.locator('[data-a="post:back"]').click();
 await screen('end');await page.reload();await page.waitForSelector('.m-end');assert.deepEqual(await saved(),finished);
 console.log('Full game',finished.log.length,'actions',decisions-1,'human decisions, score',result.score,'order',result.order);
 await page.locator('[data-a="post:current"]').click();
 await page.waitForFunction(()=>document.querySelector('#prSummary')?.innerText.includes('已看完'),{},{timeout:130000});
 assert.equal(await page.locator('.pr-row').count(),decisions-1);
 console.log('Live settlement to review',await page.locator('.pr-call').innerText());
 await page.locator('[data-a="post:back"]').click();await page.waitForSelector('.m-end');
 assert.deepEqual(await saved(),finished);
 await click('new');await page.selectOption('#mFirst','0');await click('deal');await ready();
 assert.equal((await saved()).log.length,0);assert.equal(await hand.count(),27);
 assert.deepEqual(bad,[]);assert.deepEqual(errors,[]);
 assert(calls.length>0);assert.deepEqual(outside,[]);
 console.log('Offline browser match passed, local AI requests',calls.length,'external requests',outside.length);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
