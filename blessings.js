/* Read-only labels for a possible pick and for the current codex. */
(function(scope){
  'use strict'
  const en=scope.AshEnglish===true
  // Range, third attack, and (where different) the reforged third attack.
  const attacks=en?{
    sword:['Slash radius','spin','double spin'],bow:['Bow range','3 arrows','5 arrows'],axe:['Axe range','twin axes']
  }:{
    sword:['斩击半径','环斩','双重环斩'],bow:['弓箭射程','三箭齐射','五箭齐射'],axe:['飞斧距离','双斧']
  }
  function describe(g,b,pick){
    const held=g.rank(b.id)
    const taking=pick&&held<b.max
    const rank=taking?held+1:held||1
    // Keep pairs of long stat changes together on narrow cards.
    const arrow=b.id==='sweep'||b.id==='nova'&&held?'→':' → '
    // Show a starting value only for stats the player already has before taking the card.
    const value=(at,baseline=false)=>taking&&(held||baseline)?at(held)+arrow+at(rank):at(rank)
    const points=n=>value(r=>n*r)
    const bonus=n=>value(r=>'+'+n*r+'%')
    const {skill,attack,ult}=g.loadout
    const special=en?skill:'绝技「'+skill+'」'
    const [reach,base,forged=base]=attacks[g.weapon]
    const third=g.legacy.forge?forged:base
    switch(b.id){
      case 'fury': {
        const blood=g.mode==='blood'
        const power=value(r=>(100+35*r+(blood?35:0))/100,true)
        return en?attack+' damage '+power+'×'+(blood?' (incl. Blood)':''):
          '普攻「'+attack+'」伤害 '+power+' 倍'+(blood?'（含血契）':'')
      }
      case 'bolt':{
        const damage=points(40)
        return en?'3rd attack ('+third+') zaps up to 4 foes for '+damage+' each.':
          '第三击'+third+'引雷，最多 4 名敌人各受 '+damage+' 点伤害'
      }
      case 'life':{
        const cap=taking?g.p.maxHp+' → '+(g.p.maxHp+35):'+'+35*rank
        return en?'Max HP '+cap+'. Heal 35 HP'+(taking?' now.':' per pick.'):
          '生命上限 '+cap+(taking?'，立即恢复 35 点生命':'，每次选取恢复 35 点生命')
      }
      case 'quick':
        return (en?attack+' attack speed ':'普攻「'+attack+'」攻速 ')+bonus(25)
      case 'armor':
        return (en?'Damage reduction ':'受到的伤害降低 ')+value(r=>100*(1-.75**r)+'%')
      case 'wing':{
        const charges=value(r=>g.maxDash+r-held,true)
        return (en?'Dashes '+charges+' · Move speed ':'冲刺上限 '+charges+' 次，移速 ')+bonus(15)
      }
      case 'ghost':{
        const damage=points(42),rate=bonus(25)
        return en?'Dash through foes for '+damage+'. Recharge '+rate+'.':
          '冲刺穿敌伤害 '+damage+'，充能速度 '+rate
      }
      case 'nova':{
        const power=value(r=>(100+60*r)/100)
        const delay=value(r=>g.novaDelay-1.5*(r-held),true)
        return en?special+' damage '+power+'× · Cooldown '+delay+'s':
          special+'伤害 '+power+' 倍，冷却 '+delay+' 秒'
      }
      case 'soul':{
        const damage=points(38)
        return en?'Slain foes explode for '+damage+' damage.':
          '敌人死亡时爆炸，对周围敌人造成 '+damage+' 点伤害'
      }
      case 'bite':{
        const heal=points(3)
        return en?'Heal '+heal+' HP per kill.':'每次击杀恢复 '+heal+' 点生命'
      }
      case 'star': {
        const crown=g.legacy.arena
        const chance=value(r=>(7+22*r+(crown?20:0))+'%',true)
        const damage=crown?2.5:2
        return en?'Crit chance '+chance+' · Crit damage '+damage+'×':
          '暴击率 '+chance+'，暴击造成 '+damage+' 倍伤害'
      }
      case 'edge':{
        const damage=points(18)
        return en?'Each attack fires a piercing blade for '+damage+' damage.':
          '每次普攻追加一道穿透剑气，造成 '+damage+' 点伤害'
      }
      case 'revive':{
        const hp=Math.ceil(g.p.maxHp/2)
        if(en)return g.revived?'Spent. Restored half HP, cast Nova and gave 2.4s immunity.':
          'Revive once at half HP ('+hp+'). Cast Nova. Immune for 2.4s.'
        return g.revived?'本局已触发。免死时恢复半血，无敌 2.4 秒并释放炎爆':
          '免死一次，恢复半血（'+hp+' 点），无敌 2.4 秒并释放炎爆'
      }
      case 'sweep':{
        const range=bonus(32),damage=bonus(40)
        return en?reach+' '+range+' · 3rd ('+third+') damage '+damage:
          reach+range+'，第三击'+third+'伤害'+damage
      }
      case 'embers':{
        const damage=points(7)
        return en?'Attacks burn foes 4 times, every 0.5s for '+damage+' damage.':
          '普攻命中后灼烧 4 次，每半秒造成 '+damage+' 点伤害'
      }
      case 'orbit':
        return en?'Two orbiting stars hit for 24, once per foe every 0.38s.':
          '两颗冥星绕身，碰撞造成 24 点伤害，同一目标间隔 0.38 秒'
      case 'burstStep':{
        const damage=points(85)
        return en?'Dash leaves a mine. After 0.42s it deals '+damage+' damage.':
          '冲刺时在起点埋雷，0.42 秒后造成 '+damage+' 点伤害'
      }
      case 'rage':
        return en?'Fury gain +45%. '+ult+' heals 12 HP.':'怒气获取 +45%，施放奥义「'+ult+'」恢复 12 点生命'
      case 'echo':
        return en?'3rd ('+third+') cuts '+special+' cooldown by 1s on first hit.':
          '第三击'+third+'首次命中时，'+special+'冷却缩短 1 秒'
      case 'mark': {
        const rescue=g.rank('revive')&&!g.revived||g.legacy.garden&&!g.moonUsed
        if(en)return special+(rescue?' & revival Nova mark':' marks')+' for 5s. Attacks blast for 28.'
        return special+(rescue?'或免死炎爆标记':'标记敌人')+' 5 秒，普攻追击引发 28 点爆炸'
      }
      case 'spark':
        return en?'Perfect Dodge zaps up to 4 foes for 70 damage each.':
          '完美闪避引发连锁闪电，最多 4 名敌人各受 70 点伤害'
    }
  }
  const api={offer:(g,b)=>describe(g,b,true),detail:(g,b)=>describe(g,b,false)}
  if(typeof module==='object'&&module.exports)module.exports=api
  else scope.AshBlessings=api
})(globalThis)
