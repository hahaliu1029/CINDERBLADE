// Exercise the shipped WASM and pose clocks without a browser or an on-disk
// frame dump. Actual shader output is checked separately in Google Chrome.
'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const window={Tartarus:require('../engine.js')}
const {Game,arsenal}=window.Tartarus
const warnings=[]
class ImageData{
  constructor(data,width,height){
    assert.equal(data.length,width*height*4)
    Object.assign(this,{data,width,height})
  }
}
const document={
  createElement(tag){
    assert.equal(tag,'canvas')
    const c={putImageData(image){this.last=image}}
    return {getContext:kind=>kind==='2d'?c:null}
  }
}
const context=vm.createContext({window,document,ImageData,atob,
  console:{info(){},warn:(message,error)=>warnings.push(error)}})
for(const file of ['bronze','bronze-gl','cast','motion']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file+'.js'),'utf8'),context)
}
const rig=new window.BronzeHero()
const {core,controls,out}=rig
const initialAtlas=rig.atlas
const dt=1/60
const xyz=(j,i)=>Array.from(j.subarray(i*3,i*3+3))
const gap=(j,i,n)=>Math.hypot(...xyz(j,i).map((v,k)=>v-j[3*n+k]))

// Keep the real begin/submit/queue path. Only the allocation of a GPU target
// and the driver upload are replaced. Frames retain distinct atlas addresses.
function headlessAtlas(){
  rig.reset()
  const a=Object.create(window.BronzeAtlas.prototype)
  rig.atlas=Object.assign(a,{core,frames:new Map(),cols:4,rows:3,q:2,w:304,h:282,
    layout(n,q){this.cols=4;this.rows=Math.ceil(n/4);this.q=q},
    finish(){}})
  return a
}

// The bounding rectangle in the WASM has already been clipped. Check actual
// vertices so that a protruding horn in a neighbouring slot also trips this.
const vertices=new Float32Array(core.memory.buffer,core.stream(),490000*4)
function validate(first,end,col,row,tag){
  assert.ok(end>first&&end*4<=vertices.length&&end%3===0,tag+' triangle stream')
  const top=core.metals()*512
  for(let i=first*4;i<end*4;i+=4){
    const x=vertices[i]-col*304,y=vertices[i+1]-row*282,z=vertices[i+2],k=vertices[i+3]
    if(!(x>1&&x<303&&y>1&&y<281&&z> -384&&z<384&&k>=0&&k<top)){
      assert.fail(tag+' vertex '+(i/4)+' outside tile, depth or palette '+[x,y,z,k])
    }
  }
  assert.ok(out.subarray(0,48).every(Number.isFinite),tag+' projected joints')
}
function pose(type,values){
  controls.fill(0)
  controls.set(values)
  controls[20]=type
  core.begin()
  const n=core.queue(0,0)
  validate(0,n,0,0,JSON.stringify([type,...values]))
  return out.slice(0,33)
}

test('all actors, actions and forged weapons stay inside the inset of the atlas',()=>{
  const skills=[[],[1],[4],[2,3],[1,2,3,9,10],[6,7,8,3],[5],[0],[7],[0]]
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    for(const forged of [0,1])for(const w of [0,1,2]){
      for(const action of [0,1,2,3])for(const f of [.21,.36,.53,.79]){
        pose(0,[f,a,f,action?0:1,a,w,action,f,0,0,0,0,0,0,0,a+Math.PI,0,forged])
      }
      for(const [dash,special] of [[1,0],[0,1]]){
        pose(0,[.42,a,.5,1,a,w,0,0,dash,special,0,0,0,0,0,a+Math.PI,0,forged])
      }
    }
    for(let type=1;type<skills.length;type++)for(const skill of skills[type]){
      for(const f of [.23,.67,.86,.97,1]){
        const flight=skill===7?Math.max(0,(f-.72)/.28):0
        pose(type,[f,a,f,0,a,skill,f,0,skill===3?1:0,0,1,1,7,4*flight*(1-flight),flight])
      }
    }
  }
})

test('allies inherit neither the extra heads nor the muzzles of the three-headed hound',()=>{
  const pack=pose(5,[.9,2,.13,.4,2,6,.8])
  const pup=pose(8,[.9,2,.13,.4,2,7,.8])
  for(const i of [1,2,7,8]){
    assert.ok(Math.hypot(...xyz(pack,i))>1)
    assert.deepEqual(xyz(pup,i),[0,0,0])
  }
  for(const i of [0,3,4,5,6,9,10])assert.ok(Math.hypot(...xyz(pup,i))>1,'missing joint '+i)
  // Switching back to the hero must also clear the animal-only joints.
  assert.ok(pose(0,[.1,1]).slice(18).every(x=>x===0))
})

