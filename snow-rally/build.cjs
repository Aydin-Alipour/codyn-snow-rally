const fs=require('fs')
let code=require('esbuild').buildSync({entryPoints:['game.js'],bundle:true,write:false,minify:true}).outputFiles[0].text
fs.writeFileSync('../Codyn-Snow-Rally.html',fs.readFileSync('shell.html','utf8').replace('/*game*/',()=>code+'\n/*'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'*/\n'))