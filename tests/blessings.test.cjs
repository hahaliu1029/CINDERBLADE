'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const vm=require('node:vm')
const {Game,boons,arsenal}=require('../engine.js')
const {offer,detail}=require('../blessings.js')
const card=id=>boons.find(b=>b.id===id)

test('the standalone browser script and CommonJS module give the same plain text',()=>{
  const window={}
  vm.runInNewContext(readFileSync(require.resolve('../blessings.js'),'utf8'),window)
  const g=new Game({seed:9,weapon:'bow'})
  for(const b of boons){
    assert.equal(window.AshBlessings.offer(g,b),offer(g,b))
    assert.equal(window.AshBlessings.detail(g,b),detail(g,b))
  }
})

test('all ranks preview only the next pick, respect caps and leave combat and random streams untouched',()=>{
  const rewards=[{},{forge:true,arena:true},{forge:true,garden:true}]
  for(const weapon of arsenal)for(const legacy of rewards)for(const b of boons)for(let rank=0;rank<=b.max;rank++){
    const g=new Game({seed:19,weapon})
    Object.assign(g.legacy,legacy)
    g.inventory[b.id]=rank
    const snapshot=()=>[JSON.stringify(g),g.random.state(),g.draws.state(),g.crits.state()]
    const before=snapshot()
    const preview=offer(g,b),current=detail(g,b)
    assert.deepEqual(snapshot(),before)
    for(const s of [preview,current]){
      assert.match(s,/[\u4e00-\u9fff]/)
      assert.doesNotMatch(s,/[<>:：;；\r\n]|undefined|NaN|\.\d{4}/)
      assert.ok(s.length<=32,s)
    }
    assert.doesNotMatch(current,/→/)
    if(rank===b.max)assert.equal(preview,current)
    else if(rank)assert.match(preview,/→/)
    else {
      g.inventory[b.id]=1
      assert.equal(detail(g,b),current)
    }
  }
})

test('stacked effects report the upgraded value separately from the equipped value',()=>{
  const g=new Game({seed:3})
  const effects={
    bite:'3 → 6',bolt:'40 → 80',soul:'38 → 76',edge:'18 → 36',
    embers:'7 → 14',burstStep:'85 → 170',ghost:'42 → 84',quick:'+25% → +50%'
  }
  for(const [id,change] of Object.entries(effects)){
    g.inventory[id]=1
    const b=card(id)
    assert.ok(offer(g,b).includes(change),offer(g,b))
    assert.ok(detail(g,b).includes(change.split(' → ')[0]),detail(g,b))
    g.inventory[id]=2
    assert.ok(detail(g,b).includes(change.split(' → ')[1]),detail(g,b))
  }
  assert.equal(detail(g,card('bite')),'每次击杀恢复 6 点生命')
  assert.match(offer(g,card('wing')), /2 → 3 次/)
  g.inventory.wing=1
  assert.match(offer(g,card('wing')),/3 → 4 次.*\+15% → \+30%/)
})

test('armor previews compound damage reduction, including the fractional part',()=>{
  const g=new Game({seed:20})
  g.begin()
  g.inventory.armor=1
  assert.match(offer(g,card('armor')),/25% → 43.75%/)
  g.inventory.armor=2
  g.hurt(400,0)
  assert.equal(g.taken,225)
  assert.ok(detail(g,card('armor')).includes((100-g.taken/4)+'%'))
})

test('critical chance and multiplier match a full sweep of engine rolls with and without the crown',()=>{
  for(const arena of [false,true]){
    const hits=[]
    const g=new Game({seed:2,emit:e=>{if(e.name==='hit')hits.push(e)}})
    g.legacy.arena=arena
    const target=g.spawn('a',840,510)
    target.hp=100000
    const rates=[]
    for(let rank=0;rank<=3;rank++){
      g.inventory.star=rank
      hits.length=0
      for(let i=0;i<100;i++){
        g.crits=()=>(i+.5)/100
        g.hit(target,10,0,0,'sword')
      }
      const crits=hits.filter(e=>e.crit)
      rates.push(crits.length+'%')
      if(!rank)continue
      assert.ok(detail(g,card('star')).includes(rates[rank]))
      g.inventory.star=rank-1
      const preview=offer(g,card('star'))
      assert.ok(preview.includes(rates[rank-1]+' → '+rates[rank]),preview)
      assert.ok(preview.includes(crits[0].damage/10+' 倍'),preview)
    }
  }
})

test('life uses the actual health cap and restores 35 per pick, even after the ferry reward',()=>{
  const g=new Game({seed:3,mode:'blood'})
  g.level=1
  g.award()
  g.p.hp=9
  const b=card('life')
  for(let i=1;i<=3;i++){
    const {hp,maxHp}=g.p
    g.options=[b]
    g.picksLeft=1
    g.state='choose'
    const preview=offer(g,b)
    assert.ok(g.choose(0))
    assert.ok(preview.includes(maxHp+' → '+g.p.maxHp),preview)
    assert.ok(preview.includes('恢复 '+(g.p.hp-hp)+' 点生命'))
    assert.ok(detail(g,b).includes('+'+35*i))
  }
})

test('third strikes, range, special and ultimate follow the equipped and forged weapon',()=>{
  for(const [weapon,reach,third] of [['sword','斩击半径','环斩'],['bow','射程','三箭齐射'],['axe','飞斧距离','双斧']]){
    const g=new Game({seed:3,weapon,mode:'aegis'})
    const preview=id=>offer(g,card(id))
    assert.ok(preview('sweep').includes(reach))
    assert.ok(preview('sweep').includes(third))
    assert.ok(preview('bolt').includes(third))
    assert.doesNotMatch(preview('bolt'),/命中后/)
    assert.match(preview('echo'),/首次命中/)
    for(const id of ['nova','echo','mark'])assert.ok(preview(id).includes('绝技「'+g.loadout.skill+'」'))
    assert.ok(preview('rage').includes('奥义「'+g.loadout.ult+'」'))
    assert.match(preview('nova'),/9 → 7.5 秒/)
    g.inventory.nova=1
    assert.match(preview('nova'),/1\.6→2\.2 倍.*7\.5→6 秒/)
    assert.ok(detail(g,card('nova')).includes(g.novaDelay+' 秒'))
    g.legacy.forge=true
    if(weapon==='bow')for(const id of ['bolt','sweep','echo'])assert.match(preview(id),/五箭齐射/)
  }
})

test('blood adds to basic attack damage, and the two death saves track separate charges',()=>{
  const g=new Game({seed:3,mode:'blood',weapon:'axe'})
  g.begin()
  g.legacy.garden=true
  g.inventory.fury=1
  assert.match(offer(g,card('fury')),/1.7 → 2.05 倍/)
  g.inventory.revive=1
  const b=card('revive')
  assert.match(detail(g,b),/38 点/)
  const mark=card('mark')
  assert.match(offer(g,mark),/免死炎爆/)
  g.hurt(200,0)
  assert.equal(g.p.hp,38)
  assert.match(detail(g,b),/已触发/)
  assert.ok(!g.moonUsed)
  assert.match(offer(g,mark),/免死炎爆/)
  g.p.invul=0
  g.hurt(200,0)
  assert.ok(g.moonUsed)
  assert.match(detail(g,b),/已触发/)
  assert.doesNotMatch(offer(g,mark),/免死炎爆/)
})
