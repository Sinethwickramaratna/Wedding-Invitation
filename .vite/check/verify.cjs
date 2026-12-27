const {chromium}=require('playwright-core')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
for(const fallback of [false,true]){
 const p=await browser.newPage({hasTouch:true,reducedMotion:'reduce',viewport:{width:360,height:800}})
 if(fallback)await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args)}})
 p.on('pageerror',e=>console.log('page error',e.message))
 await p.route('**/src/App.tsx*',async route=>{const res=await route.fetch();const body=(await res.text()).replace(/(EntranceScene, \{)/,'$1 onEnterComplete:()=>window.completed=(window.completed||0)+1,');await route.fulfill({response:res,body})})
 await p.goto('http://127.0.0.1:5174/')
 await p.waitForSelector('[data-state=idle]',{timeout:30000})
 console.log('fallback',await p.locator('section').getAttribute('data-fallback'))
 for(const [width,height] of [[360,800],[430,932],[768,1024],[1366,768],[1920,1080],[2560,1440],[390,844]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(320)
 const box=await p.locator('.right').boundingBox()
 console.log(width,Math.round(box.x+box.width/2),Math.round(box.y+box.height/2))
 }
 if(fallback)await p.screenshot({path:'.vite/check/fallback.png'})
 await p.touchscreen.tap(210,470);await p.touchscreen.tap(210,470);console.log('after',await p.locator('section').getAttribute('data-state'))
 await p.waitForSelector('[data-state=inside]',{timeout:20000})
 console.log('inside',await p.evaluate(()=>window.completed))
 await p.close()
}
}finally{await browser.close()}
})()
