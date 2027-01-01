const screenCanvas=document.getElementById('view'),c=screenCanvas.getContext('2d',{alpha:false});
const coarse=matchMedia('(pointer:coarse)').matches;
let W,H,scale;
function resize(){
  let ratio=clamp(innerWidth/innerHeight,.4,2.55);
  W=round(min(860,max(480,360*ratio)));H=round(W/ratio);
  screenCanvas.width=round(W*R);screenCanvas.height=round(H*R);
  scale=min(innerWidth/W,innerHeight/H);
  screenCanvas.style.width=W*scale+'px';screenCanvas.style.height=H*scale+'px';
  c.setTransform(R,0,0,R,0,0);c.imageSmoothingEnabled=false
}
resize();addEventListener('resize',resize);
let w={},core,ptr,worldMem,siteMem,wallMem,shotMem,patrolMem,ground;
let cx,cy,camX,camY,viewVX=0,viewVY=0,started=false,scene='play',t=0,shake=0;
let effects=[],keys=new Set(),held={},queue={},last=0,debt=0;
const X=x=>round((x-cx+W/2)*R)/R,Y=y=>round(((y-cy)*S+H/2)*R)/R;
function read(){for(let i=0;i<fields.length;i++)w[fields[i]]=worldMem[i]}
function block(data){
  let p=core.blood_alloc(data.length*8,16);
  new Float64Array(core.memory.buffer,p,data.length).set(data);return [p,data.length]
}
function begin(save={}){
  debt=0;shake=0;clearInput();
  worldMem.fill(0);shotMem.fill(0);patrolMem.set(patrols.flat());effects=[];scene='play';started=false;queue={};keys.clear();held={};
  core.bw_start(ptr,...siteMem,save.wins||0,save.relics||0,save.camp||0);
  read();camX=w.x;camY=w.y;camera(1);syncMusic()
}
function sleepingBell(){
  return !w.boss && !(w.wins&1) && hypot(w.x-arenas[0][0],w.y-arenas[0][1])<530
}
function camera(dt){
  // Stay close to the knight on the approach, then frame both fighters.
  let d=hypot(w.bx-w.x,w.by-w.y);
  let inFight=w.boss?ease((2.45-w.intro)/1.28)*(w.mode===5?ease(w.timer/1.7):1):0;
  let amount=inFight*mix(.455,.29,ease((d-122)/135));
  let x=mix(w.x,w.bx,amount),y=mix(w.y,w.by,amount)-20;
  if(sleepingBell()||w.boss===1&&w.intro>1.17){
    let [u,v]=arenas[0],q=.135*clamp((490-hypot(u-w.x,v-w.y))/200)*(1-inFight);
    x=mix(x,u,q);y=mix(y,v-20,q)
  }
  if(w.boss&&w.height>0)y-=w.height*.24;
  x+=w.runX*15*(1-inFight);y+=w.runY*14*(1-inFight);
  x=clamp(x,-tw+W*.5,tw-W*.5);
  y=clamp(y,(-th+H*.5)/S,(th-H*.5)/S);
  // Analytic critically damped spring. No camera snap on dash or direction change.
  if(dt>=1){camX=x;camY=y;viewVX=viewVY=0}
  else {
    let f=w.dash?12:18,decay=Math.exp(-f*dt);
    let mx=(viewVX+(camX-x)*f)*dt,my=(viewVY+(camY-y)*f)*dt;
    camX=x+(camX-x+mx)*decay;camY=y+(camY-y+my)*decay;
    viewVX=(viewVX-f*mx)*decay;viewVY=(viewVY-f*my)*decay
  }
  cx=camX+shake*(Math.random()-.5);cy=camY+shake*(Math.random()-.5);
  shake=max(0,shake-dt*34)
}
function prop(o){
  let x=X(o.x),y=Y(o.y),f=o.scale;
  let a=scenery(o.type,o.v);
  c.save();
  if(y>Y(w.y)&&abs(w.x-o.x)<f*a.width*.4&&Y(w.y)>y-a.height*f)c.globalAlpha=.36;
  c.drawImage(a,x-f*a.width/2,y-(a.height-16)*f,a.width*f,a.height*f);c.restore();
  if(o.type=='fire'){
    c.save();c.globalCompositeOperation='lighter';
    glow(c,x,y-8,42,'#fe6c10',.6);
    for(let j=0;j<11;j++){
      let px=x+sin(j*19)*9,h=9+6*sin(t*13+j*4)+j;
      poly(c,j%2?'#ff9d1d':'#cd3b11',px-3,y+2,px-4,y-h*.52,px+sin(t*9+j)*5,y-h,px+4,y-3)
    }
    for(let i=0;i<9;i++){
      let k=(t*.7+i*.271)%1;c.globalAlpha=1-k;c.fillStyle='#ffca50';
      c.fillRect(x+cos(i)*10+sin(t*3+i)*4,y-14-37*k,1.3,2.4)
    }c.restore()
  } else if(o.type=='shrine'&&!(w.relics&(1<<o.v))){
    let z=y-34+sin(t*3)*3;
    glow(c,x,z,33,'#ffee95');poly(c,'#fff8b9',x-6,z,x,z-12,x+6,z,x,z+12);
    poly(c,'#f7ab29',x,z,x+6,z,x,z+12)
  }
}
function sleeping(){
  let [u,v]=arenas[0];
  rig({...w,boss:1,bf:atan2(w.y-v,w.x-u),mode:0,intro:2,attack:0,bhurt:0,march:0},t,false);
  let x=X(u),y=Y(v);
  c.save();c.globalAlpha=.7;c.drawImage(shadow,x-160,y-160,320,320);
  c.globalAlpha=1;glow(c,x,y,57,'#020e27',.87,.45);c.drawImage(sheet,x-160,y-160,320,320);c.restore()
}
const ghost=surface(N,N),ghostInk=ghost.getContext('2d');
const maskHero=surface(N,N),overlap=maskHero.getContext('2d');
function heroBehind(){
  return w.boss&&w.bhp>0&&Y(w.by)>Y(w.y)&&abs(w.bx-w.x)<136&&Y(w.by)-Y(w.y)<145&&w.height<38
}
function actor(player){
  let x=X(player?w.x:w.bx),y=Y(player?w.y:w.by);
  rig(w,t,player);
  c.save();c.translate(x,y);
  let fade=!player&&w.mode==5?clamp(w.timer*.92):1;
  c.globalAlpha=fade*(.67-(player?0:w.height)*.0029);c.drawImage(shadow,-160-(player?0:w.height*.88),-160+(player?0:w.height*.62*S),320,320);
  glow(c,0,0,player?19:67,'#030f2a',.86,.46);
  if(player&&w.dash){
    ghostInk.clearRect(0,0,N,N);ghostInk.drawImage(sheet,0,0);
    ghostInk.globalCompositeOperation='source-in';ghostInk.fillStyle='#58dfff';ghostInk.fillRect(0,0,N,N);
    ghostInk.globalCompositeOperation='source-over';
    c.save();c.globalCompositeOperation='lighter';
    for(let j=5;j>0;j--){
      c.globalAlpha=.51-j*.082;
      let d=min(1,(.16-w.dash)*19)*j*13;
      c.drawImage(ghost,-160-d*cos(w.rollangle),-160-d*sin(w.rollangle)*S,320,320)
    }c.restore()
  }
  if(player&&w.roll){
    for(let i=3;i>=1;i--){c.globalAlpha=.23/i;c.drawImage(sheet,-160-i*cos(w.face)*10,-160-i*sin(w.face)*6,320,320)}
  }
  c.globalAlpha=fade;
  if(player&&w.inv>0&&!w.roll&&!w.dash)c.globalAlpha=.74+sin(t*52)*.24;
  c.drawImage(sheet,-160,-160-(player?0:w.height*C),320,320);c.restore();
  // Show only the part hidden by the enemy in the blue silhouette.
  if(heroBehind()){
    if(player){
      overlap.clearRect(0,0,N,N);overlap.drawImage(sheet,0,0);
      overlap.globalCompositeOperation='source-in';overlap.fillStyle='#86d4fb';overlap.fillRect(0,0,N,N)
    }else{
      overlap.globalCompositeOperation='destination-in';
      overlap.drawImage(sheet,round((x-X(w.x))*R),round((y-Y(w.y)-w.height*C)*R));
      c.save();c.globalAlpha=.78;c.drawImage(maskHero,X(w.x)-160,Y(w.y)-160,320,320);c.restore()
    }
    overlap.globalCompositeOperation='source-over'
  }
}
function roadEnemy({x,y,k}){
  const heavy=patrolMem[k+4]===2,life=patrolMem[k+5],mode=patrolMem[k+6];
  rig({boss:heavy?10:9,bf:patrolMem[k+8],bhurt:patrolMem[k+9],mode,timer:patrolMem[k+7]},t,false);
  c.save();c.translate(X(x),Y(y));c.globalAlpha=.63;c.drawImage(shadow,-160,-160,320,320);
  c.globalAlpha=1;c.drawImage(sheet,-160,-160,320,320);
  bar(-15,-40,30,6,life/(heavy?48:34),'#251933','#be302b','#ffa45d');
  c.restore()
}
function wildlife(){
  // Resting fireflies in Moonfen and ochre leaves in the eastern canopy.
  let frost=clamp((-cy-110+cx*.085)/210),autumn=(1-frost)*clamp((cx+cy*.41-133)/230);
  let zone=biome(cx,cy);
  if(zone>2){
    c.save();
    for(let i=1;i<66;i++){
      let f=i*37.93,px=((f*7-cx+sin(t+i)*22)%W+W)%W,py=((i*i*43.73-cy*S+t*(zone===3||zone>=6?16:-32))%H+H)%H;
      c.globalAlpha=.41+.32*sin(i+t*2);
      if(zone===6)oval(c,'#e6fdff',px,py,1.4,1.4);
      else if(zone===3||zone===7)oval(c,'#ffc5f7',px,py,2.6,1.54,sin(t+i)*3);
      else{glow(c,px,py,9,'#ff561b');diamond(px,py,1.5,'#ffce4a')}
    }
    c.restore();return
  }
  if(frost+autumn<.04)return;
  c.save();
  for(let i=0;i<53;i++){
    let a=t*.75+i*2.33;
    let x=((i*137-cx*1.1+sin(a)*32-t*autumn*23)%W+W)%W;
    let y=((i*i*17-cy*.73+t*autumn*22+cos(a)*10)%H+H)%H;
    if(autumn>.2){
      c.globalAlpha=autumn*(.59+.24*sin(a));
      poly(c,i%3?'#ffbf46':'#ff7034',x-3,y-2,x+2,y-2*sin(3*a),x+4,y+1,x-1,y+2*sin(3*a))
    }else{
      c.globalAlpha=frost*(.46+.45*sin(a*2));glow(c,x,y,9,'#4cffff',.76);diamond(x,y,1.8,'#c3ffff')
    }
  }c.restore()
}
function air(){
  c.save();
  let fog=c.createLinearGradient(0,0,0,H);
  let zone=biome(cx,cy);
  fog.addColorStop(0,zone===7?'#a6389454':zone===6?'#78b4fa66':zone===5?'#b4542566':zone===4?'#9c293777':zone===3?'#674aa466':'#0059ba73');fog.addColorStop(.57,'#1269be08');fog.addColorStop(1,'#03182e54');
  c.fillStyle=fog;c.fillRect(0,0,W,H);
  c.save();c.transform(1,0,-1.78,1,0,0);c.globalCompositeOperation='screen';
  for(let i=-2;i<6;i++){
    let x=(i+.74)*317-(cx*.16+cy*.21)%317+sin(t*.31+i)*13;
    let shaft=c.createLinearGradient(x-80,0,x+80,0);
    for(let [p,a] of [[0,0],[.14,.05],[.33,.16],[.45,.14],[.5,.04],[.59,.07],[.63,.13],[.76,.02],[1,0]])shaft.addColorStop(p,'rgba(100,189,252,'+a+')');
    c.globalAlpha=.72+sin(i*2+t*.38)*.24;
    c.fillStyle=shaft;c.fillRect(x-80,0,160,H);
    let narrow=c.createLinearGradient(x-25,0,x+28,0);
    narrow.addColorStop(0,'#4ea4ff00');narrow.addColorStop(.54,'#73beff22');narrow.addColorStop(1,'#368fff00');
    c.fillStyle=narrow;c.fillRect(x-25,0,53,H)
  }
  c.restore();
  let shade=c.createRadialGradient(W*.5,H*.47,H*.17,W*.5,H*.47,hypot(W,H)*.52);
  shade.addColorStop(0,'#00112b00');shade.addColorStop(.69,'#00143824');shade.addColorStop(1,'#000d23bd');
  c.fillStyle=shade;c.fillRect(0,0,W,H);
  for(let i=0;i<126;i++){
    let x=((i*177.8-cx*1.13+sin(i+t*.71)*17)%W+W)%W,y=((i*i*43.7-cy*.71-t*4+cos(i+t)*7)%H+H)%H;
    let l=sin(t*1.5+i*3)*.5+.5;c.globalAlpha=l;c.fillStyle=i%4?'#cdefff':'#fff29d';c.fillRect(x,y,1.2,1.2);
    if(i%4==0)glow(c,x,y,4,'#ffd940',.54)
  }
  c.restore()
}
function draw(){
  if(abs(cx)+W*.5>tw-6||abs(cy)*S+H*.5>th-6)box(0,0,W,H,'#102f4e');
  c.drawImage(ground,round(tw+cx-W/2),round(th+cy*S-H/2),W,H,0,0,W,H);
  groundWarnings();warnings();
  let order=objects.filter(o=>abs(o.x-cx)<W/2+120&&(o.y-cy)*S>-H/2-50&&(o.y-cy)*S<H/2+232);
  if(!w.boss)for(let k=0;k<patrolMem.length;k+=10){
    let x=patrolMem[k+2],y=patrolMem[k+3];
    if(!patrolMem[k+5]||abs(x-cx)>W/2+70||abs(y-cy)*S>H/2+70)continue;
    order.push({type:'patrol',x,y,k});
    if(patrolMem[k+6]===1){
      let f=patrolMem[k+8],heavy=patrolMem[k+4]===2,angle=heavy?PI:PI/2;
      let r=heavy?69:47;
      arc(X(x),Y(y),r,f-angle,f+angle,'#ff7545',1.6,'#e4302452');
      arc(X(x),Y(y),r*(1-patrolMem[k+7]/(heavy?.71:.45)),f-angle,f+angle,amber,1.6)
    }
  }
  order.push({type:'hero',y:w.y});
  if(w.boss)order.push({type:'enemy',y:w.by});
  else if(sleepingBell())order.push({type:'bell',y:arenas[0][1]});
  order.sort((a,b)=>a.y-b.y);
  for(let o of order){
    if(o.type=='hero')actor(true);
    else if(o.type=='patrol')roadEnemy(o);
    else if(o.type=='enemy')actor(false);else if(o.type=='bell')sleeping();else prop(o)
  }
  air();wildlife();particles();hud()
}
function frame(ms){
  let dt=clamp((ms-last)*.001,0,.066);last=ms;
  if(scene==='play'){
    t+=dt;
    if(started){
      debt+=dt;
      while(debt>=1/120&&scene==="play"){tick(1/120);debt-=1/120}
    }
    camera(dt)
  }
  draw();requestAnimationFrame(frame)
}
async function init(){
  let result=await WebAssembly.instantiate(Uint8Array.from(atob(binary),a=>a.charCodeAt(0)));
  core=result.instance.exports;core.__wasm_call_ctors?.();
  if(baked){
    let img=new Image();img.src=baked.image;await img.decode();
    objects.push(...baked.objects);walls.push(...baked.walls);ground=img
  }else ground=makeGround();
  ptr=block(new Float64Array(fields.length))[0];
  siteMem=block(sites.flat());wallMem=block(walls);
  let sh=block(new Float64Array(32*6)),enemies=block(patrols.flat());
  patrolMem=new Float64Array(core.memory.buffer,...enemies);
  worldMem=new Float64Array(core.memory.buffer,ptr,fields.length);
  shotMem=new Float64Array(core.memory.buffer,sh[0],sh[1]);
  begin(loadSave());document.getElementById('load').remove();requestAnimationFrame(frame)
}
init().catch(err=>{document.getElementById('load').textContent=err.message;throw err})

