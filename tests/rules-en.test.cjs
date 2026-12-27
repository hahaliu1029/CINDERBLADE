'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const vm=require('node:vm')

function load(english){
  const scope=vm.createContext(english===undefined?{}:{AshEnglish:english})
  for(const file of ['engine','blessings','rules-en']){
    vm.runInContext(readFileSync(require.resolve('../'+file+'.js'),'utf8'),scope)
  }
  return {...scope.Tartarus,...scope.AshBlessings}
}
const en=load(true),zh=load()
const card=id=>en.boons.find(b=>b.id===id)
const snapshot=g=>JSON.stringify([g,g.random.state(),g.draws.state(),g.crits.state(),g.pack.state()])
function plain(text,limit){
  assert.ok(text&&text.length<=limit,text)
  assert.doesNotMatch(text,/[\p{Script=Han}，。、「」（）　<>\r\n]|undefined|NaN|\.\d{4}/u)
}
test('English is opt-in and preserves all rule data, shared references and public keys',()=>{
  const off=load(false)
  assert.equal(JSON.stringify(off),JSON.stringify(zh))
  assert.equal(zh.weapons.sword.name,'狱火剑')
  assert.equal(new zh.Game({seed:1}).description,'波次  1 / 2')
  assert.equal(en.weapons.sword.name,'Hellfire Sword')
  assert.equal(en.weapons.bow.name,'Sunbow')
  assert.equal(en.weapons.axe.name,'Tide Axe')
  assert.equal(en.trial.name,'100 Kills')
  const limits={name:13,attack:8,skill:10,ult:10,style:22,basic:80,special:70,finisher:70,forge:60,
    tag:8,goal:20,desc:85,prize:13,benefit:36}
  const masked=(key,v)=>Object.hasOwn(limits,key)?'*':v
  assert.equal(JSON.stringify(en,masked),JSON.stringify(zh,masked))
  for(const item of [...en.objectives,en.trial,...Object.values(en.types),...Object.values(en.weapons),
    ...en.boons,...en.unions,...Object.values(en.omen)]){
    for(const [key,v] of Object.entries(item))if(Object.hasOwn(limits,key)){
      const boss=key==='name'&&(item===en.types.h||item===en.types.k)
      plain(v,boss?29:item===en.weapons.sword&&key==='name'?14:limits[key])
    }
  }
  for(const [i,pair] of en.forks.entries()){
    assert.equal(pair[0],en.stages[i+1])
    for(const room of pair)assert.ok(en.objectives.includes(room))
  }
  assert.equal(Object.getOwnPropertyDescriptor(en.Game.prototype,'description').set,undefined)
})

test('all Boon ranks, weapons and pacts show matching numbers without consuming random draws',()=>{
  // English uses digits for third attacks, arrow counts and the half-second burn.
  const numbers=s=>s.replace(/3rd|[35] arrows/g,'').replace('半秒','0.5s').match(/\d+(?:\.\d+)?/g)
  const flags=[false,true]
  for(const mode of Object.keys(en.omen))for(const weapon of en.arsenal)
  for(const forge of flags)for(const arena of flags)for(const garden of flags){
    const opts={seed:47,mode,weapon}
    const g=new en.Game(opts),original=new zh.Game(opts)
    for(const game of [g,original])Object.assign(game.legacy,{forge,arena,garden})
    for(const b of en.boons){
      const source=zh.boons.find(x=>x.id===b.id)
      for(let rank=0;rank<=b.max;rank++){
        g.inventory[b.id]=original.inventory[b.id]=rank
        const before=snapshot(g)
        const preview=en.offer(g,b),current=en.detail(g,b)
        assert.equal(snapshot(g),before)
        plain(preview,60)
        plain(current,60)
        assert.deepEqual(numbers(preview),numbers(zh.offer(original,source)),preview)
        assert.deepEqual(numbers(current),numbers(zh.detail(original,source)),current)
        assert.doesNotMatch(current,/→/)
        if(rank===b.max)assert.equal(preview,current)
        else if(rank)assert.match(preview,/→/)
      }
      delete g.inventory[b.id]
      delete original.inventory[b.id]
    }
  }
})

test('identical inputs keep both languages in sync through combat and a Boon draw',()=>{
  for(const weapon of en.arsenal)for(const sprint of [false,true]){
    const opts={weapon,sprint,seed:225}
    const g=new en.Game(opts),original=new zh.Game(opts)
    for(const game of [g,original]){
      for(let frame=0;frame<120;frame++){
        game.update(1/60,{x:1,attack:true,dash:frame===12,nova:frame===70})
      }
    }
    assert.equal(snapshot(g),snapshot(original))
    assert.equal(en.challengeCode(g),zh.challengeCode(original))
    g.between()
    original.between()
    assert.deepEqual(Array.from(g.options,b=>b.id),Array.from(original.options,b=>b.id))
    assert.equal(g.draws.state(),original.draws.state())
  }
})

