'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const vm=require('node:vm')
const window={Tartarus:require('../engine.js')}
vm.runInNewContext(readFileSync(require.resolve('../omens.js'),'utf8'),{window})
const {Game,dist,dir,constrain,objectives,Z,TAU}=window.Tartarus
const dt=1/120
const point=({x,y})=>({x,y})
const circle=({x,y,r})=>({x,y,r})

// Use the actual room's actors, without other attackers, pots or passive boons.
function duel(type){
  const log=[]
  const g=new Game({seed:27,emit:event=>log.push(event)})
  const art={h:'kennel',k:'throne',b:'arena',g:'arena',v:'vault'}[type]
  g.level={vault:1,kennel:2,arena:3,throne:4}[art]
  g.route[g.level-1]=objectives.find(s=>s.art===art)
  g.room()
  const e=g.foes.find(v=>v.type===type)
  // Retain both champions so testing either one does not trigger the frenzy.
  if(art==='arena')g.setState(g.guard.find(v=>v!==e),'rise',20)
  else g.foes=[e]
  g.pots=[]
  Object.assign(g.p,{x:800,y:510})
  g.begin()
  return {g,e,p:g.p,log}
}

function until(g,done,input={},sample=()=>{}){
  const deadline=g.t+6
  while(!done()){
    assert.equal(g.state,'fight')
    assert.ok(g.t<deadline,'encounter did not reach the expected action')
    g.update(dt,input)
    sample()
  }
}
function onFloor(g,...actors){
  for(const actor of actors){
    const q=point(actor)
    constrain(q,g.stage.art)
    assert.deepEqual(point(actor),q,g.stage.art+' feet out of bounds')
  }
}

for(const [type,move] of [['h','maw'],['k','cut'],['b','smash'],['g','beam']]){
  test(type+' holds its tell through repeated sword lunges without swallowing the hero',()=>{
    const {g,e,p,log}=duel(type)
    Object.assign(e,{x:p.x+145,y:p.y})
    g.wind(e,move,2,270)
    const mark=point(e),angle=e.dir
    until(g,()=>e.wait<.12,{attack:true,x:1},()=>{
      assert.ok(e.x>p.x&&dist(p,e)>=p.r+e.r,'sword crossed the body')
      assert.deepEqual(point(e),mark,'knockback moved the tell')
      assert.equal(e.dir,angle)
      assert.equal(e.state,'wind')
    })
    const hits=log.filter(v=>v.name==='hit'&&v.victim===e.id&&v.kind==='sword')
    assert.ok(hits.length>3,'the fighter must still be close enough to hit')
  })
}

test('a cornered hero slides clear without snapping through a planted hound',()=>{
  for(const side of [-1,1]){
    const {g,p,e}=duel('h')
    Object.assign(p,{x:side<0?0:1600,y:0})
    constrain(p,g.stage.art)
    Object.assign(e,{x:p.x-side*48,y:p.y+29})
    g.wind(e,'maw',1.2,270)
    const origin=point(e)
    let last=point(p)
    until(g,()=>e.wait<=e.duration/2,{},()=>{
      onFloor(g,p,e)
      assert.deepEqual(point(e),origin)
      assert.ok(dist(last,p)<p.r,'instant teleport out of the corner')
      last=point(p)
    })
    assert.ok(dist(p,e)>p.r+e.r)
    until(g,()=>e.wait<.1)
    assert.ok(dist(last,p)<1,'continued drifting after separation')
  }
})

test('a dash crosses the locked smash, evades once and leaves the circle in place',()=>{
  const {g,p,e,log}=duel('k')
  Object.assign(e,{x:p.x+100,y:p.y})
  g.wind(e,'smash',.8,210)
  const mark=point(e),hp=p.hp
  until(g,()=>e.wait<=.1)
  g.update(dt,{dash:true,x:1})
  until(g,()=>!p.dash,{},()=>assert.deepEqual(point(e),mark))
  assert.ok(p.x>e.x+p.r,'dash stopped in front of the king')
  assert.equal(p.hp,hp)
  assert.equal(g.perfects,1)
  assert.ok(p.counter>0)
  assert.deepEqual(point(log.find(v=>v.name==='burst'&&v.kind==='enemy')),mark)
})

