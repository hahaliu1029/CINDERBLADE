// Run the packaged WASM and the real battle view without allocating a GPU target.
'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {readFileSync}=require('node:fs'),vm=require('node:vm')
const window={Tartarus:require('../engine.js')}
const {Game,TAU}=window.Tartarus
const document={createElement:()=>({getContext:kind=>kind==='2d'?{drawImage(){},fillRect(){}}:null})}
const sandbox=vm.createContext({window,document,atob,ImageData:class {}})
for(const name of ['bronze','bronze-gl','cast','motion','impacts','herald','inscriptions','ambience','art']){
  vm.runInContext(readFileSync(require.resolve('../'+name+'.js'),'utf8'),sandbox)
}
const dt=1/60
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))

// Track the spark through the actual canvas transforms, including floor tilt.
function paint(wheel){
  const stack=[]
  let project=(x,y)=>[x,y],spark,ink=false
  const c={
    save(){stack.push(project)},
    restore(){project=stack.pop()},
    translate(x,y){const prev=project;project=(u,v)=>prev(u+x,v+y)},
    scale(x,y){const prev=project;project=(u,v)=>prev(u*x,v*y)},
    rotate(a){
      const prev=project,s=Math.sin(a),b=Math.cos(a)
      project=(u,v)=>prev(u*b-v*s,u*s+v*b)
    },
    drawImage(){ink=true},
    beginPath(){},closePath(){},fill(){},moveTo(){},lineTo(){},bezierCurveTo(){}
  }
  wheel.draw(c,{},()=>{},(_,x,y)=>{spark=project(x,y)})
  assert.equal(stack.length,0)
  return {ink,spark}
}

for(const [width,motion,dash] of [[1600,true,false],[480,true,true],[480,false,false]]){
  test('sword wheel follows the tip through reversals and into '+(dash?'a dash':'a slash')+
    ' at width '+width+', motion '+motion,()=>{
    const canvas=document.createElement()
    canvas.getBoundingClientRect=()=>({width,height:900})
    const view=new window.BattleView(canvas,{labrys:{},tides:{},impact:{}})
    view.motion=motion
    view.resize()
    const {rig,wheel,blades,actorScale:k}=view
    rig.atlas=Object.assign(Object.create(window.BronzeAtlas.prototype),{
      core:rig.core,frames:new Map(),cols:2,rows:1,q:2,w:304,h:282,finish(){}
    })
    const g=new Game({seed:29}),p=g.p,hits=[]
    g.foes=[];g.pots=[]
    p.fury=100
    // The altar stays in reach and overwrites the shared WASM output after the hero.
    const altar=g.spawn('a',p.x-85,p.y+50)
    altar.hp=altar.maxHp=5000
    g.emit=e=>{
      view.handle(e)
      if(e.name==='hit'&&e.kind==='ult')hits.push(g.t)
    }
    view.tick(dt,g)
    let prev,turn=0,afterglow=false,dashed=false,attacked=false,trail=false
    for(let i=0;i<180;i++){
      const reverse=g.t>=.5&&g.t<1.5
      const input={ult:i===0,x:reverse?-1:1,y:reverse?-.01:0,attack:g.t>1.9,aim:Math.PI,
        dash:dash&&!dashed&&g.t>1.93}
      // The opening slow motion stretches presentation time between hits.
      const elapsed=motion&&view.slow>0?dt*.14:dt
      const before=hits.length
      g.update(elapsed,input)
      view.tick(dt,g)
      const j=rig.joints,{spark,ink}=paint(wheel)
      assert.ok(rig.monster(altar))
      if(prev)assert.ok(Math.hypot(j[15]-prev.x,j[16]-prev.y)<95,'tip snapped at '+i)
      if(p.dash){dashed=true;assert.equal(blades.prev,null)}
      if(p.swing)attacked=true
      for(const b of blades.strokes){
        assert.equal(b.swing,b.prev.swing,'trail bridged different attacks')
        assert.ok(b.time-b.prev.time<=dt+1e-6,'trail bridged a dash')
        if(p.ult)trail=true
      }
      if(p.ult){
        assert.ok(ink&&spark&&!p.swing)
        const x=p.x+j[15]*k*view.sy/view.sx,y=p.y+j[16]*k
        assert.ok(Math.hypot(spark[0]-x,spark[1]-y)<.001,'detached flame at '+i)
        if(motion&&!p.dash)assert.ok(Math.hypot(blades.prev.tx-x,blades.prev.ty-y)<.001)
        // Undo the bronze camera tilt. The radial stroke must point at the
        // ground projection of the sword, even when the arm lifts.
        const bearing=Math.atan2(.548*j[16]+.83647*j[17],j[15])
        assert.ok(Math.abs(delta(bearing,wheel.turn))<.001,'stroke lost the blade')
        if(prev){
          const step=delta(prev.turn,wheel.turn)
          // The wrist draws back during windup, before the first full turn.
          assert.ok(Math.abs(step)<.85&&(g.t<.12||step>0),'wheel jumped or reversed at '+i+' by '+step)
          turn+=step
        }
        if(hits.length>before&&motion)assert.ok(wheel.power>.9,'missed contact pulse')
        if(motion&&Math.abs(g.t%.25-.125)<.01)assert.ok(wheel.power<.1,'no pause between pulses')
        assert.ok(!view.fx.some(e=>e.spin),'damage tick restarted a slash')
      }else{
        assert.equal(spark,undefined,'detached spark after release')
        afterglow||=ink
      }
      prev={turn:wheel.turn,x:j[15],y:j[16]}
    }
    assert.ok(Math.abs(turn/TAU-5)<.3)
    assert.equal(hits.length,8)
    hits.forEach((t,i)=>assert.ok(Math.abs(t-i*.25)<.01,'late hit '+i))
    assert.equal(dashed,dash)
    assert.equal(trail,motion)
    assert.ok(attacked,'held attack did not resume')
    assert.ok(afterglow&&!paint(wheel).ink,'residual arc must fade')
  })
}

test('the painted fallback keeps rotating when travel reverses',()=>{
  const g=new Game({seed:29}),wheel=new window.AshImpacts.FireWheel()
  g.p.fury=100
  let last
  for(let i=0;i<60;i++){
    g.update(dt,{ult:i===0,x:i<30?1:-1})
    wheel.step(g.p,null,1,1,dt,true)
    if(i)assert.ok(Math.abs(delta(last,wheel.turn)-dt*TAU*2.5)<.001)
    last=wheel.turn
  }
  assert.equal(g.p.face,-1)
})
