const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {E,Match}=require('./match-audit.cjs'),{P}=require('./post-audit.cjs');
const url='http://127.0.0.1:18765/';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:880}}),bad=[],requests=[],errors=[],external=[];
  page.setDefaultTimeout(11000);
  await page.context().route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin===new URL(url).origin||['data:','blob:'].includes(u.protocol))return route.continue();
   external.push(u.origin);return route.abort();
  });
  page.on('pageerror',e=>{errors.push(e.message);console.error(String(e))});
  page.on('request',r=>{if(r.method()==='POST')requests.push(r.postDataJSON())});
  page.on('response',r=>{if(r.status()>=400)bad.push([r.status(),r.url()])});
  const act=s=>page.locator('[data-a="'+s+'"]:visible').first(),click=s=>act(s).click();
  const fit=async()=>assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open] .content')].every(e=>e.scrollWidth<=e.clientWidth+1)),'overflow '+page.viewportSize().width);
  async function sizes(){for(const width of [1100,820,650,390,320,1366]){await page.setViewportSize({width,height:880});await fit()}}
  const saved=k=>page.evaluate(k=>load(k,null),k),shot=name=>page.screenshot({path:__dirname+'/human-'+name+'.png'});
  const put=async g=>{await page.evaluate(x=>keep('human1',x),Match.snapshot(g));await page.reload();await page.waitForSelector('#arena:visible')};
  const ready=async()=>page.waitForFunction(()=>document.querySelector('.m-turn.on,.m-end'),{},{timeout:42000});
  await page.goto(url+'#play');await ready();
  const random=await saved('match1');assert.equal(random.v,1);
  await click('match:human');await sizes();await shot('pick');
  await page.fill('#hbId','13027');await click('match:beginHuman');assert((await page.innerText('#hbNote')).includes('未收录'));
  await page.fill('#hbId','9662');await page.selectOption('#hbChair','1');await click('match:beginHuman');
  await page.selectOption('#mSpeed','75');await ready();await sizes();await shot('start');
  const first=await saved('human1');assert.equal(first.human.id,9662);assert.equal(first.human.chair,1);assert.equal(first.v,3);
  assert.equal(first.log.length,0);assert.equal(requests.length,0);
  await click('match:random');assert.deepEqual(await saved('match1'),random);
  await click('match:human');await ready();assert.deepEqual(await saved('human1'),first);
  await page.reload();await ready();assert.deepEqual(await saved('human1'),first);
  // Follow the recorded seat to the end using the normal card and declaration controls.
  let mine=0;
  while(true){
   await ready();
   const g=Match.resume(await saved('human1'));
   if(g.board.turn===-1)break;
   assert.equal(g.split,null);const [,k,r,c]=Match.scripted(g);mine++;
   if(!k){await click('match:pass');continue}
   const h=E.order(g.board.h[0],g.L);
   for(const v of c){
    const j=h.indexOf(v);assert(j>=0);h[j]=-1;
    await page.locator('#mCards button').nth(j).click();
   }
   if(await page.locator('#mChoice').count()){
    const n=await page.evaluate(({k,r})=>matchChoices().findIndex(m=>{const a=rankKey(m,game.L);return a[0]===k&&a[1]===r}),{k,r});
    assert(n>=0);await page.selectOption('#mChoice',String(n));
   }
   await click('match:play');
  }
  const end=await saved('human1'),g=Match.resume(end);
  assert.deepEqual(end.log,g.book.log);assert.equal(g.split,null);assert.equal(g.board.turn,-1);
  await sizes();await shot('end');
  await click('post:current');await page.waitForSelector('.hb-compare');
  assert.equal(await page.locator('.pr-row').count(),mine);
  const target=g.log.slice(0,72).filter(r=>r[0]===0).length;
  await click('post:jump:'+target);
  await page.waitForFunction(()=>post?.list[post.index]?.answer?.guide,{},{timeout:80000});
  await sizes();await page.locator('.hb-compare').scrollIntoViewIfNeeded();await shot('review');
  await page.locator('.hb-compare').screenshot({path:__dirname+'/human-compare.png'});
  const advice=await page.locator('.hb-line strong').allTextContents();
  assert.equal(advice.length,4);assert.equal(advice[0],advice[1]);assert.equal(advice[1],'过牌');
  console.log('Recorded full deal',mine,'choices; four columns',advice);
  assert(await page.evaluate(()=>post.list[post.index].answer.guide.audit.mine===3&&!fieldRed(post.list[post.index].answer.kind)));
  await click('post:reveal');await page.waitForFunction(()=>document.querySelector('#prExact')?.innerText.includes('明牌最优应对'));
  const exact=await page.innerText('#prExact');assert(exact.includes('真人原谱')&&exact.includes('guandan-rl'));console.log(exact);
  await click('post:hide');await click('post:source');assert.equal(await page.locator('.hb-entry').count(),mine);await click('close');
  await page.waitForFunction(()=>post.list.every(x=>x.answer),{},{timeout:300000});
  const status=await page.evaluate(()=>post.list.map(x=>[x.legal,x.answer.kind,!!x.answer.guide?.rl,!!x.answer.guide?.sim]));
  assert(status.every(([n,k,a,b])=>n===1?k==='forced':a&&b&&k!=='error'),JSON.stringify(status));
  for(const req of requests){
   const t=req.replay?.moves.length||0;
   assert.deepEqual(req.h.slice(1),[[],[],[]]);assert(!req.human&&!req.original&&!req.book);
   const v=Match.create(end);
   for(const e of g.log.slice(0,t))Match.step(v,e);
   assert.deepEqual(req,JSON.parse(JSON.stringify(Match.request(v,req.seed))));
  }
  assert(await page.evaluate(()=>fieldReady(post.data)?.complete));
  await click('post:back');await click('match:repeatHuman');await ready();
  assert.deepEqual((await saved('human1')).human,end.human);
  const diff=await page.evaluate(()=>{const a=Match.scripted(game);const m=E.gen(game.board.h[0],game.L).find(z=>[0,...rankKey(z,game.L)].join()!==a.join());applyMatch([0,...rankKey(m,game.L)],'me');return game.split});
  assert.equal(diff,0);await ready();const branch=await saved('human1');assert(branch.log.length>1);assert.equal(branch.rule.length,0);
  await page.reload();await ready();assert.equal(await page.evaluate(()=>game.split),0);
  const other=Match.resume(branch);while(other.board.turn!==-1)Match.step(other,Match.rule(other),'rule');
  assert(P.timeline(Match.snapshot(other)).slice(1).every(x=>!x.original?.aligned));
  await put(other);await click('post:current');await click('post:jump:1');
  console.log('branch',await page.evaluate(()=>[game.split,post.match.split,post.index,post.list[post.index].t,document.querySelector('.hb-path').textContent]));
  assert((await page.innerText('.hb-path')).includes('分岔'));await page.locator('.hb-line.foreign summary').click();await sizes();
  await click('post:back');await click('match:nextHuman');assert.notEqual((await saved('human1')).human.id,9662);
  await click('match:random');assert.deepEqual(await saved('match1'),random);
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  console.log('Original, divergence, switches, privacy, offline and responsive checks OK');
 }finally{await browser.close()}
})()
