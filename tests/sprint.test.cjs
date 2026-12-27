// node --test tests/sprint.test.cjs
'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {Game,boons,unions,arsenal,challengeCode,challengeFrom,checkpoints}=require('../engine.js')
const {run}=require('./rush.cjs')

function advance(g,seconds,input={}){
  for(let i=0;i<Math.round(seconds*60);i++)g.update(1/60,input)
}

// Targeted fixtures use actual shop picks, never set link flags directly.
function trial(options={}){
  const log=[]
  const g=new Game({sprint:true,seed:15,...options,emit:e=>log.push(e)})
  function pick(id){
    const card=boons.find(b=>b.id===id)
    assert.ok(card && g.rank(id)<card.max)
    g.between()
    g.options=[card]
    assert.ok(g.choose(0))
  }
  const events=name=>log.filter(e=>e.name===name)
  return {g,p:g.p,events,pick}
}

function isolated(ids=[],options={}){
  const ctx=trial(options)
  const {g,p,pick}=ctx
  for(const id of ids)pick(id)
  g.foes=[]
  g.pots=[]
  g.reinforce=45
  for(let i=0;i<4;i++)g.spawn('s',220+i*200,310,35)
  g.begin()
  p.invul=0
  return ctx
}

function dummy(g,dx=120,dy=0){
  const target=g.spawn('a',g.p.x+dx,g.p.y+dy)
  target.hp=target.maxHp=6000
  return target
}

test('challenge code carries sprint flag, weapon, difficulty and seed without changing campaign codes',()=>{
  for(const weapon of arsenal){
    const {g}=trial({weapon,heat:4})
    const code=challengeCode(g)
    assert.match(code,/^X/)
    const replay=new Game(challengeFrom(code.toLowerCase()))
    assert.equal(replay.sprint,true)
    assert.equal(replay.weapon,weapon)
    assert.equal(replay.heat,4)
    assert.equal(replay.locked,true)
    assert.deepEqual(replay.foes,g.foes)
    const campaign=new Game(challengeFrom('J'+code.slice(1)))
    assert.equal(campaign.sprint,false)
    assert.notEqual(campaign.stage.art,g.stage.art)
  }
})

test('all five links require two distinct cards; stacks and later picks never reactivate a link',()=>{
  assert.equal(unions.length,5)
  assert.deepEqual(unions.flatMap(u=>u.ids).sort(),boons.map(b=>b.id).sort())
  for(const u of unions){
    const {g,pick,events}=trial()
    const stack=u.ids.find(id=>boons.find(b=>b.id===id).max>1)
    const [other,third]=u.ids.filter(id=>id!==stack)
    pick(stack)
    pick(stack)
    assert.equal(g.progress(u),1)
    assert.equal(g.activeLinks.length,0)
    pick(other)
    assert.equal(g.progress(u),2)
    assert.deepEqual(g.activeLinks.map(a=>a.id),[u.id])
    pick(third)
    assert.equal(events('link').length,1)
    assert.equal(g.progress(u),3)
  }
})

test('eight-way blades fire exactly on the third attack of each weapon',()=>{
  for(const weapon of arsenal){
    const {g,p}=isolated(['quick','fury'],{weapon})
    dummy(g,340)
    const count=()=>g.projectiles.filter(b=>b.kind==='blade').length
    let firstTrigger
    for(let i=0;i<120;i++){
      g.update(1/60,{attack:true,aim:0})
      if(count()){
        firstTrigger=p.swing?.index
        break
      }
    }
    assert.equal(firstTrigger,2,weapon)
    assert.equal(count(),8)
    const angles=g.projectiles.filter(b=>b.kind==='blade').map(b=>Math.round(b.angle*4/Math.PI))
    assert.equal(new Set(angles).size,8)
  }
})

test('thunder chains across four separate targets on dash without requiring a perfect dodge',()=>{
  const {g,events}=isolated(['wing','burstStep'])
  for(let i=0;i<4;i++)dummy(g,120+i*105)
  g.update(1/60,{x:-1,dash:true})
  advance(g,.16)
  assert.equal(events('evade').length,0)
  assert.equal(events('bolt').length,4)
  assert.equal(events('hit').filter(e=>e.kind==='bolt').length,4)
  assert.equal(new Set(events('bolt').map(e=>e.toX)).size,4)
})

test('sun produces three extra strikes for each weapon special, never for cooldown inputs',()=>{
  for(const weapon of arsenal){
    const {g,events}=isolated(['echo','mark'],{weapon})
    dummy(g)
    advance(g,1.25,{nova:true})
    assert.equal(events('pillar').length,3,weapon)
    assert.equal(events('hit').filter(e=>e.kind==='solar').length,3)
  }
})

