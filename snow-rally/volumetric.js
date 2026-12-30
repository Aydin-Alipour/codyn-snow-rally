import * as T from 'three'

// Integrate light in the air between the camera and the first opaque surface.
// The local shadow atlas resolves nearby casters. Sky visibility along the
// projected sun direction extends the shafts through the distant treeline.
export function volumetricLight(renderer,scene,cam){
 const sun=scene.children.find(o=>o.isDirectionalLight)
 const frame=new T.WebGLRenderTarget(1,1,{
  colorSpace:T.SRGBColorSpace,depthTexture:new T.DepthTexture(1,1)
 })
 const light=new T.WebGLRenderTarget(1,1,{depthBuffer:false,format:T.RedFormat})
 const size=new T.Vector2(),direction=new T.Vector3(),source=new T.Vector3()
 const uniforms={
  depthTex:{value:frame.depthTexture},shadowTex:{value:null},
  sceneTex:{value:frame.texture},lightTex:{value:light.texture},
  invProj:{value:cam.projectionMatrixInverse},world:{value:cam.matrixWorld},
  atlas:{value:sun.shadow.matrix},sunDir:{value:direction},sunUV:{value:source},
  nearFar:{value:new T.Vector2(cam.near,cam.far)},steps:{value:16},
  speed:{value:0},steer:{value:0},gradeOn:{value:false},taps:{value:7},
  viewToCar:{value:new T.Matrix4()},aspect:{value:1}
 }
 const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const geometry=new T.PlaneGeometry(2,2)
 function pass(fragmentShader){
  const quad=new T.Mesh(geometry,new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,
   vertexShader:`
    uniform mat4 invProj,world;
    varying vec2 coord;
    varying vec3 ray;
    void main(){
     coord=uv;
     ray=mat3(world)*(invProj*vec4(position.xy,1.,1.)).xyz;
     gl_Position=vec4(position.xy,0.,1.);
    }`,fragmentShader
  }))
  quad.frustumCulled=false
  return quad
 }
 const integrate=pass(`
  #include <packing>
  uniform sampler2D depthTex,shadowTex;
  uniform mat4 world,atlas;
  uniform vec2 nearFar;
  uniform vec3 sunDir,sunUV;
  uniform int steps;
  varying vec2 coord;
  varying vec3 ray;
  void main(){
   float depth=texture2D(depthTex,coord).r;
   float distanceZ=nearFar.x*nearFar.y/mix(nearFar.y,nearFar.x,depth);
   float path=min(distanceZ*length(ray),60.);
   vec3 dir=normalize(ray);
   vec3 origin=(atlas*world[3]).xyz;
   vec3 delta=mat3(atlas)*dir*path;
   float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   float exposure=0.,sky=0.;
   for(int i=0;i<steps;i++){
    float t=(float(i)+jitter)/float(steps);
    vec3 p=origin+t*delta;
    vec3 edge=min(p,1.-p);
    float fade=smoothstep(0.,.1,min(edge.x,min(edge.y,edge.z)));
    float blocker=unpackRGBAToDepth(texture2D(shadowTex,p.xy));
    exposure+=fade*step(p.z,blocker);
    vec2 uv=mix(coord,sunUV.xy,t*.88);
    vec2 border=min(uv,1.-uv);
    sky+=smoothstep(0.,.08,min(border.x,border.y))*step(.99998,texture2D(depthTex,uv).r);
   }
   float phase=1./(1.+14.*max(0.,1.-dot(dir,sunDir)));
   float scatter=(.17*exposure+.49*sky)*phase*phase/float(steps);
   scatter*=1.-.67*step(.99998,depth);
   gl_FragColor=vec4(scatter,0.,0.,1.);
  }`)
 // Reuse the scene and shaft buffers, including on turns facing away from the sun.
 const levels=Array.from({length:3},()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false}))
 Object.assign(uniforms,{
  facing:{value:true},bloomOn:{value:false},pixel:{value:new T.Vector2()},
  inputTex:{value:null},smallGlow:{value:levels[1].texture},wideGlow:{value:null}
 })
 const lighting=`
  uniform sampler2D sceneTex,lightTex,depthTex;
  uniform bool facing;
  uniform vec2 nearFar;
  varying vec2 coord;
  vec3 illuminate(vec2 uv,vec3 base){
   if(!facing)return base;
   float depth=texture2D(depthTex,uv).r;
   float z=nearFar.x*nearFar.y/mix(nearFar.y,nearFar.x,depth);
   float amount=texture2D(lightTex,uv).r*smoothstep(3.,40.,z);
   vec3 glow=vec3(1.,.764,.432)*amount;
   return base+glow*(1.-base*.92);
  }`
 const highlights=pass(lighting+`
  uniform vec2 pixel;
  vec3 bright(vec2 uv){
   vec3 c=illuminate(uv,texture2D(sceneTex,uv).rgb);
   float white=smoothstep(.72,1.,dot(c,vec3(.213,.715,.072)));
   float lamp=smoothstep(.64,.99,c.r-1.6*c.g);
   return c*max(white,lamp);
  }
  void main(){
   vec2 d=pixel*.25;
   gl_FragColor=vec4(.25*(bright(coord+d)+bright(coord-d)
     +bright(coord+vec2(d.x,-d.y))+bright(coord+vec2(-d.x,d.y))),1.);
  }`)
 const blur=pass(`
  varying vec2 coord;
  uniform vec2 pixel;
  uniform sampler2D inputTex;
  void main(){
   vec2 d=pixel*.62;
   vec3 c=texture2D(inputTex,coord).rgb*4.;
   c+=texture2D(inputTex,coord+d).rgb+texture2D(inputTex,coord-d).rgb;
   c+=texture2D(inputTex,coord+vec2(d.x,-d.y)).rgb+texture2D(inputTex,coord+vec2(-d.x,d.y)).rgb;
   gl_FragColor=vec4(c*.125,1.);
  }`)
 const composite=pass(lighting+`
  uniform bool bloomOn,gradeOn;
  uniform mat4 viewToCar,invProj;
  uniform float speed,steer,aspect;
  uniform int taps;
  uniform sampler2D smallGlow,wideGlow;
  vec3 movingScene(){
   vec3 base=texture2D(sceneTex,coord).rgb;
   if(speed<2.)return base;
   float depth=texture2D(depthTex,coord).r;
   float z=nearFar.x*nearFar.y/mix(nearFar.y,nearFar.x,depth);
   // Protect the chase car in its own coordinate system, including in a slide.
   vec3 rayVS=(invProj*vec4(coord*2.-1.,1.,1.)).xyz;
   vec3 p=abs((viewToCar*vec4(rayVS*z,1.)).xyz);
   if(p.x<1.17 && p.y<1.9 && p.z<2.32)return base;
   vec2 radial=coord-vec2(.5,.64);
   float edge=smoothstep(.08,.47,length(radial*vec2(aspect,1.)));
   vec2 span=(radial+vec2(.105*steer/aspect,0.))*edge*speed*min(.0018,.024/z);
   if(dot(span,span)<.000001)return base;
   vec3 sum=base;
   for(int i=1;i<taps;i++){
    float t=float((i+1)/2)/float(taps-1);
    sum+=textureLod(sceneTex,coord+span*(i%2==0?t:-t),0.).rgb;
   }
   return sum/float(taps);
  }
  vec3 winterGrade(vec3 c){
   c=clamp(c,0.,1.);
   float luma=dot(c,vec3(.213,.715,.072));
   vec3 tint=mix(vec3(.82,.99,1.11),vec3(1.055,1.015,.95),smoothstep(.15,.88,luma));
   vec3 curve=mix(c,smoothstep(vec3(0.),vec3(1.),c),.25);
   return clamp(curve*tint+vec3(.003,.007,.014)*(1.-luma),0.,1.);
  }
  void main(){
   vec3 color=illuminate(coord,movingScene());
   if(bloomOn){
    vec3 halo=mix(texture2D(smallGlow,coord).rgb,texture2D(wideGlow,coord).rgb,.57);
    color+=halo*.46*(1.-color);
   }
   if(gradeOn)color=winterGrade(color);
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
  }`)
 return function render(low,bloom,speed,steer,grade,player){
  direction.subVectors(sun.position,sun.target.position).normalize()
  cam.updateMatrixWorld()
  const facing=source.copy(direction).transformDirection(cam.matrixWorldInverse).z<-.01
  if(!facing&&!bloom){
   renderer.render(scene,cam)
   return
  }
  const samples=low||devicePixelRatio>=1.6?0:4
  if(frame.samples!==samples){
   frame.dispose()
   frame.samples=samples
  }
  renderer.getDrawingBufferSize(size)
  frame.setSize(size.x,size.y)
  const scale=low?5:3
  light.setSize(Math.ceil(size.x/scale),Math.ceil(size.y/scale))
  renderer.setRenderTarget(frame)
  renderer.render(scene,cam)
  uniforms.speed.value=speed
  uniforms.steer.value=steer
  uniforms.gradeOn.value=grade
  uniforms.taps.value=low?3:7
  uniforms.aspect.value=cam.aspect
  if(speed>=2)uniforms.viewToCar.value.copy(player.matrixWorld).invert().multiply(cam.matrixWorld)
  uniforms.facing.value=facing
  uniforms.bloomOn.value=bloom
  if(facing){
   source.copy(cam.position).addScaledVector(direction,100).project(cam).multiplyScalar(.5).addScalar(.5)
   uniforms.shadowTex.value=sun.shadow.map.texture
   uniforms.steps.value=low?8:20
   renderer.setRenderTarget(light)
   renderer.render(integrate,screen)
  }
  if(bloom){
   const count=low?2:3
   for(let i=0;i<count;i++){
    const target=levels[i],factor=(low?4:3)*(1<<i)
    target.setSize(Math.ceil(size.x/factor),Math.ceil(size.y/factor))
    uniforms.pixel.value.set(1/target.width,1/target.height)
    if(i)uniforms.inputTex.value=levels[i-1].texture
    renderer.setRenderTarget(target)
    renderer.render(i?blur:highlights,screen)
   }
   uniforms.wideGlow.value=levels[count-1].texture
  }
  renderer.setRenderTarget(null)
  renderer.render(composite,screen)
 }
}


