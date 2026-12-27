const E=require('./core.cjs'),fs=require('fs'),assert=require('node:assert/strict');
const ai=fs.readFileSync(__dirname+'/ai.js','utf8').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const get=new Function('E','clone',ai+'\n'+fs.readFileSync(__dirname+'/replay.js','utf8')+'\nreturn {verifiedDrill,drillPos,rankKey,adapt,unpack,drills}');
const {verifiedDrill,drillPos,rankKey,adapt,unpack,drills}=get(E,structuredClone);
const hands=require('./review.json');
let deals=0,moves=0,nodes=0,peak=0,unmatched=0;
for(let f=0;f<4;f++){
 const path=__dirname+'/end'+f+'.jsonl';
 for(let line of fs.readFileSync(path,'utf8').trim().split('\n')){
  const old=JSON.parse(line),i=old.i;
  const p=drillPos(i);
  p.h=hands[i];assert.equal(verifiedDrill(p),null);
  const v=E.normalize(p);
  assert(v.known&&v.total<=18);
  const z=E.exact(v);
  assert.equal(z.method,'exact');
  assert.equal(Math.max(...z.rows.map(r=>r.ys[0])),old.opt);
  const val=m=>z.rows.find(x=>JSON.stringify(rankKey(x.m,p.L))===JSON.stringify(m))?.ys[0];
  assert.equal(val(old.rl),old.rl_true);
  for(const opt of drills[i].options){if(val(opt)==null)unmatched++}
  deals++;moves+=z.rows.length;nodes+=z.nodes;peak=Math.max(peak,z.nodes);
 }
}
console.log({deals,moves,nodes,peak,unmatched});assert.equal(unmatched,0);
