// Offline cover photography using this game's own software renderer and models.
// Outputs 2x RGBA layers to stdout; make-social.py adds the title & layout.
import {rasterizer,projector} from '../../src/mesh.mjs'
import {draw} from '../../src/scene.mjs'
import {kid,prop} from '../../src/model.mjs'
import {Run} from '../../src/run.mjs'

const layer=process.argv[2], S=2
const [w,h]=layer==='street'?[1200,630]:layer==='rider'?[620,510]:[240,240]
const buf=new Uint8ClampedArray(w*h*4*S*S), sink=rasterizer(w*S,h*S,buf), r=projector(w*S,h*S,sink)
const camera=({focal,center,centerX,...rest})=>r.camera({focal:focal*S,center:center*S,centerX:centerX*S,...rest})
const g=new Run()
if(layer==='street'){
 g.s=13;g.phase='run';g.x=-25;g.props=g.props.filter(p=>p.s>27);g.stream()
 draw({...r,camera:()=>camera({cx:0,cy:1.37,cz:-1,dist:6.1,pitch:.22,focal:575,centerX:807,center:245,yaw:-.2,tilt:0})},g,1)
}else{
 r.begin()
 const subject={...r,shadow(){}}
 if(layer==='rider'){
  camera({cx:.03,cy:.62,cz:0,dist:3.3,pitch:.24,focal:735,centerX:330,center:250,yaw:.045,tilt:0})
  kid(subject,g,1.1,false)
 }else if(layer==='cone-a'||layer==='cone-b'){
  const first=layer==='cone-a'
  camera({cx:0,cy:.81,cz:0,dist:3.3,pitch:.12,focal:330,centerX:122,center:120,yaw:.11,tilt:0})
  prop(subject,{kind:'cone',id:first?3:8,hit:true,px:0,py:.31,age:first?.32:.24,vx:first?-1:1},0,false)
 }else{
  throw Error('Unknown cover layer: '+layer)
 }
 r.end()
 for(let p=0;p<sink.depthBuffer.length;p++)if(!sink.depthBuffer[p])buf[p*4+3]=0
}
process.stdout.write(buf)
