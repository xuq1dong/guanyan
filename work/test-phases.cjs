const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const url='http://127.0.0.1:18765/';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const page=await browser.newPage({viewport:{width:1366,height:900}}),external=[],errors=[],posts=[];
 await page.context().route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin===new URL(url).origin||['data:','blob:'].includes(u.protocol))return route.continue();
  external.push(u.origin);return route.abort();
 });
 page.on('pageerror',err=>{console.error(err.message);errors.push(err.message)});
 page.on('request',req=>{if(req.method()==='POST')posts.push(req.url())});
 page.setDefaultTimeout(16000);
 const act=k=>page.locator('[data-a="topic:'+k+'"]:visible').first(),click=k=>act(k).click();
 const shot=k=>process.argv.includes('--shots')&&page.screenshot({path:__dirname+'/phase-'+k+'.png',fullPage:true});
 const fit=async()=>assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.ph-cards,.ph-group,.tp-tile,.hb-line,.ph-comparison,dialog[open] .content')].every(el=>el.scrollWidth<=el.clientWidth+2)), 'overflow '+page.viewportSize().width);
 const sizes=async(name)=>{
  for(const width of [1180,969,820,660,390,320,1366]){
   await page.setViewportSize({width,height:900});await fit();
   if(width===390&&name)await shot(name+'390');
  }
  if(name)await shot(name);
 };
 const saved=k=>page.evaluate(k=>load(k,null),k);
 const answer=async(selector)=>{
  const move=await page.evaluate(selector);
  for(const j of move.indices)await click('pick:'+j);
  await click('answer:'+move.id);
  await page.waitForSelector('.hb-compare');
  await page.waitForFunction(()=>!document.querySelector('#phPending'),{},{timeout:45000});
  assert.equal(await page.locator('.hb-line').count(),4);
  assert(!/undefined|NaN|Infinity/.test(await page.innerText('#topicReview')));
  return move.id;
 };
 const choose=(x,id)=>{
  const h=E.order(x.p.h[0],x.p.L);
  return {id,indices:x.moves[id].c.map(c=>{const j=h.indexOf(c);h[j]=-1;return j})};
 };
 await page.goto(url+'#topics/start');
 await page.waitForSelector('.tp-opening');
 assert.equal(await page.locator('.tp-tile').count(),2);
 await page.evaluate(()=>{
  const ref=topicBank.clash[0],id=ref[0];
  keep('topic1',{clash:{history:{[id]:{picked:0,tries:2}},run:{ids:[id],done:[0],at:1}}});
 });
 const previous=(await saved('topic1')).clash;
 await page.reload();await page.waitForSelector('.tp-opening');
 await click('stage:all');await sizes('home');
 await click('stage:start');await click('start:opening');await page.waitForSelector('#topicHand');
 assert.equal(await page.locator('#topicHand button').count(),27);
 await sizes('opening');
 await page.locator('#phOptions .ph-group:enabled').first().click();
 assert(await page.locator('#topicHand .chosen').count());assert.equal(await page.locator('#topicReview').count(),0);
 await click('clear');assert.equal(await page.locator('#topicHand .chosen').count(),0);
 await page.addScriptTag({content:'window.testSelect='+choose.toString()});
 const arbitrary=await answer(()=>window.testSelect(topicItem,topicItem.moves.findIndex((m,i)=>!m.b&&m.c.length>=2&&!topicItem.ref[7].some(r=>r[0]===i))));
 const result=await page.evaluate(()=>topicItem.extra);assert.equal(result[0],arbitrary);
 assert.equal(await page.locator('#topicHand .p-used').count(),await page.evaluate(()=>topicItem.moves[topicState.opening.run.done[0]].c.length));
 assert(!await page.locator('.hb-real').count());
 assert.equal(await page.locator('.ph-comparison>div').count(),await page.evaluate(()=>new Set([topicItem.extra[0],topicItem.human,topicItem.ref[4],topicItem.ref[5]]).size+1));
 await sizes('review');
 const initial=await saved('topic1');
 await click('phaseTry');await page.waitForSelector('.ph-try');
 await click('phaseCancel');assert.deepEqual(await saved('topic1'),initial);
 await click('phaseTry');
 await answer(()=>window.testSelect(topicItem,topicItem.ref[5]));
 await page.waitForSelector('.ph-trial',{timeout:45000});await sizes('compare');
 assert(await page.evaluate(()=>!topicItem.trialMode&&document.querySelector('.ph-trial').innerText.includes('首答')));
 assert.deepEqual(await saved('topic1'),initial);
 await click('phaseStory');await fit();assert(await page.locator('.pr-past .pr-line').count());await page.keyboard.press('Escape');
 if((await act('phasePin').innerText()).includes('加入'))await click('phasePin');
 const book=await saved('topic1');assert.deepEqual(book.clash,previous);
 await page.reload();await page.waitForSelector('#topicReview');
 await page.waitForFunction(()=>!document.querySelector('#phPending'),{},{timeout:45000});
 assert.deepEqual(await page.evaluate(()=>topicItem.extra),result);
 await click('next');await page.waitForSelector('#topicHand');
 await page.addScriptTag({content:'window.testSelect='+choose.toString()});
 for(let i=1;i<10;i++){
  await answer(()=>window.testSelect(topicItem,topicItem.human));await click('next');
 }
 await page.waitForSelector('.tp-record');assert.equal(await page.locator('.tp-record').count(),10);
 await sizes('report');await click('look:1');await click('report');
 await click('redo:opening');assert.equal(await page.locator('#topicReview').count(),0);
 await click('home');await click('stage:start');await click('start:reserve');
 await page.waitForSelector('#topicHand');await sizes();
 await answer(()=>window.testSelect(topicItem,topicItem.ref[4]));
 await click('home');await click('stage:mid');await click('start:tempo');
 await page.waitForSelector('#topicHand');await sizes('tempo');
 await answer(()=>window.testSelect(topicItem,topicItem.human));
 await click('home');await click('start:signals');await page.waitForSelector('#topicHand');await sizes('signals');
 assert(await page.locator('.ph-sequence>span').count()>0);
 await click('past');assert(await page.locator('.pr-line').count());await page.keyboard.press('Escape');
 await answer(()=>window.testSelect(topicItem,topicItem.moves.findIndex(m=>!m.c.length)));await sizes('partner');
 const beforeTry=await saved('topic1');
 await click('phaseTry');await click('phaseGroup:0');
 await page.locator('#topicChoices .primary').first().click();await page.waitForSelector('.ph-trial',{timeout:45000});
 assert.deepEqual(await saved('topic1'),beforeTry);
 await click('home');await click('stage:end');assert.equal(await page.locator('.tp-tile').count(),4);
 assert.deepEqual((await saved('topic1')).clash,previous);
 assert.deepEqual(posts,[]);assert.deepEqual(external,[]);
 await click('leave');await page.locator('[data-a="library"]:visible').first().click();
 const dl=page.waitForEvent('download');await page.locator('[data-a="backup"]').click();
 const backup=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
 assert.deepEqual(backup.topics,await saved('topic1'));
 await page.evaluate(()=>localStorage.removeItem('gy1.topic1'));
 await page.setInputFiles('#file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await page.locator('[data-a="restoreBackup"]').click();await page.waitForSelector('[data-a="backup"]');
 assert.deepEqual(await saved('topic1'),backup.topics);assert.deepEqual(errors,[]);
 console.log('Offline draw, 27 cards, declaration and paired worker, resume, 10 hands, report, redo, all four topics, source, legacy and new progress OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
