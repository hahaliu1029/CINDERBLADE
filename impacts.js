/* Two depth layers for fire and debris. Geometry is sampled from a fixed seed
   per event; no part of a mark changes when the contact frame is held. */
;(function(scope){
  'use strict'
  const {min,max,sqrt,PI,sin,cos,pow}=Math
  const {Z,TAU,makeRandom,clamp}=scope.Tartarus
  const ember=['#200514','#ae1012','#ff4204','#ffbc39','#fff4aa']
  const tide=['#041024','#006569','#10dcb4','#87ffdc','#f8ffff']
  const eclipse=['#120b29','#440b82','#ae3bff','#eca3ff','#fff1ff']
  const wrath=['#1c0306','#970817','#ec2513','#ff6421','#ffed93']
  const ease=t=>1-(1-clamp(t,0,1))**3
  const high=i=>i==='nova'||i==='solar'||i==='mine'
  const hues=i=>high(i)?ember:i==='shade'?eclipse:i==='undertow'||i==='soul'?tide:wrath
  function path(c,points,color){
    c.beginPath()
    c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.closePath()
    c.fillStyle=color
    c.fill()
  }
  function ring(c,r,col,w,a=0,b=TAU){
    c.strokeStyle=col
    c.lineWidth=w
    c.beginPath()
    c.arc(0,0,r,a,b)
    c.stroke()
  }
  function burst(c,e,f,front,sheet,glow){
    const {kind,seed,x,y}=e
    const hero=high(kind),hue=hues(kind),water=hue===tide
    const rnd=makeRandom(seed)
    const r=e.r*ease(f*1.64+.17)
    const live=1-f,fade=max(0,1-f*1.16)
    const alpha=clamp(1.42*live,0,1)
    c.save()
    c.translate(x,y)
    if(!front){
      c.save();c.scale(1,Z)
      glow(c,0,0,r*1.32,r*1.32,hue[2],.46*fade)
      c.globalAlpha=.31*fade
      c.fillStyle=hue[0]
      c.beginPath();c.arc(0,0,r*.92,0,TAU);c.fill()
      c.globalAlpha=.52*alpha
      ring(c,r*.96,hue[0],r*.18*live)
      if(hero){
        c.save()
        c.globalCompositeOperation='lighter'
        c.globalAlpha=.9*fade
        c.rotate(f*.33)
        c.drawImage(sheet,0,405,438,460,-r*1.22,-r*1.22,r*2.44,r*2.44)
        c.restore()
      }
      c.globalAlpha=.93*fade
      ring(c,r*.89,hue[3],(hero?8:5)*live)
      ring(c,r*.84,hue[2],(hero?5:9)*live)
      ring(c,r*1.05,hue[2],2.6*live)
      c.restore()
    }
    const count=hero?37:23
    for(let i=0;i<count;i++){
      const angle=TAU*(i+1.5*rnd())/count
      const gust=.5+.5*cos(angle*6.5+seed%79)
      const v=cos(angle),w=sin(angle),k=rnd(),power=rnd(),skew=rnd()-.5
      const scatter=rnd(),tip=rnd()
      if(front!==(w>.23))continue
      const base=r*(.72+.13*k+.018*gust)
      const tx=base*v,ty=base*w*Z
      const swell=sin(PI*pow(f,.63+.31*power))
      const ht=e.r*(.06+.42*power)*swell*(front?.46:1)*(.35+.98*gust)
      const swing=ht*(v*.45+skew*.81)+e.r*v*(.19*k-.04)*swell
      const len=max(1,e.r*(.017+.069*tip)*sqrt(live)*(.68+gust*.52))
      const hat=ht*(.66+.52*tip)
      c.save()
      c.translate(tx,ty)
      c.globalAlpha=alpha*(front?.66:.9)*(.55+.51*gust)
      // The silhouette bends twice, leaving an unlit notch and a bright, broken core.
      const j=skew>.0?1:-1
      c.scale(j,1)
      const lean=swing*j+len*.75*sin(f*PI*2.6+angle*3.73)
      const a=len,dx=lean,dy=-hat
      path(c,[-1.46*a,0,dx*.29-a,dy*.37,dx*.36-a*.16,dy*.32,dx*.49-a,dy*.76,dx*.6,dy*.56,
        dx+1,dy,dx*.67+a,dy*.39,dx*.53+a*.42,dy*.38,a*1.24,2,a*.15,5],hue[1])
      path(c,[-a,0,dx*.24-a*.71,dy*.32,dx*.48,dy*.42,dx*.52-a*.63,dy*.72,
        dx*.61,dy*.59,dx,dy,dx*.72+a*.42,dy*.52,a,1,0,4],hue[2])
      path(c,[-a*.61,0,dx*.29-a*.24,dy*.25,dx*.28+a*.21,dy*.27,
        dx*.73,dy*.77,dx*.55+a*.16,dy*.31,a*.42,-1],hue[3])
      path(c,[-a*.3,0,dx*.38,dy*.37,a*.18,0],hue[4])
      c.restore()
      c.save()
      c.globalAlpha=alpha*live
      c.scale(1,Z);c.rotate(angle)
      ring(c,base-4,hue[4],1.64+1.28*k,-.13,.041+.23*tip)
      if(i%2===0){
        const line=e.r*(.014+.037*scatter)*live
        path(c,[base+28,-line,base+24+f*e.r*(.21+.18*power),line*.1,base+47,line*.6,base+16,0],i%4?hue[3]:hue[1])
      }
      c.restore()
      if(!water&&i%3===0){
        const edge=e.r*(.83+.56*f)
        const px=v*edge,py=w*edge*Z-e.r*swell*(front?.19:.45)*scatter
        c.save();c.translate(px,py);c.rotate(angle+5*skew*f)
        c.globalAlpha=alpha
        path(c,[-len*.7,0,-len*.61,-len,len*.3,-len*.74,len*.5,len,len*.1,len*.6],hue[0])
        path(c,[-len*.6,-len,len*.3,-len*.74,len*.5,len*.27],hue[3])
        c.restore()
      }
    }
    c.restore()
  }

  // Fired clay. Each piece has one trajectory shared by its shadow, its rim
  // glint and the dark cooled fragment that stays on the floor.
  function clay(c,e,f,ground){
    const rnd=makeRandom(e.seed)
    const hue=e.kind==='green'?['#0a271a','#247248','#88ffb6']:e.kind==='gold'?['#391008','#cd7717','#ffd44c']:['#280710','#ba2413','#ffc25e']
    c.save()
    for(let j=0;j<12;j++){
      const a=rnd()*TAU,r=11+51*rnd(),spin=(rnd()-.5)*11,toss=32+52*rnd(),w=3+7*rnd()
      const flight=f/(.61+.18*rnd())
      const travel=ease(min(1,flight*.72))+.14*clamp(flight-1,0,1)
      const px=e.x+cos(a)*r*travel,py=e.y+sin(a)*r*travel*Z
      const h=flight<1?41*(1-flight)+4*toss*flight*(1-flight):
        8*max(0,sin(PI*clamp((flight-1)*4,0,1)))
      if(ground){
        c.globalAlpha=.47
        c.fillStyle='#10090d'
        c.beginPath();c.ellipse(px,py,w,3,a*.1,0,TAU);c.fill()
      }
      if(ground!==(h<1))continue
      c.save()
      c.translate(px,py-h);c.rotate(a+spin*min(1.16,flight))
      c.scale(1,ground?.46:1)
      c.globalAlpha=ground?.76:1
      path(c,[-w*.9,-w*.73,w*.29,-w,w*.86,w*.43,-w*.21,w*.88,-w,w*.18],hue[0])
      path(c,[-w*.91,-w*.73,w*.29,-w,w*.72,w*.19,-w*.53,-w*.04],ground?'#5d3123':hue[1])
      path(c,[-w*.91,-w*.73,w*.29,-w,w*.31,-w*.67,-w*.46,-w*.54],ground?'#bd7637':hue[2])
      c.restore()
    }
    c.restore()
  }
  // Keep a short printed silhouette from the last live pose, fractured
  // along a single oblique. Both halves keep their original shape.
  function ash(c,e,f){
    if(!e.remains||f>.76)return
    const g=e.remains,u=f/.76
    const glow=e.type==='s'||e.type==='m'?tide:e.type==='g'?eclipse:ember
    c.save()
    c.translate(e.x,e.y)
    c.scale(g.scale*g.ratio,g.scale)
    c.globalAlpha=.83*pow(1-u,1.27)
    const side=g.side
    for(const half of [-1,1]){
      const dx=half*(2+20*u)*side
      const lift=half>0?12*u:74*u*u-25*sin(PI*u)
      c.save()
      c.translate(dx,lift)
      c.rotate(half*side*u*.29)
      c.beginPath()
      c.moveTo(-158,-62-70*side)
      c.lineTo(158,-62+70*side)
      c.lineTo(158,-62+300*half)
      c.lineTo(-158,-62+300*half)
      c.closePath();c.clip()
      c.drawImage(g.img,-152,-211,304,282)
      c.restore()
    }
    c.save()
    c.globalCompositeOperation='lighter'
    const q=102+114*u,b=6*(1-u)
    path(c,[-q,-62-q*.45*side,6,-62-b,q,-62+q*.45*side,0,-62+b],glow[3])
    path(c,[-q*.87,-62-q*.39*side,6,-62-b*.37,q*.81,-62+q*.36*side,0,-62+b*.41],glow[4])
    c.restore();c.restore()
  }
  // The blade trail follows the actual two grip and tip points of the rig.
  // Short marks are independent, so an interrupted chain cannot bridge a dash.
  // Jade is the window to answer a dodge. The filled edge measures actual
  // simulation time (including any slow motion), the inner arrow is aim.
  function response(c,p,t,k,motion){
    if(p.counter<=0)return
    const wait=clamp(p.counter/1.65,0,1)
    const grow=ease((1-wait)*11)
    const r=(74+16*(1-grow))*k
    c.save()
    c.translate(p.x,p.y)
    c.scale(1,.417)
    c.globalAlpha=min(1,wait*15)
    c.beginPath();c.arc(0,0,r+4,0,TAU)
    c.fillStyle='#033e3b50';c.fill()
    ring(c,r,'#100713',12)
    ring(c,r,'#15857e',8)
    const start=-PI*.5,last=start+TAU*wait
    ring(c,r,'#21f2e0',7,start,last)
    ring(c,r+4,'#e3fff6',2.51,start,last)
    ring(c,r-10,'#35a69e',2.3)
    c.save()
    c.rotate(last)
    path(c,[r-10,0,r,-11,r+13,0,r,9],'#fff9b5')
    c.restore()
    c.save()
    c.rotate(p.bearing)
    path(c,[r+2,-18,r+31,0,r+2,18,r+12,0],'#f8ffdb')
    path(c,[r-4,-12,r+13,0,r-4,12,r+2,0],'#28fcd0')
    c.restore()
    for(let i=0;i<12;i++){
      c.rotate(PI/6)
      path(c,[r-15,0,r-5,-4,r-6,4],'#3ef5d9')
    }
    c.restore()
    if(!motion)return
    c.save()
    c.globalCompositeOperation='lighter'
    c.translate(p.x,p.y)
    c.globalAlpha=min(.87,wait*9)
    for(let i=0;i<9;i++){
      const v=(t*1.26+i*.73)%1,arc=i*2.17+t*.79
      const x=r*cos(arc),y=.42*r*sin(arc)-47*v
      const sz=sin(PI*v)*2.86
      path(c,[x-sz,y,x+sz,y-sz*5,x+sz,y,x-sz,y+sz*2],i%2?'#51ffd8':'#fff6ba')
    }
    c.restore()
  }
  function retort(c,e,f){
    const blade=e.weapon==='sword',u=1-f
    const far=(blade?175:228)*ease(f*1.53)
    const distance=far*(.1+.9*f*f)
    c.save()
    c.translate(e.x,e.y-52)
    c.scale(1,Z)
    c.rotate(e.a)
    c.globalAlpha=min(1,u*2.88)
    for(const sign of [-1,1]){
      const y=sign*(blade?50:27)*(1-.29*f)
      const peak=far+(sign>0?18:34)
      const a=distance-37*u
      path(c,[a,y*1.19,peak*.68,y*.55,peak,y*.63,a+22,y*.39],tide[1])
      path(c,[a,y*1.19,peak,y*.63,a+28,y*.76],tide[2])
      path(c,[a+39,y*.99,peak,y*.63,peak*.8,y*.81],tide[4])
    }
    if(!blade)path(c,[distance,0,far*.72,-8*u,far+25,0,far*.72,8*u],tide[3])
    c.restore()
  }
  // The sword turns five times over eight damage ticks. A single moving
  // brush follows the weapon, so a tick strengthens the flame without
  // replacing the entire silhouette with another at an unrelated angle.
  class FireWheel{
    constructor(){this.life=0}
    step(p,rig,k,ratio,dt,motion){
      if(p.weapon!=='sword'||!p.ult){
        if(this.life>0){
          this.life=max(0,this.life-dt/.18)
          this.turn+=dt*11
          this.age+=dt
          this.power*=Math.exp(-dt*14)
        }
        return
      }
      // When the browser cannot run the mesh, keep the sprite effect
      // anchored to the cast. Reversing travel must not flip a whole arc.
      if(this.life!==1||2-p.ult<this.age)this.start=p.bearing
      this.age=2-p.ult
      this.life=1
      this.power=motion?.5+.5*cos(this.age*TAU*4):.25
      this.x=p.x;this.y=p.y-58*k
      // Undo the rig's orthographic elevation (screen Y, camera depth)
      // to recover the sword's bearing in the actual ground plane.
      const j=rig?.joints
      const a=j?Math.atan2(.548*j[16]+.83647*j[17],j[15]):this.start+this.age*TAU*2.5
      this.turn=a
      this.tx=j?j[15]*k*ratio:109*k*ratio*cos(a)
      this.ty=j?(j[16]+58)*k:112*Z*k*sin(a)
      this.motion=motion
    }
    draw(c,brush,glow,spark){
      if(!this.life)return
      const t=this.age,U=this.power,q=this.turn
      const ink=this.life*(.54+.46*ease(t/.061))*(this.motion?1:.73)
      const r=232+14*U+14*(1-this.life)
      c.save()
      c.translate(this.x,this.y)
      c.scale(1,Z)
      // Dark red underpaint and broken warm edges. Counter-rotation is
      // slow enough for individual marks in the atlas to remain legible.
      c.save()
      c.rotate(t*3.1)
      c.globalCompositeOperation='lighter'
      c.globalAlpha=ink*(.54+.16*U)
      c.drawImage(brush,440,0,438,404,-r*1.315,-r*1.28,r*2.63,r*2.56)
      c.restore()
      c.save()
      c.rotate(q)
      const crescent=(offset,angle,radius,width,fill)=>{
        const n=32
        c.beginPath()
        for(let i=0;i<=n;i++){
          const f=i/n,a=offset-angle*(1-f)
          const tooth=sin(f*PI)
          const length=radius*(.92+.08*f)+tooth*(width*.37+5*sin(13*f+t*6.2)+2.3*sin(31*f-t*4))
          c.lineTo(cos(a)*length,sin(a)*length)
        }
        for(let i=n;i>=0;i--){
          const f=i/n,a=offset-angle*(1-f)
          const length=radius*(.92+.08*f)-width*sin(f*PI)*(.31+.73*f+.24*sin(f*29-t*5.3))
          c.lineTo(cos(a)*length,sin(a)*length)
        }
        c.closePath()
        c.fillStyle=fill;c.fill()
      }
      const w=21+9*U
      c.globalAlpha=ink*.62
      crescent(.29,4.71,r+6,w*1.31,'#a60b18d2')
      crescent(.27,4.5,r+8,w,'#ff4102')
      crescent(.22,4.22,r+12,w*.47,'#ffca40')
      crescent(.21,3.25,r+14,w*.26,'#fff8da')
      crescent(.34,1.87,r+25,3.6,'#fffaad')
      crescent(-.68,2.85,r-35,4.5,'#ff9a31')
      crescent(-3,2.79,r-8,12,'#ff7614')
      crescent(-3.11,2.46,r-6,4.5,'#fff4a4')
      if(this.motion){
        for(let i=0;i<29;i++){
          const a=i*2.4, d=r+16+(1+sin(6*t+i))*22
          const x=cos(a)*d,y=sin(a)*d,dx=sin(a),dy=-cos(a)
          const s=i%7+2
          path(c,[x,y,x+dx*s,y+dy*s,x*(1+2.3/d)+dx*s*2.9,y*(1+2.3/d)+dy*s*2.9,x*(1+3.7/d)+dx*s,y*(1+3.7/d)+dy*s],i%3?'#ff5314':'#ffde7a')
        }
      }
      c.restore()
      // On release the residual arc dissipates, but the blade no
      // longer follows its old vector. Drop the connector first.
      if(this.life<1){c.restore();return}
      const x=this.tx,y=this.ty/Z
      const v=cos(q),h=sin(q)
      const flutter=sin(t*21),flame=cos(34*t)
      // Work in a rotating local frame. Only the loose ends move in
      // the slipstream, the root remains pinned to the projected tip.
      c.rotate(q)
      const wX=x*v+y*h,wY=-x*h+y*v
      c.translate(wX,wY)
      const length=max(49,r-wX),s=length/133
      c.scale(s,s)
      const tip=ink*min(1,(this.life-.72)/.28)
      c.globalAlpha=tip*.68
      const lick=(x,y,len,curl,w,shade)=>{
        const d=x+len,t=y+curl
        c.beginPath()
        c.moveTo(x,y)
        c.bezierCurveTo(x+.4*len,y+w*.63,d+.04*len,t*.07+w*.18,d,t)
        c.bezierCurveTo(x+.7*len,y-w*.67+curl*.37,x+.35*len,y-w*.21,x,y)
        c.fillStyle=shade
        c.fill()
      }
      lick(-14,-2,141,-43+7*flame,49,'#7a0b0d')
      lick(-12,1,147,-52+6*flutter,44,'#ff3907')
      lick(17,-6,76,-51-9*flame,16,'#ff4904')
      lick(-2,1,148,-33+13*flutter,32,'#ff9215')
      c.globalCompositeOperation='lighter'
      c.save()
      c.translate(63,-16)
      c.rotate(-PI*.5+flutter*.051)
      c.globalAlpha=tip*.81
      c.drawImage(brush,0,0,437,404,-55,-94,69,196)
      c.restore()
      glow(c,43,-4,87,46,'#ff3600',.51)
      c.globalAlpha=tip*.71
      lick(13,1,91,-39+7*flame,18,'#ffb729')
      lick(-7,1,132,-17+9*flutter,12,'#ffef88')
      lick(96,-7,49,-44+9*flame,4,'#fffaab')
      lick(2,6,76,-9+7*flutter,7,'#ff9c19')
      lick(24,-11,40,-34-7*flame,5,'#ffac21')
      spark(c,0,0,17+6*U,'#ffdb69',-.17)
      c.restore()
    }
  }

  class BladeTrail{
    constructor(){this.clear()}
    clear(){this.strokes=[];this.prev=null}
    step(p,rig,k,ratio,time,motion){
      this.strokes=this.strokes.filter(s=>time-s.time<.084)
      if(!rig||!motion||p.weapon!=='sword'||(!p.swing&&!p.ult)||p.dash){
        this.prev=null;return
      }
      const f=p.swing?p.swing.age/p.swing.duration:.3
      const j=rig.joints
      const x=p.x+j[3]*k*ratio,y=p.y+j[4]*k
      const tx=p.x+j[15]*k*ratio,ty=p.y+j[16]*k
      const mark={swing:p.swing,x:x*.82+tx*.18,y:y*.82+ty*.18,tx,ty,time}
      const prev=this.prev
      if(prev&&prev.swing===mark.swing&&f>.095&&f<(p.swing?.index===2?.83:.48)){
        const d=Math.hypot(mark.tx-prev.tx,mark.ty-prev.ty)
        if(d>7&&d<131)this.strokes.push({...mark,prev})
      }
      this.prev=mark
    }
    draw(c,time){
      if(!this.strokes.length)return
      c.save()
      c.globalCompositeOperation='lighter'
      for(const b of this.strokes){
        const a=b.prev,u=clamp(1-(time-b.time)/.084,0,1)
        c.globalAlpha=.24*u
        path(c,[a.x,a.y,a.tx,a.ty,b.tx,b.ty,b.x,b.y],'#ff710a')
        c.globalAlpha=.42*u
        path(c,[a.tx,a.ty,b.tx,b.ty,b.tx*.71+b.x*.29,b.ty*.71+b.y*.29,
          a.tx*.91+a.x*.09,a.ty*.91+a.y*.09],'#ffb237')
        c.globalAlpha=.72*u
        c.beginPath();c.moveTo(a.tx,a.ty);c.lineTo(b.tx,b.ty)
        c.lineWidth=1.38+u*1.8;c.strokeStyle='#fff3bf';c.stroke()
      }
      c.restore()
    }
  }
  scope.AshImpacts={burst,clay,ash,BladeTrail,FireWheel,response,retort}
})(window)