test('ward blocks one hit for twelve seconds, including a fatal one, without consuming a revive',()=>{
  const {g,p,events}=isolated(['life','revive'])
  g.hurt(p.hp+5,0)
  assert.equal(p.hp,p.maxHp)
  assert.equal(events('guard').length,1)
  advance(g,.8)
  g.hurt(14,0)
  assert.equal(p.hp,p.maxHp-14)
  advance(g,11.3)
  g.hurt(p.hp+1,0)
  assert.equal(events('guard').length,2)
  assert.equal(events('revive').length,0)
})

test('souls fires three homing shots on hit ten; a close kill cannot absorb those shots after death',()=>{
  const {g,p,events}=isolated(['star','rage'])
  const altar=dummy(g,228)
  for(let i=0;i<9;i++)g.hit(altar,1,0,0,'sword')
  assert.equal(g.projectiles.length,0)
  const close=g.spawn('s',p.x+16,p.y)
  g.hit(close,close.hp,0,0,'sword')
  assert.equal(g.projectiles.filter(b=>b.kind==='seek').length,3)
  advance(g,1.4)
  assert.equal(events('hit').filter(e=>e.kind==='seek').length,3)
})

test('five upgrade screens stop battle time and freeze enemy positions until the next action',()=>{
  const {g,p,events}=trial()
  advance(g,2)
  assert.equal(g.t,0)
  assert.equal(g.paths.length,0)
  assert.deepEqual(checkpoints,[8,22,40,62,82])
  for(let i=0;i<checkpoints.length;i++){
    g.kills=checkpoints[i]
    g.update(1/60,{x:1})
    assert.equal(g.state,'choose')
    assert.equal(g.checkpoint,i+1)
    const before={t:g.t,x:p.x,y:p.y,foes:structuredClone(g.foes)}
    advance(g,2,{attack:true,nova:true})
    assert.equal(g.t,before.t)
    assert.equal(g.choose(0),true)
    assert.equal(g.state,'ready')
    assert.equal(g.equip('bow'),false)
    advance(g,1)
    assert.deepEqual({t:g.t,x:p.x,y:p.y,foes:g.foes},before)
    assert.equal(!!g.legacy.forge,i>=1)
    assert.equal(!!g.companion,i>=3)
    assert.equal(g.enter(0),false)
  }
  assert.equal(events('choose').length,5)
  assert.deepEqual(g.rewards.map(r=>r.art),['forge','kennel'])
  assert.equal(g.bestowed,5)
})

test('the last draft is available even when a long axe ultimate spans the checkpoint',()=>{
  const {g,p}=trial({weapon:'axe'})
  g.checkpoint=4
  g.kills=82
  p.fury=100
  g.update(1/60,{ult:true})
  assert.equal(g.state,'choose')
  assert.equal(g.checkpoint,5)
  const remaining=p.ult
  assert.ok(remaining>0)
  g.choose(0)
  advance(g,1)
  assert.equal(p.ult,remaining)
})

test('the hundredth kill wins at the buzzer and later same-frame damage cannot reverse it',()=>{
  const {g,p,events}=isolated()
  g.t=60-1/120
  g.checkpoint=5
  g.kills=99
  const target=g.spawn('s',p.x+105,p.y)
  g.bullet(target,0,5,target.hp+1,'blade')
  g.bullet(p,0,1,p.hp,'fire')
  advance(g,2)
  assert.equal(g.kills,100)
  assert.ok(p.hp>0)
  assert.equal(g.state,'won')
  assert.equal(g.expired,false)
  assert.deepEqual(events('end').map(e=>e.win),[true])
})

test('a final area strike cannot overcount kills or inflate a sprint score',()=>{
  const {g,p}=isolated()
  g.kills=99
  g.checkpoint=5
  for(let i=0;i<3;i++)g.spawn('s',p.x+110+i*30,p.y)
  g.update(1/60,{nova:true})
  advance(g,2)
  assert.equal(g.state,'won')
  assert.equal(g.kills,100)
})

test('timeout and death are distinct terminal states, each emitting only one result',()=>{
  for(const expired of [false,true]){
    const {g,p,events}=trial()
    g.begin()
    if(expired){
      p.invul=65
      advance(g,61)
      assert.equal(g.t,60)
      assert.ok(p.hp>0)
    }else {
      g.hurt(p.hp,0)
      assert.equal(p.hp,0)
    }
    assert.equal(g.expired,expired)
    assert.equal(g.state,'dead')
    const score=g.score
    advance(g,1,{attack:true,nova:true})
    assert.equal(g.score,score)
    assert.deepEqual(events('end').map(e=>e.win),[false])
  }
})

test('seeded sprint controls replay deterministically; every weapon can settle normally',()=>{
  for(const weapon of arsenal){
    const attempt=run(2,weapon,'active')
    assert.deepEqual(run(2,weapon,'active'),attempt)
    assert.ok(['death','timeout','won'].includes(attempt.outcome))
    assert.ok(attempt.seconds<=60+1e-7)
    if(attempt.outcome==='won'){
      assert.equal(attempt.kills,100)
      assert.equal(attempt.milestones.length,5)
    }
  }
})

