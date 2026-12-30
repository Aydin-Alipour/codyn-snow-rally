import * as T from 'three'

// Diffuse irradiance across neighbouring grains in texture space. The
// separable kernel wraps at tile boundaries and runs once at startup.
function diffuse(input,n,stride,step){
 const result=new Uint8Array(input.length)
 const mask=n-1
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=4*(y*n+x)
  const at=d=>4*(stride===1?y*n+((x+d)&mask):((y+d)&mask)*n+x)
  const a=at(-2*step),b=at(-step),c=at(step),d=at(2*step)
  for(let k=0;k<4;k++){
   result[i+k]=(input[a+k]+4*input[b+k]+6*input[i+k]+4*input[c+k]+input[d+k]+8)>>4
  }
 }
 return result
}

// Encode the response to light from +/- U and +/- V. Use the existing
// height-derived normal map so the response follows each ridge and rut.
export function diffusionMap(normalMap,road){
 const {width,data}=normalMap.image,n=width/2
 let samples=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const j=4*(y*n+x)
  let east=0,west=0,north=0,south=0
  for(let k=0;k<4;k++){
   const i=4*((2*y+(k>>1))*width+2*x+(k&1))
   const u=(data[i]/127.5-1)*1.35,v=(data[i+1]/127.5-1)*1.35,w=data[i+2]/127.5-1
   const scale=63.75/Math.sqrt(u*u+v*v+w*w)
   const up=.18*w
   east+=Math.max(0,up+u)*scale
   west+=Math.max(0,up-u)*scale
   north+=Math.max(0,up+v)*scale
   south+=Math.max(0,up-v)*scale
  }
  samples[j]=east;samples[j+1]=west;samples[j+2]=north;samples[j+3]=south
 }
 for(const step of (road?[1]:[1,2])){
  samples=diffuse(diffuse(samples,n,1,step),n,n,step)
 }
 const t=new T.DataTexture(samples,n,n)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.generateMipmaps=true
 t.minFilter=T.LinearMipmapLinearFilter
 t.magFilter=T.LinearFilter
 t.needsUpdate=true
 return t
}

// The stage has one directional light. Its colour already contains the
// shadow test. Only redistribute the diffuse terms, keeping glints sharp.
export function scatterSnow(shader,profile,road){
 shader.uniforms.snowDiffusion={value:profile}
 shader.uniforms.snowDepth={value:road?.68:1}
 shader.fragmentShader='uniform sampler2D snowDiffusion; uniform float snowDepth;\n'+
  shader.fragmentShader.replace('#include <lights_fragment_end>',`
   #include <lights_fragment_end>
   #if NUM_DIR_LIGHTS == 1
    vec3 L=directLight.direction;
    vec2 axis=vec2(dot(tbn[0],L),dot(tbn[1],L));
    vec4 weights=max(vec4(axis.x,-axis.x,axis.y,-axis.y),0.0);
    weights/=max(.001,dot(weights,vec4(1.0)));
    vec4 transfer=texture2D(snowDiffusion,vNormalMapUv);
    float incidence=dot(nonPerturbedNormal,L);
    float diffuseFlux=max(0.0,dot(transfer,weights)+.76*(incidence-.18));
    float loose=snowDepth*smoothstep(.22,.82,texelRoughness.g);
    float forward=pow(max(0.0,dot(-L,geometryViewDir)),6.0);
    float grazing=1.0-smoothstep(.05,.70,dot(normal,geometryViewDir));
    float rim=forward*grazing*texelRoughness.r;
    vec3 sunlight=directLight.color*RECIPROCAL_PI*material.diffuseColor;
    vec3 transmitted=sunlight*(vec3(.86,1.04,1.23)*diffuseFlux+
                              vec3(.34,.44,.55)*rim);
    reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,transmitted,.86*loose);
    reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.94,1.06,1.15),loose);
   #endif
  `)
}

// The small snow caps have no heightfield. Approximate their thin edges
// with wrapped diffuse lighting and a view-dependent forward lobe.
export function scatterCaps(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
  #include <lights_fragment_end>
  #if NUM_DIR_LIGHTS == 1
   float wrap=max(0.,(dot(normal,directLight.direction)+.45)/1.45);
   float rim=pow(max(0.,dot(-directLight.direction,geometryViewDir)),6.)*
             (1.-max(0.,dot(normal,geometryViewDir)));
   vec3 through=(wrap+.38*rim)*directLight.color*RECIPROCAL_PI*
                material.diffuseColor*vec3(.85,1.04,1.23);
   reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,through,.8);
  #endif
 `)
}
