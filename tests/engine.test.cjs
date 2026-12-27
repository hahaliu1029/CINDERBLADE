'use strict'
// node --test tests/engine.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { Game, stages, types, boons, omen, dist } = require('../engine.js')
const { play } = require('./simulate.cjs')
const frame = 1 / 60
function advance(g, seconds, input = {}) {
  const count = Math.round(seconds * 60)
  for (let i = 0; i < count; i++) g.update(frame, input)
}

// Small isolated encounters use the regular spawn, skill and damage interfaces.
// A delayed reinforcement keeps the arena open while timing cooldowns.
function arena(inventory = {}, options = {}) {
  const log = []
  const g = new Game({ seed: 123, ...options, emit: e => log.push(e) })
  Object.assign(g.inventory, inventory)
  g.room()
  g.foes = []
  g.spawn('s', 200, 300, 30)
  g.begin()
  const events = name => log.filter(e => e.name === name)
  return { g, p: g.p, events }
}

test('waiting for first input neither moves enemies nor consumes battle time', () => {
  const g = new Game({ seed: 17 })
  const foes = structuredClone(g.foes)
  advance(g, 15, { aim: .2 })
  assert.equal(g.state, 'ready')
  assert.equal(g.t, 0)
  assert.deepEqual(g.foes, foes)
  g.update(frame, { x: 1 })
  assert.equal(g.state, 'fight')
  assert.ok(g.t > 0)
})

test('death ends all actions, fires once and a new game starts clean', () => {
  const log = []
  const g = new Game({ seed: 7, emit: e => log.push(e) })
  g.update(frame, { y: 1 })
  advance(g, 60)
  assert.equal(g.state, 'dead')
  assert.equal(g.p.hp, 0)
  const before = [g.t,g.kills,g.money,g.p.x,g.p.y,log.length]
  advance(g, 2, {attack:true,dash:true,nova:true,x:1})
  assert.deepEqual([g.t,g.kills,g.money,g.p.x,g.p.y,log.length], before)
  assert.deepEqual(log.filter(e => e.name === 'end').map(e => e.win), [false])
  const reset = new Game({seed:7})
  assert.equal(reset.p.hp, reset.p.maxHp)
  assert.equal(reset.state, 'ready')
  assert.deepEqual([reset.level,reset.money,reset.taken,reset.kills], [0,0,0,0])
  assert.deepEqual(reset.inventory, {})
})

test('attack tap is one strike, holding cycles through three and waiting resets the chain', () => {
  const {g,events} = arena()
  g.update(frame, {slash:true})
  advance(g, 1)
  assert.deepEqual(events('slash').map(e=>e.index),[0])
  advance(g, 1.4, {attack:true})
  assert.deepEqual(events('slash').slice(1,5).map(e=>e.index),[0,1,2,0])
  advance(g, 1)
  g.update(frame,{slash:true})
  advance(g,.4)
  assert.equal(events('slash').at(-1).index,0)
})

test('aimed attack hits forward, deflects an orb, and misses a rear enemy', () => {
  const {g,p,events} = arena()
  const front = g.spawn('s',p.x+125,p.y)
  const back = g.spawn('s',p.x-103,p.y)
  g.bullet({x:p.x+151,y:p.y},Math.PI,280,9,'wisp')
  g.update(frame,{slash:true,aim:0})
  advance(g,.2)
  assert.ok(front.hp<front.maxHp)
  assert.equal(back.hp,back.maxHp)
  assert.equal(events('deflect').length,1)
  assert.equal(g.projectiles.length,0)
  assert.equal(p.hp,p.maxHp)
})

test('an interrupted windup cannot fire a stale attack after dash', () => {
  const {g,events} = arena()
  g.update(frame,{slash:true})
  g.update(frame,{dash:true})
  advance(g,.7)
  assert.equal(events('slash').length,0)
})

test('dash uses one charge per press, respects its cap and refills sequentially', () => {
  const {g,p,events} = arena()
  assert.equal(p.charges,2)
  g.update(frame,{x:1,dash:true})
  assert.equal(p.charges,1)
  const hp=p.hp
  g.hurt(18,0)
  assert.equal(p.hp,hp)
  advance(g,.29)
  g.update(frame,{x:-1,dash:true})
  advance(g,.3)
  g.update(frame,{dash:true})
  assert.equal(p.charges,0)
  assert.equal(events('dash').length,2)
  advance(g,g.dashDelay-.56)
  assert.equal(p.charges,1)
  advance(g,g.dashDelay+.02)
  assert.equal(p.charges,g.maxDash)
  advance(g,3)
  assert.equal(p.charges,g.maxDash)
})

