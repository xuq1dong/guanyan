const fs=require('fs'),assert=require('node:assert/strict'),E=require('./core.cjs');
const js=fs.readFileSync(__dirname+'/ai.js','utf8').replace('/*DRILLS*/',()=>fs.readFileSync(__dirname+'/drills.json','utf8'));
const rankKey=new Function('E','clone',js+'\nreturn rankKey')(E,structuredClone);
function choose({hand,L,seed,amount}){
 const p={h:[hand,[],[],[]],n:[27,27,27,27],L,dead:[],out:[],owner:3,table:[]};
 const t=Date.now(),result=E.run({p,amount,seed,wide:true});
 assert(result.expanded&&!result.truncated&&result.regular===12&&result.groups===result.rows.length);
 const rows=result.rows.map(({m,ys})=>({m:rankKey(m,L),ev:ys.reduce((a,b)=>a+b)/amount,win:ys.filter(x=>x>0).length/amount}));
 const best=xs=>xs.slice().sort((a,b)=>b.ev-a.ev||b.win-a.win)[0];
 const base=best(rows.slice(0,12)),wide=best(rows);
 if(seed%8===0){
  const check=E.run({p,amount,seed});
  for(let j=0;j<12;j++)assert.deepEqual(check.rows[j].ys,result.rows[j].ys);
 }
 return {base,wide,n:rows.length,ms:Date.now()-t};
}
require('readline').createInterface({input:process.stdin,crlfDelay:Infinity}).on('line',s=>console.log(JSON.stringify(choose(JSON.parse(s)))));