test('the bowstring follows the drawing fingers and separates at release',()=>{
  for(const forged of [0,1])for(const angle of [0,1,3.9]){
    const bow=f=>pose(0,[f,angle,0,0,angle,1,1,f,0,0,0,0,0,0,0,angle+Math.PI,0,forged])
    const full=bow(.33),released=bow(.45)
    for(const j of [full,released])assert.ok(gap(j,5,2)<.1,'bow separated from grip')
    assert.ok(gap(full,6,1)<.1,'nock and fingers separated before release')
    assert.ok(gap(released,6,1)>15,'bowstring followed released fingers')
    assert.ok(gap(full,6,5)>gap(released,6,5)+15)
  }
})

test('the thrown axe leaves the hand during flight, then reappears in recovery',()=>{
  const axe=f=>pose(0,[f,.36,0,0,0,2,1,f])
  assert.ok(gap(axe(.30),1,5)>25)
  assert.ok(gap(axe(.50),1,5)<1)
  assert.ok(gap(axe(.95),1,5)>25)
})

test('forging and the counter each change weapon geometry or pigments without displacing the grip',()=>{
  for(const weapon of arsenal){
    const g=new Game({seed:29,weapon})
    const atlas=headlessAtlas()
    g.foes=[]
    g.begin()
    function sample(forge,counter){
      rig.reset()
      g.legacy.forge=forge
      g.p.counter=counter
      rig.step(g.p,dt,1,1,g.state,false,g)
      return {pose:rig.joints.slice(0,18),stream:vertices.slice(0,atlas.count*4)}
    }
    const base=sample(false,0)
    for(const variant of [sample(true,0),sample(false,1)]){
      assert.deepEqual(base.pose,variant.pose)
      const changed=base.stream.length!==variant.stream.length||
        base.stream.some((value,i)=>value!==variant.stream[i])
      assert.ok(changed,'missing visual weapon change for '+weapon)
    }
  }
})

test('mixed batches keep one tile per actor, including the companion, and retire despawned actors',()=>{
  const g=new Game({seed:29})
  g.foes.length=0
  for(const type of 'smbkhgva')g.spawn(type,350+100*g.foes.length,360)
  g.companion={x:695,y:533,face:1,leap:.19}
  g.begin()
  const atlas=headlessAtlas()
  const submit=atlas.submit
  atlas.submit=function(key){
    const first=this.count
    assert.equal(submit.call(this,key),true)
    const {col,row}=this.frames.get(key)
    validate(first,this.count,col,row,key.type||'hero or pet')
    return true
  }
  rig.step(g.p,dt,0,1,g.state,false,g)
  assert.equal(rig.atlas,atlas)
  assert.equal(atlas.frames.size,g.foes.length+2)
  for(const e of [...g.foes,g.companion]){
    assert.equal(rig.monster(e).actor,e)
    assert.ok(rig.monster(e).joints.every(Number.isFinite))
  }
  const removed=g.foes.shift()
  rig.step(g.p,dt,dt,1,g.state,false,g)
  assert.ok(!rig.monster(removed))
  assert.ok(rig.monster(g.companion))
})

test('a planted foot stays fixed when the stage camera changes aspect',()=>{
  for(const [ratio,angle] of [[1,0],[1,Math.PI/2],[1.8,.6]]){
    const extent=1/Math.sqrt(ratio)
    headlessAtlas()
    const g=new Game({seed:29})
    g.foes=[];g.begin()
    let last,checks=0
    for(let i=1;i<64;i++){
      g.p.strideStep=0
      g.heroStep(dt,{x:Math.cos(angle),y:Math.sin(angle)})
      rig.step(g.p,dt,i*dt,1,g.state,false,g,ratio,extent)
      const feet=[0,1].map(k=>({
        phase:(rig.gait+.5*k)%1,
        x:g.p.x+rig.joints[9+3*k]*ratio*extent,
        y:g.p.y+rig.joints[10+3*k]*extent
      }))
      if(i>15)feet.forEach(({x,y,phase},k)=>{
        if(phase<.34&&phase>last[k].phase){
          assert.ok(Math.hypot(x-last[k].x,y-last[k].y)<1,'skating foot in frame '+i)
          checks++
        }
      })
      last=feet
    }
    assert.ok(checks>10)
  }
})

function continuity(last,joints,frame,limits){
  for(const [n,bound] of limits){
    const j=3*n
    const d=Math.hypot(last[j]-joints[j],last[j+1]-joints[j+1])
    assert.ok(d<bound,'frame '+frame+' joint '+n+' moved '+d.toFixed(1)+'px')
  }
}
for(const cancel of ['dash','nova','ult']){
  test('cancelling a half-turn finisher into '+cancel+' preserves joint continuity',()=>{
    const g=new Game({seed:29})
    g.p.fury=100
    headlessAtlas()
    let last,frames=0
    for(let i=1;i<=90;i++){
      const s=g.p.swing
      if(!frames&&s?.index===2&&s.age/s.duration>=.49)frames=1
      g.update(dt,{x:1,y:0,attack:true,aim:0,[cancel]:frames===1})
      rig.step(g.p,dt,i*dt,1,g.state,false,{...g,foes:[]})
      if(frames){
        if(frames===1)assert.ok(cancel==='ult'?g.p.ult:g.p[cancel])
        continuity(last,rig.joints,i,[[0,45],[1,50],[2,50],[3,40],[4,40],[5,95]])
        if(++frames>8)break
      }
      last=rig.joints.slice()
    }
    assert.ok(frames>8)
  })
}

