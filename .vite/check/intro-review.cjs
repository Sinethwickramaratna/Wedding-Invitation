const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    for(const [width,height] of [[390,844],[1280,720],[320,740]]){
      const p=await browser.newPage({viewport:{width,height},hasTouch:width<800,isMobile:width<800,deviceScaleFactor:width<800?2:1})
      p.on('pageerror',e=>console.log(e.message))
      await p.goto('http://127.0.0.1:5174')
      const button=p.getByRole('button',{name:'Skip Intro'})
      await p.waitForSelector('.arrival-art svg')
      await p.waitForTimeout(2200)
      const hit=await button.boundingBox(), pill=await button.locator('span').boundingBox()
      assert(hit.height>=44 && pill.height<40 && pill.width<120)
      console.log(width,hit,pill)
      await p.screenshot({path:'.vite/check/intro-'+width+'.png'})
      if(width<800) await p.touchscreen.tap(hit.x+hit.width/2,hit.y+2)
      else {await p.keyboard.press('Tab');assert(await button.evaluate(e=>document.activeElement===e));await p.keyboard.press('Enter')}
      await p.waitForSelector('.arrival',{state:'detached',timeout:1800})
      await p.waitForSelector('[data-state=idle]',{timeout:25000})
      console.log('Skipped to door',width)
      if(width===390){
        await p.locator('.right').tap()
        await p.waitForSelector('[data-state=inside]',{timeout:25000})
        await p.screenshot({path:'.vite/check/intro-finish.png'})
      }
      await p.close()
    }
  }finally{await browser.close()}
})()
