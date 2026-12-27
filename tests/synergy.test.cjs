'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {Game,challengeCode,challengeFrom,dailyChallenge,arsenal,omen}=require('../engine.js')

function advance(g,seconds,input={}) {
  for(let i=0;i<Math.round(seconds*60);i++)g.update(1/60,input)
}

// One durable, stationary altar isolates projectile paths and repeat hits.
function range(weapon='sword',distance=110,inventory={},legacy={}) {
  const log=[]
  const g=new Game({seed:2,weapon,emit:e=>log.push(e)})
  Object.assign(g.inventory,inventory)
  Object.assign(g.legacy,legacy)
  g.room()
  g.begin()
  g.foes=[]
  g.pots=[]
  const target=g.spawn('a',g.p.x+distance,g.p.y)
  target.hp=target.maxHp=5000
  const events=name=>log.filter(e=>e.name===name)
  const hits=kind=>events('hit').filter(e=>e.kind===kind)
  return {g,p:g.p,target,events,hits}
}

test('a close forged counter-volley cannot skip the king’s second phase',()=>{
  const g=new Game({seed:1,mode:'blood',weapon:'bow'})
  g.level=4
  Object.assign(g.legacy,{forge:true,arena:true})
  Object.assign(g.inventory,{sweep:2,fury:2,star:1})
  g.room()
  const king=g.boss
  Object.assign(g.p,{x:king.x+68,y:king.y,chain:2,chainTime:.8,counter:1.5})
  king.hp=Math.floor(king.maxHp/2)+5
  g.update(1/60,{slash:true,aim:Math.PI})
  advance(g,.3,{aim:Math.PI})
  assert.equal(g.state,'fight')
  assert.equal(king.phase,2)
  assert.equal(g.altars,2)
  assert.ok(king.hp>=Math.floor(king.maxHp/2))
  const protectedHp=king.hp
  g.hit(king,king.maxHp,0,0,'arrow')
  assert.equal(king.hp,protectedHp)
})

test('forge echo repeats the third slash but only reduces cooldown once',()=>{
  const {g,p,hits,events}=range('sword',119,{echo:1},{forge:true})
  Object.assign(p,{chain:2,chainTime:1,nova:5})
  g.update(1/60,{slash:true})
  advance(g,.4)
  assert.equal(hits('sword').length,2)
  assert.equal(events('slash').filter(s=>s.echo).length,1)
  assert.ok(Math.abs(p.nova-(4-g.t))<.01)
})

test('bow pierces a second target once, and forging changes volleys from 1/3 to 3/5',()=>{
  for (const forge of [false,true])for(const third of [false,true]) {
    const {g,p,target}=range('bow',325,{},{forge})
    const second=g.spawn('a',p.x+520,p.y)
    if(third)Object.assign(p,{chain:2,chainTime:1})
    g.update(1/60,{slash:true,aim:0})
    advance(g,.2,{aim:0})
    assert.equal(g.projectiles.filter(b=>b.kind==='arrow').length,(third?3:1)+(forge?2:0))
    advance(g,.6)
    assert.ok(target.hp<target.maxHp && second.hp<second.maxHp)
    assert.equal(g.combo,2)
  }
})

test('a forged axe hits on the way out and back, but the turn explosion is not a special',()=>{
  const {g,hits,events}=range('axe',360,{mark:1},{forge:true})
  // Outside the axe's flight path but inside its turning blast.
  g.pots.push({pot:true,x:1190,y:595,kind:'green',r:24})
  g.update(1/60,{slash:true,aim:0})
  advance(g,1.2,{aim:0})
  assert.equal(hits('axe').length,2)
  assert.equal(events('burst').length,1)
  assert.equal(hits('soul').length,0)
  assert.equal(events('pot').length,1)
  assert.equal(g.projectiles.length,0)
})

test('vortex clears nearby hostile projectiles and marks enemies for subsequent attacks',()=>{
  const {g,target,hits}=range('axe',210,{mark:1})
  g.bullet(target,0,300,5,'fire')
  g.update(1/60,{nova:true,target})
  assert.equal(g.projectiles.length,0)
  advance(g,.6)
  assert.ok(hits('tide').length>0)
  g.update(1/60,{slash:true})
  advance(g,.5)
  assert.ok(hits('soul').length>0)
})

test('arrow rain hits four times and leaves a temporary slowing effect',()=>{
  const {g,target,events,hits}=range('bow',483)
  g.update(1/60,{nova:true,target})
  advance(g,1.1)
  assert.equal(events('rain').length,4)
  assert.equal(hits('rain').length,4)
  assert.ok(target.slow>0)
  advance(g,.8)
  assert.ok(target.slow<=0)
})

test('single attack burn runs for four half-second ticks then expires',()=>{
  const {g,hits}=range('sword',110,{embers:1})
  g.update(1/60,{slash:true})
  advance(g,.45)
  assert.equal(hits('burn').length,0)
  advance(g,2.8)
  assert.equal(hits('burn').length,4)
  for(const h of hits('burn'))assert.equal(h.damage,h.crit?14:7)
})

test('dash mine remains at the departure point and detonates once after a delay',()=>{
  const {g,p,hits,events}=range('axe',60,{burstStep:1})
  const origin=[p.x,p.y]
  g.update(1/60,{dash:true,x:-1})
  advance(g,.32)
  assert.equal(hits('mine').length,0)
  advance(g,.9)
  const bomb=events('burst').find(e=>e.kind==='mine')
  assert.deepEqual([bomb.x,bomb.y],origin)
  assert.equal(hits('mine').length,1)
})

