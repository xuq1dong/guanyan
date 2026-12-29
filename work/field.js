let fieldWorker=null,fieldBranch=null,fieldRetry=null;
function stopFieldJob(){
 const ctx=fieldWorker;if(!ctx)return;
 fieldWorker=null;ctx.abort.abort();ctx.worker?.terminate();ctx.reject?.(Error('停止后台分析'));
}
function fieldReady(data){
 const id=fieldId(data);
 return fieldRead().find(x=>x.id===id&&x.complete);
}
function fieldCache(data,list){
 const key=postKey(data);
 postMemory.set(key,list);
 if(postMemory.size>4)postMemory.delete(postMemory.keys().next().value);
}
async function fieldQueue(data){
 if(fieldBranch||post||fieldWorker)return;
 const bank=fieldRead(),ready=new Set(bank.filter(x=>x.complete).map(x=>x.id));
 const first=data&&!ready.has(fieldId(data))?data:archivedDeals().find(x=>!ready.has(fieldId(x.data)))?.data;
 if(!first)return;
 let list;
 try{list=postMemory.get(postKey(first))||PostEngine.timeline(first)}
 catch{return toast('有一副往局无法还原，请检查实战存档')}
 fieldCache(first,list);
 const ctx=fieldWorker={abort:new AbortController(),data:first,list};
 try{
  for(const x of list){
   if(ctx!==fieldWorker)return;
   if(x.answer?.alt||x.legal===1)continue;
   // Give a live opponent priority over background analysis.
   while(matchLive&&!game.exchange?.pending&&game.board.turn>0&&ctx===fieldWorker)await new Promise(r=>setTimeout(r,500));
   if(ctx!==fieldWorker)return;
   const answer=await postScore(ctx,x);
   if(ctx!==fieldWorker)return;
   x.answer=answer;
   if(!fieldWrite(first,list))break;
   fieldNotice();
  }
  if(ctx===fieldWorker)fieldWrite(first,list);
 }catch{if(ctx===fieldWorker)toast('部分实战暂未分析，打开逐手复盘可继续')}
 finally{
  if(ctx===fieldWorker){
   ctx.worker?.terminate();fieldWorker=null;fieldNotice();
   if(matchLive&&!post&&game?.board.turn===-1)drawMatch();
   else if(!matchLive&&mode==='train')nav();
   if(fieldReady(first))setTimeout(()=>fieldQueue(),100);
  }
 }
}
function fieldSync(ctx){
 if(ctx.demo||fieldBranch)return;
 const state=fieldWrite(ctx.data,ctx.list);
 ctx.synced=state;
}
function fieldStatus(g){
 const data=Match.snapshot(g),d=fieldReady(data);
 if(!d)return fieldWorker?'正在自动分析实战，错题将收入训练档案':'打开逐手复盘可继续分析';
 const count=d.rows.filter(x=>fieldRed(x.kind)&&!x.done).length;
 return count?'本副还有 '+count+' 手可重练':'已分析本副 · 暂无待练错题';
}
function fieldRef({row,d},top){
 return recordedMove([0,...row.ref],d.data.L,0,top);
}
function fieldOptions(){
 if(!fieldRetry)return;
 const entry=fieldFind(fieldRetry);if(!entry)return;
 const x=fieldQuestion(entry),must=[x.m,fieldRef(entry,x.top)];
 const rest=trial.filter(m=>!must.some(a=>PostEngine.same(a,m)));
 trial=must.concat(rest.splice(0,10));shuffleOptions();trial.push(...rest);
}
function fieldGrade(entry,m){
 const {key,row}=entry,x=fieldQuestion(entry),ref=fieldRef(entry,x.top);
 const same=PostEngine.same(ref,m);
 if(!fieldState(key,{tries:row.tries+1,done:same||row.done}))toast('本次重练未能保存');
 else if(fieldBranch)toast(same?'起手与复盘建议一致，已改正':'起手与建议不同，继续打完看看');
 return {same,ref};
}
function fieldContinue(entry){
 const {data}=entry.d,t=entry.row.t;
 const g=Match.resume({...data,log:data.log.slice(0,t),rule:data.rule.filter(i=>i<t)});
 if(g.board.turn!==0)throw Error('无法还原轮次');
 stopPost();stopMatchBot();stopFieldJob();closeModal();
 homeHide();
 if(!matchLive){
  matchBack=location.hash;matchLive=true;
  history.replaceState(null,'','#play');
  $('workspace').parentElement.hidden=true;$('arena').hidden=false;
 }
 fieldBranch=entry;game=g;matchPicked=[];matchLost=matchPaused=false;
 nav();drawMatch();window.scrollTo(0,0);
}
