const chooseMode=require('./nav-test.cjs');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
const host='http://127.0.0.1:18765';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const page=await browser.newPage({viewport:{width:1366,height:850}});
 const errors=[],payloads=[];
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 page.setDefaultTimeout(13000);
 page.on('request',req=>{if(req.url().endsWith('analyze'))payloads.push(req.postDataJSON())});
 const loc=a=>page.locator('[data-a="'+a+'"]');
 const click=a=>loc(a).first().click(),wait=s=>page.waitForSelector(s),text=async s=>page.locator(s).first().innerText();
 const shot=name=>page.screenshot({path:__dirname+'/round-'+name+'.png',fullPage:true});
 await page.goto(host+"/#solver");await wait('.sim-advice');await chooseMode(page,'train');await wait('.group');
 await click('roundMenu');await wait('.roundtopic');await shot('menu');await click('newRound:mixed');await wait('.group');
 await click('stepRound');await wait('.group');
 assert.match(await text('.roundbar'),/1 \/ 10/);
 await shot('first');
 for(let i=0;i<10;i++){
  await wait('.group');assert((await page.locator('.group').count())>=2);
  assert((await text('.roundbar')).includes((i+1)+' / 10'));
  assert.equal(await page.locator('.banner').count(),0);
  assert.equal(await page.locator('.grade').count(),0);
  await click('answer:0');await wait('.enginebadge');
  assert.equal(await page.locator('.roundmeter .ok,.roundmeter .again').count(),i+1);
  if(i===2){
   await page.goto(host+'/#solver');await page.reload();await wait('.sim-advice');await chooseMode(page,'train');await wait('.group');
   await click('roundMenu');await click('resumeRound');
  }else if(i===5){
   await click('reportRound');assert.equal(await page.locator('.attempt').count(),6);
   await click('resumeRound');
  }else await click('stepRound');
 }
 await wait('.attempt');assert.equal(await page.locator('.attempt').count(),10);assert.equal(payloads.length,10);
 assert(payloads.every(p=>!p.h.slice(1).flat().length));await shot('summary');
 await page.setViewportSize({width:390,height:844});await shot('mobsummary');
 await click('repeatRound:0');await wait('.group');assert.equal(await page.locator('.roundbar').count(),0);
 await click('roundMenu');await click('newRound:partner');await wait('.group');await shot('mobquiz');
 await click('answer:0');await wait('.enginebadge');assert.equal(payloads.at(-1).owner,2);
 await click('stepRound');await wait('.group');await page.setViewportSize({width:320,height:820});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'narrow screen overflow');
 await click('library');const dl=page.waitForEvent('download');await click('backup');
 const fp=await (await dl).path(),backup=JSON.parse(fs.readFileSync(fp,'utf8'));
 assert.equal(backup.run.key,'partner');assert.equal(backup.run.done.length,1);
 const second=await browser.newPage({viewport:{width:1366,height:850}});
 second.setDefaultTimeout(7500);second.on('pageerror',err=>errors.push(err.message));
 await second.goto(host+"/#solver");await second.waitForSelector('.sim-advice');
 const press=s=>second.locator('[data-a="'+s+'"]').first().click();
 await press('library');
 const file=async x=>second.setInputFiles('#file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 await file(backup);await second.waitForSelector('[data-a="restoreBackup"]');
 assert.match(await second.locator('#dialog').innerText(),/和一组十题小练/);
 await press('restoreBackup');await second.waitForSelector('[data-a="backup"]');
 await file(backup);await second.waitForSelector('[data-a="restoreBackup"]');
 assert.doesNotMatch(await second.locator('#dialog').innerText(),/和一组十题小练/);
 await press('close');await chooseMode(second,'train');await second.waitForSelector('.group');
 await press('roundMenu');await press('resumeRound');await second.waitForSelector('.roundbar');
 assert.match(await second.locator('.roundbar').innerText(),/对家出牌 · 2 \/ 10/);
 for(const selector of ['#hand','[data-a="history"]'])assert.equal(await second.locator(selector).first().textContent(),await page.locator(selector).first().textContent());
 await second.close();
 assert(!errors.length,errors.join(','));
 console.log('10-question set, delay/revisit, reload, resume, no pre-answer grade, summaries, partner filter and mobile passed');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
