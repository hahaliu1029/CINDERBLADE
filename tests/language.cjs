// Exercise the visible button in a real Chrome tab. This deliberately
// reloads the page; no integration test hook is required in the game.
'use strict'
const assert=require('node:assert/strict')
module.exports=async({read,call,click,shot,wait,until,tap,size,target,en})=>{
  const ready='window.g && !document.querySelector("#hud").hidden && g.state==="ready"'
  const options='[Tartarus.challengeCode(g),g.locked,g.daily,g.targetScore,g.p.hp,g.t]'
  async function flip(){
    const start=await read(options)
    en=!en
    await click('#language')
    await wait(210)
    await until(ready+' && window.AshEnglish==='+en,24000)
    assert.equal(await read('document.documentElement.lang'),en?'en':'zh-CN')
    assert.deepEqual(await read(options),start)
    assert.equal(await read('localStorage.getItem("cinderblade.lang")'),en?'en':'zh')
    assert.equal(await read('document.querySelector("#language").innerText'),en?'中':'EN')
    assert.equal(await read('document.querySelector("#language").hidden'),false)
  }
  const geometries=[[1440,810],[1024,768],[704,704],[768,1024],[390,844],[320,568],[430,932],[844,390]]
  async function inspect(kind){
    for(const [w,h] of geometries){
      await size(w,h)
      await wait(80)
      const invalid=await read(`(()=>{
        const errors=[],boxes=[]
        const children=(sel)=>[...document.querySelectorAll(sel)].filter(el=>el.checkVisibility({visibilityProperty:true,opacityProperty:true}))
        const rect=el=>el.getBoundingClientRect()
        const add=(q,key)=>{
          if(q.width<1||q.height<1)return
          const show=q=>[q.left,q.top,q.right,q.bottom].map(Math.round).join()
          if(q.left<-.5||q.right>innerWidth+.5||q.bottom>innerHeight+.5||q.top<-.5)errors.push(key+' clipped '+show(q))
          for(const [r,name] of boxes){
            if(Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>1&&Math.min(q.right,r.right)-Math.max(q.left,r.left)>1)
              errors.push(key+' '+show(q)+' overlays '+name+' '+show(r))
          }
          boxes.push([q,key])
        }
        for(const el of children('.moveHelp,.more button,.abilities button .slot,.bind kbd,.bind span,#loadout,#challengeTools,.stage #location,.tools,#hpText'))add(rect(el),el.id||el.className||el.innerText)
        for(const el of children('#hud button')){
          const q=rect(el)
          if(!el.contains(document.elementFromPoint(q.x+q.width*.5,q.y+q.height*.5)))errors.push('unreachable '+(el.id||el.dataset.arm||el.dataset.action))
        }
        return errors
      })()`)
      const label='lang-'+kind+'-'+(en?'en':'zh')+'-'+w
      if([1440,390,704].includes(w)||invalid.length)await shot(label)
      if(invalid.length)issues.push([label,invalid])
    }
    await size(1440,810)
  }
  const issues=[]
  await tap('Digit3')
  await tap('KeyB')
  assert.ok(await read("g.weapon==='axe' && g.sprint && !g.locked"))
  await flip()
  assert.equal(await read('location.hash'),'')
  await inspect('free')
  await tap('KeyT')
  await click('[data-click=benchmark]')
  assert.equal(await read('g.targetScore'),12731)
  await flip()
  assert.equal(await read('location.hash'),'#run=X100-000000T+12731')
  await inspect('rival')
  await tap('Digit3')
  assert.equal(await read('g.weapon'),'bow')
  await tap('KeyB')
  assert.equal(await read('location.hash'),'')
  await tap('KeyT')
  await click('[data-click=daily]')
  assert.ok(await read('g.daily && g.locked'))
  await flip()
  assert.equal(await read('location.hash'),'#daily')
  await tap('KeyJ')
  await until('g.t>0')
  assert.equal(await read('document.querySelector("#language").hidden'),true)
  const dest=new URL(target)
  dest.search=''
  dest.hash='run=J219-1Z141Z3+999999'
  await call('Page.navigate',{url:dest.href})
  await wait(180)
  await until(ready+' && g.seed===4294967295',24000)
  assert.equal(await read('window.AshEnglish'),en)
  assert.deepEqual(await read('[g.locked,g.heat,g.weapon,g.targetScore]'),[true,9,'axe',999999])
  const withoutPrefs=new URL(target)
  withoutPrefs.search='lang='+(en?'zh':'en')
  withoutPrefs.hash='run=X100-1Z141Z4+1'
  await call('Page.navigate',{url:withoutPrefs.href})
  await wait(180)
  await until(ready+' && !g.locked',24000)
  assert.equal(await read('window.AshEnglish'),!en)
  assert.equal(await read('location.hash'),'')
  if(issues.length)console.log(JSON.stringify(issues))
  assert.deepEqual(issues,[])
  console.log('3 language changes, 16 viewport and focus checks, daily, 6-digit target, saved language, invalid run')
}
