// Local HTTP faults only. Deliberately interrupt load-time art and a
// single route, then restore each. Use the real buttons for recovery.
'use strict'
const assert=require('node:assert/strict')
module.exports=async({server,read,call,wait,click,tap,shot,until,size,en})=>{
  const ready='window.g && !document.querySelector("#hud").hidden && g.state==="ready"'
  const {requests,delay,blocked}=server
  const seen=(name,status=200)=>requests.filter(r=>r.name==='art/'+name+'.webp'&&r.status===status).length
  const pick=async i=>{
    await click('[data-click=take'+i+']')
  }
  const fight=async name=>{
    assert.equal(await read('g.stage.art'),name)
    await tap('KeyJ')
    await until("g.state==='fight' && g.t>.07")
    await shot('stream-'+name)
  }
  const end=async()=>{
    await read('g.money=300;g.between()')
    await until("g.state==='choose' && !!document.querySelector('.choose')")
  }
  await until('document.querySelector("#loading.stream span")?.textContent.includes("%")')
  await wait(590)
  await shot('stream-start')
  await until(ready,20000)
  delay.clear()
  const spr=['hero','stride','reaver','archer']
  const rooms=['port','vault','forge','kennel','garden','arena','throne']
  for(const name of [...rooms,...spr,'boss','beast','aftermath','aftermath-bow','aftermath-axe'])assert.equal(seen(name),0,name)
  for(const name of ['duel','wordmark','relics','chamber','eclipse'])assert.ok(seen(name),name)
  const raw=requests.reduce((sum,r)=>sum+r.size,0)
  const art=requests.reduce((sum,r)=>sum+(r.name.startsWith('art/')?r.size:0),0)
  console.log('cold start',requests.length,'requests',raw,'bytes',art,'art bytes')
  assert.ok(art<11000000)
  blocked.add('art/port.webp')
  await fight('chamber')
  await end()
  const before=await read('[g.t,g.p.hp,g.money,g.options.map(b=>b.id),g.bestowed,g.picksLeft]')
  await pick(0)
  await until('document.querySelector(".choose .after")?.textContent.includes("'+(en?'Reconnect':'重连')+'")')
  await shot('stream-reconnect')
  assert.deepEqual(await read('[g.t,g.p.hp,g.money,g.options.map(b=>b.id),g.bestowed,g.picksLeft]'),before)
  assert.ok(seen('port',503)>=2)
  blocked.clear()
  delay.set('art/port.webp',380)
  await pick(1)
  // The player changed their mind while the texture was in flight.
  await click('[data-click=reroll]')
  await wait(620)
  assert.ok(await read("g.state==='choose'&&g.rerolls===1"))
  assert.equal(await read('g.bestowed'),before[4])
  delay.clear()
  delay.set('art/forge.webp',1100)
  await pick(0)
  await until("g.state==='route'")
  await click('[data-click=route0]')
  await fight('port')
  await end()
  const last=await read('g.options[1].id')
  const count=await read('g.rank(g.options[1].id)')
  await pick(0)
  await pick(1)
  await until("g.state==='route'")
  assert.equal(await read('g.rank('+JSON.stringify(last)+')'),count+1)
  delay.clear()
  for(const [i,name] of [[1,'kennel'],[1,'arena']]){
    await click('[data-click=route'+i+']')
    await fight(name)
    await end()
    await pick(0)
    await until("g.state!=='choose'")
  }
  await fight('throne')
  for(const name of [...rooms,'beast','boss'])assert.ok(seen(name),name)
  await tap('Escape')
  // A missing critical file has its own retry action. A machine without
  // WebAssembly needs all the hand-registered character frames.
  await call('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'WebAssembly',{value:undefined})"})
  blocked.add('art/eclipse.webp')
  await call('Page.reload')
  await until('document.querySelector("#loading button")?.hidden===false',20000)
  await shot('stream-retry')
  blocked.clear()
  await click('#loading button')
  await wait(390)
  await until(ready,20000)
  for(const name of spr)assert.ok(seen(name),name)
  assert.equal(await read('typeof window.WebAssembly'),'undefined')
  for(const n of [1,2,3]){
    await tap('Digit'+n)
    await wait(130)
    await shot('painted-'+n)
  }
  await fight('chamber')
  await tap('KeyE')
  await wait(350)
  assert.ok(await read('g.t>.27'))
  for(const name of ['vault','kennel','arena','throne']){
    await end()
    await pick(0)
    await until("g.state!=='choose'")
    if(name!=='throne')await click('[data-click=route1]')
    await fight(name)
    if(name==='kennel'||name==='throne'){
      const sheet=name==='throne'?'boss':'beast'
      assert.equal(seen(sheet),2,'painted opponent loaded once per visit')
      await wait(340)
      await shot('painted-'+name)
    }
  }
  console.log('recovered on the latest card, seven chambers prefetched, five-gate run on painted fallback')
}
