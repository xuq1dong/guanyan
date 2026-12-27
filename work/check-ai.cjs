const fs=require('fs'),E=require('./core.cjs'), assert=require('node:assert/strict');
const host='http://127.0.0.1:18765';
const ai=fs.readFileSync(__dirname+'/ai.js','utf8').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const get=new Function('E','clone',ai+'\n'+fs.readFileSync(__dirname+'/replay.js','utf8')+'\nreturn {aiPayload,verifiedDrill,drillPos,rankKey,adapt,unpack,drills,setSeed:(s)=>seed=s}');
const {aiPayload,verifiedDrill,drillPos,rankKey,adapt,unpack,drills,setSeed}=get(E,structuredClone);
const call=(p,o=host,path='analyze')=>fetch(host+'/api/'+path,{method:'POST',headers:{Origin:o,'Content-Type':'application/json','X-Guanyan':'1'},body:JSON.stringify(p)});
(async()=>{
assert.equal((await call({},'http://invalid.local')).status,403);
assert.equal((await call({})).status,422);
assert.equal((await fetch(host+'/app/bridge.py')).status,404);
let results=[];
for(let group of ['end','paired']){
 let n=0,ok=0,total=0,missing=0,absent=0,mismap=0,notInTrial=0,ungraded=0;
 for(let f=0;f<4;f++){
  const path=__dirname+'/'+group+f+'.jsonl';
  if(!fs.existsSync(path))continue;
  for(let line of fs.readFileSync(path,'utf8').trim().split('\n')){
   const r=JSON.parse(line),v=r.view;
   const p=group==='end'?drillPos(r.i):{L:r.L,h:[v.mine,[],[],[]],n:v.n,table:[],owner:v.owner,dead:v.dead,out:[],bank:(r.bank-r.player+4)%2};
   if(group==='end')assert.equal(verifiedDrill(p),r.i);
   setSeed(r.base);
   const payload=aiPayload(p);assert.deepEqual(payload.top,v.top);
   assert.deepEqual(payload.h.slice(1),[[],[],[]]);
   const res=await call(payload);
   const data=await res.json();
   if(!res.ok)throw Error('error '+r.i+JSON.stringify(data));
   const a=adapt(data,p,[]);n++;
   const recommended=rankKey(a.rows[0].m,p.L);
   const key=m=>JSON.stringify(m);
   if(key(recommended)===key(r.rl))ok++;
   else console.log('diverge',r.i,recommended,r.rl);
   const candidates=await (await call(payload,host,'options')).json();
   assert(candidates.options&&!candidates.top&&!candidates.rows);
   if(group==='end'){
    assert.deepEqual(drills[r.i].options,candidates.options);
    const reveal=await (await call({i:r.i},host,'review')).json();
    assert.deepEqual(reveal.h,r.hands);
   }
   let trial=candidates.options.map(x=>unpack(x,p.L,E.normalize(p).top));
   const keys=new Set(data.rows.map(x=>key(x.m)));
   const misses=trial.filter(x=>!keys.has(key(rankKey(x,p.L))));
   const nonmatch=data.rows.filter(x=>!unpack(x.m,p.L,E.normalize(p).top));
   if(!trial.some(x=>key(rankKey(x,p.L))===key(recommended)))notInTrial++;
   if(misses.length)absent++;
   total+=trial.length;missing+=misses.length;mismap+=nonmatch.length;
   results.push({group,i:r.i,ms:data.ms,match:key(recommended)===key(r.rl),n:data.legal,missing:misses.map(x=>rankKey(x,p.L))});
  }
 }
 console.log({group,n,ok,total,missing,absent,mismap,notInTrial});assert.equal(n,ok);
 assert.equal(n,group==='end'?200:72);
 assert.equal(missing+mismap+notInTrial,0);
}
fs.writeFileSync(__dirname+'/check-ai.json',JSON.stringify(results));
})().catch(err=>{console.error(err);process.exitCode=1});
