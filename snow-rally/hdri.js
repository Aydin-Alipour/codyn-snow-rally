import * as T from 'three'
import {solar,panorama,lighting} from './snowy-field.js'

// Keep the full resolution horizon separate from the compact HDR lighting
// probe. Three.js caches the filtered environment for all PBR materials.
function decodeProbe(){
 const packed=atob(lighting)
 const linear=new Uint16Array(packed.length)
 for(let i=0;i<packed.length;i+=4){
  const scale=2**(packed.charCodeAt(i+3)-128)/255
  for(let c=0;c<3;c++)linear[i+c]=T.DataUtils.toHalfFloat(packed.charCodeAt(i+c)*scale)
  linear[i+3]=0x3c00
 }
 const t=new T.DataTexture(linear,256,128,T.RGBAFormat,T.HalfFloatType)
 t.flipY=true
 t.colorSpace=T.LinearSRGBColorSpace
 t.mapping=T.EquirectangularReflectionMapping
 t.minFilter=t.magFilter=T.LinearFilter
 t.needsUpdate=true
 return t
}

export function winterSky(scene,sun,fill){
 const photo=new T.TextureLoader().load(panorama)
 photo.colorSpace=T.SRGBColorSpace
 photo.wrapS=T.RepeatWrapping
 // Reflecting Z reverses the winding and points the front faces inward.
 const material=new T.MeshBasicMaterial({map:photo,depthWrite:false,fog:false})
 material.onBeforeCompile=shader=>{
  shader.uniforms.haze={value:scene.fog.color}
  shader.fragmentShader='uniform vec3 haze;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   diffuseColor.rgb=mix(haze,diffuseColor.rgb,smoothstep(.503,.568,vMapUv.y));
  `)
 }
 const dome=new T.Mesh(new T.SphereGeometry(480,64,32).scale(1,1,-1),material)
 dome.renderOrder=10
 scene.add(dome)
 const [az,el]=solar
 const direction=new T.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el))
 const original=sun.position.clone()
 let probe
 return {
  set(enabled,renderer){
   dome.visible=enabled
   const supported=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
   if(enabled&&supported&&!probe)probe=decodeProbe()
   scene.environment=enabled&&supported?probe:null
   scene.environmentIntensity=enabled?1.42:1
   sun.position.copy(enabled?direction:original)
   sun.intensity=enabled?1.8:2.25
   sun.color.set(enabled?0xffe2ba:0xffe6c6)
   fill.intensity=enabled?(supported?1.6:2.32):1.9
   scene.fog.color.set(enabled?0xe1eaf2:0xd9e6f4)
  },
  follow(camera){if(dome.visible)dome.position.copy(camera.position)}
 }
}
