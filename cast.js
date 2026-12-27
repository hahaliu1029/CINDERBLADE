/* Visual tracking only. A monster's feet follow displacement, while the chest
   and eyes commit to the attack vector until the hit is resolved. */
;(function(scope){
  'use strict'
  const {hypot,sin,cos,atan2,PI,max,min,exp}=Math
  const {Z,clamp}=scope.Tartarus
  const modes=['','cut','smash','rush','cast','beam','breath','pounce','maw','summon','fan']
  // Kind, height of the neutral mesh in the stage camera, stride in mesh units.
  const species={s:[1,112,129],v:[7,98,261],a:[9,116,140],m:[2,119,146],g:[6,127,182],b:[3,130,116],k:[4,142,133],h:[5,123,151],pet:[8,117,195]}
  const delta=(a,b)=>atan2(sin(b-a),cos(b-a))
  const follow=(a,b,w)=>a+clamp(delta(a,b),-w,w)
  const damp=(t,c)=>1-exp(-t*c)
  class Monster{
    constructor(e,p,ally=false){
      const [kind,h,stride]=species[ally?'pet':e.type]
      this.kind=kind;this.h=h;this.stride=stride
      this.actor=e
      if(e.type==='k'||e.type==='h')this.lastPose=new Float32Array(21)
      this.step=(e.anim||0)%1
      this.face=this.walk=atan2((p.y-e.y)/Z,p.x-e.x)
      this.speed=this.dash=this.lift=this.coast=0
      this.x=e.x;this.y=e.y
      this.joints=new Float32Array(36)
    }
    // The fire has no solid contour. Its ragged tip is an additive curl
    // layered below the helmet while the base stays attached to the skull.
    smoke(c,x,y,size,ratio,clock){
      const e=this.actor,t=clock+e.id*.15
      const ca=cos(this.face),sa=sin(this.face),speed=this.speed
      c.save()
      c.globalCompositeOperation='lighter'
      c.translate(x,y)
      c.scale(size*ratio,size)
      for(let k=0;k<2;k++){
        const phase=t*6.4+k*3+e.id
        const idx=18+3*k
        c.save()
        c.translate(this.joints[idx],this.joints[idx+1])
        const drift=40+14*speed+sin(phase*1.7)*4
        const dx=-ca*drift+sa*(k?9:-9)
        const dy=min(-12,-sa*drift*.55-20+5*cos(phase*.88))
        const len=hypot(dx,dy)
        c.rotate(atan2(dy,dx))
        const flicker=(a,b,d,h,color)=>{
          c.fillStyle=color
          c.beginPath()
          const u=sin(phase+a),v=sin(phase*.87+a-.7),end=len*b
          c.moveTo(-4,-d*.68)
          c.bezierCurveTo(.21*end,-d*1.2,.19*end,h*u-d,.38*end,h*u-d*.61)
          c.bezierCurveTo(.64*end,h*u-d*.36,.68*end,h*v-d,end,h*v)
          c.bezierCurveTo(.61*end,h*v-d*.53,.76*end,h*u+d*.98,.35*end,h*u)
          c.bezierCurveTo(.5*end,h*u+d*1.34,end*.14,d*.17,-4,d*.86)
          c.fill()
        }
        const hot=e.elite
        c.globalAlpha*=.74
        flicker(.25,.96,9.3,7.5,hot?'#e93204ae':'#00bb77ac')
        flicker(-.32,.85,5.61,6.8,hot?'#ff8309d1':'#00f9acbc')
        flicker(1.45,.63,3.65,8.3,hot?'#ffc23fc5':'#75ffdeb5')
        for(let i=0;i<4;i++){
          const t1=(t*1.31+i*.25+k*.29)%1,xx=len*t1+7,yy=cos(i*2.3+t1*3)*13
          const s=sin(t1*PI)
          c.globalAlpha=.66*s
          c.fillStyle=hot?'#ffaf37':'#38ffbe'
          c.beginPath()
          c.moveTo(xx,yy-1.32*s);c.lineTo(xx+6*s,yy+1.84*s);c.lineTo(xx-1.5*s,yy+1.2*s);c.fill()
        }
        c.restore()
      }
      c.restore()
    }
    companion(p,vars,time,dt,reduced,ready,ratio,extent){
      const e=this.actor
      const dx=(e.x-this.x)/ratio,dy=(e.y-this.y)/.548
      const walk=!ready&&hypot(dx,dy)>.03
      const heading=walk?atan2(dy,dx):e.bond?atan2((p.y-e.y)/.548,(p.x-e.x)/ratio):ready?(e.face>0?.45:PI-.45):e.backAtHeel?p.bearing:this.face
      this.face=ready?heading:follow(this.face,heading,dt*11)
      this.walk=walk?follow(this.walk,heading,dt*16):this.face
      this.x=e.x;this.y=e.y
      const pace=min(hypot(dx,dy),dt*700*extent)/(this.stride*74/this.h*extent)
      if(walk)this.step=(this.step+pace)%1
      this.speed+=((walk?1:0)-this.speed)*damp(dt,20)
      const part=e.leap>0?1-e.leap/.32:0
      const arc=sin(PI*part)
      this.lift=arc*(e.bond?46:26)
      vars.set([reduced?time*.32:time,this.face,this.step,this.speed,this.walk,arc?7:0,0,0,
        0,0,0,0,0,arc,part,reduced?1:0,0,0,0,0,this.kind])
    }
    track(p,vars,time,dt,reduced,ready,ratio,extent){
      if(this.kind===8)return this.companion(p,vars,time,dt,reduced,ready,ratio,extent)
      const e=this.actor
      const wind=e.state==='wind'
      const recover=e.state==='recover'
      const rush=e.state==='rush'
      const bounding=e.type==='h'&&recover&&!!e.retreat
      const walk=(e.move&&!bounding)||rush
      const distance=hypot((e.x-this.x)/ratio,(e.y-this.y)/.548)/extent
      const target=atan2((p.y-e.y)/.548,(p.x-e.x)/ratio)
      const motion=distance>.02?atan2((e.y-this.y)/.548,(e.x-this.x)/ratio):this.walk
      const heading=e.type==='a'?PI/2:e.type==='v'&&!ready?motion:ready&&e.type==='h'?2.39:ready&&e.type==='k'?2.25:ready&&(e.type==='m'||e.type==='g'||e.type==='b')?(cos(target)>=0?.57:PI-.57):wind||rush||recover?atan2(sin(e.dir)*Z/.548,cos(e.dir)/ratio):target
      if(ready)this.face=heading
      this.x=e.x;this.y=e.y
      this.face=follow(this.face,heading,dt*(wind?10.75:7.8))
      if(walk){
        const scale=scope.Tartarus.types[e.type].h*(e.elite?1.19:1)/this.h
        this.step=(this.step+min(distance,dt*(e.retreat?880:430))/(scale*this.stride))%1
        this.walk=this.speed<.031?motion:follow(this.walk,motion,dt*10)
      }
      this.speed+=((walk&&distance>.02?1:0)-this.speed)*damp(dt,walk?14:22)
      this.coast=clamp(this.coast+dt*(rush?9:-5.8),0,1)
      this.dash=this.coast*this.coast*(3-2*this.coast)
      const portion=e.duration?clamp(1-e.wait/e.duration,0,1):0
      const flight=e.skill==='pounce'?recover?1:wind?clamp(1-e.wait/.29,0,1):0:0
      const jump=4*flight*(1-flight)
      const spring=bounding?clamp((portion-.155)/.706,0,1):0
      const rebound=bounding?1040*(e.duration*.706)**2*spring*(1-spring):0
      this.lift=e.type==='v'?9+4*sin(time*7.5):jump*144+rebound
      const next=wind||recover||rush?modes.indexOf(e.skill):0
      // External interrupts are not an attack release. Let the previous
      // gesture settle from its sampled position instead of completing it or
      // snapping to neutral. A replacement telegraph still starts on time.
      let skill=next,windup=wind?portion:recover||rush?1:0,settle=recover?portion:0
      if(this.winding&&this.poseSkill&&next!==this.poseSkill&&this.poseEnd<.95&&this.poseWind>.01){
        this.interrupted={skill:this.poseSkill,wind:this.poseWind,rest:this.poseEnd,age:0}
      }
      this.winding=wind
      this.poseSkill=next;this.poseWind=windup;this.poseEnd=settle
      const old=this.interrupted
      if(old){
        old.age+=dt
        const duration=this.kind===4?.202:.146
        const u=clamp(old.age/duration,0,1)
        if(u<1&&!(rush||recover||wind&&windup>.48)){
          skill=old.skill;windup=old.wind
          settle=old.rest+(.99-old.rest)*u
        }else this.interrupted=null
      }
      const t=reduced&&p.hp>0?time*.34:time
      vars.set([t+e.id*.173,this.face,this.step,this.speed,this.walk,skill,windup,
        settle,this.dash,clamp(e.hit*7.1,0,1),e.phase===2?1:0,e.elite?1:0,e.id,jump,flight,reduced?1:0,
        e.hp/e.maxHp,e.core?1:0,0,bounding?portion:0,this.kind])
    }
  }
  scope.UnderworldCast=class UnderworldCast{
    constructor(){
      this.cache=new WeakMap()
      this.actors=[]
    }
    kneel(id){
      const m=this.actors.find(a=>a.actor.id===id&&a.lastPose)
      if(!m)return null
      // Leave the dead actor out of every simulation and targeting list.
      // Only the painter keeps a copy of its last gesture during the finish.
      this.fallen=m
      this.down=0
      return m
    }
    update(g){
      this.actors.length=0
      if(!g)return 0
      if(this.fallen){
        if(g.state==='clear'&&(g.stage?.art==='throne'||g.stage?.art==='kennel'))this.actors.push(this.fallen)
        else this.fallen=null
      }
      for(const e of g.foes)if(species[e.type]){
        let actor=this.cache.get(e)
        if(!actor){
          actor=new Monster(e,g.p)
          this.cache.set(e,actor)
        }
        this.actors.push(actor)
      }
      if(g.companion){
        const e=g.companion
        let ally=this.cache.get(e)
        if(!ally)this.cache.set(e,ally=new Monster(e,g.p,true))
        this.actors.push(ally)
      }
      return this.actors.length
    }
    render(g,rig,time,dt,reduced,ratio,extent){
      for(const actor of this.actors){
        if(actor===this.fallen){
          this.down+=dt
          rig.controls.set(actor.lastPose)
          rig.controls[0]+=this.down*.78
          rig.controls[18]=this.down
          if(actor.kind===5){
            const mark=g.companion?.bond?.site
            if(mark){
              const yaw=rig.controls[1]
              const sign=g.p.x-mark.x>0?1:-1
              const azimuth=atan2(clamp((g.p.y-mark.y)/430+.31,-.2,.67),sign)
              const u=clamp(this.down/.441,0,1)
              // Wheel around on the hind paws as the forelegs buckle.
              // Avoid a full turn if the last blow came from behind.
              const gap=delta(yaw,azimuth)
              const turn=Math.abs(gap)<2.13?gap:delta(yaw,atan2(.4,-sign))
              rig.controls[1]+=turn*u*u*(3-2*u)
            }
            const still=1-clamp(this.down/.215,0,1)
            for(const i of [3,8,9,13])rig.controls[i]*=still
          }
        }else{
          // Sprint checkpoints pause the same encounter. A mage still
          // drawing a spell must not turn into the opening tableau pose.
          const lineup=g.state==='ready'&&!(g.sprint&&g.t>0)
          actor.track(g.p,rig.controls,time,dt,reduced,lineup,ratio,extent)
          if(actor.lastPose)actor.lastPose.set(rig.controls.subarray(0,21))
        }
        if(rig.atlas.submit(actor.actor))actor.joints.set(rig.out.subarray(0,36))
      }
    }
  }
})(window)
