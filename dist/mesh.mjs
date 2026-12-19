// Immediate-mode mesh renderer. The scene is assembled in metres, never
// sorted by actor. GPU and software paths receive the same projected triangles.
const TAU=Math.PI*2;
export const ROOT=[0,0,0,1,0,0,0,1,0,0,0,1];
export function joint(m,x,y,z,yaw=0,pitch=0,roll=0){
  const a=Math.cos(yaw),b=Math.sin(yaw),d=Math.cos(pitch),e=Math.sin(pitch),f=Math.cos(roll),g=Math.sin(roll);
  const t=[m[0]+x*m[3]+y*m[6]+z*m[9],m[1]+x*m[4]+y*m[7]+z*m[10],m[2]+x*m[5]+y*m[8]+z*m[11],0,0,0,0,0,0,0,0,0];
  for(let i=0;i<3;i++){
    const r=m[3+i]*a-m[9+i]*b, l=m[3+i]*b+m[9+i]*a, u=m[6+i]*d+l*e;
    t[3+i]=r*f+u*g;t[6+i]=u*f-r*g;t[9+i]=l*d-m[6+i]*e;
  }
  return t;
}
function shape(contour,profile,point=(x,y,z)=>[x,y,z]){
  const vertices=[],faces=[];
  for(const [y,k,start=0] of profile)for(const [x,z] of contour)vertices.push(...point(x*k,y,z*k+start,x,z));
  const size=contour.length,offset=(profile.length-1)*size;
  function face(ids){
    const i=ids[0]*3,j=ids[1]*3,k=ids[2]*3;
    const ax=vertices[j]-vertices[i],ay=vertices[j+1]-vertices[i+1],az=vertices[j+2]-vertices[i+2];
    const bx=vertices[k]-vertices[i],by=vertices[k+1]-vertices[i+1],bz=vertices[k+2]-vertices[i+2];
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
    const len=Math.hypot(x,y,z);
    faces.push([x/len,y/len,z/len,...ids.map(v=>v*3)]);
  }
  face(contour.map((_,i)=>i).reverse());
  face(contour.map((_,i)=>offset+i));
  for(let j=0;j<offset;j+=size)for(let i=0;i<size;i++){
    const a=j+i,b=j+(i+1)%size;face([a,b,b+size,a+size]);
  }
  const normals=new Float32Array(vertices.length)
  for(const f of faces)for(let i=3;i<f.length;i++){
    const j=f[i]
    normals[j]+=f[0];normals[j+1]+=f[1];normals[j+2]+=f[2]
  }
  return {vertices,faces,normals};
}
const circle=n=>Array.from({length:n},(_,i)=>[.5*Math.sin(TAU*(i+.5)/n),.5*Math.cos(TAU*(i+.5)/n)]);
const oct=[[.31,.5],[.5,.31],[.5,-.31],[.31,-.5],[-.31,-.5],[-.5,-.31],[-.5,.31],[-.31,.5]];
const column=[[-.5,1],[.5,1]];
const cube=shape([[.5,.5],[.5,-.5],[-.5,-.5],[-.5,.5]],column);
const round=shape(oct,column);
const post=shape(circle(8),column);
const orb=shape(circle(9),[[-.5,.42],[-.3,.9],[.12,1],[.42,.72],[.5,.36]]);
const cap=shape(circle(10),[[-.5,.95],[-.01,1],[.34,.82],[.5,.46]]);
const top=shape(oct,[[-.5,.9],[.24,1],[.45,.85],[.5,.54]]);
const tube=shape(circle(6),[[-.5,.83],[.4,1],[.5,.76]]);
const sphere=shape(circle(14),[[-.5,.22],[-.43,.57],[-.26,.86],[.02,1],[.27,.85],[.44,.54],[.5,.22]]);
const peak=shape(circle(8),[[-.5,1],[.5,.017]]);
const cone=shape(circle(10),[[-.5,1],[.5,.167]]);
const wedge=shape(oct,[[-.5,1],[.5,.9]]);
const boot=shape(oct,[[-.5,.98],[-.22,1],[-.05,.93],[.15,.76,-.09],[.5,.64,-.156]]);
const coat=shape(oct,[[-.5,.82],[-.42,1],[-.12,.95],[.05,1],[.24,.95],[.34,1],[.47,.83],[.5,.67]]);
const shapes={cube,round,post,orb,cap,top,tube,sphere,peak,cone,wedge,boot,coat};
export const BGR=rgb=>0xff000000|((rgb&255)<<16)|(rgb&0xff00)|((rgb>>16)&255)
export function rasterizer(width,height,pixels){
  const depthBuffer=new Float32Array(width*height);
  const pixel=new Uint32Array(pixels.buffer,pixels.byteOffset,width*height);
  function tri(x0,y0,z0,x1,y1,z1,x2,y2,z2,rgb,c1=rgb,c2=rgb){
    let a;
    if(y1<y0){a=x0;x0=x1;x1=a;a=y0;y0=y1;y1=a;a=z0;z0=z1;z1=a;a=rgb;rgb=c1;c1=a}
    if(y2<y0){a=x0;x0=x2;x2=a;a=y0;y0=y2;y2=a;a=z0;z0=z2;z2=a;a=rgb;rgb=c2;c2=a}
    if(y2<y1){a=x2;x2=x1;x1=a;a=y2;y2=y1;y1=a;a=z2;z2=z1;z1=a;a=c2;c2=c1;c1=a}
    const yStart=Math.max(0,Math.ceil(y0-.5)),yEnd=Math.min(height,Math.ceil(y2-.5));
    if(yStart>=yEnd)return;
    const longX=(x2-x0)/(y2-y0),longZ=(z2-z0)/(y2-y0);
    const span=x1-x0-(y1-y0)*longX;
    if(Math.abs(span)<1e-5)return;
    const zx=(z1-z0-(y1-y0)*longZ)/span;
    const e01=(x1-x0)/(y1-y0),e12=(x2-x1)/(y2-y1);
    const shade=rgb!==c1||rgb!==c2,translucent=(rgb>>>24)!==255||(c1>>>24)!==255||(c2>>>24)!==255
    const inv=1/(y2-y0),base=y1-y0
    const r0=rgb&255,g0=(rgb>>8)&255,b0=(rgb>>16)&255,a0=rgb>>>24
    const ry=((c2&255)-r0)*inv,gy=(((c2>>8)&255)-g0)*inv,by=(((c2>>16)&255)-b0)*inv,ay=((c2>>>24)-a0)*inv
    const rx=((c1&255)-r0-base*ry)/span,gx=(((c1>>8)&255)-g0-base*gy)/span,bx=(((c1>>16)&255)-b0-base*by)/span,ax=((c1>>>24)-a0-base*ay)/span
    for(let y=yStart;y<yEnd;y++){
      const sy=y+.5,dy=sy-y0,xa=x0+longX*dy,xb=sy<y1?x0+(sy-y0)*e01:x1+(sy-y1)*e12;
      const xStart=Math.max(0,Math.ceil(Math.min(xa,xb)-.5)),xEnd=Math.min(width,Math.ceil(Math.max(xa,xb)-.5));
      const stop=y*width+xEnd;
      let z=z0+dy*longZ+(xStart+.5-xa)*zx;
      const p0=y*width+xStart
      if(!shade){
        for(let p=p0;p<stop;p++,z+=zx){
          if(z>depthBuffer[p]){depthBuffer[p]=z;pixel[p]=rgb}
        }
        continue
      }
      let dx=xStart+.5-xa
      for(let p=p0;p<stop;p++,z+=zx,dx++){
        if(z<=depthBuffer[p])continue
        depthBuffer[p]=z
        let r=r0+dy*ry+dx*rx,g=g0+dy*gy+dx*gx,b=b0+dy*by+dx*bx
        if(translucent){
          const alpha=(a0+dy*ay+dx*ax)/255,bg=pixel[p]
          r=r*alpha+(1-alpha)*(bg&255);g=g*alpha+(1-alpha)*((bg>>8)&255);b=b*alpha+(1-alpha)*((bg>>16)&255)
        }
        pixel[p]=0xff000000|((r+.5)|0)|(((g+.5)|0)<<8)|(((b+.5)|0)<<16)
      }
    }
  }
  return {tri,begin(){depthBuffer.fill(0);pixel.fill(0xfff4cc80)},end(){},depthBuffer};
}
function gpu(gl,width,height){
  function shader(type,source){
    const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);return sh;
  }
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec3 pos; attribute vec4 col; varying vec4 c; uniform vec2 scale; void main(){c=col; gl_Position=vec4(pos.xy*scale+vec2(-1.,1.), 1.-pos.z*.44,1.);}'));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec4 c; void main(){gl_FragColor=c;}'));
  gl.linkProgram(program);gl.useProgram(program);
  const buf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  const ap=gl.getAttribLocation(program,'pos'),ac=gl.getAttribLocation(program,'col');
  gl.enableVertexAttribArray(ap);gl.enableVertexAttribArray(ac);
  gl.vertexAttribPointer(ap,3,gl.FLOAT,false,16,0);gl.vertexAttribPointer(ac,4,gl.UNSIGNED_BYTE,true,16,12);
  gl.uniform2f(gl.getUniformLocation(program,'scale'),2/width,-2/height);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.viewport(0,0,width,height);gl.clearColor(.50,.8,.952,1);
  const verts=new Float32Array(12*90000),colors=new Uint32Array(verts.buffer);
  let i=0;
  function tri(ax,ay,az,bx,by,bz,cx,cy,cz,color,c1=color,c2=color){
    verts[i++]=ax;verts[i++]=ay;verts[i++]=az;colors[i++]=color;
    verts[i++]=bx;verts[i++]=by;verts[i++]=bz;colors[i++]=c1;
    verts[i++]=cx;verts[i++]=cy;verts[i++]=cz;colors[i++]=c2;
  }
  return {tri,begin(){i=0;gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)},end(){
    gl.bufferData(gl.ARRAY_BUFFER,verts.subarray(0,i),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,i/4);
  },cleanup(){gl.deleteBuffer(buf);gl.deleteProgram(program)}};
}
export function projector(width,height,sink){
  const {tri}=sink;
  let cx,cy,cz,dist,sn,cs,focal,center,tilt=0;
  let yawSin=0,yawCos=1,centerX=width*.5;
  const temp=new Float64Array(1000), local=new Float64Array(1000);
  const poly=new Float64Array(160), near=.23;
  const lighting=new Uint32Array(1000)
  const smooth=new Set(['sphere','boot','cap','orb','coat','cone'])
  // Clip in eye coordinates *before* perspective division. The camera can
  // travel around a character, passing long ceiling and floor panels.
  function clip(f){
    let n=0,a=f[f.length-1],za=local[a+2];
    for(let j=3;j<f.length;j++){
      const b=f[j],zb=local[b+2];
      if((za>=near)!==(zb>=near)){
        const t=(near-za)/(zb-za),k=focal/near;
        poly[n++]=centerX+(local[a]+t*(local[b]-local[a]))*k;
        poly[n++]=center+(local[a+1]+t*(local[b+1]-local[a+1]))*k;
        poly[n++]=1/near;
      }
      if(zb>=near){poly[n++]=temp[b];poly[n++]=temp[b+1];poly[n++]=temp[b+2];}
      a=b;za=zb;
    }
    return n;
  }
  function camera(cam){
    ({cx,cy,cz,dist,focal,center,centerX=width*.5}=cam);
    yawSin=Math.sin(cam.yaw||0);yawCos=Math.cos(cam.yaw||0);
    sn=Math.sin(cam.pitch);cs=Math.cos(cam.pitch);tilt=cam.tilt||0;
  }
  function project(x,y,z){
    const X=(x-cx)*yawCos-(z-cz)*yawSin,Z=(z-cz)*yawCos+(x-cx)*yawSin;
    const k=focal/(dist-(y-cy)*sn-Z*cs);
    return [centerX+X*k,center+(Z*sn-(y-cy)*cs+tilt*X)*k,k];
  }
  function solid(m,kind,color,x,y,z,w,h,d){
    const {vertices:v,faces,normals}=shapes[kind];
    const wx=m[0]+x*m[3]+y*m[6]+z*m[9]-cx;
    const wy=m[1]+x*m[4]+y*m[7]+z*m[10]-cy;
    const wz=m[2]+x*m[5]+y*m[8]+z*m[11]-cz;
    const depth=dist-wy*sn-(wx*yawSin+wz*yawCos)*cs;
    if(depth+Math.max(w,h,d)*.9<.21)return;
    if(Math.abs((wx*yawCos-wz*yawSin)*focal)>(width+Math.abs(centerX-width*.5)*2)*.5*depth+Math.max(w,h,d)*(focal+width*.5))return;
    const haze=Math.max(0,Math.min(.90,(depth-dist-8)*.0135));
    const sx=centerX;
    let minX=width,minY=height,maxX=0,maxY=0;
    let front=0;
    for(let i=0;i<v.length;i+=3){
      const a=v[i]*w,b=v[i+1]*h,c=v[i+2]*d;
      const ux=wx+m[3]*a+m[6]*b+m[9]*c,Y=wy+m[4]*a+m[7]*b+m[10]*c,uz=wz+m[5]*a+m[8]*b+m[11]*c;
      const X=ux*yawCos-uz*yawSin,Z=uz*yawCos+ux*yawSin;
      const depthZ=dist-Y*sn-Z*cs;
      local[i]=X;local[i+1]=Z*sn-Y*cs+tilt*X;local[i+2]=depthZ;
      if(depthZ<near)continue;
      front+=3;
      const inv=1/depthZ,scale=inv*focal;
      const xx=sx+X*scale,yy=center+local[i+1]*scale;
      temp[i]=xx;temp[i+1]=yy;temp[i+2]=inv;
      if(xx<minX)minX=xx;if(xx>maxX)maxX=xx;
      if(yy<minY)minY=yy;if(yy>maxY)maxY=yy;
    }
    if(!front)return;
    const partial=front!==v.length;
    if(!partial&&(minX>=width||minY>=height||maxX<=0||maxY<=0))return;
    const p=partial?poly:temp;
    if(!partial&&smooth.has(kind)&&color<=0xffffff&&Math.max(w,h,d)*focal/depth>3){
      // Shared vertex normals under non-uniformly scaled articulated meshes.
      // Key, back light and soft sky fill carry over to the CPU fallback.
      const eyeX=yawSin*cs,eyeY=sn,eyeZ=yawCos*cs
      for(let i=0;i<v.length;i+=3){
        const a=normals[i]/w,b=normals[i+1]/h,c=normals[i+2]/d
        const u=m[3]*a+m[6]*b+m[9]*c,vv=m[4]*a+m[7]*b+m[10]*c,l=m[5]*a+m[8]*b+m[11]*c
        const len=1/Math.sqrt(u*u+vv*vv+l*l)
        const X=u*len,Y=vv*len,Z=l*len
        const eye=X*eyeX+Y*eyeY+Z*eyeZ
        const key=Math.max(0,Y*.681-X*.556+Z*.472)
        const rim=Math.max(0,Y*.42+X*.64-Z*.647)
        const wrap=Math.max(0,.54*Y+.31-.58*Z)
        const spec=Math.max(0,.443*Y-.36*X+.817*Z)**18*24
        const edge=Math.max(0,1-Math.abs(eye))**3*(22+48*rim)
        const shade=.62+.355*key+.121*wrap+.177*Math.max(0,eye)+.15*rim
        const red=Math.min(255,((color>>16)*shade+key*13+spec+edge*.43)*(1-haze)+haze*187)
        const green=Math.min(255,(((color>>8)&255)*shade+key*6+spec+edge*.82)*(1-haze)+haze*221)
        const blue=Math.min(255,((color&255)*shade+6+spec+edge)*(1-haze)+haze*247)
        lighting[i]=0xff000000|(blue<<16)|(green<<8)|red
      }
      for(const f of faces){
        const a=f[3],b=f[4],c=f[5],ax=p[a],ay=p[a+1],az=p[a+2]
        if((p[b]-ax)*(p[c+1]-ay)-(p[c]-ax)*(p[b+1]-ay)>=-.008)continue
        for(let j=5;j<f.length;j++){
          const b=f[j-1],c=f[j]
          tri(ax,ay,az,p[b],p[b+1],p[b+2],p[c],p[c+1],p[c+2],lighting[a],lighting[b],lighting[c])
        }
      }
      return
    }
    for(let fi=0;fi<faces.length;fi++){
      const f=faces[fi], n=partial?clip(f):0;
      if(partial&&n<9)continue;
      const a=partial?0:f[3],b=partial?3:f[4],c=partial?6:f[5];
      const ax=p[a],ay=p[a+1],az=p[a+2];
      if((p[b]-ax)*(p[c+1]-ay)-(p[c]-ax)*(p[b+1]-ay)>=-.015)continue;
      // Apply the inverse-transpose for non-uniformly scaled normals.
      const fx=f[0]/w,fy=f[1]/h,fz=f[2]/d;
      const len=1/Math.sqrt(fx*fx+fy*fy+fz*fz);
      const nx=(m[3]*fx+m[6]*fy+m[9]*fz)*len,ny=(m[4]*fx+m[7]*fy+m[10]*fz)*len,nz=(m[5]*fx+m[8]*fy+m[11]*fz)*len;
      const key=Math.max(0,ny*.76-nx*.46+nz*.47);
      const fill=Math.max(0,-nz*.68+ny*.52+nx*.52);
      const bright=color>0xffffff
      const shade=bright?1:.649+.406*key+.19*fill+.052*ny
      const rim=bright?0:Math.pow(Math.max(0,1-Math.abs((nx*yawSin+nz*yawCos)*cs+ny*sn)),3)*Math.max(0,ny+.25)*26
      const r=Math.min(255,(((color>>16)&255)*shade+key*16+rim*.6)*(1-haze)+haze*187);
      const g=Math.min(255,(((color>>8)&255)*shade+key*8+rim*.95)*(1-haze)+haze*221);
      const bl=Math.min(255,((color&255)*shade+8+rim*1.3)*(1-haze)+haze*247);
      const rgba=0xff000000|(bl<<16)|(g<<8)|r;
      if(partial){
        for(let j=6;j<n;j+=3)tri(ax,ay,az,p[j-3],p[j-2],p[j-1],p[j],p[j+1],p[j+2],rgba);
        continue;
      }
      for(let j=5;j<f.length;j++){
        const b=f[j-1],c=f[j];
        tri(ax,ay,az,p[b],p[b+1],p[b+2],p[c],p[c+1],p[c+2],rgba);
      }
    }
  }
  // World-space floor decals, planks and lane markings crossing the near plane.
  const flat=[0,0,0,0,3,6]
  function floor(x,y,z,x1,z1,x2,z2,col){
    let front=0
    for(let i=0;i<9;i+=3){
      const dx=(i===0?x:i===3?x1:x2)-cx,dz=(i===0?z:i===3?z1:z2)-cz
      const X=dx*yawCos-dz*yawSin,Z=dz*yawCos+dx*yawSin
      const d=dist-(y-cy)*sn-Z*cs
      local[i]=X;local[i+1]=Z*sn-(y-cy)*cs;local[i+2]=d
      if(d<near)continue
      front++
      temp[i]=centerX+X*focal/d;temp[i+1]=center+local[i+1]*focal/d;temp[i+2]=1/d
    }
    if(!front)return
    const n=front===3?9:clip(flat),p=front===3?temp:poly
    const rgba=0xff000000|((col&0xff)<<16)|(col&0xff00)|((col>>16)&0xff)
    for(let i=6;i<n;i+=3)tri(p[0],p[1],p[2],p[i-3],p[i-2],p[i-1],p[i],p[i+1],p[i+2],rgba)
  }
  // Two-sided, depth-tested ribbon faces for small foreground objects.
  function ribbonQuad(a,b,c,d,col){
    const p=[a,b,c,d].map(v=>project(...v));
    if(p.some(v=>v[2]<=0))return;
    const [u,v,w,q]=p,rgba=BGR(col);
    tri(u[0],u[1],u[2]/focal,v[0],v[1],v[2]/focal,w[0],w[1],w[2]/focal,rgba);
    tri(u[0],u[1],u[2]/focal,w[0],w[1],w[2]/focal,q[0],q[1],q[2]/focal,rgba);
  }
  function shadow(x,z,rx,rz,alpha=.72,alt=.03){
    const a=project(x,alt,z),k=0x00ad5c1d,core=(Math.round(alpha*255)<<24)|k
    let b=project(x+rx,alt,z)
    for(let i=1;i<=26;i++){
      const angle=i*TAU/26,c=project(x+rx*Math.cos(angle),alt,z+rz*Math.sin(angle))
      if(a[2]>0&&b[2]>0&&c[2]>0)
        tri(a[0],a[1],a[2]/focal,b[0],b[1],b[2]/focal,c[0],c[1],c[2]/focal,core,k,k)
      b=c
    }
  }
  return {solid,camera,project,shadow,floor,ribbonQuad,width,height,tri,begin:sink.begin,end:sink.end,cleanup:sink.cleanup};
}
export function attachRenderer(canvas){
  let gl=null;
  try{gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true})}catch{}
  const ctx=gl?null:canvas.getContext('2d',{alpha:false});
  let renderer;
  function resize(w,h){
    const scale=Math.min(window.devicePixelRatio||1,Math.sqrt((gl?2250000:690000)/(w*h)),gl?2:1.6);
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
    if(renderer&&canvas.width===width&&canvas.height===height)return renderer;
    renderer?.cleanup?.();
    canvas.width=width;canvas.height=height;
    let sink;
    if(gl)sink=gpu(gl,width,height);
    else{
      const image=ctx.createImageData(width,height);
      sink=rasterizer(width,height,image.data);
      sink.end=()=>ctx.putImageData(image,0,0);
    }
    renderer=projector(width,height,sink);
    return renderer;
  }
  return {resize,hardware:!!gl};
}
