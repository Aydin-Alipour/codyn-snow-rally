import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {paint} from './art.js'
import {underCar} from './occlusion.js'
import {filterShadows} from './sun-shadows.js'
export function car(color,num,shadow){
 const root=new T.Group(),all=[],black=0x141920,trim=0x363c47,glass=0x172b42,silver=0xdce5eb
 function add(g,col,x,y,z,rx=0,ry=0,rz=0){
 if(g.index)g=g.toNonIndexed()
 g.deleteAttribute('uv');g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z)
 let rgb=new T.Color(col),a=new Float32Array(g.attributes.position.count*3)
 for(let i=0;i<a.length;i+=3)rgb.toArray(a,i)
 g.setAttribute('color',new T.BufferAttribute(a,3));all.push(g)
 }
 function box(col,x,y,z,w,h,d,r=0,...rot){add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),col,x,y,z,...rot)}
 function cyl(col,x,y,z,r,h,rx,rz=0){add(new T.CylinderGeometry(r,r,h,20),col,x,y,z,rx,0,rz)}
 let half=Math.PI/2
 box(black,0,.39,0,1.82,.38,3.8,.12)
 box(color,0,.726,0,1.96,.736,4.03,.15)
 box(color,0,1.035,-1.23,1.87,.17,1.53,.08,.063)
 box(black,0,1.08,.27,1.85,.055,2.88,.02)
 box(glass,0,1.304,.34,1.74,.5,1.96,.13)
 box(glass,0,1.307,-.737,1.7,.077,.904,.03,-.565)
 box(color,0,1.31,1.394,1.798,.14,.95,.05,.62)
 box(glass,0,1.355,1.455,1.571,.043,.744,.02,.62)
 for(let i=-4;i<=4;i++)box(0x536171,0,1.38-i*.038,1.473+i*.053,1.51,.005,.009)
 box(color,0,1.577,.35,1.79,.116,1.586,.055)
 box(black,0,1.63,.88,.22,.025,.12)
 box(black,.045,1.942,.996,.012,.66,.013,0,.36,0,-.13)
 box(black,0,1.64,-.09,.6,.112,.44,.052)
 box(color,0,1.69,-.054,.62,.053,.44,.024)
 box(black,0,1.677,1.683,2.09,.062,.36,.025,-.09)
 box(color,0,1.72,1.83,2.12,.038,.057,.01)
 box(black,0,.526,1.976,2.005,.183,.182,.047)
 box(trim,0,.31,1.938,1.5,.117,.214,.02)
 box(black,0,.836,2.003,1.868,.288,.068,.04)
 box(color,0,.82,2.034,1.035,.314,.03,.013)
 box(black,0,.99,2.018,.39,.044,.038)
 for(let i=-3;i<=3;i++)box(black,i*.158,.288,2.036,.025,.126,.112)
 for(let s of [-1,1]){
 for(let z of [-1.268,1.276]){
 box(color,s*.916,.727,z,.3,.525,1.119,.124)
 box(black,s*.957,.459,z,.261,.57,.938,.13)
 cyl(black,s*.964,.386,z,.385,.274,0,half)
 cyl(silver,s*1.104,.386,z,.253,.018,0,half)
 cyl(trim,s*1.116,.386,z,.19,.02,0,half)
 for(let i=0;i<5;i++)box(silver,s*1.129,.386,z,.012,.43,.037,0,i*Math.PI/5)
 box(black,s*.959,.277,z+.441,.29,.444,.045)
 box(color,s*.96,.135,z+.471,.28,.126,.026)
 }
 box(color,s*.867,1.303,-.718,.083,.101,.94,.02,-.565)
 box(black,s*.871,1.31,.298,.06,.51,.12)
 box(black,s*.956,1.193,-.424,.271,.05,.06)
 box(color,s*1.089,1.228,-.451,.212,.158,.176,.045)
 box(glass,s*1.092,1.23,-.352,.174,.11,.015)
 box(black,s*.638,1.467,1.645,.04,.46,.111,0,.22)
 box(color,s*1.039,1.713,1.68,.037,.234,.424,.016)
 box(0xb20d12,s*.728,.876,2.051,.367,.115,.033,.014)
 box(0xffad39,s*.857,.758,2.05,.11,.067,.027)
 box(silver,s*.679,.758,2.05,.217,.067,.027)
 box(0xff421a,s*.839,.54,2.072,.166,.037,.02)
 box(black,s*.519,.348,2.02,.37,.183,.063,.02)
 cyl(silver,s*.552,.342,2.115,.085,.15,half)
 cyl(black,s*.552,.342,2.194,.067,.01,half)
 box(silver,s*.994,.716,0,.01,.41,.58)
 box(black,s*.988,.51,0,.02,.085,1.61)
 box(0xffefc6,s*.693,.853,-2.015,.407,.21,.08,.03)
 }
 let body=new T.Mesh(mergeGeometries(all),new T.MeshPhongMaterial({vertexColors:true,shininess:28,specular:0x454954}));root.add(body)
 body.castShadow=body.receiveShadow=true
 // Soft sky highlight over the heated rear window
 let reflection=paint(64,128,c=>{
 let g=c.createLinearGradient(0,0,20,128)
 g.addColorStop(0,'#c8ebff97');g.addColorStop(.58,'#6ca3c212');g.addColorStop(.61,'#34567422');g.addColorStop(1,'#93b7d155')
 c.fillStyle=g;c.fillRect(0,0,64,128)
 })
 face(1.56,.72,new T.MeshBasicMaterial({map:reflection,transparent:true,depthWrite:false}),0,1.383,1.477,-.95)

 let plate=paint(256,128,c=>{c.fillStyle='#fff';c.fillRect(0,0,256,128);c.fillStyle='#101d2c';c.textAlign='center';c.font='italic 1000 94px Arial';c.fillText(num,128,86);c.font='bold 24px Arial';c.fillText('C O D Y N',128,117)})
 function face(w,h,mat,x,y,z,rx=0){
 let m=new T.Mesh(new T.PlaneGeometry(w,h),mat);m.position.set(x,y,z);m.rotation.x=rx;root.add(m);return m
 }
 let label=new T.MeshBasicMaterial({map:plate})
 face(.46,.23,label,0,.815,2.055);face(.79,.395,label,0,1.638,.49,-half)
 let brake=new T.MeshBasicMaterial({color:0xff3527}),halo=new T.MeshBasicMaterial({color:0xff1804,transparent:true,map:shadow,opacity:.35,depthWrite:false,blending:T.AdditiveBlending})
 for(let s of [-1,1]){
 face(.31,.048,brake,s*.726,.881,2.072)
 face(.84,.51,halo,s*.726,.88,2.103)
 }
 face(.534,.032,brake,0,1.567,1.237)
 const footprint=face(3.88,6,new T.MeshBasicMaterial({map:shadow,color:0x071429,transparent:true,opacity:.91,depthWrite:false}),-.16,.045,.02,-half)
 const classic=body.material
 const paintHDR=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.27})
 paintHDR.onBeforeCompile=filterShadows
 root.setLighting=(enabled,hdr)=>{
  body.material=hdr?paintHDR:classic
  footprint.material.map=enabled?underCar:shadow
  footprint.position.x=enabled?0:-.16
 }
 // Keep the contact patch parallel to the slope even as the body rolls.
 const roadRotation=new T.Quaternion(),slope=new T.Euler()
 root.alignContact=grade=>{
  roadRotation.setFromEuler(slope.set(grade,0,0))
  footprint.quaternion.copy(root.quaternion).invert().multiply(roadRotation)
  footprint.rotateY(root.rotation.y)
  footprint.rotateX(-half)
 }
 root.lights=on=>{brake.color.set(on?0xffead9:0xff3926);halo.opacity=on?1.2:.32}
 return root
}
