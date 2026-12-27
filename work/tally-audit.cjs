const fs=require('fs'),E=require('./core.cjs'),assert=require('node:assert/strict');
const script=['ai.js','replay.js','recording.js','tally.js'].map(x=>fs.readFileSync(__dirname+'/'+x,'utf8')).join('\n').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const get=new Function('E','clone','seat',script+'\nreturn {importSteps,tallyStep,tallyView,tallyUndo,tallyDraft,unpack}');
const {importSteps,tallyStep,tallyView,tallyUndo,tallyDraft,unpack}=get(E,structuredClone,['我','下家','对家','上家']);
let checked=0,steps=0,finish=0,untracked=0,undos=0,ambiguous=0;
for(let f=0;f<4;f++){
 const path=__dirname+'/end'+f+'.jsonl';
 for(const line of fs.readFileSync(path,'utf8').trim().split('\n')){
  const r=JSON.parse(line),L=r.L;
  const events=r.hist.concat(r.played[0].trace).map(([s,...m])=>[(s+4-r.player)%4,...m]);
  const hand=r.hands[0].concat(...events.slice(0,r.hist.length).filter(x=>x[0]===0).map(x=>x[3]));
  const first=events[0][0],title='实战';
  const base={L,bank:(r.bank+4-r.player)%2,first,title,hand,tracking:true,log:[]};
  let t=base, free={...base,tracking:false,hand:[]};
  assert.equal(t.hand.length,27);
  const own=hand.slice();
  for(let j=0;j<events.length;j++){
   const [s,k,v,c]=events[j],p=tallyView(t);
   assert.equal(s,p.turn);
   if(p.out.length)finish++;
   const m=unpack([k,v,c],L,p.top);assert(m);
   if(k&&E.identify(c,L,p.top).length>1)ambiguous++;
   if(j===r.hist.length){
    const fromForm=importSteps(L,t.bank,first,t.hand,t.log,title);
    assert.deepEqual(E.sorted(t.hand),E.sorted(r.hands[0]));assert.deepEqual(fromForm.n,r.view.n);
    assert.deepEqual(fromForm.publicLog,events.slice(0,j));
    if(r.i%10===0){
     assert.deepEqual(importSteps(L,t.bank,first,r.hands[0],free.log,title),fromForm);
     untracked++;
    }
   }
   const nx=tallyStep(t,m);
   if(j%9===0||p.out.length||j===events.length-1){
    const undo=tallyUndo(nx);
    assert.deepEqual(undo.log,t.log);assert.deepEqual(E.sorted(undo.hand),E.sorted(t.hand));undos++;
   }
   if(s===0)for(const card of c){const i=own.indexOf(card);assert(i>=0);own.splice(i,1)}
   assert.deepEqual(E.sorted(own),E.sorted(nx.hand));
   t=nx;
   if(r.i%10===0)free=tallyStep(free,m);
   steps++;
  }
  assert.equal(tallyView(t).turn,-1);assert.deepEqual(tallyDraft(t),t);checked++;
  if(checked%50===0)console.log('games',checked);
 }
}
assert.equal(checked,200);assert.equal(untracked,20);assert(ambiguous&&finish);
const results={checked,steps,finish,untracked,undos,ambiguous};
fs.writeFileSync(__dirname+'/tally-results.json',JSON.stringify(results));console.log(results);
