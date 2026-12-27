'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const {objectives,trial}=require('../engine.js')
const ids=[...objectives,trial].map(s=>s.art)
const images=Object.fromEntries(ids.map(id=>[id,{
  naturalWidth:['port','throne','forge'].includes(id)?1671:1672,naturalHeight:941
}]))

// Record drawing commands without starting a browser. Pixel and motion checks
// are separate; this catches non-finite transforms and time-dependent state.
function context(){
  const calls=[]
  const stack=[]
  const state={alpha:1,blend:'source-over'}
  const c={
    calls,stack,state,
    save(){stack.push({...state})},
    restore(){assert.ok(stack.length);Object.assign(state,stack.pop())},
    set globalAlpha(v){
      assert.ok(v>=0&&v<=1,'invalid opacity '+v)
      state.alpha=v;calls.push(['opacity',v])
    },
    set globalCompositeOperation(v){state.blend=v;calls.push(['blend',v])},
    createRadialGradient(){return {addColorStop(){}}},
    createLinearGradient(){return {addColorStop(){}}}
  }
  for(const name of ['scale','translate','rotate','ellipse','beginPath','closePath','moveTo',
    'lineTo','bezierCurveTo','quadraticCurveTo','fill','fillRect','drawImage']){
    c[name]=(...args)=>{
      if(name==='drawImage')args.shift()
      assert.ok(args.every(Number.isFinite),'invalid '+name)
      calls.push([name,...args])
    }
  }
  return c
}
const window={}
let surfaces=0
const document={createElement(tag){
  assert.equal(tag,'canvas')
  surfaces++
  return {getContext:context}
}}
const math=Object.create(Math)
math.random=()=>assert.fail('ambient effects must not consume random draws')
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../ambience.js'),'utf8'),{window,document,Math:math})
const air=new window.TempleAir(images)
function frame(room,t,motion=true){
  const c=context()
  air.draw(c,room,t,motion)
  assert.equal(c.stack.length,0)
  assert.deepEqual(c.state,{alpha:1,blend:'source-over'})
  const img=images[room]
  assert.deepEqual(c.calls[0],['scale',1600/img.naturalWidth,900/img.naturalHeight])
  return JSON.stringify(c.calls)
}
test('each arena draws a registered environment and restores its canvas state',()=>{
  for(const id of ids)assert.ok(frame(id,0)!==frame(id,.36),id)
})
test('repeated timestamps draw identical geometry and reduced motion is static',()=>{
  for(const id of ids){
    const start=frame(id,12.791)
    frame(id,78.697)
    assert.ok(frame(id,12.791)===start,id)
    assert.ok(frame(id,0,false)===frame(id,21.32,false),id)
  }
})
test('room light sources reuse their offscreen buffers across frames and reentry',()=>{
  for(const id of ids)frame(id,1.412)
  const count=surfaces
  for(const id of [...ids].reverse())frame(id,1.412)
  assert.equal(surfaces,count)
})
