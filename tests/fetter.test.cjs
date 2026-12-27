'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const {Game,Z,objectives,constrain,across,dist}=require('../engine.js')
const {Tape}=require('../replay.js')
const dt=1/120
function duel(art,seed=37){
  const log=[]
  const g=new Game({seed,weapon:'bow',emit:e=>log.push(e)})
  g.level={arena:3,kennel:2,throne:4}[art]
  g.route[g.level-1]=objectives.find(q=>q.art===art)
  g.room()
  g.begin()
  for(const e of g.foes){e.cd=19;e.speed=0}
  g.pots=[]
  g.p.x=800;g.p.y=525
  g.fetterTimer=0
  g.castFetter()
  return {g,p:g.p,f:g.fetter,log}
}
const rooms=['kennel','arena','throne']
for(const art of rooms)test(art+' · one dash without steering escapes diagonals and rails',()=>{
  let cases=0
  const {g,p}=duel(art)
  for(let x=170;x<1490;x+=63)for(let y=238;y<841;y+=52)for(let i=0;i<2;i++){
    p.x=x;p.y=y;constrain(p,art)
    g.castFetter()
    const q={x:p.x,y:p.y},f=g.fetter,angle=g.dashFacing({})
    assert.equal(Math.abs(across(f,p)),0)
    for(let k=0;k<20;k++){
      q.x+=Math.cos(angle)*dt*1170;q.y+=Math.sin(angle)*Z*dt*1170
      constrain(q,art)
    }
    assert.ok(Math.abs(across(f,q))>f.w,'auto-dash stranded on a rail')
    cases++
  }
  assert.ok(cases>=500)
})
test('explicit movement still owns the dodge, even in a bind',()=>{
  for(const [x,y] of [[1,0],[-1,-1],[0,1]]){
    const {g,p}=duel('throne')
    g.update(dt,{x,y,dash:true})
    assert.equal(p.dashDir,Math.atan2(y,x))
  }
})
test('walking out costs nothing and the warning cannot track the hero',()=>{
  const {g,f,p,log}=duel('kennel')
  const original={...f}
  for(let i=0;i<60;i++)g.update(dt,{x:f.dy,y:-f.dx})
  assert.ok(across(f,p)<-f.w)
  for(const key of ['x','y','dx','dy','w','duration'])assert.equal(original[key],f[key])
  for(let i=0;i<175;i++)g.update(dt)
  assert.equal(g.fetter,null)
  assert.deepEqual([g.cuts,g.taken,p.charges],[0,0,g.maxDash])
  assert.equal(log.filter(x=>x.name==='snap').length,1)
})
test('a miss gives exactly two separate tells and the second pulse is escapable',()=>{
  for(const escape of [false,true]){
    const {g,f,log}=duel('arena'),original=f.w
    let clock=0
    while(!f.echo&&clock++<220)g.update(dt)
    assert.equal(g.taken,35)
    assert.ok(f.echo&&f.w<original)
    assert.ok(Math.abs(g.t-1.61)<dt)
    const event=log.find(x=>x.name==='snap')
    assert.equal(event.line.w,original)
    for(let i=0;i<130;i++)g.update(dt,escape?{x:f.dy,y:-f.dx}:{})
    assert.equal(g.taken,escape?35:57)
    assert.equal(log.filter(x=>x.name==='snap').length,2)
    assert.equal(g.fetter,null)
  }
})
test('sever hits both champions once, awards fury and cancels both pulses',()=>{
  const {g,p,log}=duel('arena')
  const furious=p.fury,charged=p.charges
  const guardians=g.guard.map(e=>({e,hp:e.hp}))
  g.update(dt,{dash:true})
  for(let i=0;i<260;i++)g.update(dt)
  assert.equal(g.cuts,1)
  assert.equal(g.taken,0)
  assert.ok(p.fury>furious+12&&p.charges===charged)
  assert.ok(guardians.every(v=>v.hp-v.e.hp>=70))
  assert.equal(log.filter(v=>v.name==='hit'&&v.kind==='sever').length,2)
  assert.equal(log.filter(v=>v.name==='sever').length,1)
  assert.ok(!log.some(v=>v.name==='snap'))
  assert.deepEqual(log.filter(v=>v.sound&&['haul','slam','rend'].includes(v.sound)).map(v=>v.sound),['haul','rend'])
})
for(const delay of [0,1,90])test('the shield relays a sever to both stones at frame '+delay,()=>{
  const {g,log}=duel('throne')
  const hp=g.boss.hp=Math.floor(g.boss.maxHp/2)
  for(let i=0;i<delay;i++)g.update(dt)
  g.update(dt,{dash:true})
  assert.equal(g.altars,2)
  assert.equal(g.cuts,1)
  assert.equal(g.boss.hp,hp)
  assert.equal(log.filter(e=>e.name==='sever')[0].targets.length,delay===0?1:2)
  if(delay<70){
    assert.ok(g.foes.filter(e=>e.type==='a').every(e=>e.hp===e.maxHp))
    for(let i=0;i<80;i++)g.update(dt)
  }
  assert.ok(g.foes.filter(e=>e.type==='a').every(e=>e.hp<e.maxHp))
  assert.equal(g.boss.hp,hp)
  assert.equal(log.filter(e=>e.name==='hit'&&e.kind==='sever').length,2)
})
test('another dash cannot double count the first return, and entering the next chamber drops all old locks',()=>{
  const {g,p}=duel('kennel')
  g.update(dt,{dash:true})
  for(let i=0;i<33;i++)g.update(dt)
  assert.ok(dist({x:800,y:525},p)>160)
  g.update(dt,{dash:true})
  assert.equal(g.cuts,1)
  g.castFetter()
  g.finish()
  assert.equal(g.fetter,null)
  assert.equal(g.fetterTimer,0)
  g.level=0;g.room()
  assert.equal(g.fetterTimer,0)
  assert.equal(g.cuts,1)
})
test('a sever which releases the hound awards only one companion and no posthumous pulse',()=>{
  const {g,log}=duel('kennel')
  g.hunt.hp=1
  g.update(dt,{dash:true})
  assert.equal(g.state,'clear')
  assert.equal(g.kills,1)
  for(let i=0;i<289;i++)g.update(dt)
  assert.equal(g.state,'choose')
  assert.equal(g.companion.backAtHeel,true)
  assert.equal(g.cuts,1)
  assert.ok(!log.some(e=>e.name==='snap'))
  assert.equal(log.filter(e=>e.name==='clear').length,1)
  assert.equal(log.filter(e=>e.sound==='oath').length,1)
})
test('rewinding a live chain reproduces the same break and the same damage without changing the prior snapshot',()=>{
  const {g,log}=duel('arena')
  const tape=new Tape()
  for(let i=0;i<175;i++){
    const cmd={x:0,y:0,dash:i===115}
    tape.push(g,dt,dt,cmd,i*dt)
    g.update(dt,cmd)
  }
  assert.equal(g.cuts,1)
  for(let n=0;n<2;n++){
    const events=[]
    let r
    for(const x of tape.frames(e=>events.push(e))){r=x.game;r.update(x.elapsed,x.input)}
    assert.deepEqual([r.cuts,r.score,r.p.x,r.p.y,r.t,r.p.hp],[g.cuts,g.score,g.p.x,g.p.y,g.t,g.p.hp])
    assert.deepEqual(events.filter(e=>e.name==='sever'),log.filter(e=>e.name==='sever'))
  }
})
