import {noisy,plain,blue,simpleTrees,litSnow,roughSnow} from './paper.js'
import * as T from 'three'
import {paint,pine,rand,snow,shade} from './art.js'
import {contactUV,bakeContacts} from './occlusion.js'
import {winterSky} from './hdri.js'
import {sunShadows,filterShadows} from './sun-shadows.js'
import {lakes,lakeBank,frozenLakes,roadHeight} from './lakes.js'
import {scatterCaps} from './scattering.js'
export const X=s=>33*Math.sin(s*.014)+16*Math.cos(s*.021)+6*Math.sin(s*.036)
export const Y=s=>roadHeight(s,2.3*Math.sin(s*.022)+3.6*Math.cos(s*.011))
export const yaw=s=>Math.atan((X(s-1)-X(s+1))*.5)
export const scene=new T.Scene(),fog=scene.fog=new T.FogExp2(0xd9e6f4,.0084),shadow=shade()
let skyGeo=new T.PlaneGeometry(2060,553,80,1),coords=skyGeo.attributes.position
for(let i=0;i<coords.count;i++){
 let theta=coords.getX(i)/410
 coords.setXYZ(i,410*Math.sin(theta),coords.getY(i),-410*Math.cos(theta))
}
export const backdrop=new T.Mesh(skyGeo,new T.MeshBasicMaterial({map:blue,fog:false,depthWrite:false}))
backdrop.renderOrder=-5;scene.add(backdrop)
let sun=new T.DirectionalLight(0xffe6c6,2.25),fill=new T.HemisphereLight(0xe4f1ff,0xa6c0ee,1.9)
sun.position.set(6,7,-4);scene.add(sun,fill)
const winter=winterSky(scene,sun,fill)
const shadePass=sunShadows(scene,sun)
const lake=s=>lakes.some(l=>l.start>0&&s>l.start&&s<l.end)
function repeat(t){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
const piste=repeat(snow(true)),powder=repeat(snow(false))
// Keep the forest layout from the previous baked-shadow version of the stage.
for(let i=0;i<6748;i++)rand()
const chunks=[]
function ground(start,edge,mat,road=false,water=false){
 let p=[],uv=[],contact=[],ids=[],colors=[],n=edge.length
 for(let i=0;i<=64;i++){
 let s=start+2*i
 edge.forEach(([x,y,amp,col],j)=>{
 let noise=.5*Math.sin(s*.47+x)+.3*Math.sin(s*.87-x*3)+.2*Math.sin(s*.177+x*2)
 let u=x+(Math.abs(x)>6.1?noise*.46:0),v=y+amp*noise
 p.push(X(s)+u,water?lakeBank(s,x,Y(s)+v):Y(s)+v,-s)
 uv.push(road?x/12+.5:x/10,s/(road?19:10))
 contactUV(contact,start,s,u)
 let a=col+(amp?.045*noise:0)
 colors.push(a*.95,a*.98,a)
 let k=i*n+j
 if(i&&j){
  if(edge[0][0]<0)ids.push(k-n-1,k,k-n,k-n-1,k-1,k)
  else ids.push(k-n-1,k-n,k,k-n-1,k,k-1)
 }
 })
 }
 let g=new T.BufferGeometry()
 for(let [key,a,d] of [['position',p,3],['uv',uv,2],['color',colors,3]])g.setAttribute(key,new T.Float32BufferAttribute(a,d))
 g.setAttribute('contactUv',new T.Float32BufferAttribute(contact,2))
 g.setIndex(ids);g.computeVertexNormals()
 if(water)return g
 let m=new T.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m
}
const detailed={vertexColors:true}
const surfaces={
 paper:[plain,plain],
 noise:[noisy,noisy],
 normal:[litSnow(true),litSnow(false)],
 rough:[roughSnow(true),roughSnow(false)],
 ao:[roughSnow(true,undefined,{},true),roughSnow(false,undefined,{},true)],
 sss:[roughSnow(true,undefined,{},true,true),roughSnow(false,undefined,{},true,true)],
 full:[roughSnow(true,piste,detailed,true,true),roughSnow(false,powder,detailed,true,true)]
}
const [roadMat,bankMat]=surfaces.full
let trees=[0,1,2].map(k=>new T.MeshBasicMaterial({map:pine(k),alphaTest:.43,side:T.DoubleSide})),plane=new T.PlaneGeometry(1,1),dummy=new T.Object3D()
function batch(geo,mat,items){
 let m=new T.InstancedMesh(geo,mat,items.length)
 m.castShadow=!mat.transparent
 m.receiveShadow=mat.isMeshLambertMaterial===true
 items.forEach(([x,y,z,w,h,d,ry=0,rx=0,col],i)=>{
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)
 if(col)m.setColorAt(i,new T.Color(col))
 })
 scene.add(m);return m
}
const box=new T.BoxGeometry(),red=new T.MeshBasicMaterial({color:0xff4711}),white=new T.MeshLambertMaterial({color:0xfafcff}),rock=new T.DodecahedronGeometry(1,0),rockMat=new T.MeshLambertMaterial({color:0x75849a,flatShading:true})
const sm=new T.MeshBasicMaterial({color:0x38517b,map:shadow,opacity:.46,transparent:true,depthWrite:false})
white.onBeforeCompile=rockMat.onBeforeCompile=filterShadows
const snowCap=white.clone()
snowCap.onBeforeCompile=shader=>{filterShadows(shader);scatterCaps(shader)}
for(let start=-128;start<3456;start+=128){
 let group=[],forest=[[],[],[]],stones=[],caps=[],bases=[],poles=[],tips=[],wet
 group.push(ground(start,[[-6,0,0,.98],[6,0,0,.98]],roadMat,true))
 for(let side of [-1,1]){
 let profile=[[6,0,0,.86],[6.58,.12,.11,.73],[7.38,.56,.27,.95],[8.6,.79,.34,1],[10,.68,.39,.87],[14,1.14,.63,.79],[23,1.92,1.22,.91],[38,3,2,.8],[82,5,3,.8],[220,-2,0,.92]]
 if(side===1&&lakes.some(l=>start<l.end&&start+128>l.start))wet=ground(start,profile,bankMat,false,true)
 if(side==1&&lake(start+60))profile=profile.slice(0,4).concat([[11,-.8,0,.7],[220,-1,0,.8]])
 group.push(ground(start,profile.map(([x,...rest])=>[x*side,...rest]),bankMat))
 for(let i=0;i<148;i++){
 let s=start+128*rand(),dist=9+Math.pow(rand(),1.42)*51,x=X(s)+dist*side,h=6+rand()*13,y=Y(s)+dist*.054-1.3
 if(side==1&&lake(s))continue
 if(i<30){
 dist=7.8+rand()*5;x=X(s)+dist*side
 let size=.36+rand()**3*1.52
 stones.push([x,Y(s)+.45,-s,size,size*.8,size*.82,rand()])
 caps.push([x,Y(s)+.49+size*.39,-s,size*.967,size*.57,size*.8,rand()])
 }else{
 forest[i%3].push([x,y+h/2,-s,h*(.42+rand()*.16),h,1,(rand()-.5)*.81,0,rand()>.42?0xffffff:0xbad1e6])
 if(dist<18)bases.push([x-1,Y(s)+1.08,-s,7,9,1,0,-1.571])
 }
 }
 for(let s=start;s<start+128;s+=16){
 let x=X(s)+6.52*side,y=Y(s)
 poles.push([x,y+.56,-s,.106,1.25,.106]);tips.push([x,y+1.12,-s,.122,.42,.122])
 }
 }
 forest.forEach((items,i)=>group.push(batch(plane,trees[i],items)))
 group.push(batch(rock,rockMat,stones),batch(rock,white,caps),batch(plane,sm,bases),batch(box,white,poles),batch(box,red,tips))
 bakeContacts(X,forest,stones,poles)
 chunks.push({start,group,simple:simpleTrees(forest,batch),dry:group[2].geometry,wet})
}
// Move the opening bend's trees and rocks across the inlet only in the
// reflective modes. Preserve the earlier comparison stages exactly.
const opening=chunks.find(c=>c.start===0)
const shifted=[...opening.group.slice(3,9),...opening.simple].map(mesh=>{
 const dry=mesh.instanceMatrix.array.slice(),wet=dry.slice()
 for(let i=0;i<wet.length;i+=16){
  const s=-wet[i+14]
  if(s>0&&s<96&&wet[i+12]-X(s)>6)wet[i+12]+=38
 }
 return {mesh,dry,wet}
})
const shore=lakes.map(({start,end,level})=>{
 const bank=[]
 for(let i=0;i<(end-start)*.68;i++){
  const s=start+(end-start)*rand(),x=X(s)+38+rand()*17,h=7+rand()*17
  bank.push([x,level+h/2-.28,-s,h*.5,h,1,-.96+rand()*.63])
 }
 return batch(plane,trees[0],bank)
})
const updateIce=frozenLakes(scene,X,winter)
const gateMat=new T.MeshBasicMaterial({map:paint(1024,128,c=>{
 c.fillStyle='#19273b';c.fillRect(0,0,1024,128);c.fillStyle='white'
 for(let i=0;i<32;i++)for(let j=0;j<4;j++)if((i+j)%2&& (i<9||i>22))c.fillRect(i*32,j*32,32,32)
 c.font='italic 1000 94px Arial';c.textAlign='center';c.fillText('FINISH',512,98)
})})
batch(plane,gateMat,[[X(3200),Y(3200)+5.2,-3200,14,1.75,1]])
batch(box,red,[-1,1].map(side=>[X(3200)+6.5*side,Y(3200)+2.5,-3200,.46,5,.46]))
let full=false,reflecting=false,activeLook
export function setLook(look,renderer){
 activeLook=look
 full=look==='full'
 const particles=look==='particles'||look==='volumetric'||look==='bloom'||look==='motion'||look==='grade'
 const scatter=full||look==='sss'||particles
 reflecting=scatter||look==='planar'
 const soft=reflecting||look==='soft'
 const hdr=soft||look==='hdr'
 winter.set(hdr,renderer)
 shadePass.set(soft,renderer)
 backdrop.visible=!hdr
 for(const {mesh,dry,wet} of shifted){
  mesh.instanceMatrix.array.set(reflecting?wet:dry)
  mesh.instanceMatrix.needsUpdate=true
  mesh.computeBoundingSphere()
 }
 const [road,bank]=surfaces[particles?'sss':hdr&&!scatter?'ao':look]
 for(let {group,dry,wet} of chunks){
  group[2].geometry=reflecting&&wet?wet:dry
  group[0].material=road
  group[1].material=group[2].material=bank
  group[7].material=scatter?snowCap:white
 }
}
export function updateWorld(s,cam,low,racing){
 winter.follow(cam)
 shore.forEach((m,i)=>m.visible=reflecting&&s>lakes[i].start-210&&s<lakes[i].end+25)
 updateIce(s,cam,low,reflecting&&activeLook,racing)
 shadePass.move(s,X(s+10),Y(s+12),low,racing)
 backdrop.position.copy(cam.position);backdrop.position.y+=26
 fog.density=low?.011:.0084
 for(let a of chunks){
 let show=a.start+128>s-14&&a.start<s+(low?154:245)
 a.group.forEach((o,i)=>o.visible=show&&(full?!(low&&i==5):i<3||i==6||i==7||i>=9))
 a.simple.forEach(o=>o.visible=show&&!full)
 }
}