test('the king sidesteps a wall charge before marking the follow-up smash',()=>{
  for(const x of [800,0,1600]){
    const {g,p,e,log}=duel('k')
    Object.assign(p,{x,y:900})
    constrain(p,g.stage.art)
    Object.assign(e,{x:p.x,y:360,cd:0})
    until(g,()=>e.state==='rush')
    until(g,()=>e.state!=='rush')
    const end=point(e),hero=point(p)
    assert.equal(e.state,'recover')
    until(g,()=>e.state==='wind',{},()=>onFloor(g,e,p))
    assert.equal(e.skill,'smash')
    assert.ok(Math.abs(e.x-end.x)>p.r+e.r,'no lateral step')
    assert.ok(dist(hero,p)<p.r,'sidestep carried the hero along')
    assert.ok(dist(p,e)>p.r+e.r,'follow-up locked before the bodies separated')
    assert.ok(dist(p,e)<e.reach,'follow-up does not threaten the stationary hero')
    const lock={...point(e),r:e.reach}
    until(g,()=>e.state!=='wind',{x:Math.sign(e.x-p.x)},()=>{
      assert.deepEqual(point(e),point(lock))
      onFloor(g,e,p)
    })
    assert.deepEqual(circle(log.find(v=>v.name==='burst'&&v.kind==='enemy')),lock)
  }
})

// Compare the fixed outside edge with the actual burst. A tether or an
// expanding inner countdown ring must not redefine the dangerous area.
function checkOutline(z){
  const calls=[]
  const ctx=new Proxy({},{get:(_,name)=>(...args)=>calls.push([name,...args])})
  window.Omens.zone(ctx,z)
  const edge=calls.findIndex(([fn,x,y,r,a,b])=>
    fn==='arc'&&x===0&&y===0&&r===z.r&&Math.abs(b-a)>=TAU-1e-6)
  assert.ok(edge>=0,z.kind+' has no full warning circle')
  const before=calls.slice(0,edge)
  assert.deepEqual(before.findLast(v=>v[0]==='translate'),['translate',z.x,z.y])
  assert.deepEqual(before.findLast(v=>v[0]==='scale'),['scale',1,Z])
}

// The upper rim remains readable when the blade fills the entire lower
// warning. The projection and the timing are shared with the floor circle.
function traceRim(g,motion=true){
  const calls=[]
  const ctx=new Proxy({globalAlpha:1},{get:(target,name)=>target[name]??
    ((...args)=>calls.push([name,...args]))})
  window.Omens.danger(ctx,g,motion)
  return calls
}
test('blade-proof markers keep the exact projected boundary and respect reduced motion',()=>{
  const {g,z,p}=warning('fang')
  const read=(f,motion)=>{
    z.life=z.duration*(1-f)
    const calls=traceRim(g,motion)
    assert.deepEqual(calls.find(a=>a[0]==='translate'),['translate',z.x,z.y])
    assert.deepEqual(calls.find(a=>a[0]==='scale'),['scale',1,Z])
    const arcs=calls.filter(a=>a[0]==='arc')
    assert.equal(arcs.length,8)
    for(const [,x,y,r,a,b] of arcs){
      assert.deepEqual([x,y,r],[0,0,z.r])
      assert.ok(Math.abs(b-a)<.4,'danger signs obscure the centre')
    }
    return arcs
  }
  assert.notDeepEqual(read(.2,true),read(.85,true))
  assert.deepEqual(read(.2,false),read(.85,false))
  p.y=z.y+(z.r+129)*Z
  assert.equal(traceRim(g).length,0)
  p.y=z.y
  z.life=0
  assert.equal(traceRim(g).length,0)
})
test('a heavy smash has an above-blade rim only while winding up in combat',()=>{
  for(const type of ['k','b']){
    const {g,p,e}=duel(type)
    Object.assign(e,{x:p.x-138,y:p.y})
    g.wind(e,'smash',.8,218)
    until(g,()=>e.wait<.5)
    const calls=traceRim(g)
    assert.deepEqual(calls.find(a=>a[0]==='translate'),['translate',e.x,e.y])
    assert.equal(calls.filter(a=>a[0]==='arc'&&a[3]===e.reach).length,8)
    g.state='choose'
    assert.equal(traceRim(g).length,0)
    g.state='fight'
    until(g,()=>e.state!=='wind')
    assert.equal(traceRim(g).length,0)
  }
})

