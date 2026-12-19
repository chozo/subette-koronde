import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8')
async function mockPlatform(storage,label){
 let raf=null,now=performance.now()
 const elements=new Map(),winHandlers=new Map()
 const element=id=>{
  const listeners=new Map(),classes=new Set(),attributes=new Map()
  return {id,hidden:false,textContent:'',innerHTML:'',style:{},dataset:{},clientWidth:10,clientHeight:20,
   classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle(k,v){if(v)classes.add(k);else classes.delete(k)}},
   focus(){},setPointerCapture(){},setAttribute(k,v){attributes.set(k,v)},getAttribute(k){return attributes.get(k)},replaceChildren(){},appendChild(){},remove(){},
   addEventListener(k,f){listeners.set(k,f)},emit(k,e){listeners.get(k)?.(e)},
   getContext(type){if(type==='webgl')return null;return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}}}
  }
 }
 for(const m of html.matchAll(/\bid="([^"]+)"/g))elements.set(m[1],element(m[1]))
 for(const id of ['result','hud','modal'])elements.get(id).hidden=true
 const d={getElementById:id=>elements.get(id),createElement:tag=>element(tag),addEventListener(){},hidden:false}
 Object.assign(globalThis,{window:{devicePixelRatio:1},document:d,matchMedia:()=>({matches:true}),addEventListener:(k,fn)=>winHandlers.set(k,fn),requestAnimationFrame:cb=>{raf=cb},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}})
 await import('../dist/app.mjs?ui='+label)
 return {el:id=>elements.get(id),frame(ms=250){assert.ok(raf);now+=ms;raf(now)},key(code){winHandlers.get('keydown')?.({code,preventDefault(){}})},finish(){for(let i=0;i<300&&elements.get('result').hidden;i++){now+=250;raf(now)}assert.equal(elements.get('result').hidden,false)}}
}
test('UI survives title → how-to → walk → fall → pause → score → results → retry, keeps best on re-open',async()=>{
 const storage=new Map(),ui=await mockPlatform(storage,'a')
 ui.el('guide').onclick();assert.equal(ui.el('modal').hidden,false);assert.equal(ui.el('mTitle').textContent,'遊び方');ui.el('back').onclick()
 ui.el('start').onclick();ui.frame();assert.equal(ui.el('titleLayer').hidden,true);assert.equal(ui.el('hud').hidden,false)
 assert.equal(ui.el('controls').hidden,true);assert.equal(ui.el('callout').textContent,'');
 for(let i=0;i<7;i++)ui.frame();assert.match(ui.el('callout').textContent,/つるっ/);assert.equal(ui.el('controls').hidden,true)
 for(let i=0;i<17;i++)ui.frame();assert.equal(ui.el('controls').hidden,false);assert.notEqual(ui.el('score').textContent,'0')
 ui.el('pause').onclick();const score=ui.el('score').textContent,distance=ui.el('distance').textContent,speed=ui.el('speed').textContent;assert.match(speed,/^4[0-9] km\/h$/)
 for(let i=0;i<10;i++)ui.frame();assert.equal(ui.el('score').textContent,score);assert.equal(ui.el('distance').textContent,distance);assert.equal(ui.el('speed').textContent,speed)
 ui.el('back').onclick();
 const cues=[];for(let i=0;i<110&&ui.el('result').hidden;i++){ui.frame(100);cues.push([ui.el('traffic').textContent,ui.el('callout').textContent])}
 assert.ok(cues.some(([t])=>t.includes('左から横断車')));assert.ok(cues.some(([,t])=>t.includes('ドン！')))
 assert.match(html,/最高速度<b[^>]*><span id="rPeak">0<\/span> <small>km\/h<\/small>/);assert.doesNotMatch(html,/巻き込み|rBowl/);assert.equal(String(ui.el('rPeak').textContent),'43');
 assert.equal(ui.el('reason').textContent,'横切る車に衝突！');assert.equal(ui.el('rDist').textContent,'75 m');assert.equal(ui.el('rScore').textContent,'1,490');assert.equal(ui.el('rank').textContent,'D');assert.equal(ui.el('rCount').textContent,'11個')
 assert.equal(storage.get('yukizaka.endless.best.v1'),'1490');assert.match(ui.el('rBest').textContent,/1,490/);assert.equal(ui.el('hud').hidden,true)
 for(let i=0;i<40;i++)ui.frame();assert.equal(ui.el('result').hidden,false);assert.equal(ui.el('titleLayer').hidden,true)
 ui.el('retry').onclick();assert.equal(ui.el('result').hidden,true);assert.equal(ui.el('score').textContent,'0');assert.equal(ui.el('count').textContent,'0 個撃破')
 for(let i=0;i<12;i++)ui.frame();ui.key('ArrowLeft');ui.finish();assert.ok(Number(ui.el('rScore').textContent.replaceAll(',',''))<1490)
 assert.equal(storage.get('yukizaka.endless.best.v1'),'1490');ui.el('home').onclick();assert.equal(ui.el('titleLayer').hidden,false);assert.match(ui.el('titleBest').textContent,/1,490/)
 const reopened=await mockPlatform(storage,'reload');assert.match(reopened.el('titleBest').textContent,/1,490/)
})

test('spin indicator fills, enables at capacity, empties after use and resets on retry',async()=>{
 assert.match(html,/<button class="primary" id="start">スタート<\/button>/)
 const ui=await mockPlatform(new Map(),'spin'),b=ui.el('spin'),fill=ui.el('spinFill')
 ui.el('start').onclick()
 assert.equal(b.disabled,true)
 assert.equal(fill.hidden,true)
 let partial=false
 for(let i=0;i<220&&b.disabled;i++){
  ui.frame(50)
  const charge=parseInt(fill.getAttribute('stroke-dasharray'),10)
  if(charge>0&&charge<8){partial=true;assert.equal(b.disabled,true);assert.equal(fill.hidden,false)}
 }
 assert.ok(partial)
 assert.equal(b.dataset.state,'ready')
 assert.equal(b.disabled,false)
 assert.equal(fill.getAttribute('stroke-dasharray'),'8 8')
 b.onclick();ui.frame(16)
 assert.equal(b.disabled,true)
 assert.equal(b.dataset.state,'active')
 assert.equal(fill.hidden,true)
 assert.equal(ui.el('power').textContent,'回転中')
 ui.finish();ui.el('retry').onclick()
 assert.equal(b.dataset.state,'charging')
 assert.equal(ui.el('power').textContent,'0 / 8')
})
