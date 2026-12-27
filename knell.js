// An in-world end to the duel. This layer only observes the last poses.
// It runs inside the existing 1.7s clear interval. No score or fight time elapses.
;(function(scope){
  'use strict'
  const {cos,sin,min,max,PI,hypot,pow}=Math
  const {clamp,constrain,TAU,Z,types,makeRandom}=scope.Tartarus
  function step(x,l,h){const a=clamp((x-l)/(h-l),0,1);return a*a*(3-2*a)}
  function shape(c,fill,...xy){
    c.beginPath();c.moveTo(xy[0],xy[1])
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
    c.closePath();c.fillStyle=fill;c.fill()
  }
  function stroke(c,r,a,b,color,width){
    c.strokeStyle=color;c.lineWidth=width
    c.beginPath();c.arc(0,0,r,a,b);c.stroke()
  }
  const sun='#ffe4a0',rim='#ffb145',black='#080308'
  // The room never pans outside its painted edges, even at a corner kill.
  function frame(x,y,px,py,time){
    const dolly=step(time,0,.64)*.42+step(time,.24,1.68)*.19
    const scale=max(1,min(1+dolly,1560/(abs(x-px)+437),854/(abs(y-py)+371)))
    const a=step(time,0,.54)
    // Interpolate the focus on the floor, before the zoom. Interpolating
    // an already scaled offset lets a distant archer slip out on the right.
    const u=800+(x*.68+px*.32-800)*a
    const v=450+(y*.5+py*.5-79-450)*a
    const left=max(1600*(1-scale),140-min(x,px)*scale)
    const right=min(0,1460-max(x,px)*scale)
    const dx=clamp(800-u*scale,left,right)
    const top=max(900*(1-scale),min(0,59-min(y-197,py-144)*scale))
    const bottom=min(0,819-max(y,py)*scale)
    const dy=clamp(450-v*scale,top,bottom)
    return {dx,dy,scale}
  }
  const {abs}=Math
  function paintSeal(c,x,y,t){
    // The receding black sun tears into slivers, each on a fixed track.
    const u=step(t,.1,.585)*(1-step(t,1.17,1.58))
    if(!u)return
    const fade=step(t,.69,1.48)
    const r=103+31*u
    c.save()
    c.translate(x,y)
    c.rotate(.08)
    c.globalAlpha=.87*u
    c.beginPath();c.arc(0,0,r*.937,0,TAU);c.fillStyle='#100508b5';c.fill()
    for(let i=0;i<27;i++){
      c.save()
      c.rotate(TAU*i/27+.22*t)
      const s=10*cos(i*7.6)
      c.translate(0,-(54+40*sin(i*14.3))*fade)
      const a=1.12+cos(i*2.74)*.18
      shape(c,'#f04418',-8,-r+8,2,-r*a-16,8,-r+5,1,-r+14)
      shape(c,i%3===1?'#fff1bd':rim,-8,-r+8,2,-r*a-16,0,-r+4)
      if(i%4===0)shape(c,'#be2b12',-2,-r*a-15,2,-r*a-s-71,2,-r*a-15)
      stroke(c,r,-1.686,-1.466,'#4a1c12',9)
      stroke(c,r-1,-1.68,-1.472,rim,3)
      stroke(c,r*.916,-1.689,-1.469,sun,1.24)
      c.restore()
    }
    c.restore()
  }
  function hit(c,x,y,t,glow){
    if(t<.492||t>1.39)return
    const f=clamp((t-.537)/.74,0,1),ease=1-pow(1-f,2)
    const power=sin(PI*step(t,.492,.818))
    glow(c,x,y,127,82,'#ff9919',power)
    c.save();c.translate(x,y);c.scale(1,Z)
    c.globalAlpha=1-f
    const rng=makeRandom(9342)
    for(let i=0;i<17;i++){
      c.save()
      c.rotate(i*TAU/17)
      const a=rng(),r=(31+78*a)*ease
      c.beginPath()
      c.moveTo(0,0);c.lineTo(r*.54,-5);c.lineTo(r*.61,1);c.lineTo(r,1-4*a)
      c.lineWidth=4.46;c.strokeStyle='#090306';c.stroke()
      c.lineWidth=2.14;c.strokeStyle=i%4?'#fa7c32':'#fff1ae';c.stroke()
      const size=2.4+rng()*4
      shape(c,black,r,-size,r+size*2,-size/3,r+size/3,size)
      shape(c,rim,r,-size,r+size*2,-size/3,r-size,-size*1.4)
      c.restore()
    }
    stroke(c,19+124*ease,0,TAU,'#ffad36',2.72*(1-f))
    stroke(c,13+133*ease,0,TAU,'#fff1bb',1.6*(1-f))
    c.restore()
  }
  class Fall{
    constructor(e,mesh){
      this.t=0;this.mesh=mesh
      this.x=this.atX=e.x;this.y=this.atY=e.y
      this.camera={dx:0,dy:0,scale:1}
      this.k=this.ratio=1
      this.tip=this.heart=this.sight=[e.x,e.y]
    }
    advance(dt,g,k,ratio,motion){
      const p=g.p
      const dx=this.atX-p.x,dy=(this.atY-p.y)/Z
      const d=hypot(dx,dy),t=this.t+=dt
      const slide=step(t,0,.352)*clamp(192-d,18,145)
      this.x=clamp(this.atX+(d?dx/d:1)*slide,190,1410)
      this.y=clamp(this.atY+(d?dy/d:0)*slide*Z,259,776)
      constrain(this,'throne')
      this.moving=motion
      this.camera=frame(this.x,this.y,p.x,p.y,motion?t:0)
      this.k=types.k.h*k/(this.mesh?.h||142)
      this.ratio=ratio
      const point=this.mesh?.joints
      const project=(j,dy)=>point?[this.x+point[j]*this.k*ratio,this.y+point[j+1]*this.k]:[this.x,this.y+dy*k]
      this.tip=project(15,0)
      this.heart=project(18,-87)
      this.sight=project(0,-114)
    }
    aim(c){
      const {dx,dy,scale}=this.camera
      c.translate(dx,dy);c.scale(scale,scale)
    }
    under(c,glow){
      const {t,x,y}=this
      const m=step(t,.05,.74)
      c.save()
      c.globalAlpha=m*.54
      c.fillStyle='#070312';c.fillRect(0,0,1600,900)
      c.restore()
      if(this.moving)paintSeal(c,x,y-this.k*86,t)
      hit(c,this.tip[0],this.tip[1],t,glow)
    }
    draw(c,rig,glow,painted){
      const {x,y,t,k,mesh,ratio}=this
      const live=mesh&&rig?.monster(mesh.actor)
      const shade=step(t,.92,1.41)
      c.save();c.globalAlpha=1-shade
      if(live){
        rig.shadow(c,x,y,k*ratio,k,mesh.actor)
        const flash=.63*(1-step(t,0,.136))+.32*step(t,.95,1.23)
        rig.draw(c,x,y,k*ratio,k,flash,mesh.actor,'#ffaf4c')
      }else painted(x,y,1-shade)
      glow(c,this.heart[0],this.heart[1],84,77,'#ff7008',step(t,.45,1.08)*.91)
      c.restore()
      if(!this.moving)return
      // Loose fragments of gold leaf drift on rising air, with no per-frame noise.
      const rng=makeRandom(281)
      for(let i=0;i<98;i++){
        const a=rng(),z=rng(),x0=(rng()-.5)*151,d=rng()*100
        const life=(t-.465-a*.63)/(.97-.3*z)
        if(life<0||life>1)continue
        const dx=x+x0*ratio*k+23*sin(5.68*life+6*a+z)+d*life*life
        const dy=y-(.22+k)*z*93-life*(121+177*z)
        const length=(3+a*9)*sin(life*PI)
        shape(c,i%7===0?black:i%3===1?'#ff530c':i%4?rim:sun,
          dx-length*.38,dy,dx+length*.44,dy-length,dx+length*.36,dy+length*.36,dx,dy+length*.97)
      }
    }
    caption(c,font,ratio){
      if(!this.moving)return
      const t=this.t
      // Frame the stage only after combat has ended. Keep the winners'
      // feet and the kneeling mask inside the screen on short displays.
      const k=step(t,.03,.29)
      const lock=step(t,.54,.89)
      const h=42*k+12*lock
      c.save()
      c.fillStyle='#070306'
      c.fillRect(0,0,1600,h)
      c.fillRect(0,900-h,1600,h)
      c.globalAlpha=lock
      if(lock){
        const C=this.camera,focus=this.x*C.scale+C.dx
        const x=clamp(800+(800-focus)*.19,657,943)
        // Stamp the verdict over the foreground lip, not across the blow.
        c.translate(x,839)
        const q=clamp(ratio,.72,1.74)*(.92+.08*lock)
        c.scale(q,.92+.08*lock)
        for(const s of [-1,1]){
          c.save();c.scale(s,1)
          shape(c,'#090306',-2,-65,56,-53,78,-37,173,-22,119,-17,327,-6,145,7,57,34,-4,41)
          shape(c,'#85331a',36,12,65,8,212,2,91,2,151,-5,69,-18)
          shape(c,'#cd8d4b',69,5,292,-3,161,2,102,7)
          for(let i=0;i<6;i++){
            const d=72+i*14
            const a=i*.185
            shape(c,i%2===0?rim:sun,d,-5,d+9,-16+7*a,d+21,-22+17*a,d+14,-11+6*a)
          }
          c.restore()
        }
        if(scope.AshEnglish===true)font(c,'King Slain',0,-4,53,sun,900,true,282,1.5)
        else font(c,'弑 王',0,-4,58,sun,900,true)
      }
      c.restore()
    }
  }
  scope.AshFall={Fall,frame}
})(window)
