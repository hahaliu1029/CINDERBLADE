/* Three-dimensional motion layer. Compiled mesh and its renderer are embedded
   alongside the original artwork. JS handles motion clocks and compositing. */
(function(scope){
  'use strict'
  const {PI,abs,min,max,round,atan2,hypot,exp,sin,cos}=Math
  const {clamp,Z}=scope.Tartarus
  const delta=(a,b)=>atan2(sin(b-a),cos(b-a))
  const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
  function canvas(w,h){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c
  }
  function instance(){
    const bytes=Uint8Array.from(atob(scope.BronzeCode),char=>char.charCodeAt(0))
    const env={sinf:sin,cosf:cos,powf:Math.pow,atan2f:atan2,expf:exp,acosf:Math.acos}
    return new WebAssembly.Instance(new WebAssembly.Module(bytes),{env}).exports
  }
  scope.BronzeHero=class BronzeHero{
    constructor(){
      const core=this.core=instance()
      const {buffer}=core.memory
      this.controls=new Float32Array(buffer,core.params(),64)
      this.out=new Float32Array(buffer,core.anchors(),64)
      this.joints=new Float32Array(64)
      this.lineup=new scope.UnderworldCast()
      try{
        this.atlas=new scope.BronzeAtlas(core)
      }catch(error){
        this.atlas=null
        console.info('Using the local software renderer.',error.message)
      }
      this.cast=canvas(152,106)
      this.castContext=this.cast.getContext('2d')
      this.umbra=new ImageData(new Uint8ClampedArray(buffer,core.shadow(),152*106*4),152,106)
      this.silhouettes=Array.from({length:16},()=>canvas(152,141))
      this.cursor=0
      this.drawing=canvas(304,282)
      this.ctx=this.drawing.getContext('2d')
      this.mask=canvas(304,282)
      this.occluders=canvas(304,282)
      this.halo=canvas(304,282)
      this.outline=canvas(304,282)
      this.reset()
    }
    reset(){
      this.ready=false
      this.angle=null
      this.gait=this.run=this.speed=this.strain=this.roll=0
      this.frame=-1
    }
    step(p,dt,clock,scale,state,reduced,g,ratio=1,extent=1){
      const awake=this.angle==null
      const combat=!!(p.swing||p.novaPose||p.dash)
      const projection=a=>atan2(sin(a)*Z/.548,cos(a)/ratio)
      const facing=state==='ready'&&!(g?.sprint&&g.t>0)&&p.bearing===0?.25:projection(p.bearing)
      if(awake){
        this.x=p.x;this.y=p.y
        this.angle=this.travel=facing
        this.wind=this.angle+PI
        this.gait=.76
      }
      const sw=p.swing
      const input=p.moving&&p.stun<=0&&!p.dash
      const sx=p.x-this.x,sy=(p.y-this.y)/Z,d=hypot(sx,sy)
      this.x=p.x;this.y=p.y
      const desired=p.walkDir??atan2(sy,sx)
      const mv=input?projection(desired):facing
      const planted=hypot(sx/ratio,sy*Z/.548)
      const walk=(p.strideStep??d)*hypot(cos(desired)/ratio,sin(desired)*Z/.548)
      const step=clamp(min(walk,planted)/extent,0,920*dt)
      const lastFoot=Math.floor(this.gait*2)
      if(input&&d>.04)this.gait=(this.gait+step/164)%1
      const foot=Math.floor(this.gait*2)
      this.landing=lastFoot===foot?-1:foot
      const want=input&&d>.04?clamp((p.groundSpeed||d/max(.001,dt))/255,.45,1):0
      const blend=1-exp(-dt*(input?23:18))
      this.run+=(want-this.run)*blend
      if(this.run<.015)this.run=0
      if(input){
        if(this.run<.32)this.travel=mv
        else this.travel+=clamp(delta(this.travel,mv),-dt*29,dt*29)
      }
      // The C++ pose turns the whole figure, five turns per sword ultimate.
      // Steer the feet with travel, but keep its axis in world space. Adding
      // the ordinary turn rate here could actually reverse the blade.
      const spinning=p.weapon==='sword'&&p.ult>0
      const difference=spinning?0:delta(this.angle,facing)
      const velocity=p.dash?26:combat?36:21
      this.angle+=clamp(difference,-velocity*dt,velocity*dt)
      const wind=p.dash?this.angle+PI:input?this.angle+PI+delta(this.angle,mv)*.67:this.angle+PI
      this.wind+=delta(this.wind,wind)*(1-exp(-dt*(p.dash?21:9)))
      const leash=delta(this.angle+PI,this.wind)
      this.wind=this.angle+PI+clamp(leash,-1.61,1.61)
      this.roll+=(clamp(difference,-1,1)-this.roll)*(1-exp(-dt*17))
      const dash=p.dash>0?smooth((.184-p.dash)/.051)*smooth(p.dash/.061):0
      const ult=spinning?(2.001-p.ult)/2:0
      const special=!ult&&p.novaPose?smooth((.426-p.novaPose)/.10)*smooth(p.novaPose/.181):0
      const flinch=smooth(p.flash/.145)
      const still=state==='ready'&&!sw&&!p.dash
      const quality=scale>=1.22?3:scale<.78?1.5:2
      const kind=p.weapon==='sword'?0:p.weapon==='bow'?1:2
      // The body idles at a slower animation cadence than active combat.
      if(still&&this.ready&&this.kind===kind&&clock-this.frame<(reduced?.23:1/30-.001)&&quality===this.quality)return
      this.kind=kind
      this.frame=clock
      const stance=[reduced&&still?.45:clock,this.angle,this.gait,this.run,this.travel,
        kind,sw?sw.index+1:0,sw?sw.age/sw.duration:0,dash,special,ult,flinch,this.roll,0,reduced?1:0,this.wind,
        awake?0:dt,g?.legacy?.forge?1:0,p.counter>0?1:0,0,0]
      this.controls.set(stance)
      if(this.atlas&&!this.atlas.lost){
        try{
          const n=1+this.lineup.update(g)
          const samples=n>12?min(2,quality):quality
          this.atlas.begin(n,samples)
          if(!this.atlas.submit(this))throw Error('Hero left the mesh atlas')
          this.joints.set(this.out)
          this.lineup.render(g,this,clock,dt,reduced,ratio,extent)
          this.atlas.finish()
          this.quality=quality
          this.ready=true
          return
        }catch(error){
          console.warn('Switching to software drawing.',error)
          // The last submit may have overwritten the entire parameter block
          // with a monster. Re-evaluate the hero once, at the same instant.
          this.controls.set(stance)
          this.controls[16]=0
          this.atlas=null
        }
      }
      this.atlas=null
      this.core.render(quality)
      this.joints.set(this.out)
      const ptr=this.core.resolve()
      if(!this.data||this.quality!==quality){
        this.quality=quality
        const w=152*quality,h=Math.floor(141*quality)
        this.drawing.width=w
        this.drawing.height=h
        this.data=new ImageData(new Uint8ClampedArray(this.core.memory.buffer,ptr,w*h*4),w,h)
      }
      this.ctx.putImageData(this.data,0,0)
      this.castContext.putImageData(this.umbra,0,0)
      this.ready=true
    }
    echo(dash){
      const img=this.silhouettes[this.cursor++%this.silhouettes.length]
      const c=img.getContext('2d')
      c.globalCompositeOperation='copy'
      if(this.atlas)this.atlas.draw(c,this,0,0,img.width,img.height)
      else c.drawImage(this.drawing,0,0,img.width,img.height)
      c.globalCompositeOperation='source-atop'
      c.fillStyle=dash?'#25fee5ad':'#ff5307a3'
      c.fillRect(0,0,img.width,img.height)
      return img
    }
    remains(id,k,ratio){
      if(!this.atlas)return null
      const model=this.lineup.actors.find(m=>m.actor.id===id)
      if(!model||!this.monster(model.actor))return null
      const e=model.actor
      const img=canvas(228,212)
      const c=img.getContext('2d')
      this.atlas.draw(c,e,0,0,228,212)
      c.globalCompositeOperation='source-atop'
      c.fillStyle='#1b0a16b8'
      c.fillRect(0,0,228,212)
      return {img,side:e.face,scale:k*(e.elite?1.19:1)*scope.Tartarus.types[e.type].h/model.h,ratio}
    }
    monster(e){
      return this.atlas?.frames.has(e)&&this.lineup.cache.get(e)
    }
    // Paint only the part of the protagonist actually hidden by foreground
    // bodies. A gold key line at the overlap leaves the rest of the monster,
    // its weapon and its impact readable. These three small targets are reused.
    sight(c,p,blocks,k,ratio){
      if(!this.atlas||!blocks.length)return
      const coverage=this.occluders.getContext('2d')
      coverage.clearRect(0,0,304,282)
      for(const {e,m} of blocks){
        const s=scope.Tartarus.types[e.type].h*(e.elite?1.19:1)/m.h
        const x=(e.x-p.x)/(ratio*k)
        const y=(e.y-p.y-(m.lift||0))/k
        this.atlas.draw(coverage,e,152+x-152*s,211+y-211*s,304*s,282*s)
      }
      const h=this.halo.getContext('2d')
      h.globalCompositeOperation='copy'
      this.atlas.draw(h,this,0,0,304,282)
      h.globalCompositeOperation='source-in'
      h.fillStyle=p.dash?'#6ffff3':'#ffd57c'
      h.fillRect(0,0,304,282)
      const a=this.outline.getContext('2d')
      a.clearRect(0,0,304,282)
      for(const [x,y] of [[-2,0],[0,-2],[2,0],[0,2]])a.drawImage(this.halo,x,y)
      a.globalCompositeOperation='destination-out'
      a.drawImage(this.halo,0,0)
      a.globalCompositeOperation='source-over'
      this.draw(a,152,211,1,1,p.flash*3.4)
      a.globalCompositeOperation='destination-in'
      a.drawImage(this.occluders,0,0)
      a.globalCompositeOperation='source-over'
      c.save()
      c.globalAlpha=.88
      c.drawImage(this.outline,p.x-152*k*ratio,p.y-211*k,304*k*ratio,282*k)
      c.restore()
    }
    shadow(c,x,y,k,h,key=this){
      c.save()
      c.translate(x,y)
      c.scale(k,h)
      c.globalAlpha*=.39
      if(this.atlas)this.atlas.shadow(c,key)
      else c.drawImage(this.cast,-152,-118,304,212)
      c.restore()
    }
    draw(c,x,y,k,h,hit=0,key=this,shade){
      c.save()
      c.translate(x,y);c.scale(k,h)
      if(this.atlas)this.atlas.draw(c,key)
      else c.drawImage(this.drawing,-152,-211,304,282)
      if(hit>.001){
        const tint=this.mask.getContext('2d')
        tint.globalCompositeOperation='copy'
        if(this.atlas)this.atlas.draw(tint,key,0,0,304,282)
        else tint.drawImage(this.drawing,0,0,304,282)
        tint.globalCompositeOperation='source-in'
        tint.fillStyle=shade||'#fff5d9'
        tint.fillRect(0,0,304,282)
        c.globalAlpha*=min(hit,.68)
        c.drawImage(this.mask,-152,-211,304,282)
      }
      c.restore()
    }
  }
})(window)
