const {chromium}=require('playwright-core')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1120,height:660}, reducedMotion:'reduce'})
page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,850))})
await page.route('**/src/components/entrance/Venue.tsx*',async route=>{
 const res=await route.fetch()
 const body=(await res.text()).replace('const aspect = width / height;', 'Object.assign(m,window.fixture);const aspect = width / height;')
 await route.fulfill({response:res,body})
})
await page.goto('http://127.0.0.1:5174/')
await page.waitForSelector('[data-state=idle]',{timeout:30000})
await page.addStyleTag({content:'.sound,.invitation-hint,.scroll-hint{display:none}'})
for(const [width,height] of [[1120,660],[390,844]]){
 await page.setViewportSize({width,height})
 let i=0
 for(const [open,travel] of [[0,0],[.28,0],[.63,.026],[.91,.14],[1,.27],[1,.40],[1,.53],[1,.65],[1,.78],[1,.87],[1,1]]){
 await page.evaluate(([open,travel])=>{window.fixture={open,travel,light:Math.min(1,open*1.3)}},[open,travel])
 await page.waitForTimeout(330)
 await page.screenshot({path:'.vite/check/path'+width+'-'+i+++'.png'})
 }
 console.log('captured',width)
}
}finally{await browser.close()}
})()
