const chooseMode=require('./nav-test.cjs');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {E,Match}=require('./match-audit.cjs'),fs=require('fs');
const url='http://127.0.0.1:18765/';
function snap(seed){
 const g=Match.create({seed,first:seed%4,L:seed%13,bank:seed%2});
 while(g.board.turn!==-1)Match.step(g,Match.rule(g));
 return Match.snapshot(g);
}
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:1366,height:900},acceptDownloads:true});
 page.setDefaultTimeout(7500);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const click=key=>page.locator('[data-a="'+key+'"]').first().click();
 const saved=key=>page.evaluate(k=>JSON.parse(localStorage.getItem('gy1.'+k)),key);
 const shot=name=>page.screenshot({path:__dirname+'/rv-'+name+'.png'});
 const done=()=>page.waitForFunction(()=>document.querySelector('#prSummary')?.innerText.includes('已看完'),{},{timeout:130000});
 await page.goto(url+'#review/demo');await page.waitForSelector('#prList');
 assert.match(await page.locator('.pr-heading h1').innerText(),/示例/);
 await done();assert.equal(await saved('post1'),null);assert.equal(await saved('field1'),null);
 assert.match(await page.locator('.pr-topline b').innerText(),/11/);
 assert.match(await page.locator('.pr-explain h2').innerText(),/单 5/);
 await shot('demo');
 const initial=await saved('match1');
 await click('post:back');await page.waitForSelector('#mCards');assert.deepEqual(await saved('match1'),initial);
 await click('post:archive');assert.equal(await page.locator('.post-record').count(),0);
 await click('post:demo');await done();
 await chooseMode(page,'solver');await page.waitForSelector('.sim-advice');await click('library');
 const dl=page.waitForEvent('download');await click('backup');
 const raw=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
 const rows=Array.from({length:21},(_,i)=>({at:1000000000+i,data:snap(5521+i)}));
 const file=async completed=>page.setInputFiles('#file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...raw,completed}))});
 const merge=async completed=>{await file(completed);await page.waitForSelector('[data-a="restoreBackup"]');await click('restoreBackup');await page.waitForSelector('[data-a="backup"]')};
 await merge(rows.slice(0,20));assert.equal((await saved('post1')).length,20);
 await merge(rows.slice(0,2));assert.equal((await saved('post1')).length,20);
 await merge(rows.slice(-1));assert.deepEqual((await saved('post1')).map(x=>x.at),rows.slice(1).reverse().map(x=>x.at));
 const old=await saved('post1');
 await file([{at:5555,data:initial}]);await page.waitForSelector('#toast.show');
 assert.deepEqual(await saved('post1'),old);
 await page.route('**/api/**',route=>route.abort());await page.goto(url+'#review');
 await page.waitForSelector('#prList');await done();
 assert(await page.locator('[data-a="post:retry"]').count());
 const methods=await page.evaluate(()=>post.list.map(x=>x.answer.method||x.answer.kind));
 assert(methods.every(k=>k==='forced'||k==='rules'));
 await page.unroute('**/api/**');await click('post:retry');await done();
 assert.equal(await page.locator('[data-a="post:retry"]').count(),0);
 await click('post:archive');assert.equal(await page.locator('.post-record').count(),20);
 await click('post:open:1');await click('post:back');await page.waitForSelector('#mCards');
 assert.deepEqual(await saved('match1'),initial);
 assert.deepEqual(errors,[]);console.log('Demo isolation, imported games, cap, duplicate, reject unfinished, rule-only, retry and cancel OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