test('weapon names and descriptions track Reforge, Aegis, Blood and both death saves',()=>{
  for(const [weapon,basic,forged] of [['sword','spin','double spin'],['bow','3 arrows','5 arrows'],['axe','twin axes','twin axes']]){
    const g=new en.Game({seed:53,weapon,mode:'aegis'})
    const offer=id=>en.offer(g,card(id))
    assert.match(offer('nova'),/9 → 7.5s/)
    assert.ok(offer('rage').includes(g.loadout.ult))
    for(const id of ['nova','echo','mark'])assert.ok(offer(id).includes(g.loadout.skill))
    for(const id of ['bolt','sweep','echo'])assert.ok(offer(id).includes('('+basic+')'))
    g.legacy.forge=true
    for(const id of ['bolt','sweep','echo'])assert.ok(offer(id).includes('('+forged+')'))
  }
  const g=new en.Game({seed:53,mode:'blood'})
  g.begin()
  g.inventory.fury=1
  assert.match(en.offer(g,card('fury')),/1.7 → 2.05×.*Blood/)
  g.inventory.revive=1
  g.legacy.garden=true
  assert.match(en.detail(g,card('revive')),/38/)
  g.hurt(200,0)
  assert.match(en.detail(g,card('revive')),/Spent/)
  assert.match(en.offer(g,card('mark')),/revival Nova/)
  g.p.invul=0
  g.hurt(200,0)
  assert.doesNotMatch(en.offer(g,card('mark')),/revival Nova/)
})

test('both sides of every fork, boss phases, countdowns and receipts use English',()=>{
  const g=new en.Game({seed:11})
  assert.equal(g.description,'Wave 1 / 2')
  for(const [i,pair] of en.forks.entries())for(const room of pair){
    g.level=i+1
    g.route[i]=room
    g.room()
    plain(g.description,29)
    if(room.art==='port'){g.seals[0].lit=true;assert.match(g.description,/1 \/ 3/)}
    if(room.art==='vault'){g.stageTime=13;assert.match(g.description,/112/)}
    if(room.art==='forge'){g.foes.find(e=>e.core).hp=0;assert.match(g.description,/1 \/ 3/)}
    if(room.art==='kennel'){
      assert.match(g.description,/Ironfang/)
      g.hunt.phase=2
      assert.match(g.description,/Enraged/)
      g.companion={}
      assert.match(g.description,/by your side/)
    }
    if(room.art==='garden'){g.stageTime=12.5;assert.match(g.description,/10s left/)}
    if(room.art==='arena'){g.guard[0].hp=0;assert.match(g.description,/Enraged/)}
    g.award()
    plain(g.receipt,70)
    assert.ok(g.receipt.startsWith(room.prize))
    if(room.art==='vault')assert.equal(g.rewards.at(-1).desc,'Gold +112')
    if(room.art==='forge')assert.equal(g.rewards.at(-1).desc,g.loadout.forge)
  }
  g.level=4
  g.room()
  assert.equal(g.description,'Acheron · King of the Eclipse')
  g.spawn('a',500,500)
  assert.match(g.description,/Soul Altars · 1 \/ 2/)
  const trial=new en.Game({seed:11,sprint:true})
  assert.equal(trial.description,'60s · 0 / 100 kills')
  trial.t=4.2
  for(const n of en.checkpoints){
    trial.kills=n
    trial.horde(0)
    plain(trial.receipt,70)
    assert.equal(trial.description,'56s left · '+n+' / 100 kills')
    if(n===22)assert.ok(trial.receipt.includes(trial.loadout.forge))
    else if(n===40)assert.match(trial.receipt,/40 kills .*strike twice.*Dash/)
    else if(n===62)assert.match(trial.receipt,/Ironfang/)
    else if(n===82)assert.match(trial.receipt,/82 kills .*three times.*Leave the ring/)
    else assert.match(trial.receipt,/move or attack/)
    assert.ok(trial.choose(0))
  }
})

test('a multi-kill across a lightning milestone shows the live total and actual strike count',()=>{
  for(const rules of [zh,en]){
    for(const [checkpoint,kills,hint] of [[2,43,rules===en?/twice/:/两次/],[4,86,rules===en?/three times/:/三次/]]){
      const trial=new rules.Game({sprint:true,seed:21})
      trial.checkpoint=checkpoint
      trial.kills=kills
      trial.horde(0)
      assert.equal(trial.state,'choose')
      assert.ok(trial.receipt.startsWith(kills+' '))
      assert.match(trial.receipt,hint)
    }
  }
})
