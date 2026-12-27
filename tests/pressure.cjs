// Repeatable encounter fixtures. Keep health, inventory, enemy RNG and
// starting positions fixed. Compare control strategies, not human win rates.
'use strict'
const {decide}=require('./simulate.cjs')
const {Game,dist,objectives}=require(process.env.ENGINE||'../engine.js')
function battle(stage,seed,weapon='sword'){
  const g=new Game({seed,weapon})
  g.level={vault:1,kennel:2,arena:3,throne:4}[stage]
  g.route[g.level-1]=objectives.find(s=>s.art===stage)
  if(g.level>2)g.legacy.kennel=true
  if(g.level>3)g.legacy.arena=true
  g.room()
  g.p.fury=100
  if(g.level>1){
    Object.assign(g.inventory,{orbit:1,armor:1,bite:1,soul:1})
    Object.assign(g.links,{ward:true,souls:true})
    if(g.level>2){g.inventory.life=1;g.p.maxHp=135}
  }
  g.p.hp=[0,72,82,100,121][g.level]
  return g
}
function measure(stage,style,seed,weapon){
  const g=battle(stage,seed,weapon)
  let elapsed=0,close=0,sample=0,run=0,worst=0,edge=0
  for(let j=0;j<360;j++){
    const input=style==='hold'?{attack:true}:decide(g,style)
    for(let frame=0;frame<9;frame++){
      g.update(1/60,input)
      input.nova=input.dash=input.ult=false
      if(g.state!=='fight')return {elapsed,close,sample,worst,edge,damage:g.taken,state:g.state,hp:g.p.hp,perfect:g.perfects}
      elapsed=g.stageTime
      const foes=g.foes.filter(e=>e.champion||'khv'.includes(e.type))
      const d=Math.min(...foes.map(e=>dist(e,g.p)))
      if(foes.length&&!g.p.dash){
        sample++
        if(d<62){close++;worst=Math.max(worst,++run)}else run=0
        if(d<23)edge++
      }else run=0
    }
  }
  return {elapsed,close,sample,worst,edge,damage:g.taken,state:'timeout',hp:g.p.hp,perfect:g.perfects}
}
function matrix(count,arms=['sword']){
  const result=[]
  for(const weapon of arms)for(const room of ['vault','kennel','arena','throne'])for(const style of ['hold','approach','active']){
    const all=Array.from({length:count},(_,i)=>measure(room,style,i+1,weapon))
    const sum=(rows,key)=>rows.reduce((n,s)=>n+s[key],0),wins=all.filter(s=>s.state==='clear')
    result.push({weapon,room,style,n:all.length,wins:wins.length,success:wins.length?+(sum(wins,'elapsed')/wins.length).toFixed(2):null,
      hp:Math.round(sum(all,'hp')/count),hits:Math.round(sum(all,'damage')/count),
      close:+(100*sum(all,'close')/sum(all,'sample')).toFixed(2),longest:Math.max(...all.map(o=>o.worst)),overlap:sum(all,'edge'),
      perfect:+(sum(all,'perfect')/count).toFixed(1)})
  }
  return result
}
if(require.main===module){
  const [n='24',weapons='sword']=process.argv.slice(2)
  console.table(matrix(+n,weapons.split(',')))
}
module.exports={battle,measure,matrix}
