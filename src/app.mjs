import {Run,clamp,CAP,multiplier,rank,kmPerHour} from './run.mjs?v=peak-12'
import {attachRenderer} from './mesh.mjs?v=scarf-10'
import {draw} from './scene.mjs?v=scarf-10'
import {warning} from './traffic.mjs'
const $=s=>document.getElementById(s),game=new Run(),canvas=$('ice'),view=attachRenderer(canvas),screen=$('screen')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let r,last=0,clock=0,uiMode='',modal='',sound=false,audio=null,callTime=0,call='',lastScore=-1,nextFrame=0
let lastKmh=-1,lastPowerState=''
let target=null,dragID=null,originX=0,originLane=0,hold=new Map(),keys=new Set()
let manual=false,capture=false,promoEvents=[],sounds=[],sparks=[]
let best=0;try{best=Math.max(0,Number(localStorage.getItem('yukizaka.endless.best.v1'))||0);sound=localStorage.getItem('yukizaka.sound.v1')==='on'}catch{}
const n=v=>v.toLocaleString('ja-JP')
function size(){r=view.resize(screen.clientWidth,screen.clientHeight);nextFrame=0}
function soundLabel(){$('sound').textContent=sound?'音 ON':'音 OFF';$('sound').setAttribute('aria-pressed',String(sound))}
function warmAudio(){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}catch{}}
function beep(...args){
 if(capture){sounds.push({name:'beep',args});return}
 if(sound&&audio&&audio.state==='running')playBeep(audio,args,audio.currentTime)
}
// 普段の再生と告知動画の書き出しで同じ音を使うため、出力先と時刻を受け取る。
function playBeep(audio,[f=440,len=.1,type='sine',to=f,loud=.045],t){
 const osc=audio.createOscillator(),gain=audio.createGain()
 osc.type=type;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(to,t+len)
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(loud,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+len+.02);osc.connect(gain);gain.connect(audio.destination);osc.onended=()=>{osc.disconnect();gain.disconnect()};osc.start(t);osc.stop(t+len+.03)
}
function resetInputs(){keys.clear();hold.clear();target=null;dragID=null;for(const el of [$('left'),$('right')])el.classList.remove('on')}
function hint(t,sec=.86){call=t;callTime=sec}
function start(){warmAudio();resetInputs();modal='';$('modal').hidden=true;game.start();lastScore=-1;callTime=0;sparks=[];$('pop').replaceChildren();sync()}
function openModal(type){
 if(modal)return
 if(type==='pause'&&!['walk','fall','run','crash'].includes(game.phase))return
 modal=type;game.pause();resetInputs();$('mTitle').textContent=type==='help'?'遊び方':'ひと休み';$('back').textContent=type==='help'?'わかった':'滑走を再開'
 $('mBody').innerHTML=type==='help'?'<div class="helpRow"><b>操作</b>道路を左右にドラッグして進路を調整。画面の矢印か、キーボードの ← → / A D でも操作できます。</div><div class="helpRow"><b>車に注意</b>ゴールはなく、滑るほど加速します。交差点を横切る車、駐車車両、前を走る車、対向車のどれかに触れると終了。スピンしても車には勝てません。</div><div class="helpRow"><b>連鎖</b>小物を続けて倒すと最大5倍。飛んだ小物による巻き込みも加点されます。</div><div class="helpRow"><b>スピン</b>小物を倒すとボタンの周りのゲージがたまります。8個で満タンになり、ボタンかスペースキーで発動できます。</div><div class="helpRow"><b>路面</b>青い矢印は加速・得点2倍。雪山や道端はコンボが切れますが、スピン中なら突破できます。</div>':'<p>再開すると、止めたところから滑り続けます。</p>'
 $('hud').inert=true;$('titleLayer').inert=true;$('modal').hidden=false;$('back').focus({preventScroll:true})
}
function closeModal(){const old=modal;modal='';$('modal').hidden=true;$('hud').inert=false;$('titleLayer').inert=false;game.pause(false);resetInputs();last=performance.now();if(old==='help')$('guide').focus({preventScroll:true})}
function end(){
 if(game.score>best){best=game.score;try{localStorage.setItem('yukizaka.endless.best.v1',String(best))}catch{}}
 $('reason').textContent=game.crash?.cause??'滑走終了';$('rDist').textContent=n(Math.floor(game.s))+' m';
 $('rank').textContent=rank(game.score);$('rScore').textContent=n(game.score);$('rCount').textContent=game.count+'個';$('rCombo').textContent=game.record;$('rPeak').textContent=kmPerHour(game.peakSpeed)
 $('tip').textContent=game.bumped>1?'次は白い雪山の手前でスピン！ コンボを切らずに抜けられます。':game.record<9?'次は前方のかたまりへ。続けて倒すと、4個目から得点が倍になります。':'青い加速帯と長いコンボを重ねると、さらに高得点！'
 $('rBest').textContent='自己ベスト　'+n(best)+' 点';resetInputs()
}
function sync(){
 const mode=game.phase==='title'?'title':game.phase==='result'?'result':'play'
 if(uiMode!==mode){uiMode=mode;screen.dataset.mode=mode;$('titleLayer').hidden=mode!=='title';$('hud').hidden=mode!=='play';$('result').hidden=mode!=='result';if(mode==='result'){end();$('retry').focus({preventScroll:true})}if(mode==='title')$('titleBest').textContent=best?'自己ベスト　'+n(best)+' 点':''}
 if(mode!=='play')return
 const intro=game.phase==='walk'||game.phase==='fall'
 $('controls').hidden=intro||game.phase==='crash'
 if(lastScore!==game.score){lastScore=game.score;$('score').textContent=n(game.score);$('count').textContent=game.count+' 個撃破'}
 $('combo').textContent=game.phase==='run'&&game.chain>=2?game.chain+' COMBO'+(multiplier(game.chain)>1?' ×'+multiplier(game.chain):''):''
 const b=$('spin'),spinning=game.spin>0,ready=game.phase==='run'&&!game.paused&&!spinning&&game.charge>=CAP
 const state=spinning?'active':ready?'ready':'charging',powerState=state+':'+game.charge
 b.disabled=!ready
 if(powerState!==lastPowerState){
  lastPowerState=powerState;b.dataset.state=state;b.classList.toggle('ready',ready)
  const fill=$('spinFill');fill.hidden=game.charge===0;fill.setAttribute('stroke-dasharray',game.charge+' '+CAP)
  const label=spinning?'回転中':ready?'発動！':game.charge+' / '+CAP
  $('power').textContent=label
  b.setAttribute('aria-label','スピン、'+(ready?'発動できます':spinning?label:'チャージ '+label))
 }
 $('distance').textContent=n(Math.max(0,Math.floor(game.s)))+' m'
 const kmh=game.phase==='run'?kmPerHour(game.speed):0
 if(kmh!==lastKmh){lastKmh=kmh;const el=$('speed');el.textContent=kmh+' km/h';el.dataset.fast=kmh>=100?'true':'false'}
 const w=warning(game),warn=$('traffic');warn.textContent=game.phase==='crash'?game.crash.cause:w?'⚠ '+w.text:'';warn.hidden=!w&&game.phase!=='crash'
 $('zone').textContent=['雪まつり広場','雪灯り商店街','神社通り'][Math.floor(Math.max(0,game.s)/150)%3]
 $('nudge').hidden=intro||game.elapsed>5||game.phase==='crash';$('callout').textContent=callTime>0?call:''
}
function feedback(){
 const events=game.events.splice(0);let hit=null
 if(manual)promoEvents.push(...events.map(e=>({...e,type:e.kind})))
 for(const e of events){
 if(e.kind==='slip'){hint('つるっ…！',.82);beep(380,.16,'triangle',132)}
 if(e.kind==='seat'){hint('すってん！',.74);beep(280,.12,'triangle',97)}
 if(e.kind==='hit')hit=e
 if(e.kind==='ready'){hint('スピン準備 OK！',.80);beep(630,.14,'sine',920)}
 if(e.kind==='spin'){hint('ぐるぐるスピン！');beep(223,.33,'triangle',820)}
 if(e.kind==='boost'){hint('青氷！ 得点 ×2');beep(420,.21,'triangle',780)}
 if(e.kind==='slow'){hint('雪山で失速…');beep(180,.15,'triangle',62)}
 if(e.kind==='edge')hint('雪のふち！',.66)
 if(e.kind==='break'){hint('雪山突破！');beep(210,.13,'triangle',430)}
 if(e.kind==='crash'){hint('ドン！',.53);resetInputs();beep(198,.24,'triangle',54)}
 }
 if(hit&&r){
  const [x,y]=r.project(hit.x,1.55,game.s-hit.s),node=document.createElement('i');node.className='spark';node.textContent=(hit.depth?'連鎖 ':'')+'+'+n(hit.points);node.style.left=clamp(x/r.width*100,9,91)+'%';node.style.top=clamp(y/r.height*100,26,78)+'%';$('pop').appendChild(node);sparks.push({node,until:clock+.73})
  beep(hit.depth?400:240+Math.min(hit.chain,20)*17,.066,'triangle',hit.depth?770:370,.033)
 }
}
function steer(){
 const key=(keys.has('ArrowRight')||keys.has('KeyD')?1:0)-(keys.has('ArrowLeft')||keys.has('KeyA')?1:0)
 if(key)return key
 if(hold.size)return clamp([...hold.values()].reduce((a,b)=>a+b,0),-1,1)
 if(target!==null){const delta=target-game.x;return clamp(delta*2.6-game.vx*.11,-1,1)}
 return 0
}
function update(dt){
 clock+=Math.min(dt,.08);callTime-=Math.min(dt,.25);game.advance(dt,steer());feedback()
 sparks=sparks.filter(({node,until})=>clock<until||(node.remove(),false))
}
function frame(now){
 requestAnimationFrame(frame)
 if(manual)return
 const dt=last?Math.max(0,(now-last)/1000):0;last=now
 if(!modal)update(dt)
 sync()
 // The static title/result render less frequently; gameplay uses the native refresh rate.
 if(r&&now>=nextFrame){draw(r,game,clock,reduced);nextFrame=now+(game.phase==='title'||game.phase==='result'||modal?(reduced?500:45):0)}
}
$('start').onclick=start;$('retry').onclick=start;$('home').onclick=()=>{resetInputs();game.reset();sync()}
$('pause').onclick=()=>openModal('pause');$('guide').onclick=()=>openModal('help');$('back').onclick=closeModal;$('spin').onclick=()=>game.trigger()
$('sound').onclick=()=>{sound=!sound;soundLabel();if(sound){warmAudio();beep(400)}try{localStorage.setItem('yukizaka.sound.v1',sound?'on':'off')}catch{}}
for(const [id,sign] of [['left',-1],['right',1]]){
 const el=$(id);el.addEventListener('pointerdown',e=>{if(modal||game.phase!=='run')return;e.preventDefault();el.setPointerCapture(e.pointerId);hold.set(e.pointerId,sign);el.classList.add('on');target=null})
 const release=e=>{hold.delete(e.pointerId);el.classList.remove('on')}
 for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,release)
}
function dragStart(id,x){if(modal||game.phase!=='run'||dragID!==null)return false;dragID=id;originX=x;originLane=game.x;target=originLane;return true}
function dragMove(id,x){if(id!==dragID)return;target=clamp(originLane+(x-originX)/Math.min(screen.clientWidth*.65,390)*9.1,-4.5,4.5)}
function dragEnd(id){if(id===dragID){dragID=null;target=null}}
canvas.addEventListener('pointerdown',e=>{if(dragStart(e.pointerId,e.clientX))canvas.setPointerCapture(e.pointerId)})
canvas.addEventListener('pointermove',e=>dragMove(e.pointerId,e.clientX))
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>dragEnd(e.pointerId))
addEventListener('keydown',e=>{if(e.code==='Escape'){if(modal)closeModal();else openModal('pause');return}if(modal||game.phase!=='run')return
 if(['ArrowLeft','ArrowRight','KeyA','KeyD','Space'].includes(e.code)){e.preventDefault();if(e.code==='Space'&&!e.repeat)game.trigger();else keys.add(e.code)}
});addEventListener('keyup',e=>keys.delete(e.code))
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!manual)openModal('pause')});addEventListener('blur',()=>{if(uiMode==='play'&&!manual)openModal('pause')})
addEventListener('resize',size);size();soundLabel();sync();requestAnimationFrame(frame)

