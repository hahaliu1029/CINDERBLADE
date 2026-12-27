// Deterministic runs using normal movement, aim, skills and shop actions only.
// node tests/simulate.cjs 8 0 all all both      runs 8 seeds per combination
// node tests/simulate.cjs 5 1 bow 101 active    vault → forge → arena
// node tests/simulate.cjs 4 3 all all approach wager defense
'use strict'
const {Game, dir, dist, across, omen} = require('../engine.js')

const weapons = ['sword','bow','axe']
const routes = Array.from({length:8}, (_,i) => i.toString(2).padStart(3,'0'))
const branches = [['port','vault'], ['forge','kennel'], ['garden','arena']]
function itinerary(route) {
  if (!routes.includes(route)) throw new Error('Expected three route bits: 000 … 111')
  return ['chamber', ...branches.map((choices,i) => choices[route[i]]), 'throne']
}

// Fall back to the leftmost offer when none of the preferred boons is present.
const builds = {
  balanced:['edge','bolt','bite','sweep','quick','fury','star','life','revive','armor','nova','wing','ghost','soul','spark','rage','echo','orbit','burstStep','embers','mark'],
  power:['quick','fury','sweep','star','edge','embers','bolt','orbit','mark','rage'],
  defense:['armor','life','bite','revive','wing','burstStep','spark','rage','ghost','orbit'],
  casting:['rage','nova','echo','mark','spark','bolt','orbit','burstStep','ghost','embers'],
  first:[]
}
function walk(a) {
  const angle = Math.round(a / (Math.PI / 4)) * Math.PI / 4
  return { x: Math.round(Math.cos(angle)), y: Math.round(Math.sin(angle)) }
}

function closest(p, list) {
  let best = null, range = Infinity
  for (const item of list) {
    const distance = dist(p, item)
    if (distance < range) {
      best = item
      range = distance
    }
  }
  return best
}

function objective(g) {
  const art = g.stage.art
  const goals = {vault:'v', forge:'a', kennel:'h', throne:'a'}
  if (art !== 'arena' && !goals[art]) return null
  return closest(g.p,g.foes.filter(e=>e.hp>0 && e.state !== 'rise' &&
    (art === 'arena' ? e.champion : e.type === goals[art])))
}

function dodge(g) {
  const p = g.p
  if (p.dash || !p.charges) return null
  if (g.fetter && g.fetter.life < .46 && Math.abs(across(g.fetter,p))<=g.fetter.w)
    return {dash:true}
  const zone = g.zones.find(z => z.life < .17 && dist(z,p) < z.r)
  if (zone) return {dash:true, y:p.y < 510 ? 1 : -1}
  for (const e of g.foes) {
    if (e.state !== 'wind' || e.wait > .17) continue
    const d = dist(e,p)
    if (e.skill === 'beam' || e.skill === 'rush') {
      const lateral = Math.abs(d * Math.sin(dir(e,p)-e.dir))
      if (lateral > e.width || (e.skill === 'rush' && d > 275)) continue
      const a = e.dir+Math.PI/2
      // Prefer the side with more room to move.
      const towardCenter = (800-p.x)*Math.cos(a)+(510-p.y)*Math.sin(a)
      return {dash:true,...walk(towardCenter < 0 ? a+Math.PI : a)}
    }
    if (d < e.reach && e.skill !== 'cast') return {dash:true,...walk(dir(p,e))}
  }
  return null
}

// Reconsider every 150 ms. Both policies follow objectives. Active also reacts
// directly to enemy telegraphs. These are stress tests, not human win rates.
function decide(g, style) {
  const p=g.p, art=g.stage.art, active=style==='active'
  const seal=art==='port' && g.seals && closest(p,g.seals.filter(s=>!s.lit))
  const priority=objective(g)
  const target=priority || g.nearest(p)
  const bow=g.weapon==='bow', axe=g.weapon==='axe'
  const nearby=g.nearest(p,bow ? 620 : axe ? 270 : 235)
  const burst={ nova: !!nearby && !p.nova, ult: !!nearby && p.fury>=100 }
  if (burst.ult) burst.nova=false
  // Lunging with a melee attack can take the player off a seal.
  if (seal && dist(p,seal)<32) return burst
  if (active) {
    const evade=dodge(g)
    if (evade) return evade
  }
  if (seal) return {...walk(dir(p,seal)), ...burst}
  if (!target) return {attack:true}

  const a=dir(p,target), d=dist(p,target)
  const range=bow?565:axe?330:210
  const stop=bow?335:axe?170:118
  let movement=d>stop ? walk(a) : {}
  if (active && bow && !priority && d<145) movement=walk(a+Math.PI*.8)
  if (active && art==='vault' && priority && !bow && d>315 && p.charges && !p.dash)
    return {dash:true,...walk(a)}

  const attack=d<range || (!!g.rank('edge') && d<510)
  // Aim at a marked objective, otherwise rely on the game's auto-aim.
  const aim=priority || bow ? Math.round(a*24/Math.PI)*Math.PI/24 : undefined
  return {...movement,attack,aim,...burst}
}

