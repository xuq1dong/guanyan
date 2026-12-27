// Generated positions, simulated labels. This verifies storage and selection, not playing strength.
const {E,Match}=require('./match-audit.cjs'),{P:PostEngine}=require('./post-audit.cjs');
const assert=require('node:assert/strict'),fs=require('fs');
const memory=new Map(),history=[];
const load=(key,defaultValue)=>memory.has(key)?structuredClone(memory.get(key)):defaultValue;
const keep=(key,value)=>{memory.set(key,structuredClone(value));return true};
const lib=['ai.js','recording.js','rounds.js','practice.js','journal.js','field-core.js'].map(x=>fs.readFileSync(__dirname+'/'+x,'utf8')).join('\n')
 .replace('/*DRILLS*/','[]').replace('/*TURNS*/',fs.readFileSync(__dirname+'/turns.json','utf8'));
const api=new Function('E','Match','PostEngine','load','keep','archivedDeals','postKey',lib+
 '\nreturn {fieldId,fieldRead,fieldFind,fieldKey,fieldWrite,fieldState,fieldQuestion,fieldMix,fieldPlan,validateField,mergeField,fieldThemes,topics,choicesIndex,validRun}')
 (E,Match,PostEngine,load,keep,()=>history,d=>d.seed);
const now=Date.now();
let scored=0;
for(let i=0;i<82;i++){
 const g=Match.create({seed:38209+i,L:i%13,first:i%4,bank:i%2});
 while(g.board.turn!==-1)Match.step(g,Match.rule(g));
 const data=Match.snapshot(g),list=PostEngine.timeline(data);
 history.unshift({at:now-(81-i)*86400000,data});history.splice(20);
 for(const x of list){
  if(x.legal===1)continue;
  const alt=E.root(E.normalize(x.p)).find(m=>!PostEngine.same(m,x.m));assert(alt);
  x.answer={alt,diff:.8,kind:'major',method:'ai'};scored++;
 }
 api.fieldWrite(data,list);
 api.fieldWrite(data,list);
}
const bank=api.fieldRead();
assert.equal(bank.length,80);assert.equal(new Set(bank.map(d=>d.id)).size,80);
const old=bank.at(-1),entry=old.rows[0],key=api.fieldKey(old,entry.t);
assert(!history.some(d=>api.fieldId(d.data)===old.id));
assert.equal(api.fieldQuestion(api.fieldFind(key)).i,entry.i);
assert.equal(api.fieldPlan(7,now).all.length,bank.slice(0,8).reduce((n,d)=>n+d.rows.length,0));
const initial=api.fieldPlan(0);
assert.equal(initial.pending.length,bank.reduce((n,d)=>n+d.rows.length,0));
assert(api.fieldState(key,{tries:1,done:true}));
assert.equal(api.fieldPlan(0).pending.length,initial.pending.length-1);
const result=api.mergeField(bank);
assert.equal(result.added,0);assert(api.fieldFind(key,result.items).row.done);
const newer=structuredClone(old);
newer.rows[0].last=now+100000;newer.rows[0].tries=2;newer.rows[0].done=true;
assert.equal(api.fieldFind(key,api.mergeField([newer]).items).row.tries,2);
assert.throws(()=>api.validateField({...old,rows:[entry,entry]}));
assert.throws(()=>api.validateField({...old,rows:[{...entry,t:432}]}));
assert.throws(()=>api.validateField({...old,data:{...old.data,log:[]}}));
assert.throws(()=>api.validateField({...old,rows:[{...entry,diff:-.5}]}));
const plans=api.fieldPlan(0).themes;
for(const t of plans){
 const ids=api.fieldMix(t),p=ids.filter(x=>typeof x==='string'),q=ids.filter(x=>typeof x==='number');
 assert.equal(ids.length,10);assert(p.length&&p.length<=3);
 assert.equal(p.length,new Set(p.map(x=>api.fieldFind(x).d.id)).size);
 assert.equal(q.length,new Set(q.map(x=>api.choicesIndex[x][0])).size);
 assert(p.every(x=>api.fieldFind(x).row.theme===t.id&&!api.fieldFind(x).row.done));
 assert(q.every(x=>api.topics.find(j=>j[0]===t.key)[2](api.choicesIndex[x])));
 assert(api.validRun({ids,key:t.key,done:[]}));
}
const cases=[{id:'one',at:now,rows:Array.from({length:6},(_,t)=>({theme:'lead',kind:'major',diff:1,t}))},
 ...['two','three'].map(id=>({id,at:now,rows:[{theme:'partner',kind:'review',diff:.2,t:0}]}))];
assert.equal(api.fieldPlan(0,now,cases).target.id,'partner');
console.log('Archive rotation, deduplication, merge, validation and adaptive selection OK',JSON.stringify({games:82,scored,retained:bank.length,topics:plans.length,bytes:Buffer.byteLength(JSON.stringify(bank))}));
