const fs=require('fs'),E=require('./core.cjs'),assert=require('node:assert/strict');
const script=['ai.js','replay.js','recording.js','decision.js'].map(x=>fs.readFileSync(__dirname+'/'+x,'utf8')).join('\n').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const get=new Function('E','clone','seat',script+'\nreturn {decisionLink,parseDecision,unpack}');
const {decisionLink,parseDecision,unpack}=get(E,structuredClone,['我','下家','对家','上家']);
let actions=0,maxLength=0,afterFinish=0,passed=0,forced=0,opening=0,games=0;
assert.throws(()=>parseDecision('#decision/'+btoa('[1,0,0,[0,0,0],[]]').replace(/=+$/g,'')));
assert.throws(()=>parseDecision('#decision/!'));assert.throws(()=>parseDecision('#decision/'+'a'.repeat(18001)));
function check(q,trace){
 const before=trace===q.hist?[]:q.hist.slice();
 const initial=Array.from({length:4},(_,j)=>q.hands[(j-q.player+4)%4].slice());
 for(const [p,,,c] of q.hist)initial[p].push(...c);
 const hands=initial.map(h=>h.slice());
 assert(hands.every(h=>h.length===27));
 for(const [p,,,c] of before)hands[p]=E.minus(hands[p],c);
 for(let j=0;j<trace.length;j++){
  const [s,k,v,c]=trace[j];
  const url=decisionLink(q,trace,j);
  const a=parseDecision(new URL(url).hash);
  assert.deepEqual(a.h,[E.sorted(hands[s]),[],[],[]]);
  assert.deepEqual(a.n,[0,1,2,3].map(p=>hands[(p+s)%4].length));
  assert.equal(a.bank,(q.bank-s+4)%2);
  assert.deepEqual(a.publicLog||[],before.map(([p,...m])=>[(p-s+4)%4,...m]));
  assert(unpack([k,v,c],q.L,E.normalize(a).top));
  if(a.out.length)afterFinish++;
  if(!k)passed++;
  if(!before.length)opening++;
  hands[s]=E.minus(hands[s],c);before.push(trace[j]);
  actions++;maxLength=Math.max(maxLength,url.length);
 }
}
for(const name of ['end','full','paired']){
 for(let f=0;f<4;f++){
  const path=__dirname+'/'+name+f+'.jsonl';
  for(const line of fs.readFileSync(path,'utf8').trim().split('\n')){
   const q=JSON.parse(line);
   if(q.hist.length)check(q,q.hist);
   for(const z of q.played)check(q,z.trace);
   games++;
  }
 }
 console.log(name,games,actions);
}
const stats={games,actions,opening,maxLength,afterFinish,passed};
assert.equal(games,296);assert.equal(opening,392);
fs.writeFileSync(__dirname+'/decision-results.json',JSON.stringify(stats));console.log(stats);
