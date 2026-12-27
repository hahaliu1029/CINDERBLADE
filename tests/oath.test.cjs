// Follow a real kennel kill through the hand-off from three heads to one.
// Canvas commands and the shipped WASM poses stay in memory.
'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {readFileSync}=require('node:fs'),vm=require('node:vm')
const window={Tartarus:require('../engine.js')}
const {Game,objectives,constrain,dir,dist,types}=window.Tartarus
const dt=1/60,point=({x,y})=>({x,y})
function finite(...args){
  if(!args.every(Number.isFinite))assert.fail('invalid coordinates '+args)
}

function context(){
  const stack=[]
  let alpha=1
  const c={
    images:0,
    save(){stack.push(alpha)},
    restore(){assert.ok(stack.length);alpha=stack.pop()},
    get globalAlpha(){return alpha},
    set globalAlpha(a){assert.ok(a>=0&&a<=1,'invalid alpha '+a);alpha=a},
    createRadialGradient(){return {addColorStop(){}}},
    translate(x,y){finite(x,y);c.origin={x,y}},
    drawImage(img,...args){
      finite(...args)
      assert.ok(args.at(-2)>0&&args.at(-1)>0)
      c.images++
    },
    check(){assert.equal(stack.length,0);assert.equal(alpha,1)}
  }
  for(const key of ['beginPath','closePath','moveTo','lineTo','stroke','fill','fillRect',
    'arc','rotate','scale'])c[key]=finite
  return c
}
const document={createElement:()=>({getContext:kind=>kind==='2d'?context():null})}
const sandbox=vm.createContext({window,document,atob,ImageData:class {}})
for(const name of ['bronze','bronze-gl','cast','motion','herald','knell','oath','art']){
  vm.runInContext(readFileSync(require.resolve('../'+name+'.js'),'utf8'),sandbox)
}
function kennel(px,py,x,y){
  const log=[],g=new Game({seed:27,weapon:'bow',emit:e=>log.push(e)})
  g.level=2
  g.route[1]=objectives.find(s=>s.art==='kennel')
  g.room();g.begin()
  const p=g.p,e=g.hunt
  Object.assign(p,{x:px,y:py});Object.assign(e,{x,y})
  constrain(p,'kennel');constrain(e,'kennel')
  function kill(){
    g.hit(e,e.hp,dir(p,e),0,'arrow')
    g.update(1/120)
    assert.equal(g.state,'clear')
    assert.equal(g.foes.length,0)
    return log.find(v=>v.name==='vanish'&&v.victim===e.id)
  }
  return {g,e,p,log,kill}
}

test('release ignores combat input, collects loot and grants exactly one companion at the draft',()=>{
  const {g,p,e,log,kill}=kennel(800,648,790,430)
  g.zone(p,160,.24,50,'fang')
  p.fury=100
  kill()
  const stats=()=>[g.t,g.stageTime,g.stepId,g.kills,g.score,g.scoreBase,g.taken,p.hp,p.fury,p.x,p.y]
  const frozen=stats(),pet=g.companion,delay=g.gap
  assert.equal(g.kills,1)
  assert.equal(g.gap,2.2)
  assert.equal(g.zones.length,0)
  assert.equal(g.legacy.kennel,undefined)
  for(let i=1;i<=150;i++){
    g.update(dt,{x:1,attack:true,dash:true,nova:true,ult:true})
    assert.deepEqual(stats(),frozen)
    if(i*dt<delay)assert.equal(g.state,'clear')
    if(i*dt>delay)assert.equal(g.state,'choose')
  }
  assert.equal(g.state,'choose')
  assert.equal(g.money,types.h.gold)
  assert.equal(g.options.length,3)
  assert.equal(g.legacy.kennel,true)
  assert.deepEqual(g.rewards.map(v=>v.art),['kennel'])
  assert.equal(log.filter(v=>v.name==='clear'&&v.freed).length,1)
  assert.equal(log.filter(v=>v.name==='sound'&&v.sound==='oath').length,1)
  assert.equal(log.filter(v=>v.name==='choose').length,1)
  assert.equal(log.filter(v=>v.name==='hit'&&v.victim===e.id).length,1)
  assert.ok(g.choose(0)&&g.enter(0))
  assert.ok(g.companion&&g.companion!==pet)
  assert.equal(g.companion.bond,undefined)
  assert.equal(g.returnPoint,null)
})

