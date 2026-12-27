const E=require('./core.cjs'), assert=require('node:assert/strict');
const L=5;
const id=x=>E.identify(E.code(x),L);
function kind(x,k,r=-1){
 const f=id(x).find(a=>a.k===k&&(r===-1||a.r===r));
 assert(f,x+' -> '+k+'/'+r);
 return f;
}
kind('7H 9S 9D','t',7);
kind('7H 7H','p',5);
kind('7H 4S 4C AD AH','house',2);
kind('7H 4S 4C AD AH','house',12);
kind('7H 7S 7S 7C','boom',5);
kind('7H 7H QD QS','boom',10);
kind('AS 2H 3S 4H 5H','run',3);
kind('AS 2S 3S 4S 5S','flush',3);
kind('7H 2S 3S 4S 5S','flush',4);
kind('7H 2S 3S 4S 5S','flush',3);
kind('7H 6D 8H 9C TS','run',8);
kind('AS AD 2S 2C 3D 3H','tube',1);
kind('AH AH AS 2S 2H 2D','plate',0);
kind('7H 7H 4S 4C 4D 4H 4S 4C 4D 4H','boom',2);
for(const x of ['X Y','Y 7H','2H 3H 4H 5H','AS KH 2C 3S 4C','4D 4H 4S JC 9C','X X 7H','AS AH AD AC JC'])assert(!id(x).length,x);
for(const [w,l] of [['X','7D'],['7H','AS'],['Y','X'],['7C 7S','AS AH'],['4C 4D 4S 2C 2C','3D 3S 3H AS AH'],['AS 2S 3S 4S 5S','7S 7D 7D 7S 7C'],['2S 2S 2D 2D 2C 2H','TS JS QS KS AS'],['X X Y Y','2S 2S 2D 2D 2C 2H'],['3S 4S 5D 6S 7S','AS 2H 3S 4S 5S']]){assert(E.beats(id(w)[0],id(l)[0],L),w);assert(!E.beats(id(l)[0],id(w)[0],L))}
assert.deepEqual([[0,2],[2,1,0],[0,1,3],[1,0,2],[1,0,3],[1,3]].map(E.score),[3,2,1,-1,-2,-3]);
const p=(h,tab='',owner=3,out=[])=>({h:h.map(E.code),table:E.code(tab),n:h.map(s=>E.code(s).length),owner,out,dead:[],L});
const lead=p(['3S','5C','4S','6C']);
const state=E.normalize(lead);
let st=E.advance(state,id('3S')[0]);
assert.equal(st.turn,1);for(let i=0;i<3;i++)st=E.advance(st,E.pass);assert.equal(st.turn,2);assert.equal(st.top,null);
st=E.advance(E.normalize(p(['3S 4C','5S','','AD'],'8H',2,[2])),E.pass);
assert.equal(st.turn,1);st=E.advance(st,E.pass);assert.equal(st.turn,0);assert.equal(st.top,null);
assert.throws(()=>E.normalize(p(['AS AS AS','3C','4C','5C'])));
assert.throws(()=>E.normalize(p(['AS','3C','4C','5C'],'2S 3C')));
assert.throws(()=>E.normalize(p(['AS','','4C',''],'9S',3,[1,3])));
const rng=E.random(91823);
let checked=0;
function audit(s,v,trace,out){
 let state={...s,h:v.hands};
 for(const a of trace){
  assert(state.turn===a.p);
  assert(a.m.k==='pass'?!!state.top:E.identify(a.m.c,s.L,state.top).some(x=>E.key(x)===E.key(a.m)),JSON.stringify(a.m));
  state=E.advance(state,a.m);checked++;
 }
 assert.equal(state.turn,-1);assert.deepEqual(state.out,out);
}
for(let i=0;i<55;i++){
 const h=E.deal({h:[[],[],[],[]],n:[27,27,27,27],pool:E.deck},rng).h;
 const a={h,table:[],L:i%13,dead:[],out:[],n:[27,27,27,27],owner:3};
 const s=E.normalize(a);
 const z=E.simulation(s,[],1,100+i);
 for(const r of z.rows)audit(s,z,r.trace,r.out);
 if(i<15){
  const u=E.arrange(h[0],s.L,i%2?'short':'power',12000);
  assert.deepEqual(E.sorted(u.moves.flatMap(m=>m.c)),E.sorted(h[0]));
  for(const m of u.moves)assert(E.identify(m.c,s.L).some(x=>E.key(x)===E.key(m)));
 }
}
console.log('Full-deal traces verified',checked);
let nc=0;
function brute(s,L){
 if(s.turn===-1)return E.score(s.out);
 const h=s.h[s.turn];
 let v=s.turn%2?10:-10;
 const options=s.top?[E.pass]:[];
 for(let i=1;i<2**h.length;i++)options.push(...E.identify(h.filter((c,k)=>(i>>k)&1),L,s.top));
 for(const m of options){
  let x=brute(E.advance(s,m),L);
  v=s.turn%2?Math.min(v,x):Math.max(v,x);
 }
 return v;
}
for(let j=0;j<90;j++){
 const n=[2,2,2,2];if(j%3===0)n[0]=3;
 const h=E.deal({h:[[],[],[],[]],n,pool:E.deck},rng).h;
 let a={h,table:[],L:j%13,dead:[],out:[],n,owner:3};
 if(j%2)a.table=E.minus(E.deck,h.flat()).slice(0,1);
 const s=E.normalize(a),z=E.exact(s);
 for(const r of z.rows){
  assert.equal(brute(E.advance(s,r.m),s.L),r.ys[0]);nc++;
  audit(s,z,r.trace,r.out);
  assert.equal(E.score(r.out),r.ys[0]);
 }
}
console.log('Reference checks: 90 deals, '+nc+' root moves; all matched');
