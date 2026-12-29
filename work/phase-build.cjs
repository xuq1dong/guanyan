// Local generation and verification of public-information training positions.
// node phase-build.cjs --build python  /  node phase-build.cjs --verify python
const fs=require('node:fs'),assert=require('node:assert/strict');
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const {E,HumanBook,Match}=require('./match-audit.cjs');
const {oracle,topicSpot}=require('./topic-build.cjs');
const {phaseEvaluate,phaseBreaks,phaseCandidates}=require('./phase-engine.js');
const quotas={plan:100,split:50,protect:50,lead:50,contest:50,support:50,intercept:50};
const kinds={plan:'opening',split:'reserve',protect:'reserve',lead:'tempo',contest:'tempo',support:'signals',intercept:'signals'};
const old=new Set(Object.values(require('./topics.json')).flat().map(r=>r[0]));
const path=__dirname+'/phase-bank.json';
function classify(x,tag){
 const {p,top,t,moves,g}=x,h=p.h[0],total=p.n.reduce((a,b)=>a+b,0);
 const plenty=new Set(moves.map(E.group)).size>=3;
 if(!plenty||moves.length>1300||p.out.length)return false;
 if(tag==='plan')return !t&&h.length===27&&new Set(moves.map(m=>m.k)).size>=5;
 if(tag==='split')return !t&&h.length===27&&moves.some(m=>!m.b&&m.c.length>=5&&phaseBreaks(E,h,m).length);
 if(tag==='protect')return t>0&&h.length===27&&!!top&&p.owner!==2&&t<4&&moves.some(m=>!m.b&&phaseBreaks(E,h,m).length)&&moves.some(m=>!m.b&&m.c.length&&!phaseBreaks(E,h,m).length);
 if(total<40||total>72||h.length<8||h.length>19||Math.min(...p.n)<3||g.trick<4)return false;
 if(tag==='lead')return !top&&new Set(moves.map(m=>m.k)).size>=3;
 if(!top||!moves.some(m=>!m.b&&m.c.length))return false;
 if(tag==='contest')return p.owner%2===1;
 if(tag==='support')return p.owner===2&&p.n[2]<=14;
 if(tag==='intercept')return p.owner===3&&g.events[t-2]?.p===2&&g.events[t-2].m.c.length>0&&g.events[t-2].trick===g.trick;
 return false;
}
function select(){
 const random=E.random(894669),ids=HumanBook.ids.filter(id=>!old.has(id));
 for(let i=ids.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
 const used=new Set(),out=[];
 for(const tag of ['protect','split','plan','intercept','support','contest','lead']){
  let n=0;
  for(const id of ids){
   if(used.has(id))continue;
   const book=HumanBook.read(id,0);
   let options=[];
   if(tag==='plan'||tag==='split')options=[0];
   else if(tag==='protect')options=[1,2,3];
   else{
    let total=108;
    for(const [i,row] of book.log.entries()){
     if(total<40)break;
     if(total<=72)options.push(i);
     total-=row[3].length;
    }
    if(options.length){const a=Math.floor(random()*options.length);options=options.slice(a).concat(options.slice(0,a))}
   }
   for(const t of options){
    const chair=book.log[t][0],ref=[id,chair,t,tag],x=topicSpot(ref);
    if(!classify(x,tag))continue;
    used.add(id);out.push(ref);n++;break;
   }
   if(n===quotas[tag])break;
  }
  console.log(tag,n);assert.equal(n,quotas[tag]);
 }
 return out;
}
function calculate(x,ref,rl){
 const {moves,p,req,human}=x;
 const ids=phaseCandidates(E,x,kinds[ref[3]]);
 assert(ids.every(Number.isInteger));
 const roll=E.playSamples(E.normalize(p),ids.map(i=>moves[i]),500,req.seed+972449).rows;
 const sums=roll.map(({ys},i)=>[ids[i],ys.reduce((s,a)=>s+a,0),ys.filter(a=>a>0).length]);
 const sim=sums.sort((a,b)=>b[1]-a[1]||b[2]-a[2])[0][0];
 // Only now compare the independently chosen leads with the historical action.
 const cmp=[...new Set([sim,rl,human,...(x.top?[moves.findIndex(m=>!m.c.length)]:[])])];
 const data=phaseEvaluate(E,p,req.seed,cmp.map(i=>[i,moves[i]]),sim);
 return [...ref,rl,sim,moves.length,data,ids.length];
}
if(!isMainThread){
 parentPort.on('message',({ref,rl,i})=>parentPort.postMessage({i,answer:calculate(topicSpot(ref),ref,rl)}));
}
async function run(){
 const build=process.argv[2]==='--build',check=process.argv[2]==='--verify';
 const source=build?select():Object.values(JSON.parse(fs.readFileSync(path))).flat();
 const seen=new Set(),n={...quotas};
 for(const ref of source){
  const [id,chair,t,tag]=ref,x=topicSpot(ref);
  assert(!seen.has(id)&&!old.has(id));seen.add(id);
  assert(n[tag]-->0&&classify(x,tag));
  assert(!x.req.h.slice(1).flat().length&&(x.req.replay?.moves.length||0)===t);
  assert.equal(x.g.book.chair,chair);
  if(!build){
   const [,,,,rl,sim,len,stats,count]=ref;
   assert(x.moves[rl]&&x.moves[sim]&&len===x.moves.length);
   assert.equal(phaseCandidates(E,x,kinds[tag]).length,count);
   for(const i of [rl,sim,x.human])assert(stats.some(a=>a[0]===i));
  }
 }
 assert.equal(source.length,400);
 console.log('Positions reconstructed',seen.size);
 if(!build&&!check)return;
 const ai=oracle(),tasks=source.map((entry,i)=>({ref:entry.slice(0,4),i})),answers=[];
 let done=0;
 const workers=Array.from({length:5},()=>new Worker(__filename));
 try{
  // Serialize requests to one model, but let workers sample independently.
  let serial=Promise.resolve();
  await Promise.all(workers.map(w=>new Promise((resolve,reject)=>{
   const send=()=>{
    const task=tasks.shift();if(!task)return resolve();
    serial=serial.then(async()=>{
     const rl=await ai.ask(topicSpot(task.ref));
     if(check)assert.equal(rl,source[task.i][4]);
     w.postMessage({...task,rl});
    }).catch(reject);
   };
   w.on('error',reject);
   w.on('message',({i,answer})=>{
    try{
     if(check)assert.deepEqual(answer,source[i]);
     answers[i]=answer;
     if(!(++done%20))console.log(new Date().toISOString(),done,answer[3]);
     send();
    }catch(e){reject(e)}
   });send();
  })));
 }finally{ai.end();await Promise.all(workers.map(w=>w.terminate()))}
 if(build){
  const bank={opening:[],reserve:[],tempo:[],signals:[]};
  for(const ref of answers)bank[kinds[ref[3]]].push(ref);
  fs.writeFileSync(path,JSON.stringify(bank).replace(/\],\[(?=\d+,\d+,\d+,\x22)/g,'],\n[')+'\n');
 }
 console.log(build?'Generated':'Verified',done);
}
if(isMainThread&&require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
