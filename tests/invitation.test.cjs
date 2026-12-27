'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {Game,arsenal,omen,invitationCode,challengeFrom,challengeCode}=require('../engine.js')

test('base codes stay compatible, a score suffix locks a target without buffing either side',()=>{
  for(const sprint of [true,false])for(const mode of Object.keys(omen))for(const weapon of arsenal)for(const heat of [0,5,9]){
    const g=new Game({seed:4294967295,sprint,mode,weapon,heat})
    const base=challengeCode(g),original=challengeFrom(base)
    assert.equal(base.length,12)
    assert.equal(new Game(original).targetScore,null)
    g.scoreBase=9115
    g.kills=35
    g.bestCombo=56
    const code=invitationCode(g)
    const config=challengeFrom(code.toLowerCase())
    assert.deepEqual(config,{...original,targetScore:g.score})
    const rival=new Game(config)
    assert.equal(rival.score,0)
    assert.equal(rival.targetScore,g.score)
    assert.equal(rival.sprint,sprint)
    assert.deepEqual(rival.foes,g.foes)
    assert.equal(rival.equip('axe'),false)
    assert.equal(challengeCode(rival),base)
  }
})
test('an invitation can be returned with a new score, preserving seed and weapon',()=>{
  const sender=new Game({weapon:'bow',sprint:true,seed:29})
  const reply=new Game(challengeFrom(invitationCode(sender)))
  assert.equal(reply.targetScore,0)
  reply.kills=17
  assert.equal(invitationCode(reply),'X100-000000T+1700')
  const rival=new Game(challengeFrom(invitationCode(reply)))
  assert.equal(rival.targetScore,1700)
  assert.equal(rival.seed,29)
  assert.equal(rival.weapon,'bow')
})
test('only bounded decimal scores are accepted',()=>{
  const code='J210-00000AE'
  for(const suffix of ['+','+01','+1.3','++23','+-2','+1000000','+<x>','+8/29','+1\nabc']){
    assert.equal(challengeFrom(code+suffix),null)
  }
  assert.equal(challengeFrom(code+'+999999').targetScore,999999)
  assert.equal(new Game({targetScore:50}).targetScore,null)
})
