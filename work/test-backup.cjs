const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
const host='http://127.0.0.1:18765';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-default-browser-check']});
 try{
 const errors=[];
 let page;
 async function fresh(){
  page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
  page.setDefaultTimeout(7500);
  await page.goto(host+'/#train/24');await page.waitForSelector('.group');
 }
 const loc=a=>page.locator('[data-a="'+a+'"]');
 const click=a=>loc(a).first().click(),wait=s=>page.waitForSelector(s),text=async s=>page.locator(s).first().innerText();
 const file=async x=>page.setInputFiles('#file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 await fresh();await page.locator('.group').filter({hasText:'三 6 带对 8'}).first().click();await wait('.enginebadge');
 await click('library');await loc('save').last().click();await page.fill('#name','个人备份 <回看>');await click('saveok');await click('library');
 const dl=page.waitForEvent('download');await click('backup');const fp=await (await dl).path();
 const o=JSON.parse(fs.readFileSync(fp,'utf8'));assert.equal(o.progress[23].review,true);assert.equal(o.library.length,1);assert.equal(o.mistakes.length,1);
 await page.close();
 await fresh();await click('library');await file(o);await wait('[data-a="restoreBackup"]');
 assert.match(await text('#dialog'),/新增 1 份牌谱、1 道错题、1 条进度/);
 await click('restoreBackup');await wait('[data-a="open:0"]');assert.match(await text('#dialog'),/个人备份 <回看>/);
 await file(o);await wait('[data-a="restoreBackup"]');assert.match(await text('#dialog'),/新增 0 份牌谱、0 道错题、0 条进度/);await click('close');
 await click('drills');await click('filterDrills:review');assert.equal(await page.locator('.drillgrid button').count(),1);
 await click('close');await click('mistakes');await click('redo:0');await wait('.group');
 await click('library');await file({...o,library:[{h:[[],[],[],[]]}]});await wait('#toast.show');await page.waitForTimeout(100);
 assert(!await page.locator('#dialog').isVisible());
 await click('library');await click('open:0');await wait('.enginebadge');assert.match(await text('.meta'),/公开牌谱/);
 assert(!errors.length,errors.join(','));
 console.log('Backup, restore, mistake review, duplicate and malformed file checks passed');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
