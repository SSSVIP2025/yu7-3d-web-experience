/** Run with playwright-core installed and the dev server serving drift.html. */
const {chromium}=require('playwright-core')
async function test(){
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({viewport:{width:1080,height:680}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.addInitScript(()=>localStorage.setItem('jiaozi-atmosphere','["item",99]'))
    await p.goto(process.env.GAME_URL||'http://localhost:5198/drift.html')
    await p.waitForFunction(()=>window.__GAME_READY__,null,{timeout:90000})
    for(const voice of [0,1,2]){
      await p.locator('#conditions [role=group]').last().locator('button').nth(voice).click()
      await p.waitForFunction(i=>{
        const q=__gameProbe()
        return q.voice===i&&q.audioState==='running'&&q.audioLayers[i]>.1&&q.audioLayers[3]>.015
      },voice,{timeout:8000})
    }
    await p.locator('#start-btn').click()
    await p.keyboard.press('g')
    await p.keyboard.press('h')
    await p.waitForFunction(()=>__gameProbe().cruise&&__gameProbe().speedKmh>5)
    await p.keyboard.press('c')
    await p.keyboard.down('e')
    await p.waitForFunction(()=>__gameProbe().glance>.7&&__gameProbe().cruise)
    await p.keyboard.up('e')
    await p.keyboard.down('Shift')
    await p.waitForFunction(()=>__gameProbe().boosting&&__gameProbe().boostSound>.12)
    await p.keyboard.up('Shift')
    await p.waitForFunction(()=>!__gameProbe().boosting&&__gameProbe().boostSound<.09&&__gameProbe().glance<.05)
    await p.keyboard.down('a')
    await p.waitForFunction(()=>!__gameProbe().assist&&!__gameProbe().cruise)
    await p.keyboard.press('Escape')
    await p.keyboard.up('a')
    await p.locator('#pause-options [role=group]').first().locator('button').last().click()
    const rows=await p.evaluate(async()=>{
      const t=__gameTest,q=__gameProbe
      function check(ok,message){if(!ok)throw new Error(message)}
      check(q().mode==='pause'&&!q().inputs.A&&document.querySelector('#weather').selectedIndex===4,'pause')
      t.resume()
      await t.start()
      t.routePose(.9999,-4,25)
      for(let i=0;i<10;i++)t.step(.05,false)
      check(q().lapsDone===0&&q().progress<.1,'line shortcut')
      t.timeout();t.step(.05,false)
      check(q().mode==='result'&&q().lapsDone===0,'timeout')
      const rows=[]
      for(let weather=0;weather<5;weather++)for(let car=0;car<3;car++){
        document.querySelectorAll('#conditions [role=group]:first-child button')[weather].click()
        document.querySelectorAll('#fleet button')[car].click()
        await t.start()
        document.querySelector('#cruise').click()
        check(q().cruise&&q().model===car&&q().time===360,'reset')
        for(let j=0;j<7800;j++){
          t.step(.05,false)
          if(j%20===0&&q().mode==='result')break
        }
        const v=q()
        check(v.lapsDone===3&&v.mode==='result'&&v.rank>=1&&v.rank<=4,'finish '+JSON.stringify(v))
        rows.push({weather:v.weather,car,collisions:v.collisions,rank:v.rank})
      }
      return rows
    })
    if(errors.length)throw new Error(errors.join('\n'))
    console.table(rows)
    if(rows.some(row=>row.collisions))throw new Error('Collision on the standard grid')
  }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