test('nova hits nearby enemies once, clears hostile shots and respects cooldown', () => {
  const {g,p,events} = arena()
  const near=g.spawn('s',p.x+90,p.y)
  const far=g.spawn('s',p.x-465,p.y)
  g.bullet({x:p.x+100,y:p.y},0,200,9,'wisp')
  g.update(frame,{nova:true})
  assert.equal(near.hp,0)
  assert.equal(far.hp,far.maxHp)
  assert.equal(g.projectiles.length,0)
  assert.equal(g.kills,1)
  advance(g,.6)
  g.update(frame,{nova:true})
  assert.equal(events('burst').filter(e=>e.kind==='nova').length,1)
  advance(g,g.novaDelay)
  g.update(frame,{nova:true})
  assert.equal(events('burst').filter(e=>e.kind==='nova').length,2)
})

test('a hit disrupts repeated damage briefly, without making the hero permanently invulnerable', () => {
  const {g,p} = arena()
  const hp = p.hp
  g.hurt(10,0)
  g.hurt(10,0)
  assert.equal(p.hp,hp-10)
  advance(g,1)
  g.hurt(10,0)
  assert.equal(p.hp,hp-20)
  assert.equal(g.taken,20)
})

for(const action of ['dash','nova']){
  test('revive is single-use and '+action+' cannot shorten its protection', () => {
    const {g,p,events}=arena({revive:1})
    g.hurt(p.hp+1,0)
    assert.equal(p.hp,Math.ceil(p.maxHp/2))
    assert.equal(events('revive').length,1)
    advance(g,.15)
    g.update(frame,{[action]:true})
    advance(g,.65)
    g.hurt(10,0)
    assert.equal(p.hp,Math.ceil(p.maxHp/2))
    advance(g,2)
    g.hurt(p.hp,0)
    assert.equal(g.state,'dead')
    assert.equal(events('revive').length,1)
  })
}

test('a lethal enemy projectile cannot be followed by a same-frame lifesteal kill', () => {
  const {g,p,events}=arena({bite:1})
  const foe=g.spawn('s',p.x+225,p.y)
  g.bullet(p,0,10,p.hp,'fire')
  g.bullet(foe,0,10,foe.hp,'blade')
  g.update(frame)
  assert.equal(g.state,'dead')
  assert.equal(p.hp,0)
  assert.equal(g.kills,0)
  assert.equal(events('heal').length,0)
})

test('live players gain appropriate healing from kills, and death explosions can chain', () => {
  const {g,p,events}=arena({soul:2,bite:1})
  g.hurt(25,0)
  for (let x=235;x<=475;x+=120)g.spawn('s',p.x+x,p.y)
  advance(g,.15)
  g.update(frame,{nova:true})
  assert.equal(g.kills,3)
  assert.equal(p.hp,p.maxHp-25+3*3)
  assert.equal(events('burst').filter(e=>e.kind==='soul').length,3)
  advance(g,2)
  assert.equal(g.money,3*types.s.gold)
  assert.equal(events('coin').length,3)
  assert.equal(g.shards.length,0)
})

test('sword waves can pierce two distinct enemies without hitting either twice', () => {
  const {g,p,events} = arena({edge:1})
  g.spawn('s',p.x+300,p.y)
  g.spawn('s',p.x+510,p.y)
  g.update(frame,{slash:true,aim:0})
  advance(g,1)
  assert.equal(events('hit').filter(h=>h.kind==='blade').length,2)
  assert.equal(g.projectiles.length,0)
})

test('the third strike chains lightning to four distinct targets', () => {
  const {g,p,events}=arena({bolt:1})
  for(let i=0;i<4;i++)g.spawn('b',p.x+395,p.y-140+90*i)
  advance(g,.6,{attack:true,aim:Math.PI})
  assert.equal(events('bolt').length,0)
  advance(g,.38,{attack:true,aim:Math.PI})
  const bolts=events('bolt')
  assert.equal(bolts.length,4)
  assert.equal(new Set(bolts.map(b=>b.toX+','+b.toY)).size,4)
})

