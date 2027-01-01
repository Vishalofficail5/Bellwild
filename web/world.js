// Ground coordinates in pixels before the orthographic projection.
const S=.606, C=Math.sqrt(1-S*S), TAU=Math.PI*2, PI=Math.PI;
const {sin,cos,hypot,abs,floor,round,min,max,sqrt,atan2}=Math;
const clamp=(n,a=0,b=1)=>min(b,max(a,n)), mix=(a,b,f)=>a+(b-a)*f;
function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
const arenas=[[-615,465],[780,435],[98,-783],[-1620,-630],[1605,-735],[-1840,720],[40,1570],[1960,700]];
const camps=[[-875,459],[523,484],[-157,-750],[-1392,-767],[1375,-885],[-1580,735],[-216,1490],[1700,738]];
const relics=[[-1130,-282],[58,908],[1077,-387],[-1090,1050],[998,1125],[-2050,34],[-580,1510],[1960,-100]];
const sites=[...arenas,...camps,...relics];
const names=['THE BELL HERMIT','THE BRIAR KING','THE MOONWEAVER','THE JADE COIL','THE ASHWING',
  'THE IRON TUSK','THE FROST ORACLE','THE SUN TITAN'];
const areas=['Sunbell Hollow','Amberwood','Moonfen','Orchid Marsh','Cinder Rise','Copper Vale','Winterglass','Dawn Bastion'];
const rx=2500,ry=2100;
function biome(x,y){
  if(y>1140-.23*abs(x)||y>950&&abs(x)<900)return abs(x)<1070?6:x<0?5:7;
  if(y>80&&abs(x)>1330)return x<0?5:7;
  if(x < -1033 && y < 165-.28*(x+1033))return 3;
  if(x > 1108 && y < 90+.32*(x-1108))return 4;
  return y<-315+x*.085?2:x+0.41*y>405?1:0
}
// Junctions, campfires and shrines share the same trails on the ground and map.
const [bellCourt,king,moon,coil,ash,tusk,frost,sun]=arenas;
const junction=[65,85],fork=[-332,-480];
const trails=[
 [bellCourt,[-318,212],junction,[320,415],camps[1],king],
 [junction,[-110,-111],fork,camps[2],moon],
 [coil,camps[3],[-901,-926],camps[2]],
 [moon,[647,-957],camps[4],ash],
 [coil,relics[0],fork],
 [moon,[593,-418],relics[2],ash],
 [king,[1002,34],relics[2]],
 [bellCourt,camps[0],[-1240,558],camps[5],tusk],
 [tusk,relics[5],coil],
 [ash,relics[7],sun],
 [sun,camps[7],[1427,528],king],
 [tusk,relics[3],relics[6],camps[6],frost],
 [frost,relics[4],[1500,1094],sun],
 [bellCourt,[-381,763],relics[1],[361,666],camps[1]],
 [relics[1],[128,1190],frost],
 [camps[0],[-1026,107],relics[0]],
 [king,[881,806],relics[4]]
];
// Keep patrols away from camps, the opening walk and the arena boundaries.
// Each record stores home, position, species, HP, state, timer, heading and hit flash.
const patrols=[];
for(const [i,trail] of trails.entries()){
  let spacing=0;
  for(let j=1;j<trail.length;j++){
    const [x,y]=trail[j-1],[a,b]=trail[j],len=hypot(a-x,b-y);
    for(;spacing<len;spacing+=54){
      let u=mix(x,a,spacing/len),v=mix(y,b,spacing/len);
      if(arenas.some(([m,n])=>hypot(m-u,n-v)<380)||camps.some(([m,n])=>hypot(m-u,n-v)<310)||
         relics.some(([m,n])=>hypot(m-u,n-v)<56)||patrols.some(([m,n])=>hypot(m-u,n-v)<390))continue;
      let kind=1+(i+j+patrols.length)%2;
      patrols.push([u,v,u,v,kind,kind===1?34:48,0,0,i,0])
    }
    spacing-=len
  }
}
const objects=[],walls=[];
function place(type,x,y,v=0,r=0,scale=1) {
  objects.push({type,x,y,v,scale});
  if(r)walls.push(x,y,r*scale);
}
function path(ctx,scale=1) {
  ctx.beginPath();
  for(const trail of trails){
    ctx.moveTo(trail[0][0]*scale,trail[0][1]*scale);
    for(let i=1;i<trail.length;i++){
      let p=trail[i-1],q=trail[i],a=trail[i-2]||p,b=trail[i+1]||q;
      ctx.bezierCurveTo((p[0]+(q[0]-a[0])/6)*scale,(p[1]+(q[1]-a[1])/6)*scale,
        (q[0]-(b[0]-p[0])/6)*scale,(q[1]-(b[1]-p[1])/6)*scale,q[0]*scale,q[1]*scale)
    }
  }
}
function surface(w,h){let a=document.createElement('canvas');a.width=w;a.height=h;return a}
function poly(c,col,...xy){
  c.fillStyle=col;c.beginPath();c.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);c.closePath();c.fill()
}
function oval(c,col,x,y,rx,ry,rot=0){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,rot,0,TAU);c.fill()}
function line(c,col,w,...pts){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(...pts.slice(0,2));
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke()
}
function glow(c,x,y,r,color,alpha=1,squash=1) {
  c.save();c.translate(x,y);c.scale(1,squash);c.globalAlpha*=alpha;
  let g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()
}
const tw=rx+440, th=1580;
function makeGround(){
  const tile=surface(tw*2,th*2),g=tile.getContext('2d',{willReadFrequently:true}),rand=rng(21291);
  g.translate(tw,th);g.save();g.scale(1,S);g.strokeStyle='white';g.lineCap='round';
  for(let i=0;i<24;i++) {g.globalAlpha=.091;g.lineWidth=84-3*i;path(g);g.stroke()}
  g.restore();
  const im=g.getImageData(0,0,tw*2,th*2),data=im.data;
  const vals=Float32Array.from({length:256*256},()=>rand());
  function noise(x,y){
    let u=floor(x),v=floor(y),dx=x-u,dy=y-v;
    let i=(v&255)*256,j=((v+1)&255)*256,a=u&255,b=(u+1)&255;
    return mix(mix(vals[i+a],vals[i+b],dx),mix(vals[j+a],vals[j+b],dx),dy)
  }
  const grad=[
   [[3,19,43],[4,46,66],[9,79,66],[22,118,61],[57,159,56],[119,190,60],[203,222,79]],
   [[23,24,49],[56,41,63],[97,56,65],[149,73,51],[182,102,39],[214,145,58],[249,201,91]],
   [[10,16,47],[19,35,77],[27,60,104],[28,94,121],[26,130,142],[67,167,159],[140,214,185]],
   [[13,35,61],[28,55,71],[50,76,77],[109,102,71],[181,142,76],[234,183,90],[255,218,130]],
   [[5,24,51],[13,46,86],[18,68,116],[38,97,144],[59,137,177],[76,160,185],[130,199,209]],
   [[7,17,42],[20,33,63],[32,57,80],[41,92,87],[47,126,93],[80,163,92],[159,231,129]],
   [[19,14,39],[38,26,58],[68,46,75],[96,57,83],[135,68,69],[171,77,40],[248,127,58]],
   [[32,13,40],[57,29,51],[106,55,64],[146,76,62],[199,105,60],[235,157,88],[255,213,152]],
   [[12,27,58],[22,46,86],[42,87,132],[74,129,163],[114,178,197],[167,217,226],[230,249,255]],
   [[36,20,68],[68,45,98],[100,69,137],[135,90,155],[176,111,167],[218,144,171],[255,193,147]]
  ];
  let ramp=grad.map(g=>Array.from({length:256},(_,i)=>{let v=i/256*6,a=floor(v);return g[a].map((p,j)=>round(mix(p,g[a+1][j],v-a)))}));
  let index=0;
  for(let z=-th;z<th;z++){
    let y=z/S;
    for(let x=-tw;x<tw;x++,index+=4){
      let n=noise(x*.011,z*.016),q=noise(x*.041,z*.065),b=noise(floor(x/3)*.42,floor(z/2)*.53),u=rand();
      let shadow=noise((x+1.62*z)*.009+50,z*.009)*.6+noise(x*.005,z*.009)*.4;
      let border=x*x/(rx*rx)+y*y/(ry*ry);
      let wood=clamp((x+0.41*y-180)/465+n-.5),moon=clamp((-y-135+x*.085)/412+n-.52);
      let court=Infinity,fire=Infinity;
      for(let i=0;i<arenas.length;i++){
        court=min(court,(x-arenas[i][0])**2+(y-arenas[i][1])**2);
        fire=min(fire,(x-camps[i][0])**2+(y-camps[i][1])**2)
      }
      let marsh=clamp(min(-1033-x,165-.28*(x+1033)-y)/300+n-.25);
      let ash=clamp(min(x-1108,90+.32*(x-1108)-y)/300+n-.25);
      let south=clamp((y-1080+.23*abs(x))/205+n-.15);
      let outer=clamp((abs(x)-1130)/280+n-.4)*clamp(y/200+n-.4);
      let snow=south*clamp((1180-abs(x))/200+n-.4);
      let clearing=clamp((51500-court)/13800+(q-.5)*.7);
      let light=clamp((n*.45+shadow*.55-.49)*2.32+.49+(q-.5)*.39+(b-.5)*.14);
      light=light*(1-clearing*.28)+clearing*.142;
      let branches=noise((x+1.74*z)*.016,z*.012)*.62+noise(x*.033,z*.045)*.38;
      light=clamp(light+.06-.22*clamp((branches-.59)*6)+.04*clamp((q-.55)*5));
      let camp=clamp(1-fire/9250);
      // Broad canopy shadows break into clusters of leaf-sized flecks.
      let patch=noise((x+1.52*z)*.014+15,z*.019)*.66+q*.24+b*.10;
      let shade=clamp((patch-.61)*6.4);
      light=clamp(light+.043-.22*shade+camp*.47);
      let pathval=data[index+3]/255;
      let pathMix=clamp((pathval+(b-.5)*.29+(q-.5)*.35-.41)*6.3);
      let roadLight=clamp(light+.095+(q-.5)*.23+(b-.5)*.23+(u-.5)*.1);
      let gravel=u<.045+.3*(b>.74)?-.12:0;
      let pool=n*.66+q*.25+b*.09;
      let lake=border>1.04+(n-.5)*.07;
      let water=lake||pool>.78&&pathval>.28;
      let tone=clamp(floor(light*255+(u-.5)*13),0,255);
      let p=ramp[0][tone],w=ramp[1][tone],m=ramp[2][tone],r=ramp[water?4:3][clamp(floor((roadLight+gravel)*255),0,255)];
      if(lake)pathMix=1;
      for(let c=0;c<3;c++){
        let land=mix(mix(p[c],w[c],wood),m[c],moon);
        if(marsh)land=mix(land,ramp[5][tone][c],marsh);
        if(ash)land=mix(land,ramp[6][tone][c],ash);
        if(outer||south)land=mix(land,ramp[x<0?7:9][tone][c],max(outer,south));
        if(snow)land=mix(land,ramp[8][tone][c],snow);
        let value=mix(land,r[c],pathMix);
        if(water&&(noise(x*.029,z*.63)>.83||border<1.045&&lake))value+=42;
        if(!water){
          let cool=clamp((.51-light)*2.6);
          value+=cool*[-4,1,12][c];
          if(!moon&&!ash&&!marsh)value+=clearing*[-5,-2,3][c]
        }
        data[index+c]=value
      }
      data[index+3]=255;
    }
  }
  g.putImageData(im,0,0);
  const rgb=(i,f=1,t=0)=>'rgb('+[0,1,2].map(k=>floor(data[i+k]*f+t)).join(',')+')';
  const sample=(x,z)=>4*((round(z)+th)*tw*2+round(x)+tw);
  for(let i=0;i<70000;i++){
    let x=rand()*5100-2550,z=rand()*2540-1270;
    let id=sample(x,z),blue=data[id+2],v=rand();
    if(data[id]>data[id+1]&&data[id]>135&&blue<115&&v<.7){
      oval(g,'#301c2655',x-1,z+1,1.6+rand()*3,1.1);
      oval(g,rgb(id,1.19),x,z,1.3+rand()*2.4,1.3)
    }
  }
  // Worn flagstones with angled edges, growing progressively sparser at the centre.
  arenas.forEach(([cx,cy],i)=>{
    for(let ring=0;ring<3;ring++){
      let count=[17,24,32][ring];
      for(let j=0;j<count;j++){
        if(rand()<.17)continue;
        let a=(j+rand()*.22)*TAU/count,d=99+ring*38+rand()*14;
        let x=cx+cos(a)*d,z=(cy+sin(a)*d)*S;
        let id=sample(x,z),size=15+rand()*17;
        g.save();g.translate(x,z);g.scale(1,S);g.rotate(a+rand()*.87);
        let h=size*.5,w=h*(.83+rand()*.4),t=rand()*6;
        let pts=[-w+t,-h,w-2,-h,w,-h+3,w,h-3,w-t,h,-w+1,h,-w,-h+t];
        g.save();g.translate(1.8*sin(a)-cos(a),1.8*cos(a)+sin(a));poly(g,'#051533b0',...pts);g.restore();
        let f=.34+rand()*.37;
        let c=[0,1,2].map(k=>floor(data[id+k]*f+[39,46,41][k]));
        poly(g,'rgb('+c.join(',')+')',...pts);
        line(g,'#d9eea82e',1,-w+t,-h+1,w-2,-h+1,w-1,-h+4);
        if(rand()<.33)line(g,'#051c3540',1,-w+4,h,-w+7,h-5,-w+6,h-9,-w+13,h-12);
        for(let l=0;l<7;l++)oval(g,'#071b302c',rand()*w*1.8-w,rand()*h*1.8-h,rand()*2,1);
        g.restore()
      }
    }
  });
  // Paint blades in clusters with colours sampled from the earth underneath.
  for(let i=0;i<572000;i++){
    let x=floor(rand()*5100-2550),z=floor(rand()*2540-1270),y=z/S,id=sample(x,z);
    let dens=noise(x*.019,z*.029);
    if(x*x/(rx*rx)+y*y/(ry*ry)>1.024 || arenas.some(([a,b])=>(x-a)**2+(y-b)**2<42000+dens*4100))continue;
    if(data[id]>data[id+1]&&x+y*.41<160||data[id+2]>data[id+1]*1.32)continue;
    let v=data[id+1],l=.38+dens*1.3;
    let ink=rgb(id,.82+rand()*.51,rand()*9-6), flowers=rand()<.255&&noise(x*.012,z*.027)>.31;
    for(let j=0;j<8;j++){
      let xx=floor(x+rand()*17),zz=floor(z+rand()*6),h=1+rand()**2*6*l;
      poly(g,ink,xx-1,zz,xx+(.3+rand()*2.5)*l,zz-h,xx+1,zz);
      if(flowers&&rand()<.44){
        let r=rand(),col=r<.45?'#ffffc8':r<.62?'#fff35e':r<.8?'#a6eaff':'#ffae6a';
        g.fillStyle=col;g.globalAlpha=.54+v*.0028;g.fillRect(xx+1,round(zz-h),rand()<.5?1:2,rand()<.53?1:2);g.globalAlpha=1
      }
    }
  }
  // Patches of meadow flowers along the verges, clear of the fight.
  const meadow=rng(736);
  for(let [cx,cy] of arenas){
    for(let j=0;j<97;j++){
      let a=meadow()*TAU,r=202+meadow()*138;
      let x=cx+r*cos(a),z=(cy+sin(a)*r)*S,id=sample(x,z);
      if(data[id]>data[id+1]||data[id+1]<62)continue;
      let tint=['#e6fff9','#fff671','#eaffb5','#fee7b7'][floor(meadow()*4)];
      for(let k=0;k<17;k++){
        let u=round(x+meadow()*52-26),v=round(z+meadow()*20-10),h=2+meadow()*6;
        poly(g,'#b1dc5f63',u-1,v,u+1,v-h,u+1,v);
        if(meadow()<.68){g.fillStyle=tint;g.globalAlpha=.52+meadow()*.44;g.fillRect(u,round(v-h),1.7,1.3);g.globalAlpha=1}
      }
    }
  }
  function clear(x,y,r=0){return !sites.some(([cx,cy],n)=>hypot(cx-x,cy-y)<(n<8?233:57)+r)}
  for(let i=0;i<5600;i++){
    let x=rand()*5100-2550,y=rand()*4240-2120;if(!clear(x,y)||patrols.some(([u,v])=>hypot(x-u,y-v)<85))continue;
    let d=x*x/(rx*rx)+y*y/(ry*ry);
    if(d>1.04)continue;
    let v=biome(x,y),n=noise(x*.009+56,y*.009),q=rand(),id=sample(x,y*S);
    if(data[id]>data[id+1]&&v===0) continue;
    if(camps.some(([a,b])=>hypot(x-a,y-b)<100)||arenas.some(([a,b])=>hypot(x-a,y-b)<251))continue;
    if(n>.63&&q<.41&&clear(x,y,65)&&!sites.some(([a,b],j)=>y>b&&y-b<(j<8?505:280)&&abs(x-a)<(j<8?322:123)))place('tree',x,y,v*3+floor(rand()*3),10,.63+rand()*.63);
    else if(q>.86)place('stone',x,y,floor(rand()*3),7,.48+rand()*.97);
    else if(n>.35)place('bush',x,y,v*3+floor(rand()*3),0,.48+rand()*.84)
  }
  for(let [x,y] of patrols){
    place('sign',x+42,y-46,0,4)
  }
  arenas.forEach(([x,y],v)=>{
    for(let i=0;i<16;i++){
      let a=TAU*i/16+.055;
      if([0,7,8,9,14,15].includes(i))continue;
      let d=220+rand()*6;place(v===1&&i%2===0?'standard':v===2&&i%2===1?'crystal':v>2&&i%2?'beacon':'pillar',x+d*cos(a),y+d*sin(a),v,9,.72+rand()*.45)
    }
    for(let i of [8.6,9.5,14.5,15.25]) {
      let a=TAU*i/16;let d=232;
      place('bush',x+cos(a)*d,y+sin(a)*d,v*3,0,.88)
    }
    if(!v){
      for(let i=0;i<7;i++)place('stake',x-181+i*5,y+112+i*6,i%3,0,.65+rand()*.64)
    }
    let [u,t]=camps[v];
    let side=u>x?1:-1;
    place('fire',u,t,0,12);place('log',u+33*side,t-23,0,7);
    place('barrel',u+64*side,t-35,0,8);
    place('barrel',u+73*side,t-19,0,8);
    place('rack',u-27*side,t-59,0,9);
    place('shrine',...relics[v],v,12);
    g.globalCompositeOperation='screen';glow(g,u,t*S,105,'#ffc627',.7,.69);g.globalCompositeOperation='source-over'
  });
  for(let [x,y] of [junction,fork,[119,923],[-1026,129],[1054,12],[-1271,622]])place('sign',x,y,0,4);
  for(let i=0;i<210;i++){
    let x=rand()*4800-2400,y=rand()*4000-2000;
    if(clear(x,y,44)&&!patrols.some(([u,v])=>hypot(x-u,y-v)<50)&&hypot(x/rx,y/ry)<.97)place('ruin',x,y,biome(x,y),10,.65+rand()*.65)
  }
  for(let i=0;i<500;i++){
    let x=rand()*4800-2400,y=rand()*4000-2000;
    if(hypot(x/rx,y/ry)<.95&&clear(x,y))place(biome(x,y)>2?'beacon':y<-210?'crystal':'caps',x,y,biome(x,y),0,.23+rand()*.46)
  }
  for(let [x,y] of [[-111,-122],[56,169],[80,1011],[1004,126],[-1224,-346],[-596,-835],[-1855,-400],[-1310,545],[1924,-191],[1450,583],[-603,1491],[606,1315]]){
    if(patrols.some(([u,v])=>hypot(x-u,y-v)<82))continue;
    place('gate',x,y,biome(x,y));
    walls.push(x-42,y,11,x+42,y,11)
  }
  for(let i=0;i<18;i++){
    let a=TAU*i/18;
    place('caps',king[0]+cos(a)*234,king[1]+sin(a)*232,1,0,.53+rand()*.46)
  }
  objects.sort((a,b)=>a.y-b.y);
  for(let o of objects){
    let {type,x,y,scale:f}=o;
    if(type=='beacon'||type=='standard'||type=='crystal'||type=='tree'||type=='pillar'||type=='ruin'||type=='stake'||type=='sign'){
      let l=({beacon:76,tree:140,standard:82,crystal:47,stake:34,sign:31,ruin:37,pillar:67})[type]*f;
      let r=(type=='stake'?2:10)*f,z=y*S;
      poly(g,'#031935ae',x-r,z-5*f,x-l-r,z+l*.48-6*f,x-l+r,z+l*.48+6*f,x+r,z+4*f);
      if(type=='tree') {
        for(let p=0;p<24;p++)oval(g,'#05193743',x-l*.9+rand()*95-45,z+l*.44+rand()*40-20,l*.29,l*.145,-.38)
      }
    }
    if(type!='fire')glow(g,x-6*f,y*S,(type=='bush'?38:type=='tree'?71:24)*f,'#031533',.83,.55);
  }
  return tile
}

