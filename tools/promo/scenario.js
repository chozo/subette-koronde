// 告知動画の台本。「転んでからが、本番だ。」を、転倒 → なぎ倒し → スピン → 加速 → 衝突の順に見せる。
// ゲームは乱数を使わないので、自動操縦（autopilot）で毎回ほぼ同じ走りになる。
export const config={
 slug:'subette-koronde',url:'https://game.chozo.net/subette-koronde/',
 game:{width:390,height:693},
 serveDir:'dist',gamePath:'/subette-koronde/',
 music:{file:'tools/promo/bgm.wav',volume:.0115} // このゲームの効果音は小さいので、既定より下げて約12 dB 差にする
}
const YELLOW='#ffcb42',MINT='#b8fff4',ORANGE='#ff8a5c'
const FRAME=1/30,HALF={parked:.82,cross:1.875,oncoming:.86,forward:.85}

// tests/traffic.test.mjs の操縦と同じ考え方: 車をよけつつ、次の小物へ寄せる
function autopilot(g){
 const car=g.cars.filter(c=>c.active&&c.s>=g.s-4&&!(c.kind==='cross'&&c.x*c.dir>8))
  .map(c=>({c,t:(c.s-g.s)/Math.max(2,g.speed-c.vs)})).filter(o=>o.t>-.3&&o.t<2.77).sort((a,b)=>a.t-b.t)[0]
 const prop=g.props.find(p=>p.s>g.s+3&&p.s<g.s+21),want=prop?prop.x:0
 if(!car)return want
 const {c,t}=car,center=c.x+c.vx*Math.max(0,t),w=HALF[c.kind]+.78+(c.kind==='cross'?.43:.1)
 const cost=x=>Math.abs(x-g.x)*.39+Math.abs(x-want)*.11+Math.max(0,4.6-Math.abs(x-center))*1.15
 return [-4.15,-3.4,-2.65,-1.8,-.9,0,.9,1.8,2.65,3.4,4.15].filter(x=>Math.abs(x-center)>w).sort((a,b)=>cost(a)-cost(b))[0]??want
}