test('dash perks increase charges and movement, damage once and counter a successful dodge', () => {
  const base=arena()
  const {g,p,events}=arena({wing:1,ghost:1,spark:1})
  assert.equal(p.charges,base.p.charges+1)
  assert.ok(g.dashDelay<base.g.dashDelay)
  advance(g,.3,{x:1})
  advance(base.g,.3,{x:1})
  assert.ok(p.x>base.p.x)
  g.spawn('b',p.x+100,p.y)
  g.update(frame,{x:1,dash:true})
  g.hurt(17,0)
  g.hurt(17,0)
  advance(g,.19)
  assert.deepEqual(events('hit').map(e=>e.kind).sort(),['bolt','ghost'])
  assert.equal(events('evade').length,1)
  assert.equal(p.hp,p.maxHp)
})

test('offense, speed, range, armor and nova perks change their advertised mechanics', () => {
  function sample(inventory,options){
    const {g,p,events}=arena(inventory,options)
    g.spawn('b',p.x+130,p.y)
    advance(g,2.05,{attack:true,aim:0})
    const hit=events('hit')[0]
    return { damage:hit.damage/(hit.crit?2:1), strikes:events('slash').length, r:events('slash')[0].r }
  }
  const ordinary=sample({})
  const boosted=sample({quick:1,sweep:1,fury:1})
  assert.ok(boosted.damage>ordinary.damage)
  assert.ok(boosted.strikes>ordinary.strikes)
  assert.ok(boosted.r>ordinary.r)
  const base=arena()
  const {g,p}=arena({armor:1,nova:1})
  g.hurt(20,0)
  assert.equal(p.hp,p.maxHp-15)
  assert.equal(g.novaDelay,base.g.novaDelay-1.5)
  assert.ok(sample({}, {mode:'blood'}).damage>ordinary.damage)
  assert.equal(arena({}, {mode:'aegis'}).g.novaDelay,base.g.novaDelay+2)
  for(const [mode,profile] of Object.entries(omen))assert.equal(new Game({mode}).p.hp,profile.hp)
})

test('a telegraphed ground strike is harmless until impact and can be walked out of', () => {
  for(const stay of [true,false]){
    const {g,p} = arena()
    g.zone(p,100,.55,12,'fire')
    advance(g,.45,stay?{}:{x:1})
    assert.equal(p.hp,p.maxHp)
    advance(g,.15)
    assert.equal(p.hp,p.maxHp-(stay?12:0))
    assert.equal(g.zones.length,0)
  }
})

test('heal and reroll are only available between levels, charge exactly once and never overdraw', () => {
  const {g,p}=arena()
  g.money=100
  assert.equal(g.buy('heal'),false)
  assert.equal(g.buy('reroll'),false)
  assert.equal(g.choose(0),false)
  g.hurt(75,0)
  g.between()
  const hp=p.hp
  const budget=g.healPrice+g.rerollPrice
  g.money=budget
  assert.equal(g.buy('heal'),true)
  assert.equal(p.hp,hp+32)
  assert.equal(g.money,budget-g.healPrice)
  assert.equal(g.buy('heal'),false)
  const original=g.options.slice(), price=g.rerollPrice
  assert.equal(g.buy('reroll'),true)
  assert.equal(g.money,0)
  assert.ok(g.rerollPrice>price)
  assert.equal(g.options.length,3)
  assert.equal(new Set(g.options.map(o=>o.id)).size,3)
  assert.ok(g.options.every(o=>!original.includes(o)))
  assert.equal(g.buy('reroll'),false)
  assert.equal(g.choose(-1),false)
  const chosen=g.options[1].id
  assert.equal(g.choose(1),true)
  assert.equal(g.rank(chosen),1)
  assert.equal(g.state,'route')
  assert.equal(g.enter(0),true)
  assert.equal(g.state,'ready')
  assert.equal(g.level,1)
  assert.equal(g.choose(1),false)
  assert.equal(g.money,0)
})

test('max health upgrade immediately heals, and full health never wastes money', () => {
  const {g,p}=arena()
  const initial=p.maxHp
  g.between()
  g.money=100
  assert.equal(g.buy('heal'),false)
  assert.equal(g.money,100)
  g.options=[boons.find(b=>b.id==='life')]
  assert.equal(g.choose(0),true)
  assert.equal(p.maxHp,initial+35)
  assert.equal(p.hp,p.maxHp)
})

