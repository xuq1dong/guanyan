const {chromium}=require('playwright'),assert=require('node:assert/strict');
const host='http://127.0.0.1:18765';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 const errors=[],payloads=[];
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 page.setDefaultTimeout(7500);
 page.on('request',req=>{if(req.url().endsWith('analyze'))payloads.push(req.postDataJSON())});
 const loc=a=>page.locator('[data-a="'+a+'"]');
 const click=a=>loc(a).first().click(),wait=s=>page.waitForSelector(s),text=async s=>page.locator(s).first().innerText();
 const shot=name=>page.screenshot({path:__dirname+'/study-'+name+'.png'});
 await page.goto(host+'/#train/24');await wait('.group');
 await click('drills');await shot('training');await click('filterDrills:bomb');
 assert.equal(await page.locator('.drillgrid button').count(),34);
 await click('filterDrills:partner');assert.equal(await page.locator('.drillgrid button').count(),17);
 await click('filterDrills:all');await click('practice:23');
 await wait('.group');await page.locator('.group').filter({hasText:'三 6 带对 8'}).first().click();
 await wait('.enginebadge');assert.match(await text('.studyhint'),/3.89/);
 await page.locator('.studyhint button').click();await wait('.study-grid');await click('close');
 await click('simulate');await wait('.compareengines');assert.match(await text('.compareengines'),/单 8/);
 await shot('compare');await click('backAI');await wait('.enginebadge');
 await click('reveal');await wait('.actualcue');console.log(await text('.actualcue'));await click('hideReview');await wait('.enginebadge');
 await click('study:move');await wait('.study-grid');
 console.log('pair',await text('.duel-summary'));await shot('desk');
 await page.selectOption('#studyA',{index:1});await page.selectOption('#studyB',{index:0});
 assert((await page.locator('#studyA').inputValue())!==(await page.locator('#studyB').inputValue()));
 await click('study:cards');await shot('cards');
 await click('study:info');assert((await text('#dialog')).includes('8,192'));await click('close');
 await click('drills');await click('filterDrills:review');assert.equal(await page.locator('.drillgrid button').count(),1);
 await click('practice:23');await wait('.group');await page.locator('.group').filter({hasText:'单 8'}).first().click();
 await wait('.enginebadge');await click('random');await wait('.practice-head');assert.equal(await page.locator('.drillgrid button').count(),0);
 await click('filterDrills:all');assert.equal(await page.locator('.drillgrid button.tried').count(),1);
 await click('close');await click('reveal');await wait('[data-a="hideReview"]');await wait('.gridrow.sel');await click('study:move');await wait('.study-grid');await click('close');
 await click('hideReview');await wait('.enginebadge');
 for(const w of [390,320]){
  await page.setViewportSize({width:w,height:820});
  for(const name of ['study:move','study:cards','study:info','drills']){
   if(name==='drills')await click('close');
   await click(name);await wait('#dialog[open]');
   await shot(name.replace(':','-')+'-'+w);
   const layout=await page.locator('#dialog .content').evaluate(e=>[e.scrollWidth,e.clientWidth]);
   assert(layout[0]<=layout[1]+1,'dialog overflow '+name+' '+w+' '+layout);
  }
  await click('close');
 }
 assert(!errors.length,errors.join(','));
 console.log('Training filter, progress, pairwise EV, belief, reveal and mobile checks OK.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