test('an effect scheduled after second sixty cannot win in the remainder of a video frame',()=>{
  for(const dt of [.001,1/120,1/60,1/30,.10]){
    const {g}=isolated(['embers'])
    g.t=59.999
    g.kills=99
    g.checkpoint=5
    const target=g.spawn('s',g.p.x+175,g.p.y)
    Object.assign(target,{hp:1,burn:1,sear:.005})
    g.update(dt)
    assert.equal(g.t,60)
    assert.equal(g.state,'dead')
    assert.equal(g.expired,true)
    assert.equal(g.kills,99)
  }
})

test('after the third draft a violet bolt warns twice, then three times after the fifth',()=>{
  for(const [checkpoint,count] of [[0,1],[2,1],[3,2],[4,2],[5,3]]){
    const {g,p,events}=isolated()
    g.checkpoint=checkpoint
    const {x,y}=p
    g.hazardTime=0
    advance(g,1)
    assert.equal(g.taken,0)
    assert.equal(g.zones.length,1)
    advance(g,2.1)
    const struck=events('burst').filter(e=>e.kind==='shade')
    assert.equal(struck.length,count)
    assert.deepEqual(struck.map(z=>z.r),[127,115,103].slice(0,count))
    assert.ok(struck.every(z=>z.x===x&&z.y===y))
    assert.equal(events('aftershock').length,count>1?1:0)
    assert.equal(g.zones.length,0)
    assert.equal(g.taken,[0,27,51,72][count])
  }
})
test('walking clear or dashing on contact cancels the following lightning at the same location',()=>{
  for(const action of ['step','dash','late']){
    const {g,p,events}=isolated()
    g.checkpoint=5
    g.hazardTime=0
    advance(g,1)
    if(action==='step')p.x+=128
    if(action==='dash')g.update(1/60,{x:1,dash:true})
    advance(g,.15)
    if(action==='late'){
      assert.equal(g.zones.length,1)
      assert.ok(g.zones[0].repeat)
      p.y+=152
    }
    advance(g,2)
    assert.equal(g.taken,action==='late'?27:0)
    assert.equal(g.perfects,action==='dash'?1:0)
    assert.equal(events('burst').filter(e=>e.kind==='shade').length,action==='late'?2:1)
    assert.equal(g.zones.length,0)
  }
})

test('racing, unbroken chains and untouched clears have separate crowns without changing the historic score',()=>{
  const {g}=trial({seed:29,weapon:'bow'})
  Object.assign(g,{t:44.69266,bestCombo:134,kills:100,taken:25,state:'won'})
  assert.equal(g.score,12731)
  assert.deepEqual(g.crowns,{id:'demo',speed:44.69,combo:134,marks:[true,true,false],count:2})
  Object.assign(g,{t:44.59,bestCombo:33})
  assert.equal(g.score,12741)
  assert.equal(g.crowns.count,1)
  Object.assign(g,{t:44.70,bestCombo:133,taken:0})
  assert.deepEqual(g.crowns.marks,[false,false,true])
  g.seed++
  assert.equal(g.crowns.count,3)
  for(const key of arsenal){
    g.weapon=key
    assert.equal(g.crowns.id,key)
    assert.equal(g.crowns.count,3)
  }
  g.state='dead'
  assert.equal(g.crowns.count,0)
  g.sprint=false
  assert.equal(g.crowns,null)
})

test('the film comparison pauses at the same five thresholds, only on the exact challenge',()=>{
  const {g}=trial({seed:29,weapon:'bow',locked:true,targetScore:12731})
  for(const [i,ms] of [1654,10784,17788,28559,37354].entries()){
    g.t=ms/1000
    g.checkpoint=i+1
    g.between()
    assert.equal(g.demoSplit,0)
    g.t-=.47
    assert.equal(g.demoSplit,-47)
    g.t+=1
    assert.equal(g.demoSplit,53)
    g.targetScore++
    assert.equal(g.demoSplit,null)
    g.targetScore--
    assert.ok(g.choose(0))
    assert.equal(g.demoSplit,null)
  }
  g.seed++
  g.between()
  assert.equal(g.demoSplit,null)
})
test('the published Sunbow example can beat the film on points using legal inputs',()=>{
  const r=run(29,'bow','watch',0)
  assert.deepEqual(r.milestones.map(m=>m.cards),[['日冕之光'],['雷火留痕'],['雷霆裁决','巨人之握'],['裂空剑气'],['风暴之眼','灶神余焰']])
  assert.equal(r.outcome,'won')
  assert.deepEqual(r.milestones.filter(m=>m.heal).map(m=>m.kills),[22,40,62])
  assert.deepEqual([r.kills,+r.seconds.toFixed(2),r.score,r.perfects,r.crowns],[100,44.76,12769,3,0])
})
