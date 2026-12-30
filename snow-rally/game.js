import {volumetricLight} from './volumetric.js'
import * as T from 'three'
import {scene,X,Y,yaw,updateWorld,shadow,setLook} from './world.js'
import {car} from './car.js'
import {snowParticles} from './particles.js'
const $=id=>document.getElementById(id),clamp=T.MathUtils.clamp
let lastDraw,renderer
try{renderer=new T.WebGLRenderer({canvas:$('view'),antialias:devicePixelRatio<1.6,powerPreference:'high-performance',alpha:false})}
catch(e){$('intro').innerText='Please enable WebGL 2 to play';throw e}
scene.background=scene.fog.color
let cam=new T.PerspectiveCamera(54,1,.12,1150),quality=0,ratio=1.5,wide
function resize(){
 let w=innerWidth,h=innerHeight
 wide=w/h>=1.2;cam.aspect=w/h;cam.fov=wide?46:clamp(54+( .47-w/h)*83,51,73);cam.updateProjectionMatrix()
 let scale=Math.min(devicePixelRatio,quality==1?.88:quality==2?2:ratio,Math.sqrt((quality==2?3300000:quality==1?650000:1700000)/(w*h)))
 renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);if(lastDraw)lastDraw(0)
}
onresize=resize;resize()
const snowFX=snowParticles(scene,cam,renderer,X,Y,yaw)
const renderLight=volumetricLight(renderer,scene,cam)
let detailedSnow=false,volumetric=false,bloom=false,motion=false,grade=false
$('quality').onclick=()=>{quality=(quality+1)%3;$('quality').textContent=['AUTO','ECO','HIGH'][quality];resize()}
const stages=Array.from($('look').options).slice(1)
let activeLook,stage=-1
function updateSequence(){
 const auto=$('look').value==='sequence'
 const index=Math.min(stages.length-1,Math.floor((elapsed+.00001)/1.5))
 $('effect').hidden=!auto||mode!=='race'||elapsed>=24
 if(!auto||mode!=='race'||stage===index)return
 stage=index
 applyLook(stages[index].value)
 $('fxNo').textContent=String(index+1).padStart(2,'0')
 $('fxName').textContent=stages[index].text
}
function changeLook(){
 const choice=$('look').value
 document.body.classList.toggle('sequence',choice==='sequence')
 stage=-1
 if(choice==='sequence'&&mode==='race')updateSequence()
 else applyLook(choice==='sequence'?'full':choice)
 if(choice!=='sequence')$('effect').hidden=true
 $('look').blur()
}
function applyLook(look){
 activeLook=look
 setLook(look,renderer)
 grade=look==='grade'||look==='full'
 motion=look==='motion'||grade
 bloom=look==='bloom'||motion
 volumetric=look==='volumetric'||bloom
 detailedSnow=look==='particles'||volumetric
 const hdr=detailedSnow||['hdr','soft','planar','sss'].includes(look)
 const ao=look==='ao'||hdr
 player.setLighting(ao,hdr)
 for(const b of bots)b.obj.setLighting(ao,hdr)
 document.body.classList.toggle('paper',look!='full')
}
let player=car(0xff6309,27,shadow),bots=[0x1474ee,0xf5f2e9,0x10956f].map((c,i)=>({obj:car(c,[19,46,83][i],shadow)}))
scene.add(player,...bots.map(b=>b.obj))
$('look').onchange=changeLook
let s,v,x,dx,turn,elapsed,count,mode,hit,place,follow,sideCam,keys={},touch={},best=0
changeLook()
try{best=Number(localStorage.codynFrost)||0}catch{}
let audio,gain,motor,filter,wind,enabled=true
function initAudio(){
 if(!enabled||!window.AudioContext)return
 if(audio){audio.resume();return}
 audio=new AudioContext();gain=audio.createGain();gain.gain.value=0;gain.connect(audio.destination)
 filter=audio.createBiquadFilter();filter.frequency.value=310;filter.connect(gain)
 motor=[1,1.017,.5].map(rate=>{let o=audio.createOscillator();o.type='sawtooth';o.connect(filter);o.start();return o})
 let b=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),d=b.getChannelData(0)
 for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
 let src=audio.createBufferSource(),f=audio.createBiquadFilter();wind=audio.createGain();f.frequency.value=1400;src.buffer=b;src.loop=true;src.connect(f);f.connect(wind);wind.connect(gain);src.start()
}
$('sound').onclick=()=>{enabled=!enabled;$('waves').setAttribute('d',enabled?'M16 8Q20 12 16 16M19 5Q26 12 19 19':'M16 9L22 15M22 9L16 15');initAudio()}
function sound(){
 if(!audio)return
 let t=audio.currentTime
 gain.gain.setTargetAtTime(enabled&&(mode=='race'||mode=='count')?.042:0,t,.04)
 let rpm=43+v*1.52+v%12*3
 motor.forEach((o,i)=>o.frequency.setTargetAtTime(rpm*[1,1.017,.5][i],t,.08))
 wind.gain.value=v/24+Math.abs(dx)*.16+hit*4;filter.frequency.value=180+v*5
}
const spray=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:shadow,transparent:true,opacity:.48,depthWrite:false,color:0xf4faff}),210)
spray.frustumCulled=false;scene.add(spray)
let flakes=[],dummy=new T.Object3D(),snowP=new Float32Array(1500)
for(let i=0;i<snowP.length;i++)snowP[i]=Math.random()*50-25
let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(snowP,3))
let falling=new T.Points(g,new T.PointsMaterial({color:0xffffff,size:.066,map:shadow,transparent:true,depthWrite:false,opacity:.87}));scene.add(falling)
const trackGeo=new T.BufferGeometry(),marks=new Float32Array(2*80*6*3)
trackGeo.setAttribute('position',new T.BufferAttribute(marks,3))
let tracks=new T.Mesh(trackGeo,new T.MeshBasicMaterial({color:0x577093,transparent:true,opacity:.39,depthWrite:false,side:T.DoubleSide})),trail=[]
tracks.frustumCulled=false;scene.add(tracks)
function trails(){
 let z=s-1.6
 if(trail.length&&z-trail[0].s>6)trail.length=0
 if(!trail.length||z-trail[0].s>.38){
 let f=Math.floor(z/2)*2,t=(z-f)/2
 trail.unshift({s:z,x:X(f)*(1-t)+X(f+2)*t+x+.04*dx,y:Y(f)*(1-t)+Y(f+2)*t+.023})
 if(trail.length>80)trail.pop()
 }
 let n=0
 for(let i=1;i<trail.length&&i<32;i++)for(let side of [-.95,.95]){
 let a=trail[i-1],b=trail[i]
 for(let k of [0,1,2,2,1,3]){
 let p=k<2?a:b;marks[n++]=p.x+side+(k%2?-.135:.135);marks[n++]=p.y;marks[n++]=-p.s
 }
 }
 trackGeo.setDrawRange(0,n/3);trackGeo.attributes.position.needsUpdate=true
}
function particles(dt){
 trails()
 snowFX.configure(detailedSnow,quality===1||quality===0&&ratio<=1)
 spray.visible=!detailedSnow
 if(detailedSnow){
  falling.visible=false
  flakes.length=0
  snowFX.draw(mode==='race'?0:dt)
  return
 }
 falling.position.set(X(s),Y(s)+5,-s);falling.visible=quality!=1
 for(let i=1;i<snowP.length;i+=3){snowP[i]-=dt*1.85;if(snowP[i]<-10)snowP[i]+=31}
 g.attributes.position.needsUpdate=true
 if(v>3&&mode=='race')for(let a of [{s,x},...bots]){
 if(Math.abs(a.s-s)>48)continue
 for(let side of [-1,1]){
 let z=a.s-1.94
 flakes.push({x:X(z)+a.x+side*.94,y:Y(z)+.17,z:-z,u:side*(Math.random()*2+.36),rise:Math.random()*2.2,age:0})
 }
 }
 flakes=flakes.filter(p=>(p.age+=dt)<.52&&p.z<-s+7).slice(-210)
 spray.count=flakes.length
 flakes.forEach((p,i)=>{
 let t=p.age
 dummy.position.set(p.x+t*p.u,p.y+t*p.rise,p.z+t*2);dummy.quaternion.copy(cam.quaternion);dummy.scale.setScalar((.36+t*3.4)*(1-t/.52));dummy.updateMatrix();spray.setMatrixAt(i,dummy.matrix)
 })
 spray.instanceMatrix.needsUpdate=true
}
function reset(){
 snowFX.reset()
 brake=false;s=v=x=dx=turn=elapsed=hit=sideCam=0;count=3;place=4;follow=yaw(2);flakes=[];trail=[]
 bots.forEach((b,i)=>Object.assign(b,{s:13+i*11,x:[-2.36,2.4,-1.7][i],v:0}))
}
function state(m){
 mode=m;keys={};touch={};document.querySelectorAll('.pressed').forEach(e=>e.classList.remove('pressed'))
 let menu=m=='menu',paused=m=='pause',end=m=='finish'
 for(let id of ['intro','foot','brand','quality'])$(id).hidden=!menu
 for(let id of ['hud','pedals','pause'])$(id).hidden=menu||paused||end
 $('panel').hidden=!paused&&!end;$('call').hidden=paused||end
 $('title').textContent=paused?'PAUSED':'P'+place+' / 4'
 $('resume').hidden=end;$('restart').className=end?'go':'';$('restart').textContent=end?'RACE AGAIN':'RESTART'
 $('result').textContent=paused?'FROST LAKE   /   3.2 KM':end?format(elapsed)+'   •   BEST  '+format(best):''
}
const format=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')
function start(){reset();stage=-1;state('count');initAudio()}
let previous
function pause(){if(mode=='race'||mode=='count'){previous=mode;state('pause')}else if(mode=='pause')state(previous)}
$('start').onclick=$('restart').onclick=start;$('resume').onclick=$('pause').onclick=pause
if(!navigator.maxTouchPoints)$('hint').textContent='←  →   STEER     /     SPACE   BRAKE'
for(let id of ['l','r','brake']){
 let el=$(id)
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);touch[id]=true;el.classList.add('pressed')}
 el.onpointerup=el.onlostpointercapture=el.onpointercancel=()=>{touch[id]=false;el.classList.remove('pressed')}
}
onkeydown=e=>{
 if(e.target===$('look'))return
 if(['Space','ArrowLeft','ArrowRight','ArrowDown','Enter'].includes(e.code))e.preventDefault()
 if(e.repeat)return
 if((mode=='menu'||mode=='finish')&&['Space','Enter'].includes(e.code)){start();return}
 if(e.code=='Escape'||e.code=='KeyP')pause()
 keys[e.code]=true
}
onkeyup=e=>keys[e.code]=false
onblur=()=>{if(mode=='race'||mode=='count')pause()}
document.onvisibilitychange=()=>{if(document.hidden)onblur()}
let brake=false
function tick(dt){
 if(mode=='count'){count-=dt;if(count<=0)mode='race';return}
 if(mode!='race')return
 elapsed+=dt;hit=Math.max(0,hit-dt)
 brake=touch.brake||keys.Space||keys.ArrowDown||keys.KeyS
 let dir=Number(!!(touch.r||keys.ArrowRight||keys.KeyD))-Number(!!(touch.l||keys.ArrowLeft||keys.KeyA))
 turn+=(dir-turn)*(1-Math.exp(-dt*9))
 let curve=(yaw(s+5)-yaw(s-5))*.1
 let off=Math.abs(x)>5
 v=clamp(v+dt*(brake?-20:off? -Math.max(0,v-18)*2+1:10.6-v*.204),0,51)
 dx+=dt*(turn*Math.min(36,v*2)+curve*v*v*.51-dx*(brake?1.98:3.38))
 if(v<2)dx*=Math.exp(-dt*8)
 x+=dx*dt
 if(Math.abs(x)>5.89){x=Math.sign(x)*5.88;dx*=-.38;v*=.84;hit=.21}
 s+=dt*v/Math.hypot(1,(X(s+1)-X(s-1))/2)
 bots.forEach((b,i)=>{
 let target=[37,41.4,45.8][i]+2*Math.sin(b.s*.027+i)-Math.abs(yaw(b.s+20)-yaw(b.s))*12
 b.v+=clamp(target-b.v,-8*dt,(7.7+i*.41)*dt)
 b.s+=dt*b.v*Math.cos(yaw(b.s))
 let line=[-2.6,2.7,-.45][i]+Math.sin(b.s*.023+i)*1.23
 if(Math.abs(s-b.s)<6&&Math.abs(line-x)<2.35)line=clamp(x+(b.x>x?2.55:-2.55),-4.6,4.6)
 b.x+=clamp(line-b.x,-dt*3,dt*3)
 if(Math.abs(b.s-s)<3.88&&Math.abs(x-b.x)<2.05){
 let side=x>b.x?1:-1
 if(b.s>s&&v>b.v&&b.s-s>3){v=b.v*.89;s=b.s-3.89;hit=.27}
 else {dx=side*4;b.x=clamp(x-side*2.08,-5,5)}
 }
 })
 place=1+bots.filter(b=>b.s>s).length
 snowFX.advance(dt,s,x,v,dx,brake,hit,bots)
 if(s>=3200){
 if(!best||elapsed<best){best=elapsed;try{localStorage.codynFrost=best}catch{}}
 state('finish')
 }
}
function pose(obj,u,offset,drift=0){
 obj.position.set(X(u)+offset,Y(u)+.025,-u)
 const grade=Math.atan((Y(u+2)-Y(u-2))/4)
 obj.rotation.set(grade*Math.cos(yaw(u)),yaw(u)-drift,drift*.13,'YXZ')
 obj.alignContact(grade)
}
function draw(dt){
 updateSequence()
 let menu=mode=='menu'
 pose(player,s,x,dx*.026+turn*.069);player.lights(brake||hit>.1)
 for(let b of bots){pose(b.obj,b.s,b.x);b.obj.visible=b.s>s-2&&b.s<s+170}
 follow+=(yaw(s+2)-follow)*(1-Math.exp(-dt*7))
 sideCam+=(x-sideCam)*(1-Math.exp(-dt*9))
 let dist=(wide?8.82:10.22)+v*.014
 const lakeside=detailedSnow||['planar','sss'].includes(activeLook)
 let angle=follow+(menu&&wide?(lakeside?-.38:.32):0)
 cam.position.set(X(s)+.74*x+.26*sideCam+Math.sin(angle)*dist,Y(s)+(wide?2.82:3.3)+hit*Math.random()*.32,-s+Math.cos(angle)*dist)
 cam.rotation.set(-.14+player.rotation.x*.88,angle,turn*.016,'YXZ')
 cam.setViewOffset(innerWidth,innerHeight,menu&&wide?-innerWidth*.174:0,0,innerWidth,innerHeight)
 const low=quality==1||quality==0&&ratio<=1
 updateWorld(s,cam,low,mode==='race'||mode==='finish')
 particles(dt)
 tracks.visible=activeLook==='full'
 falling.visible=falling.visible&&activeLook!=='paper'
 $('rank').textContent='P'+place;$('progress').style.width=s/32+'%';$('time').textContent=format(elapsed)
 let km=Math.round(v*3.6)
 if($('speed').dataset.km!=km){$('speed').dataset.km=km;$('speed').innerHTML=km+'<span> KM/H</span>'}
 $('call').textContent=mode=='count'?Math.ceil(count):mode!='race'?'':elapsed<.82?'GO!':hit>0?'!':Math.abs(x)>5?'DEEP SNOW':s>3060?'':Math.abs(yaw(s+34)-yaw(s))>.34?(yaw(s+34)>yaw(s)?'❮❮':'❯❯'):''
 if(volumetric)renderLight(low,bloom,motion&&mode==='race'?v:0,turn,grade,player)
 else renderer.render(scene,cam)
}
reset();state('menu');lastDraw=draw
let last=0,avg=16,frames=0
function frame(t){
 let ms=t-last;last=t;let dt=Math.min(.1,ms*.001)
 if(mode!='pause'&&mode!='finish'){
 for(let a=dt;a>0;a-=1/100)tick(Math.min(.01,a))
 draw(dt)
 if(quality==0&&ms>0&&ms<1500){
 avg=avg*.91+Math.min(ms,95)*.09
 if(++frames>(avg>36?18:90)){frames=0;let next=clamp(ratio+(avg>23?-.25:avg<17.5?.125:0),.75,1.75);if(next!=ratio){ratio=next;resize()}}
 }
 }
 sound();requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