test('a normal run reaches the last chamber, triggers phase two, and ends in victory exactly once', () => {
  const r=play(1,'active',0,g=>{
    assert.ok(g.p.hp>=0 && g.p.hp<=g.p.maxHp)
    assert.ok(g.p.charges>=0 && g.p.charges<=g.maxDash)
    assert.ok(Number.isFinite(g.p.x) && Number.isFinite(g.p.y))
    assert.ok(g.money>=0)
  })
  assert.equal(r.state,'won')
  assert.deepEqual(r.rooms.map(room=>room.level),stages.map((s,i)=>i))
  assert.equal(r.choices.length,stages.length-1)
  assert.equal(r.events.filter(e=>e.name==='rage').length,1)
  assert.deepEqual(r.events.filter(e=>e.name==='end').map(e=>e.win),[true])
  assert.equal(r.events.filter(e=>e.name==='wave').length,stages.reduce((n,s)=>n+s.waves.length-1,0))
})

test('same seed and keyboard decisions reproduce a full run, harder runs also terminate', () => {
  assert.deepEqual(play(18),play(18))
  for(const seed of [1,12,42,500]){
    const outcome=play(seed,'approach',9)
    assert.ok(['won','dead'].includes(outcome.state))
    if (outcome.state==='dead') assert.equal(outcome.hp,0)
  }
})

for (const elite of [false,true]) {
  test((elite?'elite':'ordinary')+' caster threatens a stationary hero at normal casting distance', () => {
    const {g,p,events}=arena()
    g.spawn('m',p.x+400,p.y,0,elite)
    advance(g,4)
    assert.ok(events('sound').some(e=>e.sound==='cast'))
    assert.ok(p.hp<p.maxHp)
  })
}

test('the crit boon increases critical frequency with double damage on critical hits', () => {
  function sample(rank) {
    const {g,p,events}=arena({star:rank})
    const target=g.spawn('k',p.x-200,p.y)
    for(let i=0;i<256;i++)g.hit(target,1,Math.PI,0,'sword')
    const hits=events('hit')
    for(const hit of hits)assert.equal(hit.damage,hit.crit?2:1)
    return hits.filter(e=>e.crit).length
  }
  assert.ok(sample(1)>sample(0))
})

test('killing the final boss ends the run even with surviving summons, without granting their gold', () => {
  const {g,events}=arena()
  g.level=stages.length-1
  g.room()
  g.begin()
  const boss=g.boss
  g.hit(boss,Math.ceil(boss.hp/2),0,0,'sword')
  advance(g,.7)
  assert.equal(boss.phase,2)
  assert.equal(g.altars,2)
  for(const altar of g.foes.filter(e=>e.type==='a'))g.hit(altar,altar.hp,0,0,'sword')
  assert.equal(g.altars,0)
  g.spawn('s',210,430)
  g.spawn('m',1250,540)
  g.hit(boss,boss.hp,0,0,'sword')
  advance(g,3)
  assert.equal(g.foes.length,0)
  assert.equal(g.state,'won')
  assert.equal(g.kills,1)
  assert.equal(g.money,types.k.gold)
  assert.deepEqual(events('end').map(e=>e.win),[true])
  const t=g.t
  advance(g,2,{attack:true,nova:true})
  assert.equal(g.t,t)
  assert.equal(events('end').length,1)
})

test('a second boon costs gold, excludes the first pick and allows only one extra pick per room',()=>{
  const g=new Game({seed:3})
  g.money=700
  assert.equal(g.buy('extra'),false)
  g.between()
  const price=g.extraPrice
  const options=g.options.slice()
  assert.equal(g.buy('extra'),true)
  assert.equal(g.buy('extra'),false)
  assert.equal(g.money,700-price)
  assert.equal(g.choose(1),true)
  assert.equal(g.state,'choose')
  assert.equal(g.picksLeft,1)
  assert.equal(g.rank(options[1].id),1)
  assert.deepEqual(g.options,[options[0],options[2]])
  assert.equal(g.buy('reroll'),false)
  assert.equal(g.choose(2),false)
  assert.equal(g.choose(1),true)
  assert.equal(g.state,'route')
  assert.equal(g.enter(0),true)
  assert.equal(g.state,'ready')
  assert.equal(g.rank(options[2].id),1)
  g.between()
  assert.ok(g.extraPrice>price)
  g.money=g.extraPrice-1
  assert.equal(g.buy('extra'),false)
  assert.equal(g.picksLeft,1)
})