function play(seed, style='active', heat=0, onStep=null, options={}) {
  const {weapon='sword', route='000', wager=false, extra=false, mode='ash', priority=builds.balanced} = options
  const path=itinerary(route)
  const events=[], choices=[], rooms=[]
  const g=new Game({seed,heat,weapon,mode,emit:event=>{
    if (['room','wave','rage','choose','end','revive','unseal','ultimate','lit','frenzy','howl','core'].includes(event.name)) events.push(event)
  }})
  function check(ok, message) {
    if (!ok) throw new Error([message,weapon,route,style,'heat='+heat,'seed='+seed,g.state,g.stage.art].join(' '))
  }
  check(g.weapon===weapon && g.mode===mode,'Requested loadout not selected')
  // Record a room only once, before shopping, regardless of bonus picks.
  function record() {
    check(g.stage.art===path[rooms.length], 'Unexpected room order')
    rooms.push({level:g.level, art:g.stage.art, wave:g.wave, time:g.stageTime,
      hp:g.p.hp, kills:g.kills, money:g.money, seals:g.sigils,
      picks:g.state==='choose'?g.picksLeft:0})
  }
  let purchases=0, forks=0, wagers=0
  for (let tick=0;tick<2400;tick++) {
    onStep?.(g)
    if (g.state==='choose') {
      record()
      if (g.p.hp<g.p.maxHp) g.buy('heal')
      if (extra && g.buy('extra')) {
        purchases++
        rooms.at(-1).picks++
      }
      let picks=0
      while (g.state==='choose') {
        check(++picks<=3, 'Shop failed to advance')
        const ids=g.options.map(b=>b.id)
        const chosen=priority.find(id=>ids.includes(id)) || ids[0]
        choices.push(chosen)
        check(g.choose(ids.indexOf(chosen)), 'Failed to take boon')
      }
      check(picks===rooms.at(-1).picks, 'Unexpected number of boons')
    }
    if (g.state==='route') {
      check(forks<3, 'Unexpected fourth fork')
      const branch=Number(route[forks++])
      const bet=wager && g.p.hp>g.wagerCost
      if (bet) wagers++
      check(g.enter(branch,bet) && g.state==='ready', 'Route choice rejected')
      check(g.stage.art===path[forks], 'Route led to wrong arena')
    }
    if (['won','dead'].includes(g.state)) {
      record()
      break
    }
    const input=decide(g,style)
    for (let frame=0;frame<9;frame++) {
      g.update(1/60,input)
      input.nova=input.dash=input.ult=false
    }
  }
  const stalled=['won','dead'].includes(g.state) ? null : {
    room:g.stage.art, position:[g.p.x,g.p.y], enemies:g.foes.map(e=>[e.type,e.hp]),
    lit:g.seals?.map(s=>s.lit)
  }
  return {seed,style,weapon:g.weapon,mode:g.mode,route,heat,wager,state:g.state,level:g.level,
    hp:g.p.hp,kills:g.kills,seconds:Math.round(g.t),taken:g.taken,combo:g.bestCombo,
    money:g.money,choices,rooms,events,purchases,forks,ultimates:g.ults,wagers,stalled,
    score:g.score, perfects:g.perfects,rewards:g.rewards.map(r=>r.art)}
}

function simulate(n, heat, selectedWeapons, selectedRoutes, styles, wager=false, build='balanced', mode='ash') {
  const result=[]
  for (const weapon of selectedWeapons) for (const route of selectedRoutes) for (const style of styles) {
    const runs=Array.from({length:n},(_,i)=>play(i+1,style,heat,null,{weapon,route,wager,mode,extra:true,priority:builds[build]}))
    const wins=runs.filter(r=>r.state==='won')
    const stalled=runs.filter(r=>r.stalled)
    const mean=(rs,k)=>rs.length ? Math.round(rs.reduce((s,r)=>s+r[k],0)/rs.length) : '-'
    const total=k=>runs.reduce((s,r)=>s+r[k],0)
    result.push({weapon, route, style, heat, wager, runs:n, wins:wins.length,
      reachedBoss:runs.filter(r=>r.level===4).length, winSeconds:mean(wins,'seconds'),
      damageTaken:mean(runs,'taken'), ultimates:total('ultimates'), extraPicks:total('purchases'), wagers:total('wagers'),
      stalled:stalled.length})
    for (const r of stalled) console.error({weapon,route,style,heat,seed:r.seed,...r.stalled})
  }
  return result
}

if (require.main===module) {
  const [count='8', difficulty='0', weapon='all', route='all', style='both', risk='normal', build='balanced', mode='ash']=process.argv.slice(2)
  const n=Number(count), heat=Number(difficulty)
  if (!Number.isSafeInteger(n) || n<1 || !Number.isInteger(heat) || heat<0 || heat>9 ||
      ![...weapons,'all'].includes(weapon) || ![...routes,'all'].includes(route) ||
      !['approach','active','both'].includes(style) || !['normal','wager'].includes(risk) ||
      !Object.hasOwn(builds,build) || !Object.hasOwn(omen,mode))
    throw new Error('Usage: node tests/simulate.cjs 8 0 [all|sword|bow|axe] [all|000…111] [both|approach|active] [normal|wager] [balanced|power|defense|casting|first] [ash|blood|aegis]')
  const rows=simulate(n,heat,weapon==='all'?weapons:[weapon],route==='all'?routes:[route],
    style==='both'?['approach','active']:[style],risk==='wager',build,mode)
  console.table(rows)
  const total=key=>rows.reduce((a,r)=>a+r[key],0)
  console.log({build,mode,runs:total('runs'),wins:total('wins'),stalled:total('stalled')})
  if (total('stalled')) process.exitCode=1
}
module.exports={play,simulate,itinerary,weapons,routes,decide}
