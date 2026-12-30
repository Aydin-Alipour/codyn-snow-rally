import * as T from 'three'

// Fade out the local map before its borders reach the visible road. Use
// four bilinearly weighted depth comparisons on the low-resolution map.
const shadowFilter=T.ShaderChunk.shadowmap_pars_fragment.replace(
 'if ( frustumTest ) {',`if ( frustumTest ) {
  vec3 edge = min(shadowCoord.xyz,1.0-shadowCoord.xyz);
  float fade = smoothstep(0.0,0.16,min(edge.x,edge.y))*smoothstep(0.0,0.09,edge.z);
  shadowIntensity *= fade;
  if (shadowMapSize.x <= 512.0) {
   vec2 px = shadowCoord.xy * shadowMapSize - 0.5;
   vec2 f = fract(px), stepUV = 1.0/shadowMapSize;
   vec2 uv = (floor(px)+0.5)*stepUV;
   float a = texture2DCompare(shadowMap,uv,shadowCoord.z);
   float b = texture2DCompare(shadowMap,uv+vec2(stepUV.x,0.0),shadowCoord.z);
   float c = texture2DCompare(shadowMap,uv+vec2(0.0,stepUV.y),shadowCoord.z);
   float d = texture2DCompare(shadowMap,uv+stepUV,shadowCoord.z);
   shadow=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
  } else {`).replace('return mix( 1.0, shadow, shadowIntensity );',
  '}\n return mix( 1.0, shadow, shadowIntensity );')

export function filterShadows(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadowFilter)
}

// Keep a small orthographic shadow map around the active part of the stage.
// Snap its centre in light space to keep stationary shadows stable in motion.
export function sunShadows(scene,sun){
 const shadow=sun.shadow
 const direction=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3()
 const worldUp=new T.Vector3(0,1,0)
 scene.add(sun.target)
 Object.assign(shadow.camera,{left:-36,right:36,top:18,bottom:-18,near:1,far:240})
 shadow.camera.updateProjectionMatrix()
 shadow.normalBias=.026
 shadow.bias=-.00015
 shadow.intensity=.93
 shadow.autoUpdate=false
 let lastPosition=NaN
 return {
  set(enabled,renderer){
   renderer.shadowMap.type=T.PCFSoftShadowMap
   renderer.shadowMap.enabled=enabled
   sun.castShadow=enabled
   sun.target.position.set(0,0,0)
   direction.copy(sun.position).normalize()
   right.crossVectors(worldUp,direction).normalize()
   up.crossVectors(direction,right)
   lastPosition=NaN
  },
  move(s,focusX,focusY,low,racing){
   if(!sun.castShadow)return
   const resolution=low?512:1024
   if(shadow.mapSize.x!==resolution||shadow.mapSize.y!==resolution/2){
    shadow.map?.dispose()
    shadow.map=null
    shadow.mapSize.set(resolution,resolution/2)
    lastPosition=NaN
   }
   const centre=sun.target.position
   centre.set(focusX,focusY,-s-16)
   const step=72/resolution
   for(const axis of [right,up]){
    const coordinate=centre.dot(axis)
    centre.addScaledVector(axis,Math.round(coordinate/step)*step-coordinate)
   }
   sun.position.copy(centre).addScaledVector(direction,142)
   // The menu and countdown have no moving casters.
   shadow.needsUpdate=lastPosition!==s||racing
   lastPosition=s
  }
 }
}
