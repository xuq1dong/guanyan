const fs=require('fs'),E=require('./core.cjs'),assert=require('node:assert/strict');
const script=['ai.js','replay.js','recording.js'].map(x=>fs.readFileSync(__dirname+'/'+x,'utf8')).join('\n').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const get=new Function('E','clone','seat',script+'\nreturn {importSteps,textCards,recordText,checkedLog,drills,aiPayload,rankKey,setSeed:s=>seed=s}');
const {importSteps,textCards,recordText,checkedLog,drills,aiPayload,rankKey,setSeed}=get(E,structuredClone,['我','下家','对家','上家']);
let steps=0,finished=0,pairs=[];
assert.deepEqual(textCards('♠A H10 10H ♣2 2♦ 黑桃2 红心A 方片9 5C 小王 Y'),[48,33,33,2,3,0,49,31,14,52,53]);
const base=E.deck.slice(0,27);
assert.throws(()=>importSteps(1,0,1,base,['-']),/领出/);
assert.throws(()=>importSteps(1,0,1,base,['上家：S3']),/轮到/);
assert.throws(()=>importSteps(1,0,1,base,['S3 S3']),/超过两张/);
assert.throws(()=>importSteps(1,0,1,base,['H9','S5']),/压不过/);
assert.throws(()=>importSteps(1,0,1,base,['C9','S10']),/记录结束/);
assert.throws(()=>importSteps(1,0,1,base,['C9','S10','HA HA']),/压不过/);
function take(L,bank,me,hand,hist,seed,expect){
 const ev=hist.map(([x,...m])=>[(x+4-me)%4,...m]);
 const first=ev[0][0];
 const p=importSteps(L,bank,first,hand,ev);
 const str=recordText(ev,L);
 const fromText=importSteps(L,bank,first,textCards(hand.map(E.str).join(' ')),str.split('\n'));
 assert.deepEqual(fromText,p);assert.deepEqual(checkedLog(p),p.publicLog);
 setSeed(seed);
 const payload=aiPayload(p);
 if(expect){
  assert.deepEqual(payload.top,expect.top);assert.deepEqual(payload.n,expect.n);
  assert.deepEqual(E.sorted(payload.dead),E.sorted(expect.dead));
 }
 steps+=ev.length;
 pairs.push({payload,expect:expect?.i});
}
for(const d of drills)take(d.L,d.bank,d.replay.seat,d.h[0],d.replay.moves,d.seed,d);
for(let f=0;f<4;f++){
 const path=__dirname+'/end'+f+'.jsonl';
 for(const line of fs.readFileSync(path,'utf8').trim().split('\n')){
  const r=JSON.parse(line);
  const plan=r.played[0].trace;
  const hands=r.hands.map(x=>x.slice());
  let done=0;
  for(let j=0;j<plan.length;j++){
   const [s,k,v,c]=plan[j],idx=(s-r.player+4)%4;
   if(hands.some(x=>x.length===0)&&done<2){
    take(r.L,(r.bank-s+4)%2,s,hands[idx],r.hist.concat(plan.slice(0,j)),r.base);
    finished++;done++;
   }
   hands[idx]=E.minus(hands[idx],c);
  }
 }
}
console.log('Verified',pairs.length,'public logs',steps,'steps, including',finished,'finisher decisions');
fs.writeFileSync(__dirname+'/recorded.jsonl',pairs.map(x=>JSON.stringify(x)).join('\n'));
