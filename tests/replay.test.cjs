'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {Game,makeRandom,arsenal}=require('../engine.js')
const {Tape,Player,save,load}=require('../replay.js')
const {run}=require('./rush.cjs')
const {play}=require('./simulate.cjs')

function watch(simulate){
  const orig=Game.prototype.update,tape=new Tape()
  let game,clock=0
  Game.prototype.update=function(dt,input){
    game=this
    tape.push(this,dt,dt,input,clock)
    orig.call(this,dt,input)
    clock+=dt
  }
  try{simulate()}finally{Game.prototype.update=orig}
  return {game,tape}
}
function verify(game,tape){
  const before=save(game)
  assert.ok(tape.length>0&&tape.length<10.41&&tape.bars.length<=22)
  for(const fps of [30,144]){
    const player=new Player(tape)
    for(let t=0;t<tape.length;t+=1/fps)player.advance(t)
    player.advance(tape.length)
    assert.equal(player.end,true)
    assert.equal(player.game.score,game.score)
    assert.deepEqual(save(player.game),before)
    assert.notEqual(game.p,player.game.p)
    assert.ok(Math.abs(player.time-tape.length)<1e-6)
    player.game.p.hp=-500
    assert.deepEqual(save(game),before)
  }
}
test('all four independent streams resume at the right draw and preserve object identity',()=>{
  const seq=makeRandom(-14078)
  for(let i=0;i<3142;i++)seq()
  const shadow=makeRandom(seq.state())
  for(let i=0;i<25;i++)assert.equal(shadow(),seq())
  const g=new Game({seed:241})
  g.p.hits=new Set([g.foes[0]])
  const twin=load(save(g),()=>{})
  assert.ok(twin.p.hits.has(twin.foes[0])&&!twin.p.hits.has(g.foes[0]))
})
for(const weapon of arsenal){
  test(weapon+' full campaign replay, crossing room, boon and purchase boundaries',()=>{
    for(const heat of [0,9]){
      const {game,tape}=watch(()=>play(29,'active',heat,null,{weapon,route:'101',extra:true,wager:true}))
      assert.ok(['dead','won'].includes(game.state))
      verify(game,tape)
    }
  })
  test(weapon+' eclipse replay stays deterministic after checkpoints and reinforcements',()=>{
    const {game,tape}=watch(()=>run(79,weapon))
    assert.ok(['dead','won'].includes(game.state))
    verify(game,tape)
  })
}
test('variable refresh rate, pointer travel, hit-stop, menu release, ult slowdown and restart',()=>{
  const g=new Game({sprint:true,weapon:'bow',seed:29}),tape=new Tape()
  const target={x:633,y:727}
  for(let i=0;i<120;i++)tape.push(g,1/60,1/60,{x:0,y:0,attack:false},0)
  assert.equal(tape.count,0)
  for(let i=0;i<900&&['ready','fight'].includes(g.state);i++){
    const dt=1/(i%3?120:42)
    if(i%29===5){tape.push(g,dt,0,null,i);continue}
    const elapsed=dt*(i%27<6?.14:1)
    target.x+=1
    const cmd={slash:i%10===2,attack:true,x:.25,y:.08,aim:.3,aimPoint:target,nova:i%61===24,target,ult:i%150===0}
    tape.push(g,dt,elapsed,cmd,i)
    // readCursor creates fresh coordinates on every event. Reuse the test
    // command object to also check that the tape owns its copy.
    g.update(elapsed,{...cmd,aimPoint:{...target},target:{...target}})
    if(i%54===18){tape.suspend();g.resetBuffers()}
  }
  assert.ok(tape.ready)
  verify(g,tape)
  tape.reset()
  assert.equal(tape.count,0)
  assert.equal(tape.bars.length,0)
  assert.equal(tape.ready,false)
})
test('tiny intervals and unsupported checkpoint content do not grow memory or interrupt play',()=>{
  const tape=new Tape(),g=new Game()
  g.begin()
  for(let i=0;i<1e4;i++)tape.push(g,.00002,.00002,{x:1},0)
  assert.ok(tape.count<=3000)
  tape.reset()
  g.bad=()=>{}
  tape.push(g,.02,.02,{x:1},0)
  assert.equal(tape.disabled,true)
  assert.doesNotThrow(()=>g.update(.02,{x:1}))
})
