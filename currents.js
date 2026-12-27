// The moving whitecaps have their own short lifetime. The footprint used
// for hit tests stays visible on the stone for the entire spell.
;(function(scope){
  'use strict'
  const {min,sin,cos,PI,atan2,hypot}=Math
  const {Z,TAU,clamp}=scope.Tartarus
  const ease=x=>x*x*(3-2*x)
  const ramp=x=>ease(clamp(x,0,1))
  function tint(c,ink){
    c.closePath()
    c.fillStyle=ink;c.fill()
  }
  function arc(c,r,a,b,ink,w){
    c.beginPath();c.arc(0,0,r,a,b)
    c.lineWidth=w;c.strokeStyle=ink;c.stroke()
  }
  // A curved triangle on the floor, tapering as the current curls inwards.
  function crest(c,r,dr,w,a,turn,ink){
    c.beginPath()
    for(let i=0;i<=9;i++){
      const f=i/9,q=a+turn*f,d=r-dr*f*f
      c.lineTo(cos(q)*d,sin(q)*d)
    }
    for(let i=8;i>=0;i--){
      const f=i/9,q=a+turn*f
      const d=r-dr*f*f-w*(1-f)*(.51+sin(f*PI)*.8+(i===3||i===6?.21:-.06))
      c.lineTo(cos(q)*d,sin(q)*d)
    }
    tint(c,ink)
  }
  function pull(c,s,ink,motion){
    c.save()
    c.translate(s.x,s.y)
    c.scale(1,Z)
    const remain=s.period*(s.count-1)+s.wait,r=s.r
    const enter=ramp(s.age/.172),end=ramp(remain/.24)
    const cycle=motion?s.age:s.age*.18
    c.globalAlpha=min(.84,.34+enter*.5)*(.5+.5*end)
    c.beginPath();c.arc(0,0,r,0,TAU)
    tint(c,'#06282698')
    arc(c,r,0,TAU,'#000e1a',6.25)
    arc(c,r,0,TAU,'#26d3c5',2.75)
    // Distinct coloured quarters and curved directional notches. The fine
    // line around the edge readably holds the radius during the last tick.
    for(let i=0;i<4;i++){
      const a=cycle*.97+i*PI*.5
      arc(c,r-6,a+.04,a+1.34,'#4dfff686',2)
      crest(c,r+5,0,8,a+.52,.91,'#aaffed')
    }
    c.save()
    // Use the authored sea foam as a pigment pass, retaining the colour of
    // the underlying room and the dark ink between the crests.
    const radius=r*1.078*(.82+.18*enter)*(.65+.35*end)
    c.globalCompositeOperation='lighter'
    c.globalAlpha=(.35+.038*sin(cycle*4.81))*enter*end
    c.rotate(cycle*2.25+.17)
    c.drawImage(ink,0,0,627,622,-radius,-radius,2*radius,2*radius)
    c.restore()
    c.globalAlpha=(.4+.6*enter)*(.13+.87*end)
    const belt=r*(.91+.055*cos(cycle*4.1))*(.45+.55*end)
    for(let i=0;i<5;i++){
      const a=i*TAU/5+cycle*3.4,part=.92+.05*sin(i*1.84+cycle*1.35)
      const d=belt*part
      crest(c,d,d*.49,26,a,.93,'#02172299')
      crest(c,d+3,d*.47,15,a+.052,.91,'#00a69fbd')
      crest(c,d+2,d*.31,7,a+.087,.74,'#d1ffe8')
      crest(c,d*.69,d*.67,6,a+.66,1.36,'#59fff1b7')
      if(!motion)continue
      for(let j=0;j<6;j++){
        const v=(cycle*1.48+i*.127+j*.715)%1
        const angle=a+.33+j*1.84+.68*v, w=sin(PI*v)*(.95+(j%4))
        const dist=belt*(1.12+.11*sin(i*16+j*7)-.51*v)
        const x=cos(angle)*dist,y=sin(angle)*dist-w*6
        const dx=-sin(angle)*w,dy=cos(angle)*w
        c.beginPath();c.moveTo(x-dx*3,y-dy*3)
        c.lineTo(x+dy,y-dx);c.lineTo(x+2*dx,y+2*dy);c.lineTo(x-dy,y+dx)
        tint(c,j%3===1?'#4cebee':'#e6ffed')
      }
    }
    c.restore()
  }
  function ripple(c,e,f){
    const r=e.r*(1-f*.94)
    c.save();c.translate(e.x,e.y);c.scale(1,Z)
    c.globalAlpha=(1-f)*.86
    for(let i=0;i<3;i++){
      const a=f*1.8+i*TAU/3
      crest(c,r,4,12*(1-f),a,1.95,'#8bffdd')
      arc(c,r+6,a+.41,a+2,'#d9fffb',2.4)
    }
    c.restore()
  }
  // Align incoming shots with their screen-space velocity. The sharp black
  // rim, warm nose and split tail are reserved entirely for enemy attacks.
  function threat(c,b,offset,glow){
    const fire=b.kind==='fire',moon=b.kind==='moon'
    const col=fire?'#fc3912':moon?'#b32dff':'#ff1653'
    const light=fire?'#ffc93e':moon?'#ff9ce9':'#ff9453'
    const a=b.angle,theta=atan2(Z*sin(a),cos(a))
    const rise=offset?.breath?.208:.36
    const k=offset?1-ramp(b.age/rise):0
    const dx=offset?k*offset.x:0,dy=offset?k*offset.y:0
    const speed=hypot(cos(a),Z*sin(a))
    const long=(fire?71:83)*speed*(.19+.81*ramp(b.age/.166))
    const flare=sin(b.age*14)
    c.save()
    c.translate(b.x,b.y)
    c.beginPath();c.ellipse(0,0,15,6.5,0,0,TAU);tint(c,'#0008')
    c.translate(dx,dy-26)
    glow(c,0,0,57,57,col,.73+.05*flare)
    c.rotate(theta)
    c.beginPath()
    c.moveTo(-long,0);c.lineTo(-long*.62,-1)
    c.lineTo(-long*.8,-8);c.lineTo(-20,-7);c.lineTo(-9,-11)
    c.lineTo(4,0);c.lineTo(-8,10);c.lineTo(-long*.82,6.5);c.lineTo(-long*.71,3)
    tint(c,col+'be')
    c.beginPath();c.moveTo(-long*.88,0);c.lineTo(-9,-5);c.lineTo(7,0);c.lineTo(-6,4)
    tint(c,light)
    // Hostile tips have the same black keyline and ivory leading edge.
    // The ferryman's spell is a barbed red eye, clear even inside cyan foam.
    const eye=!fire&&!moon
    const riseTip=eye?1:ramp((b.age-.063)/.23)
    c.beginPath()
    if(eye){
      c.moveTo(25,0);c.lineTo(3,-19);c.lineTo(-8,-18)
      c.lineTo(-22,0);c.lineTo(-8,18);c.lineTo(3,19);c.closePath()
    }else c.ellipse(0,0,17.6,16.8,0,0,TAU)
    tint(c,'#120818')
    if(riseTip>0){
      c.save()
      c.globalAlpha*=riseTip
      c.beginPath()
      if(eye){
        c.moveTo(-6,-18);c.lineTo(3,-19);c.lineTo(25,0);c.lineTo(3,19);c.lineTo(-6,18)
      }else c.arc(0,0,17.2,-1.98,1.98)
      c.lineJoin='round'
      c.strokeStyle='#0f0308';c.lineWidth=4.88;c.stroke()
      c.strokeStyle=eye?'#ffe892':'#fff9d2';c.lineWidth=eye?2.3:1.78;c.stroke()
      c.restore()
    }
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(8,sign*11)
      c.lineTo(-7,sign*16.6);c.lineTo(-24,sign*14)
      c.lineTo(-24,sign*13);c.lineTo(-11,sign*7)
      tint(c,'#120818')
      c.beginPath();c.moveTo(6,sign*9)
      c.lineTo(-7,sign*14);c.lineTo(-19,sign*12.5);c.lineTo(-6,sign*8)
      tint(c,light)
    }
    c.beginPath();c.ellipse(0,0,14,13.3,0,0,TAU);tint(c,col)
    c.beginPath();c.moveTo(13.5,0);c.lineTo(6,-9);c.lineTo(-7,-11.5)
    c.lineTo(-1,-7);c.lineTo(-19,-4.5);c.lineTo(-9,1)
    c.lineTo(-15,8.5);c.lineTo(-7,7);c.lineTo(-11,11);c.lineTo(7,8)
    tint(c,light)
    if(fire){
      c.beginPath();c.arc(0,0,8.4,0,TAU);tint(c,'#fffaca')
      c.beginPath();c.moveTo(7,0);c.lineTo(1,-5);c.lineTo(-14,0)
      c.lineTo(0,6);tint(c,'#fff')
    }else if(moon){
      c.beginPath();c.arc(0,0,10,0,TAU);tint(c,'#431136')
      c.beginPath();c.arc(0,0,10,-1.82,1.82)
      c.quadraticCurveTo(6,1,-2.5,-9.8);tint(c,'#fffacd')
    }else{
      c.beginPath();c.moveTo(20,0);c.lineTo(0,-15)
      c.lineTo(-17,0);c.lineTo(0,15);tint(c,'#ed1042')
      c.beginPath();c.moveTo(14,0);c.lineTo(0,-9)
      c.lineTo(-13,0);c.lineTo(0,10);tint(c,'#fff9ca')
      c.beginPath();c.ellipse(1,0,3.7,8,0,0,TAU);tint(c,'#200412')
    }
    c.beginPath();c.moveTo(5,-7);c.lineTo(13,-1);c.lineTo(10,-7);c.lineTo(4,-10)
    tint(c,'#fffffa')
    c.restore()
  }
  scope.AshCurrents={pull,ripple,threat}
})(window)