function checkRecovery(g,e){
  const start=point(e),initial=dist(e,g.p)
  let previous=start,path=0
  assert.equal(e.state,'recover')
  until(g,()=>e.state!=='recover',{},()=>{
    onFloor(g,e,g.p)
    const step=dist(previous,e)
    assert.ok(step<g.p.r,'recovery jumped across the floor')
    path+=step
    previous=point(e)
  })
  assert.ok(dist(e,g.p)>initial+e.r,'no room to disengage')
  assert.ok(path<dist(start,e)*1.2,'recovery reversed course')
}

test('the hound strikes the marked point with its front, lands clear and rebounds in bounds',()=>{
  for(const target of [{x:800,y:620},{x:0,y:0},{x:1600,y:900}]){
    const {g,e,p,log}=duel('h')
    Object.assign(p,target)
    constrain(p,g.stage.art)
    const aim=point(p)
    e.cd=0
    until(g,()=>g.zones.some(z=>z.kind==='fang'))
    const z=g.zones.find(v=>v.kind==='fang'),mark=circle(z)
    assert.deepEqual(point(z),aim)
    checkOutline(z)
    until(g,()=>e.state!=='wind',{},()=>{
      if(e.state==='wind'){
        assert.equal(g.taken,0,'pounce hit in midair')
        assert.ok(g.zones.includes(z))
        assert.deepEqual(circle(z),mark)
      }
    })
    assert.ok(g.taken>0)
    assert.deepEqual(circle(log.find(v=>v.name==='burst'&&v.kind==='fang')),mark)
    assert.ok(dist(e,aim)>p.r+e.r&&dist(e,aim)<mark.r)
    assert.ok(Math.cos(e.dir-dir(e,aim))>.95,'front paws point away from the mark')
    checkRecovery(g,e)
  }
})

for(const [type,move] of [['h','maw'],['k','cut']]){
  test(move+' retreats smoothly even with a wall behind the attacker',()=>{
    const {g,e,p}=duel(type)
    Object.assign(e,{x:0,y:620})
    constrain(e,g.stage.art)
    Object.assign(p,{x:e.x+145,y:e.y})
    g.wind(e,move,.7,275)
    until(g,()=>e.state!=='wind')
    checkRecovery(g,e)
  })
}

test('the scarab can leave either wall and a corner at close or sword-tip range',()=>{
  for(const x of [0,1600])for(const y of [0,420,900])for(const gap of [100,175]){
    const {g,e,p}=duel('v')
    Object.assign(e,{x,y})
    constrain(e,g.stage.art)
    Object.assign(p,{x:e.x+(x?-gap:gap),y:e.y})
    const start=point(e)
    let previous=start,path=0
    until(g,()=>g.t>=.6,{attack:gap===100},()=>{
      path+=dist(e,previous)
      previous=point(e)
      onFloor(g,e,p)
    })
    assert.ok(dist(start,e)>e.r,'scarab pinned at '+[x,y,gap])
    assert.ok(dist(start,e)>path/2,'scarab oscillating in place')
  }
})

