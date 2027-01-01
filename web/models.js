// Small orthographic triangle renderer. The colour and depth surfaces are shared
// by the animated rigs. A second projection writes a single ground shadow mask.
const R=1.5, N=480, half=N/2;
const sheet=surface(N,N), ink=sheet.getContext('2d'), pixels=ink.createImageData(N,N);
const rgba=new Uint32Array(pixels.data.buffer),depth=new Float32Array(N*N);
const shadow=surface(N,N),shade=shadow.getContext('2d'),mask=shade.createImageData(N,N),silhouette=new Uint32Array(mask.data.buffer);
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,f)=>[a[0]*f,a[1]*f,a[2]*f],norm=a=>mul(a,1/(hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function tri(a,b,c,color,stride=0){
  let ax=a[stride],ay=a[stride+1],bx=b[stride],by=b[stride+1],cx=c[stride],cy=c[stride+1];
  let x0=max(0,Math.ceil(min(ax,bx,cx))),x1=min(N-1,floor(max(ax,bx,cx)));
  let y0=max(0,Math.ceil(min(ay,by,cy))),y1=min(N-1,floor(max(ay,by,cy)));
  let det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
  if(x0>x1||y0>y1||abs(det)<.001)return;
  let ux=(cy-ay)/det,uy=(ax-cx)/det,vx=(ay-by)/det,vy=(bx-ax)/det;
  for(let y=y0;y<=y1;y++){
    let u=(x0-ax)*ux+(y-ay)*uy,v=(x0-ax)*vx+(y-ay)*vy;
    for(let x=x0,k=x0+y*N;x<=x1;x++,k++,u+=ux,v+=vx){
      if(u<-.0001||v<-.0001||u+v>1.0001)continue;
      if(stride){silhouette[k]=0xff321504;continue}
      let z=a[2]+(b[2]-a[2])*u+(c[2]-a[2])*v;
      if(z>depth[k]){depth[k]=z;rgba[k]=color}
    }
  }
}
let cs,sn,baseZ,tilt,lean,pivot,flash;
function project(p){
  let f=p[0],l=p[1],h=p[2]-pivot;
  let x0=f*tilt-h*lean,z=pivot+f*lean+h*tilt+baseZ;
  let x=x0*cs-l*sn,y=x0*sn+l*cs;
  return [half+x*R,half+(y*S-z*C)*R,y*C+z*S,half+(x-z*.88)*R,half+(y+z*.62)*S*R];
}
function face(color,a,b,c,d=null,gloss=0){
  let u=sub(b,a),v=sub(c,a),n=norm(cross(u,v));
  let x=n[0]*tilt-n[2]*lean,z=n[0]*lean+n[2]*tilt;
  let nx=x*cs-n[1]*sn,ny=x*sn+n[1]*cs;
  if(ny*C+z*S<0){nx=-nx;ny=-ny;z=-z}
  let l=nx*.614-ny*.36+z*.70, sh=clamp(.24+l*1.12),f=.44+floor(sh*6.9)*.122;
  let spec=Math.pow(clamp(nx*.4+ny*.24+z*.885),19)*gloss;
  let r=color>>16,g=(color>>8)&255,bv=color&255;
  let light=flash+spec;
  let rgb=(255<<24)|(min(255,bv*(.65+sh*.39)+24*(1-sh)+light*.89)<<16)|(min(255,g*f+7+light)<<8)|min(255,r*(f+.05)+9+light);
  let p=project(a),q=project(b),s=project(c);
  tri(p,q,s,rgb);tri(p,q,s,0,3);
  if(d){
    let t=project(d);tri(p,s,t,rgb);tri(p,s,t,0,3)
  }
}
function basis(dir){
  let e=norm(dir),u=norm(cross(e,abs(e[2])>.91?[0,1,0]:[0,0,1]));
  return [u,cross(e,u)]
}
function ring(a,u,v,r,steps){
  let pts=[];
  for(let i=0;i<steps;i++){
    let t=i*TAU/steps;
    pts.push(add(a,add(mul(u,cos(t)*r),mul(v,sin(t)*r))))
  }
  return pts
}
function band(a,b,col,spec){
  let n=a.length;
  for(let i=0;i<n;i++){let j=(i+1)%n;face(col,a[i],a[j],b[j],b[i],spec)}
}
function rod(a,b,r,t,col,n=7,spec=6){
  let [u,v]=basis(sub(b,a)),aa=ring(a,u,v,r,n),bb=ring(b,u,v,t,n);
  band(aa,bb,col,spec);
  for(let i=0;i<n;i++){
    let j=(i+1)%n;
    if(r>.25)face(col,a,aa[i],aa[j],null,spec);
    if(t>.25)face(col,b,bb[i],bb[j],null,spec)
  }
}
function egg(p,a,b,h,color,n=8,spec=10){
  let prev=null,steps=n>8?6:4;
  for(let i=0;i<=steps;i++){
    let t=i*PI/steps;
    let cur=ring(add(p,[0,0,-h*cos(t)]),[a,0,0],[0,b,0],sin(t),n);
    if(prev)band(prev,cur,color,spec);prev=cur
  }
}
function bend(col,r,...points){
  for(let i=1;i<points.length;i++)rod(points[i-1],points[i],r*(1-(i-1)/points.length),r*(1-i/points.length),col,6)
}
const iron=0x899dc1,silver=0xd0e9fa,navy=0x23304a,coal=0x170f24,gold=0xe5a63e,trim=0xffdd85,red=0xbe142b,royal=0x1454ed,azure=0x258aff;
const ease=n=>(n=clamp(n),n*n*(3-2*n));
// Blood advances stride by .111 radians per world unit. Each boot supports
// the runner for part of a cycle, then swings through with a lifted heel.
const contactArc=.36*TAU;
function runStep(w,side){
  let phase=(w.stride+(side<0?PI:0))%TAU;
  let swing=max(0,phase-contactArc)/(TAU-contactArc);
  // Smoothstep keeps the same ground velocity on both sides of contact.
  let distance=(contactArc/2-phase+TAU*ease(swing))/.111;
  let lift=sin(PI*swing)**2*(7.5+2.4*cos(PI*swing));
  let forward=cos(w.face)*w.runX+sin(w.face)*w.runY;
  let lateral=-sin(w.face)*w.runX+cos(w.face)*w.runY;
  return [forward*distance,lateral*distance,lift*w.moving]
}
function poseHeight(w,t){
  return (1-cos(w.stride*2-contactArc))*w.moving*(w.roll||w.dash?0:1)*1.22+sin(t*3)*.55-(w.guard||w.hurt?2:0)-(w.dash?3:0)
}
// Grip, sword mesh and attack ribbon all use the same local-space joints.
// Forward is +X. The right elbow stays outside the line of the blade.
function swordPose(w,t,p){
  let z=poseHeight(w,t),sign=w.combo===2?-1:1,spin=w.combo===3;
  let winding=ease(p/.17),release=ease((p-.13)/.52),recover=ease((p-.66)/.34);
  let reach=winding*(1-recover);
  let sweep=sign*reach*mix(spin?-2.86:-1.93,spin?3.12:1.92,release);
  // Turn through the hips and shoulders so a backhand never clips the torso.
  let angle=sweep*(spin?.34:.59),turn=sweep-angle+(spin?TAU*recover:0);
  let high=.81+.47*max(0,sin(w.face))+.032*sin(t*3.2);
  let pitch=mix(w.dash?.44:high,spin?.09:.43-.68*release,reach);
  let f=[cos(angle)*cos(pitch),sin(angle)*cos(pitch),sin(pitch)];
  let side=[-sin(angle),cos(angle),0],up=cross(f,side);
  let hand=[mix(13.5,5.4+10.3*cos(angle),reach),mix(.35,2+10.8*sin(angle),reach),z+mix(22.4,21+4*cos(release*PI),reach)];
  let shoulder=[1+3*reach*cos(angle),6,22.6+z];
  let elbow=add(mul(add(shoulder,hand),.5),[0,4.9-3.8*reach,-6.4+4.3*reach]);
  return {shoulder,elbow,hand,f,side,up,turn,base:add(hand,mul(f,5)),tip:add(hand,mul(f,36))}
}
function knight(w,t){
  let walking=w.roll||w.dash?0:w.moving;
  let z=poseHeight(w,t),progress=w.swing?1-w.swing/w.span:0;
  let lunge=w.dash?1:sin(progress*PI);
  let blade=swordPose(w,t,progress);
  let swing=w.guard?0:walking*cos(w.stride+.45)*(1-lunge);
  for(let i of [-1,1]){
    let [x,y,lift]=walking?runStep(w,i):[0,0,0];
    let foot=[i*lunge*8,i*4,2.3];
    if(walking){
      // Undo the torso lean at the ankles so planted soles stay level.
      let h=lift+2.3-pivot;
      foot=add(foot,[x*tilt+h*lean,y,h*tilt+pivot-2.3-x*lean])
    }
    let hip=[0,i*3,16+z],shin=sub(foot,hip);
    let bend=Math.sqrt(max(1,9.7**2-hypot(...shin)**2/4));
    let knee=add(mul(add(hip,foot),.5),mul(norm([-shin[2],0,shin[0]]),mix(2,bend,walking)));
    rod(hip,knee,3.2,2.8,navy);
    rod(knee,foot,2.65,2,iron);egg(add(foot,[1,0,0]),3.8,2.6,2.3,0x493345);
    egg(knee,2.8,2.7,2.8,iron)
  }
  // Two layers of cloth, the gold piping follows the lower edge.
  let tail=walking*10+4+lunge*11, wave=sin(t*8)*1.6+sin(progress*TAU)*4+walking*sin(w.stride-.65)*2.6;
  for(let i=-2;i<2;i++){
    let p=j=>[-4,3*j,25+z],q=j=>[-8-tail*.5+abs(j),4*j+wave,15+z+walking*4+lunge*5],
        r=j=>[-7-tail+sin(j*4+t*6)*1.5,4*j+wave*1.5,5+z+walking*(10+1.7*sin(w.stride*2-1.3))+lunge*11+abs(j*1.6)+sin(t*7+j)];
    face(royal,p(i),p(i+1),q(i+1),q(i));face(i%2?0x206dff:royal,q(i),q(i+1),r(i+1),r(i));
    rod(r(i),r(i+1),.62,.62,gold,4)
  }
  rod([0,0,11+z],[0,0,22+z],6.4,7.1,iron,9,44);
  rod([0,0,13+z],[0,0,16+z],6.7,6.5,0x653729);egg([6,0,15+z],1,2,2,gold);
  for(let i of [-1,1]){
    let p=i===1?blade.shoulder:[0,-6,22+z];
    let hand=i===1?blade.hand:[w.guard?12:5+3.6*swing,w.guard?-3:-10,17+z+abs(swing)];
    let elbow=i===1?blade.elbow:[1+2.4*swing,-10,15+z];
    rod(p,elbow,3.2,2.65,navy);egg(elbow,3,3,3,iron);
    rod(elbow,hand,3.1,2.45,iron,7,52);
    let cuff=add(hand,mul(sub(elbow,hand),.31));
    rod(cuff,add(cuff,norm(sub(hand,elbow))),2.96,2.96,gold);
    egg(hand,3,2.85,3.25,0x41243a);
    egg(p,4.3,4,4.3,iron,8,65);
    rod(add(p,[0,0,-2]),add(p,[0,0,-1]),4.3,4.2,gold)
    if(i==1){
      let {f,side,up,base,tip}=blade,end=add(hand,mul(f,30));
      let pommel=add(hand,mul(f,-5.4)),bar=norm(add(mul(side,.72),mul(up,.87)));
      rod(pommel,base,1.08,1.08,0x522338);egg(pommel,1.83,1.83,1.83,gold);
      for(let j of [-1,1]){
        let q=add(base,mul(bar,j*5.8));
        rod(base,q,1.45,.84,gold);egg(q,1.18,1.18,1.18,trim);
        let u=add(base,mul(bar,j*2.35)),r=add(end,mul(bar,j*1.53));
        let spine=norm(cross(bar,f)),edge=add(base,mul(spine,1.25));
        let col=w.charge?0x65ffb1:w.rapid&&w.swing?0xc980ff:0x68bafa;
        flash+=55;
        face(j>0?0xf5ffff:col,edge,u,r,tip,98);
        face(j>0?col:0xf5ffff,add(base,mul(spine,-1.25)),u,r,tip,98);
        rod(u,r,.42,.27,0xffffff,4,83);flash-=55
      }
      rod(base,tip,.7,.17,0xf1ffff,5,95);
      egg(base,1.93,1.93,1.93,trim,6,80);
      egg(add(base,[1.1,0,.4]),1.19,1.19,1.19,w.charge?0x10eeab:azure)
    }else{
      let h=w.guard?0:-1.17;
      function panel(x,y,z){return add(hand,[x*cos(h)-y*sin(h),x*sin(h)+y*cos(h),z])}
      let ctr=panel(5,0,0),pts=[[2,-7,9],[2,7,9],[2,7,-2],[2,0,-11],[2,-7,-2]].map(p=>panel(...p));
      for(let j=0;j<5;j++){let a=pts[j],b=pts[(j+1)%5];face(royal,ctr,a,b);rod(a,b,1,1,trim,5)}
      rod(pts[3],panel(5,0,9),.85,.85,trim);rod(panel(4,-7,3),panel(4,7,3),.91,.91,trim)
    }
  }
  egg([0,0,25+z],6.8,6.8,3.4,royal);
  let head=[1,0,31+z];
  egg(head,7,7,7.4,iron,10,90);
  rod([1,0,26+z],[1,0,32+z],6.5,7.4,iron,10,35);
  rod([1,0,30+z],[1,0,32.5+z],7.27,7.42,coal,12);
  rod([1,0,32.5+z],[1,0,33.6+z],7.5,7.4,silver,12,80);
  for(let i of [-1,1]){
    egg([1,i*7,30+z],1.85,1.1,1.85,gold);
    for(let j=0;j<3;j++)rod([7.4-i*i*j*.42,i*(j*1.3+1),26+z],[8.2-j*.55,i*(j*1.3+1),29+z],.46,.46,navy,4)
  }
  rod([8,0,28+z],[8.4,0,34+z],.8,.9,trim);egg([0,0,38+z],2.6,2.6,2,gold);
  bend(azure,3,[1,0,38+z],[-1,0,42+z],[-9,0,43+z],[-16,1,40+z+wave],[-22,2,40+z+wave])
}

function bell(base,axis){
  let f=norm(axis),u=norm(cross(f,[0,1,0])),v=cross(f,u);
  function point(x,r=0,a=0){return add(base,add(mul(f,x),add(mul(u,cos(a)*r),mul(v,sin(a)*r))))}
  const bronze=0xc18428,brass=0xeeb044;
  let prev;
  for(let [x,r,col] of [[8,0,coal],[8,37,coal],[-1,40,0x543326],[-2,44,trim],[0,45,trim],[3,45,gold],[4,43,trim],[6,41,bronze],[8,41,trim],[10,40,trim],[13,39,bronze],[43,33,brass],[44,34,trim],[46,34,trim],[47,32,bronze],[49,33,trim],[51,33,trim],[52,31,bronze],[59,26,gold],[64,19,gold],[65,0,brass]]){
    let next=ring(point(x),u,v,r,24);
    if(prev)band(prev,next,col,40);prev=next
  }
  for(let i=0;i<12;i++){
    let a=i*TAU/12;
    if(i%2===0){
      rod(point(17,38.4,a),point(41,33.6,a),1.3,1.3,trim,6,35);
      egg(point(13,39,a),2.4,2.4,2.4,trim)
    }else {
      for(let j=0;j<6;j++){
        let p=k=>point(14+k*4.55,39.3-k*.92,a+(k%2?.063:-.035));
        rod(p(j),p(j+1),.83,.83,0x6b3d1d,5)
      }
    }
  }
  for(let i=0;i<2;i++){
    let p=j=>point(65+sin(j*PI/8)*14,cos(j*PI/8)*12,i*PI/2);
    for(let j=0;j<8;j++)rod(p(j),p(j+1),2.4,2.4,trim)
  }
}
function hermit(w,t){
  const shell=0xbb3217,hot=0xf04616,russet=0x811419,joint=0x521725;
  let wind=w.mode==1?1-w.timer/w.duration:w.mode==2?max(0,1-(1-w.timer/w.duration)*3.1):0;
  let dive=w.attack==3,hide=dive&&w.mode==1?clamp((wind-.05)*2.45):dive&&w.mode==2?clamp((w.timer-.28)*4):0;
  if(w.intro>1.2)hide=clamp((w.intro-1.2)*2.2);
  let fall=w.mode==4?clamp(min(w.timer*3.5,(w.duration-w.timer)*4)):0;
  let lift=(w.attack==1||w.attack==2)?wind:0;
  let snap=w.mode===2&&w.attack<=2?sin(clamp((1-w.timer/w.duration)*1.45)*PI):0;
  let z=40+sin(t*3.2)*2+w.march*.03+lift*8-fall*12;
  let torso=[0,0,z];
  if(hide<.98){
    let reach=1-hide;
    egg(torso,41,35,25,shell,14,24);
    egg([22,0,z-1],24,28,19,hot,10);
    egg([22,0,z-12],21,21,11,joint);
    for(let i of [-1,1]){
      for(let j=0;j<3;j++){
        let a=w.bstep+PI*(j+(i+1)*.5);
        let f=sin(a)*clamp(w.march/35),s=cos(a)*clamp(w.march/40);
        let p=[11-j*17,i*24,z-3],q=[16-j*26+f*5,i*(52+sin(j*1.7)*6),z+9+6*s],r=[13-j*28+f*8,i*(62+5*cos(j)),z-9+s*4];
        let toe=[17-j*36+f*14,i*(73+sin(j*2.9)*5),1+max(0,s*14)+w.height*.14];
        if(hide){for(let a of [p,q,r,toe]){a[0]*=reach;a[1]*=reach;a[2]=mix(z,a[2],reach)}}
        if(fall){toe[2]+=fall*(83+sin(t*12+j)*9);r[2]+=fall*45;q[2]+=fall*17}
        rod(p,q,6.5,8,shell);egg(q,7.9,7.6,8,joint);rod(q,r,7.5,5.3,hot);
        egg(r,5.7,5.7,5.8,joint);rod(r,toe,5.4,.3,russet);
        let mid=add(r,mul(sub(toe,r),.41));rod(mid,add(mid,mul(sub(toe,r),.055)),3.8,3.6,gold)
      }
      let b=[18,22*i,z-3],raise=(w.attack==2||i==1?lift:0)+fall*.8;
      let elbow=[34,48*i,z+raise*21+sin(t*4+i)*2];
      let close=w.attack===2||i===1?snap:0;
      let wrist=[59-raise*15+close*9,(39+raise*12-close*26)*i,z-10+raise*59-close*16];
      if(hide){for(let a of [b,elbow,wrist]){a[0]*=reach;a[1]*=reach;a[2]=mix(z,a[2],reach)}}
      rod(b,elbow,9,8,shell);egg(elbow,9.8,9.6,10,joint);
      rod(elbow,wrist,10,8,hot);egg(wrist,9,9,9,russet);
      let yawn=5+sin(t*4+i)*2+lift*10-close*5;
      let hand=add(wrist,[12-raise*7,-2*i,raise*9]);
      egg(hand,17,13,12,shell,10,22);
      for(let j of [-1,1]){
        let hinge=add(hand,[4,j*i*7,j*4]),mid=add(hand,[19-raise*9,j*i*(7+yawn*.62)-6*i,j*6+raise*17]),
            tip=add(hand,[35-raise*21,j*i*(1+yawn*.63)-15*i,j*2+raise*36]);
        rod(hinge,mid,j==1?10:7,j==1?8:5,j==1?hot:russet);
        rod(mid,tip,j==1?8:5,0,j==1?shell:hot);
        for(let k=0;k<3;k++){
          let p=add(mid,mul(sub(tip,mid),k*.23));
          rod(p,add(p,[0,-j*i*(9-k*2),-j*3]),2.7,0,trim,5)
        }
      }
      for(let j=0;j<3;j++)rod([10-j*14,i*18,z+12],[18-j*14,i*25,z+25],4,.2,trim);
      let eye=[39,12*i,z+11];egg(eye,5,5,6,coal);egg(add(eye,[4,0,0]),2.8,2.8,4,0xffb42e,8,116);
      rod([39,12*i,z+16],[46,6*i,z+15],3.2,2,russet);
      if(hide<.35)bend(coal,1.05,eye,[53,17*i,z+32],[67,24*i,z+40+sin(t*3)*4],[84,27*i,z+28],[89,30*i,z+15]);
      for(let j=0;j<3;j++)bend(joint,2,[43,i*(2+3*j),z-5],[48+j,i*(4+j*2),z-12],[46,i*(6+j*3),z-20])
    }
  }
  bell([-13+hide*40,0,mix(z+9-fall*7,43,hide)],[-1,0,.49+lift*.42-hide*.49-fall*.84])
}
function stag(w,t){
  let oak=0x663029,leaf=0x808b32,fire=0xff902e;
  let lower=w.mode===1?ease((1-w.timer/w.duration)*1.9):w.mode===2?1:w.mode===3?ease((w.timer/w.duration-.54)*2.2):w.mode===4?1.4:0;
  let z=53+sin(t*4)*2-lower*6;
  egg([0,0,z],47,22,26,oak,12);
  for(let i of [-1,1]){
    for(let j of [-1,1]){
      let a=w.bstep+i*j*1.57;
      let s=sin(a)*clamp(w.march/44),h=max(0,cos(a)*clamp(w.march/44));
      let hip=[j*27,i*14,z],knee=[j*31+8*s,i*17,z-24+h*9],hoof=[j*34+s*16,i*21,4+h*13];
      egg(hip,15,12,20,oak);
      rod(hip,knee,11,5.5,oak);rod(knee,hoof,4.7,3,0x412034);egg(knee,5,5,6,gold);
      rod(hoof,add(hoof,[1,0,-4]),4.3,6,coal)
    }
    for(let j=0;j<11;j++){
      let p=[35-j*6,i*16,z+16+5*sin(j*.6)];
      rod(p,add(p,[-13,i*11,-12+9*sin(j*.86+2)]),11,0,j%2?leaf:0xad5721,5)
    }
  }
  let head=[44+lower*13,0,z+33-lower*36];rod([24,0,z],head,24,12,oak,10);
  egg(head,18,14,21,0xd5a653);egg(add(head,[14,0,-8]),12,9,9,oak);
  for(let i of [-1,1]){
    let local=(x,y,z)=>add(head,[x+z*lower*.52,y*i,z-x*lower*.3]);
    rod(local(-6,9,3),local(-19,27,13),7,0,leaf);
    egg(local(9,11,1),5,3.8,4,coal);egg(local(11,13,1),3,2.7,3,fire);
    bend(trim,5,local(-4,6,8),local(-11,18,23),local(-18,44,27),local(-37,59,43),local(-41,63,64));
    for(let j=0;j<4;j++){
      let y=20+10*j,x=-12-j*5,z=23+j*4;
      bend(gold,3.8,local(x,y,z),local(x+11,y+6,z+11),local(x+14,y+3,z+28));
      egg(local(x+14,y+3,z+28),3,3,4,fire)
    }
  }
  rod(add(head,[16,0,0]),add(head,[11,0,34]),5,.25,trim)
}
function moth(w,t){
  let pulse=sin(t*7),z=46+pulse*5-(w.mode==4?27:0);
  for(let i of [-1,1]){
    let a=(w.mode==4?-.24:.36+pulse*.48);
    let pt=(x,l,h=0)=>[x,i*(l*cos(a)-h*sin(a)),z+l*sin(a)+h*cos(a)];
    for(let j of [0,1]){
      let edge=j?[[4,10],[6,72],[-31,84],[-48,67],[-51,48],[-83,43],[-86,36],[-40,28],[-27,13]]:
                 [[15,6],[49,41],[69,92],[53,108],[25,106],[9,93],[-3,69],[-6,20]];
      let center=j?[-20,48]:[25,62],pts=edge.map(p=>pt(...p)),hub=pt(...center,8);
      for(let k=0;k<pts.length;k++){
        let a=pts[k],b=pts[(k+1)%pts.length];
        face(k%2?0x42d9dc:0x289bc7,a,b,hub);rod(a,b,2,2,0x263d70);
        rod(a,hub,1.5,1.2,0x424695);
        if(k>1&&k<6)egg(a,3,3,3,trim)
      }
      for(let k=0;k<3;k++){
        let r=15-k*5;
        egg(pt(...center,8+k*2),r,r,3,[0x34266d,0xf291b8,0xffea91][k])
      }
    }
    bend(trim,2,[22,i*5,z+5],[46,i*17,z+18],[68,i*46,z+38],[81,i*51,z+28]);
    for(let j=-1;j<=1;j++)bend(0x663162,2.8,[j*11,i*8,z],[j*17,i*19,z-7],[j*20+8,i*23,z-20])
  }
  egg([-8,0,z],44,13,13,0x3d3575,10);egg([13,0,z+4],23,18,18,0xb8ecf5,10);
  egg([29,0,z+7],13,13,12,0x282752);
  for(let i of [-1,1])egg([38,i*7,z+9],4,4,5,0xffb731);
  for(let j=0;j<6;j++)egg([-j*7,0,z+12],4,5,4,0xfdc36f)
}
function rig(w,t,player){
  let angle=player?w.face:w.bf;
  if(player&&w.swing)angle+=swordPose(w,t,1-w.swing/w.span).turn;
  cs=cos(angle);sn=sin(angle);
  let rot=player?(w.hp<=0?-1.46:w.roll?-TAU*(1-w.roll/.27):w.dash?-.32:-.12*w.moving):0;
  tilt=cos(rot);lean=sin(rot);pivot=player?17:37;
  baseZ=player?(w.roll?sin(PI*w.roll/.27)*7:w.hp<=0?-10:0):0;
  flash=player?(w.hurt>.26?106:0):clamp((w.bhurt-.035)/.10)*147;
  rgba.fill(0);silhouette.fill(0);depth.fill(-2000);
  if(player)knight(w,t);else [hermit,stag,moth,serpent,phoenix,ironTusk,frostOracle,sunTitan,roadHound,stagBeetle][w.boss-1](w,t);
  ink.putImageData(pixels,0,0);shade.putImageData(mask,0,0);
}

// Coiled tail and raised neck use a single articulated spine.
function serpent(w,t){
  const jade=0x138777,belly=0x9ed970,dark=0x134757,fin=0x25c5a1,eye=0xff7720;
  let charge=w.mode===1?1-w.timer/w.duration:w.mode===2?clamp(1-(1-w.timer/w.duration)*3):0;
  let p=w.mode===2?1-w.timer/w.duration:0;
  let sweep=w.attack===10&&w.mode===2?TAU*p:0;
  let low=w.mode===4?1:0,beat=sin(t*4),strike=w.attack===8&&w.mode===2?sin(p*PI):0;
  let head=[25+sin(t*2)*5-charge*22+strike*42+low*17,9*sin(t*2.3),84+beat*4+charge*15-low*57-strike*51];
  let prev;
  for(let i=0;i<=29;i++){
    let k=i/29,r=1+15*sqrt(k),a=(1-k)*TAU*1.48+PI*.08+sweep*(1-k);
    let dist=85-63*k+6*sin(t*3+a)+22*sin(sweep*.5);
    let pt=[-12+cos(a)*dist,sin(a)*dist,3+r+17*k*k+sin(t*3+i*.78)*3];
    if(prev){
      rod(prev,pt,max(.2,r-1.3),r,i%4?jade:dark,8,39);
      if(i%4===0)rod(prev,add(prev,mul(sub(pt,prev),.18)),r+.7,r+.7,gold,8,70);
      let crown=add(pt,[0,0,r*.84]);
      rod(crown,add(crown,[-6*cos(a),-6*sin(a),5+r*.52]),r*.29,.1,i%3?fin:trim,5)
    }prev=pt
  }
  let root=prev;
  for(let j=1;j<=9;j++){
    let u=j/9,pt=add(mul(root,1-u),mul(head,u));pt[0]-=18*sin(u*PI);pt[1]+=8*sin(t*2+u*4)*sin(u*PI);
    rod(prev,pt,15-j*.45,15.4-j*.45,j%3?jade:fin,9,37);
    rod(add(prev,[10,0,0]),add(pt,[10,0,0]),6,6,belly,7,28);prev=pt
  }
  let local=(x,y,z)=>add(head,[x,y,z]);
  for(let i of [-1,1]){
    let l=(x,y,z)=>local(x,y*i,z),open=(1+charge*.25)*(1-low*.43);
    let outline=[[2,5,9],[-6,24,11],[-11,35,3],[-13,39,-12],[-13,31,-27],[-14,12,-48],[-10,4,-41]];
    let hub=l(-3,16,-15);
    for(let j=1;j<outline.length;j++){
      let pt=([x,y,z])=>l(x,y*open,z*(1-low*.46));
      let a=pt(outline[j-1]),b=pt(outline[j]);face(j%2?dark:jade,a,b,hub);
      rod(a,b,2.1,2.1,trim);rod(a,hub,1.2,1,fin)
    }
    egg(l(-5,23*open,-10),4,8,9,gold);egg(l(-2,23*open,-10),3,5,6,navy);
    bend(gold,4,l(-2,8,6),l(-15,14,19),l(-22,17,31));
    egg(l(12,11,4),5,5,5,coal);egg(l(14,14,5),3,3,3.2,eye,8,93);
    rod(l(4,13,11),l(19,9,6),4,2,fin);
    rod(l(24,8,-5),l(21,7,-13-charge*8),2.9,.15,0xfff5cd);
  }
  egg(head,20,16,13,jade,12,49);egg(local(16,0,-1),14,13,7,fin,10);
  egg(local(14,0,-9-charge*8),14,11,4,belly,10);
  egg(local(5,0,12),7,5,3,gold);
  for(let i of [-1,1])bend(red,1.3,local(19,0,-8),local(34,0,-11),local(41+beat*4,5*i,-12));
}

function phoenix(w,t){
  const wine=0x701333,fire=0xed4319,orange=0xff8e1b,hot=0xffd55d,deep=0x391636;
  let charge=w.mode===1?1-w.timer/w.duration:0;
  let beat=sin(t*(w.mode===2?10:5)),low=w.mode===4;
  let z=low?20:47+beat*5+charge*11,spread=low?-.09:.35+.48*beat+charge*.46;
  // Long flame-shaped tail feathers stream behind the body.
  for(let j=-3;j<=3;j++){
    let p=[-18,j*3,z-3],q=[-62+abs(j)*5,j*10+6*sin(t*4),z-16+sin(t*5+j*.6)*6];
    let tip=[-118+abs(j)*17,j*15+15*sin(t*4-1),z-10+sin(t*5+j*.6-1)*18];
    let u=add(q,[0,-8,1]),v=add(q,[0,8,1]);
    face(j%2?wine:fire,p,u,tip,v,40);rod(q,tip,3.6,.2,j%2?orange:hot);
  }
  for(let i of [-1,1]){
    let pt=(f,l,h)=>[f,i*l*cos(spread),z+l*sin(spread)+h];
    let shoulder=pt(13,10,5),elbow=pt(17,42,14),wrist=pt(37,71,7);
    rod(shoulder,elbow,14,11,wine);rod(elbow,wrist,12,6,fire);
    for(let j=0;j<13;j++){
      let f=10+2.3*j,l=16+j*4.7;
      let root=pt(f,l,7+sin(j*.28)*6),tip=pt(f-62+max(0,j-7)*10,l+19+j*2.55,-12+sin(j*.54+t*5)*5);
      let v=sub(tip,root),mid=add(root,mul(v,.57)),side=mul(norm(cross(v,[0,-i*sin(spread),cos(spread)])),7.6);
      let a=add(mid,side),b=sub(mid,side);
      face(j%2?fire:wine,root,a,tip,b,37);
      face(j%2?orange:fire,a,add(mid,[1,0,3]),b,tip,28);
      rod(root,tip,1.7,.2,j%3?orange:hot);
      rod(add(mid,[0,0,2]),tip,2.2,.1,hot)
    }
    for(let j=0;j<8;j++){
      let p=pt(16+j*3,15+j*7.9,13+sin(j*.5)*5);
      rod(p,add(p,[-26,8*i,-6]),7,0,j%2?orange:fire)
    }
    let heel=[-9,12*i,z-19],paw=[8,14*i,z-28];
    rod([0,9*i,z],heel,6,4,wine);rod(heel,paw,4,3,gold);
    for(let j=-1;j<=1;j++)bend(trim,2.4,paw,add(paw,[8,j*5,-2]),add(paw,[11,j*6,-8]))
  }
  egg([0,0,z],36,20,21,wine,12,26);egg([15,0,z+6],24,19,22,fire,10);
  for(let j=-3;j<=3;j++)rod([24,j*4,z+14],[33,j*6,z-20+abs(j)*3],6,0,j%2?orange:hot);
  let head=[33,0,z+23+beat*3];
  egg(head,17,14,15,orange,10);
  for(let j=-2;j<=2;j++){
    let a=add(head,[0,j*5,7]);rod(a,add(a,[-28+abs(j)*5,j*5,23-abs(j)*4+beat*4]),6,.2,j%2?fire:hot)
  }
  for(let i of [-1,1]){
    egg(add(head,[9,10*i,2]),6,4,5,deep);egg(add(head,[11,12*i,2]),3,2,3,0xfffc8d,7,110);
    rod(add(head,[-1,14*i,9]),add(head,[16,8*i,5]),4,1,hot)
  }
  bend(trim,8,add(head,[10,0,0]),add(head,[24,0,-3]),add(head,[24,0,-13]))
}

// The boar plants its forefeet, then lowers its tusks before a charge.
function ironTusk(w,t){
  const hide=0x542333,copper=0xc35429,plate=0x3e3650,ivory=0xffedbd;
  const wind=w.mode===1?1-w.timer/w.duration:0,run=w.march>0?1:0;
  let z=44+sin(t*3)*2+run*abs(sin(w.bstep))*4-(w.mode===4?17:0);
  let head=[42+wind*7,0,z+5-17*wind+(w.mode===2&&w.attack===15?16:0)];
  egg([-5,0,z],52,32,33,hide,12);
  for(let j=-2;j<=2;j++){
    let x=15*j,h=z+23-j*j*2;
    egg([x,0,h-7],14,34-abs(j)*2,21,j%2?plate:copper,10,42);
    rod([x,0,h+9],[x-14,0,h+33-abs(j)*5],8,.1,j%2?gold:ivory)
  }
  for(let i of [-1,1]){
    for(let j of [-1,1]){
      let a=i*j*sin(w.bstep)*run,x=j*29;
      let elbow=[x-8*j,i*20,19+a*3],hoof=[x+13*a,i*21,6+max(0,i*j*cos(w.bstep))*run*11];
      rod([x,i*18,z],elbow,15,10,hide);rod(elbow,hoof,10,7,copper);
      egg(hoof,12,9,7,coal);rod(elbow,add(elbow,[0,0,4]),11,12,gold)
    }
    let q=(x,y,z)=>add(head,[x,i*y,z]);
    egg(q(-12,20,8),16,14,19,plate,9,44);
    rod(q(-5,14,17),q(-19,31,38),10,.1,copper);
    egg(q(15,18,6),7,5,6,coal);egg(q(17,21,6),3,3,3,w.rage?red:0xffbe21,8,92);
    rod(q(5,21,17),q(24,15,9),6,2,gold);
    bend(ivory,9,q(21,13,-10),q(35,28,-9),q(40,38,3),q(33,42,26));
    rod(q(22,14,-10),q(27,19,-10),10,9,gold);
    egg(q(36,6,-6),2,3,3,coal)
  }
  egg(head,26,22,23,copper,12,30);
  egg(add(head,[22,0,-6]),16,15,11,0x953735,10);
  rod(add(head,[-7,0,23]),add(head,[29,0,3]),9,5,plate);
  bend(hide,4,[-49,0,z],[-67,sin(t*5)*9,z+6],[-69,3,z-13])
}

// A floating masked oracle with a rotating ice crown and trailing silk.
function frostOracle(w,t){
  const ice=0x85edff,blue=0x296ac3,night=0x22225b,silk=0x6845be;
  let wind=w.mode===1?1-w.timer/w.duration:0;
  let z=w.mode===4?39:69+6*sin(t*3)+wind*11;
  for(let j=0;j<12;j++){
    let a=j*TAU/12+t*.54,flare=29+5*sin(4*t+j);
    let p=[cos(a)*13,sin(a)*13,z-5],q=[cos(a)*flare,sin(a)*flare,z-41],
        r=[cos(a+.51)*flare,sin(a+.51)*flare,z-41],tip=[cos(a+.25)*(flare+10),sin(a+.25)*(flare+10),max(2,z-61+sin(t*3+j)*5)];
    face(j%2?silk:night,p,q,r);face(j%2?blue:ice,q,r,tip);rod(p,q,1.3,1,ice,4);
    let u=a+t*(w.mode===2?2:0),v=[cos(u)*50,sin(u)*50,z-8+sin(2*u)*13];
    rod(v,add(v,[0,0,16]),5,.1,ice,5,65);rod(v,add(v,[0,0,-13]),5,.1,blue,5,50)
  }
  egg([0,0,z],17,17,27,night,10,28);
  for(let i of [-1,1]){
    let wrist=[24+17*wind,i*(55-19*wind),z+wind*32+6*sin(t*4)];
    let elbow=[-6,i*36,z-10+wind*22];
    rod([0,i*12,z+9],elbow,10,7,silk);rod(elbow,wrist,8,5,blue);
    egg(wrist,7,7,8,ice,8,80);
    for(let j=0;j<4;j++)rod([0,i*(14+j*5),z+10-j*4],[-16,i*(27+j*6),z+43-j*7],7,.15,j%2?ice:blue,5,45);
    for(let j=-1;j<=1;j++)rod(wrist,add(wrist,[10,j*5,8]),2,.3,silver)
  }
  let h=[4,0,z+28];egg(h,16,16,19,blue,10,58);egg(add(h,[8,0,1]),11,14,15,night,10);
  for(let i of [-1,1]){
    rod(add(h,[17,2*i,0]),add(h,[14,11*i,5]),2.3,1,ice,6,105);
    rod(add(h,[4,10*i,10]),add(h,[-9,23*i,37]),7,.1,silver,6,85)
  }
  rod(add(h,[9,0,12]),add(h,[3,0,44]),7,.2,ice,5,88);
  egg([16,0,z+4],6,7,10,ice,7,90)
}

// A walking suit of gilded armour. The halo tracks the solar cross.
function sunTitan(w,t){
  let wind=w.mode===1?1-w.timer/w.duration:0,slam=w.mode===2?sin(PI*(1-w.timer/w.duration)):0;
  let z=w.mode===4?37:62+sin(t*3)*2-14*slam;
  const plum=0x552955,bronze=0xa95428,light=w.rage?0xff7136:0xffea7d;
  for(let j=0;j<16;j++){
    let a=TAU*j/16+t*.42;
    let point=(u,r)=>[-23,r*cos(u),z+27+r*sin(u)];
    rod(point(a,44),point(a+.4,44),2,2,gold,6,60);
    rod(point(a,43),point(a,j%2?53:64),5,.1,j%2?bronze:light,5,44)
  }
  for(let i of [-1,1]){
    let s=w.march?i*sin(w.bstep):0;
    let knee=[11+s*10,i*17,z*.43],foot=[s*22,i*21,7+max(0,i*cos(w.bstep))*(w.march?11:0)];
    rod([0,i*13,z-16],knee,14,9,plum);rod(knee,foot,11,13,bronze);
    egg(knee,13,12,11,gold,8,44);egg(foot,18,12,8,plum);
    let shoulder=[0,i*33,z+8],elbow=[-7,i*51,z-6+wind*17];
    let fist=[25+slam*32,i*(47-wind*10),z-14+wind*58-slam*26];
    rod(shoulder,elbow,12,11,plum);rod(elbow,fist,14,16,bronze,9,43);
    egg(shoulder,23,19,19,gold,10,61);egg(add(shoulder,[0,0,6]),22,18,15,plum);
    rod(add(shoulder,[0,0,12]),add(shoulder,[-9,11*i,33]),9,.1,gold);
    egg(fist,16,15,16,gold,9,46);
    for(let j=-1;j<=1;j++)egg(add(fist,[10,j*7,-5]),8,5,9,plum)
  }
  rod([0,0,z-30],[0,0,z+15],20,32,plum,10);
  for(let j=0;j<3;j++)rod([0,0,z-19+j*10],[0,0,z-13+j*10],23+j*3,26+j*3,gold,10,53);
  egg([28,0,z+1],8,12,13,bronze);egg([34,0,z+1],5,8,9,light,8,80);
  let h=[5,0,z+34];egg(h,19,18,20,bronze,10,33);
  rod(add(h,[0,0,-1]),add(h,[0,0,7]),19,20,coal,10);
  rod(add(h,[0,0,7]),add(h,[0,0,12]),21,20,gold,10,66);
  for(let i of [-1,1])rod(add(h,[19,2*i,2]),add(h,[16,11*i,5]),2.6,1,light,6,93);
  rod(add(h,[19,0,-15]),add(h,[20,0,15]),3,4,gold)
}

function roadHound(w,t){
  let z=12+sin(t*10)*1.6+(w.mode===1?4:0),fur=0x502944;
  egg([0,0,z],16,8,8,fur);egg([12,0,z+6],9,8,9,0xc54827);
  egg([19,0,z+3],6,5,4,0xffbb62);
  for(let i of [-1,1]){
    rod([10,i*5,z+10],[6,i*10,z+20],4,.15,fur,5);
    egg([18,i*5,z+8],2,2,2,0xffed54,6,80);
    for(let j of [-1,1])rod([j*9,i*5,z],[j*9+4*i*j*sin(t*10),i*6,1],4,2,fur,5)
  }
  bend(0xdf5028,5,[-11,0,z],[-23,sin(t*7)*4,z+6],[-28,3,z+14])
}
function stagBeetle(w,t){
  let z=10+sin(t*7)+(w.mode===1?5:0);
  egg([-4,0,z],16,13,11,0x117688,9,53);egg([10,0,z],9,11,8,navy);
  for(let i of [-1,1]){
    egg([16,i*7,z+2],2,2,2,0xff5231,6,70);
    bend(gold,3,[13,i*6,z],[22,12*i,z+2],[27,i*3,z+9]);
    rod([7,i*4,z+9],[-14,i*4,z+7],2,1,trim,5);
    for(let j=-1;j<=1;j++)bend(navy,3,[j*8,i*7,z],[j*10,i*17,z],[j*12+sin(t*11+j)*3,i*21,1])
  }
}
