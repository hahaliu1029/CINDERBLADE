/* A stretched strand of hammered iron. The floor between its two rails is
   dangerous. One world-to-floor transform is shared by the line, both
   countdown edges and the broken links. */
;(function(scope){
  'use strict'
  const {Z,clamp,makeRandom}=scope.Tartarus
  const {PI,abs,max,min,sin,cos}=Math
  const black='#15060c',pearl='#fff2bd',gold='#ffaf2b',hot='#ff4310',ruby='#f0162e'
  function polygon(c,col,...p){
    c.beginPath();c.moveTo(p[0],p[1])
    for(let j=2;j<p.length;j+=2)c.lineTo(p[j],p[j+1])
    c.closePath()
    if(col){c.fillStyle=col;c.fill()}
  }
  function dash(c,x,y,r,h,col){
    c.fillStyle=col;c.fillRect(x,y-h*.5,r,h)
  }
  function pin(c,x,y,w,h,col){
    polygon(c,col,x-w,y,x,y+h,x+w,y,x,y-h)
  }
  // An eye link and an edge link alternate along one pitch.
  const links=[]
  function link(i){
    if(links[i])return links[i]
    const plate=document.createElement('canvas')
    plate.width=128;plate.height=76
    const c=plate.getContext('2d')
    c.translate(64,38);c.scale(3,(i%2?1.46:3))
    const red=i<2
    polygon(c,black,-18,-1,-10,-11,12,-11,19,-1,18,4,12,11,-11,11,-18,4)
    polygon(c,red?'#8a0a14':'#865815',-16,0,-9,-9,10,-9,17,-1,16,4,10,9,-10,9,-16,3)
    polygon(c,red?hot:gold,-16,0,-9,-9,10,-9,15,-2,2,-5,-7,-4,-14,3)
    polygon(c,red?'#ffc645':pearl,-15,-1,-8,-9,12,-9,-5,-6)
    polygon(c,red?hot:gold,16,3,11,9,-8,9,11,6)
    dash(c,5,-8.5,5,1.35,pearl)
    polygon(c,red?'#ed270d':'#d88818',-4,8,10,4,16,0,11,8)
    if(i%2)dash(c,-9,-1,18,2.1,red?'#ffcf62':pearl)
    else{
      c.globalCompositeOperation='destination-out'
      polygon(c,black,-9,0,-6,-3.8,7,-3.8,10,0,7,3.8,-6,3.8)
    }
    links[i]=plate
    return plate
  }
  function map(c,g,f){
    const art=g.stage.art
    const side=art==='arena'?67:79,rear=art==='throne'?248:241
    c.save()
    polygon(c,null,side,rear,1600-side,rear,1512,415,1551,579,1296,850,305,850,49,579,88,415)
    c.clip()
    c.translate(f.x,f.y)
    c.scale(1,Z)
    c.rotate(Math.atan2(f.dy,f.dx))
  }
  function warn(c,g,motion){
    const f=g.fetter
    const {w}=f,age=f.duration-f.life,u=clamp(age/f.duration,0,1)
    const h=clamp(1-f.life/.25,0,1)
    const rise=min(1,.48+age*6)
    const tone=f.echo?'#ff6d12':ruby
    const ink=f.echo?'#ff730c':'#ff1836'
    map(c,g,f)
    c.globalAlpha=rise
    dash(c,-1800,0,3600,w*2,f.echo?'#d43d0048':'#ff0a2331')
    dash(c,-1800,0,3600,w*1.78,'#18021145')
    // The bright edge travels *inwards*. The true bounds never shrink.
    for(const side of [-1,1]){
      c.save()
      c.scale(1,side)
      const rail=w*(1-u)
      dash(c,-1800,w,3600,7,black)
      dash(c,-1800,w,3600,3.5,tone)
      dash(c,-1800,w-7,3600,1.4,hot)
      dash(c,-1800,(rail+w)*.5,3600,w-rail,ink+'3d')
      dash(c,-1800,rail,3600,1.68+2.34*h,pearl)
      for(let j=-12;j<=12;j++){
        const x=157*j+side*48
        polygon(c,black,x-14,w+3,x-21,w+10,x+21,w+10,x+14,w+3,x,w-17)
        polygon(c,hot,x-16,w+7,x-6,w+6,x,w-13,x+7,w+6,x+16,w+7)
        polygon(c,h>.6?pearl:gold,x-6,w+4,x,w-12,x+4,w+2,x,w-1)
      }
      c.restore()
    }
    c.globalAlpha=(.84+u*.16)*rise
    dash(c,-1800,4,3600,23,'#21020898')
    dash(c,-1800,0,3600,3,ink)
    for(let i=-67;i<=67;i++){
      const x=i*26
      const y=motion?cos(i*.43+7.6*age)*2.78*(1-u):0
      c.drawImage(link(i&1),x-22,y-14,44,28)
      const v=(Math.abs(i)*.056+(motion?u*2.19:0))%1
      if(v>.864)pin(c,x,y-4.2,19*sin((v-.864)*23),2.08,pearl)
    }
    c.restore()
  }
  function after(c,g,e,motion){
    const f=e.line,t=e.t/e.duration,win=e.name==='sever'
    const col=win?'#20fcbe':hot
    const x0=(e.x-f.x)*f.dx+(e.y-f.y)/Z*f.dy
    map(c,g,f)
    if(!motion){
      c.globalAlpha=(1-t)*.72
      dash(c,-1800,0,3600,win?9:2*f.w,col)
      c.restore()
      return
    }
    c.globalAlpha=Math.pow(1-t,1.68)
    dash(c,-1800,0,3600,f.w*2,col+'72')
    dash(c,-1800,0,3600,f.w*(1-t)*.81,col)
    dash(c,-1800,0,3600,14*(1-t),win?'#dffff9':pearl)
    for(const side of [-1,1])dash(c,-1800,f.w*side,3600,4,col)
    const rnd=makeRandom(591)
    for(let i=-67;i<=67;i++){
      const x=i*26
      const v=t-min(1,abs(x-x0)/964)*.19,s=clamp(v,0,1)
      const side=rnd()>.5?-1:1,turn=rnd()*17-8.5,d=48+rnd()*143
      if(v>.74)continue
      const a=1-s/.74
      if(!win){
        c.globalAlpha=a*a
        const y=side*d*s
        polygon(c,col,x-13,y,x+turn*2,y+side*38*a,x+17,y,x,y-side*64*a)
        continue
      }
      c.save();c.globalAlpha=min(1,a*1.6)
      c.translate(x+(x>x0?1:-1)*s*(118+3*turn),side*d*s-128*s+220*s*s)
      c.rotate(turn*s)
      c.drawImage(link((i&1)+2),-22,-14,44,28)
      pin(c,0,-4,13*(1-s),3.43,pearl)
      c.restore()
    }
    c.restore()
  }
  function riposte(c,e,motion){
    const t=e.t/e.duration
    if(t>.72)return
    c.save();c.translate(e.x,e.y-33)
    const fade=max(0,1-t/.72),rand=makeRandom(20419)
    for(const q of e.targets){
      const x=q.x-e.x,y=q.y-e.y-26,d=Math.hypot(x,y)
      if(d<42)continue
      c.save();c.rotate(Math.atan2(y,x))
      c.globalAlpha=fade*.93
      polygon(c,black,-18,0,d*.45,-16*fade,d+23,0,d*.64,13*fade)
      polygon(c,'#19ffca',0,0,d*.45,-10*fade,d*.64,-4*fade,d+16,0,d*.72,4*fade,d*.62,9*fade)
      polygon(c,'#fdffe4',t*d,-1,d*.5+8,3*fade,d+17,0,d*.82,-2*fade)
      if(motion){
        for(let j=0;j<16;j++){
          const s=rand(),off=(rand()-.5)*120
          const v=off*(.22+t)
          pin(c,d*min(1.12,s+t*.62),v,17*fade,1+rand()*1.72,j%3?'#63ffce':pearl)
        }
      }
      c.restore()
    }
    c.restore()
  }
  scope.Sundering={warn,after,riposte}
})(window)
