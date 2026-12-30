import * as T from 'three'
import {paint} from './art.js'
import {snowVisibility,contactMap} from './occlusion.js'
import {filterShadows} from './sun-shadows.js'
import {diffusionMap,scatterSnow} from './scattering.js'
// Periodic value noise. Each octave wraps at both edges of the tile.
function field(size){
 let data=new Float32Array(size*size),seed=105193+size
 for(let i=0;i<data.length;i++){
 seed=Math.imul(seed,1664525)+1013904223>>>0
 data[i]=seed/2147483648-1
 }
 return (u,v)=>{
 let x=u*size,y=v*size,i=x|0,j=y|0,a=x-i,b=y-j
 a=a*a*(3-2*a);b=b*b*(3-2*b)
 let l=i%size,r=(i+1)%size,t=(j%size)*size,d=((j+1)%size)*size
 return (data[t+l]*(1-a)+data[t+r]*a)*(1-b)+(data[d+l]*(1-a)+data[d+r]*a)*b
 }
}
const size=512
// Bake the surface once. Heights are in metres, with softer high frequencies
// than the colour texture so the fine snow doesn't shimmer at speed.
const height=new Float32Array(size*size)
const powderFinish=new Uint8Array(size*size)
let snow=paint(size,size,(c,w,h)=>{
 let tex=c.createImageData(w,h),p=tex.data,layers=[4,9,21,57,128,256,512].map(field)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let v=y/h,u=x/w,k=4*(y*w+x)
 let a=layers[0](u,v),b=layers[1](u,v),d=layers[2](u,v),e=layers[3](u,v),g=layers[4](u,v),j=layers[5](u,v),l=layers[6](u,v)
 let f=a*12+b*10+d*8+e*7+g*6+j*6+l*8
 height[y*w+x]=a*.092+b*.064+d*.046+e*.027+g*.013+j*.006+l*.002
 powderFinish[y*w+x]=Math.round(255*T.MathUtils.clamp(.89+a*.06+b*.07+d*.09+g*.06+l*.04,.7,1))
 p[k]=228+f;p[k+1]=236+f*.79;p[k+2]=244+f*.53;p[k+3]=255
 }
 c.putImageData(tex,0,0)
})
snow.wrapS=snow.wrapT=T.RepeatWrapping;snow.anisotropy=4
const pisteFinish=new Uint8Array(size*size)
function compactSnow(){
 const packed=height.slice()
 const patches=field(8)
 const lanes=[90,165,215,288,339,411]
 // The centre pairs correspond to the existing piste artwork.
 for(let y=0;y<size;y++){
  const phase=2*Math.PI*y/size
  for(let x=0;x<size;x++){
   const i=y*size+x
   packed[i]*=.85
   let polish=0
   for(const centre of lanes){
    const dist=x-centre-1.6*Math.sin(phase*2+centre)-.65*Math.sin(phase*7)
    if(Math.abs(dist)>16)continue
    const compression=Math.exp(-dist*dist/54)
    const tread=Math.sin(phase*96+Math.abs(dist)*.64)
    packed[i]=packed[i]*(1-.65*compression)-compression*(.062+.009*tread)
    polish=Math.max(polish,Math.sqrt(compression)*(.94+.06*tread))
   }
   const ice=patches(x/size,y/size)
   const packedFinish=.69+.21*ice+.52*(powderFinish[i]/255-.89)
   const smooth=.21+.075*ice+.04*Math.sin(phase*7)
   const centreWeight=T.MathUtils.smoothstep(Math.min(x,size-1-x),0,80)
   const laneFinish=T.MathUtils.lerp(packedFinish,smooth,polish)
   pisteFinish[i]=Math.round(255*T.MathUtils.clamp(T.MathUtils.lerp(powderFinish[i]/255,laneFinish,centreWeight),.16,1))
  }
 }
 return packed
}
function normals(h,width,length){
 const bytes=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const row=y*size,wrap=size-1
  const nx=(h[row+((x-1)&wrap)]-h[row+((x+1)&wrap)])*size/(2*width)
  const ny=(h[((y+1)&wrap)*size+x]-h[((y-1)&wrap)*size+x])*size/(2*length)
  const scale=127.5/Math.sqrt(1+nx*nx+ny*ny)
  // Canvas rows run down, while positive texture V points up.
  const k=4*((size-1-y)*size+x)
  bytes[k]=Math.round(127.5+nx*scale)
  bytes[k+1]=Math.round(127.5+ny*scale)
  bytes[k+2]=Math.round(127.5+scale)
  bytes[k+3]=255
 }
 return surfaceTexture(bytes)
}
function surfaceTexture(bytes){
 const t=new T.DataTexture(bytes,size,size)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.generateMipmaps=true
 t.minFilter=T.LinearMipmapLinearFilter
 t.magFilter=T.LinearFilter
 t.anisotropy=2
 t.needsUpdate=true
 return t
}
const packedHeight=compactSnow()
const roadNormal=normals(packedHeight,12,19),bankNormal=normals(height,10,10)
function roughnessTexture(values,elevation,width,length){
 // Three.js samples the green channel as linear data. Match the normal-map UVs.
 const bytes=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const k=4*((size-1-y)*size+x)
  bytes[k+1]=values[y*size+x]
  bytes[k+3]=255
 }
 snowVisibility(elevation,size,width,length,bytes)
 return surfaceTexture(bytes)
}
const roadRoughness=roughnessTexture(pisteFinish,packedHeight,12,19)
const bankRoughness=roughnessTexture(powderFinish,height,10,10)
const pisteDiffusion=diffusionMap(roadNormal,true),bankDiffusion=diffusionMap(bankNormal,false)
export function roughSnow(road,map=snow,options={},ao=false,sss=false){
 const mat=new T.MeshStandardMaterial({
  map,normalMap:road?roadNormal:bankNormal,
  normalScale:new T.Vector2(1.35,1.35),
  roughnessMap:road?roadRoughness:bankRoughness,
  roughness:1,metalness:0,side:T.DoubleSide,...options
 })
 // Packed ice scatters less light than loose snow. Reuse the sampled value
 // for its diffuse tint without another texture lookup.
 mat.customProgramCacheKey=()=>sss?'snow-sss':ao?'snow-ao':'snow-rough'
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
   '#include <roughnessmap_fragment>\n'+
   'diffuseColor.rgb *= mix(vec3(0.52,0.68,0.83),vec3(1.0),smoothstep(0.16,0.72,roughnessFactor));\n'+
   '#ifdef USE_ENVMAP\n roughnessFactor=max(.32,roughnessFactor);\n#endif')
  // Limit glints at grazing angles without changing the earlier graphics modes.
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   #ifdef USE_ENVMAP
    outgoingLight=totalDiffuse+totalSpecular/(1.0+2.6*totalSpecular);
    vec3 highlights=max(outgoingLight-.74,vec3(0.0));
    outgoingLight=min(outgoingLight,vec3(.74))+highlights/(1.0+3.85*highlights);
   #endif
   #include <opaque_fragment>`)
  if(sss)scatterSnow(shader,road?pisteDiffusion:bankDiffusion,road)
  if(ao){
   filterShadows(shader)
   shader.uniforms.contactMap={value:contactMap}
   shader.vertexShader='attribute vec2 contactUv; varying vec2 vContactUv;\n'+
    shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vContactUv=contactUv;')
   shader.fragmentShader='uniform sampler2D contactMap; varying vec2 vContactUv;\n'+
    shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
     float visibility=texelRoughness.r*texture2D(contactMap,vContactUv).r;
     reflectedLight.indirectDiffuse*=visibility;
     reflectedLight.indirectSpecular*=visibility;`)
  }
 }
 return mat
}
export function litSnow(road,map=snow,options={}){
 return new T.MeshPhongMaterial({
  map,normalMap:road?roadNormal:bankNormal,
  normalScale:new T.Vector2(1.35,1.35),
  specular:0x434d5e,shininess:24,side:T.DoubleSide,...options
 })
}
export const noisy=new T.MeshBasicMaterial({map:snow,side:T.DoubleSide})
export const plain=new T.MeshBasicMaterial({color:0xf8fbff,side:T.DoubleSide})
export const blue=paint(4,256,(c,w,h)=>{
 let g=c.createLinearGradient(0,0,0,160)
 g.addColorStop(0,'#73b5e3');g.addColorStop(.64,'#a8cfea');g.addColorStop(1,'#e6f4ff');c.fillStyle=g;c.fillRect(0,0,w,h)
})
let cone=new T.ConeGeometry(1,1,7),trunk=new T.CylinderGeometry(.13,.21,1,6)
let fir=new T.MeshLambertMaterial({color:0x288954,flatShading:true}),wood=new T.MeshLambertMaterial({color:0x82563b})
fir.onBeforeCompile=wood.onBeforeCompile=filterShadows
export function simpleTrees(forest,batch){
 let branches=[],logs=[]
 for(let [x,y,z,w,h] of forest[0].concat(forest[2])){
 let base=y-h/2,sz=h*.17
 logs.push([x,base+2,z,1,4,1])
 for(let i=0;i<3;i++){
 let radius=sz*(1-i*.17)
 branches.push([x,base+h*(.38+i*.19),z,radius,h*.49,radius])
 }
 }
 return [batch(cone,fir,branches),batch(trunk,wood,logs)]
}
