const fs=require('fs');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const lib=read('engine.js')+'\n'+read('solve.js');
fs.writeFileSync(__dirname+'/core.cjs',lib);
if(process.argv[2]!=='core'){
 fs.mkdirSync(__dirname+'/../outputs',{recursive:true});
 const css=['style.css','more.css','ai.css','study.css','practice.css','rounds.css','tally.css','training.css','match.css','series.css','rack.css','post.css','field.css','human.css','topics.css','phase.css','home.css'].map(read).join('\n');
 const js=['ui.js','results.js','editor.js','ai.js','replay.js','studies.js','practice.js','scorecard.js','recording.js','tally.js','coaching.js','backup.js','rounds.js','journal.js','guide.js','series.js','human-book.js','match-engine.js','human-play.js','match.js','match-table.js','series-view.js','rack-engine.js','rack-view.js','post-engine.js','post.js','post-view.js','human-review.js','field-core.js','field.js','field-ui.js','topic-core.js','topics.js','topic-view.js','phase-engine.js','phase-view.js','home.js','events.js'].map(read).join('\n')
  .replace('/*PHASES*/{}',()=>read('phase-bank.json'))
  .replace('/*TOPICS*/{}',()=>read('topics.json'))
  .replace('/*HUMAN*/{}',()=>read('human-deals.json'))
  .replace('/*DRILLS*/',()=>read('drills.json'))
  .replace('/*TURNS*/',()=>read('turns.json'))
  .replace('/*DISTRIBUTION*/',()=>read('distribution.json'));
 const src=read('frame.html').replace('/*STYLE*/',()=>css).replace('/*SCRIPT*/',()=>lib+'\n'+js);
 new Function(lib+'\n'+js);
 fs.writeFileSync(__dirname+'/ai_index.html',src);
}
