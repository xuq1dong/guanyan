const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
const {E,Match,rankKey}=require('./match-audit.cjs'),{P}=require('./post-audit.cjs');
const url='http://127.0.0.1:18765/';
function snap(seed){
 const g=Match.create({seed,L:3,first:seed%4});
 while(g.board.turn!==-1)Match.step(g,Match.rule(g));
 return Match.snapshot(g);
}
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const errors=[],outside=[],requests=[];
 const page=await browser.newPage({viewport:{width:1366,height:900},acceptDownloads:true});
 await page.context().route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin===new URL(url).origin||['data:','blob:'].includes(u.protocol)){
   if(route.request().method()==='POST')requests.push(route.request().postDataJSON());
   return route.continue();
  }
  outside.push(u.origin);return route.abort();
 });
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const loc=k=>page.locator('[data-a="'+k+'"]:visible').first(),click=async k=>await (await page.locator('#dialog[open]').count()?page.locator('#dialog [data-a="'+k+'"]').first():loc(k)).click();
 const saved=key=>page.evaluate(k=>JSON.parse(localStorage.getItem('gy1.'+k)),key);
 const shot=name=>page.screenshot({path:__dirname+'/field-'+name+'.png'});
 const fit=async()=>assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open] .content')].every(x=>x.scrollWidth<=x.clientWidth+1)),'overflow '+page.viewportSize().width);
 const first=snap(200),second=snap(201);
 await page.goto(url+'#play');await page.waitForSelector('#mCards button');
 await page.evaluate(([d,older])=>{
  keep('match1',d);keep('post1',[{at:Date.now()-1000000,data:older}]);keep('playSpeed',75);
 },[first,second]);
 await page.reload();await page.waitForSelector('.m-end');
 await page.waitForFunction(()=>fieldRead().filter(x=>x.complete).length===2,{},{timeout:190000});
 await page.waitForFunction(()=>!fieldWorker);
 const bank=await saved('field1');
 for(const d of bank){
  const list=P.timeline(d.data).filter(x=>x.legal>1);
  assert.deepEqual(d.rows.map(x=>x.t),list.map(x=>x.t));assert.equal(d.complete,true);
 }
 const state=()=>page.evaluate(()=>{
  const p=fieldPlan(0);
  return {all:p.all.length,misses:p.misses.length,pending:p.pending.length,theme:p.target.id,games:p.target.games,keys:p.pending.map(x=>x.key)};
 });
 const before=await state();
 console.log('Auto-saved games',bank.length,'decisions',before.all,'pending',before.pending,'target',before.theme,'games',before.games);
 assert(before.pending>=3);assert(before.games>=2);
 assert.equal(await saved('mistakes'),null);
 assert.deepEqual(await saved('match1'),first);
 await click('post:current');await page.waitForSelector('#prField button');
 await click('post:key');await page.waitForSelector('#prDetail [data-a^="field:retry"]');
 await shot('review');assert.deepEqual(await state(),before);
 await click('mistakes');await page.waitForSelector('#fieldBook');await fit();await shot('book');
 await page.setViewportSize({width:320,height:820});await fit();await shot('book320');
 await click('journal:0');await fit();await shot('profile320');
 await page.setViewportSize({width:1366,height:900});await fit();await shot('profile');
 assert.match(await page.locator('.field-panel').innerText(),/2 副/);
 await page.locator('#dialog [data-a="mistakes"]').click();
 const id=before.keys[0];
 const spot=await page.evaluate(key=>{
  const entry=fieldFind(key),x=fieldQuestion(entry),ref=fieldRef(entry,x.top);
  return {p:x.p,t:x.t,i:x.i,ref:E.key(ref),mine:E.key(x.m),data:entry.d.data};
 },id);
 const answer=async correct=>{
  await page.waitForSelector('#right button.group');
  const j=await page.evaluate(ok=>{
   const e=fieldFind(fieldRetry),x=fieldQuestion(e);
   return trial.findIndex(m=>E.key(m)===E.key(ok?fieldRef(e,x.top):x.m));
  },correct);
  assert(j>=0&&j<12,'answer missing');
  await click('answer:'+j);
  await page.waitForSelector('.field-note p');
 };
 await click('field:retry:'+id);await page.waitForSelector('#right button.group');
 assert.equal(await page.locator('.field-note p').count(),0);
 assert.deepEqual(await page.evaluate(()=>[pos.h,pos.publicLog||[],pos.n,pos.out,pos.table,pos.dead,pos.owner,pos.L,pos.bank]),
  [spot.p.h,spot.data.log.slice(0,spot.t),spot.p.n,spot.p.out,spot.p.table,spot.p.dead,spot.p.owner,spot.p.L,spot.p.bank]);
 await shot('blind');await answer(false);await shot('answer');
 assert.equal((await state()).pending,before.pending);
 assert.equal(await saved('mistakes'),null);
 await click('mistakes');await click('field:retry:'+id);await answer(true);
 assert.equal((await state()).pending,before.pending-1);
 await click('mistakes');await click('field:book:1');
 assert.match(await page.locator('#fieldBook .field-line').first().innerText(),/已练 2 次/);
 await click('field:review:'+id);await page.waitForSelector('#prDetail');
 assert.equal(await page.evaluate(()=>post.index),spot.i);
 await click('post:back');await click('match:new');await click('match:deal');await page.waitForSelector('#mCards');
 const real=await saved('match1'),archive=await saved('post1');
 assert.equal(real.log.length,0);
 await click('hub:home');await click('go:mistakes');await click('field:book:1');
 await click('field:branch:'+id);
 assert.equal(await page.locator('#workspace:visible, #home:visible').count(),0);
 const start=Match.create(spot.data);
 for(const row of spot.data.log.slice(0,spot.t))Match.step(start,row);
 assert.deepEqual(await page.evaluate(()=>game.board),JSON.parse(JSON.stringify(start.board)));
 await shot('branch');await fit();
 let played=0;
 while(played<110){
  await page.waitForFunction(()=>game.board.turn<=0,{},{timeout:30000});
  const g=Match.resume(await page.evaluate(()=>Match.snapshot(game)));
  if(g.board.turn===-1)break;
  const move=played?Match.rule(g):spot.data.log[spot.t];
  if(!move[1])await click('match:pass');
  else{
   const hand=E.order(g.board.h[0],g.L);
   for(const c of move[3]){
    const i=hand.indexOf(c);assert(i>=0);hand[i]=-1;await page.locator('#mCards button').nth(i).click();
   }
   const opts=E.identify(move[3],g.L,g.board.top);
   if(opts.length>1)await page.selectOption('#mChoice',String(opts.findIndex(m=>JSON.stringify(rankKey(m,g.L))===JSON.stringify(move.slice(1)))));
   await click('match:play');
  }
  played++;
 }
 assert(played&&played<110);
 assert.deepEqual(await saved('match1'),real);assert.deepEqual(await saved('post1'),archive);
 assert.equal((await state()).all,before.all);
 await click('field:back');await click('journal:0');
 if(before.theme==='missed')assert(await page.evaluate(()=>fieldMix(fieldPlan(0).target).every(i=>typeof i==='string'||[1,3].includes(choicesIndex[i][3]))));
 await page.locator('.field-panel .primary').click();
 await page.waitForSelector('.roundbar');
 const roundData=await saved('run2');
 const personal=roundData.ids.filter(x=>typeof x==='string');
 assert.equal(roundData.ids.length,10);assert(personal.length>0);
 assert.equal(new Set(personal.map(x=>x.split('-').slice(0,-1).join('-'))).size,personal.length);
 assert(await page.evaluate(()=>round.ids.filter(x=>Number.isInteger(x)).every(i=>topics.find(t=>t[0]===round.key)[2](choicesIndex[i]))));
 await answer(true);assert.equal((await saved('run2')).done.length,1);
 await click('library');const dl=page.waitForEvent('download');await click('backup');
 const raw=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
 assert.deepEqual(raw.field,await saved('field1'));
 await page.evaluate(()=>localStorage.clear());await page.goto(url+'#train/24');await page.reload();await page.waitForSelector('.group');
 await click('library');
 const file=async data=>page.setInputFiles('#file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 const bad=structuredClone(raw);bad.field[0].rows[0].ref=[1,7,[90]];
 await file(bad);await page.waitForSelector('#toast.show');assert.equal(await saved('field1'),null);
 for(let i=0;i<2;i++){await file(raw);await click('restoreBackup');await page.waitForSelector('[data-a="backup"]')}
 assert.deepEqual(await saved('field1'),raw.field);
 await click('close');await click('roundMenu');await click('resumeRound');
 for(let i=1;i<10;i++){
  await page.waitForSelector('#right button.group');
  if(typeof roundData.ids[i]==='string')await answer(true);
  else {await click('answer:0');await page.waitForSelector('.gridrow')}
  await page.waitForFunction(n=>round.done.length===n,i+1);
  await click('stepRound');
 }
 await page.waitForSelector('.attempt');assert.equal(await page.locator('.attempt').count(),10);await shot('complete');
 assert.equal((await saved('run2')).done.length,10);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 for(const req of requests)if(req.h)assert.deepEqual(req.h.slice(1),[[],[],[]]);
 console.log('Blind grading, preserved game, continuation moves',played,'personal + bank',personal.length,10-personal.length,'restore, finish and no remote requests OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
