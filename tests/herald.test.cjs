// Test encounter cues in presentation time. Run through real boss transitions
// while keeping all canvas commands and intermediate state in memory.
'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const window={Tartarus:require('../engine.js')}
const {Game,types,objectives}=window.Tartarus
const art={encounters:{width:1536,height:1024}}
const dt=1/60

function context(){
  const stack=[],images=[],names=[]
  let alpha=1
  const c={
    images,names,stack,
    save(){stack.push(alpha)},
    restore(){assert.ok(stack.length);alpha=stack.pop()},
    get globalAlpha(){return alpha},
    set globalAlpha(value){assert.ok(value>=0&&value<=1);alpha=value},
    drawImage(image,...args){
      assert.ok(args.every(Number.isFinite))
      assert.ok(args.at(-2)>0&&args.at(-1)>0)
      images.push([image,...args])
    },
    fillText(text,...args){assert.ok(args.every(Number.isFinite));names.push(text)},
    createLinearGradient(){return {addColorStop(){}}},
    createRadialGradient(){return {addColorStop(){}}}
  }
  for(const name of ['translate','scale','rotate','transform','beginPath','lineTo','moveTo',
    'closePath','clip','fill','stroke','arc','fillRect']){
    c[name]=(...args)=>assert.ok(args.every(Number.isFinite),'invalid '+name)
  }
  return c
}
const document={createElement(tag){assert.equal(tag,'canvas');return {getContext:context}}}
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../herald.js'),'utf8'),{window,document})
function room(id){
  const g=new Game({seed:29})
  if(id==='throne')g.level=4
  else if(id==='kennel'){g.level=2;g.route[1]=objectives.find(s=>s.art===id)}
  g.room()
  assert.equal(g.stage.art,id)
  return g
}
function render(h,g,ratio=1){
  const c=context()
  h.under(c);h.sweep(c);h.opening(c,g,ratio)
  assert.equal(c.stack.length,0)
  assert.equal(c.globalAlpha,1)
  return c
}

for(const id of ['kennel','throne']){
  test(id+' reveals the correct painting and retracts immediately on the first attack',()=>{
    const g=room(id),h=new window.Herald(art)
    for(let i=0;i<36;i++)h.step(dt,g,true,null,.8,1.6,i*dt)
    const c=render(h,g,1.6)
    const portraits=c.images.filter(([image])=>image===art.encounters)
    assert.ok(portraits.length)
    const top=id==='throne'?0:art.encounters.height/2
    for(const [,x,y,w,height] of portraits){
      assert.ok(x>=0&&x+w<=art.encounters.width)
      assert.ok(y>=top&&y+height<=top+art.encounters.height/2)
    }
    assert.ok(c.names.join('').includes(id==='throne'?'阿刻戎':'铸牙'))
    assert.equal(g.t,0)
    g.update(dt,{attack:true})
    assert.ok(g.p.swing)
    for(let i=0;i<8;i++)h.step(dt,g,true,null,.8,1.6,(36+i)*dt)
    assert.equal(h.visible,false)
    assert.equal(render(h,g).images.length,0)
  })
}
test('quiet mode, ordinary rooms and immediate input suppress the encounter banner',()=>{
  for(const [id,motion,attack] of [['kennel',false,false],['chamber',true,false],['throne',true,true]]){
    const g=room(id),h=new window.Herald(art)
    if(attack)g.update(dt,{attack})
    for(let i=0;i<45;i++){
      h.step(dt,g,motion,null,1,1,i*dt)
      assert.equal(h.visible,false)
    }
    assert.equal(render(h,g).images.length,0)
  }
})

for(const motion of [true,false]){
  test('the shield loses one chain per altar and vanishes on the last hit, motion '+motion,()=>{
    const g=room('throne'),king=g.boss,h=new window.Herald(art)
    const k=.8,ratio=1.6
    const mesh={monster(e){
      const joints=new Float32Array(36)
      // A nonzero offset and lift expose double scaling and missing depth.
      joints.set(e===king?[-17,-103,4]:[9,-85,2],e===king?18:0)
      return {h:types[e.type].h/2,lift:5,joints}
    }}
    let t=0
    const tick=()=>h.step(dt,g,motion,mesh,k,ratio,t+=dt)
    g.begin()
    g.hit(king,king.hp,0,0,'bolt')
    for(let i=0;i<43;i++){g.update(dt);tick()}
    const altars=g.foes.filter(e=>e.type==='a')
    assert.equal(altars.length,2)
    assert.equal(h.strands.size,2)
    assert.ok(h.aura.guarded)
    for(const e of altars){
      const {to,from}=h.strands.get(e.id)
      assert.ok(Math.hypot(to.x-king.x+34*k*ratio,to.y-king.y+206*k+5)<.001)
      assert.ok(Math.hypot(from.x-e.x-18*k*ratio,from.y-e.y+170*k+5)<.001)
    }
    assert.ok(render(h,g).images.length)
    for(const e of altars){
      g.hit(e,e.hp,0,0,'bolt')
      tick()
      assert.equal(h.strands.size,g.altars)
      assert.ok(!h.strands.has(e.id))
      assert.equal(!!h.aura?.guarded,!!g.altars)
      if(!motion)assert.equal(h.flashes.length,0)
      render(h,g)
    }
    if(motion)assert.ok(h.flashes.length)
    for(let i=0;i<34;i++)tick()
    assert.equal(h.flashes.length,0)
    assert.equal(render(h,g).images.length,0)
  })
}

test('a sword trail follows the wrist, does not bridge a teleport, and clears on reset',()=>{
  const g=room('throne'),king=g.boss,h=new window.Herald(art)
  const joints=new Float32Array(36)
  const rig={monster:()=>({h:types.k.h,lift:0,joints})}
  g.begin();g.wind(king,'cut',.72,269)
  king.wait=king.duration*.08
  joints.set([22,-78,1],3)
  joints.set([78,-100,1],15)
  h.step(dt,g,true,rig,1,1,dt)
  joints[15]+=18
  h.step(dt,g,true,rig,1,1,dt*2)
  assert.equal(h.streaks.length,1)
  const mark=h.streaks[0]
  assert.equal(mark.x,king.x+22)
  assert.equal(mark.tx,king.x+96)
  assert.equal(mark.prev.tx,king.x+78)
  king.x+=440
  h.step(dt,g,true,rig,1,1,dt*3)
  assert.equal(h.streaks.length,1)
  render(h,g)
  h.reset()
  assert.equal(h.streaks.length,0)
  assert.equal(h.tip,null)
  assert.equal(h.spear,null)
  assert.equal(h.visible,false)
})
