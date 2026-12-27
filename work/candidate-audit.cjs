const fs=require('fs'),E=require('./core.cjs'),assert=require('node:assert/strict');
const script=['ai.js','replay.js','recording.js','decision.js'].map(x=>fs.readFileSync(__dirname+'/'+x,'utf8')).join('\n').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const get=new Function('E','clone','seat',script+'\nreturn {publicDecision,importSteps,unpack}');
const {publicDecision,importSteps,unpack}=get(E,structuredClone,['我','下家','对家','上家']);
const counts={};
function update(name,m,ss,big){
 const c=counts[name]??={n:0,filtered:0,exact:0,variant:0,excluded:0,unrepresented:0};
 c.n++;c.filtered+=Number(ss.truncated);
 if(ss.moves.some(a=>E.key(a)===E.key(m)))c.exact++;
 else if(ss.moves.some(a=>E.group(a)===E.group(m)))c.variant++;
 else if(big.moves.some(a=>E.group(a)===E.group(m)))c.excluded++;
 else c.unrepresented++;
}
let samples=[];
for(let f=0;f<4;f++){
 const path=__dirname+'/paired'+f+'.jsonl';
 for(const line of fs.readFileSync(path,'utf8').trim().split('\n')){
  const q=JSON.parse(line);
  for(const z of q.played){
   for(let j=0;j<z.trace.length;j++){
    const [s,...x]=z.trace[j];
    const p=importSteps(...publicDecision(q,z.trace,j)),v=E.normalize(p);
    const m=unpack(x,q.L,v.top),ss=E.shortlist(v);
    assert(m);
    if(s%2!==z.rl_side){
     if(!ss.moves.some(a=>E.key(m)===E.key(a)))samples.push([q.i,j,x]);
     continue;
    }
    const big=ss.truncated?E.shortlist(v,[],10000):ss;
    if(big.moves.length<2)continue;
    const stage=v.total>56?'early':v.total>28?'middle':'late';
    update('all',m,ss,big);update(stage,m,ss,big);update(v.top?'respond':'lead',m,ss,big);
    if(j===0)update('opening',m,ss,big);
   }
  }
 }
}
console.log(counts,'our departures',samples.length);
assert.equal(samples.length,0);assert.equal(counts.opening.n,72);
fs.writeFileSync(__dirname+'/candidate-results.json',JSON.stringify({counts,samples},null,2));
