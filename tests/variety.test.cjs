'use strict'
// node --test tests/*.test.cjs
const test=require('node:test')
const assert=require('node:assert/strict')
const {Game}=require('../engine.js')
const {play,itinerary,weapons,routes}=require('./simulate.cjs')

function advance(g,seconds,input={}) {
  for(let i=0;i<Math.round(seconds*60);i++)g.update(1/60,input)
}

// Route fixtures bypass earlier battles via their normal settlement function.
// The end-to-end cases below play every battle without touching simulation state.
function fork() {
  const g=new Game({seed:1001})
  g.between()
  assert.equal(g.choose(0),true)
  assert.equal(g.state,'route')
  return g
}

function chamber(...choices) {
  const g=fork()
  for(const branch of choices) {
    if(g.state==='ready') {
      g.between()
      while(g.state==='choose')assert.equal(g.choose(0),true)
    }
    assert.equal(g.state,'route')
    g.enter(branch)
    assert.equal(g.state,'ready')
  }
  return g
}

test('route selection is locked until all picks are made and rejects invalid branches',()=>{
  const g=new Game({seed:12})
  g.money=500
  g.between()
  assert.equal(g.buy('extra'),true)
  assert.equal(g.choose(0),true)
  g.enter(1)
  assert.equal(g.state,'choose')
  assert.equal(g.choose(0),true)
  assert.equal(g.state,'route')
  const hp=g.p.hp
  for(const bad of [-1,2,1.5]) {
    g.enter(bad,true)
    assert.equal(g.state,'route')
    assert.equal(g.p.hp,hp)
  }
  assert.equal(g.choose(0),false)
  assert.equal(g.buy('heal'),false)
  g.enter(1)
  assert.equal(g.stage.art,'vault')
  assert.equal(g.p.hp,hp)
  g.enter(0,true)
  assert.equal(g.stage.art,'vault')
  assert.equal(g.p.hp,hp)
})

test('a wager must leave at least one HP, including at the exact price boundary',()=>{
  for(const hp of [1,18,19,65]) {
    const g=fork()
    g.p.hp=hp
    g.enter(0,true)
    assert.equal(g.state,hp>18?'ready':'route')
    assert.equal(g.p.hp,hp>18?hp-18:hp)
    if(hp<=18) {
      g.enter(0)
      assert.equal(g.state,'ready')
      assert.equal(g.p.hp,hp)
    }
  }
})

test('a successful wager and a purchased pick stack, then expire before the next reward',()=>{
  const g=fork()
  g.enter(0,true)
  g.between()
  assert.equal(g.picksLeft,2)
  g.money=500
  const before=g.bestowed
  assert.equal(g.buy('extra'),true)
  assert.equal(g.picksLeft,3)
  assert.equal(g.buy('extra'),false)
  const ids=g.options.map(b=>b.id)
  assert.equal(new Set(ids).size,3)
  for(let i=0;i<3;i++) {
    assert.equal(g.options.length,3-i)
    assert.equal(g.choose(0),true)
    assert.ok(g.rank(ids[i])>=1)
    assert.equal(g.state,i===2?'route':'choose')
  }
  assert.equal(g.bestowed,before+3)
  g.enter(1)
  g.between()
  assert.equal(g.picksLeft,1)
})

test('both sides of each fork start with their own objectives and breakable pots',()=>{
  const port=chamber(0)
  assert.equal(port.seals.length,3)
  assert.ok(port.seals.every(s=>!s.lit))
  const vault=chamber(1)
  assert.equal(vault.foes.filter(e=>e.type==='v').length,1)
  const forge=chamber(0,0), kennel=chamber(0,1)
  assert.equal(forge.foes.filter(e=>e.type==='a').length,3)
  assert.equal(kennel.foes.filter(e=>e.type==='h').length,1)
  const garden=chamber(0,1,0), arena=chamber(1,0,1)
  assert.equal(arena.foes.filter(e=>e.elite).length,2)
  const rooms=[port,vault,forge,kennel,garden,arena]
  assert.deepEqual(rooms.map(g=>g.stage.art),['port','vault','forge','kennel','garden','arena'])
  for(const g of rooms)assert.ok(g.pots.length>0)
})

