// The report is allowed to hold the full deal. A practice link contains only the
// acting player's currently held cards and actions STRICTLY before that decision.
function publicDecision(q,trace,j){
 const me=trace[j][0],prior=trace===q.hist;
 const past=trace.slice(0,j);
 const history=prior?past:q.hist.concat(past);
 const hand=q.hands[(me-q.player+4)%4].slice();
 if(prior){
  for(const [p,,,c] of trace.slice(j))if(p===me)hand.push(...c);
 }else{
  for(const [p,,,c] of past)if(p===me)for(const card of c){
   const at=hand.indexOf(card);
   if(at===-1)throw Error('手牌与出牌不一致');
   hand.splice(at,1);
  }
 }
 // Sort after reconstruction to avoid revealing the order of future plays.
 hand.sort((a,b)=>a-b);
 const log=history.map(([p,...m])=>[(p-me+4)%4,...m]);
 return [q.L,(q.bank-me+4)%2,log[0]?.[0]??0,hand,log];
}
function decisionLink(q,trace,j){
 const raw=JSON.stringify(publicDecision(q,trace,j));
 return 'http://127.0.0.1:18765/#decision/'+btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