function onFloor(actor){
  const q=point(actor)
  constrain(q,'kennel')
  assert.ok(dist(q,actor)<1e-5,'left the floor at '+JSON.stringify(point(actor)))
}
function inShot(actor,{dx,dy,scale}){
  const x=actor.x*scale+dx,y=actor.y*scale+dy
  assert.ok(x>=80&&x<=1520&&y>=150&&y<=849,'lost subject at '+[x,y])
}
for(const [name,positions] of [
  ['corner and sloping wall',[[293,282,199,282],[518,772,0,550],[199,396,199,282]]],
  ['distant arrow',[[199,282,1401,282],[400,282,518,772],[417,772,1401,282]]],
  ['close and overlapping bodies',[[800,510,935,510],[800,510,800,405],[800,510,800,510]]]
]){
  test('one unobstructed bound and a smooth camera hand-off for '+name,()=>{
    for(const [px,py,x,y] of positions)for(const flip of [false,true]){
      const {g,p,kill}=kennel(flip?1600-px:px,py,flip?1600-x:x,y)
      const fall=new window.AshOath(kill())
      const pet=g.companion,home=g.returnPoint,site=pet.bond.site
      assert.equal(p.bearing,dir(p,site))
      assert.ok(dist(pet,home)>90&&dist(pet,home)<250)
      assert.ok(Math.abs(home.x-p.x)>100)
      let prev=point(pet),cam=fall.camera,hops=0,air=false
      for(let i=0;i<124;i++){
        g.update(dt)
        fall.advance(dt,g,1,1,true)
        assert.equal(fall.t,pet.bond.t)
        onFloor(fall);onFloor(pet)
        assert.ok(Math.hypot(p.x-pet.x,p.y-pet.y)>90,'crossed the hero')
        assert.ok(dist(prev,pet)<13&&dist(pet,home)<=dist(prev,home)+1e-5,'jumped or reversed')
        if(pet.leap&&!air)hops++
        air=pet.leap>0
        prev=point(pet)
        const {dx,dy,scale}=fall.camera
        assert.ok(dx<=0&&dy<=0&&dx+1600*scale>=1599.99&&dy+900*scale>=899.99)
        assert.ok(Math.abs(scale-cam.scale)<.05)
        assert.ok(Math.hypot(p.x*(scale-cam.scale)+dx-cam.dx,p.y*(scale-cam.scale)+dy-cam.dy)<35)
        cam=fall.camera
        inShot(p,cam);inShot(fall.t<.88?fall:pet,cam)
      }
      assert.equal(hops,1)
      assert.ok(pet.backAtHeel&&!pet.leap&&dist(pet,home)<1e-5)
      assert.equal(p.bearing,dir(p,home))
      assert.equal(p.face,Math.sign(pet.x-p.x))
      assert.equal(pet.face,-p.face)
    }
  })
}

