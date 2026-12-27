/* Breaking the collar. The two living bodies and all three sockets are
   still posed in the rig. Only the strip of spectral ink between them is 2D. */
;(function(scope){
  'use strict'
  const {sin,cos,max,min,abs,hypot,PI}=Math
  const {clamp,constrain,Z,TAU,types,makeRandom}=scope.Tartarus
  const {Fall,frame}=scope.AshFall
  const gold='#ffd581',aqua='#25f8cb',ice='#d2ffdd',fire='#f96819'
  function s(x,a,b){const f=clamp((x-a)/(b-a),0,1);return f*f*(3-2*f)}
  function blade(c,color,...pt){
    c.beginPath();c.moveTo(pt[0],pt[1])
    for(let i=2;i<pt.length;i+=2)c.lineTo(pt[i],pt[i+1])
    c.closePath();c.fillStyle=color;c.fill()
  }
  function stroke(c,col,w){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
  function arc(c,r,a,b,col,w){
    c.beginPath();c.arc(0,0,r,a,b);stroke(c,col,w)
  }
  function sigil(c,x,y,age,k,ratio){
    const appear=s(age,0,.197),power=appear*(1-s(age,.53,1.29))
    if(!power)return
    c.save()
    c.translate(x,y)
    c.scale(k*ratio,k*Z)
    c.globalAlpha=power
    c.rotate(-.48+.33*age)
    const r=80+37*appear
    arc(c,r-1,0,TAU,'#12070e',12)
    arc(c,r,0,TAU,aqua,3.1)
    arc(c,r-21,0,TAU,'#389795',1.6)
    for(let i=0;i<16;i++){
      c.rotate(TAU/16)
      const d=r+3+sin(i*7.54+age*7)*2.26
      arc(c,r-6,-.03,.28,ice,2.6)
      if(i%4===0)blade(c,ice,r-15,0,d,-11,d+34,0,d,9)
      else blade(c,aqua,r+2,0,d+7,-3,d+13,0,d+7,4)
      c.beginPath()
      c.moveTo(r-9,-7);c.lineTo(r-18,-7);c.lineTo(r-18,8);c.lineTo(r-12,8);c.lineTo(r-12,-1)
      stroke(c,i%4?ice:aqua,1.9)
    }
    c.restore()
  }
  // Quadratic trails have a tapered head and do not grow or rotate in place.
  function wisp(c,a,b,t,index,k,ratio,glow){
    const delay=.56+index*.078,u=clamp((t-delay)/.579,0,1.5)
    if(u<=0||u>=1.5)return
    const from=max(0,(u-.5)),to=min(1,u),dx=b.x-a.x,dy=b.y-a.y
    const x0=(a.x+b.x)*.5+(index-1)*109*ratio*k
    const y0=min(a.y,b.y)-(69+index*39+min(45,abs(dx)*.1))*k
    function at(f){
      const o=f*(1-f)
      return [a.x+dx*f*f+2*o*(x0-a.x),a.y+dy*f*f+2*o*(y0-a.y)]
    }
    c.save()
    c.globalCompositeOperation='lighter'
    c.globalAlpha=(1-s(u,1,1.5))*.91
    for(const side of [1,-1]){
      c.beginPath()
      const [x,y]=at(from)
      c.moveTo(x,y)
      for(let i=1;i<=19;i++){
        const f=from+(to-from)*i/19
        const [x,y]=at(f)
        c.lineTo(x+sin(i*.18)*side*(1-i/19)*5.8*k*ratio,y+sin(i*.18)*side*(1-i/19)*4.6*k)
      }
      stroke(c,index===1?gold:aqua,side===1?3.7:1.74)
    }
    const [x,y]=at(to)
    glow(c,x,y,33*ratio*k,31*k,index===1?fire:aqua,.8)
    blade(c,ice,x-3*ratio,y,x,y-15*k,x+3*ratio,y,x,y+15*k)
    c.restore()
  }
  class Oath extends Fall{
    constructor(e,mesh){
      super(e,mesh)
      this.oath=true
      this.air=mesh?.lift||0
      this.sockets=[]
    }
    advance(dt,g,k,ratio,motion){
      const pet=this.pet=g.companion
      const t=this.t=pet?.bond?.t??this.t+dt
      const p=g.p,site=pet?.bond?.site
      const shift=s(t,0,.408)
      this.x=this.atX+shift*((site?.x??this.atX)-this.atX)
      this.y=this.atY+shift*((site?.y??this.atY)-this.atY)
      constrain(this,'kennel')
      this.velvet=this.y-this.air*(1-s(t,0,.225))
      this.moving=motion;this.k=k;this.ratio=ratio
      this.scale=types.h.h*k/(this.mesh?.h||123)
      // Hand off framing from the old collar to the familiar at the hero's feet.
      const next=g.returnPoint||p,v=s(t,.702,1.638)
      const followX=this.x+(next.x-this.x)*v,followY=this.y+(next.y-this.y)*v
      this.camera=frame(followX,followY,p.x,p.y,motion?t:0)
      const q=this.mesh?.joints
      if(!this.collar||t<=.619){
        const point=(j,dx,dy)=>q?{x:this.x+q[j]*this.scale*ratio,y:this.velvet+q[j+1]*this.scale}:
          {x:this.x+dx*k*ratio,y:this.velvet+dy*k}
        this.collar=point(33,0,-91)
        this.sockets=[point(18,-43,-93),point(21,0,-135),point(24,43,-93)]
      }
    }
    under(c,glow){
      const {t,k,ratio,pet,x,y}=this
      const u=s(t,.053,.496),v=s(t,.42,.826)
      c.save()
      c.globalAlpha=.53*u
      c.fillStyle='#03040a';c.fillRect(0,0,1600,900)
      c.restore()
      if(!this.moving)return
      glow(c,x,y-53*k,330*k*ratio,205*k,fire,(1-v)*u*.66)
      if(t<1.12){
        for(const dir of [-1,1]){
          const from=this.collar
          const to={x:this.atX+dir*672,y:this.atY-317}
          scope.Herald.chain(c,{from,to,seed:3+dir,opacity:s(t,0,.198)},k,ratio,min(.62,t),t-.62)
        }
      }
      if(pet){
        const shade=s(t,.72,1.47)
        glow(c,pet.x,pet.y-36*k,226*k*ratio,184*k,aqua,.39*shade)
        sigil(c,pet.x,pet.y,t-1.225,k,ratio)
      }
    }
    draw(c,rig,glow,painted){
      const {t,mesh,velvet,x,k,ratio,scale,pet,moving}=this
      const live=mesh&&rig?.monster(mesh.actor)
      const shade=s(t,.726,1.087)
      if(shade<1){
        c.save()
        c.globalAlpha=1-shade
        if(live){
          rig.shadow(c,x,this.y,scale*ratio,scale,mesh.actor)
          const hit=.61*(1-s(t,0,.112))+.53*s(t,.62,.856)
          rig.draw(c,x,velvet,scale*ratio,scale,hit,mesh.actor,t<.51?'#fff0bc':'#57fbee')
        }else painted(x,velvet)
        c.restore()
      }
      if(!moving||!pet)return
      const a=this.collar
      const burst=sin(PI*s(t,.52,.91))
      glow(c,a.x,a.y,172*k*ratio,123*k,gold,.85*burst)
      if(t>.5&&t<1.6){
        const rand=makeRandom(4418)
        c.save();c.translate(a.x,a.y);c.scale(k*ratio,k)
        for(let i=0;i<76;i++){
          const v=rand(),phase=(t-.522-v*.234)/(.87-.42*v),angle=rand()*TAU
          const length=4+9*rand(),speed=112+rand()*364
          if(phase<0||phase>1)continue
          const q=s(phase,0,.19)*(1-s(phase,.37,1))
          const x=cos(angle)*speed*phase,y=(sin(angle)*.81-1.08)*speed*phase+phase*phase*331
          c.save()
          c.translate(x,y);c.rotate(angle+phase*(v-.5)*20)
          c.globalAlpha=q
          blade(c,i%4===0?ice:i%3===1?aqua:i%3===2?gold:fire,-length,0,1,-3,length*.6,0,-1,2)
          c.restore()
        }
        c.restore()
        const lift=rig?.monster(pet)?.lift??46*sin(PI*(pet.leap||0)/.32)
        const target={x:pet.x,y:pet.y-44*k-lift}
        this.sockets.forEach((v,i)=>wisp(c,v,target,t,i,k,ratio,glow))
      }
    }
    caption(c,font,ratio){
      if(!this.moving)return
      const t=this.t,h=51*s(t,0,.245),fade=s(t,1.047,1.39)
      c.save()
      c.fillStyle='#070307'
      c.fillRect(0,0,1600,h);c.fillRect(0,900-h,1600,h)
      if(fade){
        c.translate(800,835+12*(1-fade))
        c.scale(clamp(ratio,.73,1.78),1)
        c.globalAlpha=fade
        for(const d of [-1,1]){
          c.save();c.scale(d,1)
          blade(c,'#070307',-3,-51,112,-45,226,-4,181,43,-5,66)
          blade(c,'#0b483a',103,24,185,6,153,5,333,-13,218,7,282,4,156,26)
          blade(c,'#3fcda6',142,8,238,-3,182,11)
          for(let i=0;i<3;i++){
            const a=i*14
            blade(c,i===1?ice:aqua,150+a,-4,159+a,-14,184+a,-29,164+a,-10)
          }
          c.restore()
        }
        if(scope.AshEnglish===true)font(c,'Ironfang Joins You',0,-1,40,ice,900,true,348,.6)
        else font(c,'铸牙同行',0,-1,56,ice,900,true)
      }
      c.restore()
    }
  }
  scope.AshOath=Oath
})(window)
