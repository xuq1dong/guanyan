const chooseMode=require('./nav-test.cjs');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {E,Match}=require('./match-audit.cjs'),fs=require('fs');
const url='http://127.0.0.1:18765/';
function gameData(seed,L){
 const g=Match.create({seed,L});
 while(g.board.turn!==-1)Match.step(g,Match.rule(g));
 return Match.snapshot(g);
}
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const errors=[],reqs=[],bad=[];
 const page=await browser.newPage({viewport:{width:1366,height:900},acceptDownloads:true});
 page.setDefaultTimeout(7500);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('response',r=>{if(r.status()>=400){bad.push(r.url()+' '+r.status());console.error('response',bad.at(-1))}});
 page.on('request',r=>{if(r.method()==='POST')reqs.push(r.postDataJSON())});
 const action=k=>page.locator('[data-a="post:'+k+'"]').first(),click=k=>action(k).click();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gy1.match1')));
 const shot=name=>page.screenshot({path:__dirname+'/rv-'+name+'.png'});
 const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+page.viewportSize().width);
 const data=gameData(200,3);
 const turns=data.log.flatMap((e,i)=>e[0]===0?[i]:[]);
 await page.goto(url+'#play');await page.waitForSelector('#mCards button');
 assert.equal(await action('current').count(),0);
 await page.evaluate(d=>localStorage.setItem('gy1.match1',JSON.stringify(d)),data);await page.reload();await page.waitForSelector('.m-end');
 await shot('end');
 await click('current');await page.waitForSelector('#prList');
 assert.equal(await page.locator('.pr-row').count(),turns.length);
 await shot('loading');
 const start=Date.now();
 await page.waitForFunction(()=>document.querySelector('#prSummary')?.innerText.includes('已看完'),{},{timeout:130000});
 console.log('Elapsed ms',Date.now()-start,'requests',reqs.length,await page.locator('#prSummary').innerText());
 await shot('overview');await fit();
 assert.equal(bad.length,0);
 assert.equal(await action('retry').count(),0);
 assert(await action('key').count());await click('key');await shot('key');await fit();
 assert(await page.locator('.pr-why p').count()>0);assert.equal(await page.locator('.pr-side').count(),2);
 const testState=await page.evaluate(()=>({info:post.list.map(x=>[x.t,x.legal,x.answer.kind,x.answer.method,x.answer.diff]),index:post.index}));
 console.log('Choices',JSON.stringify(testState));
 const before=await saved();
 for(const req of reqs){
  const t=req.replay?.moves.length||0;
  assert(turns.includes(t));assert.deepEqual(req.replay?.moves||[],data.log.slice(0,t));
  const g=Match.create(data);for(const row of data.log.slice(0,t))Match.step(g,row);
  assert.deepEqual(req,JSON.parse(JSON.stringify(Match.request(g,req.seed))));
  assert.notEqual(req.seed,data.seed);assert.deepEqual(req.h.slice(1),[[],[],[]]);
 }
 await click('filter:forced');
 assert.equal(await page.locator('.pr-side').count(),0);assert.match(await page.locator('#prDetail').innerText(),/只有|只能/);
 await click('filter:all');
 for(let i=0;i<turns.length;i++){
  await click('jump:'+i);
  assert.equal(await page.locator('.pr-cards .p-used').count(),data.log[turns[i]][3].length);
  assert.equal(await page.locator('.pr-cards .card').count(),27-data.log.slice(0,turns[i]).reduce((n,e)=>n+(e[0]?0:e[3].length),0));
  assert.match(await page.locator('.pr-topline b').innerText(),new RegExp('第 '+(i+1)+' 手'));
 }
 await click('past');assert.equal(await page.locator('.pr-line').count(),turns.at(-1));await page.keyboard.press('Escape');
 const end=testState.info.findIndex(e=>e[3]==='study');assert(end>=0);
 await click('jump:'+end);const prior=await page.locator('.pr-explain h2').innerText();
 await click('reveal');await page.waitForFunction(()=>document.querySelector('#prExact')?.innerText.includes('最优应对')&&!document.querySelector('#prExact')?.innerText.includes('正在'));
 assert.equal(await page.locator('.pr-explain h2').innerText(),prior);
 await page.locator('#prExact').scrollIntoViewIfNeeded();await shot('reveal');
 await click('hide');await click('key');await page.evaluate(()=>scrollTo(0,0));
 for(const w of [961,850,651,390,320]){
  await page.setViewportSize({width:w,height:820});await fit();
  if(w<400)await shot('mobile'+w);
 }
 await page.setViewportSize({width:1366,height:900});
 await click('explain');await page.keyboard.press('Escape');
 await click('back');await page.waitForSelector('.m-end');
 assert.deepEqual(await saved(),before);
 await page.locator('[data-a="match:new"]').first().click();await page.locator('[data-a="match:deal"]').click();await page.waitForSelector('#mCards');
 const newer=await saved();assert.equal(newer.log.length,0);
 await click('archive');await click('open:0');await page.waitForSelector('#prList');
 assert.equal(await page.locator('.pr-row').count(),turns.length);await click('back');await page.waitForSelector('#mCards');
 assert.deepEqual(await saved(),newer);
 await page.goto(url+'#review');await page.waitForSelector('#prList');
 await chooseMode(page,'solver');await page.waitForSelector('.sim-advice');
 await page.locator('[data-a="library"]').click();const dl=page.waitForEvent('download');await page.locator('[data-a="backup"]').click();
 const raw=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));assert.deepEqual(raw.completed[0].data,data);
 assert.deepEqual(errors,[]);console.log('Completed-deal review and archive OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
