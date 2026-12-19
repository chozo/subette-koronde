import test from 'node:test'
import assert from 'node:assert/strict'
import {Run,clamp,CAP,STEP,cruisingSpeed} from '../dist/run.mjs'
import {VEHICLES,encounter,extents,touchFraction,wakeCar,warning} from '../dist/traffic.mjs'
function solitary(i){
 const g=new Run();g.start();Object.assign(g,{phase:'run',s:0,nextAt:Infinity,nextRow:9999,tiles:[],props:[],cars:[]})
 const c=encounter(i,5);Object.assign(c,{active:true,x:0,s:5});g.cars.push(c)
 return {g,c}
}
for(const [i,kind] of ['parked','cross','oncoming','forward'].entries())test(kind+' traffic: swept collision freezes score, has visible crash beat, cannot be spun through',()=>{
 const {g,c}=solitary(i);assert.equal(c.kind,kind)
 // All encounters meet the sliding body around t=0.2; no fake scoring target for the car.
 if(kind==='cross'){c.dir=1;c.vx=4.9;c.x=-1.45}
 g.charge=CAP;assert.ok(g.trigger())
 for(let n=0;n<150&&g.phase==='run';n++)g.tick(0)
 assert.equal(g.phase,'crash');assert.equal(g.crash.cause,VEHICLES[kind].cause)
 assert.equal(g.events.filter(e=>e.kind==='crash').length,1)
 assert.equal(g.speed,0);assert.ok(g.peakSpeed>=14.5)
 const stat=[g.score,g.s,c.x,c.s,g.count,g.peakSpeed];g.knock({kind:'cone',s:g.s,x:g.x});assert.equal(g.trigger(),false)
 g.pause();g.advance(.25);assert.equal(g.phaseTime,0);g.pause(false)
 for(let n=0;n<65;n++)g.advance(1/60)
 assert.equal(g.phase,'crash');for(let n=0;n<60;n++)g.advance(1/60)
 assert.equal(g.phase,'result');assert.deepEqual([g.score,g.s,c.x,c.s,g.count,g.peakSpeed],stat)
 g.start();assert.equal(g.crash,null);assert.equal(g.phase,'walk');assert.equal(g.peakSpeed,0)
})
test('continuous hit box: fast crossing, car corner graze, and barely outside misses in all orientations',()=>{
 for(let id=0;id<4;id++){
  const c=encounter(id,0);c.x=c.s=0;const [w,l]=extents(c)
  assert.ok(touchFraction(c,0,-9,0,9,0,0)>0)
  assert.equal(touchFraction(c,w+.43+.001,-5,w+.43+.001,5,0,0),null)
  assert.notEqual(touchFraction(c,w+.43-.001,-5,w+.43-.001,5,0,0),null)
  assert.equal(touchFraction(c,0,l+.77+.001,0,l+.77+.001,0,0),null)
 }
 const c=encounter(1,0);c.x=9;c.s=0;assert.notEqual(touchFraction(c,0,0,0,0,-9,0),null)
})
test('crossing traffic moves sideways with constant world speed, oncoming/forward go opposite ways and parked is stationary',()=>{
 for(let id=0;id<4;id++){
  const {g,c}=solitary(id);c.at=c.s=45;c.x=3.6;g.x=-3.8;const x=c.x,s=c.s
  g.advance(.25)
  assert.ok(Math.abs(c.x-x-c.vx*.25)<1e-9);assert.ok(Math.abs(c.s-s-c.vs*.25)<1e-9)
  assert.ok(id===0?c.x===x&&c.s===s:id===1?c.x!==x:id===2?c.s<s:c.s>s)
  g.pause();const pair=[c.x,c.s];g.advance(.25);assert.deepEqual([c.x,c.s],pair)
 }
})
test('warnings are directional, distinguish hazards and are available well before contact',()=>{
 for(let id=0;id<4;id++){
  const {c,g}=solitary(id);c.s=25;c.at=25;c.active=false;wakeCar(c,g)
  if(c.kind==='parked')c.active=true
  c.x=c.kind==='parked'?-3.7:c.x
  const w=warning(g);assert.equal(w.car.kind,c.kind);assert.ok(w.text.includes(VEHICLES[c.kind].label))
  const d=(c.s-g.s)/(g.speed-c.vs);assert.ok(d>1.6&&d<3)
 }
})
function drive(g){
 const pick=g.cars.filter(c=>c.active&&!c.retired&&c.s>=g.s-4&&!(c.kind==='cross'&&c.x*c.dir>8)).map(c=>({c,t:(c.s-g.s)/Math.max(2,g.speed-c.vs)})).filter(o=>o.t>-.30&&o.t<2.77).sort((a,b)=>a.t-b.t)[0];
 let target=0
 const prop=g.props.find(p=>!p.hit&&p.s>g.s+3&&p.s<g.s+21);
 if(prop)target=prop.x
 if(pick){
 const {c,t}=pick,center=c.x+c.vx*Math.max(0,t),w=extents(c)[0]+.78+(c.kind==='cross'?.43:.1)
 let options=[-4.15,-3.4,-2.65,-1.8,-.9,0,.9,1.8,2.65,3.4,4.15].filter(x=>Math.abs(x-center)>w);
 if(options.length){
 const cost=x=> Math.abs(x-g.x)*.39+Math.abs(x-target)*.11+Math.max(0,4.6-Math.abs(x-center))*1.15
 target=options.sort((a,b)=>cost(a)-cost(b))[0]
 }
 }
 return clamp((target-g.x)*2.8-g.vx*.13,-1,1)
}
test('active steering can pass 1.2 km, all four car types recur, streaming stays bounded',()=>{
 const g=new Run();g.start();const passed=new Map();let trafficMax=0,propsMax=0,tilesMax=0
 for(let f=0;f<18000&&g.phase!=='result'&&g.s<1220;f++){
  g.advance(1/60,drive(g));g.events.length=0
  for(const c of g.cars)if(c.active&&c.at<g.s)passed.set(c.id,c.kind)
  trafficMax=Math.max(trafficMax,g.cars.length);propsMax=Math.max(propsMax,g.props.length);tilesMax=Math.max(tilesMax,g.tiles.length)
 }
 assert.equal(g.phase,'run');assert.ok(g.s>=1220&&g.score>44000&&g.count>105)
 assert.ok(trafficMax<=8&&propsMax<150&&tilesMax<28)
 assert.ok(g.speed>35&&g.speed<49);assert.ok([...Object.keys(VEHICLES)].every(k=>[...passed.values()].filter(v=>v===k).length>=4))
 // Releasing at full pace remains risky: the old ending isn't just an infinite empty lane.
 for(let n=0;n<30000&&g.phase!=='result';n++)g.advance(STEP,0)
 assert.equal(g.phase,'result');assert.ok(g.crash)
})

