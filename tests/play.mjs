import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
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
let pts=buf(runInNewContext(readFileSync('web/world.js','utf8')+';sites.flat()')),shots=buf(new Float64Array(192)),walls=buf(JSON.parse(readFileSync("web/atlas.json","utf8")).walls);
function start(wins=0,relics=0,camp=0){
  data.fill(0);shots.fill(0);e.bw_start(data.byteOffset,pts.byteOffset,pts.length,wins,relics,camp)
}
const dt=1/120;
function tick(x=0,y=0,a=0,d=0,g=0,h=0,u=0,dash=0,multi=0){
  e.bw_step(data.byteOffset,pts.byteOffset,pts.length,walls.byteOffset,walls.length,shots.byteOffset,shots.length,dt,x,y,a|d<<1|g<<2|h<<3|u<<4|dash<<5|multi<<6)
}
function frames(n,...input){for(let i=0;i<n;i++)tick(...input)}
function enter(i){w.x=pts[2*i]-139;w.y=pts[2*i+1]+42;tick();assert.equal(w.boss,i+1)}
function fight(i,mode){
  let moves=new Set(),parry=0,dodge=0,taken=0;
  for(let n=0;n<120*155&&w.hp>0&&w.bhp>0;n++){
    let sx=w.bx-w.x,sy=w.by-w.y,d=Math.hypot(sx,sy);
    if(w.mode===1)moves.add(w.attack);
    let defend=mode==='skilled'&&w.mode===1&&w.timer<.48&&w.radius>0;
    let danger=mode==='skilled' && ![3,7,13].includes(w.attack) &&
      ((defend&&w.timer<.035)||(w.mode===2&&w.timer>w.duration-.14));
    let move=mode==='wait'||mode==='spam'&&n>85?0:1;
    tick(move*sx/d,move*sy/d,+(mode!=='wait'&&!defend&&!danger),+(danger&&[4,8].includes(w.attack)||mode==='skilled'&&w.mode===2&&w.height>0&&w.timer<.18&&!w.roll),+(danger&&![4,8].includes(w.attack)),+(mode==='skilled'&&w.hp<57));
    taken+=w.blowEvent; if(w.defendEvent===2)parry++;
    if(w.roll>0)dodge++;
    assert.ok(data.every(Number.isFinite))
  }

  console.log('Warden',i+1,mode,Math.round(w.clock),'s', [...moves], 'parries',parry,'damage',taken,'hp',w.hp,'boss',w.bhp)
  if(mode==='skilled'){
    assert.equal(w.bhp,0);
    assert.ok(w.hp>0 && w.wins & (1<<i));
    assert.ok(dodge>0);
    if(i<3)assert.ok(parry>0);
    assert.equal(moves.size,3);
  }else if(mode==='spam'){
    assert.equal(w.hp,0);
    assert.ok(w.bhp>0);
  }

}

start();
assert.equal(w.boss,0);
frames(55,1);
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
for(let i=0;i<5;i++){
  w.x=pts[20+i*2];w.y=pts[21+i*2]+26;
  frames(5,0,0,0,0,0,0,1);
  assert.equal(w.maxhp,115+i*15)
}
assert.equal(w.relics,31);
start(0,7,2);
assert.equal(w.maxhp,145);
assert.equal(w.camp,2);
for(let i=0;i<5;i++){
  start(0,0,1);enter(i);fight(i,'spam');
}
start(0,0,1);
for(let i=0;i<5;i++){
  enter(i);fight(i,'skilled');frames(280);
  assert.equal(w.boss,0);
  assert.equal(w.wins,(2<<i)-1);
  frames(13);assert.equal(w.boss,0)
}
assert.equal(w.end,1);
console.log("All encounters, retreat, flask, dodge, relic and ending checks passed.")

