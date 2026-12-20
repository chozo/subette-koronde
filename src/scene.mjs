import {ROOT,joint as J,BGR} from './mesh.mjs'
import {kid,prop,vehicle,crashPose} from './model.mjs?v=scarf-10'
import {ICE_EDGE,clamp,CRASH_TIME,FALL_TIME,SEAT_BEAT,smooth} from './run.mjs'
const ice=[0x8ed8ed,0x93dcec,0x91d8ee,0x95dded],plaster=[0xffd49c,0x80b8c4,0xe7a3a6,0xa0bcd7],awn=[0xea514c,0x078f98,0xf1a127,0xb85b81]
const mod=(n,k)=>(n%k+k)%k,hash=n=>{const v=Math.sin(n*75.123+48.12)*4310.15;return v-Math.floor(v)}
function rect(r,x,y,z,w,d,c){
 const x1=x-w/2,x2=x+w/2,z1=z-d/2,z2=z+d/2
 r.floor(x1,y,z1,x1,z2,x2,z2,c);r.floor(x1,y,z1,x2,z2,x2,z1,c)
}
function shop(r,h,s,z,detail) {
 const id=mod(s*3+(h>0?1:0),4),y=3.4+hash(s+h)*2.2,x=h*10.4,d=r.solid,m=ROOT
 d(m,'cube',plaster[id],x,y/2,z,7.4,y,7.5)
 d(m,'cube',0xeefaed,x,y+.12,z,7.66,.33,7.78)
 d(m,'cube',0x607c93,h*6.65,1.34,z,.11,2.67,6.25)
 d(m,'cube',0xffd079,h*6.54,1.28,z,.13,1.72,5.98)
 if(!detail)return
 for(const dz of [-2.43,-1.19,0,1.19,2.43])d(m,'cube',0x597086,h*6.41,1.21,z+dz,.16,2.36,.14)
 for(const dz of [-2.25,0,2.25]){
  d(m,'cube',0x657d99,h*6.67,y-.74,z+dz,.14,.75,1.38)
  d(m,'cube',0xc7e8e8,h*6.57,y-.74,z+dz,.12,.58,1.18)
 }
 for(let j=-3;j<=3;j++){
  d(m,'cube',j%2===0?awn[id]:0xffedcb,h*6.28,2.66,z+j*.87,.91,.27,.88)
  d(m,'cube',j%2===0?awn[id]:0xffedcb,h*5.86,2.48,z+j*.87,.14,.32,.88)
 }
}
function tree(r,x,z,n){
 const h=2.7+n*.55,d=r.solid
 d(ROOT,'cube',0x826450,x,.44,z,.23,.88,.23)
 d(ROOT,'peak',0x4a9394,x,h*.51,z,1.85,h*.79,1.83)
 d(ROOT,'peak',0xedf9ff,x,h*.68,z,1.50,h*.63,1.53)
}
function pole(r,x,z){
 const d=r.solid
 d(ROOT,'post',0x4c7183,x,1.70,z,.12,3.4,.12)
 d(ROOT,'cube',0x46677d,x,3.57,z,.46,.15,.46)
 d(ROOT,'round',0xffdc88,x,3.29,z,.37,.49,.37)
}
const bgColor=c=>BGR(c)>>>0
function sky(r,g){
 const w=r.width,h=r.height,t=r.tri,z=.0005,a=bgColor(0x61b4e6),b=bgColor(0xd9f3ef)
 t(0,0,z,w,0,z,w,h*.50,z,a,a,b);t(0,0,z,w,h*.5,z,0,h*.5,z,a,b,b)
 // Far-away stylised cirrus: broad, low-contrast little horizontal banks.
 for(let i=0;i<5;i++){
  const x=w*(i*.26-.04)-g.x*w*.0048,y=h*(.088+hash(i+71)*.079),sz=w*(.071+hash(i+2)*.06),c=bgColor(0xc3e4ef)
  const poly=[[-1.19,.02],[-.76,-.16],[-.51,-.24],[-.18,-.19],[.13,-.32],[.46,-.24],[.83,-.09],[1.23,.05]]
  for(let j=1;j<poly.length;j++)t(x,y+.081*sz,z+.0001,x+poly[j-1][0]*sz,y+poly[j-1][1]*sz*.49,z+.0001,x+poly[j][0]*sz,y+poly[j][1]*sz*.49,z+.0001,c)
 }
}
function bunting(r,z,row){
 const d=r.solid,cols=[0xff625c,0xffcd43,0x41c3ac,0xffeee0]
 for(let i=-5;i<=5;i++){
  const y=4.55+i*i*.023,zoff=i*.12
  d(J(ROOT,i,y,z+zoff,0,0,i*.046),'cube',0x687d8b,0,0,0,1.05,.042,.04)
  d(J(ROOT,i,y-.24,z+zoff,.38,Math.PI,0),'peak',cols[mod(i+row,4)],0,0,0,.49,.48,.12)
 }
}
function terrain(r,g,title){
 const s=g.s,d=r.solid
 // The lane extends towards negative Z. Give the surface itself crisp long seams, not a UI grid.
 const start=Math.floor((s-10)/8),end=Math.ceil((s+86)/8)
 for(let k=start;k<=end;k++){
  const z=s-k*8
  rect(r,0,0,z,10.2,8.015,ice[mod(k,4)])
  for(const side of [-1,1]){
   rect(r,side*9,-.018,z,7.82,8.018,0xd9eef6)
   rect(r,side*5.12,.025,z,.20,8.01,k%2?0xc4f0f3:0xd8fbf9)
   if(mod(k,3)===0)rect(r,side*4.88,.016,z,.062,4.0,0xd6f5f6)
  }
  for(let j=0;j<3;j++){
   const x=hash(k*7+j)*9.56-4.78,zp=z+hash(k*3-j)*6-3
   r.floor(x,.016,zp,x+.038,zp+(.4+hash(k+j))*1.6,x+.13,.0+zp-.1,0xb4e7ef)
  }
 }
 if(s<6){
  const z=s-(ICE_EDGE-4)
  rect(r,0,.019,z,10.13,8,0x9badae)
  for(let i=0;i<7;i++)rect(r,hash(i*13+8)*9.4-4.7,.024,z+hash(i+31)*7.5-3.75,.3+hash(i+8)*.74,.20,0xb5c4c0)
  rect(r,0,.026,s-ICE_EDGE,10.14,.09,0xd4f5f7)
 }
 const junctions=g.cars.filter(c=>c.kind==='cross'&&Math.abs(c.at-s)<85)
 for(const c of junctions){
  const z=s-c.at
  rect(r,0,.032,z,33,7.1,0x89c4d5)
  for(const side of [-1,1]){
   for(let j=-4;j<=4;j++)rect(r,j*1.12,.044,z+side*2.94,.67,.98,0xe2f3f3)
   rect(r,side*9.3,.046,z,7.5,.10,0xf8e5a0)
   const m=J(ROOT,side*5.64,0,z+side*3.8)
   d(m,'post',0x456272,0,1.47,0,.115,2.94,.115)
   d(m,'round',0x243b52,0,2.72,0,.77,.34,.28)
   for(const q of [-1,1])d(m,'orb',q<0&&c.active&&!c.retired?0xffb635:0x71848b,q*.19,2.72,.156,.18,.18,.055)
  }
 }
 const from=Math.floor((s-10)/12),to=Math.ceil((s+71)/12)
 for(let k=from;k<=to;k++){
  const z=s-k*12
  if(mod(k,4)===1&&z<1&&z>-49)bunting(r,z-3.66,k)
  for(const side of [-1,1]){
   const zz=z+(side<0?1.7:-2.2)
   if(junctions.some(c=>Math.abs(s-zz-c.at)<8.0))continue
   if(mod(k+side,5)!==0){shop(r,side,k,zz,zz>-43);if(mod(k+side,2)===0)pole(r,side*5.86,zz-4.48)}
   else{tree(r,side*7.7,zz,1.55);tree(r,side*9.4,zz-3.15,.9)}
  }
 }
 // Distant layered mountain ridge and snowcaps (camera-relative, never a collision).
 for(let i=-3;i<=3;i++){
  const h=8+hash(i+93)*9,z=-91+(i%2)*4,x=i*15
  d(ROOT,'peak',0x77aabb,x,h*.38,z,25,h,17)
  d(ROOT,'peak',0xdeeff4,x,h*.697,z,9.5,h*.365,7.1)
 }
 for(const tile of g.tiles){
  const z=s-tile.s;if(z<-63||z>6)continue
  if(tile.kind==='boost'){
   rect(r,tile.x,.045,z,tile.width,tile.length,0x0ba2bf)
   for(let j=-1;j<=1;j++){
    const a=tile.x,b=z+j*1.12
    r.floor(a-.82,.058,b+.38,a,b-.46,a,b-.02,0xa1ffff); r.floor(a,.058,b-.46,a+.82,b+.38,a,b-.02,0xa1ffff)
   }
  }else{
   rect(r,tile.x,.044,z,tile.width,tile.length,0xd5edf2)
   for(let j=0;j<5;j++){
    const x=tile.x+(j%2-.5)*.87,zz=z+(j-2)*.79
    d(ROOT,'orb',0xf4faf9,x,.09,zz,1.38,.47,1.16)
   }
  }
 }

}
export function draw(r,g,clock,reduce=false){
 const w=r.width,h=r.height,portrait=w/h<.89,title=g.phase==='title',result=g.phase==='result'
 const focal=Math.min(h*(portrait?.73:.88),w*1.35)
 const flight=crashPose(g,reduce)
 const follow=flight?Math.min(1,(g.phase==='result'?1:g.phaseTime)*6):0
 const approach=g.phase==='walk'?1:g.phase==='fall'?1-smooth(g.phaseTime/FALL_TIME):0
 const cx=g.x*(portrait?.72:.38)*(1-follow)+(flight?.x??0)*follow+.70*approach
 r.begin();sky(r,g)
 r.camera({cx:cx+(title?(portrait?.93:1.9):0),cy:title?.73:1.02+(flight?.y??0)*.72,
  cz:title?-.35:-2.6+(flight?.z??0)*.93,dist:title?(portrait?5.1:5.8):(portrait?8.0:8.6)+.65*follow,
  pitch:title?.278:.36-.11*follow-.043*approach,focal,center:h*(title?(portrait?.53:.51):(portrait?.50:.51))-.025*h*follow,
  centerX:w*(title?(portrait?.62:.57):.5),yaw:title?-.23:.11*approach,tilt:0})
 terrain(r,g,title)
 for(const p of g.props){
  if(p.hit)continue
  const z=g.s-p.s
  if(z>4.3||z<-(portrait?50:58))continue
  prop(r,p,z,z>-19)
 }
 for(const p of g.flying)prop(r,p,g.s-p.ps,true)
 for(const c of g.cars){
  const z=g.s-c.s
  if(c.active&&!c.retired&&z>-64&&z<6.5&&Math.abs(c.x)<17)vehicle(r,c,z,clock)
 }
 if(g.phase==='run'){
  const pulse=clock*3,gx=g.x
  if(g.speed>19&&!reduce){
   const hurry=Math.min(1,(g.speed-19)/24)
   for(let j=0;j<7;j++)for(const side of [-1,1]){
    const u=(clock*(.35+g.speed*.037)+j*.143)%1,z=2.3-u*18
    const x=gx+side*(2.35+hash(j*6)*1.9)
    r.floor(x,.029,z,x+side*.039,.03+z+(.45+u*.7)*hurry,x+side*.12,z+.10,0xe3f8f8)
   }
  }
  if(g.spin>0){
   for(let i=0;i<24;i++){
    const a=i*Math.PI/12+pulse,b=a+.157
    const x=gx+1.97*Math.cos(a),z=1.52*Math.sin(a)
    r.floor(x,.087,z,gx+1.97*Math.cos(b),1.52*Math.sin(b),gx+2.18*Math.cos(b),1.68*Math.sin(b),i%2?0xffcb39:0xfffbdb)
   }
  }
  for(let i=0;i<5;i++){
   const f=(pulse*.9+i*.2)%1
   for(const side of [-1,1]){
    const x=gx+side*(.39+f*.68),z=.6+f*1.57
    r.floor(x,.043,z,x+.062,.0+z+.44,x+.11,.0+z+.13,g.spin>0?0xffedac:0xe3f8f8)
   }
  }
 }
 if(!reduce&&(g.phase==='fall'||g.phase==='run'&&g.elapsed<.2)){
  const t=g.phase==='fall'?g.phaseTime-SEAT_BEAT*FALL_TIME:(1-SEAT_BEAT)*FALL_TIME+g.elapsed
  if(t>=0&&t<.37)for(let j=0;j<8;j++){
   const a=j*Math.PI*.25,k=t/.37,sz=.16*(1-k)
   r.solid(ROOT,'orb',0xcdf9ff,g.x+Math.cos(a)*(.27+.82*k),.035+(.25*k*(1-k)),Math.sin(a)*(.24+.66*k),sz,sz,sz)
  }
 }
 kid(r,g,flight?g.elapsed+(result?CRASH_TIME:g.phaseTime):clock,reduce,flight)
 if(g.phase==='crash'&&g.phaseTime<.27){
  const t=g.phaseTime,amp=reduce?.6:Math.min(t*7+.15,1)
  for(let j=0;j<7;j++){
   const a=j*2*Math.PI/7,tick=J(ROOT,g.x+Math.cos(a)*.88*amp,1.14+Math.sin(a)*.59*amp,.02,0,0,a-Math.PI/2)
   r.solid(tick,'peak',j%2?0xff9130:0xffce3a,0,0,0,.18,.34,.10)
  }
 }
 if(flight&&g.phase==='crash'&&!reduce){
  // Separate crumbs behind the airborne character, then a soft powder puff at touchdown.
  if(flight.u>.12&&flight.u<1)for(let j=1;j<=5;j++){
   const trail=crashPose(g,false,Math.max(0,g.phaseTime-j*.065))
   const size=.23-j*.027
   r.solid(J(ROOT,trail.x,(trail.y+.38)+(j%2?.22:-.13),trail.z,0,0,j*.66),'peak',
    j%2?0xffdc72:0xfff6ca,0,0,0,size,size,.09)
  }
  if(flight.v>0&&flight.v<.92)for(let j=0;j<7;j++){
   const a=j*Math.PI*2/7,p=flight.v,sz=.31*(1-p)
   r.solid(ROOT,'orb',0xedfaff,flight.x+Math.cos(a)*p,.05+p*.30,flight.z+Math.sin(a)*p,sz,sz,sz)
  }
 }
 r.end()
}
