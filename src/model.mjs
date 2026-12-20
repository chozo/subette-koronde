import {ROOT,joint as J} from './mesh.mjs?v=scarf-10'
import {VEHICLES,carYaw} from './traffic.mjs'
import {mix,clamp,smooth,SPIN,WALK_TIME,FALL_TIME,CRASH_TIME,SEAT_BEAT} from './run.mjs'
const TAU=Math.PI*2,ink=0x182240,red=0xf4343d,coat=0xff4142,plum=0x952943,white=0xfff9ec,cyan=0x0fbbcb,
 gold=0xffb719,dark=0x283555,blush=0xf4765f,face=0xffca91
const pow=(r,m,k,c,x,y,z,w,h=w,d=w)=>r.solid(m,k,c,x,y,z,w,h,d)
function limb(r,m,a,b,w,c,shape='tube'){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],s=Math.hypot(x,z)
 const node=J(m,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,Math.atan2(x,z),Math.atan2(s,y))
 r.solid(node,shape,c,0,0,0,w,Math.hypot(x,y,z)+.044,w)
}
function kidHead(r,m,t,shock,wink,win){
 const d=r.solid
 d(m,'sphere',ink,0,.028,-.032,.79,.721,.684)
 d(m,'sphere',face,0,-.026,.042,.746,.697,.664)
 for(const h of [-1,1]){
  d(m,'orb',face,h*.36,-.026,.017,.114,.163,.113)
  const eye=J(m,h*.137,-.04,.343,h*.39)
  d(eye,'sphere',blush,h*.062,-.082,-.014,.122,.058,.025)
  if(wink>0||win){
   for(const q of [-1,1])d(J(eye,q*.029,.009,-.004,0,0,q*(win?-.55:h*.47)),'round',ink,0,0,.012,.085,.026,.016)
  }else{
   d(eye,'sphere',white,0,0,.01,.133,.167,.036)
   d(eye,'sphere',ink,-.004*h,.004,.028,.074,.12,.021)
   d(eye,'orb',0xffffff,-.012*h,.032,.046,.024,.035,.008)
  }
  d(J(eye,0,.108,.0,0,0,h*(shock?-.462:.286)),'round',ink,0,0,.003,.12,.029,.026)
 }
 const size=shock?.116:.064
 const mouth=J(m,0,-.174,.339,0,.37)
 d(mouth,'sphere',0x591935,0,0,0,win?.157:.10,size,.032)
 d(mouth,'orb',0xff7a70,0,-size*.201,.014,win?.12:.066,size*.365,.017)
 // Striped knit cap, rolled cuff, over-sized pom.
 const hat=J(m,0,.217,-.005,0,-.07,-.083+.056*Math.sin(5*t))
 d(hat,'sphere',gold,0,.054,.0,.835,.537,.772)
 d(hat,'cap',0xf98f18,0,.018,0,.843,.257,.787)
 d(hat,'cap',gold,0,.057,.0,.856,.218,.802)
 d(hat,'round',0xffce35,0,-.045,.006,.89,.13,.823)
 d(hat,'round',gold,0,-.1,.006,.885,.033,.822)
 d(hat,'cube',white,.019,-.051,.421,.163,.102,.024)
 d(hat,'cube',red,.019,-.051,.437,.085,.046,.015)
 d(hat,'orb',0xfff6cb,-.04,.31,.004,.23,.22,.22)
}
// Cinematic offsets only. The run, collision point and score remain frozen.
export function crashPose(g,reduced=false,at=g.phase==='result'?CRASH_TIME:g.phaseTime){
 if(!g.crash||!['crash','result'].includes(g.phase))return null
 const u=clamp((at-.08)/1.15,0,1),v=clamp((at-1.23)/.47,0,1)
 const arc=4*u*(1-u),bounce=4*v*(1-v)*(1-v)
 const away=g.crash.away,side=g.crash.kind==='cross'?3.75:2.55
 const travel=(1-(1-u)**1.55),amplitude=reduced?.66:1
 return {
  x:mix(g.x,clamp(g.x+away*side*amplitude,-5.4,5.4),travel)+away*.06*bounce,
  y:(2.48*arc+.36*bounce)*amplitude,
  z:(travel*(g.crash.kind==='cross'?1.72:2.7)+.44*smooth(v))*amplitude,
  roll:away*(reduced?.28:Math.PI*2+.37)*smooth(u)+away*.15*bounce,
  u,v,arc,bounce,away
 }
}
// A single phase pose is shared by the landing and live slide; the boots never
// swing around to the rear. The separate hip and chest frames keep the seat low.
export function slideStance(g){
 const walk=g.phase==='walk',fall=g.phase==='fall'
 const p=walk?0:fall?clamp(g.phaseTime/FALL_TIME,0,1):1
 const kick=smooth((p-.035)/.48),seat=smooth((p-.29)/(SEAT_BEAT-.29))
 const bump=fall&&p>SEAT_BEAT?.042*Math.sin(Math.PI*smooth((p-SEAT_BEAT)/(1-SEAT_BEAT))):0
 const yaw=Math.PI+mix(.18,.79,kick)-(g.vx||0)*.064
 const y=mix(.89,.181,seat)+bump
 const pitch=mix(.04,-.36,seat)-.14*Math.sin(Math.PI*kick)
 return {p,kick,seat,y,yaw,pitch,legAhead:mix(0,1.19,kick)}
}
// On the cover the scarf is read in silhouette: a neck wrap, a crossover
// and a single unbroken knitted end that trails beyond the red jacket.
function titleScarf(r,p,t,reduced){
 const wool=0x147d92,cuff=0x209eb0,light=0x66d3d5,shade=0x0f546a
 r.solid(p,'sphere',shade,0,.678,.013,.688,.229,.572)
 r.solid(p,'round',wool,0,.696,.02,.701,.16,.582)
 r.solid(p,'round',cuff,0,.737,.02,.685,.039,.588)
 const fold=J(p,-.19,.651,.274,0,0,-.26)
 r.solid(fold,'round',wool,0,-.114,.023,.233,.332,.092)
 r.solid(fold,'round',light,0,-.234,.042,.217,.037,.070)
 r.solid(fold,'sphere',cuff,0,.035,.049,.255,.156,.147)
 const [x,y,z]=J(fold,-.081,.026,.087)
 const cut=[0,.09,.18,.30,.42,.54,.67,.76,.80,.86,.91,1]
 const at=(u,v,front=0)=>{
  const wave=reduced?0:Math.sin(t*4-u*6)*.042*u
  const half=.095+.055*Math.sin(u*Math.PI*.56)
  return [x-1.13*u,y+.092*Math.sin(u*Math.PI)-.18*u+wave+v*half,z+.17*u+.061*Math.sin(u*Math.PI)+front]
 }
 const band=(a,b,v0,v1,c,front)=>r.ribbonQuad(at(a,v0,front),at(b,v0,front),at(b,v1,front),at(a,v1,front),c)
 for(let i=0;i<cut.length-1;i++){
  const a=cut[i],b=cut[i+1],stripe=a===.76||a===.86
  band(a,b,-1,1,stripe?0xc8f4ed:i%3===1?0x16869a:0x209aab,0)
  band(a,b,-1,-.76,stripe?0xa4d9d7:shade,.004)
  band(a,b,.80,1,stripe?0xe4fff4:light,.004)
 }
 for(let i=0;i<6;i++){
  const v=-.86+i*.34,len=.085+(i%2)*.021
  band(1-.011,1+len,v-.072,v+.072,i%2?0x57cbd0:0x93dfd9,.002)
 }
}
export function kid(r,g,clock,reduced=false,flight=crashPose(g,reduced)){
 const title=g.phase==='title',walking=g.phase==='walk',fall=g.phase==='fall'
 const intro=walking||fall,grounded=intro||g.phase==='run',done=g.phase==='result'||g.phase==='crash',win=false
 const t=intro?(fall?WALK_TIME+g.phaseTime:g.phaseTime):clock,wiggle=reduced?.36:Math.sin(7*t)
 const stance=slideStance(g),gait=(fall?WALK_TIME:t)*7.5,cycle=Math.sin(intro?gait:15*t)
 const progress=fall?clamp(g.phaseTime/FALL_TIME,0,1):1
 const launch=grounded?stance.seat:1,air=fall?Math.sin(Math.PI*stance.kick):0
 const spin=g.spin>0?smooth(1-g.spin/SPIN):0,rotate=g.spin>0?spin*4*Math.PI:0
 const pose=title?-.56:done?-.36:.11*Math.sin(5*clock)-.079*g.vx
 const hop=grounded?0:Math.max(g.slow>.59?.17*Math.sin((.96-g.slow)*8.4):0,0)
 const turn=flight?smooth(flight.u*4.7):1
 const yaw=(grounded?stance.yaw:flight?mix(Math.PI+.79,Math.PI*2+pose,turn):pose)+rotate
 const pitch=grounded?stance.pitch:flight?mix(-.36,-.823,turn):title?-1.15:-.823
 const x=flight?.x??(g.x+(walking?.021*Math.sin(gait):0)),z=flight?.z??0
 const y=(flight?.y??0)+(grounded?stance.y+(walking?.021*Math.abs(cycle):0):mix(.181,.251,turn)+hop+.018*wiggle)
 // Compact coat silhouette and shorter legs without stretching the image.
 const squash=[x,0,z,1.075,0,0,0,.91,0,0,0,1.075]
 const roll=(flight?.roll??0)+.10*air+(walking?.023*cycle:.027*wiggle)
 const rigYaw=yaw+(flight?.away??0)*.29*(flight?.u??0)
 const pelvis=J(squash,0,y,0,rigYaw,pitch+(flight?.arc??0)*.62,roll)
 const legs=grounded?J(squash,0,y,0,rigYaw,0,roll*.26):pelvis
 const d=r.solid,shade=1-(flight?.arc??0)*.33
 r.shadow(x,z,.995*shade,.968*shade,.52*shade,.024);r.shadow(x+.22,z+.07,.91*shade,1.371*shade,.36*shade,.022)
 d(pelvis,'coat',ink,0,-.01,0,.626,.344,.498)
 d(pelvis,'coat',coat,0,.346,.006,.758,.731,.516)
 d(pelvis,'round',plum,0,.033,0,.786,.083,.533)
 d(pelvis,'cube',white,0,.338,.269,.036,.582,.025)
 for(const h of [-1,1]){
  const pocket=J(pelvis,h*.228,.267,.252,0,0,-h*.445)
  d(pocket,'cube',plum,0,0,0,.16,.036,.021)
  // The lead boot shoots out, then both heels skim the ice in front of the waist.
  const stride=(fall?Math.sin(gait):cycle)*h,flail=Math.sin(t*7.9+h*1.93)
  const bent=title?(h===1?.37:.111):.23+.149*flail
  const k=stance.kick,seat=stance.seat
  const knee=grounded?[h*mix(.165,.29,k),mix(-.32,.23,seat)+.15*air,.052+stride*.16*(1-k)+.49*k]:
   [h*.317,-.232,.059+bent]
  const foot=grounded?[h*mix(.177,.44,k),mix(-.67+.118*Math.max(0,Math.cos(gait)*h)*(1-k),.073,seat)+.23*air+seat*.023*flail,
    stride*.238*(1-k)+stance.legAhead+.052*h*k]:
   [h*.445,-.692+.09*flail,bent*.6+.127]
  limb(r,legs,[h*.174,-.018,0],knee,.273,dark)
  d(legs,'sphere',dark,...knee,.283,.281,.275)
  limb(r,legs,knee,foot,.239,ink)
  const shoes=J(legs,...foot,h*.17,(grounded?-.19*k:.28)+.10*flail,h*.15)
  d(shoes,'round',0xac502e,0,-.024,.02,.26,.258,.306)
  d(shoes,'round',white,0,.093,0,.284,.097,.282)
  d(shoes,'boot',0x934832,0,-.089,.075,.302,.238,.437)
  d(shoes,'round',ink,0,-.194,.066,.313,.064,.462)
  for(let j=0;j<4;j++)d(shoes,'cube',0x4a556b,0,-.233,-.069+j*.092,.216,.023,.056)
  // Sleeve and mitts reach out to the sides when spinning, and flail in flight.
  const flyingReach=(flight?.arc??0)*.26
  const raised=title?(h===1?.6:.13):launch*(.103+.198*flail)+air*.27+flyingReach
  const shoulder=[h*.301,.502,.007]
  const elbow=[h*mix(.442,.696,launch),mix(.284,.33+raised*.45,launch)+.32*air,.017+Math.max(0,raised*.42)+.22*air]
  const hand=[h*mix(.521,.968,launch),mix(.054,.363+raised,launch)+.474*air,.125-.22*stride*(1-launch)+.293*launch+raised*.4]
  if(grounded&&stance.seat>.01){
   // Hands drop beside the hips to steady the landing, rather than flailing after contact.
   const brace=stance.seat,lean=Math.min(.06,Math.abs(g.vx)*.008)
   elbow[0]=h*mix(Math.abs(elbow[0]),.55,brace);elbow[1]=mix(elbow[1],.16,brace);elbow[2]=mix(elbow[2],-.075,brace)
   hand[0]=h*mix(Math.abs(hand[0]),.68+lean,brace);hand[1]=mix(hand[1],-.02+.025*flail,brace);hand[2]=mix(hand[2],-.17,brace)
  }
  if(g.spin>0){elbow[0]=h*.84;hand[0]=h*1.284;hand[1]=elbow[1]=.5;hand[2]=.128}
  limb(r,pelvis,shoulder,elbow,.251,coat);d(pelvis,'orb',red,...elbow,.256,.256,.256)
  limb(r,pelvis,elbow,hand,.222,red)
  const glove=J(pelvis,...hand,h*.206,h*.342,h*.22)
  d(glove,'sphere',gold,0,0,0,.305,.284,.226)
  d(glove,'orb',0xffce42,-.063*h,.018,.104,.124,.128,.137)
 }
 if(title)titleScarf(r,pelvis,t,reduced)
 else{
  d(pelvis,'sphere',cyan,0,.628,0,.859,.278,.707)
  d(pelvis,'round',0x08aabb,0,.673,0,.808,.159,.71)
  d(pelvis,'sphere',0x2ddaee,.122,.652,.29,.446,.192,.195)
  // A fluttering scarf stays in the slipstream no matter how the torso turns.
  const tail=J(ROOT,x-.255,flight?y+.31:grounded?.91*(y+mix(.65,.45,launch)):.43+y*.31,z+.095,intro?mix(-.32,-.24,launch):Math.sin(t*3)*.213-.24,intro?.47*(1-launch):0,-.21)
  for(let i=0;i<6;i++){
   const piece=J(tail,.108*Math.sin(t*6-i*.81),.098*Math.sin(t*11-i*.735),i*mix(intro?.136:.239,.239,launch))
   d(piece,'cube',i===4?white:cyan,0,0,0,.193,.057,.29)
  }
 }
 const head=J(pelvis,0,.96,.047,.061*wiggle,launch*(title?.668:done?.38:.20),-.079*wiggle)
 kidHead(r,head,t,((fall&&progress>.09)||launch>.08)&&!win,air>.54||(g.slow>.8&&!title),win)
 return {x:head[0],y:head[1],z:head[2]}
}
export function prop(r,p,z,bright=true){
 const d=r.solid,x=p.hit?p.px:p.x,age=p.age||0
 const yaw=p.hit?age*(p.id%2?-5:5):Math.sin(7.53*p.id)*.236
 const spin=p.hit?Math.sign(p.vx||1)*Math.min(1.91,age*5.61):0
 const y=p.hit?p.py+Math.min(.38,age*2):0
 const m=J(ROOT,x,y,z,yaw,-Math.min(1.61,age*6.91),spin)
 const hue=[0xe64759,0x008c9f,0xf09711,0x8152c5][p.id%4]
 if(bright)r.shadow(x+.079,z+.144,.74,.57,.373,.02)
 if(p.kind==='cone'){
  d(m,'round',0xb42223,0,.084,0,.86,.149,.86)
  d(m,'cone',0xff4715,0,.622,0,.696,1.056,.696)
  d(m,'cone',white,0,.731,0,.354,.147,.354)
  d(m,'post',white,0,.718,0,.36,.144,.36)
  d(m,'post',0xff6522,0,1.145,0,.129,.043,.129)
 }else if(p.kind==='snow'){
  d(m,'orb',0xe1f2fc,0,.495,0,1.178,1.053,1.17)
  d(m,'orb',0xf8fbff,0,1.216,0,.946,.879,.934)
  d(m,'round',hue,0,.912,0,.985,.171,.946)
  d(m,'cube',hue,.258,.737,.439,.17,.41,.076)
  d(m,'cap',red,0,1.584,0,.877,.251,.881)
  d(m,'round',red,0,1.527,0,.958,.102,.934)
  if(bright){
   for(const s of [-1,1]){
    d(m,'orb',ink,s*.166,1.279,.422,.093,.112,.061)
    d(m,'orb',blush,s*.272,1.169,.379,.114,.051,.074)
    limb(r,m,[s*.377,.652,.013],[s*.939,1.005,.027],.061,0x84462f)
   }
   d(m,'orb',ink,0,.5,.58,.115,.115,.076)
   d(m,'orb',ink,0,.245,.47,.099,.098,.099)
   const hat=J(m,-.137,1.758,.068)
   d(hat,'orb',white,0,0,0,.21,.19,.21)
  }
  d(J(m,0,1.196,.553,0,1.48),'cone',0xff7717,0,0,0,.155,.34,.155)
 }else if(p.kind==='gift'){
  d(m,'cube',hue,0,.381,0,.879,.762,.845)
  d(m,'cube',hue,0,.735,0,.951,.167,.923)
  d(m,'cube',gold,0,.414,.0,.161,.836,.937)
  d(m,'cube',gold,0,.42,.0,.967,.838,.151)
  if(bright)for(const s of [-1,1])d(J(m,s*.105,.92,.04,0,0,.316*s),'orb',gold,0,0,0,.302,.152,.192)
 }else if(p.kind==='bucket'){
  d(m,'wedge',0x077eda,0,.394,0,.763,.752,.763)
  d(m,'round',0x00d2e7,0,.714,0,.82,.093,.811)
  d(m,'round',white,0,.41,0,.764,.114,.76)
  d(m,'round',0x15537e,0,.798,0,.677,.012,.67)
  if(bright)for(const h of [-1,1])d(m,'cube',white,.353*h,.768,0,.055,.39,.054)
  d(m,'cube',white,0,.969,0,.72,.05,.055)
 }else{
  d(m,'orb',red,0,.646,0,1.122,1.279,.98)
  d(m,'round',gold,0,.143,0,.935,.178,.885)
  d(m,'orb',0xffe5ab,0,.8,.37,.88,.654,.266)
  d(m,'orb',red,0,.721,.531,.112,.086,.028)
  for(const h of [-1,1]){
   d(m,'orb',ink,h*.17,.83,.497,.099,.113,.052)
   d(J(m,h*.17,.941,.49,0,0,h*.314),'cube',ink,0,0,0,.223,.057,.024)
   d(m,'round',gold,h*.145,.333,.425,.085,.182,.075)
  }
 }
}

