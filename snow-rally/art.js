import * as T from 'three'
// Preserve the original stage layout independently of the sky generator.
let seed=1842744689
export const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
export function paint(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
function line(c,x,y,u,v,col,size){
 c.strokeStyle=col;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
export function pine(k){return paint(384,896,(c,w,h)=>{
 c.lineCap='round'
 line(c,192,50,192,892,'#473d3a',13)
 line(c,197,70,197,890,'#b99f89',4)
 for(let j=112;j>=0;j--){
 let d=j/112,x=192+rand()*7-3,y=14+d*765,sign=j%2?1:-1
 let len=sign*(6+Math.pow(d,.73)*(122+18*k))*(.34+rand()*.78),droop=(.4+rand()*.4)*Math.abs(len)+6
 let dark=rand()<.46
 for(let f=0;f<2;f++)for(let i=0;i<30;i++){
 let a=i/30,u=x+len*a,v=y+droop*(a*1.6-.62*a*a)-f*7
 let size=(1-a*.78)*(11+34*d)*(.38+rand())
 let col=f?(dark?'#809cb5':sign>0?'#fff5e3':'#dbe6f2'):(dark?'#0c262e':'#254147')
 if(f&&rand()<.14)continue
 line(c,u,v,u+size*sign*(.1+rand()),v+size*(f?rand()*.66-.25:rand()+.25),col,(f?3:4)+size*.15)
 if(!f)for(let b=0;b<4;b++)line(c,u,v,u+rand()*size*sign,v+rand()*size*1.4,col,1.3)
 if(f&&!dark)line(c,u,v-3,u+size*sign*.48,v-5+rand()*7,'#ffffff',2.4)
 }
 }
})}
export function snow(road){return paint(1024,1024,(c,w,h)=>{
 c.fillStyle=road?'#cedbe7':'#f3f7ff';c.fillRect(0,0,w,h)
 if(road){
 for(let x of [180,330,430,576,678,822]){
 let g=c.createLinearGradient(x-64,0,x+64,0)
 g.addColorStop(0,'#8196b900');g.addColorStop(.5,'#8196b970');g.addColorStop(1,'#8196b900');c.fillStyle=g;c.fillRect(x-64,0,128,h)
 for(let i=0;i<300;i++){
 let u=x+(rand()-.5)*95,y=rand()*h
 line(c,u,y,u,y+rand()*170,rand()<.5?'#516c8e20':'#ffffff44',rand()*4)
 }
 for(let y=0;y<h;y+=8)line(c,x-9,y,x+9,y+3,'#62809c44',2)
 }
 for(let i=0;i<12000;i++){
 let x=Math.pow(rand(),3)*144,y=rand()*h
 if(rand()<.5)x=w-x
 line(c,x,y,x,y+rand()*34,rand()<.65?'#ffffff56':'#798fb429',rand()*6)
 }
 }
 let im=c.getImageData(0,0,w,h)
 for(let i=0;i<im.data.length;i+=4){let a=(rand()-.5)*38;for(let j=0;j<3;j++)im.data[i+j]+=a}
 c.putImageData(im,0,0)
})}
export function shade(){return paint(128,128,c=>{
 let g=c.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.5,'#ffffffb0');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128)
})}
