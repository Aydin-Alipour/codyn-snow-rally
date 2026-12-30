import * as T from 'three'
import {paint} from './art.js'

// Horizon angles in eight directions approximate the occluded fraction of
// the hemisphere. Wrap the height samples so the snow tiles seamlessly.
export function snowVisibility(h,size,width,length,rgba){
 const mask=size-1
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const centre=h[y*size+x]
  let blocked=0
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dy)continue
   let rise=0
   for(let r=2;r<=32;r*=2){
    const sample=h[((y+dy*r)&mask)*size+((x+dx*r)&mask)]
    rise=Math.max(rise,(sample-centre-.002)/r)
   }
   const run2=(dx*dx*width*width+dy*dy*length*length)/(size*size)
   blocked+=rise*rise/(rise*rise+run2)
  }
  rgba[4*((size-1-y)*size+x)]=Math.round(255*Math.max(.35,1-blocked*.22))
 }
}

// Single-channel track atlas at four samples per metre. Every 128 m strip
// includes both end rows, so neighbouring road meshes agree at the join.
const span=128,scale=4,half=16,w=2*half*scale+1,h=span*scale+1,cols=8
const atlasWidth=w*cols,atlasHeight=h*4
const bytes=new Uint8Array(atlasWidth*atlasHeight).fill(255)
const rowOffset=new Int32Array(28*h)
for(let i=0;i<rowOffset.length;i++){
 const tile=Math.floor(i/h)
 rowOffset[i]=(tile%cols)*w+(Math.floor(tile/cols)*h+i%h)*atlasWidth
}
export const contactMap=new T.DataTexture(bytes,atlasWidth,atlasHeight,T.RedFormat)
contactMap.minFilter=contactMap.magFilter=T.LinearFilter
contactMap.needsUpdate=true
export function contactUV(uv,start,s,x){
 const row=rowOffset[(start/span+1)*h+(s-start)*scale]
 uv.push((row%atlasWidth+(T.MathUtils.clamp(x,-half,half)+half)*scale+.5)/atlasWidth,
         (Math.floor(row/atlasWidth)+.5)/atlasHeight)
}

// Accumulate a soft footprint for each nearby occluder in world space.
export function bakeContacts(centreline,forest,stones,poles){
 function stamp(x,s,radius,amount){
  if(Math.abs(x-centreline(s))>half+radius)return
  const from=Math.max(0,Math.ceil((s+span-radius)*scale))
  const to=Math.min(28*(h-1),Math.floor((s+span+radius)*scale))
  for(let k=from;k<=to;k++){
   const z=k/scale-span,u=(x-centreline(z)+half)*scale
   const dz=(z-s)/radius
   const tile=Math.min(27,Math.floor(k/(h-1)))
   const row=tile+k
   const end=Math.min(w-2,Math.floor(u+radius*scale))
   for(let j=Math.max(1,Math.ceil(u-radius*scale));j<=end;j++){
    const dx=(j-u)/(radius*scale)
    const edge=1-dx*dx-dz*dz
    if(edge<=0)continue
    const index=rowOffset[row]+j
    const fade=Math.min(1,j/8,(w-1-j)/8)
    bytes[index]=Math.max(14,Math.round(bytes[index]*(1-amount*edge*edge*fade)))
    if(tile>0&&k===tile*(h-1))bytes[rowOffset[row-1]+j]=bytes[index]
   }
  }
 }
 for(const [x, ,z,r] of stones)stamp(x,-z,r*1.72+.35,.94)
 for(const [x, ,z] of poles)stamp(x,-z,.58,.82)
 for(const layer of [forest[0],forest[2]])for(const [x, ,z, ,height] of layer){
  stamp(x,-z,1.15,.84)
  stamp(x,-z,1.6+height*.19,.39)
 }
}

// Local-space approximation of the light blocked by the chassis and tyres.
// Reuse the car's existing ground quad rather than adding a render pass.
export const underCar=paint(128,192,(c,w,h)=>{
 const image=c.createImageData(w,h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=Math.abs((x+.5)/w-.5)*3.88,v=Math.abs((y+.5)/h-.5)*6
  const d2=Math.max(0,u-.84)**2+Math.max(0,v-1.72)**2
  const body=.87*Math.exp(-d2/.19)+.12*Math.exp(-d2/.48)
  const tyre=Math.exp(-((u-.97)**2/.052+(v-1.27)**2/.107))
  const k=(y*w+x)*4
  image.data[k]=image.data[k+1]=image.data[k+2]=255
  image.data[k+3]=255*(1-(1-body)*(1-tyre))
 }
 c.putImageData(image,0,0)
})
