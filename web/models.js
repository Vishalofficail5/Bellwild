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
const iron=0x899dc1,silver=0xd0e9fa,navy=0x23304a,coal=0x170f24,gold=0xe5a63e,trim=0xffdd85,red=0xbe142b,velvet=0x710c26;
function knight(w,t){
  let walking=w.moving*(w.roll?0:1),s=sin(w.stride)*walking,stride=abs(s)*2;
  let z=stride+sin(t*3)*.55+((w.guard||w.hurt)?-2:0);
  let a=w.swing?clamp((.32-w.swing)/.264):0;
  let angle=w.swing?(-2.23+4.1*a)*(w.combo==2?-1:1):.18+sin(t*3.5)*.07;
  if(w.combo==3&&w.swing)angle=-3+a*6.5;
  for(let i of [-1,1]){
    let knee=[1+i*s*4,i*4,8+stride],foot=[i*s*6,i*4,2.3+max(0,i*cos(w.stride)*walking*4.5)];
    rod([0,i*3,16+z],knee,3.2,2.8,navy);
    rod(knee,foot,2.65,2,iron);egg(add(foot,[1,0,0]),3.8,2.6,2.3,0x493345);
    egg(knee,2.8,2.7,2.8,iron)
  }
  // Two layers of cloth, the gold piping follows the lower edge.
  let tail=walking*10+4, wave=sin(t*8)*2;
  for(let i=-2;i<2;i++){
    let p=j=>[-4,3*j,25+z],q=j=>[-8-tail*.5+abs(j),4*j+wave,15+z+walking*4],
        r=j=>[-7-tail+sin(j*4+t*6)*1.5,4*j+wave*1.5,5+z+walking*10+abs(j*1.6)+sin(t*7+j)];
    face(red,p(i),p(i+1),q(i+1),q(i));face(i%2?0xd51626:red,q(i),q(i+1),r(i+1),r(i));
    rod(r(i),r(i+1),.62,.62,gold,4)
  }
  rod([0,0,11+z],[0,0,22+z],6.4,7.1,iron,9,44);
  rod([0,0,13+z],[0,0,16+z],6.7,6.5,0x653729);egg([6,0,15+z],1,2,2,gold);
  for(let i of [-1,1]){
    let p=[0,i*6,21+z];
    let hand=i==1?[5+7*cos(angle),6+5*sin(angle),16+z+(w.swing?5:0)]:[w.guard?10:5,-8,17+z];
    rod(p,hand,3.3,2.5,navy);egg(hand,2.9,2.9,3.1,0x533348);
    egg(p,4.3,4,4.3,iron,8,65);
    rod(add(p,[0,0,-2]),add(p,[0,0,-1]),4.3,4.2,gold)
    if(i==1){
      let f=[cos(angle),sin(angle),w.swing?.13:walking?-.38:-.26],side=[-sin(angle),cos(angle),0];
      let base=add(hand,mul(f,5)),end=add(hand,mul(f,31)),tip=add(hand,mul(f,37));
      rod(add(hand,mul(f,-5)),base,1,1,0x673022);egg(add(hand,mul(f,-5)),1.6,1.6,1.6,gold);
      rod(add(base,mul(side,-5)),add(base,mul(side,5)),1.12,1.12,gold);
      let v=norm(cross(f,[sn,cs,.92]));v=[-sin(angle)*.65,cos(angle)*.65,1];
      for(let j of [-1,1]){
        let u=add(base,mul(v,j*2)),r=add(end,mul(v,j*1.1));
        face(j>0?0xf5ffff:0x65aff3,base,u,r,tip,98)
      }
      rod(base,tip,.54,.18,0xffffff,5,90)
    }else{
      let h=w.guard?0:-1.17;
      function panel(x,y,z){return add(hand,[x*cos(h)-y*sin(h),x*sin(h)+y*cos(h),z])}
      let ctr=panel(5,0,0),pts=[[2,-7,9],[2,7,9],[2,7,-2],[2,0,-11],[2,-7,-2]].map(p=>panel(...p));
      for(let j=0;j<5;j++){let a=pts[j],b=pts[(j+1)%5];face(red,ctr,a,b);rod(a,b,1,1,trim,5)}
      rod(pts[3],panel(5,0,9),.85,.85,trim);rod(panel(4,-7,3),panel(4,7,3),.91,.91,trim)
    }
  }
  egg([0,0,25+z],6.8,6.8,3.4,red);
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
  bend(0xed1731,3,[1,0,38+z],[-1,0,42+z],[-9,0,43+z],[-16,1,40+z+wave],[-22,2,40+z+wave])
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
  const shell=0xbf321e,hot=0xe84422,russet=0x8a1a1a,joint=0x521725;
  let wind=w.mode==1?1-w.timer/w.duration:w.mode==2?max(0,1-(1-w.timer/w.duration)*3.1):0;
  let dive=w.attack==3,hide=dive&&w.mode==1?clamp((wind-.05)*2.45):dive&&w.mode==2?clamp((w.timer-.28)*4):0;
  if(w.intro>1.2)hide=clamp((w.intro-1.2)*2.2);
  let fall=w.mode==4?clamp(min(w.timer*3.5,(w.duration-w.timer)*4)):0;
  let lift=(w.attack==1||w.attack==2)?wind:0;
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
      let wrist=[59-raise*15,(39+raise*12)*i,z-10+raise*59];
      if(hide){for(let a of [b,elbow,wrist]){a[0]*=reach;a[1]*=reach;a[2]=mix(z,a[2],reach)}}
      rod(b,elbow,9,8,shell);egg(elbow,9.8,9.6,10,joint);
      rod(elbow,wrist,10,8,hot);egg(wrist,9,9,9,russet);
      let yawn=5+sin(t*4+i)*2+lift*10;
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
  let lower=w.mode==1||w.mode==2?1:w.mode==4?1.4:0;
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
  let angle=player?w.face:w.bf;cs=cos(angle);sn=sin(angle);
  let rot=player?(w.hp<=0?-1.46:w.roll?-TAU*(1-w.roll/.27):-.13*w.moving):0;
  tilt=cos(rot);lean=sin(rot);pivot=player?17:37;
  baseZ=player?(w.roll?sin(PI*w.roll/.27)*7:w.hp<=0?-10:0):0;
  flash=player?(w.hurt>.26?106:0):clamp((w.bhurt-.035)/.10)*147;
  rgba.fill(0);silhouette.fill(0);depth.fill(-2000);
  if(player)knight(w,t);else [hermit,stag,moth][w.boss-1](w,t);
  ink.putImageData(pixels,0,0);shade.putImageData(mask,0,0);
}
