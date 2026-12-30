import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {paint,rand} from './art.js'

// Each lake is level even where the road changes elevation.
export const lakes=[
 {start:0,end:96,level:3.26},
 {start:640,end:1050,level:-.85},
 {start:2130,end:2530,level:-.85}
]

// Keep the driveable surface just above each long lake, with gradual
// transitions back to the existing elevation profile outside the basin.
export function roadHeight(s,h){
 for(const {start,end} of lakes){
  if(start===0||s<start-88||s>end+88)continue
  const blend=T.MathUtils.smoothstep(Math.min(s-start,end-s),-88,0)
  return T.MathUtils.lerp(h,h*.082,blend)
 }
 return h
}

export function lakeBank(s,x,original){
 const lake=lakes.find(l=>s>=l.start&&s<=l.end)
 if(!lake||x<=6)return original
 const blend=T.MathUtils.smoothstep(Math.min(s-lake.start,lake.end-s),0,8)
 const lip=Math.min(original,lake.level+.09)
 const bank=x<7?original-.095:x<8?lip:
  x<30?lake.level-.55:x<40?lake.level+.38+Math.sin(s*.43)*.19:
  lake.level+1.9+Math.sin(s*.15)*.8
 return T.MathUtils.lerp(original,bank,blend)
}

function iceGrain(){
 const t=paint(512,512,c=>{
  c.fillStyle='#777';c.fillRect(0,0,512,512)
  for(let i=0;i<3200;i++){
   c.fillStyle=rand()<.48?'#ffffff24':'#13131329'
   c.fillRect(rand()*512,rand()*512,rand()*49,rand()*1.7)
  }
  for(let i=0;i<38;i++){
   let x=rand()*512,y=rand()*512,dir=rand()*6.28
   c.beginPath();c.moveTo(x,y)
   for(let j=0;j<8;j++){
    dir+=rand()-.5;x+=Math.cos(dir)*11;y+=Math.sin(dir)*11;c.lineTo(x,y)
   }
   c.strokeStyle='#ffffff60';c.lineWidth=.85;c.stroke()
  }
 })
 t.wrapS=t.wrapT=T.RepeatWrapping
 return t
}

const iceShader={
 name:'Frozen lake',
 uniforms:{tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null},grain:{value:null}},
 vertexShader:`
 uniform mat4 textureMatrix;
 varying vec4 projected;
 varying vec3 worldPos;
 varying vec2 shore;
 void main(){
  worldPos=(modelMatrix*vec4(position,1.)).xyz;
  projected=textureMatrix*vec4(position,1.);
  shore=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`
 uniform sampler2D tDiffuse,grain;
 uniform vec3 color;
 varying vec4 projected;
 varying vec3 worldPos;
 varying vec2 shore;
 void main(){
  vec3 ray=cameraPosition-worldPos;
  float dist=length(ray);
  vec2 tex=worldPos.xz*.082;
  float scratches=texture2D(grain,tex).r;
  float rough=texture2D(grain,tex.yx*.37).r;
  vec2 screen=projected.xy/projected.w;
  vec2 ripple=(vec2(scratches,rough)-.46)*vec2(.004,.012);
  vec3 reflection=texture2D(tDiffuse,clamp(screen+ripple,.001,.999)).rgb;
  float fresnel=pow(1.-clamp(ray.y/dist,0.,1.),4.);
  float edge=smoothstep(.01,.12,min(shore.x,1.-shore.x));
  float gloss=(.36+.56*fresnel)*edge;
  vec3 ice=mix(color,reflection*vec3(.88,.96,1.),gloss);
  ice+=vec3(.32,.36,.39)*(scratches-.45)+max(0.,rough-.51)*.35;
  ice=mix(ice,vec3(.78,.87,.94),smoothstep(68.,155.,dist));
  gl_FragColor=vec4(ice,1.);
  #include <colorspace_fragment>
 }`
}

function lakeSurface(lake,X){
 const points=[],indices=[],uv=[],boxes=[]
 for(let s=lake.start;s<=lake.end;s+=2){
  const i=points.length/3,centre=X(s)
  points.push(centre+6.6,s,0,centre+38,s,0)
  uv.push(0,s,1,s)
  if(i)indices.push(i-2,i-1,i,i,i-1,i+1)
  if((s-lake.start)%12===0)boxes.push(new T.Box3())
  for(const x of [centre+7,centre+37]){
   const point=new T.Vector3(x,lake.level,-s)
   boxes.at(-1).expandByPoint(point)
   if(boxes.length>1&&(s-lake.start)%12===0)boxes.at(-2).expandByPoint(point)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(indices)
 return {geometry,boxes}
}

export function frozenLakes(scene,X,winter){
 const surfaces=lakes.map(l=>lakeSurface(l,X))
 // All lakes share one render target. Reflector mirrors the view across the
 // local XY plane and clips geometry below it with an oblique near plane.
 const mirror=new Reflector(surfaces[0].geometry,{
  textureWidth:384,textureHeight:384,shader:iceShader,color:0x79a8c4,multisample:0
 })
 mirror.rotation.x=-Math.PI/2
 mirror.material.uniforms.grain.value=iceGrain()
 mirror.name='Lake reflection'
 mirror.visible=false
 scene.add(mirror)
 const target=mirror.getRenderTarget()
 target.texture.type=T.UnsignedByteType
 const renderMirror=mirror.onBeforeRender
 const frustum=new T.Frustum(),vp=new T.Matrix4(),previous=new T.Matrix4()
 let dirty=true,previousMode=''
 const skyCamera={position:new T.Vector3()}
 mirror.onBeforeRender=(renderer,world,camera)=>{
  if(!dirty&&previous.equals(vp))return
  const oldShadow=renderer.shadowMap.autoUpdate
  const oldTarget=renderer.getRenderTarget()
  const oldXR=renderer.xr.enabled
  try{
   skyCamera.position.copy(camera.position)
   skyCamera.position.y=2*mirror.position.y-camera.position.y
   winter.follow(skyCamera)
   renderMirror(renderer,world,camera)
   previous.copy(vp)
   dirty=false
  }finally{
   winter.follow(camera)
   renderer.shadowMap.autoUpdate=oldShadow
   renderer.xr.enabled=oldXR
   renderer.setRenderTarget(oldTarget)
   mirror.visible=true
  }
 }
 return (s,camera,low,mode,racing)=>{
  if(mode!==previousMode){dirty=true;previousMode=mode}
  const index=mode?lakes.findIndex(l=>s>l.start-145&&s<l.end+15&&camera.position.y>l.level):-1
  mirror.visible=false
  if(index<0){dirty=true;return}
  camera.updateMatrixWorld()
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(vp)
  const {geometry,boxes}=surfaces[index]
  if(!boxes.some(box=>frustum.intersectsBox(box))){dirty=true;return}
  const size=low?224:448
  if(target.width!==size){target.setSize(size,size);dirty=true}
  dirty=dirty||racing||mirror.geometry!==geometry
  mirror.geometry=geometry
  mirror.position.y=lakes[index].level
  mirror.visible=true
 }
}
