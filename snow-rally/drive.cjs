const fs=require('fs'),{chromium}=require('playwright')
const code=require('esbuild').buildSync({stdin:{contents:fs.readFileSync('game.js','utf8')+`
import {contactMap,contactUV} from './occlusion.js'
const {data,width,height}=contactMap.image
function sampleEdge(start,s){
 const uv=[]
 contactUV(uv,start,s,-16)
 const index=Math.floor(uv[1]*height)*width+Math.floor(uv[0]*width)
 return data.subarray(index,index+129)
}
window.atlasOK=true
for(let s=0;s<3456;s+=128){
 const left=sampleEdge(s-128,s),right=sampleEdge(s,s)
 if(left.length!==129||right.length!==129||!left.every((a,i)=>a===right[i])||!left.some(a=>a<255))window.atlasOK=false
}
window.sim=(to,auto)=>{
 let off=0,impacts=0
 for(let i=0;i<30000&&s<to&&mode!='finish';i++){
 let delta=-x*3-dx*1.45-(yaw(s+5)-yaw(s-5))*.051*v*v
 keys.ArrowRight=auto&&delta>1;keys.ArrowLeft=auto&&delta< -1
 if(Math.abs(x)>5)off++
 if(hit>.205&&hit<.215)impacts++
 tick(.01)
 }
 follow=yaw(s);sideCam=x;draw(.016);return {s,x,v,elapsed,off,impacts,place,mode,calls:renderer.info.render.calls,tris:renderer.info.render.triangles}
}
window.begin=start
window.particleState=()=>{
 const snow=scene.getObjectByName('Snow particles')
 const info=snow.geometry.attributes.info
 let spray=0
 for(let i=0;i<snow.geometry.drawRange.count;i++){
  if(info.getX(i)>0&&info.getY(i)>=0) spray++
 }
 return {count:snow.geometry.drawRange.count,spray,visible:snow.visible}
}
window.iceState=()=>{
 const lake=scene.getObjectByName('Lake reflection')
 return {visible:lake.visible,resolution:lake.getRenderTarget().width,
 error:Math.abs(lake.camera.position.y+cam.position.y-2*lake.position.y)}
}
window.shadowState=()=>{
 const sun=scene.children.find(o=>o.isDirectionalLight)
 return {enabled:sun.castShadow&&renderer.shadowMap.enabled,
  width:sun.shadow.map?.width,z:sun.target.position.z}
}
`,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
;(async()=>{let b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{let p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
p.on('pageerror',console.log)
await p.setContent(fs.readFileSync('shell.html','utf8').replace('/*game*/',()=>code))
await p.selectOption('#look','grade')
require('node:assert/strict').equal(await p.evaluate(()=>window.atlasOK),true,'AO atlas continuity')
await p.screenshot({path:'menu.jpg',quality:94})
const assert=require('node:assert/strict')
const initial=await p.evaluate(()=>window.shadowState())
assert.ok(initial.enabled&&Math.abs(initial.z+16)<.2)
await p.tap('#quality')
assert.equal((await p.evaluate(()=>window.shadowState())).width,512)
assert.equal((await p.evaluate(()=>window.iceState())).resolution,224)
assert.equal((await p.evaluate(()=>window.particleState())).count,505)
await p.tap('#quality')
assert.equal((await p.evaluate(()=>window.shadowState())).width,1024)
assert.equal((await p.evaluate(()=>window.iceState())).resolution,448)
assert.equal((await p.evaluate(()=>window.particleState())).count,1200)
await p.tap('#start')
for(let n of [20,190,770,878,910,1560,2310,2370,3190,3200]){
console.log(await p.evaluate(n=>window.sim(n,true),n))
const ice=await p.evaluate(()=>window.iceState())
if(n===20){
 const snow=await p.evaluate(()=>window.particleState())
 assert.ok(snow.visible&&snow.spray>0)
}
if([190,1560,3190].includes(n))assert.equal(ice.visible,false)
if([20,910,2370].includes(n))assert.ok(ice.visible&&ice.error<.001,JSON.stringify(ice))
await p.screenshot({path:n+'.jpg',quality:92})}
assert.ok((await p.evaluate(()=>window.shadowState())).z < -3200)
await p.tap('#restart')
await p.waitForFunction(()=>Math.abs(window.shadowState().z+16)<.2)
assert.equal((await p.evaluate(()=>window.particleState())).spray,0)
console.log('PASS shadow map resolution, stage tracking and restart')
console.log(await p.evaluate(()=>window.sim(3200,false)))
}finally{await b.close()}})()
