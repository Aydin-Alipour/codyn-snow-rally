const {chromium}=require('playwright')
;(async()=>{let b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
let p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
const assert=require('node:assert/strict')
const errors=[]
p.on('pageerror',err=>errors.push(err.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await p.goto(require('url').pathToFileURL(require('path').resolve('../Codyn-Snow-Rally.html')).href)
assert.equal(await p.inputValue('#look'),'sequence')
async function switchStyle(opt){
 await p.selectOption('#look',opt)
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 assert.equal(await p.inputValue('#look'),opt)
}
for(const opt of ['bloom','grade']){
 await switchStyle(opt)
 await p.screenshot({path:opt+'-menu.jpg',quality:96})
}
await p.tap('#start')
await p.waitForFunction(()=>parseInt(document.querySelector('#speed').innerText)>3,null,{timeout:60000})
for(let opt of ['rough','normal','noise','paper','ao','hdr','soft','planar','sss','full','particles','volumetric','bloom','motion','grade']){
 await switchStyle(opt)
 console.log(opt,await p.innerText('#speed'))
 await p.screenshot({path:opt+'.jpg',quality:95})
}
assert.deepEqual(errors,[])
}finally{await b.close()}})()