export default async function scenario(p){
 await p.seed(7)
 const slow=x=>p.speed(x,{badge:false})
 let origin=null,spinReady=0
 const begin=async()=>{origin=null;spinReady=0;await p.call('start')}
 // cond を満たすまで滑る。record:false なら撮らない。spin:true は満タンで小物が多いときに発動する
 const ride=async(cond,{record=true,spin=true,aim=autopilot,max=60}={})=>{
  for(let i=0;i<max/FRAME;i++){
   const g=await p.state()
   if(cond(g))return g
   if(g.phase==='crash'||g.phase==='result')throw Error(`想定外の衝突: ${Math.round(g.s)}m（${p.time.toFixed(2)}秒）`)
   if(g.phase==='run'){
    if(origin===null){origin=g.x;await p.call('touchDown',195)}
    await p.call('touchMove',195+(aim(g)-origin)/9.1*253.5)
    if(spin&&g.charge>=8&&g.spin<=0&&g.props.filter(q=>q.s<g.s+g.speed*1.4).length>=8)await p.call('spin')
   }
   if(record)await p.wait(FRAME);else await p.skip(FRAME)
  }
  throw Error('ride: 条件を満たしませんでした')
 }
 const log=label=>console.log(`\n  ${label}: ${p.time.toFixed(2)}秒`)

 // つかみ: 満タンのスピンで、かたまりを一気になぎ倒す
 await begin();await ride(g=>g.s>=325,{record:false})
 p.zoom(1.14,.01,{x:.5,y:.6});slow(.6)
 await ride(g=>g.spin>0)
 p.flash({strength:.7});p.fx('ぐるぐる\nドーン！',{y:.35,dur:1.3,size:68,color:YELLOW,rot:-6});p.shake(10,.4)
 let end=p.time+1.7;await ride(()=>p.time>=end)

 // タイトル
 log('タイトル');p.flash({strength:1,dur:.3})
 p.title({title:'スベって\nコロんで',sub:'転んでからが、本番だ。',dur:2.3})
 slow(.12);end=p.time+2.2;await ride(()=>p.time>=end);slow(1);p.zoom(1,.01)

 // 転倒
 await begin();await p.skip(.35);p.flash({dur:.2,strength:.7})
 p.caption('ふつうに歩いてたら…',{y:.29,dur:1.35,size:42})
 await p.until(g=>g.phase==='fall')
 p.zoom(1.22,.35,{x:.5,y:.62});slow(.75)
 await p.until((g,e)=>e.some(x=>x.type==='seat'))
 p.fx('すってん！',{y:.36,dur:.8,size:80,color:YELLOW,rot:-8});p.shake(18,.45);p.flash({dur:.15,strength:.5})
 await p.until(g=>g.phase==='run');slow(1);p.zoom(1,.5)

 // なぎ倒し → スピン
 await ride(g=>g.s>=3.5,{spin:false})
 p.caption('そのまま大滑走！',{y:.29,dur:1.4,size:46})
 await ride(g=>g.s>=24,{spin:false})
 p.caption('小物はなぎ倒せ！',{y:.29,dur:1.5,size:46,color:YELLOW})
 await ride(g=>g.charge>=8,{spin:false})
 await p.call('spin');p.flash({strength:.55,dur:.2})
 p.caption('8個ためてスピン！',{y:.29,dur:1.4,size:44,color:MINT})
 end=p.time+1.3;await ride(()=>p.time>=end,{spin:false})

 // 横断車をかわす: 左から来る車の鼻先を、右側ぎりぎりで抜ける
 const taxi=g=>g.cars.find(c=>c.id===1)
 const dodge={spin:false,aim:g=>{const c=taxi(g);return c?.active?Math.min(4,c.x+c.vx*Math.max(0,(c.s-g.s)/g.speed)+3.3):1.2}}
 await ride(g=>taxi(g)?.active&&taxi(g).s-g.s<25,{...dodge,record:false})
 p.flash({dur:.18,strength:.6});p.caption('車だけは、よけろ！',{y:.29,dur:1.5,size:42,color:ORANGE});slow(.7)
 await ride(g=>!taxi(g)||taxi(g).s<g.s+.5,dodge)
 p.fx('セーフ！',{y:.35,dur:.8,size:76,color:MINT,rot:6});slow(1)
 end=p.time+.75;await ride(()=>p.time>=end,dodge)

 // 青い氷
 const blue=g=>{const t=g.tiles.find(t=>t.kind==='boost'&&t.s-g.s<32);return t?t.x:autopilot(g)}
 await ride(g=>g.s>=203,{record:false})
 p.flash({dur:.18,strength:.6});p.caption('青い氷で得点2倍！',{y:.29,dur:1.6,size:44,color:MINT})
 await ride(g=>g.s>=254,{aim:blue})

 // 加速とコンボ
 await ride(g=>g.s>=835,{record:false})
 p.flash({strength:.8,dur:.25});p.caption('どんどん加速！',{y:.29,dur:1.6,size:50,color:YELLOW})
 p.zoom(1.1,1.5,{x:.5,y:.6})
 await ride(g=>g.s>=905)
 p.caption('コンボで最大5倍！',{y:.29,dur:1.6,size:44})
 const last=await ride(g=>g.s>=985)
 log(`山場 ${Math.round(last.speed*3.6)} km/h ${last.chain} COMBO`)

 // 衝突: 次の車に、わざと突っ込む
 p.zoom(1.2,.6,{x:.5,y:.6})
 const ahead=g=>g.cars.filter(c=>c.active&&c.s>g.s+1).sort((a,b)=>a.s-b.s)[0]
 await ride(g=>g.phase==='crash',{spin:false,aim:g=>{const c=ahead(g);return c?Math.max(-4.4,Math.min(4.4,c.x+c.vx*(c.s-g.s)/Math.max(2,g.speed-c.vs))):g.x}})
 log('衝突');slow(.62);p.flash({strength:1,dur:.35});p.shake(24,.6);p.zoom(1,.5)
 p.fx('ドーーン!!',{y:.33,dur:1.2,size:88,color:YELLOW,rot:-7})
 await p.until(g=>g.phaseTime>=.95)
 p.caption('もう一回！',{y:.29,dur:1.2,size:56,color:MINT})
 await p.until(g=>g.phaseTime>=1.8)

 // エンドカード（最後のコマが表紙になる）
 log('エンドカード');p.flash({strength:.8,dur:.3})
 p.endCard({logo:'/subette-koronde/favicon.svg',title:'スベって\nコロんで',sub:'どこまで滑れる？',cta:'今すぐ遊べる！',dur:3.8})
 slow(0);await p.wait(3.8);log('終わり')
}
