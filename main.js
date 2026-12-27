(function(){
  'use strict'
  const en=window.AshEnglish,language=window.AshLanguage
  const L=(zh,latin)=>en?latin:zh
  const {Game,boons,unions,stages,omen,clamp,Z,weapons,arsenal,objectives,trial,checkpoints,challengeFrom,challengeCode,invitationCode,dailyChallenge}=window.Tartarus
  const $=sel=>document.querySelector(sel)
  const $$=sel=>Array.from(document.querySelectorAll(sel))
  const board=$('#board'),hud=$('#hud'),screen=$('#screen')
  const audio=window.AudioBus
  const tape=new window.AshReplay.Tape()
  let preview=null
  const storageKey='tartarus.v1'
  const profile={muted:false,shake:!matchMedia('(prefers-reduced-motion: reduce)').matches,wins:0,record:0,fastest:0,heat:0,bestScore:0,weapon:'sword',dailyBest:0,daily:0,unlocks:[],sprintScore:0,sprintBest:0,sprintKills:0,sprintWins:0}
  try{const old=JSON.parse(localStorage.getItem(storageKey));if(old)Object.assign(profile,old)}catch{}
  if(!Array.isArray(profile.unlocks))profile.unlocks=[]
  if(!Array.isArray(profile.collection))profile.collection=[]
  if(!profile.crowns||typeof profile.crowns!=='object'||Array.isArray(profile.crowns))profile.crowns={}
  const crownBest=id=>clamp(Number(profile.crowns[id])||0,0,3)
  if(!arsenal.includes(profile.weapon))profile.weapon='sword'
  function save(){try{localStorage.setItem(storageKey,JSON.stringify(profile))}catch{}}
  const keys=new Set()
  const suspended=new Set()
  const pointers=new Map()
  const buttons=$$('.abilities button')
  const timers=buttons.map(b=>({mask:b.querySelector('.slot b'),label:b.querySelector('.slot em')}))
  const dashFills=[]
  function value(selector,n){
    const node=$(selector)
    if(node.textContent!==String(n))node.textContent=String(n)
  }
  const left={x:0,y:0}
  let edges={},cursor=null,stick=null,mouseId=null,mouseButtons=0
  let game,view,menu='',prevMenu='',selected,heat
  let recentLinks=[]
  let stake=false,setupWeapon,earned=[],guidePage=0
  let bookIndex=0
  let started=false,last=0,statusTimer=0,stats='',lastCombo=0,barShape=''
  const pad=new window.AshPad({pause,openMenu,equip,toggleSprint,unlock:()=>audio.unlock(),arsenal})
  let joy=matchMedia('(pointer:coarse)').matches
  const time=n=>[Math.floor(n/60),Math.floor(n%60)].map(v=>('0'+v).slice(-2)).join(':')
  const svg=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
  const coin='<i class="icon coin" aria-hidden="true"></i>'
  const icon=n=>'<i class="icon'+(n>=24?' oracleIcon':n>=12?' newIcon':'')+'" style="background-position:'+(n%4*100/3)+'% '+(Math.floor((n%12)/4)*50)+'%"></i>'
  const title=s=>'<div class="place"><svg class="laurel"><use href="#flourish"/></svg><h1>'+s+'</h1><svg class="laurel flip"><use href="#flourish"/></svg></div>'
  const action=(id,label,primary=false,dis=false)=>'<button data-click="'+id+'" class="action'+(primary?' primary':'')+'" '+(dis?'disabled':'')+'>'+label+'</button>'
  const section=(...items)=>'<div class="actions">'+items.join('')+'</div>'
  const resume=()=>action('resume',L('继续战斗','Resume'),true)
  let noticeType='',readyAt=null
  function showNotice(str,t=1.3,kind=''){
    noticeType=kind
    $('#notice').textContent=str
    const duel=!!(game.boss||game.hunt)
    $('#notice').classList.toggle('order',duel&&kind!=='bond'&&kind!=='move')
    $('#notice').classList.toggle('departure',kind==='move'||kind==='bond'&&duel)
    statusTimer=t
  }
  function audioState(){
    audio.setMuted(profile.muted||document.hidden)
    audio.setPaused(!!menu&&!preview?.playing)
    $('.sound use').setAttribute('href',profile.muted?'#muteIcon':'#audioIcon')
    const name=profile.muted?L('打开声音','Unmute'):L('静音','Mute')
    $('.sound').setAttribute('aria-label',name)
    $('.sound').title=name+' (M)'
  }
  function toggleAudio(){
    audio.unlock()
    profile.muted=!profile.muted
    audioState()
    save()
    if(!profile.muted)audio.play('select')
  }
  function resetJoy(){
    left.x=left.y=0
    stick=null
    $('#joystick span').style.transform=''
    $('#joystick').removeAttribute('style')
  }
  function release(){
    keys.clear()
    pointers.clear()
    resetJoy()
    cursor=null
    mouseId=null
    mouseButtons=0
    edges={}
    game?.resetBuffers()
    tape.suspend()
    for(const b of buttons)b.classList.remove('used')
  }
  function specialTip(w){
    return (joy||pad.labels)&&game.weapon==='bow'
      ?L('朝最近敌人落下四轮箭雨，命中后减速。','Rain four volleys on the nearest foe. Hits slow enemies.')
      :w.special
  }
  function setWeapon(){
    const w=game.loadout
    hud.dataset.portrait=game.stage.art
    $('.cutaway').style.setProperty('--row',arsenal.indexOf(game.weapon)*50+'%')
    $('.cutaway').style.setProperty('--focus',[1.94,1.57,1.36][arsenal.indexOf(game.weapon)])
    const pick=game.state==='ready'&&!game.level&&!game.t
    $('#loadout').hidden=!pick
    $('#challengeTools').hidden=!pick
    $('#language').hidden=!pick
    $('#sprintButton span').textContent=game.sprint?L('五殿试炼','Five Gates'):L('60 秒百斩','100 Kills')
    $('#challengeButton span').textContent=game.locked?L('更换试炼','Trials'):L('今日试炼','Daily Trial')
    $('#loadout').innerHTML=game.locked?'<div class="locked">'+icon(w.icons[0])+'<b>'+w.name+'</b>　'+(game.daily?L('今日试炼','Daily Trial'):L('同局挑战','Rival Run'))+'</div>':
      '<div class="weapons">'+arsenal.map((k,i)=>'<button data-arm="'+k+'" class="metal '+(k===game.weapon?'wield':'')+'" title="'+weapons[k].name+'　'+weapons[k].basic+'" aria-pressed="'+(game.weapon===k)+'" aria-label="'+L('选择','Equip ')+weapons[k].name+'">'+icon(weapons[k].icons[0])+'<kbd>'+(i+1)+'</kbd></button>').join('')+'</div>'+
      '<button class="armInfo" data-arm="guide"><b>'+w.name+'</b><small>'+w.style+'</small></button>'
    if(joy)buttons[1].setAttribute('aria-label',L('轻触冲刺','Tap to dash'))
    for(const [i,j,name] of [[0,0,w.attack],[2,1,w.skill],[3,2,w.ult]]){
      const el=buttons[i]
      el.querySelector('.slot .icon').outerHTML=icon(w.icons[j])
      el.querySelector('.bind span').textContent=i===3?L('奥义','Ultimate'):i===2?L('绝技','Special'):name
      const tip=en?['Aim with LMB or hold J for auto-aim. ','Aim with RMB or press E to auto-target. ','Press Q at full Fury. ']:['左键瞄准，按住 J 自动迎敌。','右键瞄准，E 自动选目标。','怒气蓄满后按 Q。']
      el.title=(i===3?L('奥义 · ','Ultimate · '):i===2?L('绝技 · ','Special · '):L('普攻 · ','Attack · '))+name+'　'+(joy?'':tip[j])+[w.basic,specialTip(w),w.finisher][j]
      el.setAttribute('aria-label',el.title)
    }
    const flags=[]
    if(game.sprint)flags.push(game.checkpoint<checkpoints.length
      ?L('下一次强化　','Next boon at ')+checkpoints[game.checkpoint]+L(' 斩',' kills'):L('最后冲刺','Final wave'))
    if(game.daily)flags.push(L('今日试炼','Daily Trial'))
    else if(game.targetScore!=null)flags.push(L('对手 ','Rival ')+game.targetScore+L(' 分',' pts'))
    else if(game.locked)flags.push(L('同局挑战','Rival Run'))
    if(game.heat)flags.push(L('狱火 ','Heat ')+game.heat)
    if(game.wager)flags.push(L('血祭 · 多选一项','Blood wager · Extra pick'))
    $('#runTag').hidden=!flags.length
    $('#runTag').textContent=flags.join('　')
  }
  function equip(id){
    if(!game.equip(id))return
    audio.unlock()
    audio.play('select')
    profile.weapon=id
    save()
    setWeapon()
    board.focus({preventScroll:true})
  }
  function enterRoom(){
    stats=''
    barShape=''
    showNotice('',0)
    readyAt=game.chargeReady?game.t:null
    setWeapon()
    if(game.level)window.AshAssets.warm(game)
    audio.setBoss(game.level===4||game.stage.art==='kennel'||game.sprint)
    if(recentLinks.length){
      showNotice(recentLinks.join(' · ')+L('　共鸣',' bond'),1.85,'bond')
      recentLinks=[]
    }else if(game.level||game.t)showNotice(L('移动或攻击继续','Move or attack to continue'),3,'move')
    $('#relics').innerHTML=game.rewards.filter(r=>r.art!=='vault').concat(boons.filter(b=>game.rank(b.id))).map(b=>icon(b.icon)).join('')
    $('#location').textContent=game.stage.name
    document.title=L('烬狱之刃 · ','CINDERBLADE · ')+(game.targetScore!=null?L('挑战 ','Beat ')+game.targetScore+L(' 分',' pts'):game.sprint?L('百斩试炼','100 Kills'):game.daily?L('今日试炼','Daily Trial'):L('冥途岔路','The Five Gates'))
    document.documentElement.style.setProperty('--scene','var(--'+game.stage.art+')')
    $('.boss').hidden=!game.boss&&!game.hunt&&!game.sprint
    $('.boss').classList.toggle('timer',game.sprint)
    $('#hud').classList.toggle('sprinting',game.sprint)
    hud.classList.toggle('duelRoom',!!(game.boss||game.hunt))
    hud.classList.toggle('forgeRoom',game.stage.art==='forge')
    updateHud()
  }
  function newGame(mode='ash',depth=0,options={}){
    release()
    tape.reset()
    view.reset()
    earned=[]
    recentLinks=[]
    game=new Game({mode,heat:depth,weapon:profile.weapon,...options,emit:handle})
    language.sync(game)
    closeMenu()
    enterRoom()
  }
  function handle(e){
    if(e.name==='sound'){audio.play(e.sound,e.pan,e.source);return}
    view.handle(e)
    switch(e.name){
      case 'link':
        recentLinks.push(e.link.name)
        if(!profile.unlocks.includes('link-'+e.link.id))profile.unlocks.push('link-'+e.link.id)
        break
      case 'wave':showNotice(en?'Wave '+(e.index+1):'第 '+(e.index+1)+' 波',1);break
      case 'revive':showNotice(e.moon?L('月神垂怜 · 重生','Moon’s Grace · Revived'):L('不灭余烬 · 重生','Last Ember · Revived'));break
      case 'ultimate':showNotice(view.motion?'':game.loadout.ult,view.motion?0:1);break
      case 'full':readyAt=game.t;break
      case 'aftershock':
        if(!statusTimer)showNotice(L('紫雷连劈 · 离开紫圈','Lightning! Leave the circle'),.92,'echo')
        break
      case 'bind':
        if(e.retry){
          const key=pad.labels?L('按 ','Press ')+pad.labels[0]:joy?L('冲刺','Dash'):L('按空格','Space')
          showNotice(key+L('斩断红链，反击敌人',' to cut the red chain'),e.duration,'chain')
        }
        break
      case 'sever':
        if(noticeType==='chain')showNotice('',0)
        break
      case 'howl':showNotice(L('冥犬狂怒 · 当心第二轮火浪','Enraged! Watch the second wave'),1.7);break
      case 'frenzy':showNotice(L('血誓破碎 · 冠军狂暴','Champion enraged'),1.45);break
      case 'lit':if(e.n<3)showNotice(L('魂火已燃　','Flames lit  ')+e.n+' / 3',.92);break
      case 'core':if(e.n<3)showNotice(L('熔核已碎　','Cores broken  ')+e.n+' / 3',.92);break
      case 'rage':showNotice(L('击碎祭坛，解除王盾','Break both altars to drop the shield'),2.15);break
      case 'unseal':showNotice(L('王盾已破','Shield broken'),1.2);break
      case 'clear':
        if(e.boss)audio.play('knell')
        showNotice(game.sprint?L('百斩达成','100 Kills'):e.boss?L('弑王','King Slain'):e.freed?L('铸牙同行','Ironfang Joins You'):e.flawless?L('无伤过殿','Flawless'):L('试炼完成','Gate cleared'),1)
        if(!game.sprint&&!profile.unlocks.includes(game.stage.art)){profile.unlocks.push(game.stage.art);save()}
        break
      case 'choose':openMenu('choose');break
      case 'route':openMenu('route');break
      case 'end':
        if(game.sprint){
          if(game.score>profile.sprintScore){profile.sprintScore=game.score;earned.push(L('新纪录','New best'))}
          profile.sprintKills=Math.max(game.kills,profile.sprintKills)
          if(e.win){
            profile.sprintWins++
            if(!profile.sprintBest||game.t<profile.sprintBest)profile.sprintBest=game.t
            const {id,count}=game.crowns
            profile.crowns[id]=Math.max(crownBest(id),count)
          }
          save()
          openMenu(e.win?'won':'dead')
          break
        }
        if(e.win){
          profile.wins++
          if(!profile.fastest||game.t<profile.fastest)profile.fastest=game.t
          profile.heat=Math.max(profile.heat,Math.min(game.heat+1,9))
        }
        if(e.win&&!profile.unlocks.includes(game.weapon)){profile.unlocks.push(game.weapon);earned.push(game.loadout.name+L('通关',' clear'))}
        if(game.score>profile.bestScore){profile.bestScore=game.score;earned.push(L('新纪录','New best'))}
        if(game.daily){
          if(profile.daily!==game.daily)profile.dailyBest=0
          profile.daily=game.daily
          profile.dailyBest=Math.max(profile.dailyBest,game.score)
        }
        profile.record=Math.max(profile.record,game.kills)
        save()
        openMenu(e.win?'won':'dead')
        break
    }
  }
  // Cache the four visible icon rectangles in the same coordinates as the
  // floor. Never change the hit boxes or dim their text as actors pass.
  let iconBoxes,scheme=''
  const clearBoxes=()=>{iconBoxes=null}
  if(window.ResizeObserver){
    const observer=new ResizeObserver(clearBoxes)
    observer.observe(board)
    observer.observe($('.abilities'))
  }
  function sightlines(g,p){
    if(hud.hidden)return
    const next=joy+' '+!!pad.labels+' '+hud.classList.contains('letters')
    if(!iconBoxes||scheme!==next){
      scheme=next
      const b=board.getBoundingClientRect()
      if(!b.width||!b.height)return
      const sx=1600/b.width,sy=900/b.height
      iconBoxes=buttons.map(button=>{
        const a=button.querySelector('.slot').getBoundingClientRect()
        return {l:(a.left-b.left)*sx,r:(a.right-b.left)*sx,y:(a.top-b.top)*sy}
      })
    }
    let dim=false
    for(const [i,b] of iconBoxes.entries()){
      const covers=(a,w)=>a.y+(a===p?15:26)>b.y&&a.x+w>b.l&&a.x-w<b.r
      // Reveal the next 100 ms of a hostile projectile's path before it
      // slides under the key. Its hot centre is above its contact shadow.
      const danger=g.projectiles.some(a=>!a.friend&&a.y+26>b.y&&a.x+64>b.l&&a.x-64<b.r)
      const masked=danger||covers(p,52)||g.foes.some(e=>(e.type==='k'||e.type==='h')&&covers(e,e.r+13))
      buttons[i].classList.toggle('overlap',masked)
      if(masked)dim=true
    }
    hud.classList.toggle('nearSkills',dim)
  }
  function updateHud(){
    const g=game,p=g.p
    hud.classList.toggle('cutIn',!!(view.cutIn&&view.motion))
    hud.classList.toggle('herald',view.herald.visible)
    hud.classList.toggle('eclipsed',!!view.fall&&view.motion)
    if(g.state==='fight'&&statusTimer>0&&noticeType==='move')showNotice('',0)
    if(!g.chargeReady)readyAt=null
    if(noticeType==='fury'&&!g.ultimateInReach){
      const early=statusTimer>.85
      showNotice('',0)
      if(g.chargeReady&&early)readyAt=g.t+.4
    }
    if(readyAt!=null&&!g.ultimateInReach)readyAt=Math.max(readyAt,g.t)
    if(readyAt!=null&&g.t-readyAt>=.12&&!statusTimer&&!view.herald.visible&&!view.cutIn&&g.ultimateInReach){
      readyAt=null
      const key=pad.labels?L('按 ','Press ')+pad.labels[1]:joy?L('点奥义','Tap Ultimate'):L('按 Q','Press Q')
      showNotice(L('奥义就绪　','Ultimate ready   ')+key,1.1,'fury')
    }
    sightlines(g,p)
    hud.classList.toggle('nearPad',joy&&(p.x<474&&p.y>534||
      g.projectiles.some(a=>!a.friend&&a.x<444&&a.y>580)))
    const nearCombo=a=>a.x>1228&&a.y<453
    hud.classList.toggle('nearCombo',nearCombo(p)||g.foes.some(e=>nearCombo(e)&&('khv'.includes(e.type)||e.champion)))
    if(g.state!=='ready'&&!$('#loadout').hidden){
      window.AshAssets.warm(g)
      $('#loadout').hidden=true
      $('#challengeTools').hidden=true
      $('#language').hidden=true
    }
    const ref=[p.hp,p.maxHp,g.money,g.kills,g.wave,g.combo,g.level,g.state].join()
    if(stats!==ref){
      stats=ref
      value('#hpText',p.hp+' / '+p.maxHp)
      const width=String(p.hp===0?0:19+279*p.hp/p.maxHp)
      if($('#hpFill').getAttribute('width')!==width){
        $('#hpFill').setAttribute('width',width)
        $('#lost').setAttribute('width',width)
      }
      value('#kills',g.kills)
      value('#money',g.money)
      const hidden=g.combo<3||g.state!=='fight'
      if($('#combo').hidden!==hidden)$('#combo').hidden=hidden
      if(g.combo>=3&&g.combo!==lastCombo){
        $('#combo strong').textContent=g.combo
        if(view.motion)$('#combo strong').animate([{opacity:.65},{opacity:1}],{duration:120})
      }
      lastCombo=g.combo
    }
    if(g.combo>=3)$('#combo div').style.transform='scaleX('+Math.max(0,g.comboTime/2.45)+')'
    const desc=g.description
    if($('#phase').textContent!==desc)$('#phase').textContent=desc
    if(!$('.boss').hidden){
      const target=g.boss||g.hunt
      $('#bossHp').style.transform='scaleX('+(g.sprint?Math.max(0,(60-g.t)/60):(target?.hp||0)/(target?.maxHp||1))+')'
      $('.boss').classList.toggle('late',g.sprint&&g.t>=50)
      $('.boss').classList.toggle('guarded',!!g.altars)
    }
    const count=g.maxDash
    const fill=p.charges+p.chargeTime/g.dashDelay
    const shape=count+'_'+fill.toFixed(3)
    if(barShape!==shape){
      barShape=shape
      const width=212/count
      if(dashFills.length!==count){
        dashFills.length=0
        const group=$('#charges')
        group.replaceChildren()
        for(let i=0;i<count;i++)for(let j=0;j<2;j++){
          const path=document.createElementNS('http://www.w3.org/2000/svg','path')
          path.setAttribute('fill',j?'url(#spirit)':'#133034')
          if(j)dashFills.push(path)
          else path.setAttribute('d','M'+(42+i*width)+' 40 h'+(width-4)+' l-11 12 h-'+(width-4)+'Z')
          group.append(path)
        }
      }
      for(let i=0;i<count;i++){
        const charge=+((width-4)*clamp(fill-i,0,1)).toFixed(1)
        const d=charge?'M'+(42+i*width)+' 40 h'+charge+' l-11 12 h-'+charge+'Z':''
        if(dashFills[i].getAttribute('d')!==d)dashFills[i].setAttribute('d',d)
      }
    }
    const charged=p.counter>0||!!(p.swing?.counter&&!p.swing.done)
    buttons[0].classList.toggle('riposte',charged)
    const cds=[p.swing?1-p.swing.age/p.swing.duration:0,p.charges?0:1-p.chargeTime/g.dashDelay,p.nova/g.novaDelay,1-p.fury/100]
    buttons.forEach((button,i)=>{
      const cd=cds[i]
      const seconds=i===1?cd*g.dashDelay:p.nova
      const label=i===0&&charged?'×2':i===3?(p.ult?Math.ceil(p.ult):p.fury>=100?'':Math.floor(p.fury)+'%'):cd>0&&i>0?(seconds>=1?Math.ceil(seconds):(Math.ceil(seconds*10)/10).toFixed(1)):''
      if(i===3)button.classList.toggle('primed',g.chargeReady)
      const slot=timers[i]
      if(slot.label.textContent!==String(label))slot.label.textContent=label
      if(slot.cd!==cd){
        slot.cd=cd
        slot.mask.style.transform='scaleY('+clamp(cd*(i?1:.611),0,1)+')'
      }
      button.classList.toggle('off',i>0&&cd>0)
      button.classList.toggle('used',!![p.swing,p.dash,p.novaPose,p.ult][i])
    })
  }
  function inventory(){
    let list=boons.filter(b=>game.rank(b.id)).map(b=>'<span>'+icon(b.icon)+b.name+(game.rank(b.id)>1?' ×'+game.rank(b.id):'')+(b.id==='revive'&&game.revived?L('（已触发）',' (spent)'):'')+'</span>')
    list=game.rewards.map(b=>'<span title="'+b.desc+'">'+icon(b.icon)+b.name+(b.art==='garden'&&game.moonUsed?L('（已触发）',' (spent)'):'')+'</span>').concat(list)
    const links=game.activeLinks.map(u=>'<span title="'+u.desc+'">'+svg('rune')+u.name+'</span>')
    return list.length?'<div class="inventory">'+list.join('')+'</div>'+(links.length?'<div class="links">'+links.join('')+'</div>':''):''
  }
  function statsBox(){
    const stats=[[game.kills,L('击杀','Kills')],[game.bestCombo,L('最高连击','Best combo')],
      [game.sprint?game.t.toFixed(2)+L(' 秒','s'):time(game.t),L('战斗用时','Time')],
      game.sprint&&game.state==='won'?[game.taken,L('承受伤害','Damage taken')]:[game.money,L('金币','Gold')]]
    return '<div class="stats">'+stats.map(([n,s])=>'<span><b>'+n+'</b>'+s+'</span>').join('')+'</div>'
  }
  function raceMarks(g){
    const {count,speed,combo,marks}=g.crowns
    const labels=[speed+L(' 秒内','s'),combo+L(' 连',' hits'),L('无伤','Untouched')]
    const crown='<svg aria-hidden="true" viewBox="0 0 36 28"><path d="M3 6 12 13 18 2 24 13 33 6 29 20H7Z M8 24H28"/></svg>'
    return '<span class="crests" aria-label="'+L('本局赢得 '+count+' 冠',count+' crowns this run')+'">'+
      labels.map((label,i)=>'<span class="'+(marks[i]?'earned':'')+'" aria-label="'+label+' '+(marks[i]?L('已达成','Earned'):L('未达成','Missed'))+'">'+crown+label+'</span>').join('')+'</span>'
  }
  function showRewards(){
    const g=game
    const palette=['#ad371691','#1f965e8c','#b1260591','#7640b897','#b5131199','#d9ad3a81','#1c5e9d7d','#da9b167a','#1cab878a','#c7120e8a','#d58d2268']
    palette[24]='#168bc08c';palette[25]='#fb61117f';palette[26]='#dc8c1c72';palette[27]='#9142db85'
    palette[28]='#4256c986';palette[29]='#c91f158a';palette[30]='#ec591585';palette[31]='#8547c591';palette[32]='#b91d3290'
    const sign=b=>{
      const family=g.family(b.id),has=g.progress(family)
      const active=has>1,can=!g.rank(b.id)&&(has===1||g.offerLinks.includes(family))
      const detail=can?(has?L('可激活 · ','Unlock · '):L('同选 · ','Pair · '))+family.desc:active?L('已激活','Active'):has?L('已持有 1 / 2','1 / 2 held'):L('集齐两种激活','Pair to unlock')
      return '<div class="union '+(can?'newLink':active?'active':'')+'" title="'+family.desc+'">'+svg('rune')+'<b>'+family.name+'</b><span>'+detail+'</span></div>'
    }
    const options=g.options.map((b,i)=>'<button class="boon" data-click="take'+i+'" style="--tone:'+(palette[b.icon]||['#da451877','#e4a83677','#1b938078','#7044b593'][b.icon%4])+'">'+
      '<span class="boonTop"><span>'+b.tag+(g.rank(b.id)?L(' · 强化',' ↑'+(g.rank(b.id)+1)):'')+'</span><kbd>'+(i+1)+'</kbd></span>'+
      icon(b.icon)+'<h2>'+b.name+'</h2><p>'+window.AshBlessings.offer(g,b)+'</p>'+sign(b)+'</button>').join('')
    const pay=(n)=>'<strong>'+coin+n+'</strong>'
    return title(L('选择神赐','Choose a Boon'))+
      (g.receipt?'<div class="receipt">'+g.receipt+'</div>':'')+
      '<div class="offerHead"><span>'+icon(4)+g.p.hp+' / '+g.p.maxHp+'</span><span>'+coin+g.money+'</span>'+bookLink()+'</div>'+
      '<div class="offers">'+options+'</div><div class="market">'+
      action('heal',g.healUsed?L('已饮用泉水','Spent'):g.p.hp===g.p.maxHp?L('生命已满','Full HP'):L('恢复 ','Heal ')+g.healAmount+L(' 生命 ',' HP ')+pay(g.healPrice),false,g.healUsed||g.p.hp===g.p.maxHp||g.money<g.healPrice)+
      action('reroll',L('重抽神赐 ','Reroll ')+pay(g.rerollPrice),false,g.options.length<3||g.money<g.rerollPrice)+
      (g.canTakeAll?action('takeAll',L('全部收下','Take all')+(joy||pad.labels?'':' <kbd>Enter</kbd>'),true):
      action('extra',g.extraBought?L('已加选','Bought'):L('多选一项 ','Extra pick ')+pay(g.extraPrice),false,g.extraBought||g.money<g.extraPrice||g.options.length<=g.picksLeft))+'</div>'+
      '<div class="after">'+svg('rune')+offerPrompt(g)+svg('rune')+'</div>'
  }
  function offerPrompt(g){
    if(g.offerLinks.length){
      const names=g.offerLinks.map(u=>u.name).join(' · ')
      if(g.canBuyAll)return L('选 '+g.picksLeft+' 项 · 可激活　','Pick '+g.picksLeft+' · Unlock ')+names
      return L('全部收下将激活　','Take all to unlock ')+names
    }
    if(g.canTakeAll)return L('血祭生效　·　可全收 '+g.picksLeft+' 项神赐','Blood wager · Claim all '+g.picksLeft+' boons')
    const gap=g.demoSplit
    if(gap!=null){
      const time=(Math.abs(gap)/100).toFixed(2)
      const split=gap===0?L('追平演示','On pace with demo'):gap<0
        ?L('快于演示 '+time+' 秒',time+'s ahead of demo')
        :L('慢于演示 '+time+' 秒',time+'s behind demo')
      return '<span class="pace '+(gap>0?'behind':'ahead')+'">'+split+'</span>'+L('选 '+g.picksLeft+' 项继续','Pick '+g.picksLeft)
    }
    if(en)return (g.wager?'Blood wager · ':'')+'Pick '+g.picksLeft+(g.options.length<3?' more':'')+
      (g.sprint?' to resume':g.level===3?' before the Sun Throne':' before choosing a path')
    return (g.wager?'血祭生效　':'')+(g.options.length<3?'再':'')+'选 '+g.picksLeft+' 项'+
      (g.sprint?'，继续百斩':g.level===3?'，进入蚀日王座':'，选择下一座神殿')
  }
  function bookLink(){
    return '<button data-click="book" class="bookLink">'+svg('rune')+L('共鸣图鉴','Bond Codex')+(joy?'':' <kbd>C</kbd>')+'</button>'
  }
  function showBook(){
    const g=game,group=unions[bookIndex]
    const learned=u=>profile.unlocks.includes('link-'+u.id)
    const holding=g.progress(group)
    const tabs=unions.map((u,i)=>{
      const picked=g.progress(u)
      const current=g.options.some(b=>u.ids.includes(b.id))
      const state=picked>=2?L('已激活','Active'):current?L('本次可选','Offered'):picked?L('还差一种','Need one'):L('未持有','None')
      return '<button data-click="group'+i+'" class="bookTab '+(current?'offered ':'')+(picked>=2?'lit':'')+'" aria-pressed="'+(i===bookIndex)+'">'+
        icon(u.icon)+'<div><b>'+u.name+'</b><small>'+state+'</small></div></button>'
    }).join('')
    const rows=group.ids.map(id=>{
      const b=boons.find(b=>b.id===id),rank=g.rank(id)
      const here=g.options.includes(b)
      const label=rank?L('持有 ×','Held ×')+rank:here?L('本次可选','Offered'):profile.collection.includes(id)?L('曾获得','Found'):L('未获得','Unseen')
      return '<div class="bookRow '+(here?'offered ':'')+(rank?'lit':'')+'">'+icon(b.icon)+'<b>'+b.name+'</b><span>'+window.AshBlessings.detail(g,b)+'</span><small>'+label+'</small></div>'
    }).join('')
    const backText=prevMenu==='choose'?L('返回选牌','Back to boons'):prevMenu==='pause'?L('返回暂停菜单','Back to pause'):L('继续战斗','Resume')
    const tip=(holding>1?L('本局已激活','Active'):holding?L('再选一种','Pick one more'):L('本局未激活','Inactive'))+(learned(group)?L('　·　已收录',' · Found'):'')
    const counters=L('曾获神赐 ','Boons ')+boons.filter(b=>profile.collection.includes(b.id)).length+'/'+boons.length+
      L('　·　共鸣收录 ',' · Bonds ')+unions.filter(learned).length+'/'+unions.length+L(' 组','')
    return title(L('共鸣图鉴','Bond Codex'))+'<p class="sub">'+L('同组集齐两种不同神赐即生效','Pair different boons in a family')+
      '<span class="bookSep">　·　</span><span class="bookCount">'+counters+'</span></p>'+
      '<div class="bookTabs">'+tabs+'</div><div class="menuBox bookPage">'+
      '<header><b>'+svg('rune')+group.name+'</b><span>'+group.desc+'</span><small>'+tip+'</small></header>'+rows+
      '</div>'+section(action('back',backText,true))
  }
  function showRoutes(){
    const g=game
    const roads=g.paths.map((s,i)=>{
      const perk=s.art==='forge'?g.loadout.forge:s.benefit
      return '<button class="path" data-click="route'+i+'" style="--scene:var(--'+s.art+');--light:'+s.color+'">'+
       '<div class="vista"><kbd>'+(i+1)+'</kbd><h2>'+s.name+'</h2></div>'+
       '<div class="objective"><b>'+s.goal+'</b><p>'+s.desc+'</p></div>'+
       '<div class="benefit">'+icon(s.icon)+'<div><b>'+s.prize+'</b><p>'+perk+'</p></div></div></button>'
    }).join('')
    const cost=g.wagerCost,possible=g.p.hp>cost
    const price=L('献 '+cost+' 生命，过关多选一项。','Stake '+cost+' HP for an extra boon.')
    const rule=g.wagerStreak?L('停押一次，回到 18。','Skip once to reset to 18.'):
      L('连押每次多献 '+(8+2*g.heat)+'。','Consecutive bets cost +'+(8+2*g.heat)+' HP.')
    return title(L('冥途岔路','The Crossroads'))+
      '<p class="sub">'+L('第 ','Gate ')+(g.level+2)+L(' 殿　·　选择去向',' · Choose your path')+'</p><div class="paths">'+roads+'</div>'+
      '<button class="stake '+(stake?'sworn':'')+'" data-click="stake" aria-pressed="'+stake+'" '+(possible?'':'disabled')+'>'+
      icon(21)+'<div><b>'+(stake?L('已立血祭','Blood wager set'):L('追加血祭','Blood wager'))+'</b>　<span>'+g.p.hp+L(' 生命',' HP')+(possible?' → '+(g.p.hp-cost):L('　不足以献祭',' · Too low'))+'</span>'+
      '<p>'+price+(g.level<2?' '+rule:'')+'</p></div><i>'+(stake?'✓':'')+'</i></button>'
  }
  function trials(){
    const day=dailyChallenge(),n=profile.daily===day.daily?profile.dailyBest:0
    const w=weapons[day.weapon]
    const medals=arsenal.map(k=>'<span class="'+(profile.unlocks.includes(k)?'earned':'')+'">'+icon(weapons[k].icons[0])+weapons[k].name+'</span>').join('')
    const complete=objectives.filter(s=>profile.unlocks.includes(s.art)).length
    return title(L('冥狱试炼','The Trials'))+
      '<div class="trialBox menuBox">'+
        '<div class="trialHero" style="--offset:'+arsenal.indexOf(day.weapon)*50+'%">'+
        '<b>'+L('今日试炼','Daily Trial')+'</b><strong>'+w.name+'</strong><span>'+L('本机今日最佳　','Today’s best  ')+n+L(' 分',' pts')+'</span></div>'+
        '<p>'+L('每日更换兵器与战局。起始装备和神赐抽取规则固定，可反复挑战。','A new weapon and seed every day. Repeat the same start as often as you like.')+'</p>'+
        section(action('daily',L('开始今日试炼','Start daily trial'),true))+
        '<div class="line"></div><form id="duel"><input aria-label="'+L('挑战码','Run code')+'" maxlength="19" spellcheck="false" autocomplete="off" placeholder="'+L('输入战绩上的挑战码','Enter a run code')+'">'+
        action('duel',L('同局挑战','Rival Run'))+'</form><div id="codeError" role="status"></div></div>'+
        '<div class="badges"><b>'+L('通关印记','Seals')+'</b>'+medals+'<b>'+L('神殿 ','Gates ')+complete+' / '+objectives.length+'</b></div>'+
        section(action('back',L('返回','Back')),action('benchmark',L('挑战演示 · 百斩 12731 分','Beat the demo · 12,731')),game.locked?action('free',L('自由出战','Free play')):'')
  }
  function guide(){
    const g=game,w=g.loadout
    const tip=(i,n,d)=>'<div class="tip">'+icon(i)+'<div><b>'+n+'</b><p>'+d+'</p></div></div>'
    const key=k=>'<kbd>'+k+'</kbd>'
    const gp=pad.labels
    const attack=gp?L('按住 '+gp[2]+' 或 '+gp[7]+' 自动迎敌。','Hold '+gp[2]+' or '+gp[7]+' to auto-aim. '):
      joy?L('按住「'+w.attack+'」自动迎敌。','Hold '+w.attack+' to auto-aim. '):L('左键朝光标攻击，按住 J 自动迎敌。','Aim with LMB. Hold J to auto-aim. ')
    const dodge=gp?L('按 '+gp[0]+' 冲刺。','Press '+gp[0]+'. '):joy?L('轻触冲刺。','Tap Dash. '):L('空格、Shift 或 K。','Space, Shift or K. ')
    const combat=tip(w.icons[0],w.name+' · '+w.attack,attack+w.basic)+
      tip(1,L('冲刺','Dash'),dodge+(g.sprint
        ?L('迎着攻击闪避可获得 24 怒气，短时间内下一次普攻造成双倍伤害。','Dodge into an attack to gain 24 Fury. Strike back quickly for double damage.')
        :L('完美闪避回 24 怒气，下次普攻伤害翻倍。冲过红链可反击。','Perfect Dodge grants 24 Fury and a 2× riposte. Dash through red chains to break them.')))+
      tip(w.icons[1],L('绝技 · ','Special · ')+w.skill,(gp?L('按 '+gp[3]+'。','Press '+gp[3]+'. '):joy?L('点绝技。','Tap Special. '):L('右键、E 或 L。','RMB, E or L. '))+specialTip(w))+
      tip(w.icons[2],L('奥义 · ','Ultimate · ')+w.ult,L('攻击和闪避积攒怒气，满后','Hit and evade to build Fury, then ')+
        (gp?L('按 '+gp[1]+'。','press '+gp[1]+'. '):joy?L('点奥义。','tap Ultimate. '):L('按 Q。','press Q. '))+w.finisher)+
      (gp?'<div class="keyGuide"><div>'+L('左摇杆移动　','Left stick to move  ')+key(gp[9])+L(' 暂停',' Pause')+'</div><div>'+key(gp[4])+' '+key(gp[5])+L(' 开战前换兵器',' Choose weapon')+'</div></div>':
        joy?'<p class="tips quickGuide">'+L('拖动左侧摇杆移动，右下角施放技能。','Move with the left stick. Use abilities on the right.')+'</p>':
          '<div class="keyGuide"><div>'+key('WASD')+L(' 或方向键移动',' or arrows to move')+'</div><div>'+key('Esc')+L(' 暂停　',' Pause   ')+key('M')+L(' 静音',' Mute')+'</div></div>')
    const travel=tip(2,L('击碎陶罐','Break the jars'),L('红罐延时爆炸，对周围敌人造成重伤，也会伤到你。绿罐恢复 18 生命，金罐掉落 22 金币。','Red jars explode after a delay and hurt both sides. Green heals 18 HP. Gold drops 22 coins.'))+
      tip(22,L('神赐与共鸣','Boons and bonds'),L('集齐同组两种不同神赐，自动激活共鸣。','Two different boons of the same family unlock a bond. ')+(g.sprint?L('击杀 8、22、40、62、82 名敌人时暂停计时，选择神赐。','Pick at 8, 22, 40, 62 and 82 kills. The clock pauses.'):L('选牌前恢复 10 生命。血祭从 18 生命起，连押加价，过关多选一次。','Heal 10 HP per draft. Wagers start at 18 HP. Survive for an extra pick.')))+
      tip(g.sprint?35:33,L('专属战利品','Spoils of war'),g.sprint?L('完成 22 斩时重铸兵器，62 斩时召唤冥犬。每次选牌后，重新移动或出招继续计时。','Reforge at 22 kills. Ironfang joins at 62. Move or attack after each pick to resume.'):L('锻炉会重铸兵器，打败三首冥犬能获得伙伴。王座战中，先摧毁两侧祭坛再攻击冥王。','Reforge your weapon or free Ironfang to fight beside you. At the throne, shatter both altars to break the shield.'))+
      tip(g.sprint?34:10,L('同局挑战','Rival Run'),g.sprint?L('在「今日试炼」输入朋友的百斩挑战码，使用同一套武器和初始配置，比试谁更快。','Use a friend’s code in Daily Trial. Race with the same weapon and seed.'):L('开局选择今日试炼，或输入战绩上的挑战码。过殿、无伤、血祭、连击、闪避和快速通关都能加分。','Try Daily Trial or use a run code. Flawless clears, wagers, combos, speed and dodges earn bonus points.'))
    return title(L('操作指南','How to Play'))+'<p class="sub">'+(g.sprint?L('60 秒内完成百斩。40 斩后紫雷会连劈，冲刺或走出紫圈。','100 kills in 60s. After 40, lightning repeats. Dash or step clear.'):L('开战前选择兵器，在三处岔路决定去向。','Choose a weapon, then choose your path at three forks.'))+'</p>'+
      '<div class="menuBox">'+(guidePage?travel:combat)+'</div>'+section(action('turnPage',guidePage?L('战斗操作','Combat'):L('神殿与挑战','Gates and trials')),prevMenu==='pause'?action('back',L('返回','Back')):resume())
  }
  function renderMenu(){
    const g=game, won=menu==='won'
    // Rebuilding a menu replaces the focused element. Keep the same
    // keyboard action active on in-place updates, including page turns.
    const had=screen.querySelector('.panel.'+menu+' [data-click]:focus-visible')?.dataset.click
    screen.dataset.weapon=menu==='setup'&&setupWeapon?setupWeapon:g.weapon
    const back=()=>action('back',L('返回','Back'))
    const menuLink=()=>action('setup',L('重新出发','New run'))
    const items=boons.filter(b=>g.rank(b.id))
    let body=''
    screen.className=menu==='dead'||won?'ending '+menu:''
    if(menu==='choose')body=showRewards()
    else if(menu==='route')body=showRoutes()
    else if(menu==='book')body=showBook()
    else if(menu==='trials')body=trials()
    else if(menu==='highlight'){
      const end=window.Highlights.caption(g)
      const desc=g.sprint?L('百斩试炼','100 Kills'):L('第 ','Gate ')+(g.level+1)+L(' 殿　·　',' · ')+g.stage.name
      body='<div class="projector"><canvas role="img" aria-label="'+L('本局战斗高光','Your highlights')+'"></canvas></div>'+
        '<div class="clipInfo">'+title(end)+'<p class="sub">'+desc+'</p>'+
        '<div class="clipScore"><b>'+g.score+'</b>'+L(' 分',' pts')+'</div>'+
        '<p class="clipFeats">'+g.loadout.name+L('　·　最高 ',' · Best combo ')+g.bestCombo+L(' 连击','')+'</p>'+
        '<progress aria-label="'+L('回放进度','Replay progress')+'"></progress><p class="small" role="status"></p>'+
        section(back(),action('replay',L('重播','Replay')),action('saveClip',L('保存短片','Save clip'),true))+'</div>'
    }
    else if(menu==='poster'){
      const duel=language.online?action('shareLink',L('复制挑战链接','Copy link'),true):
        window.TartarusShell?action('invite',L('下载对战书','Save duel'),true):''
      body='<div id="posterPreview"></div>'+section(back(),action('copy',L('复制挑战码','Copy code')),action('savePoster',L('保存战绩图','Save card'),!duel),duel)+
        '<p class="small" role="status"><span class="code">'+invitationCode(g)+'</span>　·　'+(language.online?
          L('分享链接，朋友打开就能挑战你的分数','Share a link to challenge a friend'):
          duel?L('对战书含完整游戏，对方打开即可挑战你的分数','The duel file includes the full game. Open it to beat your score.'):
          L('在「今日试炼」输入挑战码应战','Enter a run code in Daily Trial'))+'</p>'
    }
    else if(menu==='pause'){
      const room=g.sprint?L('还剩 ','')+Math.ceil(60-g.t)+L(' 秒　','s left · '):L('第 ','Gate ')+(g.level+1)+L(' 殿  /  5　',' / 5 · ')
      body=title(L('战斗暂停','Paused'))+'<p class="sub">'+room+g.stage.name+'　·　'+g.loadout.name+'　·　'+omen[g.mode].name+L('契印',' Pact')+(g.heat?L('　·　狱火 ',' · Heat ')+g.heat:'')+'</p>'+
        '<div class="menuBox">'+statsBox()+'<div class="line"></div>'+
        (inventory()||L('<p>通过试炼，选择一项神赐。</p>','<p>Clear a trial to earn your first boon.</p>'))+
        section(action('guide',L('操作指南','How to Play')),action('shake',profile.shake?L('震屏已开','FX on'):L('震屏已关','Reduced FX')),action('audio',profile.muted?L('声音已关','Muted'):L('声音已开','Sound on')))+'</div>'+
        section(g.sprint?action('free',L('返回五殿','Five Gates')):menuLink(),action('book',L('共鸣图鉴','Bond Codex')),resume())+'<p class="small">'+L('Esc 继续战斗','Esc to resume')+'</p>'
    }else if(menu==='guide'){
      body=guide()
    }else if(menu==='setup'){
      const pact=Object.entries(omen).map(([id,b])=>'<button class="pact '+(selected===id?'selected':'')+'" aria-pressed="'+(selected===id)+'" data-click="pact-'+id+'">'+icon(b.icon)+'<b>'+b.name+'</b><p>'+b.desc+'</p></button>').join('')
      const choices=arsenal.map(k=>'<button class="weaponPick '+(k===setupWeapon?'active':'')+'" aria-pressed="'+(k===setupWeapon)+'" data-click="arm-'+k+'">'+icon(weapons[k].icons[0])+weapons[k].name+'</button>').join('')
      body=title(L('选择契印','Choose a Pact'))+'<div class="armChoices">'+choices+'</div><p class="sub">'+weapons[setupWeapon].style+'　·　'+weapons[setupWeapon].ult+'</p><div class="choices">'+pact+'</div>'+
        (profile.heat?'<div class="heat"><button data-click="less" class="metal" aria-label="'+L('降低狱火','Lower Heat')+'" '+(heat===0?'disabled':'')+'>−</button>'+
          '<span>'+L('狱火 ','Heat ')+heat+'</span><button data-click="more" aria-label="'+L('提高狱火','Raise Heat')+'" class="metal" '+(heat>=profile.heat?'disabled':'')+'>+</button>'+
          '<small>'+L('敌人生命 +','Enemy HP +')+(17*heat)+L('%　伤害 +','%  Damage +')+(14*heat)+'%</small></div>':
          '<p class="sub">'+L('通关后解锁更高难度的狱火试炼','Clear the five gates to unlock higher Heat')+'</p>')+
        section(back(),action('start',L('开始新一局','Start run'),true))+
        (prevMenu==='pause'?L('<p class="small">开始新一局将结束当前战斗</p>','<p class="small">Starting over ends this fight</p>'):'')
    }else{
      const result=g.sprint?(won?L('百斩达成','100 Kills'):g.expired?L('时限已至','Time’s Up'):L('百斩未竟','Run Ended')):(won?L('冥狱已破','King Slain'):L('战死于冥狱','Fallen'))
      const desc=g.sprint?(won?raceMarks(g):
        L('完成 ','')+g.kills+L(' 斩　·　还差 ',' kills · ')+(100-g.kills)+L(' 斩',' to go')):
        won?L('五殿尽破，蚀日之王陨落。','Five gates broken. The king has fallen.'):L('止步第 ','Fell at gate ')+(g.level+1)+L(' 殿 · ',' · ')+g.stage.name
      const stats=g.sprint?L('百斩达成 ','Wins ')+profile.sprintWins+
        (won?L(' 次　·　',' · ')+(g.crowns.id==='demo'?L('演示局','Demo'):g.loadout.name)+L('最佳 ',' best ')+crownBest(g.crowns.id)+L(' 冠','/3'):
        L(' 次　·　最高击杀 ',' · Most kills ')+profile.sprintKills)+(profile.sprintBest?L('　·　最快 ',' · Fastest ')+profile.sprintBest.toFixed(2)+L(' 秒','s'):''):
        L('累计通关 ','Clears ')+profile.wins+L(' 次　·　最高击杀 ',' · Most kills ')+profile.record+(profile.fastest?L('　·　最快 ',' · Fastest ')+time(profile.fastest):'')
      const gap=g.score-g.targetScore
      const lead=gap===0?L('比分持平','Tied'):gap>0?L('领先 ','Ahead by ')+gap+L(' 分',''):L('落后 ','Behind by ')+(-gap)+L(' 分','')
      const versus=g.targetScore==null?'':'<div class="versus '+(gap>0?'ahead':'')+'">'+L('对手 ','Rival ')+g.targetScore+L(' 分　·　',' · ')+lead+'</div>'
      const run=g.sprint?L('百斩试炼','100 Kills'):g.daily?L('今日试炼','Daily Trial'):g.locked?L('同局挑战','Rival Run'):g.heat?L('狱火 ','Heat ')+g.heat:L('五殿试炼','Five Gates')
      const record=earned.includes(L('新纪录','New best'))?L('新纪录','New best'):L('最佳 ','Best ')+(g.sprint?profile.sprintScore:profile.bestScore)
      const posterLabel=language.online?L('战绩海报与挑战链接','Challenge'):(window.TartarusShell?L('战绩海报与对战书','Duel card'):L('战绩海报','Scorecard'))
      body=title(result)+'<p class="sub">'+desc+'</p>'+versus+
        '<div class="scoreLine"><span>'+g.loadout.name+'　'+run+'</span><b>'+g.score+'</b><span>'+L('分　','pts · ')+record+'</span></div>'+
        '<div class="menuBox">'+statsBox()+(items.length?'<div class="line"></div>'+inventory():'')+'</div>'+
        '<div class="shareRow">'+(tape.ready?'<button class="share playClip" data-click="highlight"><svg viewBox="0 0 24 24"><path d="M5 3v18l16-9Z" fill="currentColor"/></svg>'+L('高光回放','Highlights')+'</button>':'')+
        '<button class="share" data-click="poster">'+svg('rune')+posterLabel+'　<span class="code">'+invitationCode(g)+'</span>'+svg('rune')+'</button></div>'+
        '<div class="after replay">'+svg('rune')+stats+svg('rune')+'</div>'+
        (g.sprint?section(action('free',L('返回五殿','Five Gates')),action('retry',g.locked?L('重试本局','Retry'):L('再战百斩','Race again'),true)):section(action('setup',L('选择契印','Choose a Pact')),action('retry',g.locked?L('重试本局','Retry'):L('再战一局','Run again'),!won),won&&g.heat<9?action('challenge',L('挑战狱火 ','Heat ')+(g.heat+1),true):''))+
        '<p class="small resultsFoot">'+(joy&&!pad.labels?'':(pad.labels?.[0]||'Enter')+' '+(g.locked?L('重试本局','Retry'):L('再战一局','Run again'))+L('　·　',' · '))+L('完美闪避 ','Perfect dodges ')+g.perfects+
          (g.cuts?L('　·　斩链 ',' · Chains cut ')+g.cuts:'')+L('　·　奥义 ',' · Ultimates ')+g.ults+'</p>'
    }
    screen.innerHTML='<section class="panel '+menu+'" role="dialog" aria-modal="true">'+body+'</section>'
    if(menu==='highlight'){
      preview=new window.Highlights.Theater($('.projector canvas'),$('.panel.highlight'),view,audio,g,tape)
    }
    if(menu==='poster'){
      const canvas=window.drawRecord(view.art,g)
      $('#posterPreview').append(canvas)
    }
    if(had){
      const button=screen.querySelector('[data-click="'+had+'"]:enabled')
      const fallback=had==='extra'&&screen.querySelector('[data-click=takeAll]')||screen.querySelector('.boon:enabled,.path:enabled,.primary:enabled')
      const next=button||fallback
      next?.focus({preventScroll:true,focusVisible:true})
    }
    if(menu==='trials')$('#duel').onsubmit=e=>{e.preventDefault();command('duel')}
  }
  function openMenu(id){
    if(!game||!id)return
    if(preview){
      preview.close()
      preview=null
    }
    if(!menu){
      suspended.clear()
      if(game.state==='fight'&&['pause','guide','book'].includes(id)){
        for(const k of keys)if(k==='KeyJ'||k.startsWith('Arrow')||/^Key[WASD]$/.test(k))suspended.add(k)
      }
    }
    release()
    prevMenu=menu
    menu=id
    if(id==='setup'){selected=game.mode;heat=Math.min(profile.heat,game.heat);setupWeapon=game.weapon}
    if(id==='route')stake=false
    if(id==='book'){
      const next=game.options.find(b=>!game.rank(b.id)&&game.progress(game.family(b.id))===1)||game.options[0]
      const family=next?game.family(next.id):game.activeLinks[0]||unions.find(u=>game.progress(u)>0)
      bookIndex=Math.max(0,unions.indexOf(family))
    }
    if(id==='guide')guidePage=0
    screen.scrollTop=0
    screen.hidden=false
    hud.inert=true
    audioState()
    renderMenu()
    const firstAction=menu==='highlight'?screen.querySelector('[data-click=back]'):screen.querySelector('[data-click="retry"]')||screen.querySelector('.primary, .boon, .path')
    firstAction?.focus({preventScroll:true,focusVisible:false})
  }
  function closeMenu(){
    release()
    if(game.state==='fight'&&['pause','guide','book'].includes(menu)){
      for(const k of suspended)keys.add(k)
    }
    suspended.clear()
    screen.hidden=true
    screen.innerHTML=''
    hud.inert=false
    menu=''
    prevMenu=''
    audioState()
    board.focus({preventScroll:true})
  }
  function pause(){
    if(!game)return
    if(menu==='highlight'){if(!preview?.cancel())backToMenu()}
    else if(menu==='pause')closeMenu()
    else if(['setup','guide','trials','poster','book'].includes(menu))backToMenu()
    else if(!menu&&(game.state==='fight'||game.state==='ready'))openMenu('pause')
  }
  function backToMenu(){
    if(prevMenu&&['pause','dead','won','choose'].includes(prevMenu))openMenu(prevMenu)
    else closeMenu()
  }
  function command(id){
    if(!id||!menu)return
    audio.unlock()
    if(menu==='highlight'){
      if(id==='back')pause()
      else if(id==='replay'||id==='saveClip')preview.start(id==='saveClip')
      return
    }
    if(id==='takeAll'&&!game.canTakeAll)return
    if(menu==='choose'&&id.startsWith('take')&&(game.picksLeft===1||id==='takeAll')){
      const waiting=window.AshAssets.ahead(game)
      if(waiting){
        // A slow connection may outlast a chamber. Keep the draft and
        // its clock intact. A second click, a reroll or a menu switch
        // supersedes this request before it can commit a stale choice.
        const panel=$('.panel.choose'),hint=panel.querySelector('.after')
        const active=()=>panel.isConnected&&panel.dataset.waiting===id
        panel.dataset.waiting=id
        hint.textContent=L('正在载入下一座神殿…','Loading the next gate…')
        waiting.then(()=>{
          if(active())command(id)
        },()=>{
          if(active())hint.textContent=L('未能载入神殿。重连后请再选一次。','Could not load the next gate. Reconnect and choose again.')
        })
        return
      }
    }
    audio.play('select')
    if(id.startsWith('take')){
      const all=id==='takeAll',pick=Number(id.slice(4)),cards=all?game.options.slice():[game.options[pick]]
      if(all?game.takeAll():game.choose(pick)){
        for(const card of cards)if(!profile.collection.includes(card.id))profile.collection.push(card.id)
        save()
        if(game.state==='choose')renderMenu()
        else if(game.state!=='route'){
          enterRoom()
          closeMenu()
        }
      }
    }else if(id==='book')openMenu('book')
    else if(id.startsWith('group')&&menu==='book'){
      bookIndex=Number(id.slice(5))
      renderMenu()
      screen.querySelector('[data-click="'+id+'"]').focus({preventScroll:true,focusVisible:false})
    }else if(id==='stake'){
      if(game.state==='route'&&game.p.hp>game.wagerCost){stake=!stake;renderMenu()}
    }else if(id.startsWith('route')){
      if(game.enter(+id.at(-1),stake)){enterRoom();closeMenu()}
    }else if(id==='turnPage'){guidePage=1-guidePage;renderMenu()}
    else if(id==='highlight'&&tape.ready)openMenu('highlight')
    else if(id==='poster')openMenu('poster')
    else if(id==='invite'){
      const hint=$('.poster .small')
      try{
        const shell=window.TartarusShell,code=invitationCode(game)
        const modules=[...document.querySelectorAll('script[data-game-bundle]')]
        const empty='<meta name="ash-challenge" content="">'
        if(modules.length!==shell.count||!shell.head.includes(empty)||!challengeFrom(code))throw Error('Missing bundle')
        const head=shell.head.replace(empty,'<meta name="ash-challenge" content="'+code+'">')
        const parts=[head]
        modules.forEach((script,i)=>parts.push(i?'\n':'','<script data-game-bundle>',script.textContent,'</scr'+'ipt>'))
        parts.push(shell.tail)
        const url=URL.createObjectURL(new Blob(parts,{type:'text/html;charset=utf-8'}))
        const a=document.createElement('a')
        a.download=L('烬狱之刃-对战书-','Cinderblade-Duel-')+code+'.html'
        a.href=url
        a.click()
        setTimeout(()=>URL.revokeObjectURL(url),20000)
        hint.textContent=L('对战书已生成。对方用 Chrome 打开文件，即可挑战你的 '+game.score+' 分。','Duel saved. Open it in Chrome to beat '+game.score+' points.')
      }catch{hint.textContent=L('生成失败，请复制挑战码，或用完整离线版重试。','Could not save. Copy your code or try the offline edition.')}
    }
    else if(id==='copy'||id==='shareLink'&&language.online){
      const hint=$('.poster .small'),link=id==='shareLink'
      const code=link?language.share(game):invitationCode(game)
      const report=ok=>{
        const msg=link?(ok?L('已复制挑战链接','Link copied'):L('可手动复制链接','Copy this link')):
          (ok?L('已复制挑战码','Run code copied'):L('可手动复制挑战码','Copy this code'))
        const token=document.createElement('span')
        token.className=link?'code link':'code'
        token.textContent=code
        hint.replaceChildren(msg+' ',token)
      }
      const failed=()=>report(false)
      if(!navigator.clipboard?.writeText)failed()
      else navigator.clipboard.writeText(code).then(()=>report(true),failed)
    }
    else if(id==='savePoster'){
      try{
        const link=document.createElement('a')
        link.download=L('烬狱之刃-','Cinderblade-')+challengeCode(game)+'-'+game.score+'.png'
        link.href=$('#posterPreview canvas').toDataURL('image/png')
        link.click()
      }catch{$('.poster .small').textContent=L('请使用离线单文件版保存战绩图','Reopen the offline edition to save this card.')}
    }else if(id==='daily')newGame('ash',0,dailyChallenge())
    else if(id==='benchmark')newGame('ash',0,challengeFrom('X100-000000T+12731'))
    else if(id==='duel'){
      const opts=challengeFrom($('#duel input').value)
      if(opts)newGame('ash',0,opts)
      else $('#codeError').textContent=L('挑战码无效，请核对字母和数字。加号后可填写目标分数。','Check the run code. Add + and a target score if you like.')
    }else if(id==='free')newGame()
    else if(id.startsWith('arm-')){
      setupWeapon=id.slice(4)
      renderMenu()
    }else if(['heal','reroll','extra'].includes(id)){
      if(game.buy(id))renderMenu()
    }else if(id==='audio'){toggleAudio();renderMenu()}
    else if(id==='shake'){
      profile.shake=!profile.shake
      view.motion=profile.shake
      save()
      renderMenu()
    }else if(id==='resume')closeMenu()
    else if(id==='back')backToMenu()
    else if(id==='guide'||id==='setup')openMenu(id)
    else if(id.startsWith('pact-')){
      selected=id.slice(5)
      renderMenu()
    }else if(id==='more'||id==='less'){
      heat=clamp(heat+(id==='more'?1:-1),0,profile.heat)
      renderMenu()
    }else if(id==='start'){
      profile.weapon=setupWeapon
      save()
      newGame(selected,heat)
    }else if(id==='retry'&&game.locked)newGame(game.mode,game.heat,{seed:game.seed,locked:true,daily:game.daily,weapon:game.weapon,sprint:game.sprint,targetScore:game.targetScore})
    else if(id==='retry'&&game.sprint)newGame('ash',0,{sprint:true,weapon:game.weapon})
    else if(id==='retry'||id==='challenge')newGame(game.mode,game.heat+(id==='challenge'?1:0),{weapon:game.weapon})
  }
  function toggleSprint(){
    if(!started||menu||game.t>0||game.state!=='ready')return
    audio.unlock()
    newGame('ash',0,{weapon:game.weapon,sprint:!game.sprint})
    audio.play('select')
  }
  function toggleFull(){
    const fallback=()=>{
      const label=joy?L('请横屏游玩','Rotate to landscape'):navigator.platform.includes('Mac')?L('请按 ⌃ ⌘ F 切换全屏','Press ⌃ ⌘ F for fullscreen'):L('请按 F11 切换全屏','Press F11 for fullscreen')
      if(!menu)showNotice(label,2.7)
    }
    if(document.fullscreenElement)document.exitFullscreen().catch(fallback)
    else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(fallback)
    else fallback()
  }
  const controls=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyJ','KeyK','KeyL','KeyE','KeyQ','Space','ShiftLeft','ShiftRight']
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||!started)return
    const k=e.code
    if(e.target.tagName==='INPUT'&&k!=='Escape')return
    if(e.repeat&&menu){
      if(k==='Enter'||k==='Space')e.preventDefault()
      return
    }
    if(e.repeat&&controls.includes(k)){e.preventDefault();return}
    audio.unlock()
    if(!e.repeat){
      if(k==='KeyC'){
        if(menu==='book')backToMenu()
        else if(menu==='choose'||menu==='pause'||!menu&&(game.state==='ready'||game.state==='fight'))openMenu('book')
        return
      }
      if(menu==='book'&&(k==='ArrowLeft'||k==='ArrowRight')){
        e.preventDefault()
        command('group'+((bookIndex+(k==='ArrowRight'?1:unions.length-1))%unions.length))
        return
      }
      if(k==='KeyB'){toggleSprint();return}
      if(k==='KeyT'){
        if(menu==='trials')backToMenu()
        else if(!menu&&!game.level&&!game.t&&game.state==='ready')openMenu('trials')
        return
      }
      if(k==='KeyM'){if(!preview?.capture)toggleAudio();if(menu&&!preview)renderMenu();return}
      if(k==='KeyF'){toggleFull();return}
      if(k==='Escape'||k==='KeyP'){e.preventDefault();pause();return}
      if(k==='KeyH'){
        if(menu==='guide')backToMenu()
        else if(!menu||menu==='pause')openMenu('guide')
        return
      }
    }
    if(menu){
      if(menu==='route'&&/^Digit[1-2]$/.test(k))command('route'+(Number(k.at(-1))-1))
      else if(menu==='choose'&&/^Digit[1-3]$/.test(k))command('take'+(Number(k.at(-1))-1))
      else if(menu==='choose'&&k==='Enter'&&game.canTakeAll&&
        (!screen.contains(document.activeElement)||document.activeElement.dataset.click==='takeAll')){
        e.preventDefault()
        command('takeAll')
      }
      else if(k==='Enter'&&(menu==='dead'||menu==='won')){
        const focused=screen.contains(document.activeElement)?document.activeElement.closest('[data-click]'):null
        e.preventDefault()
        command(focused?.dataset.click||'retry')
      }else if(k==='Space'&&menu==='choose')e.preventDefault()
      return
    }
    if(!e.repeat&&/^Digit[1-3]$/.test(k)){equip(arsenal[+k.at(-1)-1]);return}
    if(!controls.includes(k))return
    e.preventDefault()
    keys.add(k)
    if(k==='KeyJ'||k==='KeyE'||k==='KeyL')hud.classList.add('letters')
    if(k==='KeyJ')edges.slash=true
    if(k==='KeyQ')edges.ult=true
    if(k==='KeyK'||k==='Space'||k.startsWith('Shift'))edges.dash=true
    if(k==='KeyE'||k==='KeyL')edges.nova=true
  })
  window.addEventListener('keyup',e=>{keys.delete(e.code);suspended.delete(e.code)})
  function updateStick(x,y){
    const max=$('#joystick').offsetWidth*.39
    const dx=x-stick.x,dy=y-stick.y
    const d=Math.hypot(dx,dy)
    const pressure=clamp((d/max-.13)/.87,0,1)
    const scale=pressure/Math.max(d,1)
    left.x=dx*scale
    left.y=dy*scale
    $('#joystick span').style.transform='translate('+left.x*max+'px,'+left.y*max+'px)'
  }
  function startStick(e){
    const pad=$('#joystick')
    const box=pad.getBoundingClientRect()
    const center={x:box.x+box.width/2,y:box.y+box.height/2}
    const close=Math.hypot(center.x-e.clientX,center.y-e.clientY)<box.width*.58
    stick={id:e.pointerId,x:close?center.x:e.clientX,y:close?center.y:e.clientY}
    if(!close){
      pad.style.left=(stick.x-box.width/2)+'px'
      pad.style.top=(stick.y-box.height/2)+'px'
      pad.style.bottom='auto'
    }
    updateStick(e.clientX,e.clientY)
  }
  function readCursor(e){
    const rect=board.getBoundingClientRect()
    cursor={x:(e.clientX-rect.left)*1600/rect.width,y:(e.clientY-rect.top)*900/rect.height+51}
  }
  // Chorded presses are pointermove events in Chrome. Only trigger on a new bit.
  function readButtons(e){
    readCursor(e)
    const down=e.buttons&~mouseButtons
    if(down&2){edges.nova=true;edges.target={...cursor}}
    if(down&1)edges.pointer=edges.slash=true
    if(e.buttons&1)pointers.set(e.pointerId,'pointer')
    else pointers.delete(e.pointerId)
    mouseButtons=e.buttons
  }
  $('#game').addEventListener('pointerdown',e=>{
    if(!started)return
    audio.unlock()
    if(e.pointerType==='touch'&&!joy){
      joy=true
      document.body.classList.add('touch')
    }
    if(menu||e.target.closest('.tools,.more,#loadout,#challengeTools'))return
    if(e.pointerType==='mouse'&&e.button!==0&&e.button!==2)return
    const action=e.target.closest('[data-action]')?.dataset.action
    if(!action&&e.target!==board&&e.target!==$('#game'))return
    e.preventDefault()
    e.target.setPointerCapture(e.pointerId)
    if(action&&(e.pointerType!=='mouse'||e.button===0)){
      pointers.set(e.pointerId,action)
      edges[action]=true
    }else if(e.pointerType==='touch'){
      if(e.clientX<innerWidth*.54&&!stick)startStick(e)
      else{pointers.set(e.pointerId,'slash');edges.slash=true}
    }else{
      hud.classList.remove('letters')
      mouseId=e.pointerId
      readButtons(e)
    }
  })
  window.addEventListener('pointermove',e=>{
    if(stick?.id===e.pointerId)updateStick(e.clientX,e.clientY)
    else if(e.pointerId===mouseId)readButtons(e)
  })
  function pointerUp(e){
    if(stick?.id===e.pointerId)resetJoy()
    if(mouseId===e.pointerId){mouseId=null;mouseButtons=0}
    pointers.delete(e.pointerId)
  }
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(ev,pointerUp)
  document.addEventListener('contextmenu',e=>{if(!menu)e.preventDefault()})
  screen.addEventListener('click',e=>{
    const id=e.target.closest('[data-click]')?.dataset.click
    if(id){e.preventDefault();command(id)}
  })
  $('#loadout').addEventListener('click',e=>{
    const arm=e.target.closest('[data-arm]')?.dataset.arm
    if(arm==='guide')openMenu('guide')
    else if(arm)equip(arm)
  })
  $('#language').onclick=()=>{if(!menu)language.change(game)}
  $('#sprintButton').onclick=toggleSprint
  $('#challengeButton').onclick=()=>openMenu('trials')
  $('#pause').onclick=pause
  $('.sound').onclick=toggleAudio
  $('#fullscreen').onclick=toggleFull
  $('#help').onclick=()=>openMenu('guide')
  if(!document.fullscreenEnabled)$('#fullscreen').hidden=true
  function onBlur(){
    suspended.clear()
    release()
    if(game?.state==='fight'&&!menu)openMenu('pause')
  }
  window.addEventListener('blur',onBlur)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){onBlur();preview?.cancel()}
    audioState()
    last=performance.now()
  })
  window.addEventListener('resize',()=>{clearBoxes();if(view&&!preview){view.resize();view.draw(game)}})
  function inputs(){
    const pressed=(a,b)=>keys.has(a)||keys.has(b)?1:0
    const x=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+left.x+pad.x
    const y=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp')+left.y+pad.y
    const holds=Array.from(pointers.values())
    const aim=cursor&&(holds.includes('pointer')||edges.pointer)&&!keys.has('KeyJ')&&!pad.attack?
      Math.atan2((cursor.y-game.p.y)/Z,cursor.x-game.p.x):undefined
    const result={x,y,aim,aimPoint:Number.isFinite(aim)?cursor:null,attack:pad.attack||keys.has('KeyJ')||holds.includes('pointer')||holds.includes('slash'),...edges}
    edges={}
    return result
  }
  function frame(now){
    const dt=Math.min(Math.max((now-last)/1000,0),.066)
    last=now
    pad.poll(game,menu,edges,now)
    if(preview){
      if(!document.hidden)preview.step(dt)
    }else if(!menu){
      if(view.freeze>0){
        // Hold the exact composited pixels. Repainting the same geometry on
        // a GPU can move an antialiased edge even with a stationary clock.
        tape.push(game,dt,0,null,view.clock)
        view.freeze-=dt
      }else{
        view.adapt(dt)
        const input=inputs()
        if(input.ult&&!game.chargeReady&&!game.p.ult)showNotice(L('奥义还需 ','Need ')+Math.ceil(100-game.p.fury)+L(' 怒气',' more Fury'),.85)
        const elapsed=dt*(view.slow>0&&view.motion?(view.cutIn?.14:.41):1)
        tape.push(game,dt,elapsed,input,view.clock)
        game.update(elapsed,input)
        if(statusTimer>0&&(statusTimer-=dt)<=0)showNotice('',0)
        view.tick(dt,game)
        view.draw(game)
      }
      updateHud()
    }
    requestAnimationFrame(frame)
  }
  async function load(){
    const rig=window.BattleView.createRig()
    const art=await window.AshAssets.start(rig,objectives.map(s=>s.art))
    document.body.classList.toggle('touch',joy)
    view=new window.BattleView(board,art,rig)
    view.motion=profile.shake
    view.resize()
    const invite=language.launch()||challengeFrom($('meta[name="ash-challenge"]')?.content)
    newGame('ash',0,invite||{})
    view.draw(game)
    $('#loading').hidden=true
    hud.hidden=false
    started=true
    last=performance.now()
    requestAnimationFrame(frame)
  }
  load().catch(err=>{
    console.error(err)
    window.AshAssets.failed()
  })
})()
