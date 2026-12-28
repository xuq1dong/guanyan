const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {E,Match,Series}=require('./match-audit.cjs');
const url='http://127.0.0.1:18765/#play';
function play(g){while(g.board.turn!==-1)Match.step(g,Match.rule(g));return g}
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const errors=[],bad=[];
 const page=await browser.newPage({viewport:{width:1366,height:850}});
 page.setDefaultTimeout(10500);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('response',r=>{if(r.status()>=400)bad.push([r.url(),r.status()])});
 const loc=k=>page.locator('[data-a="match:'+k+'"]:visible').first(),click=k=>loc(k).click();
 const saved=()=>page.evaluate(()=>load('match1',null));
 const shot=name=>page.screenshot({path:__dirname+'/series-'+name+'.png'});
 const fit=async()=>assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open] .content')].every(e=>e.scrollWidth<=e.clientWidth+1)),'horizontal overflow '+page.viewportSize().width);
 const put=async g=>{
  await page.evaluate(d=>keep('match1',d),Match.snapshot(g));
  await page.reload();await page.waitForSelector('#arena:visible');
 };
 const narrow=async name=>{
  for(const width of [960,650,390,320]){
   await page.setViewportSize({width,height:740});await fit();
   if(width===320)await shot(name+'320');
  }
  await page.setViewportSize({width:1366,height:850});
 };
 await page.goto(url);await page.waitForSelector('#mCards button');
 await page.selectOption('#mSpeed','2000');await page.reload();
 assert.equal(await page.inputValue('#mSpeed'),'2000');
 await page.locator('#mCards button').first().click();await click('play');
 const clock=Date.now();
 await page.waitForFunction(()=>game.log.length>=2);
 const ms=Date.now()-clock;assert(ms>=1880,'slow speed '+ms);
 await click('pause');await page.selectOption('#mSpeed','75');
 const original=play(Match.create({seed:200,L:0}));
 await put(original);await page.waitForSelector('.m-end');await fit();await shot('settled');await narrow('settled');
 const initial=await saved();assert.equal(initial.v,1);
 await click('ledger');await shot('ledger1');await page.keyboard.press('Escape');
 await click('new');assert.match(await page.locator('#dialog').innerText(),/重置双方/);
 await page.keyboard.press('Escape');assert.deepEqual(await saved(),initial);
 await page.locator('[data-a="post:current"]').click();
 await page.locator('[data-a="post:continue"]').click();await page.waitForSelector('.s-tribute');const pending=await saved();
 assert.equal(pending.v,2);assert.equal(pending.L,3);assert.equal(pending.bank,1);
 assert.deepEqual(pending.series.orders,[Match.outcome(original).order]);
 await page.reload();await page.waitForSelector('.s-tribute');assert.deepEqual(await saved(),pending);
 async function confirm(){
  const data=await saved(),stage=Match.resume(data),x=stage.exchange,choice=x.options.at(-1)??-1;
  if(x.options.length>1)assert(await loc('confirm').isDisabled());
  if(x.role){
   await page.locator('[data-gift="'+choice+'"]').last().click();
   assert.equal(await page.locator('.s-eligible.chosen').count(),1);
  }
  const expected=Match.snapshot(Series.confirm(stage,choice));
  await click('confirm');await page.waitForSelector('#mCards');
  const actual=await saved();assert.equal(await page.locator('.s-receipt').count(),1);
  assert.equal(actual.series.choice,choice);
  assert.deepEqual(Match.resume({...actual,log:[],rule:[]}),Match.resume(expected));
  return expected;
 }
 const current=await confirm();
 await page.waitForFunction(()=>game.board.turn===0);assert.equal(await page.inputValue('#mSpeed'),'75');
 await shot('playing');await narrow('playing');
 const before=await saved();await page.reload();assert.deepEqual(await saved(),before);
 assert.deepEqual(before.rule,[]);
 const second=play(Match.resume(current));await put(second);await click('ledger');assert.equal(await page.locator('.s-record').count(),2);await page.keyboard.press('Escape');
 await page.locator('[data-a="post:current"]').click();await page.waitForSelector('.pr-row');assert.equal(await page.locator('.pr-row').count(),second.events.filter(x=>x.p===0).length);
 await page.waitForFunction(()=>!post.busy&&post.list.every(x=>x.answer),{},{timeout:130000});
 assert(await page.evaluate(()=>fieldReady(post.data)&&post.list.every(x=>x.answer.kind!=='error')));
 await page.locator('[data-a="post:back"]').click();assert.deepEqual(await saved(),Match.snapshot(second));
 await click('next');await page.waitForSelector('.s-tribute');assert.equal((await saved()).series.orders.length,2);
 const fixtures={};
 let g=play(Match.create({seed:200}));
 for(let i=0;i<60;i++){
  const result=Series.ledger(g);
  if(result.won!==null)break;
  const x=Series.next(g,111+i);g=play(Series.confirm(x,x.exchange.options[0]??-1));
  if(g.L===12&&Series.ledger(g).won===null)fixtures.miss=g;
 }
 assert.notEqual(Series.ledger(g).won,null);
 for(let seed=10;seed<500;seed++){
  const x=Match.create({seed,series:{opening:0,start:0,orders:[[0,2]],choice:null}});
  if(x.exchange.tie)fixtures.tie??=x;
  if(x.exchange.anti)fixtures.anti??=x;
  if(!x.exchange.anti&&x.exchange.role==='back'&&x.exchange.options.length>=5)fixtures.back??=x;
  const y=Match.create({seed,series:{opening:0,start:0,orders:[[1,3]],choice:null}});
  if(y.exchange.role==='give'&&y.exchange.options.length>=2)fixtures.give??=y;
  const z=Match.create({seed,series:{opening:0,start:0,orders:[[1,0,3,2]],choice:null}});
  if(!z.exchange.anti&&!z.exchange.role)fixtures.watch??=z;
  if(Object.keys(fixtures).length===6)break;
 }
 for(const name of ['watch','tie','anti','give','back']){
  const stage=fixtures[name];assert(stage,name);
  await put(stage);await page.waitForSelector('.s-tribute');await fit();await shot(name);
  if(name==='back'||name==='anti')await narrow(name);
  await confirm();await click('ledger');await fit();await page.keyboard.press('Escape');
 }
 await put(fixtures.miss);await page.waitForSelector('.m-end');assert.match(await page.locator('.s-summary').innerText(),/未过 A/);assert(await loc('next').count());
 await put(g);await page.waitForSelector('.m-end');assert.match(await page.locator('.m-end h2').innerText(),/过 A/);assert.equal(await loc('next').count(),0);
 await shot('winner');await narrow('winner');await click('ledger');
 assert.equal(await page.locator('.s-record').count(),Series.ledger(g).steps.length);
 await shot('ledger');await narrow('ledger');await page.keyboard.press('Escape');
 await click('new');await click('deal');await page.waitForSelector('#mCards');
 const reset=await saved();assert.equal(reset.L,0);assert.equal(reset.v,1);assert.equal(reset.log.length,0);
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
 console.log('Legacy continuation, exchange, second-deal review, live AI, scorecard, A and reset OK. Slow interval ms',ms);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
