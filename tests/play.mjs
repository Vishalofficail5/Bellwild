import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const wasm=readFileSync("build/game.wasm");
const e=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
e.__wasm_call_ctors();
const src=readFileSync('src/bellwild.blood','utf8').split('pub struct World {')[1].split('}')[0];
let keys=[...src.matchAll(/(\w+): f64/g)].map(m=>m[1]);
function buf(data){
  const ptr=e.blood_alloc(data.length*8,16);
  let view=new Float64Array(e.memory.buffer,ptr,data.length);view.set(data);
  return view;
}
const data=buf(new Float64Array(keys.length));
const w=Object.fromEntries(keys.map((k,i)=>[k,i]));
for(let k in w){let i=w[k];Object.defineProperty(w,k,{get:()=>data[i],set:v=>{data[i]=v}})}
let pts=buf([-410,310,520,290,65,-522,-670,304,263,339,-190,-489,-760,-190,36,731,718,-258]),shots=buf(new Float64Array(192)),walls=buf(JSON.parse(readFileSync("web/atlas.json","utf8")).walls);
function start(wins=0,relics=0,camp=0){
  data.fill(0);shots.fill(0);e.bw_start(data.byteOffset,pts.byteOffset,pts.length,wins,relics,camp)
}
const dt=1/120;
function tick(x=0,y=0,a=0,d=0,g=0,h=0,u=0){
  e.bw_step(data.byteOffset,pts.byteOffset,pts.length,walls.byteOffset,walls.length,shots.byteOffset,shots.length,dt,x,y,a|d<<1|g<<2|h<<3|u<<4)
}
function frames(n,...input){for(let i=0;i<n;i++)tick(...input)}
function enter(i){w.x=pts[2*i]-139;w.y=pts[2*i+1]+42;tick();assert.equal(w.boss,i+1)}
function fight(i,mode){
  let moves=new Set(),parry=0,dodge=0,taken=0;
  for(let n=0;n<120*155&&w.hp>0&&w.bhp>0;n++){
    let sx=w.bx-w.x,sy=w.by-w.y,d=Math.hypot(sx,sy);
    if(w.mode===1)moves.add(w.attack);
    let defend=mode==='skilled'&&w.mode===1&&w.timer<.48&&w.radius>0;
    let danger=mode==='skilled' && ![3,7].includes(w.attack) &&
      ((defend&&w.timer<.035)||(w.mode===2&&w.timer>w.duration-.14));
    let move=mode==='wait'||mode==='spam'&&n>85?0:1;
    tick(move*sx/d,move*sy/d,+(mode!=='wait'&&!defend&&!danger),+(danger&&w.attack===4||mode==='skilled'&&w.mode===2&&w.height>0&&w.timer<.18&&!w.roll),+(danger&&w.attack!==4),+(mode==='skilled'&&w.hp<57));
    taken+=w.blowEvent; if(w.defendEvent===2)parry++;
    if(w.roll>0)dodge++;
    assert.ok(data.every(Number.isFinite))
  }

  if(mode==='skilled'){
    assert.equal(w.bhp,0);
    assert.ok(w.hp>0 && w.wins & (1<<i));
    assert.ok(parry>0 && dodge>0);
    assert.equal(moves.size,3);
  }else if(mode==='spam'){
    assert.equal(w.hp,0);
    assert.ok(w.bhp>0);
  }
  console.log("Warden",i+1,mode,Math.round(w.clock),"s", [...moves], "parries",parry,"damage",taken)
}

start();
assert.equal(w.boss,1);
assert.equal(w.hp,100);
const x0=w.x;
frames(32,-1,0,0,1);
assert.ok(w.x<x0-67 && w.stamina<100);
frames(200,-1);
assert.equal(w.boss,0);
start(0,0,1);
w.hp=20;tick(0,0,0,0,0,1);
assert.equal(w.hp,65);
assert.equal(w.flask,2);
frames(54);
tick(0,0,0,0,0,0,1);
assert.equal(w.hp,100);
assert.equal(w.flask,3);
for(let i=0;i<3;i++){
  w.x=pts[12+i*2];w.y=pts[13+i*2]+26;
  frames(5,0,0,0,0,0,0,1);
  assert.equal(w.maxhp,115+i*15)
}
assert.equal(w.relics,7);
start(0,7,2);
assert.equal(w.maxhp,145);
assert.equal(w.camp,2);
for(let i=0;i<3;i++){
  start(0,0,1);enter(i);fight(i,'spam');
}
start(0,0,1);
for(let i=0;i<3;i++){
  enter(i);fight(i,'skilled');frames(280);
  assert.equal(w.boss,0);
  assert.equal(w.wins,(2<<i)-1);
  frames(13);assert.equal(w.boss,0)
}
assert.equal(w.end,1);
console.log("All encounters, retreat, flask, dodge, relic and ending checks passed.")
