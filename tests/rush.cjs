// 20 seeds × 3 weapons × 3 strategies. Only regular player and shop inputs.
// node tests/rush.cjs 20 0 all all    or    node tests/rush.cjs 20 0 axe chase
// Optional control: node tests/rush.cjs 20 0 all plain (only basic attack + first card).
'use strict'
const {Game, arsenal, dir, dist, checkpoints} = require('../engine.js')
const strategies=['hold','chase','active']
// Separate control. It is the same pilot as 'active' with a single
// additional input: dodge a shade bolt that would hit the hero.
const boons=['bolt','soul','edge','quick','fury','sweep','bite','star','rage','orbit','burstStep','nova','mark','ghost','embers','wing','armor','echo','life','spark','revive']

function walk(a) {
  const angle=Math.round(a/(Math.PI/4))*Math.PI/4
  return {x:Math.round(Math.cos(angle)),y:Math.round(Math.sin(angle))}
}

// Basic hold never presses a direction. Chase uses movement to close distance.
// Active also dashes around imminent attacks and between distant groups.
function decide(g, strategy) {
  if (strategy==='plain') return {attack:true}
  if (strategy==='watch') {
    const z=g.zones.find(z=>z.kind==='shade'&&z.life<.23&&dist(z,g.p)<=z.r)
    if(z&&g.p.charges&&!g.p.dash&&!g.p.ult)return {dash:true,x:g.p.x>800?-1:1,attack:true}
    strategy='active'
  }
  const p=g.p, foe=g.nearest(p)
  if (!foe) return {attack:true}
  const a=dir(p,foe), d=dist(p,foe)
  const bow=g.weapon==='bow', axe=g.weapon==='axe'
  const ready=d<(bow?700:axe?295:230)
  const ult=ready && g.chargeReady
  const skills={ult,nova:ready&&!ult&&!p.nova}
  if (strategy==='hold') return {attack:true,...skills}
  if (strategy==='active' && p.charges && !p.dash && !p.ult) {
    const threat=g.foes.find(e=>e.state==='wind' && e.wait<=.17 &&
      (e.skill==='rush'?dist(p,e)<280:e.skill!=='cast' && dist(p,e)<e.reach))
    if (threat) {
      const side=threat.skill==='rush'||threat.skill==='beam'
      return {dash:true,...walk(side ? threat.dir+Math.PI/2 : dir(p,threat))}
    }
    if (!bow && d>335) return {dash:true,...walk(a)}
  }
  const move=d>(bow?295:axe?170:118) ? walk(a) : {}
  const attack=d<(bow?925:axe?365:216) || (!!g.rank('edge') && d<490)
  return {...move,attack,...skills}
}

function shop(g, strategy, log) {
  if(strategy!=='plain'){
    log.heal=g.p.hp<g.p.maxHp-8&&g.buy('heal')
    const price=g.extraPrice
    if(g.money>=price&&g.buy('extra'))log.extra=price
  }
  let picks=0
  while(g.state==='choose') {
    if(++picks>3) throw new Error('Upgrade screen did not advance')
    let best=-Infinity, choice=0
    for(let i=0;strategy!=='plain'&&i<g.options.length;i++){
      const id=g.options[i].id, group=g.family(id)
      const link=group && !g.links[group.id] && g.progress(group)===1 && !g.rank(id)
      const score=boons.length-boons.indexOf(id)+((strategy==='active'||strategy==='watch') && link?10:0)
      if(score>best){best=score;choice=i}
    }
    log.cards.push(g.options[choice].name)
    if(!g.choose(choice)) throw new Error('Upgrade rejected')
  }
  if(g.state!=='ready') throw new Error('Unexpected post-upgrade state: '+g.state)
}

function run(seed,weapon,strategy='active',heat=0) {
  const g=new Game({seed,weapon,sprint:true,heat})
  const milestones=[], splits=[]
  let maxEnemies=0,emptySeconds=0
  for(let tick=0;tick<450;tick++) {
    if(g.state==='won'||g.state==='dead')break
    if(g.state==='choose'){
      milestones.push({kills:g.kills,time:g.t,cards:[]})
      shop(g,strategy,milestones.at(-1))
    }
    maxEnemies=Math.max(maxEnemies,g.foes.length)
    const noEnemies=!g.nearest(g.p)
    const start=g.t
    const input=decide(g,strategy)
    for(let frame=0;frame<9;frame++) {
      g.update(1/60,input)
      input.ult=input.nova=input.dash=false
    }
    if(noEnemies)emptySeconds+=g.t-start
    if(splits.length<3 && g.t>=15*(splits.length+1)-1e-6)splits.push(g.kills)
  }
  const outcome=g.state==='won'?'won':g.state==='dead'?(g.expired?'timeout':'death'):'stalled'
  return {seed,weapon,strategy,heat,outcome,seconds:g.t,kills:g.kills,hp:g.p.hp,score:g.score,
    combo:g.bestCombo,perfects:g.perfects,taken:g.taken,crowns:g.crowns.count,maxEnemies,milestones,splits,links:g.activeLinks.map(link=>link.id),picks:g.bestowed,ults:g.ults,emptySeconds}
}

function summary(runs) {
  const mean=(arr,get)=>arr.length?Number((arr.reduce((s,r)=>s+get(r),0)/arr.length).toFixed(2)):null
  const count=label=>runs.filter(r=>r.outcome===label).length
  const wins=runs.filter(r=>r.outcome==='won')
  const sorted=[...runs].sort((a,b)=> {
    if(a.outcome==='won' && b.outcome==='won')return a.seconds-b.seconds
    return b.kills-a.kills||b.seconds-a.seconds
  })
  const best=sorted[0]
  const worst=sorted.at(-1)
  const stamp=r=>r.seed+' / '+r.kills+' / '+r.seconds.toFixed(2)
  return {weapon:runs[0].weapon,strategy:runs[0].strategy,n:runs.length,wins:wins.length,
    timeout:count('timeout'),death:count('death'),stalled:count('stalled'),
    meanKills:mean(runs,r=>r.kills),meanWinTime:mean(wins,r=>r.seconds),
    best:stamp(best),worst:stamp(worst),links:mean(runs,r=>r.links.length),
    drafts:mean(runs,r=>r.milestones.length),missingDrafts:wins.filter(r=>r.milestones.length!==checkpoints.length).length,
    overkill:runs.filter(r=>r.kills>100).length,emptySeconds:mean(runs,r=>r.emptySeconds),
    killsAt:[0,1,2].map(i=>mean(runs,r=>r.splits[i]??r.kills))}
}

if (require.main===module){
  const [n='20',difficulty='0',weapon='all',strategy='all']=process.argv.slice(2)
  const heat=Number(difficulty)
  if(!Number.isSafeInteger(+n)||+n<1||!Number.isInteger(heat)||heat<0||heat>9||
     ![...arsenal,'all'].includes(weapon)||![...strategies,'plain','watch','all'].includes(strategy))
    throw new Error('Expected: node tests/rush.cjs 20 0 [all|sword|bow|axe] [all|hold|chase|active|watch|plain]')
  for (const style of strategy==='all'?strategies:[strategy]) {
    for (const id of weapon==='all'?arsenal:[weapon]) {
      const runs=Array.from({length:+n},(_,i)=>run(i+1,id,style,heat))
      const stats=summary(runs)
      console.log(JSON.stringify(stats))
      if(stats.stalled) process.exitCode=1
    }
  }
}
module.exports={run,summary,strategies,checkpoints}
