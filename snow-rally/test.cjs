const {chromium}=require('playwright')
;(async()=>{let b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{for(let m of [true,false]){
let p=await b.newPage({viewport:m?{width:390,height:844}:{width:1120,height:662},hasTouch:m,isMobile:m})
p.on('pageerror',console.log);p.on('console',e=>console.log(e.text().slice(0,200)))
await p.goto(require('url').pathToFileURL(require('path').resolve('../Codyn-Snow-Rally.html')).href)
await p.waitForTimeout(650)
await p.screenshot({path:m?'m.jpg':'d.jpg',quality:92})
if(m){await p.tap('#start');await p.waitForFunction(()=>parseInt(document.querySelector('#speed').innerText)>1,null,{timeout:25000});await p.tap('#r');await p.screenshot({path:'race.jpg'});await p.tap('#pause');console.log(await p.innerText('#panel'));await p.tap('#resume')}
await p.close()
}}finally{await b.close()}})()