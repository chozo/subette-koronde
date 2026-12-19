import test from 'node:test'
import assert from 'node:assert/strict'
import {Run,STEP,CAP,LINK,SPOTS,makeCourse,rank,multiplier,clamp,targets} from '../dist/run.mjs'

function finish(policy=()=>0,g=new Run(),hz=60){
 g.start()
 for(let i=0;i<10000&&g.phase!=='result';i++){g.advance(1/hz,policy(g));g.events.splice(0)}
 assert.equal(g.phase,'result')
 return g
}
function bare(){const g=new Run();g.start();g.phase='run';g.s=0;g.props=[];g.tiles=[];g.cars=[];g.nextAt=Infinity;g.nextRow=9999;return g}
const piece=(id,kind='cone',x=0,s=0)=>({id,kind,x,s,hit:false})
test('title stays still; normal walking reaches the ice before slipping and landing',()=>{
 const g=new Run();g.advance(7,1);assert.equal(g.phase,'title');assert.equal(g.s,0);g.start()
 assert.equal(g.phase,'walk')
 const start=g.s
 for(let i=0;i<60;i++)g.advance(1/60,1)
 assert.equal(g.phase,'walk');assert.ok(g.s>start&&g.s<0);assert.equal(g.score,0);assert.equal(g.x,0)
 g.pause();g.advance(.25);assert.equal(g.phase,'walk');g.pause(false)
 for(let i=0;i<50;i++)g.advance(1/60)
 assert.equal(g.phase,'fall');assert.ok(g.s<0);assert.equal(g.events.filter(e=>e.kind==='slip').length,1)
 for(let i=0;i<65;i++)g.advance(1/60,1)
 assert.equal(g.phase,'run');assert.ok(g.s>0);assert.equal(g.events.filter(e=>e.kind==='land').length,1)
})
test('course generation is reproducible, varied and recreates mutable state',()=>{
 const a=makeCourse(),b=makeCourse()
 assert.deepEqual(a,b);assert.equal(new Set(a.props.map(p=>p.id)).size,a.props.length)
 assert.deepEqual([...new Set(a.props.map(p=>p.kind))].sort(),Object.keys(targets).sort())
 assert.ok(a.props.every(p=>p.s>0&&p.s<200&&Math.abs(p.x)<5.19))
 a.props[0].hit=true;assert.equal(b.props[0].hit,false)
 assert.deepEqual([...new Set(a.tiles.map(p=>p.kind))].sort(),['boost','snow'])
})
test('steering has lateral inertia, drifts after release and stays on the street',()=>{
 const g=bare();g.advance(.1,1);assert.ok(g.vx>0&&g.vx<8.7)
 const x=g.x,v=g.vx;g.advance(.1,0);assert.ok(g.x>x&&g.vx<v)
 for(let i=0;i<300;i++)g.advance(1/60,1);assert.ok(g.x<=4.52&&g.x>4.3)
 assert.ok(g.events.some(e=>e.kind==='edge'))
})
test('knockdowns count once; combo multipliers step at 4, 9, 15 and 23',()=>{
 const g=bare()
 for(let i=0;i<24;i++){
  const p=piece(i);const before=g.score;g.knock(p);assert.equal(g.score-before,100*multiplier(i+1))
  g.knock(p);assert.equal(g.count,i+1)
 }
 assert.equal(g.record,24);assert.deepEqual([3,4,8,9,14,15,22,23].map(multiplier),[1,2,2,3,3,4,4,5])
 for(let i=0;i<Math.ceil((LINK+.01)/STEP);i++)g.tick(0)
 assert.equal(g.chain,0);assert.equal(g.record,24)
})
test('a low flying object hits a second prop without direct contact',()=>{
 const g=bare();const a=piece(0),b=piece(1,'cone',0,1.48)
 g.props=[a,b];g.knock(a);for(let i=0;i<30;i++)g.fly()
 assert.equal(b.hit,true);assert.ok(b.depth>0);assert.equal(g.bowled,1)
})
test('spin unlocks at eight, cannot be spammed, and expands horizontal reach',()=>{
 const g=bare();assert.equal(g.trigger(),false)
 for(let i=0;i<CAP;i++)g.knock(piece(i,'cone',8,8))
 assert.equal(g.charge,CAP);assert.equal(g.trigger(),true);assert.equal(g.trigger(),false)
 const p=piece(100,'gift',2.05,.2);g.props=[p];g.advance(.05);assert.equal(p.hit,true);assert.equal(g.charge,0)
 const normal=bare(),q=piece(101,'gift',2.05,.2);normal.props=[q];normal.advance(.05);assert.equal(q.hit,false)
})
test('boost doubles points; snow interrupts combo and slows, spin breaks through',()=>{
 const pad=kind=>({kind,x:0,s:.05,width:2,length:3,spent:false})
 const fast=bare();fast.tiles=[pad('boost')];fast.tick(0);assert.ok(fast.speed>=16);fast.knock(piece(99));assert.equal(fast.score,200)
 const snow=bare();snow.knock(piece(1));snow.tiles=[pad('snow')];snow.tick(0);assert.equal(snow.chain,0);assert.ok(snow.speed<9);assert.equal(snow.bumped,1)
 for(let j=0;j<5;j++)snow.tick(0);assert.equal(snow.bumped,1)
 const spinning=bare();spinning.charge=CAP;spinning.trigger();spinning.tiles=[pad('snow')];spinning.tick(0)
 assert.equal(spinning.bumped,0);assert.ok(spinning.events.some(e=>e.kind==='break'))
})
test('each run keeps its peak through instant spin, boost and later slowdown',()=>{
 const g=bare()
 g.tiles=[{kind:'boost',x:0,s:0,width:2,length:2,spent:false}]
 g.props=[piece(1)]
 g.tick(0)
 assert.equal(g.peakSpeed,17);assert.ok(g.speed<17,'prop slows player after boost in the same step')
 g.charge=CAP;const spinSpeed=g.speed+2.5;assert.ok(g.trigger());assert.equal(g.peakSpeed,spinSpeed)
 g.pause();g.advance(.25);assert.equal(g.peakSpeed,spinSpeed)
 g.start();assert.equal(g.peakSpeed,0)
 while(g.phase!=='run')g.advance(STEP)
 assert.equal(g.peakSpeed,12)
})
test('pause halts time and actions, resume and reset leave no stale state',()=>{
 const g=bare();g.charge=CAP;g.pause();g.advance(.2,1);assert.equal(g.s,0);assert.equal(g.trigger(),false)
 g.pause(false);g.advance(.1,1);assert.ok(g.s>0)
 g.knock(piece(6));g.reset();assert.equal(g.count,0);assert.equal(g.paused,false);assert.equal(g.charge,0);assert.equal(g.phase,'title');assert.equal(g.flying.length,0)
})
test('fixed-step runs give identical neutral results at 30/60/120 fps',()=>{
 const runs=[30,60,120].map(hz=>finish(()=>0,new Run(),hz))
 assert.deepEqual(runs.map(g=>[g.score,g.count,g.record,g.peakSpeed]),Array(3).fill([runs[0].score,runs[0].count,runs[0].record,runs[0].peakSpeed]))
})
test('rank thresholds inclusive, capped at S',()=>assert.deepEqual([0,49999,50000,99999,100000,149999,150000,199999,200000,999999].map(rank),['D','D','C','C','B','B','A','A','S','S']))

test('idle and edge-hugging cannot survive; repeat runs and retry start fresh',()=>{
 const idle=finish(),left=finish(()=>-1),right=finish(()=>1),spam=finish(g=>{g.trigger();return 0})
 assert.equal(idle.crash.kind,'cross');assert.equal(left.crash.kind,'parked')
 for(const g of [idle,left,right,spam])assert.ok(g.crash&&g.s>15&&g.s<300)
 idle.start();assert.equal(idle.crash,null);assert.equal(idle.score,0);assert.equal(idle.phase,'walk')
})

test('seat contact is announced while still in the intro, then sliding starts at the previous pace',()=>{
 const g=new Run();g.start()
 let touches=0
 while(g.phase!=='run'){
  g.advance(STEP)
  for(const e of g.events.splice(0))if(e.kind==='seat'){
   assert.equal(g.phase,'fall');assert.ok(g.s<0);touches++
  }
 }
 assert.equal(touches,1);assert.equal(g.s,0);assert.equal(g.speed,12);assert.equal(g.score,0)
})