test('port requires standing at each seal and keeps partial charge when walking away',()=>{
  const g=chamber(0)
  const seal=g.seals[0]
  g.foes=[]
  g.begin()
  advance(g,.2)
  assert.equal(g.state,'fight')
  const {x,y}=g.p
  Object.assign(g.p,{x:seal.x,y:seal.y})
  advance(g,1.2)
  assert.equal(seal.lit,false)
  Object.assign(g.p,{x,y})
  advance(g,.5)
  assert.equal(seal.lit,false)
  Object.assign(g.p,{x:seal.x,y:seal.y})
  advance(g,1)
  assert.equal(seal.lit,true)
  assert.equal(g.state,'fight')
  const maxHp=g.p.maxHp
  for(const s of g.seals.slice(1)){
    Object.assign(g.p,{x:s.x,y:s.y})
    advance(g,2.2)
  }
  advance(g,2)
  assert.equal(g.state,'choose')
  assert.equal(g.p.maxHp,maxHp+22)
})

test('the garden completes by survival at 22 seconds and does not require eliminating the last foe',()=>{
  const g=chamber(0,0,0)
  g.p.invul=26
  g.begin()
  advance(g,21.9)
  assert.equal(g.state,'fight')
  assert.ok(g.foes.some(e=>e.hp>0))
  advance(g,2)
  assert.equal(g.state,'choose')
})

for(const weapon of weapons) {
  test(weapon+' requires full fury and consumes charge when the ultimate starts',()=>{
    const g=new Game({seed:32,weapon})
    assert.equal(g.weapon,weapon)
    g.p.fury=99
    g.update(1/60,{ult:true})
    assert.equal(g.p.fury,99)
    g.p.fury=100
    g.update(1/60,{ult:true})
    assert.ok(g.p.fury>=0 && g.p.fury<100)
    g.update(1/60,{ult:true})
    assert.ok(g.p.fury>=0 && g.p.fury<100)
  })
  for(const route of routes) {
    test(weapon+' / '+route+' resolves the full itinerary with normal controls',()=>{
      const tried=[]
      for(const seed of [1,2,3,4,5,6]) {
        const r=play(seed,'active',0,null,{weapon,route,extra:true})
        assert.equal(r.stalled,null)
        assert.equal(r.weapon,weapon)
        assert.equal(r.events.filter(e=>e.name==='end').length,1)
        assert.deepEqual(r.rooms.map(room=>room.art),itinerary(route).slice(0,r.rooms.length))
        tried.push([r.seed,r.state,r.level,r.hp])
        if (r.state==='dead') {
          assert.equal(r.hp,0)
          continue
        }
        assert.equal(r.state,'won')
        assert.equal(r.forks,3)
        assert.equal(r.rooms.length,5)
        assert.equal(r.choices.length,4+r.purchases)
        assert.deepEqual(r.rewards,itinerary(route).slice(1,4))
        assert.ok(r.ultimates>0)
        assert.equal(r.events.filter(e=>e.name==='ultimate').length,r.ultimates)
        if(route[0]==='0')assert.equal(r.rooms[1].seals,3)
        if(route[1]==='0')assert.equal(r.events.filter(e=>e.name==='core').length,3)
        if(route[2]==='0')assert.ok(r.rooms[3].time>=22)
        return
      }
      assert.fail('No successful run in the deterministic sample '+JSON.stringify(tried))
    })
  }
}

test('vault rewards decrease after twelve seconds, stop at forty, and ignore surviving guards',()=>{
  for(const [time,bounty] of [[11.5,120],[12.5,112],[25,40]]) {
    const g=chamber(1)
    g.begin()
    g.stageTime=time
    assert.ok(g.foes.length>1)
    const money=g.money
    const beetle=g.hunt
    g.hit(beetle,beetle.hp,0,0,'sword')
    advance(g,1.25)
    assert.equal(g.state,'choose')
    assert.equal(g.money-money,bounty)
    assert.equal(g.kills,1)
  }
})

