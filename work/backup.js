function downloadBackup(){
 const now=new Date(),date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 const data={title:'掼研训练备份-'+date,format:'guanyan-backup-2',date:now.toISOString(),library:load('library',[]),mistakes:load('mistakes',[]),progress:storedProgress(),run:readRun(),draft:load('tally2',null)};
 data.journal=getJournal();
 data.completed=archivedDeals();
 data.field=fieldRead();
 data.topics=topicRead();
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download=data.title+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function safeAnalysis(raw,p){
 const v=E.normalize(p),a=raw||{},list=[];
 for(const item of Array.isArray(a.pins)?a.pins.slice(0,6):[]){
  if(!Array.isArray(item?.c)||item.c.length>10||!item.c.length)throw Error('指定牌组格式有误');
  E.minus(p.h[0],item.c);
  const x=E.identify(item.c,p.L,v.top).find(m=>E.key(m)===item.id);
  if(!x)throw Error('指定牌组不成立');
  list.push({c:item.c,id:E.key(x)});
 }
 return {amount:[100,500,2000,5000].includes(a.amount)?a.amount:500,seed:Number.isSafeInteger(a.seed)&&a.seed>=0&&a.seed<2147483648?a.seed:(drills[p.drill]?.seed??1928),style:a.style==='power'?'power':'short',engine:['rl','sim'].includes(a.engine)?a.engine:'auto',pins:list};
}
function mergedBackup(data){
 if(!data||data.format!=='guanyan-backup-2'||!Array.isArray(data.library)||!Array.isArray(data.mistakes)||!data.progress||typeof data.progress!=='object'||Array.isArray(data.progress))throw Error('请选取掼研训练备份 JSON');
 if(data.library.length>10000||data.mistakes.length>100||Object.keys(data.progress).length>drills.length)throw Error('备份条目数量异常');
 const library=load('library',[]),mistakes=load('mistakes',[]),book=storedProgress();
 let added=0,redo=0,restored=0,skipped=0;
 const saved=new Set(library.map(x=>JSON.stringify(x))),errors=new Set(mistakes.map(x=>JSON.stringify(x)));
 for(const raw of data.library){
  const p=clean(raw);p.analysis=safeAnalysis(raw.analysis,p);
  const sig=JSON.stringify(p);
  if(!saved.has(sig)){saved.add(sig);library.push(p);added++}
 }
 for(const raw of data.mistakes){
  const p=clean(raw),sig=JSON.stringify(p);
  if(!errors.has(sig)){
   if(mistakes.length>=100){skipped++;continue}
   errors.add(sig);mistakes.push(p);redo++;
  }
 }
 for(const [id,x] of Object.entries(data.progress)){
  if(!/^(0|[1-9]\d{0,2})$/.test(id)||!drills[id]||!x||!Number.isSafeInteger(x.attempts)||x.attempts<1||!Number.isSafeInteger(x.when)||x.when<0||!['ai','sim','exact'].includes(x.method)||typeof x.review!=='boolean'||typeof x.picked!=='string'||typeof x.ref!=='string')throw Error('练习进度数据有误');
  const valid=new Set(E.root(E.normalize(drillPos(+id))).map(E.key));
  if(!valid.has(x.picked)||!valid.has(x.ref))throw Error('题号和出牌记录不匹配');
  if(!book[id]){book[id]={attempts:x.attempts,when:x.when,picked:x.picked,ref:x.ref,method:x.method,review:x.review};restored++}
 }
 if(data.run!=null&&!validRun(data.run))throw Error('十题小练的记录无效');
 const run=readRun()?null:data.run;
 const draft=load('tally2',null)||data.draft==null?null:tallyDraft(data.draft);
 const journal=mergeJournal(data);
 return {library,mistakes,book,run,draft,journal,summary:'新增 '+added+' 份牌谱、'+redo+' 道错题、'+restored+' 条进度'+(run?'和一组十题小练':'')+(draft?'，恢复一份点牌草稿':'')+(journal.n?'，新增 '+journal.n+' 条训练记录':'')+(skipped?'，错题本满，跳过 '+skipped+' 条':'')};
}
let pendingBackup=null;
function previewBackup(data){
 const v=mergedBackup(data),deals=mergeDeals(data.completed??[]);pendingBackup=data;
 const field=mergeField(data.field);
 if(data.topics!=null){
  topicValidate(data.topics);
  if(Object.keys(data.topics).length)v.summary+='，合并真人专项进度并保留本机同题记录';
 }
 if(field.added)v.summary+='，另有 '+field.added+' 副实战训练记录';
 if(field.omitted)v.summary+='。实战训练记录仅保留最近 '+fieldCap+' 副，略去 '+field.omitted+' 副';
 if(deals.added)v.summary+='，另有 '+deals.added+' 副已完成实战';
 if(deals.omitted)v.summary+='。合并后只留最近 20 副，将略去最早的 '+deals.omitted+' 副';
 const cap=v.journal.omitted?`<p class="hint"><b>训练档案最多保留 ${journalCap.toLocaleString()} 次。合并后最早的 ${v.journal.omitted} 条作答不会保留，可能包括本机记录。</b>可先取消并导出本机备份。</p>`:'';
 modal('合并训练备份',`<p class="hint">${v.summary}。重复牌谱自动跳过，保留当前浏览器已有的题库进度。</p>${cap}`,btn('close','取消','','btn')+btn('restoreBackup','合并到本机','','primary'));
}
function restoreBackup(){
 if(!pendingBackup)return;
 const v=mergedBackup(pendingBackup);
 const prev=[];
 try{
  const writes=[['library',v.library],['mistakes',v.mistakes],['drillProgress2',v.book]];
  if(v.run)writes.push(['run2',v.run]);
  writes.push(['journal3',v.journal.items]);
  if(pendingBackup.completed)writes.push(['post1',mergeDeals(pendingBackup.completed).items]);
  if(pendingBackup.field)writes.push(['field1',mergeField(pendingBackup.field).items]);
  if(pendingBackup.topics!=null)writes.push(['topic1',topicMerge(pendingBackup.topics)]);
  if(v.draft)writes.push(['tally2',v.draft]);
  for(const [k,val] of writes){
   const key='gy1.'+k;
   const before=localStorage.getItem(key);
   localStorage.setItem(key,JSON.stringify(val));prev.push([key,before]);
  }
 }catch(e){
  for(const [k,data] of prev.reverse()){if(data===null)localStorage.removeItem(k);else localStorage.setItem(k,data)}
  throw Error('浏览器存储空间不足，请先导出重要记录');
 }
 if(v.run)round=v.run;
 pendingBackup=null;
 library();nav();toast(v.summary);
}