test('sustained skating builds speed past the old cap and cuts reaction time',()=>{
 const g=new Run();g.start();g.phase='run';g.cars=[];g.props=[];g.tiles=[]
 g.nextAt=g.nextRow=Infinity
 let early=null,mid=null,late=null
 for(let f=0;f<5000&&g.s<1100;f++){
  g.advance(1/60)
  if(early===null&&g.s>=70)early=g.speed
  if(mid===null&&g.s>=500)mid=g.speed
  if(late===null&&g.s>=1000)late=g.speed
 }
 assert.ok(early>=12&&early<13)
 assert.ok(mid>=28&&mid<31)
 assert.ok(late>=36&&late<40)
 assert.ok(39/late<.43*(39/early))
 assert.ok(cruisingSpeed(2000)>cruisingSpeed(1000))
 const beforeSpin=g.speed;g.charge=CAP;assert.ok(g.trigger())
 assert.ok(g.speed>beforeSpin,'spin must not cap a fast run')
})

test('no stationary strip of road is a permanent safe path',()=>{
 for(let lane=-4.5;lane<=4.5;lane+=.25){
  const g=new Run();g.start()
  for(let i=0;i<3000&&g.phase!=='result';i++){
   const input=clamp((lane-g.x)*2.8-g.vx*.13,-1,1)
   g.advance(1/60,input)
  }
  assert.equal(g.phase,'result','lane '+lane)
  assert.ok(g.crash&&g.s<420,'lane '+lane)
 }
})
