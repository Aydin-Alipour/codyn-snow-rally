import * as T from 'three'

// One point batch for windblown flakes, wheel powder and ballistic chips.
// The reflection camera stays on layer zero to avoid doubling the work.
const vertexShader=`
 attribute vec3 velocity;
 attribute vec4 info;
 uniform float time,scale;
 varying float alpha,kind,seed;
 void main(){
  kind=info.x;
  seed=info.w;
  float size=info.z;
  vec3 p=position;
  if(kind<.5){
   p+=time*velocity;
   p.x+=.42*sin(time*1.65+seed*62.);
   p.z+=.28*cos(time+seed*21.);
   vec3 box=vec3(28.,15.,32.);
   vec3 offset=mod(p-cameraPosition+.5*box,box)-.5*box;
   p=cameraPosition+offset;
   alpha=(.65+.35*seed)*(1.-smoothstep(11.,14.,abs(offset.x)))*
         (1.-smoothstep(13.,16.,abs(offset.z)))*(1.-smoothstep(6.,7.5,abs(offset.y)));
  }else{
   float t=time-info.y;
   bool mist=kind<1.5;
   float life=mist?.64:.81;
   if(t<0.||t>life){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
   float travel=mist?(1.-exp(-3.9*t))*.2564:t;
   p+=velocity*travel;
   p.y-=(mist?.95:4.905)*t*t;
   p.x+=.9*t*t;
   alpha=(1.-smoothstep(.06,life,t))*(mist?.34:.95);
   if(mist)size*=.42+3.4*t;
   else alpha*=smoothstep(-.13,.02,p.y-position.y);
  }
  vec4 eye=viewMatrix*vec4(p,1.);
  float z=-eye.z;
  alpha*=smoothstep(1.3,4.,z)*(1.-smoothstep(32.,60.,z));
  float px=size*scale/max(z,.1);
  gl_PointSize=clamp(px,1.,kind<.5?8.:kind<1.5?155.:17.);
  gl_Position=projectionMatrix*eye;
 }`
const fragmentShader=`
 varying float alpha,kind,seed;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  if(r>1.||alpha<.004)discard;
  float opacity=alpha;
  vec3 tint=vec3(.93,.975,1.);
  if(kind<.5){
   opacity*=1.-smoothstep(.05,1.,r);
  }else if(kind<1.5){
   float billow=sin(p.x*7.+seed*21.)*cos(p.y*8.-seed*32.);
   opacity*=pow(1.-r,2.)*(.92+.32*billow);
   tint=mix(vec3(.69,.81,.97),vec3(1.),seed);
  }else{
   opacity*=1.-smoothstep(.38,1.,r);
   tint*=.85-.24*p.y+.09*p.x;
  }
  gl_FragColor=vec4(tint,opacity);
  #include <colorspace_fragment>
 }`

export function snowParticles(scene,camera,renderer,X,Y,yaw){
 const geo=new T.BufferGeometry(),capacity=1200
 const pos=new T.BufferAttribute(new Float32Array(capacity*3),3)
 const vel=new T.BufferAttribute(new Float32Array(capacity*3),3)
 const info=new T.BufferAttribute(new Float32Array(capacity*4),4)
 for(const [name,attr] of [['position',pos],['velocity',vel],['info',info]]){
  geo.setAttribute(name,attr.setUsage(T.DynamicDrawUsage))
 }
 const uniforms={time:{value:0},scale:{value:1}}
 const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false})
 const points=new T.Points(geo,mat)
 points.name='Snow particles'
 points.frustumCulled=false
 points.layers.set(1);camera.layers.enable(1)
 points.renderOrder=3;scene.add(points)
 let time=0,cursor=0,limit=0,active=false,eco=false,dirty=false
 const carry=new Float32Array(4),random=Math.random
 function reset(){
  time=cursor=0
  carry.fill(0)
  limit=eco?320:720
  const total=limit+(eco?185:480)
  for(let i=0;i<limit;i++)info.setXYZW(i,1,-2,0,0)
  for(let i=limit;i<total;i++){
   pos.setXYZ(i,random()*28,random()*15,random()*32)
   vel.setXYZ(i,.45+random()*.86,-.82-random()*1.8,.22-random()*.45)
   info.setXYZW(i,0,0,.032+random()**2*.108,random())
  }
  geo.setDrawRange(0,total);dirty=true
 }
 function configure(enabled,low){
  if(enabled&&(!active||eco!==low)){eco=low;reset()}
  active=points.visible=enabled
 }
 function emit(id,s,x,v,slip,braking,impact,dt){
  if(v<1)return
  const speed=v/51,deep=Math.abs(x)>4.8
  const force=Math.min(2,Math.abs(slip)*.095+(braking?.52:0)+(deep?.9:0)+impact*3)
  const rate=(id?180:490)*(.13+.87*speed)*(1+force*.84)*(eco?.44:1)
  carry[id]+=rate*dt*.5
  if(carry[id]<1)return
  const angle=yaw(s)-slip*.026,co=Math.cos(angle),si=Math.sin(angle)
  const cx=X(s)+x,cy=Y(s)+.16
  while(carry[id]>=1){
   carry[id]--
   for(let side=-1;side<=1;side+=2){
    const i=cursor++%limit,chip=random()<.67
    const lateral=side*(.93+random()*.16),back=1.69+random()*.38
    pos.setXYZ(i,cx+co*lateral+si*back,cy,-s-si*lateral+co*back)
    const spread=side*(.7+random()*(2.5+force*2.7))-slip*.36
    const forward=v*(.19+random()*.42)
    const lift=(.8+random()*(chip?3.6:2.1)+force*random()*2.5)*(.5+speed*.65)
    vel.setXYZ(i,co*spread-si*forward,lift,-si*spread-co*forward)
    const size=chip?.024+random()**2*.095:.64+random()*.96
    info.setXYZW(i,chip?2:1,time,size*(1+force*.15),random())
   }
  }
  dirty=true
 }
 function advance(dt,s,x,v,dx,brake,hit,bots){
  if(!active)return
  time+=dt
  emit(0,s,x,v,dx,brake,hit,dt)
  bots.forEach((b,i)=>{
   if(b.s>s-2&&b.s<s+50)emit(i+1,b.s,b.x,b.v,0,false,0,dt)
  })
 }
 function draw(idleTime){
  if(!active)return
  time+=idleTime
  uniforms.time.value=time
  uniforms.scale.value=renderer.domElement.height*.5*camera.projectionMatrix.elements[5]
  if(dirty){pos.needsUpdate=vel.needsUpdate=info.needsUpdate=true;dirty=false}
 }
 return {configure,advance,draw,reset}
}
