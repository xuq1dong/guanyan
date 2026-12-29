// Regenerate with node topic-build.cjs --build [python]. Run after build.cjs.
// Python needs the same local guandan-rl and weights as bridge.py.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {E,Match,HumanBook}=require('./match-audit.cjs'),{P}=require('./post-audit.cjs');
const api=new Function('E','Match','PostEngine',fs.readFileSync(__dirname+'/topic-core.js','utf8')+
 '\nreturn {topicSpot,topicBlind,topicProof,topicClass}')(E,Match,P);
const {topicSpot,topicBlind,topicProof,topicClass}=api;
const quotas={bomb:50,hold:50,feed:50,cover:25,yield:25,swing:100,clash:100};
const group=t=>['bomb','hold'].includes(t)?'bomb':['feed','cover','yield'].includes(t)?'team':t;
const file=__dirname+'/topics.json';
function collect(){
 const pools={clash:[],bomb:[],feed:[],cover:[],swing:[]};
 const rand=E.random(32526);
 for(const id of HumanBook.ids){
  const g=Match.create({human:{id,chair:0},seed:0});
  for(const [t,event] of g.book.log.entries()){
   const {h,turn,top,owner,out}=g.board,a=h[turn],n=h.flat().length;
   if(n>=8&&n<=17&&out.length<=1&&a.length>=2&&a.length<=7){
    const moves=E.root({h:[E.sorted(a)],L:g.L,top});
    if(moves.length>=2&&moves.length<=10&&!moves.some(m=>m.c.length===a.length)){
     const k=[id,turn,t];
     if(top&&owner%2!==turn%2&&moves.some(m=>m.b))pools.bomb.push(k);
     if(top&&owner%2===turn%2&&h[owner].length)pools.cover.push(k);
     if(!top&&!out.length&&h[(turn+2)%4].length<=2)pools.feed.push(k);
     if(moves.filter(m=>m.c.length&&!m.b).length>=2)pools.swing.push(k);
     pools.clash.push(k);
    }
   }
   Match.step(g,event);
  }
 }
 for(const pool of Object.values(pools))for(let i=pool.length-1;i>0;i--){
  const j=Math.floor(rand()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];
 }
 console.log('Public candidate counts',counts(pools));
 return pools;
}
const counts=b=>Object.fromEntries(Object.entries(b).map(([k,v])=>[k,v.length]));
const conflict=(x,r,s)=>E.group(x.moves[r])===E.group(x.moves[s])&&E.group(x.moves[r])!==E.group(x.moves[x.human]);
function oracle(){
 const proc=require('child_process').spawn(process.argv[3]||'python',['-B','-u','-c',
  'import sys,json,guanyan_ai as ai\nfor row in sys.stdin: print(json.dumps(ai.analyse(json.loads(row))["top"]))'],
  {cwd:__dirname,stdio:['pipe','pipe','inherit']});
 const lines=require('readline').createInterface({input:proc.stdout})[Symbol.asyncIterator]();
 return {end:()=>proc.stdin.end(),ask:async x=>{
  proc.stdin.write(JSON.stringify(x.req)+'\n');
  const {done,value}=await lines.next();assert(!done,'guandan-rl exited');
  const m=P.checkMove(JSON.parse(value),x);
  const index=x.moves.findIndex(a=>P.same(a,m));assert(index>=0);return index;
 }};
}
async function build(){
 const p=collect(),ai=oracle(),seen=new Set(),bank={clash:[],bomb:[],team:[],swing:[]},n={...quotas};
 try{
  for(const key of ['feed','bomb','cover','swing','clash']){
   const needed=key==='bomb'?['bomb','hold']:key==='cover'?['cover','yield']:[key];
   let scanned=0;
   for(const ref of p[key]){
    if(needed.every(k=>!n[k]))break;
    if(seen.has(ref[0]))continue;
    scanned++;
    const x=topicSpot(ref);let values;
    try{values=topicProof(x,45000)}catch(e){if(e.message==='SEARCH_LIMIT')continue;throw e}
    const tags=topicClass(x,values),tag=needed.find(k=>n[k]&&tags.includes(k));
    if(!tag)continue;
    const {sim,metrics}=topicBlind(x);
    if(tag==='clash'&&E.group(x.moves[x.human])===E.group(x.moves[sim]))continue;
    const rl=await ai.ask(x);
    if(tag==='clash'&&!conflict(x,rl,sim))continue;
    assert(sim>=0);seen.add(ref[0]);n[tag]--;
    bank[group(tag)].push([...ref,tag,rl,sim,values,metrics]);
    if(!(bank[group(tag)].length%25))console.log(key,scanned,counts(bank));
   }
   console.log('Remaining',n);
  }
  assert(!Object.values(n).some(v=>v>0),'Incomplete set');
  fs.writeFileSync(file,JSON.stringify(bank).replace(/\],\[(?=\d+,\d+,\d+,\x22)/g,'],\n[')+'\n');
 }finally{ai.end()}
}
async function audit(){
 const bank=JSON.parse(fs.readFileSync(file)),seen=new Set(),n={...quotas};
 const ai=process.argv[2]==='--verify-model'?oracle():null;
 try{
  for(const [topic,rows] of Object.entries(bank)){
   assert.equal(rows.length,100);
   for(const ref of rows){
    const [id,,t,tag,rl,sim,values,metrics]=ref,x=topicSpot(ref);
    assert(!seen.has(id));seen.add(id);
    assert.equal(topic,group(tag));assert(n[tag]-->0);
    assert(x.moves[rl]&&x.moves[sim]);
    assert(x.req.h.slice(1).every(h=>!h.length)&&x.req.replay.moves.length===t);
    assert.deepEqual(values,topicProof(x));assert(topicClass(x,values).includes(tag));
    assert.deepEqual({sim,metrics},topicBlind(x));
    if(tag==='clash')assert(conflict(x,rl,sim));
    if(ai)assert.equal(rl,await ai.ask(x),'model mismatch #'+id);
   }
  }
  assert.equal(seen.size,400);console.log('Verified',counts(bank),'distinct deals',seen.size,'model rerun',!!ai);
 }finally{ai?.end()}
}
if(require.main===module)(process.argv[2]==='--build'?build():audit()).catch(e=>{console.error(e);process.exitCode=1});
module.exports={...api,oracle};
