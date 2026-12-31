// Five-by-seven lettering stays crisp at the internal pixel resolution.
const alphabet={
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101711110f',H:'1111111f111111',I:'0e04040404040e',J:'0702020212120c',K:'11121418141211',L:'1010101010101f',M:'111b1515111111',N:'11111915131111',O:'0e11111111110e',P:'1e11111e101010',Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',U:'1111111111110e',V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',Y:'11110a04040404',Z:'1f01020408101f',
 0:'0e11131519110e',1:'040c040404040e',2:'0e11010204081f',3:'1e01010e01011e',4:'02060a121f0202',5:'1f10101e01011e',6:'0e10101e11110e',7:'1f010204080808',8:'0e11110e11110e',9:'0e11110f01010e','/':'01010204081010','+':'0004041f040400','-':'0000000e000000','!':'04040404040004','.':'00000000000606','?':'0e110106040004','>':'00100804081000',':':'00040400040400'
};
const cream='#fff4cf',amber='#f5c86b',aqua='#9df1df',coalInk='#071427';
const letters=new Map();
function label(txt,x,y,size=1.34,color=cream,align='center'){
  txt=String(txt).toUpperCase();let key=txt+color;
  let a=letters.get(key);
  if(!a){
    a=surface(txt.length*6+1,9);let b=a.getContext('2d');
    for(let f of [1,0]){
      b.fillStyle=f?'#051122':color;
      for(let i=0;i<txt.length;i++){
        let glyph=alphabet[txt[i]];if(!glyph)continue;
        for(let y=0;y<7;y++){
          let bits=parseInt(glyph.slice(y*2,y*2+2),16);
          for(let j=0;j<5;j++)if(bits&(16>>j))b.fillRect(i*6+j+f,y+f,1,1)
        }
      }
    }
    if(letters.size>230)letters.clear();letters.set(key,a)
  }
  let dx=align=='left'?0:align=='right'?a.width*size:a.width*size*.5;
  c.drawImage(a,round((x-dx)*R)/R,round((y-3.5*size)*R)/R,a.width*size,a.height*size)
}
function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function diamond(x,y,r,color){poly(c,color,x,y-r,x+r,y,x,y+r,x-r,y)}
function bar(x,y,width,height,amount,border,fill,lit){
  box(x-1,y-1,width+2,height+2,'#02132cbe');
  box(x,y,width,height,border);box(x+1,y+1,width-2,height-2,'#111425');
  let n=round((width-4)*clamp(amount));
  if(n>0){box(x+2,y+2,n,height-4,fill);box(x+2,y+2,n,(height-4)*.46,lit)}
}
function icon(type,x,y,s=1){
  c.save();c.translate(x,y);c.scale(s,s);
  c.strokeStyle=cream;c.lineWidth=1.22;c.lineJoin='round';
  if(type=='map'){
    line(c,cream,1.12,-7,6,-7,-4,-2.5,-6.2,2.5,-4.1,7,-6,7,4,2,6,-2.5,4,-7,6);
    for(let i of [-1,1])line(c,cream,1,2.5*i,-5+i,2.5*i,5+i)
  }else if(type=='sound'){
    poly(c,cream,-7,-2,-4,-2,0,-6,0,6,-4,2,-7,2);
    if(muted){line(c,cream,1.5,3,-3,8,3);line(c,cream,1.5,3,3,8,-3)}
    else for(let r of [4,7]){c.beginPath();c.arc(-.5,0,r,-.85,.85);c.stroke()}
  }else if(type=='pause'){for(let i of [-1,1])box(i*3-1.45,-5.5,2.9,11,cream)}
  else if(type=='close'){for(let i of [-1,1])line(c,cream,1.6,-5,5*i,5,-5*i)}
  else if(type=='flask'){
    box(-2,-5,4,2,amber);box(-1.5,-3,3,3,cream);
    poly(c,cream,0,-2,3.5,0,3.5,3,2,5,-2,5,-3.5,3,-3.5,0);
    box(-2.4,.3,4.8,3.3,'#ec3548');box(-1,0,1.5,1.5,cream)
  }else if(type=='attack'){
    poly(c,cream,-6,3,4,-8,9,-9,7,-4,-3,6);
    line(c,amber,2,-8,1,-1,8);line(c,amber,2,-4,5,-8,9)
  }else if(type=='guard'){
    poly(c,cream,0,-8,7,-5,6,3,0,9,-6,3,-7,-5);
    poly(c,'#9a253c',0,-6,5,-4,4,2,0,6,-4,2,-5,-4)
  }else if(type=='roll'){
    for(let i of [-4,3])line(c,cream,2.4,i-3,-6,i+2,0,i-3,6)
  }else if(type=='fire'){
    poly(c,'#ff8a32',-5,4,-6,-2,-3,0,0,-9,4,-1,5,-3,5,4,0,6);
    poly(c,'#fff092',-2,4,0,-2,2,4)
  }
  c.restore()
}
let controls=[],hoverX=-10,hoverY=-10,pad=null;
function zone(id,x,y,width,height=width){
  let hot=abs(hoverX-x)<width*.5&&abs(hoverY-y)<height*.5;
  controls.push({id,x,y,width,height});return hot
}
function tool(id,x,y){
  let hover=zone(id,x,y,28,28);
  c.save();c.globalAlpha=hover?1:.87;
  box(x-11,y-11,22,22,hover?'#483c2cbd':'#07172994');
  icon(id,x,y);c.restore();
  if(hover&&!coarse)label(({pause:'ESC',sound:'V',map:'M',close:'ESC'})[id],x,y+18,1)
}
function button(id,title,x,y,width=164){
  let hot=zone(id,x,y,width,26);
  box(x-width/2,y-12,width,24,hot?cream:'#ab925f');
  box(x-width/2+1,y-11,width-2,22,hot?'#3d3830':'#13293a');
  if(hot){diamond(x-width*.5+10,y,3,amber);diamond(x+width*.5-10,y,3,amber)}
  label(title,x,y,4/3,hot?amber:cream)
}
function mobileControls(){
  c.save();
  let j=pad||{x:72,y:H-70,dx:0,dy:0};
  oval(c,'#05112662',j.x,j.y,43,43);c.lineWidth=1.2;c.strokeStyle='#fff6c074';c.stroke();
  oval(c,'#ffefc08f',j.x+j.dx*29,j.y+j.dy*29,15,15);
  for(let [id,x,y,r] of [['attack',W-55,H-56,30],['roll',W-122,H-46,23],['guard',W-99,H-104,21],['flask',W-41,H-121,17]]){
    zone(id,x,y,r*2);oval(c,held[id]?'#945f36cf':'#07142699',x,y,r,r);
    c.strokeStyle='#ffda99bc';c.lineWidth=1.2;c.stroke();icon(id,x,y,r/15)
  }
  c.restore()
}
function hud(){
  controls=[];
  let mobile=coarse||touchMode;
  if(scene!='play'){panel();return}
  let y=24;
  bar(17,y-5,114,11,w.hp/w.maxhp,'#dcb771','#a1152f','#e92e40');
  if(w.stamina<99.9||w.guard)bar(17,y+8,114,6,w.stamina/100,'#59767d','#47c497','#8ce8bc');
  for(let i=0;i<3;i++){c.globalAlpha=i<w.flask?1:.28;icon('flask',22+i*12,y+21,.89)}c.globalAlpha=1;
  tool('map',W-81,24);tool('sound',W-51,24);tool('pause',W-21,24);
  if(w.boss&&w.bhp>0){
    let y=H-(mobile?(W<580?172:34):54),b=min(260,W*.365);
    label(names[w.boss-1],W/2,y-11,4/3);
    bar((W-b)/2,y,b,11,w.bhp/w.bmax,'#b6b9b9','#cb6729','#ffa749');
    bar(W/2-b*.28,y+13,b*.56,5,w.stagger/100,'#38505c','#e0ebb2','#fff0ad');
    if(w.mode===4&&w.timer>w.duration-.88)label('NOW!',X(w.bx),Y(w.by)-96,2,amber);
    if(w.intro>0&&w.intro<2.26){
      c.globalAlpha=clamp(min(w.intro,2.26-w.intro)*3);label(names[w.boss-1],W/2,H*.34,2.66);c.globalAlpha=1
    }
  }else if(!w.boss){
    let a=w.y<-210+w.x*.085?2:w.x+.41*w.y>270?1:0;
    label(areas[a],W/2,25,4/3);
    if(w.focus)button('use',(mobile?'':'E   ')+(w.focus<=3?'REST AT FIRE':'CLAIM BLESSING'),W/2,H-(mobile&&W<580?167:69))
  }
  if(w.flash>0){
    let msg=['','RESTED   +   GAME SAVED','BLESSING   +15 HP   +2 POWER','WARDEN DEFEATED','LEFT THE ARENA'][w.notice];
    c.globalAlpha=clamp(w.flash*2);label(msg,W/2,H*.235,w.notice===3?2.66:1.33,amber);c.globalAlpha=1
  }
  if(!started&&!mobile){
    label('WASD  MOVE     J  ATTACK     SPACE  ROLL     K  GUARD     Q  HEAL',W/2,H-15,min(W/418,1.18),'#e7e4ce')
  }
  if(mobile)mobileControls();
  screenCanvas.style.cursor=controls.some(b=>abs(hoverX-b.x)<b.width/2&&abs(hoverY-b.y)<b.height/2)?'pointer':'default'
}
function panel(){
  let x=W/2,y=H/2;
  box(0,0,W,H,'#03101fde');
  let wide=min(W-42,420),high=min(H-14,363);
  box(x-wide/2,y-high/2,wide,high,'#967e51');box(x-wide/2+1,y-high/2+1,wide-2,high-2,'#0b1e2d');
  for(let i of [-1,1])for(let j of [-1,1])diamond(x+wide*i/2,y+high*j/2,3,amber);
  let top=y-high*.5,low=y+high*.5;
  let title=({pause:'BELLWILD',dead:'YOU FELL',win:'THE WILD IS STILL',map:'THE WILDS',reset:'BEGIN AGAIN?'})[scene];
  label(title,x,top+28,2.66,amber);
  if(['pause','map','reset'].includes(scene))tool('close',x+wide*.5-20,top+20);
  if(scene=='map'){
    let s=(high-108)/2100;
    c.save();c.translate(x,y-4);c.scale(s,s*.86);
    oval(c,'#244740',0,0,1110,1020);c.save();c.clip();
    c.globalAlpha=.48;c.drawImage(ground,tw-1120,th-1020*S,2240,2040*S,-1120,-1020,2240,2040);c.restore();
    c.save();c.beginPath();c.ellipse(0,0,1110,1020,0,0,TAU);c.clip();path(c);c.lineWidth=12;c.strokeStyle='#ac9659';c.stroke();c.restore();c.restore();
    let map=([a,b])=>[x+a*s,y-4+b*s*.86];
    for(let i=0;i<3;i++){
      let [a,b]=map(arenas[i]),won=w.wins&(1<<i);
      diamond(a,b,7,coalInk);diamond(a,b,5,won?aqua:'#ff6452');
      label(won?'CLEARED':names[i].slice(4),a,b-16,1.13,won?aqua:cream);
      icon('fire',...map(camps[i]),.91);
      if(!(w.relics&(1<<i)))diamond(...map(relics[i]),4,amber)
    }
    let [px,py]=map([w.x,w.y]);oval(c,coalInk,px,py,5,5);oval(c,'#ffffff',px,py,3.5,3.5);
    label('YOU',px,py+10,1);
    for(let [i,k,col] of [[-1,'WARDEN','#ff6452'],[0,'CAMP','#ffa33e'],[1,'BLESSING',amber]]){
      let a=x+101*i;diamond(a-34,low-52,3,col);label(k,a-25,low-52,1.17,cream,'left')
    }
    button('back','RETURN',x,low-24);
  }else if(scene=='pause'){
    label('DEFEAT ALL THREE WARDENS',x,top+56,4/3);
    let rows=[['WASD / ARROWS','MOVE'],['J / LEFT CLICK','SWORD COMBO'],['K / RIGHT CLICK','BLOCK OR PARRY'],['SPACE / SHIFT','DODGE ROLL'],['Q / E','HEAL / INTERACT'],['M / V','MAP / SOUND']];
    rows.forEach(([a,b],i)=>{label(a,x-149,top+84+i*17,1.27,amber,'left');label(b,x+149,top+84+i*17,1.27,cream,'right')});
    label('GUARD JUST BEFORE A HIT TO PARRY.',x,top+197,1.17,aqua);
    label('REST AT FIRES TO REFILL YOUR FLASKS.',x,top+213,1.17,aqua);
    button('resume','RESUME',x,low-87,242);button('map','WORLD MAP',x-63,low-56,116);button('sound',muted?'SOUND OFF':'SOUND ON',x+63,low-56,116);
    button('reset','NEW GAME',x,low-25,242)
  }else{
    let won=scene=='win',dead=scene=='dead';
    label(dead?'RETURN TO THE LAST CAMPFIRE':won?'ALL THREE WARDENS HAVE FALLEN':'THIS WILL CLEAR YOUR SAVED JOURNEY.',x,y-56,4/3);
    for(let i=0;i<3;i++)label(names[i],x,y-19+19*i,4/3,w.wins&(1<<i)?aqua:'#988f7f');
    if(!dead)button(won?'resume':'confirm',won?'KEEP EXPLORING':'START OVER',x,y+69);
    button(dead?'retry':won?'reset':'back',dead?'RISE AGAIN':won?'NEW GAME':'CANCEL',x,y+101)
  }
  screenCanvas.style.cursor='pointer'
}
function arc(x,y,r,a,b,col,width=1.5,fill=null){
  c.save();c.translate(x,y);c.scale(1,S);c.strokeStyle=col;c.lineWidth=width;
  c.beginPath();c.arc(0,0,r,a,b);c.stroke();
  if(fill){c.lineTo(0,0);c.closePath();c.fillStyle=fill;c.fill()}
  c.restore()
}
function warnings(){
  if(!w.boss||w.mode!=1&&w.mode!=2)return;
  let a=w.attack,p=w.mode==2?1:1-w.timer/w.duration;
  let x=X(w.tx),y=Y(w.ty),col=w.boss==3?'#ffa1e0':'#ff5434';
  if(w.impacted)return;
  c.save();c.globalAlpha=.48+p*.48;
  if(a==4){
    let dx=X(w.ox),dy=Y(w.oy),sx=-sin(w.bf)*44,sy=cos(w.bf)*44*S;
    poly(c,'#ff683133',dx-sx,dy-sy,dx+sx,dy+sy,x+sx,y+sy,x-sx,y-sy);
    for(let i of [-1,1])line(c,col,1.5,dx+i*sx,dy+i*sy,x+i*sx,y+i*sy)
  }else if(a==6){
    for(let j=-2-w.rage;j<=2+w.rage;j++){
      let angle=w.bf+j*.27;line(c,'#fface67a',1.5,x,y,x+cos(angle)*134,y+sin(angle)*83)
    }
  }else{
    let f=a<=2?1.39:PI;arc(x,y,w.radius,w.bf-f,w.bf+f,col,2,'#e02e231f');
    arc(x,y,w.radius*(.46+.5*p),w.bf-f,w.bf+f,col,1.4);
  }
  c.restore()
}
function burst(x,y,count,colors,z=14,velocity=96){
  for(let i=0;i<count;i++){
    let a=Math.random()*TAU,v=Math.random()*velocity,life=.18+Math.random()*.33;
    effects.push({x,y,z,vx:v*cos(a),vy:v*sin(a),vz:Math.random()*115,life,full:life,col:colors[i%colors.length],size:1+Math.random()*3})
  }
}
function particles(){
  let x=X(w.x),y=Y(w.y);
  if(w.boss&&w.bhp>0&&Y(w.by)>y&&abs(X(w.bx)-x)<88&&Y(w.by)-y<98&&w.height<38){
    c.save();c.globalAlpha=.74;c.globalCompositeOperation='screen';rig(w,t,true);c.drawImage(sheet,x-160,y-160,320,320);c.restore()
  }
  if(w.swing>.02){
    let phase=clamp((.32-w.swing)/.264),sign=w.combo==2?-1:1;
    let f=w.swingface+(w.combo==3?-3+phase*6.5:(-2.23+4.1*phase)*sign);
    c.save();c.globalAlpha=clamp((.32-w.swing)*18)*clamp(w.swing*11);
    for(let i=0;i<14;i++){
      let a=f-i*.163*sign,b=a-.18*sign,r=49-i*.34;
      arc(x,y-17,r,min(a,b),max(a,b),'#efffff',4.9-i*.31);
      arc(x,y-17,r-3,min(a,b),max(a,b),'#7de8ff9c',2-i*.11)
    }c.restore()
  }
  if(w.guard)arc(x,y-13,24,w.face-1.12,w.face+1.12,w.parry?'#fdf4ac':'#9cdeff',2,'#7fc4ff23');
  if(w.heal){glow(c,x,y-17,44,'#83ffab',w.heal*.8);arc(x,y,17+(.75-w.heal)*25,0,TAU,'#85eaa6')}
  for(let i=0;i<shotMem.length;i+=6)if(shotMem[i+4]>0){
    let x=X(shotMem[i]),y=Y(shotMem[i+1]),col=shotMem[i+5]===2?'#ff982e':'#eb7dff';
    oval(c,'#040f2688',x,y,7,3);y-=12;
    line(c,col,3,x,y,x-shotMem[i+2]*.093,y-shotMem[i+3]*.093*S);
    glow(c,x,y,18,col,.96);diamond(x,y,5,cream)
  }
  for(let e of effects){
    let x=X(e.x),y=Y(e.y)-e.z;
    c.globalAlpha=clamp(e.life/e.full*2);
    if(e.r)arc(x,y,e.r*(1-e.life/e.full),0,TAU,e.col,3*e.life/e.full);
    else box(x,y,e.size,e.size,e.col)
  }
  c.globalAlpha=1;
  if(w.hurt>.01){
    let g=c.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,W*.63);
    g.addColorStop(0,'#ba102300');g.addColorStop(1,'#f01018');c.globalAlpha=w.hurt*1.7;
    c.fillStyle=g;c.fillRect(0,0,W,H);c.globalAlpha=1
  }
}