// Dash during windup, contact hit stop, multi-attack and third-cut recovery.
function spar(wins=0){
  start(wins,0,1);enter(1);
  w.x=w.bx-55;w.y=w.by;w.mode=3;w.timer=6;w.bf=Math.PI;
}
function dash(dx=0,dy=0){tick(dx,dy,0,0,0,0,0,1)}
function multi(){tick(0,0,0,0,0,0,0,0,1)}
for (const phase of ['wind','hit','rapid','recovery']){
  spar();
  if (phase==='rapid')multi();
  else{
    if(phase==='recovery'){w.combo=2;w.chain=.5}
    tick(0,0,1)
  }
  if(phase==='hit'||phase==='rapid'){
    for(let i=0;i<26&&!w.freeze;i++)tick();
    assert.ok(w.hitEvent>0&&w.freeze>0);
    if(phase==='rapid')assert.ok(w.flurry>0);
  }else if(phase==='recovery'){
    frames(51);assert.ok(!w.swing&&w.lock>0)
  }
  const left=w.bhp,y=w.y;
  dash(0,-1);
  assert.ok(w.dash&&w.inv&&!w.swing&&!w.flurry&&!w.freeze&&!w.roll);
  frames(24);
  assert.ok(w.y<y-83&&w.y>y-101);
  assert.equal(w.bhp,left);
  dash();assert.ok(!w.dash&&w.dashCD>0)
}
spar();
const origin=w.x;
dash();frames(25);
assert.ok(w.x<origin-85);
// A pincer that would land this exact tick is evaded.
for(const evade of [false,true]){
  start(0,0,1);enter(0);
  w.intro=0;w.x=w.bx-65;w.y=w.by;w.ox=w.tx=w.bx;w.oy=w.ty=w.by;
  w.attack=1;w.bf=Math.PI;w.mode=2;w.duration=.32;w.timer=.21;w.radius=98;
  if(evade)dash(0,1);else tick();
  assert.equal(w.hp,evade?100:86)
}
// Each cut must deal its own damage, unlocks from the old save are live.
for(const [wins,expected,damage,heal,cd] of [[0,4,46,0,4.6],[1,4,53,0,4.6],[4,5,56,0,4.6],[29,5,63,0,2.6]]){
  spar(wins);w.hp=60;
  multi();assert.equal(w.rushCD,cd);
  let contacts=0;
  for(let n=0;n<149;n++){tick();if(w.hitEvent)contacts++}
  assert.equal(contacts,expected);
  assert.equal(w.bmax-w.bhp,damage);
  assert.equal(w.hp,60+heal);
  multi();assert.ok(!w.flurry&&w.rushCD>0)
}
start(2,0,1);enter(0);w.intro=0;w.timer=5;
w.x=w.bx-55;w.y=w.by;w.hp=60;multi();frames(150);
assert.equal(w.hp,64);
spar(8);dash();frames(27);assert.ok(w.charge>0);
w.x=w.bx-54;frames(17,0,0,1);assert.equal(w.bmax-w.bhp,20);assert.equal(w.charge,0);
for(const wins of [0,1]){
  spar(wins);w.combo=2;w.chain=.5;w.x=w.bx-116;frames(30,0,0,1);
  assert.equal(w.bmax-w.bhp,wins?23:0)
}
// Camp indices, save migration, rematch with all five powers and no repeat reward.
for(let i=0;i<5;i++){
  start(7,7,i+1);
  assert.equal(w.maxhp,145);assert.equal(w.camp,i+1);
  assert.equal(w.focus,i+1);assert.equal(w.wins,7);assert.equal(w.boss,0);
}
start(31,31,1);w.x=pts[0]-50;w.y=pts[1];tick();
assert.equal(w.focus,11);tick(0,0,0,0,0,0,1);
assert.equal(w.repeatFight,1);w.intro=0;w.bhp=1;
frames(28,0,0,1);frames(260);assert.equal(w.boss,0);assert.equal(w.wins,31);assert.equal(w.end,0);
// The first flash of a meteor is harmless. Its final frame and expanding
// shockwave are dangerous, with a safe centre behind the wave.
for(const [kind,life,dist,damage] of [[11,.5,0,0],[11,.006,0,19],[12,.75,0,0],[12,.75,119,21],[9,1,21,8],[13,1,26,0],[14,.5,166,12],[14,.5,120,0]]){
  start(0,0,1);enter(kind===9?3:4);
  shots.set([w.x+dist,w.y,0,0,life,kind]);tick();
  assert.equal(w.hp,100-damage)
}
console.log("Dash cancels, hit stop, flurry, powers, hazards, save migration and rematches passed.")