// These are forced state changes, not the high-speed contact of a regular
// swing. Follow subsequent frames as well to catch a delayed pose reset.
for(const [type,skill,time,x,cut] of [['s','cut',.63,700,19],['k','smash',.67,621,32]]){
  test('interrupted '+type+' '+skill+' recovers without snapping the weapon on state change',()=>{
    const atlas=headlessAtlas()
    const g=new Game({seed:29})
    g.foes=[];g.begin()
    g.crits=()=>1 // Keep the sentinel alive after the 44-damage finisher.
    const e=g.spawn(type,x,g.p.y)
    g.wind(e,skill,time,type==='s'?134:203)
    let last
    for(let i=1;i<=cut+18;i++){
      if(i===cut){
        assert.equal(e.state,'wind')
        if(type==='s')g.hit(e,44,Math.PI,440,'sword')
        else g.hit(e,e.hp,0,0,'bolt')
      }
      g.enemyStep(dt/2)
      g.enemyStep(dt/2)
      if(i===cut){
        assert.ok(e.hp>0)
        if(type==='s')assert.equal(e.state,'seek')
        else assert.equal(e.skill,'summon')
      }
      atlas.begin(rig.lineup.update(g),2)
      rig.lineup.render(g,rig,i*dt,dt,false,1,1)
      const j=rig.monster(e).joints
      if(i>=cut)continuity(last,j,i,[[5,92],[1,45],[2,45],[0,35]])
      last=j.slice()
    }
  })
}

// Head, gauntlets and tip must follow continuous paths even on the
// fastest Heat 9 downswing. Invert the isometric camera to measure the
// actual height of the lowest bevel, not the axe's central spike.
for(const [type,time] of [[3,.93],[4,.67]]){
  test('overhead impact meets the floor, cast '+type,()=>{
    const ticks=time*.82/1.225*60
    for(let i=0;i<24;i++){
      const angle=i*Math.PI/12
      let last=null
      for(let n=Math.floor(.5*ticks);n<=ticks+4;n++){
        const phase=Math.min(1,n/ticks),release=Math.max(0,(n-ticks)/33)
        controls.fill(0)
        controls.set([.83+n/60,angle,.30,0,angle,2,phase,release,0,0,1,1,7])
        controls[20]=type
        core.begin()
        const end=core.queue(0,0)
        assert.ok(end>0)
        if(last)continuity(last,out,n,[[0,18],[1,21],[2,22],[5,43]])
        if(phase===1&&release<.095){
          let low=Infinity
          for(let v=0;v<end*4;v+=4){
            const x=vertices[v]-152,y=vertices[v+1]-211,z=vertices[v+2]
            if(Math.hypot(x-out[15],y-out[16],z-out[17])>(type===4?5:39))continue
            low=Math.min(low,-y*.83647+z*.548)
          }
          assert.ok(low>=-1&&low<=1.5,'bevel height '+low+' at angle '+angle)
          if(type===4)assert.ok(Math.abs(-out[16]*.83647+out[17]*.548)<.4)
        }
        last=out.slice()
      }
    }
  })
}

function checkSoftware(){
  assert.equal(rig.atlas,null)
  assert.ok(rig.ready)
  assert.equal(rig.ctx.last,rig.data)
  assert.equal(rig.castContext.last,rig.umbra)
  for(const image of [rig.data,rig.umbra]){
    const {width:w,height:h,data}=image
    let covered=0
    for(let i=0;i<w*h;i++)if(data[4*i+3]){
      covered++
      assert.ok(i>=w&&i<w*(h-1)&&i%w&&i%w!==w-1,'clipped image')
    }
    assert.ok(covered>100&&covered<w*h*.9,'empty image or opaque rectangle')
  }
}
test('without WebGL, software produces pixels and shadows for every weapon at each quality',()=>{
  assert.equal(initialAtlas,null)
  rig.atlas=null
  for(const weapon of arsenal){
    const g=new Game({seed:29,weapon})
    rig.reset()
    for(const scale of [.55,1,1.6]){
      rig.step(g.p,dt,1,scale,g.state,false,g)
      checkSoftware()
      assert.equal(rig.data.width,rig.drawing.width)
      assert.equal(rig.data.height,rig.drawing.height)
    }
  }
})
test('failure after the last monster submit restores hero parameters before software drawing',()=>{
  const g=new Game({seed:29,weapon:'bow'})
  g.legacy.forge=true
  const atlas=headlessAtlas()
  const fault=Error('simulated draw failure')
  let atFailure
  atlas.finish=()=>{atFailure=controls[20];throw fault}
  rig.step(g.p,dt,1,1,g.state,false,g)
  assert.ok(atFailure>0)
  assert.equal(warnings.at(-1),fault)
  assert.equal(controls[20],0)
  assert.equal(controls[17],1)
  assert.ok(gap(rig.joints,2,5)<.1)
  assert.ok(!rig.monster(g.foes[0]))
  checkSoftware()
})
