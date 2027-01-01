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
    poly(c,'#205dea',0,-6,5,-4,4,2,0,6,-4,2,-5,-4)
  }else if(type=='roll'){
    c.beginPath();c.arc(0,0,6,-1.28,4.1);c.lineWidth=2;c.stroke();
    poly(c,cream,-7,-1,-7,-8,0,-5)
  }else if(type=='multi'){
    for(let i of [-5,0,5])poly(c,i?aqua:cream,i-6,6,i+3,-7,i+6,-8,i+3,-1)
  }else if(type=='dash'){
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
  for(let [id,x,y,r] of [['attack',W-55,H-56,30],['dash',W-122,H-46,24],['guard',W-101,H-111,22],['flask',W-155,H-145,18],['roll',W-164,H-91,21],['multi',W-42,H-123,23]]){
    let time=id==='dash'?w.dashCD/.65:id==='multi'?w.rushCD/(w.wins&16?2.6:4.6):0;
    c.globalAlpha=time?.56:1;
    zone(id,x,y,r*2);oval(c,held[id]?'#945f36cf':'#07142699',x,y,r,r);
    c.strokeStyle='#ffda99bc';c.lineWidth=1.2;c.stroke();icon(id,x,y,r/15);
    c.globalAlpha=1;
    if(time){c.beginPath();c.arc(x,y,r,-PI/2,TAU*(1-time)-PI/2);c.strokeStyle=aqua;c.lineWidth=3;c.stroke()}
  }
  c.restore()
}
const powers=[
  ['BELL ECHO','LONGER FINISHER  +7 DAMAGE'],
  ['BRIAR HEART','FINISHERS RESTORE 4 HP'],
  ['MOON BLADE','FLURRY STRIKES FIVE TIMES'],
  ['JADE EDGE','DASH THEN STRIKE  +12 DAMAGE'],
  ['EMBER HASTE','FLURRY RECHARGES IN 2.6 S'],
  ['IRON BREAK','BUILD STAGGER FASTER'],
  ['FROST BREATH','FASTER STAMINA RECOVERY'],
  ['SUN EDGE','FINISHERS DEAL +6 DAMAGE']
];
function hud(){
  controls=[];
  let mobile=coarse||touchMode;
  if(scene!='play'){panel();return}
  let y=mobile?26:46;
  bar(11,y-5,100,10,w.hp/w.maxhp,'#dcb771','#a1152f','#e92e40');
  if(w.stamina<99.9||w.guard)bar(11,y+8,100,6,w.stamina/100,'#59767d','#47c497','#8ce8bc');
  for(let i=0;i<3;i++){c.globalAlpha=i<w.flask?1:.28;icon('flask',16+i*11,y+20,.89)}c.globalAlpha=1;
  if(!mobile){
    for(let [id,x,time,letter] of [['dash',62,w.dashCD/.65,'L'],['multi',94,w.rushCD/(w.wins&16?2.6:4.6),'F']]){
      c.globalAlpha=time?.45:1;icon(id,x,y+20,.65);label(letter,x-11,y+20,1,aqua);c.globalAlpha=1;
      if(time)bar(x-14,y+28,23,5,1-time,'#4f747a','#46dfcc','#d7ffff')
    }
  }
  tool('map',W-81,24);tool('sound',W-51,24);tool('pause',W-21,24);
  if(w.boss&&w.bhp>0){
    let y=H-(mobile?(W<610?190:36):57),b=min(222,W*.35);
    label(names[w.boss-1],W/2,y-10,4/3);
    bar((W-b)/2,y,b,11,w.bhp/w.bmax,'#b6b9b9','#cb6729','#ffa749');
    bar(W/2-b*.28,y+13,b*.56,5,w.stagger/100,'#38505c','#e0ebb2','#fff0ad');
    if(w.rage)label("ENRAGED",W/2,y+26,1.15,"#ff9473");
    if(w.mode===4&&w.timer>w.duration-.88)label('NOW!',X(w.bx),Y(w.by)-96,2,amber);
    if(w.intro>0&&w.intro<2.26){
      c.globalAlpha=clamp(min(w.intro,2.26-w.intro)*3);label(names[w.boss-1],W/2,H*.35,2.25);c.globalAlpha=1
    }
  }else if(!w.boss){
    let a=biome(w.x,w.y);
    label(areas[a],W/2,25,4/3);
    if(w.focus)button('use',(mobile?'':'E   ')+(w.focus<=8?'REST AT FIRE':w.focus>16?'REMATCH':'CLAIM BLESSING'),W/2,H-(mobile&&W<610?182:69))
  }
  if(w.flash>0){
    let msg=['','RESTED   +   GAME SAVED','BLESSING   +15 HP   +2 POWER','WARDEN DEFEATED','LEFT THE ARENA'][w.notice];
    c.globalAlpha=clamp(w.flash*2);
    if(w.notice===3&&!w.repeatFight){
      let [power,detail]=powers[w.reward-1];
      label(power,W/2,H*.225,2.33,amber);
      label(detail,W/2,H*.225+22,4/3,cream)
    }else label(msg,W/2,H*.225,w.notice===3?2:1.33,amber);
    c.globalAlpha=1
  }
  if(!started&&!mobile){
    label('WASD MOVE   J ATTACK   F FLURRY   SHIFT DASH   SPACE ROLL   K GUARD   Q HEAL',W/2,H-16,min(W/478,1.12),'#e7e4ce')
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
  let title=({pause:'BELLWILD',dead:'YOU FELL',win:'THE WILD IS STILL',map:'THE WILDS',powers:'SWORD POWERS',reset:'BEGIN AGAIN?'})[scene];
  label(title,x,top+28,2.66,amber);
  if(['pause','map','reset','powers'].includes(scene))tool('close',x+wide*.5-20,top+20);
  if(scene=='map'){
    let s=(wide-38)/(2*rx),u=(high-125)/(2*ry);
    c.save();c.translate(x,y-4);c.scale(s,u);
    oval(c,'#244740',0,0,rx,ry);c.clip();
    c.globalAlpha=.68;c.drawImage(ground,tw-rx,th-ry*S,2*rx,2*ry*S,-rx,-ry,2*rx,2*ry);
    c.globalAlpha=1;path(c);c.lineWidth=11;c.strokeStyle='#ac9659';c.stroke();c.restore();
    let map=([a,b])=>[x+a*s,y-4+b*u];
    for(let i=0;i<arenas.length;i++){
      let [a,b]=map(arenas[i]),won=w.wins&(1<<i);
      diamond(a,b,7,coalInk);diamond(a,b,5,won?aqua:'#ff6452');
      label(won?'CLEARED':names[i].slice(4),a,b-(i===3||i===4?23:16),1.08,won?aqua:cream);
      icon('fire',...map(camps[i]),.91);
      if(!(w.relics&(1<<i)))diamond(...map(relics[i]),4,amber)
    }
    let [px,py]=map([w.x,w.y]);oval(c,coalInk,px,py,5,5);oval(c,'#ffffff',px,py,3.5,3.5);
    label('YOU',px,py+11,1);
    for(let [i,k,col] of [[-1,'WARDEN','#ff6452'],[0,'CAMP','#ffa33e'],[1,'BLESSING',amber]]){
      let a=x+101*i;diamond(a-34,low-52,3,col);label(k,a-25,low-52,1.17,cream,'left')
    }
    button('powers','SWORD POWERS',x-82,low-24,156);button('back','RETURN',x+82,low-24,156);
  }else if(scene==='powers'){
    powers.forEach(([title,detail],i)=>{
      let known=w.wins&(1<<i),y=top+54+i*(high-120)/(powers.length-1);
      diamond(x-166,y,4,known?aqua:'#756653');
      label(known?title:names[i],x-152,y,1.24,known?amber:'#b5a692','left');
      label(known?detail:'DEFEAT THIS WARDEN',x-152,y+13,1.05,known?aqua:'#838883','left')
    });
    button('back','WORLD MAP',x,low-24)
  }else if(scene=='pause'){
    label('DEFEAT THE EIGHT WARDENS',x,top+53,4/3);
    let rows=[['WASD / ARROWS','MOVE'],['J / LEFT CLICK','SWORD COMBO'],['F','FLURRY'],['SHIFT / L','DASH OUT OF ATTACK'],['SPACE','DODGE ROLL'],['K / RIGHT CLICK','BLOCK OR PARRY'],['Q / E','HEAL / INTERACT'],['M / V','MAP / SOUND']];
    rows.forEach(([a,b],i)=>{let yy=top+75+i*(high-198)/7;label(a,x-155,yy,1.27,amber,'left');label(b,x+155,yy,1.27,cream,'right')});
    button('resume','RESUME',x,low-87,242);button('map','WORLD MAP',x-63,low-56,116);button('sound',muted?'SOUND OFF':'SOUND ON',x+63,low-56,116);
    button('reset','NEW GAME',x,low-25,242)
  }else{
    let won=scene=='win',dead=scene=='dead';
    label(dead?'RETURN TO THE LAST CAMPFIRE':won?'ALL EIGHT WARDENS HAVE FALLEN':'THIS WILL CLEAR YOUR SAVED JOURNEY.',x,y-76,4/3);
    for(let i=0;i<names.length;i++)label(names[i],x+(i<4?-86:86),y-44+23*(i%4),1.25,w.wins&(1<<i)?aqua:'#988f7f');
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
  if(a===4||a===8){
    let dx=X(w.ox),dy=Y(w.oy),sx=-sin(w.bf)*48,sy=cos(w.bf)*48*S;
    poly(c,'#ff683133',dx-sx,dy-sy,dx+sx,dy+sy,x+sx,y+sy,x-sx,y-sy);
    for(let i of [-1,1])line(c,col,1.5,dx+i*sx,dy+i*sy,x+i*sx,y+i*sy)
  }else if(a===6||a===9){
    for(let j=-2-w.rage;j<=2+w.rage;j++){
      let angle=w.bf+j*(a===6?.27:.39);line(c,a===6?'#fface6b0':'#baff62c2',1.5,x,y,x+cos(angle)*134,y+sin(angle)*134*S)
    }
  }else if(a===18){
    for(let j=0;j<4;j++){
      const u=w.bf+PI*j/2,dx=cos(u),dy=sin(u),v=24;
      poly(c,'#ff672354',x-dy*v,y+dx*v*S,x+dy*v,y-dx*v*S,
        x+dx*560+dy*v,y+(dy*560-dx*v)*S,x+dx*560-dy*v,y+(dy*560+dx*v)*S);
      for(let i of [-v,v])line(c,'#ffcc51',2,x-dy*i,y+dx*i*S,x+dx*560-dy*i,y+(dy*560+dx*i)*S)
    }
  }else if(a===16||a===17){
    arc(x,y,32+p*42,0,TAU,'#7fe2ff',2.5,'#3259da42');
    for(let j=0;j<4;j++){
      let u=w.bf+(j+.5)*PI/2;
      line(c,'#c2fcff',2,x,y,x+cos(u)*94,y+sin(u)*94*S)
    }
  }else if(a===12){
    arc(x,y,22+p*87,0,TAU,'#ffa84d',2.7,'#ff461025');
    arc(x,y,22+p*60,0,TAU,'#ffed82',2)
  }else if(w.radius){
    let f=a<=2?1.39:PI;arc(x,y,w.radius,w.bf-f,w.bf+f,col,2,'#e02e231f');
    arc(x,y,w.radius*(.46+.5*p),w.bf-f,w.bf+f,col,1.4);
    if(a===3||a===7||a===13){
      let d=w.radius;
      for(let j=0;j<8;j++){
        let k=j*PI/4;
        line(c,'#ffdf86',1.7,x+cos(k)*d,y+sin(k)*S*d,x+cos(k)*(d-8),y+sin(k)*S*(d-8))
      }
    }
  }
  c.restore()
}
function burst(x,y,count,colors,z=14,velocity=96){
  for(let i=0;i<count;i++){
    let a=Math.random()*TAU,v=Math.random()*velocity,life=.18+Math.random()*.33;
    effects.push({x,y,z,vx:v*cos(a),vy:v*sin(a),vz:Math.random()*115,life,full:life,col:colors[i%colors.length],size:1+Math.random()*3})
  }
}
function groundWarnings(){
  for(let i=0;i<shotMem.length;i+=6){
    let life=shotMem[i+4],k=shotMem[i+5];if(!life||k<9)continue;
    let x=X(shotMem[i]),y=Y(shotMem[i+1]);
    c.save();
    if(k===20){
      const f=clamp(1-life/.82);
      arc(x,y,104,0,TAU,'#ff4745',3,'#f91a3244');
      arc(x,y,104*f,0,TAU,'#fff0a4',3);
      label('COUNTER',x,y+47,1.48,cream)
    }else if(k===16){
      let r=life*176;
      arc(x,y,r,0,TAU,'#479aeeb8',18);arc(x,y,r,0,TAU,'#caffff',3);
      for(let j=0;j<24;j++)diamond(x+r*cos(j*TAU/24),y+r*S*sin(j*TAU/24),3,'#ffffff')
    }else if(k===15||k===19){
      const f=clamp(1-life/(k===15?.89:.78));
      arc(x,y,38,0,TAU,'#ff8841',2,'#ff281147');arc(x,y,38*f,0,TAU,amber,2);
      if(k===19){glow(c,x,y-80*life,21,'#ff9800');diamond(x,y-80*life,7,'#fffcbd')}
      else for(let j=0;j<4;j++)line(c,amber,1.6,x,y,x+25*cos(j*1.6),y+15*sin(j*1.6))
    }else if(k===11){
      let f=clamp(1-life/.71);
      arc(x,y,45,0,TAU,'#ff5221',2,'#ec2e185c');arc(x,y,45*f,0,TAU,'#ffe981',2);
      for(let j of [-1,1])line(c,'#ffb973',1.3,x-10,y-j*6,x+10,y+j*6)
    }else if(k===14){
      let r=81+(.92-life)*198;
      c.globalAlpha=clamp(life*3);
      arc(x,y,r,0,TAU,'#c3eeff5e',9);
      for(let j=0;j<18;j++){
        let start=j*TAU/18;
        arc(x,y,r,start,start+.345,'#edffff',3+2*cos(j*5+r*.03));
        for(let n=0;n<6;n++){
          let a=start+n*.055,d=r-3+sin(n*33+j)*6;
          box(x+cos(a)*d,y+sin(a)*d*S,1.5,1.5,'#eeffff')
        }
      }
    }else if(k===12){
      let r=22+(1.25-life)*190;
      arc(x,y,r,0,TAU,'#ff5129af',19);arc(x,y,r,0,TAU,'#ffde71',4);arc(x,y,r+5,0,TAU,cream,1.35)
    }else{
      let col=k===9?'#adfa55':'#ff9b31';
      c.globalAlpha=clamp(life*4);
      arc(x,y,24,0,TAU,col,1.55,k===9?'#64cd2aa8':'#cd270ec2');
      for(let j=0;j<7;j++){
        let u=cos(j*4.7)*18,v=sin(j*5.7)*8,phase=(j*.37+life*1.75)%1;
        oval(c,col,x+u,y+v-9*(1-phase),phase*2.8,phase*2.5)
      }
    }c.restore()
  }
}
// Project the historical blade positions with the knight's transform, so
// the ribbon always ends at the actual weapon, including a vertical cut.
function slashFX(x,y){
  let p=1-w.swing/w.span;
  let color=w.rapid?'#d4a4ff':w.combo===3&&w.wins&1?'#ffc95e':'#87efff';
  function point(v,turn){
    let k=-.12*w.moving,f=v[0]*cos(k)-(v[2]-17)*sin(k),z=17+v[0]*sin(k)+(v[2]-17)*cos(k);
    let a=w.face+turn;
    return [x+f*cos(a)-v[1]*sin(a),y+(f*sin(a)+v[1]*cos(a))*S-z*C]
  }
  let q=min(.66,p);if(q<.135||p>.74)return;
  c.save();
  c.globalAlpha=clamp((.74-p)*10.5)*clamp((p-.13)*12);
  let last;
  for(let i=21;i>=0;i--){
    let u=mix(max(.13,q-.27),q,1-i/21),v=swordPose(w,t,u),tip=point(v.tip,v.turn);
    let inside=point(add(v.tip,mul(v.f,-(1-i/21)*10)),v.turn);
    if(last){
      poly(c,color+'77',...last.tip,...tip,...inside,...last.inside);
      line(c,color,5.6*(1-i/22),...last.tip,...tip);
      line(c,'#ffffff',3.9*(1-i/22),...last.tip,...tip)
    }
    last={tip,inside}
  }
  c.restore()
}
function particles(){
  let x=X(w.x),y=Y(w.y);
  if(w.swing)slashFX(x,y);
  if(w.charge){glow(c,x,y-25,30,'#54ffc3',.44);arc(x,y,17,0,TAU*w.charge/2.2,'#abffb8',1.6)}
  if(w.mode===4&&w.boss&&w.bhp>0){
    for(let i=0;i<3;i++){
      let a=t*4+i*TAU/3;
      diamond(X(w.bx)+22*cos(a),Y(w.by)-76+6*sin(a),3,amber)
    }
  }
  if(w.guard)arc(x,y-13,24,w.face-1.12,w.face+1.12,w.parry?'#fdf4ac':'#9cdeff',2,'#7fc4ff23');
  if(w.heal){glow(c,x,y-17,44,'#83ffab',w.heal*.8);arc(x,y,17+(.75-w.heal)*25,0,TAU,'#85eaa6')}
  for(let i=0;i<shotMem.length;i+=6)if(shotMem[i+4]>0){
    let x=X(shotMem[i]),y=Y(shotMem[i+1]),kind=shotMem[i+5],col=kind===7?'#5cfeff':kind===2?'#ff982e':kind===4?'#a7ff24':'#eb7dff';
    if(kind===11){
      let z=shotMem[i+4]*380;
      line(c,'#fd632eaf',11,x,y-z,x+17,y-z-68);line(c,'#ffcd46',5,x,y-z,x+14,y-z-52);
      glow(c,x,y-z,28,'#ff6b16');diamond(x,y-z,8,'#fff68c')
    }
    if(kind>=9)continue;
    oval(c,'#040f2688',x,y,7,3);y-=12;
    line(c,col,3,x,y,x-shotMem[i+2]*.093,y-shotMem[i+3]*.093*S);
    glow(c,x,y,18,col,.96);diamond(x,y,5,cream)
  }
  for(let e of effects){
    let x=X(e.x),y=Y(e.y)-e.z;
    c.globalAlpha=clamp(e.life/e.full*2);
    if(e.star){
      let f=e.life/e.full;
      glow(c,x,y,27,'#ff8816',.71);
      for(let i=0;i<7;i++){
        let a=i*TAU/7+1.7,r=(i%2?24:15)*f;
        poly(c,i%2?'#fff6af':'#ffffff',x+cos(a)*r,y+sin(a)*r,x-3*sin(a),y+3*cos(a),x+3*sin(a),y-3*cos(a))
      }
    }else if(e.r)arc(x,y,e.r*(1-e.life/e.full),0,TAU,e.col,3*e.life/e.full);
    else box(x,y,e.size,e.size,e.col)
  }
  c.globalAlpha=1;
  if(w.hurt>.01){
    let g=c.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,W*.63);
    g.addColorStop(0,'#ba102300');g.addColorStop(1,'#f01018');c.globalAlpha=w.hurt*1.7;
    c.fillStyle=g;c.fillRect(0,0,W,H);c.globalAlpha=1
  }
}
