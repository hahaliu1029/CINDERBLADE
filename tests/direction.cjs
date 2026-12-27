'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
module.exports=async function({mode,read,call,click,shot,wait,until,key,tap,mouse,size,out,files,errors}){
  const checkThumb=async()=>{
    const err=await read(`(()=>{
      const knob=document.querySelector('#joystick span').getBoundingClientRect()
      const star=document.querySelector('#joystick span svg').getBoundingClientRect()
      return Math.hypot(star.x+star.width*.5-knob.x-knob.width*.5,star.y+star.height*.5-knob.y-knob.height*.5)
    })()`)
    assert.ok(err<1,'Pad star off centre by '+err)
  }
  if(mode==='keyboard'){
    const nav=async(code='Tab',shift=false)=>{
      const enter=code==='Enter',opts={code,key:code,windowsVirtualKeyCode:enter?13:9,nativeVirtualKeyCode:enter?36:48,modifiers:shift?8:0}
      await call('Input.dispatchKeyEvent',{type:'keyDown',...opts,...(enter?{text:'\r'}:{})})
      await call('Input.dispatchKeyEvent',{type:'keyUp',...opts})
    }
    const focus=()=>read('document.activeElement.dataset.click')
    const back=()=>nav('Tab',true)
    await tap('Escape')
    await back();await back()
    assert.equal(await focus(),'setup')
    await nav('Enter')
    await back();await back()
    const active=await focus()
    assert.match(active,/^pact-/)
    await nav('Enter')
    assert.equal(await focus(),active)
    assert.equal(await read('document.activeElement.ariaPressed'),'true')
    await nav()
    assert.equal(await focus(),'back')
    await tap('Escape')
    await tap('Escape')
    await tap('KeyH')
    await back()
    assert.equal(await focus(),'turnPage')
    await nav('Enter')
    assert.equal(await focus(),'turnPage')
    await nav()
    assert.equal(await focus(),'resume')
    console.log('Chrome keyboard focus stayed on '+active+' and on turnPage')
    return
  }
  if(mode==='gallery')return require('./atlas.cjs')({read,call,out})
  if(mode==='profile'){
    await read(`(()=>{
      const metrics=window.logs={}
      const wrap=(o,name)=>{
        const old=o[name]
        o[name]=function(...args){
          const t=performance.now()
          window.viewInstance=this instanceof BattleView?this:window.viewInstance
          const r=old.apply(this,args)
          ;(metrics[name]||=[]).push(performance.now()-t)
          return r
        }
      }
      for(const fn of ['draw','tick','background','floorFx','hero','adapt'])wrap(BattleView.prototype,fn)
      if(window.BronzeHero)wrap(BronzeHero.prototype,'step')
      requestAnimationFrame(function inspect(t){
        const now=performance.now()
        if(window.lt)(metrics.frames||=[]).push(now-window.lt)
        window.lt=now
        requestAnimationFrame(inspect)
      })
    })()`)
    const sub=async (tag,before='',ms=2600)=>{
      await read(before+';Object.keys(logs).forEach(k=>logs[k]=[])')
      await wait(ms)
      const answer=await read(`(()=>{
        const o={}
        for(const [k,v] of Object.entries(logs)){
          if(!v.length)continue
          const t=v.slice().sort((a,b)=>a-b)
          const at=f=>t[Math.floor(f*t.length)].toFixed(1)
          o[k]=[v.length,(v.reduce((a,b)=>a+b,0)/v.length).toFixed(2),at(.5),at(.95)].join('/')
        }
        return {width:viewInstance.canvas.width,quality:viewInstance.rig?.quality,clock:g.t,o}
      })()`)
      console.log(tag,JSON.stringify(answer))
    }
    await until('window.viewInstance')
    const rig=await read('!!viewInstance.rig')
    if(process.argv[4]==='pace'){
      await sub('ready','',1700)
      await tap('Digit2')
      await key('KeyJ',true)
      await sub('bow','',3500)
      await tap('KeyE')
      await sub('rain','',2100)
      await key('KeyJ',false)
      await tap('Escape')
      if(await read('!!document.querySelector("[data-click=setup]")')){
        await click('[data-click="setup"]')
        await click('[data-click="start"]')
      }
      await tap('Digit1')
      await key('KeyJ',true)
      await sub('blade','',3700)
      await key('KeyJ',false)
      return
    }
    if(process.argv[4]==='trace'){
      await call('Performance.enable')
      await read(`window.rawFrames=[]
        new PerformanceObserver(l=>{for(const e of l.getEntries())rawFrames.push({duration:e.duration,layout:e.startTime+e.duration-e.styleAndLayoutStart,render:e.startTime+e.duration-e.renderStart,scripts:e.scripts.map(s=>[s.invoker,s.duration,s.sourceFunctionName,s.forcedStyleAndLayoutDuration])})}).observe({type:'long-animation-frame',buffered:false})
      `)
      let prev
      const metrics=async when=>{
        const {metrics}=await call('Performance.getMetrics')
        const current=Object.fromEntries(metrics.map(({name,value})=>[name,value]))
        if(prev)console.log(when,Object.fromEntries(['Timestamp','TaskDuration','RecalcStyleDuration','LayoutDuration','ScriptDuration','TaskOtherDuration','ThreadTime','LayoutCount'].map(k=>[k,+(current[k]-prev[k]).toFixed(3)])))
        prev=current
      }
      await metrics('')
      await tap('Digit2')
      await tap('KeyB')
      await key('KeyJ',true)
      await tap('KeyE')
      await sub('default','',1680)
      await metrics('default')
      console.log('long frames',JSON.stringify(await read('rawFrames.sort((a,b)=>b.duration-a.duration).slice(0,2)')))
      await sub('no filters','document.head.append(Object.assign(document.createElement("style"),{textContent:"#hud * {filter:none!important;animation:none!important;transition:none!important;}"}))',1720)
      await metrics('noFilter')
      await sub('isolated','document.querySelector("#hud").style.cssText="isolation:isolate;transform:translateZ(0);contain:strict"',1560)
      await metrics('isolated')
      await key('KeyJ',false)
      return
    }
    if(process.argv[4]==='isolate'){
      await sub('before','',1100)
      await tap('Digit2')
      await tap('KeyB')
      await key('KeyJ',true)
      await tap('KeyE')
      await sub('full','',1750)
      await sub('noHUD','document.querySelector("#hud").style.display="none"',1250)
      await sub('noEffects','viewInstance.effect=viewInstance.arrow=()=>{}',1100)
      await sub('noDrawing','window.oldDraw=viewInstance.draw;viewInstance.draw=()=>{}',900)
      await sub('drawUI','document.querySelector("#hud").style.display=""',1000)
      await key('KeyJ',false)
      return
    }
    if(process.argv[4]){
      await sub('open','',1400)
      for(let i=0;i<3;i++){
        if(i>0){
          await tap('Escape')
          await click('[data-click="free"]')
          await until('!g.sprint')
        }
        await tap('Digit2')
        await tap('KeyB')
        await key('KeyJ',true)
        await tap('KeyE')
        await sub('sprint'+i,i===1?'viewInstance.c.imageSmoothingQuality="low"':i===2?'viewInstance.rig=null':'',2200)
        await key('KeyJ',false)
        if(await read('g.state!=="fight"'))break
      }
      return
    }
    await sub('open')
    if(rig){
      await sub('noMotion','window.keepRig=viewInstance.rig;viewInstance.rig=null')
      await sub('noAir','window.savedDraw=viewInstance.air.draw;viewInstance.air.draw=()=>{}')
      await sub('withRig','viewInstance.rig=keepRig')
      await read('viewInstance.air.draw=savedDraw')
    }
    await key('KeyJ',true)
    await sub('combat')
    if(rig)await sub('combatNoRig','viewInstance.rig=null')
    await key('KeyJ',false)
    return
  }
  if(mode==='access'){
    // Actual cursor press and release at the horizontal level of the grip.
    for(const weapon of [2,3]){
      for(const duration of [0,45,87,250]){
        await tap('Digit'+weapon)
        assert.equal(await read('g.weapon'),weapon===2?'bow':'axe')
        await read('window.tracks=[];if(!window.observer){window.observer=true;const b=Tartarus.Game.prototype.bullet;Tartarus.Game.prototype.bullet=function(...args){if(args[0]===this.p)tracks.push(args[1]);return b.apply(this,args)}}')
        await mouse(1275,413)
        if(duration)await wait(duration)
        await mouse(1275,413,'mouseReleased')
        await until('tracks.length')
        const angle=await read('tracks[0]')
        console.log('direction',weapon,duration,angle)
        assert.ok(Math.abs(angle)<.01)
        await tap('Escape')
        await click('[data-click="setup"]')
        await click('[data-click="start"]')
      }
    }
    const skill=await read('(()=>{const b=document.querySelector("[data-action=dash]").getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()')
    await mouse(...skill,'mousePressed','right')
    await mouse(...skill,'mouseReleased','right')
    await until('g.p.nova>0')
    assert.equal(await read('g.p.charges'),2)
    await key('KeyD',true)
    await until('g.p.x>835')
    await tap('KeyC')
    await wait(200)
    const x=await read('g.p.x')
    await tap('KeyC')
    await until('g.p.x>'+x+'+18')
    await key('KeyD',false)
    await key('KeyJ',true)
    await until('g.p.swing')
    await tap('Escape')
    await wait(200)
    await tap('Escape')
    const n=await read('tracks.length')
    await until('tracks.length>='+n+'+2')
    await tap('Escape')
    await key('KeyJ',false)
    await tap('Escape')
    const stop=await read('g.t')
    await until('g.t>'+stop+'+.85')
    assert.ok(await read('!g.p.swing'))
    console.log('keyboard resumes held inputs, releases in menu, right mouse over button')
    return
  }
  if(mode==='devices'){
    const viewports=[[390,844],[360,740],[375,728],[320,568],[412,915],[600,832],[768,1024],[810,890],[704,704]]
    const inspect=async(id)=>{
      const data=await read(`(()=>{
        const rect=sel=>{
          const el=document.querySelector(sel)
          if(!el)return
          const q=el.getBoundingClientRect()
          return q.width&&q.height?[q.left,q.top,q.right,q.bottom].map(Math.round):null
        }
        return ['#board','.vitals','.stage','.tools','#joystick','.abilities','.more','#loadout','#challengeTools','#notice'].map(rect)
      })()`)
      await checkThumb()
      const [board,vitals,title,tools,joy,actions,,loadout,trial]=data
      assert.ok(title[3] < Math.min(board[1],loadout[1],trial[1]),id+' header runs into arena')
      assert.ok(vitals[2]<tools[0] && loadout[2]<trial[0],id+' overlapping controls')
      assert.ok(joy[1]>=board[3]-1&&actions[1]>board[3],id+' controls in playfield')
      if(await read('matchMedia("(aspect-ratio < 13/25)").matches')){
        assert.ok(loadout[3]<board[1]&&trial[3]<board[1],id+' tools on playfield')
      }
      console.log(id,JSON.stringify(data))
      await shot(id)
    }
    for(const [w,h] of viewports){
      await size(w,h,true)
      await wait(135)
      await inspect('pad-'+w)
    }
    await size(390,844,true);await wait(130)
    await click('#sprintButton')
    await wait(240)
    assert.ok(await read('g.sprint'))
    for(const [w,h] of viewports){
      await size(w,h,true);await wait(115);await inspect('rapid-'+w)
    }
    return
  }
  if(mode==='touchpit'){
    const event=async(type,points=[])=>call('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id}))})
    const point=async (sel,id)=>read('(()=>{const b=document.querySelector('+JSON.stringify(sel)+').getBoundingClientRect();return [Math.round(b.x+b.width/2),Math.round(b.y+b.height/2),'+id+']})()')
    for(const [w,h] of [[844,390],[640,360],[390,844]]){
      await size(w,h,true)
      await call('Page.reload')
      await wait(550)
      await until('window.g&&!document.querySelector("#hud").hidden',16000)
      const p=await point('#joystick',3)
      await checkThumb()
      await event('touchStart',[p])
      await wait(215)
      assert.equal(await read('g.state'),'ready')
      p[0]+=2;p[1]-=2
      await event('touchMove',[p]);await wait(120)
      assert.equal(await read('g.t'),0)
      p[0]+=77;p[1]+=66
      await event('touchMove',[p])
      await checkThumb()
      await until('g.p.y>715',9800)
      await until('g.p.x>1160',9800)
      await wait(166)
      const opacity=await read('Number(getComputedStyle(document.querySelector(".abilities")).opacity)')
      console.log(w,'edge',opacity,await read('[g.p.x,g.p.y]'))
      // The skill bar always stays readable. Only an icon behind the
      // fighter may dim, its label and cooldown must remain at full opacity.
      assert.equal(opacity,1)
      assert.ok(await read(`[...document.querySelectorAll('.abilities button')].every(el=>{
        const label=el.querySelector('.bind'),counter=el.querySelector('em'),icon=el.querySelector('.icon')
        return [el,label,counter].every(o=>getComputedStyle(o).opacity==='1')&&
          (el.classList.contains('overlap')||Number(getComputedStyle(icon).opacity)>=.74)
      })`))
      await shot('touch-edge-'+w)
      const attack=await point('[data-action=slash]',7)
      await event('touchStart',[p,attack])
      await until('!!g.p.swing')
      const dash=await point('[data-action=dash]',8)
      await event('touchStart',[p,attack,dash])
      await until('!!g.p.dash||g.p.charges<g.maxDash')
      await shot('triple-'+w)
      await event('touchEnd')
      await until('!g.p.dash&&!g.p.moving&&!g.p.swing')
    }
    return
  }
  throw Error(mode)
}