const sprites={};
function scenery(type,v){
  let key=type+v;
  if(sprites[key])return sprites[key];
  let tree=type=='tree',w=tree?202:type=="gate"?130:100,h=tree?209:type=="gate"?140:111,im=surface(w,h),c=im.getContext('2d');
  c.translate(w/2,h-16);
  let rand=rng(419+v*101);
  const wood='#694034',dark='#321e30',gold='#ffe28a',blue='#344d80',rock='#202e54',light='#7586a2';
  function stone(x,y,r,w=1){
    c.save();c.translate(x,y);c.scale(r*w,r);
    poly(c,rock,-1,-.2,-.81,-1,.1,-1.44,.95,-.83,1,-.09,.46,.26,-.64,.19);
    poly(c,blue,-.73,-.9,.14,-1.44,.95,-.83,.54,-.39,-.2,-.4);
    poly(c,'#53659a',.54,-.39,.95,-.83,1,-.09,.46,.26);
    poly(c,'#8291a8',-.34,-1.17,.16,-1.46,.89,-.87,.32,-.93);c.restore()
  }
  if(type=='bush'||tree){
    let zone=floor(v/3);
    let colors=[['#031b2b','#072d38','#07443d','#0e5e40','#247741','#4e9344','#84af46','#b3d652'],['#231a36','#462138','#752942','#983741','#b94b32','#e17429','#ffac35','#ffd467'],['#071732','#0c2440','#10395c','#13536b','#17798d','#239894','#42c1aa','#8aeaca'],
      ['#11132c','#261c3c','#432350','#5f295e','#9c4682','#cd629d','#f897cd','#ffc0de'],
      ['#1d122d','#3b1632','#601934','#932038','#c52928','#ed541c','#ff9425','#ffce57'],
      ['#291628','#49243b','#733237','#a04627','#ce632b','#f9953b','#ffd37d','#fff1af'],
      ['#0a1837','#112e55','#234771','#356191','#578ac4','#8ebde0','#bfeaff','#f1feff'],
      ['#261239','#381848','#622359','#873577','#b85391','#ef80ae','#ffaeb8','#ffe2ba']][zone];
    if(tree){
      for(let i=-1;i<=1;i++){
        let b=i*27;
        poly(c,dark,0,-48,6,-33,b,3,i*4,-5,-8,0,-2,-57);
        poly(c,'#4b3234',0,-72,10,-21,b,3,i*6,-8,-5,-18);
        line(c,dark,7,0,-41,i*31,-71,i*37,-93);
        line(c,wood,2,4,-42,i*32+2,-71,i*39,-96)
      }
      line(c,'#856143',3,6,-42,8,-16,16,-6);
      c.translate(0,-79)
    }
    function tuft(x,y,r){
      for(let i=0;i<205;i++){
        let a=rand()*TAU,d=sqrt(rand()),dx=cos(a)*d,dy=sin(a)*d,px=x+dx*r,py=y+dy*r*.81;
        let light=(-dy*.6+dx*.49+(1-d)*.8+rand()*.4);
        let color=colors[clamp(floor(1.1+light*4.4),0,7)];
        let b=r*(.03+rand()*.21)*(i<80?1.45:.67);
        poly(c,color,px-b,py,px+b*.8,py-b*.92,px+b*.49,py+b*.19,px+1,py+b,px-b,py+b*.3);
      }
    }
    if(tree){
      oval(c,colors[0],0,-13,57,45);
      for(let [x,y,r] of [[-18,16,33],[25,12,31],[-41,-13,32],[48,-17,25],[-8,-13,35],[-18,-47,39],[27,-42,34],[8,-70,30]])tuft(x,y,r*(.85+.24*rand()));
    }else{
      oval(c,colors[0],0,-7,20,12);
      tuft(-10,-7,13);tuft(8,-9,14);tuft(0,-16,13)
    }
  }else if(type=='gate'){
    for(let j of [-1,1]){
      for(let i=0;i<5;i++){
        let x=j*42,y=-i*13;
        poly(c,rock,x-11,y-12,x+10,y-12,x+10,y,x-11,y);
        poly(c,i%2?blue:'#41567b',x-7,y-12,x+10,y-12,x+10,y-1,x-7,y-1);
        poly(c,light,x+7,y-12,x+10,y-12,x+10,y-1,x+6,y-1);
      }
      stone(j*42,0,10,1.6);
    }
    for(let i=0;i<11;i++){
      let a=i*PI/11,b=a+PI/11-.018;
      poly(c,i%2?'#374674':'#4f6087',31*cos(a),-63-24*sin(a),52*cos(a),-63-40*sin(a),52*cos(b),-63-40*sin(b),31*cos(b),-63-24*sin(b));
      line(c,'#8c9fb2',2,52*cos(a),-63-40*sin(a),52*cos(b),-63-40*sin(b));
      for(let j=0;j<9;j++){
        let x=51*cos(a)+rand()*7-4,y=-67-38*sin(a)+rand()*5;
        poly(c,['#49854a','#c17632','#3e9095','#ac5f97','#cc482a','#e78139','#acf1ff','#ef7eb9'][v],x-6,y+4,x+5,y-6,x+4,y+3,x,y+rand()*17)
      }
    }
    poly(c,gold,0,-102,4,-95,0,-86,-4,-95);
    for(let j of [-1,1]){
      c.fillStyle='#772137';c.fillRect(j*42-6,-66,12,27);
      poly(c,gold,j*42,-59,j*42+3,-54,j*42,-49,j*42-3,-54)
    }
  }else if(type=='beacon'){
    let a=({3:'#08c8a5',5:'#ff962a',6:'#33ceff',7:'#ec45cb'})[v]||'#f5410b',b=v===6?'#ffffff':v===3?'#dcff93':'#ffd653';
    stone(0,0,12,1.6);
    poly(c,rock,-9,-5,-5,-47,5,-47,9,-5);
    poly(c,blue,-3,-4,-1,-47,5,-47,9,-5);
    for(let y of [-38,-16])line(c,gold,2,-8,y,8,y);
    poly(c,dark,-10,-41,-19,-57,19,-57,10,-41);
    line(c,gold,2,-20,-56,20,-56);
    for(let j=-2;j<=2;j++){
      let x=j*6;
      poly(c,a,x-6,-57,x+3,-90+abs(j)*9,x+6,-57);
      poly(c,b,x-4,-57,x+1,-76+abs(j)*6,x+4,-57)
    }
    glow(c,0,-64,43,a,.86);glow(c,0,-64,18,b);
  }else if(type=='standard'){
    stone(0,0,9,1.5);line(c,wood,3,0,0,0,-75);line(c,gold,2,-14,-66,14,-66);
    poly(c,'#982333',-11,-65,11,-65,11,-23,0,-15,-11,-23);
    poly(c,'#d04c2a',6,-65,11,-65,11,-23,6,-20);
    line(c,gold,1.4,-6,-50,0,-57,6,-50,0,-37,-6,-50);
    line(c,gold,2,0,-42,0,-30);oval(c,gold,0,-74,3,4)
  }else if(type=='crystal'){
    stone(0,0,8,2);
    for(let i of [-1,1,0]){
      let x=i*8,y=i?-33:-51;
      poly(c,'#176c89',x-6,-4,x-6,y+14,x,y,x+6,y+14,x+6,-4);
      poly(c,'#61dbdf',x,y,x+6,y+14,x,-7);
      poly(c,'#d0fff4',x-6,y+14,x,y,x+6,y+14,x,y+19);
      glow(c,x,y+10,24,'#4eeeff',.46)
    }
  }else if(type=='caps'){
    for(let i of [0,1,2,3]){
      let x=-12+i*8,h=6+rand()*11;
      line(c,'#f9d7a5',2.5,x,0,x,-h);
      oval(c,'#a61f28',x,-h,6,4);oval(c,'#f96433',x+1,-h-1,5,3.2);
      oval(c,'#ffefc3',x,-h-2,1.5,1)
    }
  }else if(type=='pillar'||type=='ruin'){
    let h=type=='ruin'?23:53;
    poly(c,rock,-13,-4,3,-11,13,-4,11,2,-5,4,-13,2);
    poly(c,'#293968',-10,-4,-6,-h-3,8,-h+2,10,-3,-3,2);
    poly(c,'#465c8b',-6,-h+4,8,-h+1,10,-2,-4,1);
    poly(c,'#8491a1',8,-h,12,-h-6,12,-7,10,-2);
    poly(c,['#78a74b','#df9436','#3fa79a','#d78cb9','#ee6325','#e78139','#acf1ff','#ef7eb9'][v],-9,-h,1,-h-7,13,-h-6,8,-h+2,-7,-h+4);
    for(let i=0;i<22;i++){
      let x=rand()*18-8,y=-h+3-(x+8)*.18;poly(c,'#436d42',x,y,x+2,y-1,x+.4,y+rand()*5)
    }
    if(h>30){
      poly(c,'#1b305d',-2,-21,7,-23,7,-11,-2,-10);
      line(c,gold,2,2,-38,2,-28);line(c,gold,1.5,-2,-32,7,-34);
      line(c,'#283b66',1,-2,-h+4,-3,-43,0,-42,-4,-38)
    }
    for(let j=0;j<4;j++)stone(rand()*19-10,1,rand()*3+1)
  }else if(type=='fire'){
    oval(c,'#251d28',0,0,22,13);
    for(let i=0;i<14;i++){let a=i*TAU/14;stone(cos(a)*20,sin(a)*10,4+rand()*3,1.1)}
    for(let p of [-1,1])line(c,wood,5,-10,p*6,10,-p*6)
  }else if(type=='barrel'){
    oval(c,dark,0,-9,10,13);c.fillStyle=wood;c.fillRect(-8,-18,16,17);
    for(let x of [-7,-4,0,5])line(c,'#40242f',1,x,-18,x,-1);
    for(let y of [-5,-15,-20]){
      oval(c,light,0,y,9,4.4);oval(c,wood,0,y-1,8.4,4)
    }
    oval(c,dark,0,-21,7,3);
  }else if(type=='rack'||type=='sign'){
    for(let i of type=='rack'?[-17,17]:[0])line(c,dark,3,i,0,i,-30);
    if(type=='rack'){
      for(let j of [-8,-22])line(c,wood,2,-20,j,20,j);
      for(let x of [-11,-2]){
        line(c,light,2,x,-24,x,-5);line(c,'#30253b',2,x,-32,x,-24);line(c,gold,1,x-4,-24,x+4,-24)
      }
      poly(c,'#a31a32',6,-22,18,-22,18,-7,13,-5,6,-9);oval(c,gold,12,-14,2,2)
    }else{
      poly(c,wood,-14,-32,11,-32,17,-27,10,-22,-14,-22);
      line(c,gold,1,-8,-27,9,-27,5,-30);line(c,gold,1,9,-27,5,-24)
    }
  }else if(type=='stake'){
    let x=v*6-6;poly(c,dark,-2,0,x-2,-26,x,-33,x+2,-26,2,0);line(c,wood,1,1,-1,x+1,-28)
  }else if(type=='log'){
    line(c,dark,14,-11,5,12,-14);line(c,wood,9,-11,3,12,-16);
    oval(c,'#9c6648',-12,4,6,7,-.9);oval(c,wood,-12,5,4,5,-.9)
  }else if(type=='stone'){
    stone(0,-2,12+v*2,1.3);stone(-12,1,6);stone(11,2,4)
  }else if(type=='shrine'){
    for(let j=0;j<3;j++){
      let r=26-j*6;oval(c,rock,0,-j*6,r,r*.43);oval(c,light,0,-j*6-3,r,r*.43)
    }
    for(let i of [-1,1]){
      poly(c,blue,i*19,-12,i*24,-52,i*11,-36,i*11,-12);
      line(c,gold,2,i*18,-16,i*21,-43)
    }
  }
  return sprites[key]=im
}
