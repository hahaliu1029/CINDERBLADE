'use strict'
// node --test tests/crowns.test.cjs
// Two independent input paths per weapon. One reads the fixed key logs, the
// other re-derives inputs from state. No state writes or snapshot restoration.
const {Game,challengeFrom,challengeCode}=require('../engine.js')
const guide=require('./crowns/guide.cjs')
const assert=require('node:assert/strict')
function keyboard(keys,prev) {
  assert.match(keys,/^[WASDJEQK]*$/)
  const down=k=>keys.includes(k),tap=k=>down(k)&&!prev.includes(k)
  return {x:+down('D')-down('A'),y:+down('S')-down('W'),attack:down('J'),
    slash:tap('J'),dash:tap('K'),nova:tap('E'),ult:tap('Q')}
}
function replay(log,g){
  let prev='',frames=0
  for(const block of log.actions){
    if(typeof block[0]==='number'){
      const [n,keys]=block
      for(let f=0;f<n;f++){
        assert.notEqual(g.state,'choose')
        g.update(1/60,keyboard(keys,prev))
        prev=keys
        frames++
      }
    }else{
      prev=''
      for(const op of block){
        assert.equal(g.state,'choose')
        if(op==='extra')assert.ok(g.buy('extra'))
        else assert.ok(g.choose(g.options.findIndex(o=>o.id===op)))
      }
    }
  }
  assert.equal(frames,log.frames)
}
function play(g,opts,dt=()=>1/60){
  const action=guide(opts)
  let prev=''
  for(let i=0;i<10000&&!['won','dead'].includes(g.state);i++){
    const k=action(g)
    if(g.state==='choose'){
      if(k==='extra')assert.ok(g.buy('extra'))
      else assert.ok(g.choose(+k.at(-1)))
      prev=''
    }else{
      g.update(dt(g,i),keyboard(k,prev))
      prev=k
    }
  }
  return g
}
function verify(g,log){
  assert.equal(challengeCode(g),log.code)
  assert.equal(g.state,'won')
  assert.equal(g.kills,100)
  assert.equal(g.taken,0)
  assert.equal(g.bestCombo,log.combo)
  assert.equal(g.score,log.score)
  assert.equal(g.perfects,log.perfects)
  assert.equal(+g.t.toFixed(4),log.t)
  assert.deepEqual(g.crowns,log.crowns)
  assert.equal(g.crowns.count,3)
}
const test=require('node:test')
for(const weapon of ['bow','sword','axe']){
  test(weapon+' can earn all three crowns with normal 60Hz input, both from the saved keys and the live pilot',()=>{
    const log=require('./crowns/'+weapon+'.json')
    const code=log.code+(weapon==='bow'?'+12731':'')
    const fixed=new Game(challengeFrom(code)),adaptive=new Game(challengeFrom(code))
    replay(log,fixed)
    verify(fixed,log)
    play(adaptive)
    verify(adaptive,log)
    assert.equal(fixed.t,adaptive.t)
  })
}
