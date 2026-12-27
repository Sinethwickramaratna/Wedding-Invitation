const {chromium}=require('playwright-core')
const fs=require('fs')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1056,height:594}, reducedMotion:'reduce'})
page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,360))})
await page.route('**/src/components/entrance/Venue.tsx*',async route=>{
 const res=await route.fetch()
 let body=(await res.text()).replace('travel = m.travel;', 'travel = window.walk ?? m.travel;')
 .replace(/const approach = m.quiet .*?;/, 'const approach = window.stage ?? 0;')
 .replace('title.update(camera, travel, scroll, t);',`title.root.visible=false;
 window.pv = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements`)
 await route.fulfill({response:res,body})
})
await page.goto('http://127.0.0.1:5174/')
await page.waitForSelector('[data-state=idle]',{timeout:30000})
await page.locator('.right').focus()
await page.keyboard.press('Enter')
await page.waitForSelector('[data-state=inside]')
await page.addStyleTag({content:'.sound,.invitation-hint,.scroll-hint,.entrance:after{display:none}'})
for(const [width,height] of [[1056,594],[390,844]]){
 await page.setViewportSize({width,height})
 const matrices=[]
 for(const [walk,stage] of [[.26,0],[.38,0],[.53,0],[.71,0],[.84,0],[1,0],[1,.13],[1,.25],[1,.4]]){
 await page.evaluate(([w,s])=>{window.walk=w;window.stage=s},[walk,stage])
 await page.waitForTimeout(410)
 await page.screenshot({path:'.vite/check/g'+width+'-'+matrices.length+'.png'})
 matrices.push(await page.evaluate(()=>window.pv))
 }
 fs.writeFileSync('.vite/check/g'+width+'.json',JSON.stringify(matrices))
 console.log(width,matrices.map(p=>Math.round(p[15]*100)))
}
}finally{await browser.close()}
})()