test('the last arena champion enrages and reinforcements cannot prolong a won duel',()=>{
  const g=chamber(1,1,1)
  g.begin()
  const [first,last]=g.guard
  const power=last.power
  g.hit(first,first.hp,0,0,'sword')
  advance(g,.1)
  assert.equal(g.state,'fight')
  assert.ok(last.power>power)
  assert.ok(g.foes.some(e=>e.minion))
  g.hit(last,last.hp,0,0,'sword')
  advance(g,1.25)
  assert.equal(g.state,'choose')
  assert.equal(g.kills,2)
  assert.ok(g.legacy.arena)
  g.choose(0)
  assert.equal(g.stage.art,'throne')
  assert.equal(g.state,'ready')
  assert.equal(g.paths.length,0)
})

test('an actual wagered run pays out each pact, includes shop purchases and reaches the throne',()=>{
  const r=play(1,'active',0,null,{weapon:'bow',route:'100',wager:true,extra:true})
  assert.equal(r.state,'won')
  assert.equal(r.wagers,3)
  assert.ok(r.purchases>0)
  assert.equal(r.choices.length,4+r.wagers+r.purchases)
  assert.ok(r.rooms.some(room=>room.picks===3))
  assert.equal(r.rooms.at(-1).picks,0)
})

test('wagers escalate by Heat only on consecutive gates and never pay the last HP',()=>{
  for(const heat of [0,1,3,9]){
    for(const skip of [true,false]){
      const g=fork()
      g.heat=heat
      let price=18
      for(let step=0;step<3;step++){
        assert.equal(g.wagerCost,price)
        const route=g.route.slice(),count=g.pacts
        g.p.hp=price
        assert.equal(g.enter(1,true),false)
        assert.deepEqual(g.route,route)
        assert.equal(g.pacts,count)
        assert.equal(g.wagerCost,price)
        const bet=!(step===1&&skip)
        g.p.hp=price+1
        assert.equal(g.enter(1,bet),true)
        assert.equal(g.p.hp,bet?1:price+1)
        assert.equal(g.pacts,count+Number(bet))
        g.between()
        while(g.state==='choose')assert.ok(g.choose(0))
        price=bet?price+8+heat*2:18
      }
    }
  }
})
test('collecting the whole offer respects the shop, remaining cards, bonds and room transitions',()=>{
  function draft(seed,step){
    const g=new Game({seed})
    for(let i=0;i<step;i++){
      g.between()
      assert.equal(g.takeAll(),false)
      assert.ok(g.choose(0))
      assert.ok(g.enter(1,i===step-1))
    }
    g.between()
    assert.equal(g.takeAll(),false,'cannot take an unpaid card')
    g.money=800
    assert.equal(g.buy('extra'),true)
    assert.equal(g.canTakeAll,true)
    assert.equal(g.buy('reroll'),true)
    return g
  }
  const view=g=>[g.state,g.level,g.p.hp,g.p.maxHp,g.bestowed,g.inventory,g.links,g.extraPicks,g.money,g.options.map(b=>b.id)]
  for(const partial of [true,false])for(const step of [1,2,3])for(let seed=1;seed<=30;seed++){
    const a=draft(seed,step),b=draft(seed,step)
    if(partial)for(const g of [a,b])assert.ok(g.choose(1))
    assert.ok(a.takeAll())
    assert.equal(a.takeAll(),false)
    assert.equal(a.state,step===3?'ready':'route')
    while(b.state==='choose')assert.ok(b.choose(0))
    assert.deepEqual(view(a),view(b))
  }
})

test('the pre-purchase bond preview counts distinct cards and clears once claimed',()=>{
  const g=fork()
  g.enter(1,true)
  g.between()
  g.inventory={}
  g.links={}
  g.money=1000
  const {boons}=require('../engine.js')
  g.options=['wing','ghost','edge'].map(id=>boons.find(b=>b.id===id))
  assert.deepEqual(g.offerLinks.map(u=>u.id),['thunder'])
  g.inventory.edge=1
  assert.ok(g.buy('extra'))
  assert.deepEqual(g.offerLinks.map(u=>u.id),['thunder'])
  assert.ok(g.choose(0))
  assert.deepEqual(g.offerLinks.map(u=>u.id),['thunder'])
  assert.ok(g.takeAll())
  assert.deepEqual(g.offerLinks,[])
  assert.deepEqual(g.activeLinks.map(u=>u.id),['thunder'])
})