test('altar shield blocks hits, auto-aim skips the king, last altar restores normal targeting',()=>{
  const g=new Game({seed:821})
  g.level=stages.length-1
  g.room()
  g.begin()
  const king=g.boss
  king.hp=1000
  advance(g,.7)
  assert.equal(king.phase,2)
  assert.equal(g.altars,2)
  assert.equal(g.nearest(king).type,'a')
  const h=king.hp, coins=g.money
  for(const altar of g.foes.filter(e=>e.type==='a')){
    g.hit(king,100,0,1,'sword')
    assert.equal(king.hp,h)
    g.hit(altar,1000,0,1,'sword')
    assert.equal(g.money,coins)
    assert.equal(g.kills,0)
  }
  assert.equal(g.altars,0)
  assert.equal(g.nearest(king),king)
  g.hit(king,100,0,1,'sword')
  assert.ok(king.hp<h)
  advance(g,.7)
  assert.equal(g.altars,0)
})

test('gorgon beam locks its line before release and cannot follow a sidestep',()=>{
  for(const side of [0,1]){
    const {p,g,events}=arena()
    const caster=g.spawn('g',p.x+480,p.y)
    caster.cd=0
    advance(g,.4)
    assert.equal(caster.skill,'beam')
    assert.equal(caster.state,'wind')
    assert.equal(p.maxHp,p.hp)
    advance(g,.88,{y:side})
    assert.equal(events('beam').length,1)
    assert.equal(p.maxHp-p.hp,side?0:caster.power)
  }
})

test('fountain advertises precisely the HP that will be restored, including the last four points',()=>{
  for(const missing of [0,1,4,17,32,33,70]){
    const {g,p}=arena()
    g.between()
    g.money=100
    p.hp=p.maxHp-missing
    const shown=g.healAmount,before=p.hp
    assert.equal(shown,Math.min(missing,32))
    assert.equal(g.buy('heal'),missing>0)
    assert.equal(p.hp-before,shown)
    assert.equal(g.money,missing>0?75:100)
  }
})

test('a full gauge never advises an empty cast, but a deliberate cast can still clear projectiles',()=>{
  const g=new Game({seed:29})
  g.begin()
  g.foes=[]
  g.gain(120)
  assert.ok(g.chargeReady&&!g.ultimateInReach)
  g.update(frame,{ult:true})
  assert.ok(g.p.ult>0)
  assert.ok(!g.chargeReady&&!g.ultimateInReach)
})
test('ultimate callouts wait for a vulnerable enemy in the current weapon’s reach',()=>{
  for(const weapon of ['sword','bow','axe']){
    const g=new Game({seed:29,weapon})
    g.foes=[]
    g.gain(100)
    const foe=g.spawn('s',g.p.x+140,g.p.y)
    assert.equal(g.ultimateInReach,false)
    g.begin()
    foe.state='rise'
    assert.equal(g.ultimateInReach,false)
    foe.state='seek'
    assert.equal(g.ultimateInReach,true)
    foe.x=g.p.x+550
    assert.equal(g.ultimateInReach,weapon==='bow')
    foe.x=g.p.x+(weapon==='sword'?249:242)+foe.r+.01
    assert.equal(g.ultimateInReach,weapon==='bow')
    foe.x-=.02
    assert.equal(g.ultimateInReach,true)
    foe.hp=0
    assert.equal(g.ultimateInReach,false)
    const king=g.spawn('k',g.p.x+133,g.p.y)
    king.state='seek'
    king.hp=Math.floor(king.maxHp/2)
    assert.equal(g.ultimateInReach,false)
    const altar=g.spawn('a',g.p.x+154,g.p.y)
    king.phase=2
    altar.state='rise'
    assert.equal(g.ultimateInReach,false)
    altar.state='seek'
    assert.equal(g.ultimateInReach,true)
    g.p.fury=99
    assert.equal(g.ultimateInReach,false)
  }
})
