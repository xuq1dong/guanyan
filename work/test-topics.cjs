const chooseMode=require('./nav-test.cjs');
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const url='http://127.0.0.1:18765/';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const p=await browser.newPage({viewport:{width:1320,height:860}}),bad=[],traffic=[];
 await p.context().route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin===new URL(url).origin||['data:','blob:'].includes(u.protocol))return route.continue();
  traffic.push(u.origin);return route.abort();
 });
 p.on('pageerror',e=>{bad.push(e.message);console.error(String(e))});
 p.on('request',r=>{if(r.method()==='POST')traffic.push(r.url())});
 p.setDefaultTimeout(7000);
 const act=s=>p.locator('[data-a="'+s+'"]:visible').first(),click=s=>act(s).click();
 const fit=async()=>assert(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open] .content,#topics .tp-hand,#topics .hb-line')].every(e=>e.scrollWidth<=e.clientWidth+1)),'overflow '+p.viewportSize().width);
 async function sizes(){for(const width of [1100,870,651,390,320,1320]){await p.setViewportSize({width,height:860});await fit()}}
 const saved=k=>p.evaluate(k=>load(k,null),k),shot=key=>p.screenshot({path:__dirname+'/topic-'+key+'.png',fullPage:true});
 await p.goto(url+'#topics');await p.waitForSelector('.tp-tile');
 assert.equal(await p.locator('.tp-tile').count(),8);await sizes();await shot('home');
 await click('topic:help');await fit();await click('close');
 await p.selectOption('#topicLength','20');await click('topic:start:bomb');
 await p.waitForSelector('#topicHand');await sizes();await shot('blind');
 assert(!await p.locator('.hb-line').count());
 const id=await p.evaluate(()=>topicItem.ref[0]);
 await click('topic:past');await fit();await click('close');
 assert.equal(await p.locator('#topicChoices [data-a^="topic:answer:"]').innerText(),'过牌');
 await p.locator('#topicChoices [data-a^="topic:answer:"]').click();
 await p.waitForSelector('#topicReview');await sizes();await shot('answered');
 assert.equal(await p.locator('.hb-line').count(),4);
 await click('topic:trace');assert.equal(await p.locator('.tp-path').count(),2);await fit();await click('close');
 await p.reload();await p.waitForSelector('#topicReview');assert.equal(await p.evaluate(()=>topicItem.ref[0]),id);
 await click('topic:next');await p.reload();await p.waitForSelector('#topicHand');
 assert.equal(await p.evaluate(()=>topicItem.i),1);assert.notEqual(await p.evaluate(()=>topicItem.ref[0]),id);
 const v=await p.evaluate(()=>{const {moves,p}=topicItem,h=E.order(p.h[0],p.L);return moves.find(m=>m.b).c.map(c=>{const i=h.indexOf(c);h[i]=-1;return i})});
 for(const j of v)await click('topic:pick:'+j);
 await p.locator('#topicChoices .primary').first().click();
 assert.equal((await saved('topic1')).bomb.run.done.length,2);
 await click('topic:home');await click('topic:resume:bomb');await p.waitForSelector('#topicReview');
 await click('topic:home');await p.selectOption('#topicLength','10');
 await click('topic:start:team');
 for(let j=0;j<10;j++){
  await p.locator('.tp-option').first().click();await p.waitForSelector('#topicReview');await click('topic:next');
 }
 await p.waitForSelector('.tp-record');assert.equal(await p.locator('.tp-record').count(),10);await sizes();
 await click('topic:look:0');await p.waitForSelector('#topicReview');await click('topic:report');
 assert.equal((await saved('topic1')).team.run.done.length,10);
 await click('topic:home');
 const all=await p.evaluate(()=>{
  let total=0,options=0;
  for(const [k,rows] of Object.entries(topicBank))if(!isPhase(k))for(const ref of rows){
   topicKind=k;const x={...topicSpot(ref),ref,i:0};
   topicState[k]={history:{},run:{at:0,ids:[ref[0]],done:[]}};
   for(let j=0;j<x.moves.length;j++){
    const html=topicReview(x,j);
    if(/undefined|NaN|Infinity/.test(html))throw Error(ref[0]+' invalid explanation');
    options++;
   }
   total++;
  }
  return {total,options};
 });
 console.log('All combinations rendered',all);assert.equal(all.total,400);
 await p.reload();await p.waitForSelector('.tp-tile');
 await click('topic:start:clash');await p.locator('.tp-option').first().click();await p.waitForSelector('#topicReview');
 await click('topic:home');await click('topic:start:swing');await p.waitForSelector('#topicHand');await click('topic:home');
 await click('topic:resume:swing');
 const loss=await p.evaluate(()=>topicItem.ref[6].indexOf(Math.min(...topicItem.ref[6])));
 const redoId=await p.evaluate(()=>topicItem.ref[0]);
 await click('topic:answer:'+loss);await click('topic:home');await click('topic:redo:swing');
 await click('topic:replaceRedo:swing');
 assert.equal(await p.evaluate(()=>topicItem.ref[0]),redoId);
 assert.equal(await p.locator('.hb-line').count(),0);
 await click('topic:answer:'+await p.evaluate(()=>topicItem.ref[6].indexOf(Math.max(...topicItem.ref[6]))));
 await click('topic:next');await click('topic:home');assert.equal(await act('topic:redo:swing').count(),0);
 await click('topic:start:clash');await click('close');
 assert(await p.evaluate(()=>{try{topicValidate({clash:{history:{bad:{tries:1,picked:2}}}});return false}catch{return true}}));
 const state=await saved('topic1');assert.equal(state.bomb.run.ids.length,20);
 assert.deepEqual(traffic,[]);
 await click('topic:leave');await p.waitForSelector('#title');
 await chooseMode(p,'train');await click('topic:home');await click('topic:leave');
 const dl=p.waitForEvent('download');await click('library');await click('backup');
 const file=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));assert.deepEqual(file.topics,state);
 await p.evaluate(()=>localStorage.removeItem('gy1.topic1'));
 await p.setInputFiles('#file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
 await click('restoreBackup');await p.waitForSelector('[data-a="backup"]');assert.deepEqual(await saved('topic1'),state);await click('close');
 await chooseMode(p,'play');const g=await saved('match1');await click('topic:home');await click('topic:leave');
 await p.waitForSelector('#arena:visible');assert.deepEqual(await saved('match1'),g);assert.deepEqual(bad,[]);
 console.log('Topics offline, layout, selection, history, queue, reports, merge, and match return OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
