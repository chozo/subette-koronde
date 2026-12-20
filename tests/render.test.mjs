import test from 'node:test'
import assert from 'node:assert/strict'
import {projector,rasterizer,BGR} from '../src/mesh.mjs'
import {draw} from '../src/scene.mjs'
import {Run} from '../src/run.mjs'
import {readFileSync,existsSync} from 'node:fs'
test('software renderer writes opaque, varied imagery at mobile and desktop ratios',()=>{
 for(const [w,h] of [[135,240],[240,135],[150,150]]){
  const buffer=new Uint8ClampedArray(w*h*4),r=projector(w,h,rasterizer(w,h,buffer)),g=new Run()
  for(const phase of ['title','walk','fall','run' ,'crash','result']){
   g.phase=phase;g.phaseTime=.6;g.s=phase==='run'?122:phase==='crash'?75:0
   draw(r,g,1.3);assert.ok(new Set(new Uint32Array(buffer.buffer)).size>400)
   for(let k=3;k<buffer.length;k+=44)assert.equal(buffer[k],255)
  }
 }
})
test('every scene triangle is finite, bounded, and within the GPU batch capacity',()=>{
 for(const [w,h,s] of [[320,568,0],[844,390,136],[390,844,450]]){
  let count=0;const r=projector(w,h,{begin(){},end(){},tri(...a){count++;assert.ok(a.every(Number.isFinite))}})
  const g=new Run();g.phase='run';g.s=s;g.stream();g.cars.forEach(c=>{c.active=true});g.spin=.61;g.x=3.7;draw(r,g,5.6);assert.ok(count>500&&count<90000)
 }
})
test('Z buffer puts nearer triangles on top regardless of submission order',()=>{
 const buffer=new Uint8ClampedArray(16*16*4),r=rasterizer(16,16,buffer)
 for(const order of [[.5,.1],[.1,.5]]){
  r.begin();for(const z of order)r.tri(1,1,z,13,1,z,2,13,z,BGR(z===.5?0xff0000:0x00ff00))
  assert.deepEqual([...buffer.slice((3*16+3)*4,(3*16+3)*4+4)],[255,0,0,255])
 }
})
test('all app selectors exist and the game has no third-party runtime dependency',()=>{
 const index=readFileSync(new URL('../index.html',import.meta.url),'utf8'),app=readFileSync(new URL('../src/app.mjs',import.meta.url),'utf8')
 for(const m of app.matchAll(/\$\('([^']+)'\)/g))assert.ok(index.includes('id="'+m[1]+'"'),m[1])
 // Canonical/social card URLs are declarations for crawlers rather than runtime fetches.
 const runtimeHTML=index.replace(/^<(?:meta (?:property="og:|name="twitter:)|link rel="canonical")[^>]*>\s*$/gm,'')
 for(const m of runtimeHTML.matchAll(/(?:src|href)="([^"]+)"/g)){const path=m[1].split('?')[0];assert.ok(['../','../public/'].some(dir=>existsSync(new URL(dir+path,import.meta.url))),path)}
 assert.doesNotMatch(runtimeHTML+app,/https?:\/\//)
})

test('all four detailed vehicle orientations render opaque surfaces in a mobile viewport',async()=>{
 const {vehicle}=await import('../src/model.mjs'),{encounter}=await import('../src/traffic.mjs')
 const w=180,h=300,out=[]
 for(let id=0;id<4;id++){
  const c=encounter(id,18);c.x=0;c.s=18;c.active=true
  const buf=new Uint8ClampedArray(w*h*4),r=projector(w,h,rasterizer(w,h,buf));r.begin()
  r.camera({cx:0,cy:1.02,cz:0,dist:8,pitch:.36,focal:200,center:150,centerX:90,yaw:0,tilt:0})
  vehicle(r,c,-1,3);r.end()
  const pixels=new Set(new Uint32Array(buf.buffer))
  assert.ok(pixels.size>14,c.kind);out.push([...pixels].sort().join(','))
 }
 assert.equal(new Set(out).size,4)
})

test('crash launch follows the impact side, arcs above the road, then settles without moving the collision point',async()=>{
 const {crashPose}=await import('../src/model.mjs')
 const g=new Run();g.phase='crash';g.x=-1.4;g.s=75;g.crash={kind:'cross',away:1}
 const a=crashPose(g,false,0),b=crashPose(g,false,.66),c=crashPose(g,false,1.85),gentle=crashPose(g,true,.66)
 assert.equal(a.x,-1.4);assert.equal(a.y,0)
 assert.ok(b.x>a.x+1.2&&b.y>2.4&&b.roll>1.5)
 assert.ok(c.x>b.x&&c.z>b.z&&c.y===0)
 assert.ok(gentle.y<b.y&&Math.abs(gentle.roll)<.5)
 assert.equal(g.x,-1.4);assert.equal(g.s,75)
})

test('tracking camera keeps the airborne character in frame on phone and desktop',async()=>{
 const {kid,crashPose}=await import('../src/model.mjs')
 for(const [w,h] of [[320,568],[390,844],[844,390],[1363,935]]){
  const r=projector(w,h,{begin(){},end(){},tri(){}})
  for(const [x,kind,away] of [[-4.4,'parked',1],[4.4,'parked',-1],[0,'cross',1],[-1,'oncoming',-1],[3.2,'forward',1]]){
   for(const at of [0,.23,.46,.67,.86,1.02,1.23,1.41,1.79]){
    const g=new Run();g.phase='crash';g.phaseTime=at;g.x=x;g.s=75;g.crash={kind,away}
    draw(r,g,at)
    const pose=crashPose(g)
    const head=kid(r,g,at,false,pose)
    for(const [px,py] of [r.project(head.x,head.y,head.z),r.project(pose.x,pose.y+.25,pose.z)]){
     assert.ok(px>w*.07&&px<w*.93&&py>h*.12&&py<h*.89,[w,h,x,kind,at,px,py].join())
    }
   }
  }
 }
})

test('production stylesheet is CSS, not script, and includes every screen and speed HUD',()=>{
 const css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8')
 assert.match(css,/^:root\s*\{/)
 assert.doesNotMatch(css,/^(?:import\s*\{|const\s|function\s)/m)
 for(const selector of ['#screen','.title','.topbar','.indicators','.controls','#speed','.shade','.sheet','[hidden]']){
  assert.ok(css.includes(selector+'{'),selector+' must have rules in the shipped stylesheet')
 }
})

test('compact standing pose lowers into a seated, feet-first slide without a half turn',async()=>{
 const {slideStance}=await import('../src/model.mjs')
 const {FALL_TIME,SEAT_BEAT}=await import('../src/run.mjs')
 const g=new Run()
 const pose=(phase,p=0)=>{g.phase=phase;g.phaseTime=p*FALL_TIME;return slideStance(g)}
 const walk=pose('walk'),early=pose('fall',.35),sit=pose('fall',SEAT_BEAT),end=pose('fall',1),run=pose('run')
 assert.ok(walk.y>.85&&walk.legAhead===0)
 assert.ok(early.legAhead>.65&&early.y>sit.y,'boots shoot forward before seat contact')
 assert.ok(sit.y<.2&&sit.pitch<-.2&&Math.cos(sit.yaw)*sit.legAhead<-.8)
 assert.deepEqual(end,run)
 for(const [w,h] of [[320,568],[390,844],[844,390]]){
  const r=projector(w,h,{begin(){},end(){},tri(...a){assert.ok(a.every(Number.isFinite))}})
  const {kid}=await import('../src/model.mjs')
  for(const [phase,p] of [['walk',.4],['fall',.45],['fall',.8],['run',0]]){
   pose(phase,p);draw(r,g,.8)
   const head=kid(r,g,.8),[x,y]=r.project(head.x,head.y,head.z)
   assert.ok(x>w*.1&&x<w*.9&&y>h*.2&&y<h*.8)
  }
 }
})

test('cover scarf is one anchored cloth with visible trim and fringes at phone sizes',async()=>{
 const {kid}=await import('../src/model.mjs')
 for(const [w,h] of [[320,568],[390,800],[667,375]]){
  const r=projector(w,h,{begin(){},end(){},tri(){}})
  const game=new Run();draw(r,game,.4,true)
  const cloth=[]
  r.ribbonQuad=(a,b,c,d,color)=>cloth.push({a,b,c,d,color})
  kid(r,game,.4,true)
  assert.equal(cloth.length,39)
  assert.deepEqual(cloth[0].b,cloth[3].a)
  assert.deepEqual(cloth[0].c,cloth[3].d)
  assert.equal(cloth.filter(q=>q.color===0xc8f4ed).length,2)
  assert.ok(cloth.slice(-6).every(q=>q.color===0x57cbd0||q.color===0x93dfd9))
  for(const {a,b,c,d} of cloth)for(const v of [a,b,c,d]){
   const [x,y,k]=r.project(...v)
   assert.ok(x>=0&&x<=w&&y>=0&&y<=h&&k>0,[w,h,x,y,k].join())
  }
  cloth.length=0;game.phase='run';kid(r,game,.4,true);assert.equal(cloth.length,0)
 }
})
