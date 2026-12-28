// Match mistakes and retry outcomes are independent of the question-bank progress.
// Locations are stable even if the 20-entry match history rotates.
const fieldCap=80;
const fieldThemes={
 missed:['该接时过牌','follow'],partner:['接管对家的牌权','partner'],give:['对家出牌时让过','partner'],
 spend:['过早用炸','bomb'],save:['有炸未用','bomb'],close:['对手报单时应对','close'],
 lead:['领出选牌','own'],follow:['跟牌大小','follow']
};
const fieldRed=k=>k==='major'||k==='review';
function fieldId(d){
 let n=2166136261;
 for(const c of JSON.stringify(d.human?[d.human,d.log]:d.series?[d.series,d.log]:d.log))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;
 return [d.seed,d.L,d.bank,d.first,n].join('-');
}
function fieldTheme(x,alt){
 const {m,p,top}=x;
 if(top&&p.owner===2&&!m.c.length)return 'give';
 if(top&&p.owner===2&&!alt.c.length)return 'partner';
 if(m.b&&!alt.b)return 'spend';
 if(!m.b&&alt.b)return 'save';
 if(p.n[1]===1||p.n[3]===1)return 'close';
 if(top&&!m.c.length&&alt.c.length)return 'missed';
 return top?'follow':'lead';
}
function fieldMask(x){
 const p=x.p,hasBomb=E.gen(E.sorted(p.h[0]),p.L).some(m=>m.b&&E.beats(m,x.top,p.L));
 return skillMask([0,0,p.n[0],x.top?p.owner:0,Number(hasBomb),Number(p.n[1]===1||p.n[3]===1)]);
}
function fieldRead(){
 const list=load('field1',[]);
 return Array.isArray(list)?list.slice(0,fieldCap):[];
}
const fieldKey=(d,t)=>d.id+'-'+t;
function fieldFind(key,bank=fieldRead()){
 for(const d of bank){
  const row=d.rows.find(x=>fieldKey(d,x.t)===key);
  if(row)return {d,row,key};
 }
 return null;
}
function fieldEntries(bank=fieldRead(),from=0){
 return bank.filter(d=>d.at>=from).flatMap(d=>d.rows.map(row=>({d,row,key:fieldKey(d,row.t)})));
}
function fieldQuestion(entry){
 const {d,row}=entry;
 const x=PostEngine.timeline(d.data).find(x=>x.t===row.t);
 if(!x||!fieldRed(row.kind))throw Error('实战题已更新，请重新选择');
 return x;
}
function fieldWrite(data,list){
 const bank=fieldRead(),id=fieldId(data);
 let d=bank.find(e=>e.id===id);
 if(!d){
  const at=archivedDeals().find(e=>postKey(e.data)===postKey(data))?.at??Date.now();
  d={id,at,data,rows:[],complete:false};bank.push(d);
 }
 const old=new Map(d.rows.map(row=>[row.t,row]));
 for(const x of list){
  const r=x.answer;
  if(!r?.alt||x.legal<2)continue;
  const prev=old.get(x.t);
  if(prev&&prev.method!=='rules'&&r.method==='rules')continue;
  const ref=rankKey(r.alt,data.L);
  const row={t:x.t,i:x.i,mask:prev?.mask??fieldMask(x),kind:r.kind,method:r.method,
   diff:r.diff,ref,theme:fieldTheme(x,r.alt),tries:prev?.tries||0,last:prev?.last||0,
   done:!!prev?.done&&JSON.stringify(ref)===JSON.stringify(prev.ref)};
  old.set(x.t,row);
 }
 d.rows=[...old.values()].sort((a,b)=>a.t-b.t);
 d.complete=list.every(x=>x.legal===1||x.answer?.alt);
 if(!keep('field1',bank.sort((a,b)=>b.at-a.at).slice(0,fieldCap)))return null;
 return {items:d.rows.filter(x=>fieldRed(x.kind)&&!x.done).length};
}
function fieldState(key,change){
 const bank=fieldRead(),entry=fieldFind(key,bank);if(!entry)return false;
 Object.assign(entry.row,change,{last:Date.now()});return keep('field1',bank);
}
function fieldPlan(days=30,now=Date.now(),bank=fieldRead()){
 const all=fieldEntries(bank,days?now-days*86400000:0);
 const misses=all.filter(x=>fieldRed(x.row.kind));
 const pending=misses.filter(x=>!x.row.done);
 const order=(x,y)=>Number(y.row.kind==='major')-Number(x.row.kind==='major')||x.row.last-y.row.last||y.row.diff-x.row.diff;
 const themes=Object.entries(fieldThemes).map(([id,[label,key]])=>{
  const list=misses.filter(x=>x.row.theme===id),active=list.filter(x=>!x.row.done).sort(order);
  const games=new Set(list.map(x=>x.d.id)).size;
  return {id,label,key,total:list.length,games,active,loss:list.reduce((s,x)=>s+x.row.diff,0)};
 }).filter(t=>t.total).sort((a,b)=>b.games-a.games||b.total-a.total||b.loss-a.loss);
 return {all,misses,pending:pending.sort(order),themes,target:themes.find(t=>t.active.length)||themes[0]};
}
function fieldMix(theme){
 const chosen=[],games=new Set();
 for(const x of theme.active){
  if(games.has(x.d.id))continue;
  games.add(x.d.id);chosen.push(x.key);
  if(chosen.length===3)break;
 }
 const scene=x=>!['missed','follow'].includes(theme.id)||x[3]===1||x[3]===3;
 const more=chooseFocused(theme.key,getJournal(),Math.random,0,scene);
 return [...chosen,...more.slice(0,10-chosen.length)];
}
function validateField(raw){
 if(!raw||!Array.isArray(raw.rows)||!Number.isSafeInteger(raw.at)||raw.at<0||raw.at>8640000000000000)throw Error('实战档案格式无效');
 const data=Match.snapshot(Match.resume(raw.data)),id=fieldId(data);
 if(raw.id!==id||raw.rows.length>108)throw Error('实战档案标识不符');
 const spots=PostEngine.timeline(data).filter(x=>x.legal>1),seen=new Set();
 const rows=raw.rows.map(v=>{
  const x=spots.find(z=>z.t===v.t);
  if(!x||seen.has(v.t)||!['major','review','good','close','split','unclear'].includes(v.kind)||!['study','ai','rules'].includes(v.method)||
    !Number.isFinite(v.diff)||Math.abs(v.diff)>6||!Number.isSafeInteger(v.tries)||v.tries<0||!Number.isSafeInteger(v.last)||v.last<0||v.last>8640000000000000)throw Error('实战记录有误');
  if(fieldRed(v.kind)&&(v.diff<=.1||v.kind!==(v.diff>=.5?'major':'review'))||v.done&&!v.tries)throw Error('实战评价与记录不一致');
  seen.add(v.t);
  const alt=recordedMove([0,...v.ref],data.L,0,x.top);E.minus(x.p.h[0],alt.c);
  if(PostEngine.same(alt,x.m))throw Error('对照牌与原出法重复');
  return {t:x.t,i:x.i,mask:fieldMask(x),kind:v.kind,method:v.method,diff:v.diff,ref:rankKey(alt,data.L),theme:fieldTheme(x,alt),
   tries:v.tries,done:v.done===true,last:v.last};
 });
 return {at:raw.at,id,data,rows,complete:rows.length===spots.length};
}
function mergeField(rows=[]){
 if(!Array.isArray(rows)||rows.length>fieldCap)throw Error('实战档案数量异常');
 const old=fieldRead(),bank=new Map(old.map(d=>[d.id,d]));
 for(const d of rows.map(validateField)){
  const prev=bank.get(d.id);
  if(!prev){bank.set(d.id,d);continue}
  const index=new Map(prev.rows.map(x=>[x.t,x]));
  for(const row of d.rows)if(!index.has(row.t)||row.last>index.get(row.t).last)index.set(row.t,row);
  prev.rows=[...index.values()].sort((a,b)=>a.t-b.t);prev.complete||=d.complete;
 }
 const list=[...bank.values()].sort((a,b)=>b.at-a.at);
 return {items:list.slice(0,fieldCap),added:list.filter(d=>!old.includes(d)).length,omitted:Math.max(0,list.length-fieldCap)};
}
