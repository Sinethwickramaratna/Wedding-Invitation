const {chromium}=require('playwright-core')
const fs=require('fs')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:1.5})
p.on('pageerror',e=>console.log(e.message))
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,500))})
await p.goto('http://127.0.0.1:5174')
await p.waitForSelector('.arrival')
const cdp=await p.context().newCDPSession(p)
const frames=[]
cdp.on('Page.screencastFrame',async frame=>{
 await cdp.send('Page.screencastFrameAck',{sessionId:frame.sessionId}).catch(()=>{})
 frames.push(frame.data)
})
await p.evaluate(()=>{
 window.samples={canvases:new Set(),size:new Set(),fallback:false,states:new Set()}
 const record=()=>{
 const entry=document.querySelector('.entrance')
 const canvas=entry?.querySelector('canvas')
 if(canvas)window.samples.canvases.add(canvas)
 if(entry){
 window.samples.states.add(entry.dataset.state)
 if(entry.querySelector('.still'))window.samples.fallback=true
 if(canvas&&entry.dataset.state!=='loading')window.samples.size.add(canvas.width+'x'+canvas.height)
 }
 requestAnimationFrame(record)
 }
 record()
})
await cdp.send('Page.startScreencast',{format:'jpeg',quality:72,maxWidth:170,maxHeight:320,everyNthFrame:2})
await p.waitForSelector('[data-state=idle]',{timeout:35000})
await p.waitForTimeout(1600)
const start=frames.length
await p.touchscreen.tap(210,470)
await p.waitForSelector('[data-state=inside]',{timeout:65000})
await p.waitForTimeout(1200)
await p.mouse.move(180,440)
await p.mouse.wheel(0,900)
await p.waitForTimeout(1700)
await cdp.send('Page.stopScreencast')
fs.writeFileSync('.vite/check/sequence.json',JSON.stringify({frames,start}))
console.log(start,frames.length,await p.evaluate(()=>({canvases:samples.canvases.size,size:[...samples.size],fallback:samples.fallback,states:[...samples.states],scroll:document.querySelector('.aisle').scrollTop})))
}finally{await browser.close()}
})()
