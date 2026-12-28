// See KSCB.md for the pinned, non-commercial data source. No identity fields retained.
const fs=require('fs'),{E,rankKey}=require('./match-audit.cjs'),{createInterface}=require('readline'),{createGunzip}=require('zlib');
const level=r=>(r+11)%13;
function check(v,key,info=''){if(!v)throw Object.assign(Error(key),{info})}
function card(x){if(x===94||x===95)return x-42;const r=x%16,s=x>>4;check(s>=1&&s<=4&&r>0&&r<=13,'card',x);return level(r)*4+s-1}
const eq=(a,b)=>E.sorted(a).join()==E.sorted(b).join();
const patterns={s:1,p:2,tube:3,t:4,plate:5,run:6,house:7,boom:8,flush:8,royal:8};
function decode({id,mi,ri,r,prior},t){
 const ev=r.events, pick=n=>ev.filter(z=>z.event_id===n), z=pick(1)[0],rs=r.result,pl=rs.players;
 const rule=JSON.parse(r.game_rule).extra,seat=u=>r.players.find(p=>p.uid===u).chair_id-1;
 const L=level(z.tiles?.[0]??z.data.hostteam.level),other=level(z.tiles?.[1]??z.data.guestteam.level);
 const bank=seat(pl.find(p=>p.is_banker).uid)%2;
 check([...new Set(r.players.map(p=>seat(p.uid)))].sort().join()==="0,1,2,3"&&pl.every(p=>!!p.is_banker===(seat(p.uid)%2===bank)),'players');
 if(ri&&rule.tribute)check(seat(prior.at(-1).players.find(p=>p.win_index===1).uid)%2===bank,'bank');
 const raw=[[],[],[],[]];
 for(const p of pick(2))raw[seat(p.uid)]=p.tiles.map(card);
 check(raw.every(h=>h.length===27)&&eq(raw.flat(),E.deck),'deal');
 const h=raw.map(a=>a.slice()),tx=pick(8).flatMap(z=>z.data),gifts=pick(6).concat(pick(7));
 check(tx.length===gifts.length&&tx.every(u=>gifts.some(e=>e.uid===u.from&&e.tiles[0]===u.tile&&e.event_id===8-u.type)),'gifts');
 for(const u of tx){const a=seat(u.from),b=seat(u.uid),x=card(u.tile);h[a]=E.minus(h[a],[x]);h[b].push(x)}
 const events=ev.filter(z=>z.event_id===3||z.event_id===4),first=seat(events[0].uid),end=[[],[],[],[]];
 for(const p of pl)end[seat(p.uid)]=(p.hand||[]).map(card);
 const used=end.map(a=>a.slice());
 for(const e of events)if(e.event_id===3)used[seat(e.uid)].push(...e.tiles.map(card));
 check(h.every((a,i)=>a.length===27&&eq(a,used[i])),'balance',[h.map((a,i)=>eq(a,used[i])),raw.map((a,i)=>eq(a,used[i]))]);
 t.balanced++;
 let states=[{b:{h,turn:first,owner:first,top:null,out:[]},path:[],amb:[]}];
 for(const [j,z] of events.entries()){
  const p=seat(z.uid),c=z.event_id===3?z.tiles.map(card):[],next=new Map();
  for(const {b,path,amb} of states){
   check(b.turn===p,'seat',[j,p,b.turn,b.out]);
   const options=c.length?E.identify(c,L,b.top).filter(m=>patterns[m.k]===z.pattern):b.top?[E.pass]:[];
   for(const m of options){
    const nb=E.advance(b,m),k=nb.top?E.key(nb.top):'',prev=next.get(k),entry=[p,...rankKey(m,L)];
    let a=amb,log=path.concat([entry]);
    if(prev){
     const ds=new Set([...prev.amb,...a]);
     for(let i=log.length-1;i>=0&&log[i]!==prev.path[i];i--)if(log[i].join()!==prev.path[i].join())ds.add(i);
     prev.amb=[...ds];
    }else next.set(k,{b:nb,path:log,amb:a});
   }
  }
  check(next.size,'action',[j,L,z.pattern,z.tiles,states.map(x=>x.b.top&&rankKey(x.b.top,L))]);
  states=[...next.values()];
 }
 const {b,path,amb}=states[0];
 check(b.turn===-1&&b.h.every((a,i)=>eq(a,end[i])),'end',[b.out,b.h.map(a=>a.length)]);
 const v=Math.abs(E.score(b.out));
 check(b.out.every((p,i)=>pl.find(u=>seat(u.uid)===p).win_index===i+1),'finish',[b.out,pl.map(p=>[p.uid,p.win_index])]);
 check((rs.win_type==null||rs.win_type===4-v)&&(rule.kind===6||rs.score==null||rs.score===v),'score',[v,rs.win_type,rs.score]);
 const kind=tx.length?'gift'+tx.length/2:pick(5).length?'anti':'none';
 return {id,mi,ri,L,other,bank,first,h:h.map(E.sorted),log:path,amb,v,kind,rule:rule.kind,score:rs.score,old:!!z.tiles};
}

function pack(q){
 const bytes=[q.L,q.bank,q.first,q.mi>>8,q.mi&255,q.ri,...q.h.flat()];
 for(const [p,k,r,c] of q.log){
  bytes.push((p<<4)|k);
  if(k)bytes.push((r<<4)|c.length,...c);
 }
 return Buffer.from(bytes).toString('base64');
}
async function main(){
 const input=process.argv[2]||__dirname+'/kscb/guandan_matches.jsonl.gz';
 check(require('crypto').createHash('sha256').update(fs.readFileSync(input)).digest('hex')==='72377a12553c85c2f3ecdc7fede553ef1382ac5465179606a623bc61f9648cfa','wrong KSCB data');
 let id=0,mi=0,count=0,steps=0;
 const t={balanced:0},out={};
 for await(const line of createInterface({input:fs.createReadStream(input).pipe(createGunzip())})){
  const prior=[];
  for(const [ri,r] of JSON.parse(line).rounds.entries()){
   const q=decode({id:id++,mi,ri,r,prior},t);prior.push(r.result);
   steps+=q.log.length;
   if(!q.amb.length){out[q.id+1]=pack(q);count++}
  }
  mi++;
 }
 check(mi===1305&&id===14823&&t.balanced===id&&count===11925&&steps===1217604,'size');
 const text=JSON.stringify(out,null,1)+'\n';
 fs.writeFileSync(__dirname+'/human-deals.json',text);
 console.log({matches:mi,hands:id,steps,count,bytes:text.length});
}
main();
