const E=require('./core.cjs'),fs=require('fs'),assert=require('node:assert/strict');
const ai=fs.readFileSync(__dirname+'/ai.js','utf8').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const get=new Function('E','clone',ai+'\n'+fs.readFileSync(__dirname+'/replay.js','utf8')+'\nreturn {verifiedDrill,drillPos,rankKey,aiPayload,naturalTurns,replayState,unpack,drills,setSeed:s=>seed=s}');
const {verifiedDrill,drillPos,rankKey,aiPayload,naturalTurns,replayState,unpack,drills,setSeed}=get(E,structuredClone);
const out=[];
for(const d of drills){
 setSeed(d.seed);
 const turns=naturalTurns(d.i),h=d.replay;
 for(const t of turns.slice(0,-1)){
  const p=replayState(d.i,t),v=E.normalize(p);
  assert.equal(verifiedDrill(p),d.i);
  const x=aiPayload(p);
  assert.deepEqual(x.h.slice(1),[[],[],[]]);
  assert.equal(x.replay?.moves.length||0,t);
  assert.equal(v.total+p.dead.length+p.table.length,108);
  if(t>0)assert.deepEqual(x.replay.moves,h.moves.slice(0,t));
  const recorded=unpack(h.moves[t].slice(1),p.L,v.top);
  assert.ok(recorded,'cannot decode action at '+d.i+'/'+t);
  E.minus(p.h[0],recorded.c);
  assert.deepEqual(rankKey(recorded,p.L),h.moves[t].slice(1));
  out.push({i:d.i,t,x});
 }
}
console.log('Earlier decisions',out.length);
fs.writeFileSync(__dirname+'/replay-states.jsonl',out.map(x=>JSON.stringify(x)).join('\n'));