test('rage boosts fury, heals when casting and never grants a free second ultimate',()=>{
  const {g,p,hits}=range('sword',100,{rage:1})
  p.fury=0
  p.hp=55
  g.gain(50)
  assert.equal(p.fury,72.5)
  g.gain(50)
  assert.equal(p.fury,100)
  g.update(1/60,{ult:true})
  advance(g,2.2,{ult:true})
  assert.equal(g.ults,1)
  assert.equal(p.hp,67)
  assert.equal(hits('ult').length,8)
  assert.equal(p.ult,0)
})

test('the bow ultimate keeps tracking targets for nine strikes',()=>{
  const {g,p,hits,events}=range('bow',500)
  p.fury=100
  g.update(1/60,{ult:true})
  advance(g,2.5)
  assert.equal(events('pillar').length,9)
  assert.equal(hits('solar').length,9)
  assert.equal(p.ult,0)
})

test('four ultimate axes coexist with two orbiters and expire without removing them',()=>{
  const {g,p,hits}=range('axe',125,{orbit:1})
  assert.equal(g.orbiters().length,2)
  p.fury=100
  g.update(1/60,{ult:true})
  assert.equal(g.orbiters().length,6)
  advance(g,5.2,{attack:true,aim:0})
  assert.ok(hits('orbit').length>0)
  assert.ok(hits('axe').length>0)
  assert.equal(g.orbiters().length,2)
})

test('kennel companion pursues foes and continues into the next room',()=>{
  const {g,hits}=range('axe',225,{},{kennel:true})
  assert.ok(g.companion)
  advance(g,1.8)
  assert.ok(hits('pet').length>=1)
  g.between()
  g.choose(0)
  g.enter(0)
  assert.ok(g.companion)
})

test('a garden rescue stacks with a revive boon and each saves the player only once',()=>{
  const {g,p,events}=range('sword',111,{revive:1},{garden:true})
  for(let i=0;i<2;i++) {
    g.hurt(p.hp,0)
    assert.equal(p.hp,Math.ceil(p.maxHp/2))
    advance(g,2.5)
  }
  assert.deepEqual(events('revive').map(e=>!!e.moon),[false,true])
  g.hurt(p.hp,0)
  assert.equal(g.state,'dead')
  assert.equal(events('revive').length,2)
})

test('champion crown increases crit frequency and damage to 2.5 times base',()=>{
  const sample=arena=>{
    const {g,target,hits}=range('sword',110,{},{arena})
    for(let i=0;i<200;i++)g.hit(target,10,0,0,'sword')
    const results=hits('sword').filter(h=>h.crit)
    for(const h of results)assert.equal(h.damage,arena?25:20)
    return results.length
  }
  assert.ok(sample(true)>sample(false))
})

test('red pot warns then damages both sides, while healing and gold pots pay once',()=>{
  const {g,p,target,events}=range('sword',120)
  p.hp=50
  for(const kind of ['green','gold','red']) {
    const pot={kind,pot:true,x:p.x,y:p.y,r:24}
    g.breakPot(pot)
    g.breakPot(pot)
  }
  assert.equal(events('pot').length,3)
  assert.equal(p.hp,68)
  assert.equal(g.money,0)
  advance(g,.5)
  assert.equal(p.hp,68)
  assert.equal(target.hp,target.maxHp)
  advance(g,1.2)
  assert.equal(p.hp,56)
  assert.ok(target.hp<target.maxHp)
  assert.equal(g.money,22)
})

test('new challenges preserve all loadouts and seed extremes, and lock equipment',()=>{
  for(const mode of Object.keys(omen))for(const weapon of arsenal)for(const seed of [0,123,4294967295]) {
    const g=new Game({seed,mode,weapon,heat:9})
    const code=challengeCode(g)
    const config=challengeFrom(code.toLowerCase())
    assert.deepEqual(config,{seed,mode,weapon,heat:9,locked:true})
    const replay=new Game(config)
    assert.equal(replay.equip('sword'),false)
    assert.equal(challengeCode(replay),code)
    assert.deepEqual(replay.foes,g.foes)
  }
  for(const bad of ['','J999-AAAAAAA','J000-ZZZZZZZ','J010--','J200-000000?'])assert.equal(challengeFrom(bad),null)
  const g=new Game({seed:1})
  assert.equal(g.equip('bow'),true)
  assert.equal(g.weapon,'bow')
  g.begin()
  assert.equal(g.equip('axe'),false)
})

test('daily runs use the same local calendar date throughout a day and rotate at midnight',()=>{
  const a=dailyChallenge(new Date(2026,11,31,0,0))
  const b=dailyChallenge(new Date(2026,11,31,23,59,59))
  const c=dailyChallenge(new Date(2027,0,1))
  assert.deepEqual(a,b)
  assert.equal(a.daily,20261231)
  assert.notEqual(a.seed,c.seed)
  assert.notEqual(a.weapon,c.weapon)
  assert.equal(a.locked,true)
})

test('extra combat rolls cannot change the next set of boon offers for a challenge seed',()=>{
  const a=range(), b=range()
  for(let i=0;i<30;i++)a.g.hit(a.target,5,0,0,'sword')
  a.g.between()
  b.g.between()
  assert.deepEqual(a.g.options,b.g.options)
})

test('repeating perfect evades and combos cannot increase challenge points without limit',()=>{
  const {g}=range()
  g.perfects=40
  g.bestCombo=150
  const limit=g.score
  g.perfects=171
  g.bestCombo=1000
  assert.equal(g.score,limit)
})
