// Use only keyboard edges and real menu buttons. Capture combat with the
// presentation clock (including held frames), distinct from the rule tests.
'use strict'
const assert=require('node:assert/strict')
const guide=require('./crowns/guide.cjs')
module.exports=async({read,call,click,tap,key,shot,wait,until})=>{
  const choice=process.argv[4]||'bow'
  const weapon=['sword','bow','axe'].indexOf(choice)
  if(weapon<0)throw Error('Expected bow, sword or axe')
  const logic=!!process.env.LOGIC_ONLY
  const config=JSON.stringify(process.env.CROWN_PARAMS?JSON.parse(process.env.CROWN_PARAMS):{})
  const normal=process.env.MOTION==='full'
  await read('cadence.logic='+logic+';cadence.install();cadence.advance(2)')
  if(!normal){
    await tap('Escape')
    await wait(320)
    if(!await read('matchMedia("(prefers-reduced-motion:reduce)").matches'))await click('[data-click=shake]')
    await wait(320)
    await click('[data-click=resume]')
  }
  assert.equal(await read('cadence.motion'),normal,'Unexpected effects mode in the renderer')
  if(choice==='bow'){
    await tap('KeyT')
    await wait(350)
    await click('[data-click=benchmark]')
  }else{
    await tap('KeyB')
    await tap('Digit'+(weapon+1))
  }
  assert.deepEqual(await read('[g.weapon,g.sprint,g.t]'),[choice,true,0])
  await read(`window.control=(${guide.toString()})(${config})
    window.nextAction=function(prev,step){
      for(let n=0;n<36;n++){
        if(step||n)cadence.advance(1)
        if(g.state==='won'||g.state==='dead')return g.state
        const act=control(g)
        if(g.state==='choose'||prev!==act)return act
      }
      return prev
    }`)
  let prior='',step=false,ticks=0
  const keys=async next=>{
    for(const c of prior)if(!next.includes(c))await key('Key'+c,false)
    for(const c of next)if(!prior.includes(c))await key('Key'+c,true)
    prior=next
  }
  for(;ticks<3000;ticks++){
    const op=await read('nextAction('+JSON.stringify(prior)+','+step+')')
    if(op==='won'||op==='dead')break
    if(op==='extra'||op.startsWith('take')){
      await keys('')
      await wait(235)
      const data=await read('[g.kills,g.t.toFixed(2),g.taken,g.bestCombo,g.options.map(o=>o.id),g.demoSplit]')
      console.log('draft',op,JSON.stringify(data))
      await shot('draft-'+data[0]+'-'+op+'-'+data[4].length)
      await click('[data-click='+op+']')
      step=false
    }else{
      assert.match(op,/^[AWSDJEQK]*$/)
      await keys(op)
      step=true
    }
  }
  await keys('')
  await wait(650)
  const result=await read(`({state:g.state,code:Tartarus.invitationCode(g),seconds:g.t.toFixed(2),
    taken:g.taken,kills:g.kills,combo:g.bestCombo,perfect:g.perfects,crowns:g.crowns.count,
    frames:cadence.stats.length,held:cadence.stats.filter(a=>a.freeze).length,
    disturbed:cadence.stats.filter(a=>a.freeze&&a.count>0).length})`)
  console.log('RACE',JSON.stringify(result),logic?'input only':'rendered',normal?'full FX':'reduced FX')
  await shot('honours-'+choice)
  if(result.state==='won'){
    await click('[data-click=poster]')
    await wait(310)
    await shot('emblem-'+choice)
  }
  assert.ok(ticks<3000)
  assert.equal(result.disturbed,0)
  assert.equal(result.kills,100)
  if(!process.env.CROWN_PARAMS){
    assert.equal(result.state,'won')
    assert.equal(result.crowns,3)
    if(normal&&choice==='bow'){
      assert.deepEqual([result.code,result.seconds,result.taken,result.combo,result.perfect],
        ['X100-000000T+12954','44.41',0,210,13])
    }
  }
}
