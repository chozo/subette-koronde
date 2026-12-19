// Rolling, seeded encounter slots. Cars travel independently once visible.
// s increases downhill; x increases to the player's right.
export const VEHICLES={
 parked:{label:'駐車車両',cause:'路上駐車の車に衝突！',w:1.64,l:3.55},
 cross:{label:'横断車',cause:'横切る車に衝突！',w:1.68,l:3.75},
 oncoming:{label:'対向車',cause:'対向車に衝突！',w:1.72,l:3.8},
 forward:{label:'前を走る車',cause:'前を走る車に追突！',w:1.7,l:3.7}
}
const mix32=n=>{n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0}
export function encounter(i,at){
 const seed=mix32(i+381),tier=Math.min(1,at/1400)
 // Every block includes each type; later blocks reverse or permute their order.
 const orders=[['parked','cross','oncoming','forward'],['cross','forward','parked','oncoming'],['oncoming','parked','forward','cross']]
 const kind=orders[Math.floor(i/4)%3][i%4],dir=i===1?1:((seed&8)?1:-1)
 const lane=kind==='parked'?(i===0?-3.7:((Math.floor(i/4)%2)?1:-1)*3.68):
  (i===2?1.55:i===3?-1.75:([-3.25,-1.5,.15,1.62,3.3][seed%5]))
 const rate=kind==='cross'?dir*(4.75+tier*1.2):
  kind==='oncoming'?-(6.8+tier*2.2):kind==='forward'?4.0+tier*.75:0
 return {id:i,kind,at,dir,x:kind==='cross'?-dir*17:lane,s:at,vx:kind==='cross'?rate:0,
  vs:kind==='cross'?0:rate,active:kind==='parked',retired:false,focus:i===1?0:(at>430?[-3.1,-1.65,0,1.65,3.1]:[-1.72,-.65,0,.65,1.72])[(seed>>>16)%5],tone:seed%4}
}
export function encounterGap(i,s){
 return 43-Math.min(12,s/105)+(mix32(i+71)%7)
}
export function wakeCar(c,g){
 if(c.active||c.retired||c.at-g.s>(c.kind==='cross'?Math.max(39,g.speed*1.56):Math.max(93,g.speed*2.1)))return
 c.active=true
 // Choose a readable meeting point once, then run on world time, never home in on the player.
 const eta=Math.max(.05,(c.at-g.s)/Math.max(10,g.speed))
 if(c.kind==='cross')c.x=c.focus-c.vx*eta
 else c.s=c.at-c.vs*eta
}
export const carYaw=c=>c.kind==='cross'?c.dir*Math.PI*.5:c.kind==='forward'?-Math.PI:0
export function extents(c){
 const m=VEHICLES[c.kind]
 return c.kind==='cross'?[m.l*.5,m.w*.5]:[m.w*.5,m.l*.5]
}
// Continuous relative-motion slab intersection, expanded by the prone body's footprint.
export function touchFraction(c,oldX,oldS,nextX,nextS,carOldX,carOldS){
 const [w,l]=extents(c),ax=oldX-carOldX,az=oldS-carOldS
 const dx=nextX-c.x-ax,dz=nextS-c.s-az
 let lo=0,hi=1
 for(const [p,d,r] of [[ax,dx,w+.43],[az,dz,l+.77]]){
  if(Math.abs(d)<1e-9){if(Math.abs(p)>r)return null;continue}
  const a=(-r-p)/d,b=(r-p)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
  if(lo>hi)return null
 }
 return lo
}
export function warning(g){
 if(g.phase!=='run')return null
 let pick=null,priority=Infinity
 for(const c of g.cars){
  if(c.retired)continue
  const d=c.s-g.s
  if(c.kind==='cross'&&c.active&&c.x*c.dir>7.8)continue
  if(!c.active||d< -2.05)continue
  const sec=d/Math.max(2,g.speed-c.vs)
  if(sec>2.95||sec>=priority)continue
  priority=sec;pick=c
 }
 if(!pick)return null
 const c=pick
 const side=c.x<-.85?'左':c.x>.85?'右':'中央'
 const text=c.kind==='cross'?(c.dir>0?'左から横断車 →':'← 右から横断車'):
  c.kind==='parked'?side+'に駐車車両':c.kind==='oncoming'?side+'から対向車':side+'に前を走る車'
 return {car:c,text}
}
