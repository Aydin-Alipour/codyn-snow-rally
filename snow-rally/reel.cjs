const fs=require('fs'),{chromium}=require('playwright'),assert=require('node:assert/strict')
const code=require('esbuild').buildSync({stdin:{resolveDir:process.cwd(),contents:fs.readFileSync('game.js','utf8').replace(/requestAnimationFrame\(frame\)/g,'void 0')+`
const out=document.createElement('canvas'),ctx=out.getContext('2d')
out.width=720;out.height=1280
quality=2;resize();reset();s=305;v=35;follow=yaw(s);state('race')
bots.forEach((b,i)=>{b.s=s+26+17*i;b.v=37+3*i})
window.capture=n=>{
 if(n)for(let k=0;k<5;k++){
  const delta=-x*3-dx*1.45-(yaw(s+5)-yaw(s-5))*.051*v*v
  keys.ArrowRight=delta>1;keys.ArrowLeft=delta< -1
  tick(1/120)
 }
 draw(1/24)
 ctx.drawImage(renderer.domElement,0,0,720,1280)
 let title=$('fxName').textContent.toUpperCase()
 ctx.save();ctx.translate(360,220);ctx.transform(1,0,-.09,1,0,0)
 ctx.font='900 38px Arial'
 let scale=Math.min(1,515/ctx.measureText(title).width)
 ctx.scale(scale,scale)
 const w=ctx.measureText(title).width+114
 ctx.fillStyle='#0a1c36ee';ctx.fillRect(-w/2,-38,w,76)
 ctx.fillStyle='#ff641d';ctx.fillRect(-w/2,-38,9,76)
 ctx.fillStyle='#ff9245';ctx.fillText($('fxNo').textContent,-w/2+24,14)
 ctx.fillStyle='white';ctx.fillText(title,-w/2+87,14)
 ctx.restore()
 return [stage,activeLook,Math.round(s),out.toDataURL('image/jpeg',.955).split(',')[1]]
}
`},bundle:true,minify:true,write:false}).outputFiles[0].text
;(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:720,height:1280}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await p.setContent(fs.readFileSync('shell.html','utf8').replace('/*game*/',()=>code))
await p.waitForTimeout(500)
fs.mkdirSync('reel-frames',{recursive:true})
for(let n=0;n<576;n++){
 const [index,look,s,data]=await p.evaluate(n=>window.capture(n),n)
 assert.equal(index,Math.min(14,Math.floor(n/36)))
 if(n%36===0)console.log(n,look,s)
 fs.writeFileSync('reel-frames/'+String(n).padStart(4,'0')+'.jpg',Buffer.from(data,'base64'))
 if(n===10)await p.screenshot({path:'sequence.png'})
 assert.deepEqual(errors,[])
}
}finally{await browser.close()}})()