// 告知動画の撮影用（tools/promo/）。?promo=1 で開いたときだけ使える。通常のプレイには影響しない。
if(new URLSearchParams(globalThis.location?.search).has('promo'))window.__game={
 manual(on){manual=on;last=0},
 step(dt){update(dt);sync();draw(r,game,clock,reduced)},
 start,spin:()=>game.trigger(),
 touchDown:x=>dragStart('promo',x),touchMove:x=>dragMove('promo',x),touchUp:()=>dragEnd('promo'),
 state:()=>({phase:game.phase,phaseTime:game.phaseTime,s:game.s,x:game.x,vx:game.vx,speed:game.speed,charge:game.charge,spin:game.spin,chain:game.chain,score:game.score,
  cars:game.cars.filter(c=>!c.retired).map(({id,kind,x,s,vx,vs,dir,active})=>({id,kind,x,s,vx,vs,dir,active})),
  props:game.props.filter(p=>!p.hit&&p.s>game.s&&p.s<game.s+60).map(({x,s})=>({x,s})),
  tiles:game.tiles.filter(t=>!t.spent&&t.s>game.s&&t.s<game.s+60).map(({x,s,kind})=>({x,s,kind}))}),
 drainEvents:()=>promoEvents.splice(0),
 audio:{capture(on){capture=on},drain:()=>sounds.splice(0),render:(ctx,name,args,when)=>playBeep(ctx,args,when)}
}
