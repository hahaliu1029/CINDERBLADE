// Finite geometry, camera framing, projectile contact cues and end-state
// invariants that are easy to miss by inspecting a single screenshot.
'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const window={Tartarus:require('../engine.js'),AshReplay:require('../replay.js')}
for(const name of ['knell','currents','highlights']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../'+name+'.js'),'utf8'),{window})
}
const {Game,dist,Z}=window.Tartarus
const {frame,Fall}=window.AshFall
function context(){
  const stack=[],calls={}
  let alpha=1
  const c={
    stack,calls,
    get globalAlpha(){return alpha},
    set globalAlpha(n){assert.ok(n>=0&&n<=1,'invalid alpha '+n);alpha=n},
    save(){stack.push(alpha)},restore(){assert.ok(stack.length);alpha=stack.pop()},
    drawImage(img,...p){assert.ok(p.every(Number.isFinite)&&p[6]>0&&p[7]>0)},
    check(){assert.equal(alpha,1);assert.equal(stack.length,0)}
  }
  for(const key of ['beginPath','closePath','fill','stroke','arc','ellipse','lineTo','moveTo',
    'quadraticCurveTo','translate','rotate','scale','fillRect']){
    c[key]=(...args)=>{
      assert.ok(args.every(Number.isFinite),'invalid '+key)
      if(key==='arc'||key==='rotate'||key==='translate')(calls[key]||=[]).push(args)
    }
  }
  return c
}
test('a full king collapse keeps floor paint over all viewport edges and both actors visible',()=>{
  for(const x of [190,640,1130,1410])for(const px of [160,350,784,1010,1440]){
    for(const y of [259,442,776])for(const py of [247,510,775]){
      let prev
      for(let n=0;n<=102;n++){
        const {dx,dy,scale}=frame(x,y,px,py,n/60)
        assert.ok(dx<=0&&dy<=0&&dx+1600*scale>=1599.99&&dy+900*scale>=899.99)
        for(const [a,b] of [[x,y],[px,py]]){
          assert.ok(a*scale+dx>=80&&a*scale+dx<=1520)
          assert.ok(b*scale+dy>=177&&b*scale+dy<=846)
        }
        if(prev)assert.ok(Math.abs(prev-scale)<.022)
        prev=scale
      }
    }
  }
})
test('knell, crown, ground ring and blade point remain finite with or without the 3D rig',()=>{
  const g=new Game({seed:29})
  let verdict=0,painted=0
  for(const motion of [true,false])for(const a of [0,1]){
    const mesh=a?{actor:39,h:148,joints:Array(24).fill(-23)}:null
    const rig=a?{monster:()=>true,draw(){},shadow(){}}:null
    const fall=new Fall({x:794,y:489},mesh)
    for(let i=0;i<106;i++){
      const c=context()
      fall.advance(1/60,g,1,1,motion)
      fall.aim(c)
      fall.under(c,()=>{})
      fall.draw(c,rig,()=>{},()=>painted++)
      fall.caption(c,(ctx,s)=>{assert.ok(motion&&s.includes('王'));verdict++},1)
      if(!motion)assert.equal(fall.camera.scale,1)
      c.check()
    }
  }
  assert.equal(painted,212)
  assert.ok(verdict>132)
})
test('hound lands and returns to an open flank without advancing the score or simulation clock',()=>{
  for(const x of [214,800,1348])for(const a of [0,-1.5,2.7]){
    const g=new Game({seed:313})
    g.legacy.kennel=true;g.level=4;g.room();g.begin()
    Object.assign(g.p,{x,y:552,bearing:a})
    Object.assign(g.companion,{x:x>800?689:887,y:442,leap:.29})
    g.finish(true)
    const {kills,scoreBase,t}=g
    for(let i=0;i<108;i++)g.update(1/60,{attack:true})
    assert.equal(g.state,'won')
    assert.equal(g.companion.leap,0)
    assert.ok(dist(g.p,g.companion)>76)
    assert.ok(Math.abs(g.p.x-g.companion.x)>99)
    assert.ok(dist(g.companion,g.returnPoint)<5)
    assert.deepEqual([g.kills,g.scoreBase,g.t],[kills,scoreBase,t])
  }
})
test('tide footprint is constant through the last pulse and missiles angle along projected velocity',()=>{
  const {pull,ripple,threat}=window.AshCurrents
  for(const motion of [true,false])for(let i=0;i<=48;i++){
    const c=context(),f=i/48
    const s={x:490,y:487,r:196,age:f,period:.22,count:1,wait:.5*(1-f)}
    pull(c,s,{},motion)
    c.check()
    assert.equal(c.calls.arc[0][2],s.r)
    ripple(c,s,f);c.check()
    const angle=f*2*Math.PI
    const b={x:777,y:477,kind:['fire','moon','shade'][i%3],angle,age:f}
    const j=context()
    threat(j,b,{x:19,y:7,breath:i%2},()=>{})
    j.check()
    assert.ok(Math.abs(j.calls.rotate[0][0]-Math.atan2(Z*Math.sin(angle),Math.cos(angle)))<1e-6)
    if(f>.36)assert.deepEqual(j.calls.translate[1],[0,-26])
  }
})
test('portrait framing follows a dash and the falling king without sampling outside the board',()=>{
  const g=new Game({seed:114})
  g.level=4;g.room()
  for(const dest of [190,770,1240,1340]){
    const view={}
    let shot
    for(let i=0;i<243;i++){
      g.p.x=250+Math.min(i/10,1)*274+Math.min(i/102,1)*712
      g.boss.x=dest
      if(i===139)view.fall=new Fall({x:dest,y:477})
      view.fall?.advance(1/60,g,1,1,true)
      const prev=shot
      shot=window.Highlights.camera(g,view,prev,1/60)
      const f=view.fall?.camera||{dx:0,scale:1}
      assert.ok(shot.x-shot.w/2>=-1e-5&&shot.x+shot.w/2<=1600.01)
      assert.ok(Math.abs(g.p.x*f.scale+f.dx-shot.x)<shot.w/2-84)
      if(prev)assert.ok(Math.abs(shot.x-prev.x)<38)
    }
  }
})
