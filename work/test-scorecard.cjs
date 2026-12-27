const {chromium}=require('playwright'),assert=require('node:assert/strict');
const host='http://127.0.0.1:18765';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const page=await browser.newPage({viewport:{width:1366,height:850}});
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 page.setDefaultTimeout(7500);
 const loc=a=>page.locator('[data-a="'+a+'"]');
 const click=a=>loc(a).first().click(),wait=s=>page.waitForSelector(s),text=async s=>page.locator(s).first().innerText();
 const shot=name=>page.screenshot({path:__dirname+'/score-'+name+'.png'});
 await page.goto(host+'/#train/29');await wait('.group');
 await click('drills');await click('scorecard:1');assert.match(await text('#dialog'),/计入比较 0 题/);
 await click('close');
 await page.locator('.group').filter({hasNotText:'大王'}).first().click();await wait('.enginebadge');
 assert.match(await text('.grade'),/所有分牌/);
 await click('drills');assert.match(await text('.practice-head'),/待复盘 0 题/);
 await click('practice:23');await wait('.group');
 await page.locator('.group').filter({hasText:'三 6 带对 8'}).first().click();await wait('.enginebadge');
 await click('drills');await click('scorecard:1');await wait('.scoregrid');
 assert.match(await text('#dialog'),/已练 2 \/ 200/);assert.match(await text('#dialog'),/计入比较 1 题/);
 assert.match(await text('#dialog'),/已排除 1 道/);assert.match(await text('.scorepair'),/3.89/);
 await shot('desk');
 for(const width of [390,320]){
   await page.setViewportSize({width,height:844});await click('scorecard:0');
   assert.match(await text('.scorepair'),/1.667/);await shot('mobile'+width);
   const layout=await page.locator('#dialog .content').evaluate(e=>[e.scrollWidth,e.clientWidth]);
   assert(layout[0]<=layout[1]+1,'dialog overflow '+width+' '+layout);
   await click('scorecard:1');
 }
 await click('scoreRedo:23');await wait('.group');assert.equal(await loc('reveal').count(),0);
 await page.locator('.group').filter({hasText:'单 8'}).first().click();await wait('.enginebadge');
 await click('drills');await click('scorecard:1');
 assert.match(await text('.scorepair'),/0\.000/);assert.equal(await page.locator('.scoreitem').count(),0);
 assert(!errors.length,errors.join(','));
 console.log('No false mistake in #029, two estimates for #024, aggregate report and retraining verified');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