const saveKey='bellwild.journey.v1';
function loadSave(){
  try {
    let a=JSON.parse(localStorage.getItem(saveKey));
    if(a&&Number.isInteger(a.wins)&&a.wins>=0&&a.wins<=255&&Number.isInteger(a.relics)&&a.relics>=0&&a.relics<=255&&Number.isInteger(a.camp)&&a.camp>=1&&a.camp<=camps.length)return a
  }catch{}
  return {}
}
function saveGame(){
  try{localStorage.setItem(saveKey,JSON.stringify({camp:w.camp,wins:w.wins,relics:w.relics}))}catch{}
}
let touchMode=false,fromScene='play',lastScene='play';
const pointers=new Map();
function clearInput(){held={};queue={};keys.clear();pointers.clear();pad=null}
function show(next){
  clearInput();scene=next;
  if(master)master.gain.value=muted?0:next=='play'?.55:.19;
  syncMusic()
}
function menu(action){
  unlock();sound('bell');
  if(action==='sound'){
    muted=!muted;unlock();
    if(master)master.gain.value=muted?0:scene==='play'?.55:.19;
    syncMusic();return
  }
  if(action==='back'||action==='close')show(scene=='map'?fromScene:scene=='powers'?'map':scene=='reset'?lastScene:'play');
  if(action==='pause')show('pause');
  if(action==='resume')show('play');
  if(action==='map'){fromScene=scene;show('map')}
  if(action==='powers')show('powers');
  if(action==='reset'){lastScene=scene;show('reset')}
  if(action==='retry'){let {camp,wins,relics}=w;show('play');begin({camp,wins,relics})}
  if(action==='confirm'){try{localStorage.removeItem(saveKey)}catch{}show('play');begin()}
  if(action==='use'){started=true;queue.use=.18}
}
function press(id){
  if(['attack','roll','guard','flask','use','dash','multi'].includes(id)){
    if(scene!='play')return;
    unlock();started=true;held[id]=true;queue[id]=id==="multi"?.43:.16
  }else menu(id)
}
const actions={KeyJ:'attack',KeyK:'guard',KeyE:'use',KeyQ:'flask',Space:'roll',ShiftLeft:'dash',ShiftRight:'dash',KeyL:'dash',KeyF:'multi'};
const moveKeys=['KeyA','KeyW','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||!ground)return;
  let k=e.code;
  if(moveKeys.includes(k)||actions[k])e.preventDefault();
  if(e.repeat)return;
  unlock();
  if(k==='KeyV')return menu('sound');
  if(scene=='win'||scene=='dead'){
    if(k==='Enter'||k==='Space')menu(scene=='win'?'resume':'retry');
    return
  }
  if(k==='Escape'||k==='KeyP')return menu(scene=='play'?'pause':'back');
  if(k==='KeyM'&&scene!='reset')return menu(['map','powers'].includes(scene)?'back':'map');
  if(scene!='play'){if(k==='Enter'&&scene!=='reset')menu('back');return}
  if(moveKeys.includes(k)){started=true;keys.add(k)}
  if(actions[k])press(actions[k])
});
addEventListener('keyup',e=>{keys.delete(e.code);if(actions[e.code])held[actions[e.code]]=false});
function coords(e){
  let b=screenCanvas.getBoundingClientRect();return [(e.clientX-b.x)/scale,(e.clientY-b.y)/scale]
}
screenCanvas.addEventListener('contextmenu',e=>e.preventDefault());
screenCanvas.addEventListener('pointerdown',e=>{
  if(!ground)return;e.preventDefault();let [x,y]=coords(e);unlock();
  screenCanvas.setPointerCapture(e.pointerId);
  if(e.pointerType==='touch')touchMode=true;
  let b=controls.find(b=>abs(b.x-x)<b.width/2&&abs(b.y-y)<b.height/2);
  let id=b?.id;
  if(!id&&scene==='play'){
    if(e.pointerType==='touch'){
      if(x<W/2){pad={id:e.pointerId,x,y,dx:0,dy:0};started=true}
      return
    }
    id=e.button===2?'guard':'attack'
  }
  if(id){pointers.set(e.pointerId,id);press(id)}
});
screenCanvas.addEventListener('pointermove',e=>{
  let [x,y]=coords(e);
  if(e.pointerType!=='touch'){hoverX=x;hoverY=y}
  if(pad?.id===e.pointerId){
    let f=max(29,hypot(x-pad.x,y-pad.y));pad.dx=(x-pad.x)/f;pad.dy=(y-pad.y)/f
  }
});
function release(e){
  if(pad?.id===e.pointerId)pad=null;
  let key=pointers.get(e.pointerId);if(key)held[key]=false;pointers.delete(e.pointerId)
}
addEventListener('pointerup',release);addEventListener('pointercancel',release);
addEventListener('blur',()=>{if(scene=='play'&&started&&w.hp>0)show('pause');else clearInput()});
function tick(dt){
  let k=(a,b)=>+(keys.has(a)||keys.has(b));
  let dx=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+(pad?.dx||0);
  let dy=k('KeyS','ArrowDown')-k('KeyW','ArrowUp')+(pad?.dy||0);
  let prev={...w};
  let buttons=(held.attack||queue.attack>0?1:0)|(queue.roll>0?2:0)|
    (held.guard||queue.guard>0?4:0)|(queue.flask>0?8:0)|(queue.use>0?16:0)|(queue.dash>0?32:0)|(queue.multi>0?64:0);
  core.bw_step(ptr,...siteMem,...wallMem,shotMem.byteOffset,shotMem.length,patrolMem.byteOffset,patrolMem.length,dt,dx,dy,buttons);
  read();
  for(let id of Object.keys(queue))queue[id]=max(0,queue[id]-dt);
  if(prev.boss!==w.boss || (prev.bhp>0)!==(w.bhp>0) || (prev.hp>0)!==(w.hp>0))syncMusic();
  if(prev.freeze<=0)queue.use=0;
  if(w.guard)queue.guard=0;
  if(prev.intro>1.66&&w.intro<=1.66&&w.boss===1){
    burst(w.bx,w.by,41,['#bdac8b','#786457','#f8d79f'],5,177);sound('ring');shake=4
  }
  if(w.dash>prev.dash){
    queue.dash=queue.multi=queue.attack=queue.roll=0;sound('dash');
    burst(prev.x,prev.y,20,['#389fff','#62f3ff','#a5faff'],10,90)
  }
  if(w.rushCD>prev.rushCD){queue.multi=0;sound('multi')}
  if(w.roll>prev.roll){queue.roll=0;sound('roll')}
  if(w.heal>prev.heal){if(w.heal>.5){queue.flask=0;sound('heal')}burst(w.x,w.y,20,['#fffeca','#7affd1'])}
  if(w.slashEvent){queue.attack=0;sound('slash')}
  if(w.hitEvent){
    if(w.trailKill)burst(w.targetX,w.targetY,26,['#77ffbf','#ffd94c','#ffffff'],8,98);
    sound('hit');shake=w.combo===3?4:2;
    effects.push({star:true,x:mix(w.x,w.targetX,.59),y:mix(w.y,w.targetY,.59),z:22,life:.14,full:.14});
    if(w.combo===3&&(prev.wins&1))effects.push({r:119,x:w.x,y:w.y,z:9,life:.28,full:.28,col:'#ffc955'})
    burst(mix(w.x,w.targetX,.6),mix(w.y,w.targetY,.6),17,['#fff5a9','#ffc442','#721828','#fee6da'],23,143)
  }
  if(w.defendEvent){sound('parry');burst(w.x,w.y,18,['#b3f6ff','#ffffff','#ffe8a4'],16,114)}
  if(w.castEvent){
    if(w.castEvent==3)sound('ring');
    sound([6,9].includes(w.castEvent)?'slash':'slam');shake=w.castEvent===3?8:4;
    if([11,15,19,20].includes(w.castEvent)){
      for(let j=0;j<shotMem.length;j+=6)if(shotMem[j+5]===w.castEvent&&!shotMem[j+4]){
        burst(shotMem[j],shotMem[j+1],33,['#ff5413','#ff9a1c','#ffe585'],1,139);
        if(w.castEvent===20)effects.push({r:104,x:shotMem[j],y:shotMem[j+1],z:0,life:.33,full:.33,col:'#ff9c66'});
        shotMem[j+5]=0
      }
    }else if(w.castEvent===18){
      for(let j=0;j<4;j++){
        let a=w.bf+j*PI/2-(w.mode===1?PI/4:0);
        for(let n=0;n<400;n+=16)burst(w.bx+n*cos(a),w.by+n*sin(a),3,['#fff5d0','#ffb440'],5,58)
      }
    }else if(w.radius){
      effects.push({r:w.radius,x:w.bx,y:w.by,z:0,life:.32,full:.32,col:'#fff1bc'});
      burst(w.bx,w.by,36,['#d8c393','#af9b78','#5c544b'],2,254)
    }
  }
  if(w.blowEvent){shake=6;sound('hurt');burst(w.x,w.y,18,['#cf2130','#ff5c48','#880d25'])}
  if(w.mode===4&&prev.mode!==4)sound('ring');
  if(w.mode===2&&prev.mode===1&&[3,7,13].includes(w.attack)){
    burst(w.ox,w.oy,34,['#d9c290','#ae906f','#e7d19c'],2,131);
    sound('roll')
  }
  if(w.mode===1&&prev.mode!==1&&w.boss===1&&w.attack===3)sound('ring');
  if(w.mode===2&&prev.mode!==2&&[4,8].includes(w.attack))sound('roll');
  if(w.boss&&w.bhp<=0&&prev.bhp>0){
    sound('win');shake=8;burst(w.bx,w.by,85,['#fff2a3','#ffb723','#e67b20'],50,200)
  }
  if(w.boss&&w.mode==5&&w.timer>0&&Math.random()<.43)burst(w.bx+Math.random()*70-35,w.by,2,['#ffb436','#fff4b3'],19,60);
  if(w.relics!==prev.relics||w.wins!==prev.wins||w.camp!==prev.camp||w.flash>prev.flash&&w.notice===1)saveGame();
  if(w.end&&!prev.end)show('win');
  if(w.hp<=0&&w.death<=0)show('dead');
  let step=floor(w.stride/PI);
  if(w.moving&&w.hp>0&&step>floor(prev.stride/PI)){
    let [x,y]=runStep(w,step%2?-1:1);
    y+=step%2?-4:4;
    sound('step');
    burst(w.x+x*cos(w.face)-y*sin(w.face),w.y+x*sin(w.face)+y*cos(w.face),3,['#d7c685','#939987'],1,25)
  }
  if(w.roll&&Math.random()<.42)burst(w.x,w.y,2,['#ece0c1'],1,40);
  if(wind)wind.frequency.value=540+sin(t*.46)*116;
  if(audioContext&&Math.random()<dt*.14){
    let pitch=1870+Math.random()*1200;
    tone(pitch,pitch*1.33,.22,.032);
    tone(pitch*1.2,pitch*.87,.18,.021,'sine',.18)
  }
  effects=effects.filter(e=>{
    e.life-=dt;
    if(!e.r&&!e.star){e.x+=dt*e.vx;e.y+=dt*e.vy;e.z=max(0,e.z+e.vz*dt);e.vz-=dt*355}
    return e.life>0
  })
}
