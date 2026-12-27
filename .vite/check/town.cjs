const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const fallback=process.argv.includes('--fallback')
for(const [mode,hour] of [['night',2],['day',11],['golden',18]]){
 const p=await browser.newPage({viewport:{width:1200,height:720},reducedMotion:'reduce',deviceScaleFactor:1.75,timezoneId:'Asia/Colombo'})
 if(fallback)await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args)}})
 p.on('pageerror',e=>console.log(e.message))
 p.on('console',m=>{if(m.type()==='error'&&!fallback)console.log(m.text().slice(0,700))})
 const urls=[]
 p.on('response',r=>{if(r.url().includes('/lanka/'))urls.push([r.status(),r.url().split('/').pop()])})
 await p.addInitScript(h=>{Date.prototype.getHours=()=>h},hour)
 if(!fallback)await p.route('**/src/components/entrance/Venue.tsx*',async route=>{
 const res=await route.fetch()
 const body=(await res.text()).replace('const aspect = width / height;', 'Object.assign(m,window.fixture);const aspect = width / height;').replace('const advance = m.quiet ? 0 :','const advance =')
 assert(body.includes('window.fixture'))
 await route.fulfill({response:res,body})
 })
 await p.goto('http://127.0.0.1:5174')
 await p.waitForSelector('[data-state=idle]',{timeout:30000})
 assert.equal(await p.locator('section').getAttribute('data-fallback'), String(fallback))
 await p.addStyleTag({content:'.sound,.invitation-hint,.scroll-hint{display:none}'})
 if(fallback) {await p.locator('.left').click();await p.waitForSelector('[data-state=inside]')}
 const pose=async (travel,scroll,name)=>{
   if(!fallback)await p.evaluate(([travel,scroll])=>{window.fixture={travel,scroll,open:1,light:1}},[travel,scroll])
   else await p.locator('.aisle').evaluate((e,t)=>e.scrollTop=t*e.scrollHeight,scroll)
   await p.waitForTimeout(950)
   await p.screenshot({path:'.vite/check/'+(fallback?'still-':'')+mode+'-'+name+'.png'})
 }
 for(const [width,height,name] of [[1200,720,'wide'],[390,844,'mobile']]){
 await p.setViewportSize({width,height})
 if(!fallback)await pose(.37,0,'door-'+name)
 await pose(1,0,'invite-'+name)
 await pose(1,1,'end-'+name)
 }
 console.log(mode,urls)
 assert(urls.some(([status,url])=>status===200&&url.startsWith(mode)&&!url.includes('?import')))
 assert(!urls.some(([,url])=>!url.startsWith(mode)&&!url.includes('?import')))
 await p.close()
}
}finally{await browser.close()}
})()