// Keep BronzeHero.step, the real joints and the atlas queue. Only the GPU
// upload and screen are absent. Capture the old body's heading before the
// new companion overwrites the shared pose controls.
function headlessRig(){
  const rig=new window.BronzeHero()
  const atlas=window.BronzeAtlas.prototype
  rig.atlas=Object.assign(Object.create(atlas),{
    core:rig.core,frames:new Map(),cols:3,rows:1,q:2,w:304,h:282,finish(){},
    submit(actor){
      if(actor.type==='h')rig.yaw=rig.controls[1]
      return atlas.submit.call(this,actor)
    }
  })
  return rig
}
const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
for(const model of [true,false])for(const motion of [true,false]){
  test((model?'airborne rig':'painted fallback')+' releases the collar and lands, motion '+motion,()=>{
    const {g,p,e,kill}=kennel(293,282,199,282)
    const ratio=1.6,k=.8,rig=model?headlessRig():null
    const frame={sizes:[{}],h:74,w:99,ht:86,cx:49,cy:82}
    const view=Object.assign(Object.create(window.BattleView.prototype),{
      motion,rig,actorScale:k,embers:[],shake:0,frames:{relics:{6:frame,7:frame}}
    })
    g.wind(e,'pounce',.9,180)
    e.wait=.145;e.dir=-Math.PI/2
    const pose=t=>rig?.step(p,dt,t,1,g.state,!motion,g,ratio,k)
    for(let i=0;i<10;i++)pose(i*dt)
    view.handle(kill())
    const {fall}=view,pet=g.companion
    assert.ok(fall instanceof window.AshOath)
    assert.equal(fall.air,model?144:0)
    let air=fall.air,yaw=rig?.yaw,peak=0,fixed,links=0,words=0,painted=0
    const initial=yaw
    for(let i=0;i<124;i++){
      g.update(dt)
      pose(.2+pet.bond.t)
      fall.advance(dt,g,k,ratio,motion)
      const {t,velvet,mesh,sockets,collar}=fall
      assert.equal(sockets.length,3)
      for(const q of [collar,...sockets])finite(q.x,q.y)
      const lift=fall.y-velvet
      assert.ok(lift>=0&&lift<=air&&air-lift<18,'snapped to the ground')
      if(t>.25)assert.equal(lift,0)
      air=lift
      if(model){
        assert.ok(turn(yaw,rig.yaw)<.17,'abrupt turn')
        yaw=rig.yaw
        assert.ok(rig.monster(pet).joints.every(Number.isFinite))
        if(t<.6){
          const scale=types.h.h*k/mesh.h
          for(const [i,q] of [[33,collar],[18,sockets[0]],[21,sockets[1]],[24,sockets[2]]]){
            assert.ok(Math.abs(q.x-fall.x-mesh.joints[i]*scale*ratio)<.001)
            assert.ok(Math.abs(q.y-velvet-mesh.joints[i+1]*scale)<.001)
          }
        }
      }
      if(t>.65){
        const anchors=[collar,...sockets].map(point)
        fixed??=anchors
        assert.deepEqual(anchors,fixed,'broken links still follow the falling heads')
      }
      if(!motion)assert.deepEqual({...fall.camera},{dx:0,dy:0,scale:1})
      const c=context(),lights=[]
      const glow=(_,x,y,w,h,col,a)=>{assert.ok(motion);finite(x,y,w,h,a);lights.push({x,y})}
      fall.aim(c);fall.under(c,glow)
      if(t>1.15||!motion)assert.equal(c.images,0)
      links+=c.images
      fall.draw(c,rig,glow,(x,y)=>{finite(x,y);painted++})
      fall.caption(c,(_,s)=>{assert.equal(s,'铸牙同行');words++},ratio)
      c.check()
      if(t>.88){
        c.origin=null
        view.prop(c,pet)
        c.check()
        const height=pet.y-c.origin.y
        peak=Math.max(peak,height)
        if(pet.backAtHeel)assert.equal(height,0,'hovered after landing')
        // All three trails have reached the moving chest by this point.
        if(motion&&t>1.30&&t<1.35){
          const chest={x:pet.x,y:c.origin.y-44*k}
          assert.equal(lights.filter(q=>dist(q,chest)<.01).length,3,'trails missed the airborne pup')
        }
      }
    }
    assert.ok(peak>40&&peak<=46)
    assert.equal(links>0,motion)
    assert.equal(words>0,motion)
    assert.equal(painted>0,!model)
    if(model){
      assert.ok(turn(initial,yaw)>1&&turn(initial,yaw)<Math.PI)
      const towardHero=Math.atan2((p.y-pet.y)/.548,(p.x-pet.x)/ratio)
      assert.ok(turn(rig.monster(pet).face,towardHero)<.01)
      g.update(.1);g.update(.1);pose(2.5)
      assert.equal(g.state,'choose')
      assert.ok(!rig.monster(e)&&rig.monster(pet))
    }
  })
}
