'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const {Game,arsenal}=require('../engine.js')
const source=fs.readFileSync(path.join(__dirname,'../pad.js'),'utf8')

function rig(){
  const events={},screen={},calls=[]
  const window={addEventListener:(id,callback)=>events[id]=callback}
  const body={dataset:{},style:{setProperty(){},removeProperty(){}}}
  const document={body,querySelector:id=>id==='#screen'?screen:null,hasFocus:()=>true}
  const hardware={id:'Xbox',index:1,connected:true,mapping:'standard',buttons:[],axes:[]}
  const navigator={getGamepads:()=>[null,hardware]}
  const game=new Game({seed:19})
  vm.runInNewContext(source,{window,document,navigator})
  const pad=new window.AshPad({
    arsenal,equip:id=>game.equip(id),pause:()=>calls.push('pause'),openMenu:k=>calls.push(k),
    toggleSprint:()=>calls.push('sprint'),unlock:()=>calls.push('unlock')
  })
  let time=0
  function tick(pressed=[],axes=[],menu='',dt=17){
    hardware.buttons=Array.from({length:16},(_,i)=>({pressed:pressed.includes(i)}))
    hardware.axes=axes
    const edges={}
    pad.poll(game,menu,edges,time+=dt)
    return edges
  }
  function build(entries){
    const buttons=entries.map(([click,left,top,hidden=false])=>({
      dataset:{click},getClientRects:()=>hidden?[]:[1],getAttribute:()=>null,
      getBoundingClientRect:()=>({left,top,width:100,height:85}),
      focus(){document.activeElement=this},scrollIntoView(){},click(){calls.push(click)}
    }))
    screen.firstElementChild={querySelectorAll:()=>buttons}
    document.activeElement=buttons[0]
    return ()=>document.activeElement.dataset.click
  }
  return {pad,hardware,events,body,calls,game,document,navigator,tick,build}
}

test('idle, drifting, blocked and nonstandard devices do not change the HUD or input',()=>{
  const {tick,pad,hardware,body,navigator,calls}=rig()
  tick()
  tick([],[.15,-.17])
  tick([],[.27,.02])
  hardware.mapping=''
  tick([0],[1,0])
  navigator.getGamepads=()=>{throw Error('blocked')}
  tick()
  delete navigator.getGamepads
  tick()
  assert.equal(pad.labels,null)
  assert.deepEqual(body.dataset,{})
  assert.deepEqual(calls,[])
})

test('radial stick travel, full diagonals, d-pad priority and hold-to-repeat slash',()=>{
  const {tick,pad,game}=rig()
  tick([],[.615,0])
  assert.ok(Math.abs(pad.x-.5)<.0001)
  tick([],[1,1])
  assert.ok(Math.abs(Math.hypot(pad.x,pad.y)-1)<.0001)
  tick([12,14],[.83,.14])
  assert.ok(pad.x<0&&pad.y<0)
  const combo=new Set()
  for(let i=0;i<70;i++){
    const input=tick([2])
    assert.equal(!!input.slash,i===0)
    assert.ok(pad.attack)
    game.update(1/60,{attack:pad.attack,...input})
    if(game.p.swing)combo.add(game.p.swing.index)
  }
  assert.deepEqual([...combo],[0,1,2])
  tick()
  assert.ok(!pad.attack)
  assert.deepEqual(tick([7]),{slash:true})
  assert.ok(pad.attack)
  for(const [index,name] of [[0,'dash'],[1,'ult'],[3,'nova']]){
    assert.deepEqual(tick([index]),{[name]:true})
    assert.deepEqual(tick([index]),{})
  }
})

test('shoulders cycle the unlocked arsenal, shortcuts only work before combat',()=>{
  const {game,pad,tick,calls,hardware}=rig()
  hardware.id='Wireless Controller (Vendor: 054c Product: 0ce6)'
  tick([4])
  assert.equal(pad.labels[2],'□')
  assert.equal(game.weapon,arsenal.at(-1))
  tick([4])
  tick([5])
  assert.equal(game.weapon,arsenal[0])
  game.locked=true
  tick([4])
  assert.equal(game.weapon,arsenal[0])
  tick([6])
  tick([8])
  tick([8])
  game.begin()
  tick()
  tick([6,8])
  tick([9])
  tick([9])
  assert.deepEqual(calls,['unlock','trials','sprint','pause'])
})

test('menu holds do not buy, dash, confirm or move on the next screen',()=>{
  const {tick,calls,build,pad}=rig()
  tick([0,15])
  const focus=build([['take0',0,0],['take1',110,0],['hidden',115,0,true],['take2',220,0],['reroll',100,110]])
  const card=(buttons,dt)=>tick(buttons,[],'choose',dt)
  card([0,15]);card([0,15],500)
  assert.equal(focus(),'take0')
  card([]);card([15]);card([15],350)
  assert.equal(focus(),'take1')
  card([15],100)
  assert.equal(focus(),'take2')
  card([13]);card([0]);card([0],700)
  assert.equal(focus(),'reroll')
  build([['route0',0,0],['route1',0,120]])
  tick([0],[],'route')
  tick([13],[],'route')
  tick([0,13],[],'route')
  assert.deepEqual(calls,['unlock','reroll','route1'])
  assert.deepEqual(tick([0,13]),{})
  assert.equal(pad.y,0)
  tick()
  tick([13])
  assert.equal(pad.y,1)
})

test('keyboard and touch reclaim input. Only losing the active pad pauses a fight',()=>{
  const {tick,calls,pad,hardware,events,game,body}=rig()
  game.begin()
  tick([2])
  events.keydown()
  tick([2])
  assert.equal(pad.attack,false)
  assert.equal(body.dataset.pad,undefined)
  tick()
  tick([0])
  events.pointerdown()
  hardware.connected=false
  tick()
  assert.ok(!calls.includes('pause'))
  hardware.connected=true
  tick([2])
  hardware.connected=false
  tick()
  tick()
  assert.equal(calls.filter(v=>v==='pause').length,1)
  assert.equal(pad.attack,false)
})

test('background input requires a neutral sample before taking control again',()=>{
  const {tick,pad,events,document}=rig()
  tick([0,2])
  events.blur()
  document.hidden=true
  assert.deepEqual(tick([0,2]),{})
  document.hidden=false
  tick([0,2])
  assert.ok(!pad.attack)
  tick()
  assert.deepEqual(tick([0]),{dash:true})
})

test('no download receives initial controller focus',()=>{
  for(const name of ['poster','highlight']){
    const {tick,build}=rig()
    const focus=build([['download',0,0],['back',120,0]])
    tick([2],[],name)
    assert.equal(focus(),'back')
  }
})

test('a muted player sees the unlock hint only after reenabling sound',()=>{
  const {navigator,document,tick,calls,body,events}=rig()
  let sound='#muteIcon',hint
  navigator.userActivation={hasBeenActive:false}
  document.querySelector=id=>id==='.sound use'?{getAttribute:()=>sound}:{append:b=>hint=b}
  document.createElement=()=>({remove:()=>hint=null})
  tick([2])
  assert.ok(!hint)
  tick([],[],'pause')
  sound='#audioIcon'
  tick()
  assert.ok(hint)
  assert.deepEqual(calls,[])
  events.pointerdown({target:hint})
  navigator.userActivation.hasBeenActive=true
  hint.onclick()
  assert.ok(!hint)
  assert.deepEqual(calls,['unlock'])
  assert.equal(body.dataset.pad,'xbox')
})
