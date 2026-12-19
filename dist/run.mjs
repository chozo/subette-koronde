// Simulation in metres. Positive s runs downhill; no wall-clock or DOM dependencies.
import {encounter,encounterGap,wakeCar,touchFraction,VEHICLES} from './traffic.mjs'
export const LIMIT=4.52, CAP=8, SPIN=1.38, LINK=1.64, STEP=1/120
export const CRASH_TIME=1.92
// Reaching new distance builds momentum; the slope eases only near extreme speeds.
export const cruisingSpeed=s=>12.1+32*(-Math.expm1(-Math.max(0,s-64)/570))
export const WALK_TIME=1.65, FALL_TIME=1.02, WALK_FROM=-4.71, ICE_EDGE=-2.72, SEAT_BEAT=.73
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
export const mix=(a,b,t)=>a+(b-a)*t
export const targets={
 cone:{title:'コーン',r:.34,points:100},snow:{title:'雪だるま',r:.53,points:170},
 gift:{title:'プレゼント',r:.41,points:130},bucket:{title:'バケツ',r:.38,points:110},
 drum:{title:'福だるま',r:.50,points:220}
}
export const kmPerHour=metresPerSecond=>Math.round(metresPerSecond*3.6)
export const multiplier=n=>1+(n>=4)+(n>=9)+(n>=15)+(n>=23)
export function rank(points){
 return points>=200000?'S':points>=150000?'A':points>=100000?'B':points>=50000?'C':'D'
}
export const SPOTS=[
 // First square, then the shopping street, then the shrine approach.
 // Each beat: centre x, formation, optional extra lane [boost/snow, x]
 [0,0],[-2.35,1],[1.0,0,'boost',-3.25],[3.2,2],[-.7,1,'snow',2.5],
 [-3.4,2,'boost',.3],[.5,3], [3.4,1,'snow',-.85],[-1.25,4],[1.5,2,'boost',-2.75],
 [-2.85,0,'snow',.8],[-.67,3],[2.9,1,'boost',-1.6],[.53,2,'snow',-2.8],[-3.05,1,'snow',1.47],
 [-1.75,4,'boost',2.7],[2.85,0,'snow',-.32],[.55,2],[-3.12,3],[1.78,1,'boost',-2.6],
 [3.54,2,'snow',.16],[-.33,3,'snow',3.45],[-3.37,2,'boost',.72],[.84,4,'snow',-2.1],[3.1,3],
 [-1.72,2,'snow',1.7],[1.32,3,'boost',-3.57],[3.37,4,'snow',.16],[-.78,2,'snow',3.45],
 [-3.54,1,'boost',.3],[1.2,3,'snow',-2.62],[.05,5]
]
export function makeCourse(first=0,rows=12){
 const props=[],tiles=[]
 let uid=0
 const at=(x,s,kind)=>props.push({x,s,kind,id:uid++,hit:false})
 for(let i=first;i<first+rows;i++){
   const block=Math.floor(i/SPOTS.length),mirror=block%2?-1:1
   const [cx,form,tile,ctx]=SPOTS[(i+7*block)%SPOTS.length],x=cx*mirror,tx=ctx*mirror
   uid=i*24
   const s=8+i*14
   if(tile)tiles.push({x:tx,s:s+.1,width:2.32,length:4.7,kind:tile,spent:false})
   const sign=i%2?-1:1,kind=['cone','gift','bucket'][i%3]
   if(form===0){
    for(let k=0;k<4;k++)at(x+k*.26*sign,s+k*1.58,'cone')
   }else if(form===1){
    at(x,s,'snow')
    for(const d of [-1,1])at(x+d*.76,s+1.35,kind)
    at(x,s+2.95,'gift')
   }else if(form===2){
    for(let j=0;j<3;j++)for(const side of [-1,1])at(x+side*.63,s+j*1.58,j===1?'snow':kind)
   }else if(form===3){
    const dir=x>0?-1:1
    for(let j=0;j<5;j++)at(x+dir*j*.69,s+j*1.04,j===2?'drum':kind)
   }else if(form===4){
    at(x,s,'drum')
    for(let j=0;j<3;j++)for(const side of [-1,1])at(clamp(x+side*(.52+j*.77),-4.56,4.56),s+1.5+j*1.27,j===2?'gift':'cone')
   }else{
    for(let z=0;z<4;z++)for(let j=-z;j<=z;j++)at(j*1.15,s+z*1.55,z===3?'drum':z<2?'snow':'gift')
   }
   // Small split routes outside the principal line. No lane is automatically best.
   if(i>1&&i%32!==31&&!tile&&form!==4){
    const alt=x>0?-3.3:3.3
    at(alt,s+.57,'bucket'); at(alt,s+2.44,'drum')
   }
 }
 return {props,tiles}
}
export class Run {
 constructor(){this.reset()}
 reset(){
  Object.assign(this,{...makeCourse(),nextRow:12,nextCar:0,nextAt:32,cars:[],crash:null,phase:'title',paused:false,elapsed:0,acc:0,phaseTime:0,s:0,x:0,vx:0,
    speed:12,peakSpeed:0,spin:0,spinCount:0,charge:0,score:0,count:0,chain:0,record:0,bumped:0,link:0,
    jump:0,bank:0,boost:0,slow:0,events:[],flying:[],tileCount:0,hitsByKind:{},bowled:0})
  this.stream()
 }
 start(){this.reset();this.phase='walk';this.s=WALK_FROM;this.events.push({kind:'start'})}
 stream(){
  while(8+this.nextRow*14<this.s+127){
   const part=makeCourse(this.nextRow,6);this.nextRow+=6
   this.props=this.props.filter(p=>p.s>this.s-12).concat(part.props)
   this.tiles=this.tiles.filter(t=>t.s>this.s-12).concat(part.tiles)
  }
  while(this.nextAt<this.s+125){
   this.cars=this.cars.filter(c=>!c.retired&&Math.max(c.s,c.at)>this.s-18)
   this.cars.push(encounter(this.nextCar,this.nextAt))
   this.nextAt+=encounterGap(this.nextCar,this.nextAt);this.nextCar++
  }
 }
 pause(state=true){if(['walk','fall','run','crash'].includes(this.phase))this.paused=state}
 // Sample speed changes in the simulation, independent of rendering and before impacts.
 setRunSpeed(value){this.speed=value;this.peakSpeed=Math.max(this.peakSpeed,value)}
 trigger(){
  if(this.paused||this.phase!=='run'||this.charge<CAP||this.spin>0)return false
  this.charge=0;this.spin=SPIN;this.setRunSpeed(this.speed+2.5);this.slow=0;this.spinCount++
  this.events.push({kind:'spin'});return true
 }
 advance(sec,steer=0){
  if(this.phase==='title'||this.phase==='result'||this.paused||!Number.isFinite(sec)||sec<=0)return
  this.acc+=Math.min(.25,sec)
  while(this.acc+1e-10>=STEP&&this.phase!=='result'){this.acc-=STEP;this.tick(clamp(steer,-1,1))}
 }
 knock(p,depth=0,origin=null){
  if(p.hit||this.phase!=='run')return
  const type=targets[p.kind],sweep=this.spin>0
  this.chain++;this.record=Math.max(this.record,this.chain);this.link=LINK;this.count++
  this.hitsByKind[p.kind]=(this.hitsByKind[p.kind]||0)+1
  if(depth>0)this.bowled++
  const points=type.points*multiplier(this.chain)*(this.boost>0?2:1)
  this.score+=points
  const dx=p.x-(origin?origin.px:this.x)
  const shove=clamp(dx*4+(origin?origin.vx*.49:this.vx*.25),-4.6,4.6)
  Object.assign(p,{hit:true,age:0,depth,px:p.x,ps:p.s,vx:shove+(p.id%2?1:-1)*.38,
   vs:(sweep?1.06:.83)*this.speed,vy:3.6+(p.id%4)*.51+(sweep?1:0),py:0,rolled:false})
  this.flying.push(p)
  this.events.push({kind:'hit',id:p.id,x:p.x,s:p.s,depth,points,chain:this.chain,tag:p.kind})
  if(!sweep){
   this.speed=Math.max(7,this.speed-(p.kind==='snow'?.35:.085))
   if(this.charge<CAP&&++this.charge===CAP)this.events.push({kind:'ready'})
  }
 }
 fly(){
  for(const p of this.flying){
   p.age+=STEP;p.px+=p.vx*STEP;p.ps+=p.vs*STEP;p.py+=p.vy*STEP;p.vy-=15*STEP
   p.vs*=1-.74*STEP;p.vx*=1-.78*STEP
   if(p.py<0){p.py=0;p.vy=-p.vy*.28;p.vs*=.84}
   // A low, flying prop can bowl over its neighbour once. The cascade has a depth limit.
   if(p.rolled||p.depth>=2||p.age>.38||p.py>.86||this.phase!=='run')continue
   for(const q of this.props){
    if(q.hit||q.s<p.s+.2||q.s<p.ps-1||q.s>p.ps+1)continue
    if((p.ps-q.s)**2+(p.px-q.x)**2<(targets[q.kind].r+targets[p.kind].r+.09)**2){
     this.knock(q,p.depth+1,p);p.rolled=true;p.vx*=-.51;p.vs*=.68;break
    }
   }
  }
  this.flying=this.flying.filter(p=>p.age<1.4&&p.ps>this.s-7)
 }
 tick(steer){
  const dt=STEP
  this.phaseTime+=dt
  if(this.phase==='walk'){
   this.s=mix(WALK_FROM,ICE_EDGE,clamp(this.phaseTime/WALK_TIME,0,1))
   if(this.phaseTime+1e-10>=WALK_TIME){this.phaseTime=0;this.phase='fall';this.s=ICE_EDGE;this.events.push({kind:'slip'})}
   return
  }
  if(this.phase==='fall'){
   const p=clamp(this.phaseTime/FALL_TIME,0,1)
   this.s=mix(ICE_EDGE,0,.10*p+.90*p**4.8)
   if(p>=SEAT_BEAT&&p-dt/FALL_TIME<SEAT_BEAT)this.events.push({kind:'seat'})
   if(this.phaseTime+1e-10>=FALL_TIME){this.phaseTime=0;this.s=0;this.phase='run';this.peakSpeed=this.speed;this.events.push({kind:'land'})}
   return
  }
  if(this.phase==='crash'){
   if(this.phaseTime+1e-10>=CRASH_TIME){this.phase='result';this.phaseTime=0;this.events.push({kind:'result'})}
   return
  }
  this.stream()
  const oldX=this.x,oldS=this.s
  for(const c of this.cars)wakeCar(c,this)
  this.elapsed+=dt
  for(const key of ['spin','link','bank','boost','slow','jump'])this[key]=Math.max(0,this[key]-dt)
  if(this.link===0)this.chain=0
  const fast=this.boost>0,spinning=this.spin>0
  this.vx+=(steer*((spinning?9.5:8.65)+Math.min(2.65,Math.max(0,this.speed-18)*.115))-this.vx)*dt*(steer===0?4.7:6.35)
  this.x+=this.vx*dt
  if(Math.abs(this.x)>LIMIT){
   this.x=Math.sign(this.x)*LIMIT
   this.vx*=-.52
   if(this.bank===0&&!spinning){this.events.push({kind:'edge'});this.bank=1;this.speed=Math.max(7,this.speed-1.7);this.chain=this.link=0}
  }
  const base=cruisingSpeed(this.s)
  const aim=fast||spinning?Math.max(18.4,base+(fast?3.8:2.8)):base
  this.setRunSpeed(this.speed+clamp((aim-this.speed)*.86,-4.6,5.6)*dt)
  this.s+=this.speed*dt
  let first=null,frac=Infinity
  for(const c of this.cars){
   if(!c.active||c.retired)continue
   const ox=c.x,os=c.s
   c.x+=c.vx*dt;c.s+=c.vs*dt
   const t=touchFraction(c,oldX,oldS,this.x,this.s,ox,os)
   if(t!==null&&t<frac){first=c;frac=t}
   if(c.s<this.s-12||c.kind==='cross'&&c.x*c.dir>19)c.retired=true
  }
  if(first){
   // Freeze all bodies at actual contact. The collision cannot score, including during spin.
   for(const c of this.cars)if(c.active&&!c.retired){c.x-=c.vx*dt*(1-frac);c.s-=c.vs*dt*(1-frac)}
   this.x=mix(oldX,this.x,frac);this.s=mix(oldS,this.s,frac)
   this.crash={id:first.id,kind:first.kind,cause:VEHICLES[first.kind].cause,x:first.x,s:first.s,
    away:first.kind==='cross'?Math.sign(first.vx)||first.dir||1:Math.sign(this.x-first.x)||(first.id%2?1:-1)}
   this.phase='crash';this.phaseTime=0;this.spin=this.vx=this.speed=0
   this.events.push({kind:'crash',vehicle:first.kind});return
  }
  for(const pad of this.tiles){
   if(pad.spent||Math.abs(this.s-pad.s)>pad.length*.5||Math.abs(this.x-pad.x)>pad.width*.5+.18)continue
   pad.spent=true;this.tileCount++
   if(pad.kind==='boost'){this.boost=1.6;this.slow=0;this.setRunSpeed(Math.max(this.speed,17,base+2.6));this.events.push({kind:'boost'})}
   else if(spinning){this.events.push({kind:'break'})}
   else {this.chain=this.link=this.boost=0;this.slow=.96;this.speed=Math.max(7,this.speed-Math.min(9,this.speed*.46));this.vx*=.52;this.bumped++;this.events.push({kind:'slow'})}
  }
  const rx=spinning?2.2:.73,rs=spinning?1.5:.91
  for(const p of this.props){
   if(p.hit||p.s<this.s-2||p.s>this.s+2.1)continue
   const r=targets[p.kind].r
   if(((p.s-this.s)/(rs+r))**2+((p.x-this.x)/(rx+r))**2<1)this.knock(p)
  }
  this.fly()
 }
}
