const fs=require('node:fs'),opentype=require('opentype.js'),woff=require('wawoff2')
;(async()=>{
const assets='src/assets/entrance/'
const paths={}
for(const [name,weight,words] of [['great-vibes',400,'Wedding'],['cormorant-garamond',600,'INVITATION'],['cormorant-garamond',600,'Sithumina & Nethmi']]){
 const folder='.vite/check/node_modules/@fontsource/'+name+'/'
 const raw=await woff.decompress(fs.readFileSync(folder+'files/'+name+'-latin-'+weight+'-normal.woff2'))
 const font=opentype.parse(Uint8Array.from(raw).buffer)
 const glyphs=font.getPaths(words,0,0,100,{letterSpacing:words==='INVITATION'?.23:words==='Wedding'?0:.025})
 paths[words]=glyphs.map(g=>g.toPathData(2)).filter(Boolean)
 console.log(name,paths[words].map(s=>s.length))
}
fs.writeFileSync(assets+'lettering.json',JSON.stringify(paths,null,2))
})()
