'use strict'
const {Game,dir} = require('../engine.js')
const test=require('node:test'),assert=require('node:assert/strict')
const step=(g,n,input={})=>{for(let i=0;i<n;i++)g.update(1/120,input)}
for(const weapon of ['bow','axe']){
  test(weapon+' preserves a click shorter than the wind-up even if an enemy is closer behind',()=>{
    const g=new Game({weapon,seed:29})
    step(g,1,{slash:true,aim:0,aimPoint:{x:1350,y:510}})
    step(g,22)
    assert.equal(g.projectiles.find(b=>b.friend).angle,0)
  })
  test(weapon+' tracks the latest pointer in floor space and keeps aim after moving',()=>{
    const g=new Game({weapon,seed:29})
    const last={x:447,y:660}
    step(g,3,{slash:true,aim:0,aimPoint:{x:1350,y:510}})
    step(g,2,{attack:true,aimPoint:last,aim:dir(g.p,last)})
    while(!g.p.swing.done)step(g,1,{y:-1})
    assert.ok(Math.abs(g.p.swing.a-dir(g.p,last))<.00001)
  })
  test(weapon+' remembers a buffered manual shot without contaminating the next auto shot',()=>{
    const g=new Game({weapon,seed:29})
    const total=weapon==='axe'?60:42
    step(g,1,{slash:true})
    step(g,total-10)
    step(g,1,{slash:true,aim:-.04})
    step(g,33)
    assert.equal(g.p.swing.a,-.04)
    step(g,total,{attack:true})
    assert.notEqual(g.p.swing.a,-.04)
  })
}
test('a sword click queued in recovery retains its direction through the next swing',()=>{
  const g=new Game({seed:29})
  step(g,1,{slash:true})
  step(g,29)
  step(g,1,{slash:true,aim:-.4})
  step(g,10)
  assert.equal(g.p.swing.a,-.4)
})

const {objectives,trial,constrain}=require('../engine.js')
test('the edge of each stage gives both feet room, including foreground stone shelves',()=>{
  for(const stage of [...objectives,trial]){
    const p={x:0,y:980}
    constrain(p,stage.art)
    assert.ok(p.y<=786&&p.y>=720)
    if(stage===trial)assert.ok(p.x>=318)
    else assert.ok(p.x>=386,stage.art+' '+p.x)
    const r={x:1600,y:980}
    constrain(r,stage.art)
    assert.equal(p.x+r.x,1600)
    const past={...p}
    constrain(p,stage.art)
    assert.deepEqual(p,past)
  }
})
test('the forecourt and the higher floors respect a movement dead zone',()=>{
  const g=new Game({sprint:true})
  for(const k of [.004,.015,-.012])step(g,36,{x:k,y:.01})
  assert.equal(g.state,'ready')
  assert.equal(g.t,0)
  step(g,1,{y:.032})
  assert.equal(g.state,'fight')
})
test('every named objective still fits the new stone floor',()=>{
  for(const room of objectives){
    const g=new Game({seed:13})
    if(room.art==='throne')g.level=4
    else if(room.art!=='chamber'){g.level=1;g.route=[room]}
    g.room()
    for(const p of [...g.foes,...g.pots,...g.seals,g.p]){
      const copy={x:p.x,y:p.y}
      constrain(copy,room.art)
      assert.deepEqual(copy,{x:p.x,y:p.y},room.art)
    }
  }
})