// The same measured footprint defines the mesh and the collision box.
// Local +Z is the hood. Side/rear/front silhouettes carry direction, not just colour.
export function vehicle(r,c,z,clock){
 const spec=VEHICLES[c.kind],m=J(ROOT,c.x,0,z,carYaw(c)),d=r.solid,w=spec.w,l=spec.l
 const paints={parked:0x4e8898,cross:0xf5b928,forward:0x8389d8,oncoming:0xed654b}
 const color=paints[c.kind],glass=0x214c65,chrome=0xc8e6e8,lit=0xfff6a1
 const box=(paint,x,y,zz,ww,hh,ll,k='cube')=>d(m,k,paint,x,y,zz,ww,hh,ll)
 r.shadow(c.x+.065,z+.05,c.kind==='cross'?l*.58:w*.70,c.kind==='cross'?w*.63:l*.55,.48,.032)
 box(0x253c52,0,.39,-.01,w*.92,.30,l*.95,'round')
 box(color,0,.70,0,w,.58,l,'round')
 box(color,0,.98,.94,w*.94,.13,l*.39,'round')
 // Stepped, dark window band and an overhanging painted roof give each car a readable cabin.
 box(glass,0,1.14,-.16,w*.89,.55,l*.54,'round')
 box(color,0,1.43,-.21,w*.90,.13,l*.49,'round')
 box(0x6cb4c4,0,1.15,l*.211,w*.73,.31,.046)
 box(0x38677f,0,1.15,-l*.306,w*.73,.29,.044)
 for(const side of [-1,1]){
  box(color,side*w*.45,1.18,-.15,.045,.45,.081)
  box(chrome,side*w*.503,.83,-.40,.025,.048,.17)
  box(color,side*w*.525,1.05,.66,.12,.12,.22,'round')
  box(lit,side*w*.321,.78,l*.485,.32,.16,.095,'round')
  box(0xf03242,side*w*.323,.78,-l*.487,.29,.16,.096)
  for(const dz of [-.291,.281]){
   const hub=J(m,side*(w*.47),.365,l*dz,0,0,Math.PI/2)
   d(hub,'post',0x182a3b,0,0,0,.62,.20,.62)
   d(hub,'post',chrome,0,-side*.11,0,.30,.023,.30)
  }
 }
 box(0x324555,0,.68,l*.501,w*.41,.105,.027)
 box(0xfaf3d6,0,.56,-l*.503,.38,.125,.023)
 if(c.kind==='parked'){
  box(0xf1f9fa,0,1.522,-.23,w*.79,.080,l*.43,'round')
  box(0xe4f3f7,0,1.071,1.20,w*.71,.046,.51,'round')
 }else if(c.kind==='cross'){
  box(0xfff1bc,0,1.56,-.12,.47,.21,.25,'round')
  for(const side of [-1,1])box(0xfaf2d3,side*w*.494,.74,0,.04,.082,l*.79)
 }else if(c.kind==='forward'){
  box(0x8a91da,0,1.26,-l*.298,w*.87,.30,.14)
 }
}