function warning(kind){
  const scene=duel(kind==='brand'?'k':'h')
  const {g,e,p}=scene
  Object.assign(e,{x:350,y:p.y})
  if(kind==='brand'){
    // Isolate the two altars from the independent damage lane.
    g.fetterTimer=0
    // Trigger the actual second phase. Walk out of the summon, then keep
    // the king between attacks while testing the altars independently.
    e.hp=Math.floor(e.maxHp/2)
    p.y=730
    g.update(dt)
    p.y=510
    until(g,()=>e.state==='recover')
    e.cd=15
    e.speed=0
    until(g,()=>g.zones.some(z=>z.kind==='brand'))
  }else if(kind==='claw'){
    g.wind(e,'breath',1,560)
    until(g,()=>e.state==='recover')
    g.projectiles=[] // Test the delayed rake separately from its fireballs.
  }else{
    e.cd=0
    until(g,()=>g.zones.some(v=>v.kind==='fang'))
  }
  const zones=g.zones.filter(z=>z.kind===kind)
  const z=zones.find(v=>dist(v,p)<1)
  assert.ok(z,kind+' should warn under the stationary hero')
  if(kind==='claw'){
    assert.ok(zones.some(v=>v.x<z.x&&v.duration<z.duration))
    assert.ok(zones.some(v=>v.x>z.x&&v.duration>z.duration))
    assert.ok(zones.every(v=>Math.abs(v.y-z.y)<1))
  }
  return {...scene,z}
}

for(const kind of ['fang','claw','brand']){
  test(kind+' hits only inside its original floor circle when the countdown ends',()=>{
    for(const offset of [-2,2]){
      const {g,p,z,log}=warning(kind)
      const mark=circle(z),due=g.t+z.life
      const bursts=()=>log.filter(v=>v.name==='burst'&&v.kind===kind&&dist(v,mark)<1)
      checkOutline(z)
      p.y=z.y+(z.r+offset)*Z
      until(g,()=>g.t>=due-z.duration*.15)
      assert.equal(g.taken,0)
      assert.deepEqual(circle(z),mark)
      checkOutline(z)
      until(g,()=>bursts().length>0)
      assert.ok(Math.abs(g.t-due)<.025,'burst out of sync with countdown')
      assert.equal(g.taken>0,offset<0)
      assert.deepEqual(bursts().map(circle),[mark])
      assert.ok(!g.zones.includes(z))
    }
  })
}

test('altars take turns, and only shattering the casting altar cancels its brand',()=>{
  const {g,p,z,log}=warning('brand')
  const altars=g.foes.filter(e=>e.type==='a')
  const source=altars.find(e=>e.id===z.source)
  assert.deepEqual({x:z.sx,y:z.sy},point(source))
  p.x+=z.r+p.r
  until(g,()=>g.zones.some(v=>v.kind==='brand'&&v!==z))
  const next=g.zones.find(v=>v.kind==='brand')
  assert.notEqual(next.source,source.id)
  const caster=altars.find(e=>e.id===next.source)
  assert.deepEqual({x:next.sx,y:next.sy},point(caster))
  g.hit(source,source.hp,0,0,'sword')
  g.update(dt)
  assert.ok(g.zones.includes(next),'unrelated altar cleared the live tell')
  const due=g.t+next.life
  until(g,()=>next.life<=.05)
  g.hit(caster,caster.hp,0,0,'sword')
  g.update(dt)
  assert.ok(!g.zones.some(v=>v.kind==='brand'))
  until(g,()=>g.t>due+.2)
  assert.equal(g.taken,0)
  assert.ok(!log.some(v=>v.name==='burst'&&v.kind==='brand'&&dist(v,next)<1))
})

test('a chained explosion clears its altar’s brand in the same update even with another altar alive',()=>{
  const {g,z,log}=warning('brand')
  const source=g.foes.find(e=>e.id===z.source)
  const due=g.t+z.life
  // The first hit leaves the altar alive. The delayed mark burst resolves
  // after floor damage, so the next paint must not see a stale tether.
  Object.assign(source,{mark:2,hp:6})
  g.hit(source,1,0,0,'sword',{index:0})
  assert.ok(source.hp>0)
  g.update(dt)
  assert.equal(source.hp,0)
  assert.equal(g.altars,1)
  assert.ok(!g.zones.some(v=>v.kind==='brand'))
  until(g,()=>g.t>due)
  assert.equal(g.taken,0)
  assert.ok(!log.some(v=>v.name==='burst'&&v.kind==='brand'))
  until(g,()=>g.zones.some(v=>v.kind==='brand'))
  assert.equal(g.zones.find(v=>v.kind==='brand').source,g.foes.find(e=>e.type==='a').id)
})
