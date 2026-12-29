const chooseMode=require('./nav-test.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('fs');
const url='http://127.0.0.1:18765/';
(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}});
 page.setDefaultTimeout(7500);
 let errors=[],requests=[];
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))});
 page.on('request',req=>{if(req.url().endsWith('analyze'))requests.push(req.postDataJSON())});
 const loc=a=>page.locator('[data-a="'+a+'"]');
 const click=a=>loc(a).first().click(), wait=async s=>await page.waitForSelector(s),text=async s=>await page.locator(s).first().innerText();
 const waitR=async()=>await wait('.gridrow.sel'),shot=async name=>await page.screenshot({path:__dirname+'/ai-'+name+'.png',fullPage:true});
 const size=async (width,height=814)=>{await page.setViewportSize({width,height});await page.waitForTimeout(100);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)};
 await page.goto(url+"#solver");await waitR();
 await shot('home');assert.equal(requests.length,0);assert.equal(await page.inputValue('#engine'),'sim');assert.match(await text('.sim-advice'),/guandan-rl/);
 await click('tryModel');await wait('.enginebadge');assert.match(await text('.meta'),/仅网络估值/);
 await shot('desk');console.log((await text('#right')).slice(0,300));assert.equal(await text('.enginebadge'),'guandan-rl');
 await click('row:1');await click('details');await click('close');
 await click('pick:0');await click('pick:1');await click('pin');await waitR();
 assert.match(await text('.sel'),/对 A/);await click('simulate');await waitR();
 assert.match(await text('.meta'),/500/);await click('trace');await click('close');
 await page.selectOption('#engine','rl');await waitR();assert.equal(await text('.enginebadge'),'guandan-rl');
 await chooseMode(page,'train');await wait('.group');await click('drills');await click('practice:0');await wait('.group');
 assert(!await page.locator('.banner').count());
 await shot('train');await click('history');await wait('.logrow');await shot('history');await click('close');
 await click('answer:0');await waitR();
 console.log((await text('#right')).slice(0,270));assert.match(await text('.meta'),/公开牌谱/);
 assert(requests.at(-1).replay.moves.length>0&&requests.at(-1).h.slice(1).flat().length===0);
 await shot('grade');
 const gradeText=await text('.grade'),oldRows=await text('.compare'),requestsAtReveal=requests.length;
 await click('reveal');await wait('[data-a="hideReview"]');await waitR();
 assert.match(await text('.meta'),/穷举/);assert.match(await text('.reviewtext'),/AI 首选/);
 assert.equal(requestsAtReveal,requests.length);
 await shot('reveal');await click('trace');await wait('.logrow');await click('close');
 await click('hideReview');await wait('.enginebadge');assert.equal(await text('.grade'),gradeText);assert.equal(await text('.compare'),oldRows);
 await click('random');await wait('.group');assert.match(await text('#right'),/002/);
 await click('answer:0');await waitR();await click('use');await waitR();
 await click('save');await page.fill('#name','AI试题');await click('saveok');await click('library');await click('open:0');await waitR();
 assert.match(await text('.meta'),/公开牌谱/);
 const n=requests.length;
 await click('examples');await click('case:1');await waitR();
 assert.match(await text('.meta'),/穷举/);await shot('exact');await click('trace');await wait('.logrow');await click('close');
 await chooseMode(page,'train');await wait('.group');await click('answer:0');await waitR();assert.match(await text('.meta'),/穷举/);assert.equal(n,requests.length);
 await chooseMode(page,'solver');await waitR();await click('examples');await click('case:0');await waitR();
 await click('edit:4');await page.selectOption('#editBank','1');await click('apply');await waitR();await click('tryModel');await wait('.enginebadge');assert.equal(requests.at(-1).bank,1);
 console.log('Solver, training, history, pins, storage, bank and exact routing passed.');
 await click('new');for(const c of [0,2,11,11,42])await click('add:'+c);
 await click('zone:1');await page.fill('#leftnum','3');await click('add:4');
 await click('zone:2');await page.fill('#leftnum','4');
 await click('zone:3');await page.fill('#leftnum','5');
 await click('zone:4');await click('add:3');await click('add:1');await click('apply');await waitR();
 await click('tryModel');await wait('.enginebadge');
 console.log('constrained',(await text('#right')).slice(0,230));assert.match(await text('.meta'),/48 副/);
 await click('edit:1');await page.fill('#leftnum','7');await click('apply');await waitR();assert.match(await text('.sim-advice'),/录入完整牌谱/);
 await chooseMode(page,'arrange');await wait('.group');await page.selectOption('#style','power');await wait('.group');await click('group:0');await waitR();
 console.log('27 cards',(await text('.meta')).slice(0,120));
 await chooseMode(page,'train');await wait('.group');
 if(await loc('allOptions').count()){
  await click('allOptions');assert((await page.locator('.group').count())>12);
 }
 await click('answer:0');await waitR();assert.equal(await text('.enginebadge'),'guandan-rl');
 await chooseMode(page,'solver');await waitR();
 await click('examples');await click('case:0');await waitR();
 await page.route('**/api/analyze',route=>route.abort());await click('tryModel');await waitR();assert.match(await text('.fallback'),/掼研模拟/);await shot('fallback');
 await page.unroute('**/api/analyze');await click('analyze');await waitR();await wait('.enginebadge');
 for(const w of [1024,961,840,768,520,430,390,360,320]){
  await size(w);if([390,961,320].includes(w))await shot('view'+w);
 }
 await size(390);await click('edit:4');await shot('editor');await click('close');
 await chooseMode(page,'train');await wait('.group');await click('drills');await click('practice:23');await wait('.group');await shot('drillMobile');
 assert(!errors.length,errors.join(';'));
 console.log('Fallback, arrangement and width checks passed.');
}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
