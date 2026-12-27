/* Combat simulation. Positions are feet on the floor, with a foreshortened y axis. */
(function (scope) {
  'use strict'
  const en = scope.AshEnglish===true
  const Z = 0.69, TAU = 2 * Math.PI
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
  const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / Z)
  const dir = (a, b) => Math.atan2((b.y - a.y) / Z, b.x - a.x)
  const inArc = (a, b, arc) => Math.cos(a - b) > Math.cos(arc / 2)
  function walk(p, a, d) {
    p.x += Math.cos(a) * d
    p.y += Math.sin(a) * d * Z
  }
  // Margins follow the raised foreground stonework in each painting. The
  // oblique faces start at different heights (chains, bull heads, pillars).
  const ledges = {
    chamber:[201,552,1.09,656,395],port:[201,526,1.33,667,421],vault:[198,547,1.16,654,407],
    forge:[202,532,1.17,660,404],garden:[208,542,1.26,661,413],
    throne:[203,510,1.22,653,410],kennel:[199,546,1.31,660,417],arena:[186,553,1.07,660,391]
  }
  function constrain(p,art='chamber') {
    if(art==='eclipse'){
      // Preserve the original octagonal challenge arena and its seeds.
      p.y=clamp(p.y,274,786)
      const m=176+Math.max(0,p.y-612)*.92
      p.x=clamp(p.x,m,1600-m)
      return
    }
    p.y=clamp(p.y,art==='garden'?302:282,772)
    const [side,corner,slope,base,low] = ledges[art]||ledges.chamber
    const near=side+Math.max(0,Math.min(base,p.y)-corner)*slope
    const margin=p.y>base ? near+(low-near)*(p.y-base)/(772-base) : near
    p.x=clamp(p.x,margin,1600-margin)
  }
  // Every fork is a choice between two different objectives and rewards.
  const stages = [
    { name:'灰烬神殿', art:'chamber', waves:['ssbms','ssmss'], color:'#ff4513' },
    { name:'冥河渡口', art:'port', waves:['ssmg'], color:'#09f8ca', icon:20,
      goal:'引渡亡魂',desc:'站在三处青色火盆旁，各守 2 秒。离开后保留进度。',prize:'魂火庇佑',benefit:'生命上限与当前生命 +22' },
    { name:'熔火锻炉', art:'forge', waves:['bsg'], color:'#ff640c',icon:22,
      goal:'摧毁熔核',desc:'击碎三座熔核。趁熔岩落下前冲出红圈，借火焰烧伤追兵。',prize:'兵器重铸',benefit:'改变当前武器的攻击方式' },
    { name:'永夜圣庭', art:'garden', waves:['ssbgm'], color:'#c872ff',icon:23,
      goal:'躲过月蚀',desc:'撑过 22 秒。穿过紫色弹幕的缺口，也可以冲刺避开。',prize:'月神垂怜',benefit:'恢复 40 生命，获得一次免死' },
    { name:'蚀日王座', art:'throne', waves:['k'], color:'#e8210d' }
  ]
  const forks = [
    [stages[1],{ name:'金砂宝库',art:'vault',waves:['ssmb'],color:'#ffaa16',icon:11,
      goal:'追猎金甲虫',desc:'追击逃窜的金甲虫。12 秒内击杀赏金最高，之后每秒少 8 金币。',prize:'迈达斯的赏金',benefit:'额外获得 40 至 120 金币' }],
    [stages[2],{ name:'断链深渊',art:'kennel',waves:['h'],color:'#f91e09',icon:19,
      goal:'驯服冥犬',desc:'击败三首冥犬。看准它的起跳落点，避开接踵而来的火浪。',prize:'冥犬之魂',benefit:'召唤一只追击敌人的冥犬' }],
    [stages[3],{ name:'血誓斗场',art:'arena',waves:['bg'],color:'#ffd77c',icon:21,
      goal:'决斗双卫',desc:'击败两位血誓冠军。首位倒下后，幸存者会狂暴并召来援军。',prize:'冠军桂冠',benefit:'暴击率 +20%，暴击伤害升至 2.5 倍' }]
  ]
  const weapons={
    sword:{name:'狱火剑',attack:'斩击',skill:'炎爆',ult:'炼狱轮舞',icons:[0,2,16],style:'近战 · 格挡法球',
      basic:'挥剑斩碎法球，第三击环斩，可打断普通敌人。',special:'震退四周敌人并清除法球。',finisher:'化身火刃旋风，自由移动，持续 2 秒无敌。',forge:'每次挥剑追斩一道火焰，第三击再次环斩'},
    bow:{name:'逐日弓',attack:'穿射',skill:'箭雨',ult:'九日齐坠',icons:[12,13,17],style:'远程 · 穿透齐射',
      basic:'射出贯穿箭，第三击扇形三连射。边退边射可拉开距离。',special:'对光标或最近敌人所在区域落下四轮箭雨，减速敌人。',finisher:'连续九道日光追击战场上的敌人，轰击周围目标。',forge:'每箭分裂为三箭，第三击齐射五箭'},
    axe:{name:'回潮斧',attack:'飞斧',skill:'漩涡',ult:'怒海刃阵',icons:[14,15,18],style:'中距 · 回旋双击',
      basic:'飞斧折返时再次造成伤害，可移动改变回程。第三掷甩出双斧。',special:'召唤持续吸附敌人的漩涡，消灭法球。',finisher:'四柄巨斧绕身旋转 5 秒。贴近敌人，仍可出招。',forge:'每次飞斧折返时，在转向处炸开一道潮汐'}
  }
  const arsenal=Object.keys(weapons)
  const trial={art:'eclipse',name:'百斩试炼',color:'#ff3d0b',waves:['ssmssmss']}
  const checkpoints=[8,22,40,62,82]
  const objectives=[...stages,...forks.map(pair=>pair[1])]
  const types = {
    s: { name:'骸骨卫兵', hp:52, speed:112, r:26, power:10, gold:4, h:104 },
    m: { name:'渡魂者', hp:43, speed:87, r:25, power:9, gold:6, h:111 },
    b: { name:'牛头狱卒', hp:164, speed:78, r:42, power:17, gold:11, h:141 },
    g: { name:'蛇发祭司', hp:85, speed:90, r:35, power:14, gold:9, h:127 },
    v: { name:'守财金甲虫', hp:630, speed:212, r:42, power:10, gold:0, h:101 },
    h: { name:'三首冥犬 · 铸牙', hp:1420, speed:146, r:62, power:16, gold:54, h:185 },
    a: { name:'护魂祭坛', hp:180, speed:0, r:39, power:0, gold:0, h:119 },
    k: { name:'蚀日之王 · 阿刻戎', hp:2250, speed:112, r:50, power:19, gold:80, h:205 }
  }
  // Relics are deliberately cumulative. Their names are also stable save/summary keys.
  const boons = [
    ['fury',0,'战神之锋','武器伤害提高 35%',3,'普攻'],
    ['bolt',3,'雷霆裁决','每第三次普攻引雷，最多跳跃攻击 4 名敌人，每次造成 40 点伤害',2,'雷击'],
    ['life',4,'泰坦之心','生命上限提高 35，立即恢复 35 点生命',3,'生命'],
    ['quick',5,'疾风之手','攻击速度提高 25%',3,'普攻'],
    ['armor',6,'不破圣盾','受到的伤害降低 25%',2,'守护'],
    ['wing',7,'飞翼之靴','冲刺次数上限加 1，移动速度提高 15%',2,'冲刺'],
    ['ghost',1,'冥河幻步','冲刺穿过敌人时造成 42 点伤害，冲刺充能加快 25%',2,'冲刺'],
    ['nova',2,'神力涌动','绝技伤害提高 60%，冷却时间缩短 1.5 秒',2,'绝技'],
    ['soul',8,'爆裂亡魂','被击败的敌人爆炸，对附近敌人造成 38 点伤害',2,'连锁'],
    ['bite',9,'饮血之牙','每击败一名敌人，恢复 3 点生命',2,'吸血'],
    ['star',10,'日冕之光','暴击率提高 22%，暴击造成双倍伤害',3,'暴击'],
    ['edge',24,'裂空剑气','每次普攻额外挥出一道剑气，穿透敌人并造成 18 点伤害',2,'远攻'],
    ['revive',25,'不灭余烬','本局受到致命伤害时，恢复一半生命并释放炎爆，仅一次',1,'重生'],
    ['sweep',26,'巨人之握','武器攻击范围扩大 32%，每第三次普攻伤害提高 40%',2,'普攻'],
    ['embers',30,'灶神余焰','普攻命中使敌人燃烧 2 秒，每半秒造成 7 点伤害',2,'灼烧'],
    ['orbit',23,'双星伴月','召唤两颗绕身的冥星，碰撞敌人时各造成 24 点伤害',1,'环绕'],
    ['burstStep',27,'雷火留痕','冲刺时在原地留下地雷，稍后引爆，造成 85 点伤害',2,'冲刺'],
    ['rage',32,'浴血献祭','怒气获取提高 45%，施放奥义时恢复 12 生命',1,'奥义'],
    ['echo',31,'回响锻印','每第三次普攻命中会使绝技冷却缩短 1 秒',1,'绝技'],
    ['mark',29,'猎神印记','绝技标记敌人 5 秒。普攻命中标记额外引发 28 点爆炸',1,'连锁'],
    ['spark',28,'风暴之眼','每次成功闪避敌方攻击，释放一道 70 点的连锁闪电',1,'反击']
  ].map(([id,icon,name,desc,max,tag])=>({id,icon,name,desc,max,tag}))
  // Owning two distinct blessings in a family grants its linked power.
  const unions=[
    {id:'blades',icon:5,name:'千刃',ids:['quick','edge','sweep','fury'],desc:'每第三击向八方射出剑气'},
    {id:'thunder',icon:3,name:'雷步',ids:['ghost','wing','burstStep','spark'],desc:'每次冲刺引发连锁闪电'},
    {id:'sun',icon:17,name:'落日',ids:['nova','embers','echo','mark'],desc:'施放绝技时再降下三道日光'},
    {id:'ward',icon:6,name:'庇护',ids:['armor','life','revive','bite'],desc:'每隔 12 秒抵挡一次伤害'},
    {id:'souls',icon:23,name:'追魂',ids:['bolt','star','rage','soul','orbit'],desc:'每 10 连击发射三枚追魂弹'}
  ]
  const omen = {
    ash: { name:'灰烬',icon:0,desc:'初始生命 100，攻守均衡', hp:100 },
    blood:{ name:'血契',icon:9,desc:'初始生命 75，武器伤害提高 35%', hp:75 },
    aegis:{ name:'神盾',icon:6,desc:'初始生命 135，绝技冷却增加 2 秒', hp:135 }
  }
  function makeRandom(seed) {
    let v = seed >>> 0
    const next = () => {
      v = v + 0x6D2B79F5 | 0
      let t = Math.imul(v ^ v >>> 15, 1 | v)
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t)
      return ((t ^ t >>> 14) >>> 0) / 4294967296
    }
    next.state=()=>v>>>0
    return next
  }

  // Human-readable challenge codes include the seed and immutable starting gear.
  const modeIds=Object.keys(omen)
  function challengeCode(g){
    return (g.sprint?'X':'J')+arsenal.indexOf(g.weapon)+modeIds.indexOf(g.mode)+g.heat+'-'+(g.seed>>>0).toString(36).toUpperCase().padStart(7,'0')
  }
  function invitationCode(g){
    return challengeCode(g)+'+'+g.score
  }
  function challengeFrom(code){
    const value=String(code).trim().toUpperCase()
    const m=value.match(/^[JX]([0-2])([0-2])(\d)-?([0-9A-Z]{7})(?:\+(0|[1-9]\d{0,5}))?$/)
    if(!m||parseInt(m[4],36)>4294967295)return null
    const opts={seed:parseInt(m[4],36),weapon:arsenal[m[1]],mode:modeIds[m[2]],heat:+m[3],locked:true}
    if(value[0]==='X')opts.sprint=true
    if(m[5]!=null)opts.targetScore=Number(m[5])
    return opts
  }
  function dailyChallenge(date=new Date()){
    const stamp=date.getFullYear()*10000+(date.getMonth()+1)*100+date.getDate()
    const days=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000
    return {seed:stamp*97,weapon:arsenal[days%3],mode:'ash',heat:0,locked:true,daily:stamp}
  }

  // All tests for a shackle use this signed distance in the same floor
  // coordinates as the hazard painter. Negative and positive are its sides.
  function across(f,p){return (p.y-f.y)/Z*f.dx-(p.x-f.x)*f.dy}

  class Game {
    constructor({seed,emit,mode='ash',heat=0,weapon='sword',locked=false,daily=0,sprint=false,targetScore=null}={}) {
      this.seed = (seed ?? Math.random() * 4294967296) >>> 0
      this.random = makeRandom(this.seed)
      this.emit = emit || (()=>{})
      this.mode = Object.hasOwn(omen,mode)?mode:'ash'
      this.heat = clamp(Math.floor(heat)||0,0,9)
      this.weapon=arsenal.includes(weapon)?weapon:'sword'
      this.sprint=sprint
      this.checkpoint=0
      this.links={}
      this.expired=false
      this.targetScore=locked&&Number.isInteger(targetScore)&&targetScore>=0&&targetScore<1000000?targetScore:null
      this.locked=locked
      this.daily=daily
      this.route=[]
      this.pacts=0
      this.wagerStreak=0
      this.perfects=0
      this.cuts=0
      this.sawFetter=false
      this.ults=0
      this.completed=0
      this.rewards=[]
      this.wager=false
      this.legacy={}
      this.scoreBase=0
      this.stepId = 0
      this.t = 0
      this.level = 0
      this.kills = 0
      this.money = 0
      this.combo = 0
      this.comboTime = 0
      this.bestCombo = 0
      this.taken = 0
      this.inventory = {}
      this.options = []
      this.uid = 0
      this.shards = []
      this.projectiles = []
      this.zones = []
      this.foes = []
      this.pending = []
      this.bestowed = 0
      this.extraPicks = 0
      const hp = omen[this.mode].hp
      this.p = {
        weapon:this.weapon,fury:sprint?72:35,ward:0,x:800,y:510,face:1,back:false,bearing:0,hp,maxHp:hp,r:22,
        dash:0,charges:2,chargeTime:0,dashDir:0,swing:null,invul:0,stun:0,
        chain:0,chainTime:0,nova:0,novaPose:0,anim:0,moving:false,flash:0
      }
      this.room()
    }
    get stage(){return this.sprint?trial:this.route[this.level-1]||stages[this.level]}
    get paths(){return this.sprint?[]:forks[this.level]||[]}
    get loadout(){return weapons[this.weapon]}
    get score(){
      if(this.sprint){
        const bonus=this.state==='won'?1200+Math.max(0,Math.round((60-this.t)*100)):0
        return Math.round((this.kills*100+bonus+15*Math.min(40,this.perfects))*(1+.15*this.heat))
      }
      const bonus=10*Math.min(150,this.bestCombo)+35*Math.min(40,this.perfects)+20*Math.min(8,this.cuts)+10*Math.min(90,this.kills)
      const time=this.state==='won'?Math.max(0,Math.floor((240-this.t)*8)):0
      return Math.round((this.scoreBase+bonus+time)*(1+.15*this.heat))
    }
    get bounty(){return Math.max(40,120-8*Math.max(0,Math.ceil(this.stageTime-12)))}
    // The time trial remains directly comparable with earlier run codes.
    // Distinctions are earned together in one clear, independently of score.
    get crowns(){
      if(!this.sprint)return null
      const film=this.seed===29&&this.weapon==='bow'&&this.mode==='ash'&&!this.heat
      const speed=film?44.69:({sword:48,bow:45,axe:47})[this.weapon],combo=film?134:100
      const won=this.state==='won'&&this.kills===100
      const marks=[won&&Number(this.t.toFixed(2))<=speed,won&&this.bestCombo>=combo,won&&this.taken===0]
      return {id:film?'demo':this.weapon,marks,count:marks.filter(Boolean).length,speed,combo}
    }
    // Compare at the same kill thresholds, on the combat clock. The
    // reference values come from the film run, not video presentation time.
    get demoSplit(){
      if(this.targetScore!==12731||this.state!=='choose'||this.crowns?.id!=='demo')return null
      const hundredths=[165,1078,1779,2856,3735][this.checkpoint-1]
      return hundredths==null?null:Math.round(this.t*100)-hundredths
    }
    get offerLinks(){
      if(!this.canTakeAll&&!this.canBuyAll)return []
      return unions.filter(u=>!this.links[u.id]&&u.ids.filter(id=>this.rank(id)||this.options.some(b=>b.id===id)).length>=2)
    }
    get chargeReady(){return this.p.fury>=100 && !this.p.ult}
    // A lit button reports Fury. The larger callout recommends a hit
    // now, using the same reach and immunity rules as the actual move.
    // Players can still cast defensively without a target.
    get ultimateInReach(){
      if(!this.chargeReady||this.state!=='fight')return false
      for(const e of this.foes){
        if(e.hp<=0||e.state==='rise')continue
        if(e.type==='k'&&(this.altars||e.phase===1&&e.hp<=Math.floor(e.maxHp/2)))continue
        if(this.weapon==='bow')return true
        const d=dist(e,this.p)
        if(this.weapon==='sword'&&d<249+e.r)return true
        if(this.weapon==='axe'&&Math.abs(d-136)<40+66+e.r)return true
      }
      return false
    }
    equip(id){
      if(this.locked||this.level||this.t>0||this.state!=='ready'||!arsenal.includes(id))return false
      this.p.weapon=this.weapon=id
      this.event('equip',{weapon:id})
      return true
    }
    get hunt(){return this.foes.find(e=>e.hp>0&&(e.type==='v'||e.type==='h'))}
    get guard(){return this.foes.filter(e=>e.champion&&e.hp>0)}
    get sigils(){return this.seals.filter(s=>s.lit).length}
    get description(){
      switch(this.stage.art){
        case 'eclipse':{
          const seconds=Math.max(0,Math.ceil(60-this.t))
          return en?seconds+(this.t>0?'s left':'s')+' · '+this.kills+' / 100 kills':
            (this.t>0?'剩余 ':'')+seconds+' 秒　击杀 '+this.kills+' / 100'
        }
        case 'port':return (en?'Guard fires · 2s each · ':'守住魂火，每处 2 秒　')+this.sigils+' / 3'
        case 'vault':return (en?'Hunt the scarab · Bounty ':'追杀金甲虫　赏金 ')+this.bounty
        case 'forge':return (en?'Smash the cores · ':'摧毁熔核　')+(3-this.altars)+' / 3'
        case 'kennel':
          if(this.companion)return en?'Ironfang fights by your side':'铸牙与你并肩作战'
          if(this.hunt?.phase===2)return en?'Ironfang · Enraged':'铸牙 · 狂怒'
          return types.h.name
        case 'garden':{
          const seconds=Math.max(0,Math.ceil(22-this.stageTime))
          return en?'Dodge the volleys · '+seconds+'s left':'穿过弹幕　坚持 '+seconds+' 秒'
        }
        case 'arena':
          if(this.guard.length===1)return en?'Last champion · Enraged':'最后的冠军 · 狂暴'
          return (en?'Slay the champions · ':'击败血誓双卫　')+(2-this.guard.length)+' / 2'
        case 'throne':return this.altars?(en?'Break Soul Altars · ':'击碎护魂祭坛　')+(2-this.altars)+' / 2':types.k.name
        default:return (en?'Wave ':'波次  ')+(this.wave+1)+' / '+this.stage.waves.length
      }
    }
    get boss(){return this.foes.find(e=>e.type==='k'&&e.hp>0)}
    get altars(){return this.foes.reduce((n,e)=>n+(e.type==='a'&&e.hp>0?1:0),0)}
    get extraPrice(){return 105+this.extraPicks*45}
    get wagerCost(){return 18+this.wagerStreak*(8+this.heat*2)}
    get canTakeAll(){return this.state==='choose'&&this.picksLeft>1&&this.picksLeft===this.options.length}
    get canBuyAll(){
      return this.state==='choose'&&this.wager&&!this.extraBought&&this.money>=this.extraPrice&&this.options.length===this.picksLeft+1
    }
    get maxDash(){return 2+this.rank('wing')}
    get dashDelay(){return 1.55/(1+.25*this.rank('ghost'))}
    get novaDelay(){return 7 - 1.5*this.rank('nova') + (this.mode==='aegis'?2:0)}
    get rerollPrice(){return 15 + this.rerolls * 10}
    get healPrice(){return 25}
    get healAmount(){return clamp(this.p.maxHp-this.p.hp,0,32)}
    rank(id){return this.inventory[id]||0}
    family(id){return unions.find(u=>u.ids.includes(id))}
    progress(u){return u.ids.reduce((n,id)=>n+(this.rank(id)>0?1:0),0)}
    get activeLinks(){return unions.filter(u=>!!this.links[u.id])}
    rng(min,max){return min+(max-min)*this.random()}
    event(name,props={}){this.emit({name,...props})}
    sound(sound,src,source=src===this.p?'player':'scene'){
      this.event('sound',{sound,source,pan:src?(src.x-800)/1100:0})
    }
    room(){
      // Loot, layout and critical hits have independent streams. A busy combat
      // does not shift the next room's offers or its starting formation.
      const key=this.seed+Math.imul(1031,objectives.indexOf(this.stage))
      this.random=makeRandom(key)
      this.crits=makeRandom(key+317)
      this.draws=makeRandom(this.seed+this.level*7027+103)
      this.options=[]
      this.wave = 0
      this.state = 'ready'
      this.stageTime = 0
      this.gap = 0
      this.returnPoint=null
      this.hazardTime = this.rng(4,5.5)
      this.foes = []
      this.projectiles = []
      this.shards = []
      this.zones = []
      this.pending = []
      this.fields=[]
      this.reinforce=this.sprint?1.65:4.6
      this.brandClock=0;this.lastSource=0
      this.fetter=null
      this.fetterSide=(this.seed+this.level)%2
      this.fetterTimer={kennel:1.81,arena:.69,throne:1.91}[this.stage.art]||0
      this.pack=makeRandom(this.seed+1529)
      this.reinforcement=0
      this.barrage=2.5
      this.storm=null
      this.seals=[]
      this.pots=[]
      this.deferred=[]
      this.receipt=''
      this.companion=null
      this.roomStart=this.taken
      this.resetBuffers()
      this.combo = this.comboTime = 0
      Object.assign(this.p,{x:800,y:this.level===4?665:510,face:1,back:this.level===4,bearing:this.level===4?-Math.PI/2:0,
        dash:0,charges:this.maxDash,chargeTime:0,swing:null,invul:0,stun:0,
        chain:0,chainTime:0,nova:0,novaPose:0,anim:0,moving:false,flash:0,
        ult:0,ultTimer:0,ultHits:0,counter:0,orbitTime:0,ghostTime:0})
      if(this.stage.art==='kennel'){this.p.y=663;this.p.back=true;this.p.bearing=-Math.PI/2}
      if(this.legacy.kennel)this.companion={x:695,y:this.p.y+19,face:1,wait:.25,run:0,leap:0}
      this.prepareMission()
      this.spawnWave(true)
      this.event('room',{level:this.level})
    }
    resetBuffers(){
      this.aimAt=null
      this.queuedAim=null
      this.buffer = {slash:0,dash:0,nova:0,ult:0}
    }
    prepareMission(){
      const art=this.stage.art
      const left=this.random()<.5
      const add=(x,y,kind)=>this.pots.push({x,y,kind,pot:true,r:24})
      if(art==='eclipse'){
        add(219,528,'green')
        add(1381,528,'green')
        add(401,703,'red')
        add(1205,352,'red')
      }else if(art==='chamber'){
        add(321,411,'red')
        add(1118,644,'red')
        add(1328,393,'green')
        add(394,693,'gold')
      }else if(art==='throne'){
        add(256,520,'red')
        add(1344,520,'red')
        add(left?1070:530,735,'green')
      }else{
        add(265,493,left?'red':'green')
        add(1335,493,left?'green':'red')
        add(left?576:1024,682,'gold')
        if(art!=='vault')add(left?1040:560,360,'red')
      }
      if(art==='port'){
        this.seals=[[445,left?361:660],[800,left?693:332],[1155,left?361:660]]
          .map(([x,y])=>({x,y,progress:0,lit:false,r:132}))
      }
      if(art==='forge'){
        for(const [x,y] of [[404,415],[801,707],[1196,415]]){
          const core=this.spawn('a',x,y)
          core.hp=core.maxHp=Math.round(264*(1+.17*this.heat))
          core.core=true
        }
      }
      if(art==='vault'){
        const v=this.spawn('v',left?398:1202,391)
        v.exit=left?1:-1
        v.trail=.85
      }
    }
    spawnWave(initial=false){
      const base = this.stage.waves[this.wave]
      const plan = base.split('')
      if(this.level && this.level<4 && this.random()<.45){
        const idx=plan.indexOf('s')
        if(idx>=0)plan[idx]=this.random()<.7?'m':'b'
      }
      const fixed = [[452,399],[1084,381],[1254,626],[293,593],[609,689]]
      const rot = this.rng(0,TAU)
      for (let i=0;i<plan.length;i++) {
        let type=plan[i], x, y
        if(type==='k'||type==='h'){ x=800; y=385 }
        else if(this.stage.art==='arena'){x=i?1190:410;y=i?379:649}
        else if(this.sprint&&initial){
          const a=TAU*(i+.48)/plan.length
          x=800+Math.cos(a)*490
          y=505+Math.sin(a)*213
        }
        else if(!this.level && initial){ [x,y]=fixed[i] }
        else {
          for(let attempt=0;attempt<30;attempt++){
            const a=rot+TAU*i/plan.length+this.rng(-.25,.25)+(attempt>0?this.rng(-2,2):0)
            const pos={x:800+Math.cos(a)*this.rng(420,610),y:511+Math.sin(a)*this.rng(160,255)}
            constrain(pos,this.stage.art)
            x=pos.x
            y=pos.y
            if(dist(pos,this.p)>300 && this.foes.every(e=>dist(pos,e)>150))break
          }
        }
        const champ=this.stage.art==='arena'
        const elite = champ||('sbmg'.includes(type)&&this.level>0&&this.random()<.068*this.level)
        const e=this.spawn(type,x,y,initial?0:this.rng(.65,1.15),elite)
        if(champ){
          e.champion=true
          e.hp=e.maxHp=Math.round((i?680:850)*(1+.17*this.heat))
          e.cd=.8+i*.32
        }
      }
      if(!initial){
        this.event('wave',{index:this.wave})
        this.sound('enter')
      }
    }
    spawn(type,x,y,delay=0,elite=false){
      const spec=types[type]
      const maxHp=Math.round(spec.hp*(1+(type==='k'?0:.12*this.level))*(elite?1.6:1)*(1+.17*this.heat))
      const e={id:++this.uid,x,y,type,elite,hp:maxHp,maxHp,r:spec.r,speed:spec.speed*this.rng(.94,1.08)*(1+.042*this.heat)*(elite?1.13:1),
        power:Math.round(spec.power*(elite?1.2:1)*(1+.14*this.heat)),face:this.p.x>x?1:-1,
        state:delay?'rise':'seek',wait:delay,duration:delay,cd:this.rng(.25,.8),anim:this.rng(0,10),move:false,
        hit:0,stun:0,kx:0,ky:0,dir:0,pattern:0,turn:this.random()<.5?1:-1,phase:1}
      if(this.sprint){
        // Reinforcements harden as the eclipse advances. Opening enemies still fall in a single combo.
        const armor=.8+Math.min(1,this.t/48)*(type==='b'?.48:.95)
        e.hp=e.maxHp=Math.round(maxHp*armor)
        e.speed*=1.41
        e.power=Math.round(e.power*.95)
      }
      this.foes.push(e)
      return e
    }
    begin(){
      if(this.state!=='ready')return
      this.state='fight'
      if(this.level===4)this.sound('boss')
      if(this.stage.art==='kennel')this.sound('howl',null,'foe')
    }
    update(dt,input={}){
      this.p.strideStep=0
      this.p.groundSpeed=0
      // Step at 120 Hz for consistent collision checks even on slower displays.
      let rest=Math.min(.10,dt)
      while(rest>1e-7) {
        const d=Math.min(1/120,rest)
        this.step(d,input,rest===Math.min(.10,dt))
        rest-=d
      }
    }
    step(dt,input,edge){
      if(this.state==='ready'){
        if(!(Math.hypot(input.x||0,input.y||0)>.02||input.attack||input.slash||input.dash||input.nova||input.ult&&this.chargeReady))return
        this.begin()
      }
      if(this.state==='clear'){
        this.gap-=dt
        const pet=this.companion,home=this.returnPoint
        if(pet?.bond&&home){
          const b=pet.bond
          if(b.t<.62&&b.t+dt>=.62)this.sound('rend',b.site)
          b.t+=dt
          // The rescued shade clears the remains in one forward bound.
          // From here to the first pick, neither actor can deal damage.
          const f=clamp((b.t-.963)/.542,0,1),u=f*f*(3-2*f)
          pet.x=b.x+(home.x-b.x)*u
          pet.y=b.y+(home.y-b.y)*u
          constrain(pet,this.stage.art)
          pet.leap=f>.16&&f<.75?.32-(f-.16)*.542:0
          pet.backAtHeel=f>=1
          if(f>0&&f<1)pet.run+=13*dt
          pet.face=(f>=1?this.p.x:home.x)>pet.x?1:-1
          if(b.t>.91){
            const p=this.p
            p.bearing=dir(p,home);p.back=Math.sin(p.bearing)<-.5
            p.face=home.x>p.x?1:-1
          }
        }else if(pet&&home){
          const d=dist(pet,home),v=Math.min(588,8*d)
          pet.backAtHeel=d<=1
          pet.leap=Math.max(0,pet.leap-dt)
          if(d>1){
            pet.run+=dt*13
            pet.face=home.x>pet.x?1:-1
            walk(pet,dir(pet,home),Math.min(d,v*dt))
          }else pet.face=this.p.face
        }
        this.updateLoot(dt)
        if(this.gap<=0)this.between()
        return
      }
      if(this.state!=='fight')return
      // Never simulate the unused part of the frame past the sprint deadline.
      if(this.sprint)dt=Math.min(dt,Math.max(0,60-this.t))
      this.stepId++
      this.t+=dt
      this.stageTime+=dt
      this.comboTime-=dt
      if(this.comboTime<=0)this.combo=0
      if(edge)for(const b of ['slash','dash','nova','ult'])if(input[b])this.buffer[b]=.17
      if(edge&&input.nova)this.aimAt=input.target||null
      if(edge&&input.slash)this.queuedAim=null
      if(this.buffer.slash>0&&Number.isFinite(input.aim))this.queuedAim=input.aimPoint||input.aim
      this.heroStep(dt,input)
      this.abilities(dt)
      this.enemyStep(dt)
      if(this.state!=='fight')return
      this.updateBullets(dt)
      if(this.state!=='fight')return
      this.updateZones(dt)
      if(this.state!=='fight')return
      if(this.fetterTimer||this.fetter)this.shackles(dt)
      if(this.state!=='fight')return
      this.updateLoot(dt)
      if(this.state!=='fight')return
      let chain=0
      while(this.pending.length && chain++<60){
        const q=this.pending.shift()
        this.burst(q,q.r,q.damage,'soul')
      }
      if(this.sprint){
        this.foes=this.foes.filter(e=>e.hp>0)
        this.horde(dt)
        return
      }
      if(this.level>0&&this.level<4){
        this.mission(dt)
        this.foes=this.foes.filter(e=>e.hp>0)
        return
      }
      const remains=this.foes.find(e=>e.type==='k'&&e.hp<=0)
      const bossDead=!!remains
      this.foes=this.foes.filter(e=>e.hp>0)
      if(bossDead){
        this.p.bearing=dir(this.p,remains)
        this.p.face=remains.x>this.p.x?1:-1
        this.p.back=Math.sin(this.p.bearing)<-.5
        for(const e of this.foes)this.event('vanish',{x:e.x,y:e.y,type:e.type,victim:e.id})
        this.foes=[]
      }
      if(!this.foes.length){
        if(!this.gap){
          this.gap=1.05
          this.projectiles=[]
          this.zones=[]
          if(this.wave+1>=this.stage.waves.length){
            this.finish(bossDead,remains)
          }
        }else if((this.gap-=dt)<=0){
          this.gap=0
          this.wave++
          this.spawnWave()
        }
      }
    }
    horde(dt){
      if(this.kills>=100)return this.finish()
      if(this.t>=60-1e-7){
        this.t=60
        this.state='dead'
        this.expired=true
        this.sound('death')
        this.event('end',{win:false})
        return
      }
      // Draft screens stop the clock and keep the exact positions and threats.
      if(this.kills>=checkpoints[this.checkpoint]){
        const n=++this.checkpoint
        this.receipt=this.kills+(en?' kills · Pick a Boon, then move or attack to resume':' 斩　·　选好后移动或出招继续')
        // A single explosion can cross a milestone by several kills.
        // Show the live count and teach the new hazard before resuming.
        if(n===3)this.receipt=this.kills+(en?' kills · Purple rings can strike twice. Dash or step clear.':' 斩　·　紫雷可连劈两次，冲刺或走出紫圈')
        if(n===5)this.receipt=this.kills+(en?' kills · Lightning can strike three times. Leave the ring.':' 斩　·　紫雷最多连劈三次，离开紫圈可打断')
        if(n===2||n===4){
          const boon=n===2?stages[2]:forks[1][1]
          const desc=n===2?this.loadout.forge:boon.benefit
          this.legacy[boon.art]=true
          this.receipt=boon.prize+' · '+desc
          this.rewards.push({art:boon.art,name:boon.prize,desc,icon:boon.art==='kennel'?35:boon.icon})
          if(n===4)this.companion={x:this.p.x,y:this.p.y,face:1,wait:.25,run:0,leap:0}
        }
        this.options=[]
        this.between()
        return
      }
      // Reward early clears with a head start without allowing instant spawns.
      if((this.reinforce-=dt*(this.foes.length<=3?1.2:1))>0)return
      if(this.foes.length>=19){this.reinforce=.3;return}
      const n=this.reinforcement++
      const size=Math.min(19-this.foes.length,3+(n%4===3?1:0))
      const start=this.pack()*TAU
      for(let j=0;j<size;j++){
        const a=start+(j-size/2)*.32+(j%2?Math.PI:0)
        const x=800+Math.cos(a)*565,y=518+Math.sin(a)*229
        const roll=this.pack()
        const type=roll<.70?'s':roll<.85?'m':roll<.96||this.t<15?'b':'g'
        const e=this.spawn(type,x,y,.47+.054*j,j===0&&n%4===3)
        constrain(e,this.stage.art)
        e.cd=.54
      }
      this.reinforce=Math.max(1.46,1.82-this.t*.007)
    }
    finish(boss=false,remains){
      this.state='clear'
      this.fetter=null
      this.fetterTimer=0
      const freed=remains?.type==='h'
      this.gap=boss?1.7:freed?2.2:1
      if(freed){
        // The chain pulls the shoulders clear of the hero before it parts.
        // A rail can stop a straight recoil. Find the nearest open diagonal
        // and use the same mark for the gaze, the collar and the pup.
        const p=this.p,dx=remains.x-p.x,dy=remains.y-p.y
        const d=dist(p,remains),extra=clamp(221-d,12,195)
        let site,best=Infinity
        const along=d>0?dir(p,remains):p.bearing
        for(const a of [along,0,Math.PI,-.51,.51,Math.PI-.51,Math.PI+.51,-1.36,1.36]){
          const q={x:remains.x,y:remains.y}
          const sign=Math.cos(a)>0?1:-1
          walk(q,a,a===along?extra:clamp(211-dx*sign,16,224))
          constrain(q,'kennel')
          const x=q.x-p.x,y=q.y-p.y
          const closeness=Math.max(0,202-Math.hypot(x,y*.94))
          const cross=Math.max(0,119-Math.abs(x))*clamp((236-Math.abs(y))/105,0,1)
          const cost=3*closeness+1.2*cross+.48*dist(remains,q)+Math.max(0,Math.abs(y-dy)-17)*.13+
            (dx*x<0?Math.max(0,Math.abs(dx)-12)*2:0)+(a===along?0:5)
          if(cost<best){best=cost;site=q}
        }
        this.companion={x:site.x,y:site.y,face:1,wait:.25,run:0,leap:0,bond:{t:0,site}}
        this.p.bearing=dir(this.p,site)
        this.p.face=site.x>this.p.x?1:-1
        this.p.back=Math.sin(this.p.bearing)<-.5
      }
      if(this.companion){
        // With the fight resolved, the hound lands and returns to the
        // open flank. Neither movement nor the pose can score another hit.
        const p=this.p,pet=this.companion
        let best=Infinity
        for(const side of [-1,1])for(const offset of [.14,-.28,.46,-.55,.78]){
          const a=side===1?offset:Math.PI-offset
          const q={x:p.x,y:p.y}
          walk(q,a,139)
          constrain(q,this.stage.art)
          // Judge separation in screen space. A place 120 floor units
          // behind the archer still puts the animal across the helmet.
          let cost=2.5*Math.max(0,128-Math.abs(p.x-q.x))+(freed?.27:.13)*dist(pet,q)
          cost+=.48*Math.abs(q.y-p.y-14)+.04*Math.abs(q.x-800)
          if(remains&&!freed)cost+=3*Math.max(0,191-Math.hypot(q.x-remains.x,q.y-remains.y+51))
          for(const pot of this.pots)cost+=Math.max(0,91-Math.hypot(q.x-pot.x,q.y-pot.y))
          if(cost<best){best=cost;this.returnPoint=q}
        }
      }
      if(freed){
        const pet=this.companion,home=this.returnPoint
        const aim=dist(pet,home)>55?dir(home,pet):dir(this.p,home)
        // On a long bow kill the light travels first. Always spawn the
        // visible animal near enough for a believable stride into place.
        const span=clamp(dist(home,pet),133,243)
        const ideal={...home}
        walk(ideal,aim,span)
        let start,best=Infinity
        for(let i=0;i<25;i++){
          const q={...home}
          walk(q,aim+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12,span)
          constrain(q,'kennel')
          // Closest point of the entire bound in projected coordinates.
          // A good landing alone does not rule out crossing the hero.
          const dx=q.x-home.x,dy=q.y-home.y
          const t=clamp(((this.p.x-home.x)*dx+(this.p.y-home.y)*dy)/(dx*dx+dy*dy||1),0,1)
          const gap=Math.hypot(home.x+dx*t-this.p.x,home.y+dy*t-this.p.y)
          let cost=dist(q,ideal)+Math.max(0,122-gap)*17+Math.max(0,112-dist(q,home))*16
          // The rear corner of the ramp is the one concave bend. Check
          // that intersection exactly, including short trips along a rail.
          const ledge=ledges.kennel[3]
          if((home.y-ledge)*(q.y-ledge)<0){
            const x=home.x+dx*(ledge-home.y)/dy,v={x,y:ledge}
            constrain(v,'kennel')
            if(Math.abs(v.x-x)>.001)cost+=1400
          }
          if(cost<best){best=cost;start=q}
          if(cost<.001)break
        }
        pet.bond.x=pet.x=start.x;pet.bond.y=pet.y=start.y
      }
      for(const e of this.foes)if(e.hp>0)this.event('vanish',{x:e.x,y:e.y,type:e.type,victim:e.id})
      this.foes=[]
      this.fields=[]
      this.deferred=[]
      this.storm=null
      this.projectiles=[]
      this.zones=[]
      this.completed=this.level+1
      const flawless=this.taken===this.roomStart
      this.scoreBase+=1000+(flawless?350:0)+(this.wager?350:0)+(boss?1500:0)
      Object.assign(this.p,{swing:null,dash:0,novaPose:0,stun:0,moving:false,flash:0,invul:0,ult:0})
      this.event('clear',{boss,flawless,freed})
      if(freed)this.sound('oath',remains)
    }
    award(){
      const {art,prize,benefit,icon}=this.stage
      if(!prize)return
      this.legacy[art]=true
      let result=benefit
      if(art==='port'){this.p.maxHp+=22;this.heal(22)}
      if(art==='forge')result=this.loadout.forge
      if(art==='vault'){
        this.money+=this.bounty
        result=(en?'Gold +':'金币 +')+this.bounty
        this.scoreBase+=this.bounty*3
      }
      if(art==='garden')this.heal(40)
      this.receipt=prize+' · '+result
      this.rewards.push({art,name:prize,desc:result,icon:art==='kennel'?35:icon})
    }
    mission(dt){
      const art=this.stage.art
      if(art==='port'){
        for(const s of this.seals)if(!s.lit&&dist(s,this.p)<=s.r){
          s.progress=Math.min(2,s.progress+dt)
          if(s.progress>=2-1e-7){
            s.progress=2
            s.lit=true
            this.sound('boon',s)
            this.burst(s,213,85,'soul')
            this.gain(10)
            this.event('lit',{n:this.sigils})
          }
        }
        if(this.sigils===3)return this.finish()
      }else if(art==='vault'||art==='kennel'){
        if(!this.hunt)return this.finish(false,this.foes.find(e=>e.type==='h'))
      }else if(art==='forge'){
        if(!this.altars)return this.finish()
      }else if(art==='garden'){
        if(this.stageTime>=22-1e-7){this.stageTime=Math.max(22,this.stageTime);return this.finish()}
        this.barrage-=dt
        if(this.barrage<=0){
          this.barrage=3.5
          this.storm={side:this.random()<.5?1:-1,wait:1.08,gap:Math.floor(this.rng(1,8))}
          this.sound('warn')
        }
        if(this.storm&&(this.storm.wait-=dt)<=0){
          const {side,gap}=this.storm
          for(let i=0;i<10;i++)if(i!==gap&&i!==gap+1){
            this.bullet({x:side>0?105:1495,y:265+i*59},side>0?0:Math.PI,361,11+this.heat,'moon')
          }
          this.storm=null
        }
      }else if(art==='arena'){
        const guards=this.guard
        if(!guards.length)return this.finish()
        if(guards.length===1&&guards[0].phase===1){
          const e=guards[0]
          e.phase=2
          e.speed*=1.33
          e.power=Math.round(e.power*1.2)
          this.event('frenzy')
          this.backup('ssm')
        }
      }
      if(['port','forge','garden','vault'].includes(art)&&(this.reinforce-=dt)<=0){
        this.reinforce=art==='garden'?3:4.8
        if(this.foes.length<9){
          const waves=art==='garden'?['sbm','gss','bgm','bss']:['ss','sm','gs','sb']
          this.backup(waves[this.reinforcement++%waves.length])
        }
      }
    }
    backup(plan){
      for(const type of plan){
        let pos
        for(let i=0;i<22;i++){
          const a=this.rng(0,TAU)
          pos={x:800+560*Math.cos(a),y:525+219*Math.sin(a)}
          constrain(pos,this.stage.art)
          if(dist(this.p,pos)>301&&this.foes.every(e=>dist(e,pos)>122))break
        }
        this.spawn(type,pos.x,pos.y,.8).minion=true
      }
    }
    nearest(point,radius=Infinity,exclude){
      let closest, d=radius
      for(const e of this.foes){
        if(e.hp<=0 || e.state==='rise' || exclude?.has(e.id) || e.type==='k'&&this.altars)continue
        const next=dist(point,e)
        if(next<d){d=next;closest=e}
      }
      return closest
    }
    facing(input){
      const p=this.p
      if(Number.isFinite(input.aim))return input.aim
      const enemy=this.nearest(p,this.weapon==='sword'?380:Infinity)
      if(enemy)return dir(p,enemy)
      if(input.x||input.y)return Math.atan2(input.y||0,input.x||0)
      return p.bearing
    }
    dashFacing(input){
      const f=this.fetter,p=this.p,a=this.facing(input)
      if(!f||Math.abs(across(f,p))>f.w)return a
      // When the chain is underfoot, let a tap escape across it. Test
      // actual foot travel including the rail, and avoid other live tells.
      const normal=Math.atan2(f.dy,f.dx)+Math.PI/2
      let best=-Infinity,choice=a
      for(const side of [0,Math.PI])for(const turn of [0,.48,-.48,.92,-.92,1.31,-1.31]){
        const angle=normal+side+turn,q={x:p.x,y:p.y}
        for(let i=0;i<20;i++){walk(q,angle,9.75);constrain(q,this.stage.art)}
        const gap=Math.abs(across(f,q))-f.w
        let score=gap+(gap>0?250:0)+19*Math.cos(angle-a)+.28*dist(q,p)
        for(const z of this.zones)if(dist(z,q)<z.r+20)score-=124
        for(const e of this.foes){
          if(e.hp<=0)continue
          const d=dist(e,q)
          if(d<e.r+74)score-=108
          if(e.state!=='wind')continue
          const delta=dir(e,q)-e.dir
          if(e.skill==='rush'||e.skill==='beam'){
            const along=Math.cos(delta)*d
            if(along>0&&along<=(e.length||e.reach)&&Math.abs(Math.sin(delta)*d)<e.width+24)score-=147
          }else if((e.skill==='smash'||e.skill==='maw'||e.skill==='cut')&&
            d<e.reach+22&&(e.arc===TAU||inArc(e.dir,dir(e,q),e.arc)))score-=129
        }
        if(score>best){best=score;choice=angle}
      }
      return choice
    }
    attackAngle(aim,input){
      return typeof aim==='number'?aim:aim?dir(this.p,aim):this.facing(input)
    }
    heroStep(dt,input){
      const p=this.p, mx=input.x||0,my=input.y||0,mag=Math.hypot(mx,my)
      for(const k of ['invul','dash','stun','chainTime','nova','novaPose','flash','counter'])p[k]=Math.max(0,p[k]-dt)
      if(!p.chainTime)p.chain=0
      if(p.charges<this.maxDash){
        p.chargeTime+=dt
        if(p.chargeTime>=this.dashDelay){
          p.charges++
          p.chargeTime=0
          if(p.charges===this.maxDash)this.event('charged')
        }
      }
      if(this.buffer.ult>0&&this.chargeReady)this.ultimate()
      if(this.buffer.dash>0 && p.charges && !p.dash && p.novaPose<.19){
        this.buffer.dash=0
        p.charges--
        p.dash=.172
        p.invul=Math.max(p.invul,.275)
        p.dashDir=mag?Math.atan2(my,mx):this.dashFacing(input)
        p.bearing=p.dashDir
        p.face=Math.cos(p.bearing)<0?-1:1
        p.back=Math.sin(p.bearing)<-.55
        p.swing=null
        p.stun=0
        p.dashHits=new Set()
        p.dodged=false
        if(this.links.thunder)this.lightning(31)
        if(this.rank('burstStep'))this.field('mine',p,157,.42,.5,1,85*this.rank('burstStep'))
        this.sound('dash',p)
        this.event('dash',{x:p.x,y:p.y,a:p.dashDir})
      }
      for(const k in this.buffer)if(k!=='nova'&&k!=='slash')this.buffer[k]-=dt
      if(p.dash){
        const lock=this.fetter
        const before=lock?across(lock,p):0
        walk(p,p.dashDir,dt*1170)
        constrain(p,this.stage.art)
        if(lock){
          const after=across(lock,p)
          // Measure the actual substep, after clamping against a rail.
          // Cutting a link or either rim with the dash breaks the strand.
          if(Math.abs(after-before)>1e-6&&(
            before*after<=0||Math.abs(before)<=lock.w&&Math.abs(after)>lock.w||
            Math.abs(before)>lock.w&&Math.abs(after)<=lock.w))this.sever(lock)
        }
        if(this.rank('ghost')){
          for(const e of this.foes)if(!p.dashHits.has(e.id)&&dist(e,p)<e.r+66){
            p.dashHits.add(e.id)
            this.hit(e,42*this.rank('ghost'),p.dashDir,160,'ghost')
          }
        }
      }else if(!p.stun || this.buffer.nova>0&&!p.nova&&!p.novaPose){
        // A ready special can break a short stagger, just like a dash or ultimate.
        p.stun=0
        if(this.buffer.nova>0 && !p.nova && !p.novaPose && !(p.ult&&this.weapon==='sword')){
          this.buffer.nova=0
          p.nova=this.novaDelay
          p.novaPose=.395
          p.swing=null
          p.invul=Math.max(p.invul,.48)
          this.special(input)
        }
        if((input.attack||this.buffer.slash>0) && !p.swing && !p.novaPose && !(p.ult&&this.weapon==='sword')){
          const aim=Number.isFinite(input.aim)?input.aimPoint||input.aim:this.buffer.slash>0?this.queuedAim:null
          this.queuedAim=null
          this.buffer.slash=0
          const a=this.attackAngle(aim,input)
          const index=p.chain
          const timings=this.weapon==='sword'?[.314,.335,.48]:this.weapon==='bow'?[.347,.347,.496]:[.50,.50,.65]
          const duration=timings[index]/(1+.25*this.rank('quick'))
          p.swing={a,aim,index,age:0,duration,done:false,counter:p.counter>0}
          p.bearing=a
          p.face=Math.cos(a)<0?-1:1
          p.back=Math.sin(a)<-.5
          p.chain=(index+1)%3
          p.chainTime=duration+.44
        }
        p.moving=mag>.02
        if(p.moving){
          const mv=Math.atan2(my,mx)
          const speed=331*(1+.15*this.rank('wing'))*(p.swing?(this.weapon==='sword'?.62:.83):p.novaPose?.25:p.ult&&this.weapon==='sword'?1.25:1)
          p.walkDir=mv
          p.groundSpeed=speed*Math.min(1,mag)
          p.strideStep=(p.strideStep||0)+p.groundSpeed*dt
          walk(p,mv,dt*speed*Math.min(1,mag))
          p.anim+=dt*11
          if(!p.swing&&!p.novaPose){
            p.bearing=mv
            if(Math.abs(mx)>.05)p.face=mx<0?-1:1
            p.back=my<-.15
          }
        }
        if(p.swing){
          const swing=p.swing
          swing.age+=dt
          const f=swing.age/swing.duration
          if(this.weapon!=='sword'&&!swing.done){
            // A click is normally released before the bow is fully drawn.
            // Keep that world-space target, but still allow dragging to lead.
            if(Number.isFinite(input.aim))swing.aim=input.aimPoint||input.aim
            swing.a=this.attackAngle(swing.aim,input)
            p.face=Math.cos(swing.a)<0?-1:1
            p.back=Math.sin(swing.a)<-.5
            p.bearing=swing.a
          }
          if(f<.34&&this.weapon==='sword')walk(p,swing.a,dt/swing.duration*(swing.index===2?120:75))
          constrain(p,this.stage.art)
          if(!swing.done&&f>=(this.weapon==='sword'?.275:.36))this.slash(swing)
          if(f>=1)p.swing=null
        }
        constrain(p,this.stage.art)
      }
      this.buffer.slash-=dt
      this.buffer.nova-=dt
    }
    slash(swing){
      const {a,index}=swing,p=this.p
      swing.done=true
      const scale=1+.32*this.rank('sweep')
      const boost=(1+.35*this.rank('fury')+(this.mode==='blood'?.35:0))*(index===2?1+.4*this.rank('sweep'):1)
      const power=boost*(swing.counter?2:1)
      if(swing.counter){
        p.counter=0
        this.event('counter',{x:p.x,y:p.y,a,weapon:this.weapon})
        this.sound('counter',p)
      }
      if(this.weapon==='sword'){
        const r=[151,165,197][index]*scale
        const arc=[3.40,3.95,TAU][index]
        const dmg=[24,28,44][index]*power
        this.sound('slash'+(index+1),p)
        this.cut({x:p.x,y:p.y,a,index,r,arc,dmg,swing})
        if(this.legacy.forge)this.deferred.push({x:p.x,y:p.y,a,index,r:r*1.17,arc,dmg:dmg*.55,swing,delay:.195})
      }else if(this.weapon==='bow'){
        this.sound('bow',p)
        const count=(index===2?3:1)+(this.legacy.forge?2:0)
        for(let i=0;i<count;i++){
          const off=i-(count-1)/2
          const dmg=off===0?[27,27,36][index]:this.legacy.forge?18:15
          const b=this.bullet(p,a+off*.186,1210,dmg*power,'arrow')
          b.life=.84*scale
          b.main=off===0
          b.swing=swing
        }
        this.event('shoot',{x:p.x,y:p.y,a})
      }else{
        this.sound('axe',p)
        for(const offset of index===2?[-.105,.105]:[0]){
          const b=this.bullet(p,a+offset,917,(index===2?23:20)*power,'axe')
          b.turn=.435*scale
          b.life=2.75
          b.swing=swing
        }
      }
      if(index===2&&this.links.blades){
        for(let j=0;j<8;j++)this.bullet(p,a+TAU*j/8,822,23,'blade')
      }
      if(this.rank('edge'))this.bullet(p,a,865,18*this.rank('edge'),'blade')
      if(index===2&&this.rank('bolt'))this.lightning(40*this.rank('bolt'))
    }
    cut({x,y,a,index,r,arc,dmg,swing},echo=false){
      const origin={x,y}
      this.event('slash',{x,y,a,r,arc,index,echo})
      for(const e of this.foes.concat(this.pots)){
        const d=dist(origin,e)
        if(d<=r+e.r && (d<62||index===2||inArc(a,dir(origin,e),arc))){
          if(e.pot)this.breakPot(e)
          else this.hit(e,dmg,dir(origin,e),index===2&&!echo?440:110,'sword',swing)
        }
      }
      for(const b of this.projectiles)if(!b.friend&&!b.dead&&dist(origin,b)<=r&&(index===2||inArc(a,dir(origin,b),arc))){
        b.dead=true
        this.event('deflect',{x:b.x,y:b.y,parried:true})
        this.sound('deflect',b,'player')
      }
    }
    breakPot(e){
      if(e.broken)return
      e.broken=true
      this.sound('pot',e)
      this.event('pot',{x:e.x,y:e.y,kind:e.kind})
      if(e.kind==='red')this.zone(e,168,.63,12,'bomb')
      else if(e.kind==='green')this.heal(18)
      else this.shards.push({x:e.x,y:e.y,life:0,value:22})
    }
    clearShots(pos,r){
      for(const b of this.projectiles)if(!b.friend&&dist(pos,b)<r)b.dead=true
    }
    burst(src,r,damage,kind){
      this.event('burst',{x:src.x,y:src.y,r,kind})
      for(const e of this.foes)if(e.hp>0&&dist(e,src)<r+e.r)this.hit(e,damage,dir(src,e),kind==='nova'?550:kind==='undertow'||kind==='solar'?38:175,kind)
      if(kind==='nova')this.clearShots(src,r+70)
      if(['nova','solar','undertow','mine'].includes(kind)){
        for(const pot of this.pots)if(dist(pot,src)<r+pot.r)this.breakPot(pot)
      }
    }
    gain(n){
      const p=this.p
      if(p.ult||p.fury>=100)return
      p.fury=Math.min(100,p.fury+n*(1+.45*this.rank('rage')))
      if(p.fury>=100){
        this.event('full')
        this.sound('boon')
      }
    }
    ultimate(){
      const p=this.p
      this.buffer.ult=0
      this.ults++
      p.ult=this.weapon==='axe'?5:this.weapon==='sword'?2:2.26
      p.invul=Math.max(p.invul,this.weapon==='sword'?2.1:.72)
      p.stun=0
      p.swing=null
      p.fury=p.ultTimer=p.ultHits=0
      p.novaPose=.28
      this.clearShots(p,312)
      if(this.rank('rage'))this.heal(12)
      this.event('ultimate',{weapon:this.weapon,x:p.x,y:p.y})
      this.sound('ultimate',p)
    }
    field(kind,src,r,wait,period,count,power){
      this.fields.push({x:src.x,y:src.y,r,kind,wait,period,count,power,age:0})
    }
    special(input){
      const p=this.p, power=1+.6*this.rank('nova')
      if(this.links.sun)this.field('sun',p,135,.18,.26,3,38)
      if(this.weapon==='sword'){
        this.burst(p,264,76*power,'nova')
        this.sound('nova',p)
        return
      }
      const target=input.target||this.aimAt||this.nearest(p)||p
      const point={x:target.x,y:target.y}
      constrain(point,this.stage.art)
      p.bearing=dir(p,point)
      p.face=point.x<p.x?-1:1
      this.clearShots(p,157)
      if(this.weapon==='bow'){
        this.field('rain',point,207,.25,.248,4,28*power)
        this.sound('bow',p)
      }else{
        this.field('tide',point,239,.15,.286,8,16*power)
        this.sound('cast',point,'player')
      }
    }
    tickFields(dt){
      for(const s of this.fields){
        s.age+=dt
        s.wait-=dt
        if(s.kind==='tide'){
          this.clearShots(s,s.r)
          for(const e of this.foes)if(!'akh'.includes(e.type)&&e.state==='seek'&&dist(e,s)<s.r+55){
            walk(e,dir(e,s),Math.min(dist(e,s),dt*396))
          }
        }
        if(s.wait>0)continue
        s.count--
        s.wait+=s.period
        if(s.kind==='sun'){
          const target=this.nearest(this.p)
          if(target){
            this.event('pillar',{x:target.x,y:target.y})
            this.burst(target,s.r,s.power,'solar')
          }
          continue
        }
        if(s.kind==='mine'){this.burst(s,s.r,s.power,'mine');continue}
        if(s.kind==='rain'){
          this.event('rain',{x:s.x,y:s.y,r:s.r})
          this.sound('bow',s)
        }else this.event('ripple',{x:s.x,y:s.y,r:s.r})
        for(const e of this.foes)if(dist(e,s)<s.r+e.r&&e.state!=='rise'){
          e.slow=s.kind==='rain'?.66:.28
          this.hit(e,s.power,dir(s,e),0,s.kind)
        }
        for(const pot of this.pots)if(dist(pot,s)<s.r)this.breakPot(pot)
      }
      this.fields=this.fields.filter(s=>s.count>0)
    }
    orbiters(){
      const p=this.p,axes=p.ult>0&&this.weapon==='axe'
      const arr=[]
      for(let i=0;i<(axes?4:0)+2*this.rank('orbit');i++){
        const blade=axes&&i<4
        const a=blade?this.t*5+i*Math.PI/2:-this.t*3.9+i*Math.PI
        const r=blade?136+40*Math.sin(this.t*4.4):113
        const q={x:p.x,y:p.y,blade,a,i}
        walk(q,a,r)
        arr.push(q)
      }
      return arr
    }
    abilities(dt){
      const p=this.p
      for(const echo of this.deferred)if((echo.delay-=dt)<=0)this.cut(echo,true)
      this.deferred=this.deferred.filter(s=>s.delay>0)
      this.tickFields(dt)
      if(p.ult>0){
        if((p.ultTimer-=dt)<=0){
          p.ultTimer+=.25
          if(this.weapon==='sword'&&p.ultHits<8){
            const a=p.ultHits*1.4
            this.event('slash',{x:p.x,y:p.y,a,r:251,arc:TAU,index:2,spin:true})
            this.clearShots(p,268)
            for(const e of this.foes)if(dist(e,p)<249+e.r)this.hit(e,54,dir(p,e),19,'ult')
            for(const pot of this.pots)if(dist(p,pot)<262)this.breakPot(pot)
          }else if(this.weapon==='bow'&&p.ultHits<9){
            const target=this.nearest(p)
            if(target){
              this.event('pillar',{x:target.x,y:target.y})
              this.burst(target,151,47,'solar')
            }
          }
          p.ultHits++
        }
        p.ult=Math.max(0,p.ult-dt)
      }
      if(this.rank('orbit')||p.ult&&this.weapon==='axe'){
        for(const s of this.orbiters())for(const e of this.foes)if(e.hp>0&&e.state!=='rise'&&dist(e,s)<e.r+(s.blade?66:36)){
          const key=s.blade?'axeCooldown':'starCooldown'
          if((e[key]||0)>this.t)continue
          e[key]=this.t+(s.blade?.205:.38)
          this.hit(e,s.blade?26:24,dir(p,e),17,'orbit')
        }
      }
      if(this.companion){
        const pet=this.companion,prey=this.nearest(p),q=prey||p,d=dist(pet,q)
        pet.wait-=dt;pet.leap=Math.max(0,pet.leap-dt)
        if(d>57){
          pet.face=q.x>pet.x?1:-1
          pet.run+=dt*13
          walk(pet,dir(pet,q),dt*(pet.leap?710:520))
          constrain(pet,this.stage.art)
        }
        if(prey&&d<131&&pet.wait<=0){
          pet.leap=.32
          pet.wait=.92
          this.hit(prey,37,dir(pet,prey),65,'pet')
        }
      }
      this.pots=this.pots.filter(s=>!s.broken)
    }
    lightning(damage){
      const hit=new Set()
      let origin=this.p
      for(let i=0;i<4;i++){
        const next=this.nearest(origin,i===0?480:410,hit)
        if(!next)break
        hit.add(next.id)
        this.event('bolt',{x:origin.x,y:origin.y,toX:next.x,toY:next.y})
        this.hit(next,damage,dir(origin,next),75,'bolt')
        origin=next
      }
    }
    hit(e,dmg,angle,kick,kind,swing){
      if(e.hp<=0 || e.state==='rise' || this.sprint&&this.kills>=100)return
      if(e.type==='k'&&(this.altars||e.phase===1&&e.hp<=Math.floor(e.maxHp/2))){
        if(!e.blockUntil||this.t>e.blockUntil){
          this.event('block',{x:e.x,y:e.y})
          this.sound('block',e,'foe')
          e.blockUntil=this.t+.45
        }
        return
      }
      const crit=this.crits()<.07+.22*this.rank('star')+(this.legacy.arena?.20:0)
      const raw=Math.round(dmg*(crit?(this.legacy.arena?2.5:2):1))
      // A simultaneous volley may hit in the same step before the altar spawn.
      const damage=e.type==='k'&&e.phase===1?Math.min(raw,e.hp-Math.floor(e.maxHp/2)):raw
      e.hp=Math.max(e.hp-damage,0)
      const boss=e.type==='k'||e.type==='h', heavy=boss||'bav'.includes(e.type)||e.champion
      if(swing){
        if(swing.index===2&&this.rank('echo')&&!swing.echo){
          this.p.nova=Math.max(0,this.p.nova-1)
          swing.echo=true
        }
        if(this.rank('embers')){
          e.burn=4
          e.sear=e.sear>0?e.sear:.5
        }
        if(e.mark>0&&(!e.markHit||this.t-e.markHit>.24)){
          e.markHit=this.t
          this.pending.push({x:e.x,y:e.y,r:125,damage:28})
        }
      }
      if(this.rank('mark')&&['nova','rain','tide'].includes(kind))e.mark=5
      if(kind!=='burn'&&kind!=='ult'&&kind!=='solar')this.gain(swing?(kind==='axe'?2.55:4.6):1.55)
      const power=kick*(boss||e.type==='a'?0:heavy?.36:1)
      if(e.state!=='rush'&&!(e.state==='wind'&&e.champion)){
        e.kx+=Math.cos(angle)*power
        e.ky+=Math.sin(angle)*power
        if(e.state==='seek'&&!heavy)e.stun=.125
        if(!heavy&&kick>=420&&e.state==='wind'){
          e.state='seek'
          e.stun=.34
          e.cd=.4
        }
      }
      e.hit=.125
      this.combo++
      if(this.links.souls&&this.combo%10===0){
        for(const turn of [-1,0,1]){
          const b=this.bullet(this.p,angle+turn*1.34,510,35,'seek')
          b.life=1.65
          b.curve=turn*.17
        }
      }
      this.comboTime=2.45
      this.bestCombo=Math.max(this.bestCombo,this.combo)
      this.event('hit',{x:e.x,y:e.y,victim:e.id,type:e.type,a:angle,damage,crit,kind,heavy,big:kick>=420})
      this.sound(crit?'crit':'hit',e)
      if(e.hp)return
      if(e.type==='a'){
        this.zones=this.zones.filter(z=>z.source!==e.id)
        this.event('vanish',{x:e.x,y:e.y,type:e.type,victim:e.id})
        this.sound('kill',e)
        if(e.core){
          this.shards.push({x:e.x,y:e.y,life:0,value:16})
          this.event('core',{n:3-this.altars})
          this.gain(15)
        }else if(!this.altars){
          this.event('unseal')
          this.sound('enter')
        }
        return
      }
      this.kills++
      this.event('vanish',{x:e.x,y:e.y,type:e.type,victim:e.id})
      this.sound('kill',e)
      this.gain(3)
      const gold=types[e.type].gold*(e.elite?2:1)
      if(gold&&(!e.minion||this.stageTime<30))this.shards.push({x:e.x,y:e.y,life:0,value:gold})
      if(this.rank('bite'))this.heal(3*this.rank('bite'))
      if(this.rank('soul'))this.pending.push({x:e.x,y:e.y,r:155,damage:38*this.rank('soul')})
    }
    heal(amount){
      const p=this.p,n=Math.min(amount,p.maxHp-p.hp)
      if(n>0){
        p.hp+=n
        this.event('heal',{x:p.x,y:p.y,amount:n})
      }
    }
    hurt(amount,angle){
      const p=this.p
      if(this.state!=='fight'||this.sprint&&this.kills>=100)return
      if(p.invul>0){
        if(p.dash&&!p.dodged){
          p.dodged=true
          this.perfects++
          p.counter=1.65
          this.gain(24)
          this.event('evade',{x:p.x,y:p.y,a:p.dashDir})
          this.sound('evade',p)
          if(this.rank('spark'))this.lightning(70)
        }
        return
      }
      if(this.links.ward&&this.t>=p.ward){
        p.ward=this.t+12
        p.invul=.56
        this.event('guard',{x:p.x,y:p.y})
        this.sound('guard',p)
        return
      }
      const dmg=Math.max(1,Math.round(amount*Math.pow(.75,this.rank('armor'))))
      p.hp=Math.max(0,p.hp-dmg)
      this.taken+=dmg
      p.invul=.69
      p.stun=.10
      p.flash=.21
      walk(p,angle,26)
      constrain(p,this.stage.art)
      this.combo=this.comboTime=0
      this.event('hurt',{x:p.x,y:p.y,a:angle,damage:dmg})
      this.sound('hurt',p)
      if(p.hp>0)return
      if((this.rank('revive')&&!this.revived)||(this.legacy.garden&&!this.moonUsed)){
        const moon=!this.rank('revive')||this.revived
        if(moon)this.moonUsed=true
        else this.revived=true
        this.heal(Math.ceil(p.maxHp*.5))
        p.invul=2.4
        this.burst(p,310,105,'nova')
        this.sound('nova',p)
        this.event('revive',{moon})
        return
      }
      this.state='dead'
      this.sound('death')
      this.event('end',{win:false})
    }
    setState(e,state,duration){
      e.state=state
      e.wait=duration
      e.duration=duration
    }
    // Pick a real foothold just behind the point the jaws will strike.
    // Near a rail favour a lateral pounce over dropping the torso onto a
    // sword fighter. The circle (and where it can hurt) stays where it was.
    landing(e){
      const mark=e.land
      let goal,best=-Infinity
      for(const t of [.64,-.64,0,1.13,-1.13,1.56,-1.56,2.15,-2.15,Math.PI]){
        const q={...mark}
        walk(q,e.dir+Math.PI+t*e.turn,129)
        constrain(q,this.stage.art)
        const score=dist(q,mark)+.28*Math.abs(q.x-mark.x)-Math.abs(t)*18
        if(score>best){goal=q;best=score}
      }
      return goal
    }
    // A heavy enemy spends its recovery planting a new stance. Select a
    // clear arc facing the player. Its next tell only starts once planted.
    retreat(e,range){
      const p=this.p,back=(dist(e,p)>34?dir(p,e):e.dir+Math.PI)
      let best=-Infinity,end
      for(const t of [0,.45,-.45,.88,-.88,1.31,-1.31,1.68,-1.68,2.18,-2.18,Math.PI]){
        const q={x:p.x,y:p.y}
        walk(q,back+t*e.turn,range)
        constrain(q,this.stage.art)
        const score=dist(q,p)+.18*Math.abs(q.x-p.x)-.25*dist(q,e)-18*Math.abs(t)
        if(score>best){end=q;best=score}
      }
      if(dist(e,end)>24)e.retreat={x:e.x,y:e.y,end}
    }
    recover(e){
      const from=e.retreat
      if(!from)return
      const u=clamp((1-e.wait/e.duration-.155)/.706,0,1)
      // In flight the centre of mass keeps its horizontal velocity. The
      // vertical part of this same arc is projected by the character rig.
      const k=e.type==='h'?u:u*u*(3-2*u)
      e.x=from.x+(from.end.x-from.x)*k
      e.y=from.y+(from.end.y-from.y)*k
      constrain(e,this.stage.art)
      e.move=u>0&&u<1
      if(dist(e,this.p)>32)e.dir=dir(e,this.p)
      if(e.wait<=0)e.retreat=null
    }
    // Ordinary enemies remain permeable. A sword lunge into a boss stops at
    // its shoulders. A dash can still pass clean through either direction.
    contact(dt){
      const p=this.p
      if(p.dash||this.sprint)return
      for(const e of this.foes){
        if(e.hp<=0||e.state==='rise'||e.state==='rush'||e.followUp)continue
        const h=e.type==='h'
        if(!h&&e.type!=='k'&&!e.champion)continue
        if(h&&e.state==='wind'&&e.skill==='pounce'&&e.wait<.29)continue
        const d=dist(e,p),radius=h?133:e.type==='k'?86:e.type==='b'?93:78
        if(d>=radius){e.slide=null;continue}
        const a=d>8?dir(e,p):e.dir
        if(e.slide&&this.t<e.slide.until&&Math.cos(a-e.slide.heading)<.34){
          walk(p,e.slide.heading,dt*526)
          constrain(p,this.stage.art)
          continue
        }
        e.slide=null
        const step=Math.min(radius-d,dt*686)
        const x=p.x,y=p.y
        walk(p,a,step)
        constrain(p,this.stage.art)
        if(dist(p,e)<d+.28*step&&d<radius-1){
          // A normal or tangent can point into BOTH walls. Test a whole
          // sidestep, then travel towards the nearest reachable point at
          // normal contact speed. No snapping to the far side of a boss.
          p.x=x;p.y=y
          let best=Infinity,heading=a
          for(let j=1;j<=16;j++){
            for(const side of [e.turn,-e.turn]){
              const q={x:e.x,y:e.y}
              walk(q,a+side*j*Math.PI/16,radius+1)
              constrain(q,this.stage.art)
              if(dist(e,q)<radius-.1)continue
              const length=dist(p,q)
              if(length<best){best=length;heading=dir(p,q)}
            }
            if(Number.isFinite(best))break
          }
          e.slide={heading,until:this.t+.34}
          walk(p,heading,Math.min(dt*526,best))
          constrain(p,this.stage.art)
        }
      }
    }
    wind(e,move,duration,r,arc=TAU){
      const speed=(e.phase===2?.82:1)/(1+.025*this.heat)
      e.retreat=null;e.followUp=false
      this.setState(e,'wind',duration*speed)
      e.move=false
      e.skill=move
      if(dist(e,this.p)>12||!('kh'.includes(e.type)||e.champion))e.dir=dir(e,this.p)
      e.face=Math.cos(e.dir)>0?1:-1
      e.reach=r
      e.arc=arc
      e.kx=e.ky=0
      if(move==='rush'){
        e.length=Math.min(r,dist(e,this.p)+140)
        e.width=e.type==='k'?86:65
      }
      if(move==='pounce'){
        e.land={x:this.p.x,y:this.p.y}
        e.plant=this.landing(e)
        this.zone(e.land,r,e.duration,e.power,'fang')
      }
      if(move==='summon'){
        for(const offset of [0,-200,200]){
          const pos={x:this.p.x+offset,y:this.p.y}
          constrain(pos,this.stage.art)
          this.zone(pos,125,e.duration,e.power,'sun')
        }
      }
      if('kbh'.includes(e.type))this.sound('warn',e,'foe')
    }
    zone(pos,r,delay,power,kind){
      this.zones.push({x:pos.x,y:pos.y,r,life:delay,duration:delay,power,kind,
        tied:(kind==='fang'||kind==='sun')?this.stepId:-1})
    }
    enemyStep(dt){
      const p=this.p
      for(const e of this.foes){
        if(e.hp<=0 || this.state!=='fight')continue
        e.hit=Math.max(0,e.hit-dt)
        e.wait-=dt
        e.cd-=dt
        e.stun-=dt
        e.move=false
        if(e.state==='rise'){
          if(e.wait<=0){
            e.state='seek'
            e.cd=.42
            this.event('rise',{x:e.x,y:e.y})
            if(e.sundered){
              e.sundered=false
              this.hit(e,49,dir(p,e),0,'sever')
            }
          }
          continue
        }
        if(e.kx||e.ky){
          e.x+=e.kx*dt
          e.y+=e.ky*dt*Z
          e.kx*=Math.exp(-8*dt)
          e.ky*=Math.exp(-8*dt)
          constrain(e,this.stage.art)
        }
        if(e.slow>0)e.slow-=dt
        if(e.mark>0)e.mark-=dt
        if(e.burn&&(e.sear-=dt)<=0){
          e.sear+=.5
          e.burn--
          this.hit(e,7*this.rank('embers'),0,0,'burn')
          if(e.hp<=0)continue
        }
        if(e.type==='a')continue
        const boss=e.type==='k', d=dist(e,p),a=dir(e,p)
        if(boss&&e.phase===1&&e.hp<=e.maxHp*.5){
          e.phase=2
          e.pattern=0
          e.speed*=1.24
          const leftHigh=this.random()<.5
          this.spawn('a',390,leftHigh?385:665,.62).sundered=e.sundered
          this.spawn('a',1210,leftHigh?665:385,.62).sundered=e.sundered
          e.sundered=false
          this.wind(e,'summon',1.65,0)
          this.brandClock=2.75
          this.event('rage')
          this.sound('boss',e,'foe')
          continue
        }
        if(e.type==='v'){
          // The scarab flees in an arc rather than sticking in a corner.
          if(e.cd<=0){
            const pts=[{x:365,y:357},{x:1190,y:338},{x:1280,y:627},{x:792,y:727},{x:375,y:632}]
            e.goal=pts.sort((l,r)=>(dist(p,r)+dist(e,r)*.45)-(dist(p,l)+dist(e,l)*.45))[0]
            e.cd=this.rng(1.12,1.92)
          }
          let away=d<190?a+Math.PI:dir(e,e.goal||{x:800,y:540})
          // Once boxed in, skitter along a free wall before steering away.
          // Commit briefly so sword knockback cannot flip the exit each tick.
          if(e.skirtUntil>this.t)away=e.skirt
          else if(d<190){
            const next={x:e.x,y:e.y}
            walk(next,away,25)
            constrain(next,this.stage.art)
            if(dist(next,e)<13){
              let best=-Infinity
              for(const t of [1,-1,1.48,-1.48,1.87,-1.87,2.29,-2.29,Math.PI]){
                const q={x:e.x,y:e.y},heading=away+t*e.turn
                walk(q,heading,173)
                constrain(q,this.stage.art)
                const score=dist(q,p)+dist(q,e)*.78-.17*dist(q,e.goal||p)
                if(score>best){e.skirt=heading;best=score}
              }
              away=e.skirt
              e.skirtUntil=this.t+.68
            }
          }
          e.face=Math.cos(away)>0?1:-1
          e.move=true
          e.anim+=dt*9
          walk(e,away,e.speed*dt*(e.slow>0?.49:1))
          constrain(e,this.stage.art)
          if((e.trail-=dt)<=0){
            e.trail=1.64
            this.zone(e,103,.92,e.power,'gold')
          }
          continue
        }
        if(e.type==='h'){
          if(e.hp<e.maxHp*.5&&e.phase===1){
            e.phase=2
            this.event('howl')
            this.sound('howl',null,'foe')
          }
          if(e.state==='wind'&&e.skill==='pounce'&&e.wait<.29){
            const d=dist(e,e.plant)
            if(d>0)walk(e,dir(e,e.plant),Math.min(d,d*dt/Math.max(e.wait+dt,.0001)))
            if(e.wait<.15)e.dir=dir(e.plant,e.land)
          }
        }
        if(e.stun>0)continue
        if(e.state==='wind'){
          if(e.wait<=0)this.release(e)
          continue
        }
        if(e.state==='recover'){
          this.recover(e)
          if(e.wait<=0){
            e.state='seek'
            if(e.followUp){e.followUp=false;this.wind(e,'smash',.67,203)}
          }
          continue
        }
        if(e.state==='rush'){
          walk(e,e.dir,e.length/e.duration*dt)
          e.anim+=dt*10
          constrain(e,this.stage.art)
          for(const pot of this.pots)if(dist(e,pot)<=e.width+pot.r)this.breakPot(pot)
          if(!e.struck&&dist(e,p)<=e.width){
            e.struck=true
            this.hurt(e.power,e.dir)
          }
          if(e.wait<=0){
            if(boss&&Math.abs(p.x-e.x)<91&&dist(e,p)<216){
              // After charging into a wall, plant to one side of the
              // target. The circular swing locks AFTER the sidestep.
              const a={x:p.x+154*e.turn,y:e.y},b={x:p.x-154*e.turn,y:e.y}
              for(const q of [a,b]){
                q.y=clamp(q.y,p.y-43,p.y+43)
                constrain(q,this.stage.art)
              }
              const end=dist(a,p)>134?a:b
              this.setState(e,'recover',.306)
              e.followUp=true
              e.retreat={x:e.x,y:e.y,end}
            }else if(boss)this.wind(e,'smash',.67,203)
            else {
              this.setState(e,'recover',.66)
              e.cd=1.35
            }
          }
          continue
        }
        e.face=Math.cos(a)>0?1:-1
        if(e.cd<=0){
          if(e.type==='h'){
            const move=['pounce','maw','breath','rush','pounce','breath'][e.pattern++%6]
            if(move==='pounce'||move==='maw'&&d>283)this.wind(e,'pounce',1.13,182)
            else if(move==='maw')this.wind(e,'maw',.73,276,3.8)
            else if(move==='rush')this.wind(e,'rush',.78,767)
            else this.wind(e,'breath',1.06,560,1.65)
            continue
          }
          if(e.type==='s'&&d<=104){
            this.wind(e,'cut',.63,134,2.52)
            continue
          }
          if(e.type==='m'&&d<=660){
            this.wind(e,'cast',.92,670)
            continue
          }
          if(e.type==='g'&&d<=890){
            this.wind(e,'beam',1.12,1400)
            e.width=e.elite?69:49
            continue
          }
          if(e.type==='b'){
            if(d<145){this.wind(e,'smash',.93,178);continue}
            if(d<530){this.wind(e,'rush',1.04,540);continue}
          }
          if(boss){
            const sequence=e.phase===1?['rush','fan','cut','summon','cut']:['fan','rush','summon','cut','rush']
            const skill=sequence[e.pattern%sequence.length]
            e.pattern++
            if(skill==='summon')this.wind(e,skill,1.3,0)
            else if(skill==='fan')this.wind(e,skill,1,0)
            else if(skill==='rush'||d>225)this.wind(e,'rush',.84,710)
            else this.wind(e,'cut',.72,269,4.05)
            continue
          }
        }
        let speed=e.speed*(e.slow>0?.52:1), angle=a
        if(e.type==='m'||e.type==='g'){
          if(d<290)angle+=Math.PI
          else if(d<485){angle+=e.turn*1.5;speed*=.65}
        }else if(d<(e.type==='h'?140:boss?90:e.champion?96:e.r+p.r+17))speed=0
        else if(d>165&&!boss)angle+=.17*e.turn
        if(speed>0){
          e.move=true
          e.anim+=dt*speed*.063
          walk(e,angle,speed*dt)
          constrain(e,this.stage.art)
        }
      }
      this.contact(dt)
      // Gentle separation without moving the origin of an attack telegraph.
      for(let i=0;i<this.foes.length;i++){
        const e=this.foes[i]
        if(e.state!=='seek'||e.hp<=0||e.type==='a')continue
        for(let j=0;j<this.foes.length;j++){
          const other=this.foes[j]
          if(other===e||other.state==='rise'||other.hp<=0)continue
          const overlap=(e.r+other.r)*1.33-dist(e,other)
          if(overlap>0)walk(e,dir(other,e),Math.min(overlap,dt*115))
        }
        constrain(e,this.stage.art)
      }
    }
    release(e){
      const p=this.p, boss=e.type==='k'
      if(e.skill==='rush'){
        e.struck=false
        this.setState(e,'rush',Math.max(.17,e.length/(boss?1380:1110)))
        this.event('rush',{x:e.x,y:e.y,a:e.dir})
        this.sound('dash',e,'foe')
        return
      }
      if(e.skill==='breath'){
        this.sound('howl',e,'foe')
        // The three heads rake the floor along the breath axis. Sword
        // parries still stop the individual fireballs. Leave the footprint
        // before the delayed eruptions, or dash across the glowing seam.
        const span=clamp(dist(e,p),183,740)
        for(const i of [0,-1,1]){
          const point={x:e.x,y:e.y},d=span+i*222
          if(d<60||d>914)continue
          walk(point,e.dir,d)
          if(point.x<129||point.x>1471||point.y<204||point.y>861)continue
          this.zone(point,i===0?153:110,1.03+i*.105,e.power+5,'claw')
        }
        const stride=e.phase===1?.28:.204
        for(let i=-3;i<=3;i++){
          this.bullet(e,e.dir+stride*i,377,e.power-3,'fire')
          if(e.phase===2)this.bullet(e,e.dir+stride*(i+.5),260,e.power-3,'fire')
        }
      }else if(e.skill==='pounce'){
        Object.assign(e,e.plant)
        const count=e.phase===1?8:14
        for(let i=0;i<count;i++)this.bullet(e,e.dir+i*TAU/count,272,e.power-5,'fire')
        this.sound('nova',e,'foe')
      }else if(e.skill==='cast'){
        const n=e.elite?3:1
        for(let j=0;j<n;j++)this.bullet(e,e.dir+(j-(n-1)/2)*.28,270+this.level*20,e.power,'wisp')
        this.sound('cast',e,'foe')
      }else if(e.skill==='beam'){
        const angle=dir(e,p)-e.dir
        const lateral=Math.abs(Math.sin(angle)*dist(e,p)),along=Math.cos(angle)*dist(e,p)
        if(lateral<=e.width&&along>=0&&along<=e.reach)this.hurt(e.power,e.dir)
        this.event('beam',{sourceId:e.id,x:e.x,y:e.y,a:e.dir,width:e.width,reach:e.reach})
        this.sound('cast',e,'foe')
      }else if(e.skill==='fan'){
        const count=e.phase===2?15:11
        for(let j=0;j<count;j++)this.bullet(e,e.dir+TAU*j/count,305,e.power-5,'fire')
        if(e.phase===2)for(let j=0;j<count;j++)this.bullet(e,e.dir+TAU*(j+.5)/count,195,e.power-5,'fire')
        this.sound('cast',e,'foe')
      }else if(e.skill==='summon'){
        if(e.phase===2&&this.foes.length<3&&!this.altars){
          this.spawn('s',e.x<800?1285:318,455,1.1)
          this.spawn('m',e.x<800?355:1230,640,1.1)
        }
      }else{
        if(dist(p,e)<=e.reach&&(e.arc===TAU||inArc(e.dir,dir(e,p),e.arc)))this.hurt(e.power,e.dir)
        if(e.skill==='smash'){
          this.event('burst',{x:e.x,y:e.y,r:e.reach,kind:'enemy'})
          this.sound('nova',e,'foe')
        }else {
          this.event('slash',{x:e.x,y:e.y,a:e.dir,r:e.reach,arc:e.arc,index:0,enemy:true})
          this.sound('slash1',e,'foe')
        }
      }
      const leap=e.skill==='pounce'
      this.setState(e,'recover',boss?.55:e.type==='b'?.75:leap||e.skill==='maw'?.69:.44)
      if(leap&&dist(e,p)<203)this.retreat(e,268)
      if(e.type==='h'&&e.skill==='maw'&&dist(e,p)<300)this.retreat(e,448)
      if(boss&&e.skill==='cut'&&dist(e,p)<200)this.retreat(e,293)
      e.cd=boss?(e.phase===2?.88:1.2):e.type==='h'?(e.phase===2?.59:.94):e.type==='m'||e.type==='g'?this.rng(1.66,2.22):this.rng(.87,1.34)
      if(e.champion&&e.phase===2)e.cd*=.61
    }
    bullet(origin,angle,speed,power,kind){
      const friend=kind==='blade'||kind==='arrow'||kind==='axe'||kind==='seek'
      const b={x:origin.x,y:origin.y,angle,heading:angle,age:0,speed,power,kind,friend,hit:friend?new Set():null,life:friend?.71:4}
      if(!friend&&origin.id)b.sourceId=origin.id
      this.projectiles.push(b)
      return b
    }
    updateBullets(dt){
      for(const b of this.projectiles){
        if(b.dead)continue
        b.life-=dt
        b.age+=dt
        if(b.kind==='seek'){
          const target=this.nearest(b)
          if(target){
            const a=dir(b,target)-b.angle
            b.angle+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*11)
          }
        }
        if(b.kind==='axe'){
          if(!b.back&&((b.turn-=dt)<=0||b.x<144||b.x>1456||b.y<235||b.y>820)){
            b.hit.clear()
            b.back=true
            b.speed=1111
            if(this.legacy.forge)this.burst(b,176,42,'undertow')
          }
          if(b.back)b.angle=dir(b,this.p)
        }
        walk(b,b.angle,b.speed*dt)
        if(b.friend){
          const r=b.kind==='axe'?51:b.kind==='arrow'?18:39
          for(const e of this.foes)if(e.hp>0&&!b.hit.has(e.id)&&dist(e,b)<e.r+r&&e.state!=='rise'){
            b.hit.add(e.id)
            this.hit(e,b.power,b.angle,b.kind==='arrow'?15:55,b.kind,b.swing)
            if(b.kind==='seek'){b.dead=true;break}
          }
          for(const pot of this.pots)if(dist(pot,b)<pot.r+r)this.breakPot(pot)
          if(b.back&&dist(this.p,b)<26)b.dead=true
        }else if(dist(b,this.p)<this.p.r+13){
          b.dead=true
          this.hurt(b.power,b.angle)
          if(this.state!=='fight')return
          this.event('deflect',{x:b.x,y:b.y})
        }else{
          for(const pot of this.pots)if(!pot.broken&&dist(pot,b)<pot.r+12){
            this.breakPot(pot)
            b.dead=true
            break
          }
        }
      }
      this.projectiles=this.projectiles.filter(b=>!b.dead&&b.life>0&&b.x>70&&b.x<1530&&b.y>165&&b.y<875)
    }
    castFetter(){
      const art=this.stage.art
      const p=this.p,side=this.fetterSide
      this.fetterSide=1-side
      // Aim once, from one of the two gateposts. The line goes through
      // the hero's feet at cast time and never homes in on a moving hero.
      const origin=art==='kennel'?[388,242]:art==='arena'?[505,224]:[484,235]
      const a=dir({x:side?1600-origin[0]:origin[0],y:origin[1]},p)
      const duration=(this.sawFetter?(art==='kennel'?1.32:1.24):1.61)/(1+this.heat*.019)
      this.fetter={x:p.x,y:p.y,dx:Math.cos(a),dy:Math.sin(a),w:79,
        life:duration,duration,power:Math.round((art==='kennel'?31:35)*(1+.14*this.heat))}
      this.event('bind',{first:!this.sawFetter,retry:!this.cuts,duration})
      this.sawFetter=true
      this.sound('haul',p,'foe')
    }
    sever(f){
      this.fetter=null
      this.fetterTimer=this.stage.art==='arena'?2.27:2.86
      const enemies=this.foes.filter(e=>e.hp>0&&(e.champion||e.type==='h'||
        (this.altars?e.type==='a':e.type==='k')))
      const p=this.p
      this.cuts++
      this.gain(12)
      this.event('sever',{x:p.x,y:p.y,a:p.dashDir,line:f,
        targets:enemies.map(e=>({x:e.x,y:e.y,id:e.id}))})
      this.sound('rend',p)
      for(const e of enemies){
        // A break can land on the very step the king calls his shield.
        // Store the return charge until both stones are solid targets.
        if(e.type==='a'&&e.state==='rise'||e.type==='k'&&e.phase===1&&e.hp<=Math.floor(e.maxHp/2)){
          e.sundered=true
        }else this.hit(e,e.type==='a'?49:e.champion?70:126,dir(p,e),140,'sever')
      }
    }
    shackles(dt){
      const f=this.fetter
      if(!this.foes.some(e=>e.hp>0&&(e.type==='h'||e.type==='k'||e.champion)))return
      if(!f){
        if(this.fetterTimer>0&&(this.fetterTimer-=dt)<=0){
          this.fetterTimer=0
          this.castFetter()
        }
        return
      }
      f.life-=dt
      if(f.life>0)return
      const d=across(f,this.p)
      const inside=Math.abs(d)<=f.w
      if(inside&&this.p.dash){
        this.hurt(f.power,this.p.dashDir)
        if(this.fetter===f)this.sever(f)
        return
      }
      this.event('snap',{line:{...f},x:f.x,y:f.y})
      this.sound('slam',f,'foe')
      if(inside)this.hurt(f.power,Math.atan2(f.dy,f.dx)+(d>=0?1:-1)*Math.PI/2)
      if(inside&&!f.echo){
        // A second, narrower pulse is announced only when the first
        // catches someone. Moving away also works with no dash charges.
        f.echo=true
        f.life=f.duration=.982
        f.w=63
        f.power=Math.round(f.power*.64)
      }else{
        this.fetter=null
        this.fetterTimer=this.stage.art==='arena'?1.98:2.24
      }
    }
    updateZones(dt){
      if(this.sprint&&(this.hazardTime-=dt)<=0){
        this.zone(this.p,127,1.08,27,'shade')
        if(this.checkpoint>=3)this.zones.at(-1).echoes=this.checkpoint>=5?2:1
        this.sound('warn')
        this.hazardTime=4.08-Math.min(1.03,this.t*.024)
      }
      if(this.stage.art==='forge'&&(this.hazardTime-=dt)<=0){
        this.zone(this.p,132,1.05,14,'fire')
        this.hazardTime=this.rng(2.2,3.15)
      }
      // The lit altars take turns branding the ground. Breaking the source
      // immediately extinguishes its warning. This gives an active raider a
      // much shorter, safer second phase than standing still by the king.
      if(this.brandClock>0&&(this.brandClock-=dt)<=0){
        const altars=this.foes.filter(e=>e.type==='a'&&e.hp>0&&!e.core)
        if(altars.length){
          const a=altars.find(v=>v.id!==this.lastSource)||altars[0]
          this.zone(this.p,164,1.13,Math.round(22*(1+.14*this.heat)),'brand')
          Object.assign(this.zones.at(-1),{source:a.id,sx:a.x,sy:a.y})
          this.lastSource=a.id
          this.brandClock=2.18
          this.sound('warn',a,'foe')
        }
      }
      for(const z of this.zones){
        // A wind-up starts after the actor's clock advanced this tick.
        // Its synchronised warning must not run one substep ahead of it.
        if(z.tied===this.stepId)continue
        if(z.source&&!this.foes.some(e=>e.id===z.source&&e.hp>0)){z.life=0;continue}
        z.life-=dt
        if(z.life<=0){
          const inside=dist(z,this.p)<=z.r
          if(inside)this.hurt(z.power,dir(z,this.p))
          if(this.state!=='fight')return
          if(z.kind==='bomb'||z.kind==='fire'){
            for(const e of this.foes)if(dist(z,e)<z.r+e.r)this.hit(e,z.kind==='bomb'?118:82,dir(z,e),320,'bomb')
          }
          this.event('burst',{x:z.x,y:z.y,r:z.r,kind:z.kind})
          this.sound('cast',z)
          // A cursed patch stays where the first bolt fell. A dash at
          // contact grounds it, as does simply leaving the marked floor.
          // Re-arm this same object only after publishing the old radius.
          if(z.kind==='shade'&&z.echoes&&inside&&!this.p.dash&&this.kills<100){
            if(!z.repeat)this.event('aftershock',{x:z.x,y:z.y})
            z.echoes--
            z.repeat=true
            z.r-=12
            z.power-=3
            z.life=z.duration=.99
            this.sound('warn')
          }
        }
      }
      this.zones=this.zones.filter(z=>z.life>0)
    }
    updateLoot(dt){
      for(const s of this.shards){
        s.life+=dt
        if(s.life<.21)continue
        const d=dist(s,this.p)
        if(d<22||s.life>1.55||this.state==='clear'&&this.gap<.19){
          this.money+=s.value
          s.done=true
          this.sound('pickup')
          this.event('coin',{x:this.p.x,y:this.p.y,value:s.value})
        }else walk(s,dir(s,this.p),Math.min(d,dt*(360+s.life*1150)))
      }
      this.shards=this.shards.filter(s=>!s.done)
    }
    between(){
      if(this.sprint&&this.kills>=100||this.level===stages.length-1){
        this.state='won'
        this.sound('victory')
        this.event('end',{win:true})
        return
      }
      this.state='choose'
      this.rerolls=0
      this.picksLeft=this.wager?2:1
      if(!this.sprint)this.award()
      this.extraBought=false
      this.healUsed=false
      this.heal(10)
      this.roll()
      this.sound('boon')
      this.event('choose')
    }
    roll(){
      const pool=boons.filter(b=>this.rank(b.id)<b.max&&!this.options.includes(b))
      this.options=[]
      for(let i=0;i<3;i++){
        const pick=Math.floor(this.draws()*pool.length)
        this.options.push(pool.splice(pick,1)[0])
      }
    }
    buy(action){
      if(this.state!=='choose')return false
      if(action==='heal' && this.money>=this.healPrice && !this.healUsed && this.p.hp<this.p.maxHp){
        this.money-=this.healPrice
        this.heal(this.healAmount)
        this.healUsed=true
      }else if(action==='extra'&&!this.extraBought&&this.options.length>this.picksLeft&&this.money>=this.extraPrice){
        this.money-=this.extraPrice
        this.extraBought=true
        this.extraPicks++
        this.picksLeft++
      }else if(action==='reroll'&&this.options.length===3&&this.money>=this.rerollPrice){
        this.money-=this.rerollPrice
        this.rerolls++
        this.roll()
      }else return false
      this.sound('pickup')
      return true
    }
    choose(i){
      if(this.state!=='choose'||!Number.isInteger(i)||!this.options[i])return false
      const boon=this.options[i]
      this.inventory[boon.id]=this.rank(boon.id)+1
      const u=this.family(boon.id)
      if(u&&!this.links[u.id]&&this.progress(u)>=2){
        this.links[u.id]=true
        this.event('link',{link:u})
        this.sound('boon')
      }
      this.bestowed++
      if(boon.id==='life'){
        this.p.maxHp+=35
        this.heal(35)
      }
      if(--this.picksLeft>0){
        this.options.splice(i,1)
        this.sound('boon')
        return true
      }
      this.options=[]
      if(this.sprint){
        this.state='ready'
        this.p.invul=Math.max(this.p.invul,.66)
        this.resetBuffers()
        this.sound('enter')
      }else if(this.level<3){
        this.state='route'
        this.event('route')
      }else{
        this.level++
        this.wager=false
        this.room()
        this.sound('enter')
      }
      return true
    }
    takeAll(){
      if(!this.canTakeAll)return false
      // Same costs, unlocks and bond events as selecting left to right.
      const count=this.options.length
      for(let i=0;i<count;i++)this.choose(0)
      return true
    }
    enter(index,wager=false){
      if(this.state!=='route'||!Number.isInteger(index)||!this.paths[index]||wager&&this.p.hp<=this.wagerCost)return false
      this.route.push(this.paths[index])
      if(wager){
        this.pacts++
        this.p.hp-=this.wagerCost
        this.wagerStreak++
        this.sound('pact')
      }else{
        this.wagerStreak=0
        this.sound('enter')
      }
      this.wager=!!wager
      this.level++
      this.room()
      return true
    }
  }
  const api={Game,Z,TAU,types,stages,forks,objectives,trial,constrain,unions,checkpoints,weapons,arsenal,boons,omen,dist,dir,across,clamp,makeRandom,challengeCode,invitationCode,challengeFrom,dailyChallenge}
  if(typeof module==='object'&&module.exports)module.exports=api
  else scope.Tartarus=api
})(globalThis)
