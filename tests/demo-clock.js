// Test harness only. Run the same frame loop on a fixed clock for smooth capture.
// No generated or modified combat states, levels or rewards.
let frameTime=0, queue=[]
let seedMotion=740521
Math.random=()=>((seedMotion=Math.imul(seedMotion,1664525)+1013904223)>>>0)/4294967296
const animations=new WeakMap()
// CDP screenshots can take longer than a menu fade. Sample CSS and Web
// Animations from the same virtual clock as input, audio and the stage.
function animateLayout(){
  for(const a of document.getAnimations()){
    if(!animations.has(a)){
      animations.set(a,frameTime)
      a.pause()
    }
    const age=(frameTime-animations.get(a))*1000
    const end=a.effect?.getComputedTiming().endTime
    if(age>=end){a.finish();continue}
    a.currentTime=age
  }
}
// Keep faded voices connected until offline rendering has finished.
const later=window.setTimeout
window.setTimeout=(fn,delay,...args)=>delay===750?0:later(fn,delay,...args)
window.requestAnimationFrame=cb=>queue.push(cb)
performance.now=()=>frameTime*1000
// Schedule the game's own music, effects and mix graph on the video timeline.
const orig=AudioBufferSourceNode.prototype.start
AudioBufferSourceNode.prototype.start=function(when,...args){
  if(window.fxOnly&&this.buffer?.duration>15)return
  return orig.call(this,when??frameTime,...args)
}
window.AudioContext=function(){
  const ac=window.score=new OfflineAudioContext(2,48000*112,48000)
  Object.defineProperty(ac,'currentTime',{get:()=>frameTime,configurable:true})
  ac.resume=()=>Promise.resolve()
  return ac
}
window.renderScore=async()=>{
  delete score.currentTime
  const mix=await score.startRendering()
  const l=mix.getChannelData(0),r=mix.getChannelData(1)
  const out=new Int16Array(mix.length*2)
  for(let i=0;i<l.length;i++){
    out[i*2]=Math.round(Math.max(-1,Math.min(1,l[i]))*32767)
    out[i*2+1]=Math.round(Math.max(-1,Math.min(1,r[i]))*32767)
  }
  const data=new Uint8Array(out.buffer,0,Math.round(frameTime*48000)*4)
  window.sliceMix=(offset,count)=>{
    const end=Math.min(offset+count,data.length)
    let binary=''
    for(let i=offset;i<end;i+=8192)binary+=String.fromCharCode(...data.subarray(i,Math.min(end,i+8192)))
    return btoa(binary)
  }
  return data.length
}
let step=0,choice=0,held=[],previous='',holdUntil=0,bought=false
const press=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
const tap=k=>{press(k,true);press(k,false)}
function hold(next){
  for(const k of held)if(!next.includes(k))press(k,false)
  for(const k of next)if(!held.includes(k))press(k,true)
  held=next
}
function steer(){
  const {dist,dir}=Tartarus,p=g.p
  const target=g.hunt||g.foes.find(e=>e.type==='a'&&e.state!=='rise'&&e.hp>0)||g.nearest(p)
  const d=target?dist(p,target):9999
  const danger=g.foes.find(e=>e.state==='wind'&&e.wait<.18&&
    (e.skill==='rush'?dist(e,p)<280:e.skill!=='cast'&&dist(e,p)<e.reach))
  const zone=g.zones.some(z=>z.life<=.23&&dist(p,z)<z.r)
  const bow=g.weapon==='bow',axe=g.weapon==='axe'
  const dash=!!((danger||zone)&&!p.dash&&p.charges&&!p.novaPose)
  const a=dash?(zone?(p.x>800?Math.PI:0):dir(p,danger)+(danger.skill==='rush'?Math.PI/2:0)):target?dir(p,target):0
  const next=[]
  if(dash||(d>(bow?303:axe?134:109)&&d<5000)){
    if(Math.round(Math.cos(a)))next.push(Math.cos(a)>0?'KeyD':'KeyA')
    if(Math.round(Math.sin(a)))next.push(Math.sin(a)>0?'KeyS':'KeyW')
  }
  if(d<(bow?920:axe?404:218)||g.state==='ready')next.push('KeyJ')
  hold(next)
  if(dash)tap('Space')
  else if(g.chargeReady&&d<(bow?690:axe?360:219))tap('KeyQ')
  else if(!p.nova&&d<(bow?622:axe?430:215))tap('KeyE')
}
const hitButton=id=>{
  const button=document.querySelector('[data-click="'+id+'"]')
  if(button&&!button.disabled)button.click()
}
// Re-enact the keyboard-only three-wager sword run at film resolution.
// A delay marked with % is purely for observing CSS in the interactive run.
const guardTake=new Map()
if(window.track){
  let n=2
  for(const line of window.track.split(/\r?\n/)){
    if(line.trim().startsWith('//'))continue
    for (const s of line.trim().split(/\s+/)){
      if(!s||s[0]==='#'||s[0]==='%'||s==='end')continue
      if(/^\d+$/.test(s)){n+=Number(s);continue}
      if(!guardTake.has(n))guardTake.set(n,[])
      guardTake.get(n).push(s)
    }
  }
}
function pilot(){
  if(window.track){
    for(const key of guardTake.get(step)||[]){
      if(key[0]==='!')hitButton(key.slice(1))
      else if(key.startsWith('digit'))tap('Digit'+key.at(-1))
      else{
        const held=key[0]==='+'||key[0]==='-'
        const k=held?key.slice(1):key
        const code=k==='space'?'Space':'Key'+k.toUpperCase()
        if(held)press(code,key[0]==='+')
        else tap(code)
      }
    }
    return
  }
  if(step===2){
    tap(showcase==='bow'?'Digit2':showcase==='axe'?'Digit3':'Digit1')
    if(showcase==='bow')tap('KeyB')
  }
  if(g.state!==previous){
    previous=g.state
    if(previous==='ready')holdUntil=step+(g.sprint&&g.t?16:41)
    if(previous==='choose'||previous==='route'){hold([]);choice=step;bought=false}
  }
  if(g.state==='choose'){
    const wait=step-choice
    if(!bought&&wait>=22){
      if(g.p.hp<g.p.maxHp-15)hitButton('heal')
      hitButton('extra')
      bought=true
    }
    if(wait>=(g.options.length===3?75:35)){
      const rank=['bolt','edge','star','sweep','quick','fury','nova','revive','armor','life','soul']
      const k=rank.find(id=>g.options.some(o=>o.id===id))||g.options[0].id
      tap('Digit'+(1+g.options.findIndex(o=>o.id===k)))
      choice=step
    }
  }else if(g.state==='route'){
    if(step-choice===39&&!g.level&&g.p.hp>56)hitButton('stake')
    if(step-choice===86)tap('Digit2')
  }else if(g.state==='won'||g.state==='dead'){
    if(step>holdUntil&&document.querySelector('[data-click=poster]')&&endAt>0&&step-endAt>78)hitButton('poster')
  }else if(step>=holdUntil&&step%8===0)steer()
}
let endAt=0
window.advanceVideo=()=>{
  {
    step++
    frameTime=step/60
    pilot()
    const callbacks=queue
    queue=[]
    for(const cb of callbacks)cb(frameTime*1000)
    if(!endAt&&['dead','won'].includes(g.state))endAt=step
    if(!window.planOnly)animateLayout()
  }
  return [frameTime,g.level,g.state,g.kills,sounds.length,g.ults,g.p.hp,g.p.dash,g.t,g.altars,g.combo,g.perfects,g.stage.art,g.p.ult,g.p.novaPose,g.foes.length,!!document.querySelector('#posterPreview'),endAt?step-endAt:0,g.p.x,g.p.y,g.score,g.bestCombo,g.p.fury,g.p.swing?.index??-1,g.checkpoint,g.legacy.forge?1:0,g.companion?1:0,g.activeLinks.length,g.boss?.skill||'',g.hunt?.skill||'',g.p.counter,g.cuts,g.fetter?.life||0]
}
