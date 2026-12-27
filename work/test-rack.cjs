const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
const {E,Match,rankKey}=require('./match-audit.cjs');
const {rackReplies}=new Function(fs.readFileSync(__dirname+'/rack-engine.js','utf8')+'\nreturn {rackReplies}')();
const url='http://127.0.0.1:18765/#play';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const errors=[],calls=[];
 const page=await browser.newPage({viewport:{width:1366,height:850},hasTouch:true});
 page.setDefaultTimeout(9500);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('request',r=>{if(r.method()==='POST')calls.push(r.url())});
 const loc=k=>page.locator('[data-a="match:'+k+'"]:visible').first(),click=k=>loc(k).click();
 const saved=()=>page.evaluate(()=>load('match1',null));
 const shot=name=>page.screenshot({path:__dirname+'/rack-'+name+'.png'});
 const fit=async()=>{
  const sizes=await page.evaluate(()=>[document.documentElement,document.querySelector('.m-hand'),document.querySelector('#mCards'),document.querySelector('#mActions')].map(e=>[e.scrollWidth,e.clientWidth]));
  assert(sizes.every(([a,b])=>a<=b+1),'width '+page.viewportSize().width+' '+JSON.stringify(sizes));
 };
 const put=async g=>{
  await page.evaluate(d=>keep('match1',d),Match.snapshot(g));
  await page.reload();await page.waitForSelector('#mCards [data-i]');
 };
 const check=async h=>{
  const selected=await page.evaluate(()=>matchPicked.map(i=>matchHand()[i]));
  assert.deepEqual(E.sorted(selected),E.sorted(h));
  assert.equal(await page.locator('#mCards [data-i].picked').count(),h.length);
 };
 const ready=async()=>page.waitForSelector('.r-groups .r-label');
 const original=Match.create({seed:41,L:10,first:3});
 Match.step(original,[3,...rankKey(E.gen(original.board.h[3],10).find(m=>m.k==='t'&&m.r===1),10)]);
 const h=original.board.h[0],replies=rackReplies(E,h,original.L,original.board.top);
 const mine=page.locator('#mCards [data-i]');
 await page.goto(url);await page.waitForSelector('#mCards [data-i]');
 assert(await loc('suggest').isDisabled());
 await page.selectOption('#mSpeed','2000');
 await put(original);const before=await saved();
 await click('suggest');await check([24,27,27]);assert.deepEqual(await saved(),before);
 await shot('triple');await fit();
 await click('suggest');await check(replies[1].c);
 await click('clear');await check([]);assert(await loc('play').isDisabled());
 await click('suggest');await click('arrange');await ready();await check([24,27,27]);
 const count=await page.locator('.r-tabs [data-plan]').count();assert(count>=3);
 await shot('groups');await fit();await click('arrange');await check([24,27,27]);
 const tabs=page.locator('.r-tabs button');
 for(let i=0;i<count;i++){
  await tabs.nth(i).click();await check([24,27,27]);assert.deepEqual(await saved(),before);
  assert.deepEqual(E.sorted(await page.evaluate(()=>matchHand())),h);
  assert.equal(await mine.count(),h.length);
 }
 await page.locator('.r-tabs button').filter({hasText:'同点分组'}).click();await shot('sets');
 const three=page.locator('.r-label').filter({hasText:'三张 8'});
 await three.click();await check([]);await three.click();await check([24,27,27]);
 await page.locator('#mCards [data-i].picked').first().tap({position:{x:8,y:18}});await check([27,27]);
 await click('clear');await three.tap();await check([24,27,27]);
 for(const width of [1024,810,651,650,460,390,360,320]){
  await page.setViewportSize({width,height:820});await page.waitForTimeout(80);await fit();
  await check([24,27,27]);if(width===390||width===320)await shot('sets'+width);
 }
 await page.setViewportSize({width:1366,height:850});
 await click('sort');assert.equal(await page.locator('.r-tabs').count(),0);
 await check([24,27,27]);await click('sort');await check([24,27,27]);await click('clear');
 for(const m of replies){
  await click('suggest');await check(m.c);
  assert.equal(await page.evaluate(()=>E.key(matchChoices()[Number($('mChoice')?.value||0)])),E.key(m));
  assert.deepEqual(await saved(),before);
 }
 await click('suggest');await check([24,27,27]);assert.deepEqual(calls,[]);
 await click('arrange');await ready();await click('play');await click('pause');
 const after=await saved();assert.equal(after.log.length,2);assert.deepEqual(after.log.at(-1),[0,3,6,[24,27,27]]);
 await ready();assert.equal(await mine.count(),24);await check([]);
 await click('pause');await click('new');await click('deal');await page.waitForSelector('#mCards [data-i]');
 assert.equal(await mine.count(),27);assert(!await page.locator('.r-tabs').count());
 const cases={};
 for(let i=0;i<80&&Object.keys(cases).length<3;i++){
  const g=Match.create({seed:1300+i,L:i%13});
  while(g.board.turn!==-1){
   if(!g.board.turn&&g.board.top){
    const moves=rackReplies(E,g.board.h[0],g.L,g.board.top);
    const k=!moves.length?'none':moves.every(x=>x.b)?'bomb':moves.some(m=>E.identify(m.c,g.L,g.board.top).length>1)?'wild':'';
    if(k&&!cases[k])cases[k]=Match.resume(structuredClone(Match.snapshot(g)));
   }
   Match.step(g,Match.rule(g));
  }
 }
 await put(cases.none);assert(await loc('suggest').isDisabled());assert(await loc('pass').isEnabled());
 await put(cases.bomb);await click('suggest');assert(await page.evaluate(()=>matchChoices()[Number($('mChoice')?.value||0)].b>0));assert.deepEqual(await saved(),Match.snapshot(cases.bomb));
 const g=cases.wild,opts=rackReplies(E,g.board.h[0],g.L,g.board.top);
 const j=opts.findIndex(m=>E.identify(m.c,g.L,g.board.top).length>1);
 await put(g);for(let i=0;i<=j;i++)await click('suggest');
 await check(opts[j].c);assert.equal(await page.evaluate(()=>E.key(matchChoices()[+$('mChoice').value])),E.key(opts[j]));
 await page.selectOption('#mChoice',{index:1});await click('sort');assert.equal(await page.inputValue('#mChoice'),'1');
 await click('arrange');await ready();assert.equal(await page.inputValue('#mChoice'),'1');
 await shot('wild');
 await put(Match.create({seed:201,L:3}));await page.setViewportSize({width:390,height:844});await loc('arrange').tap();await ready();await fit();await shot('groups390');
 assert(await page.evaluate(()=>$('mActions').getBoundingClientRect().bottom<=innerHeight+1));
 await page.setViewportSize({width:320,height:740});await loc('arrange').tap();await fit();await shot('groups320');
 assert(await page.evaluate(()=>$('mActions').getBoundingClientRect().bottom<=innerHeight+1));
 await loc('group').tap();assert(await loc('play').isEnabled());assert.equal((await saved()).log.length,0);
 await page.evaluate(()=>{rackChange(rackReset);rackArrange();matchClick('sort',null)});
 await page.waitForTimeout(300);assert.equal(await page.locator('.r-groups').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Triple 3 → triple 8, cycle',replies.length,'plans',count,'touch, declarations, no auto-play, grouped play, cancel, resize and reset OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
