/* Location-specific animation, drawn below the actors. Coordinates are measured
   in the painted rooms (1671 or 1672 by 941). No simulation/loot RNG is used. */
(function (scope) {
  'use strict'
  const {PI,cos,sin,abs,min,max,floor,hypot}=Math
  const turn=PI*2
  const wave=t=>.5+.5*sin(t)
  const fract=v=>v-floor(v)
  function shape(c,fill,alpha,...xy){
    c.globalAlpha=alpha
    c.fillStyle=fill
    c.beginPath()
    c.moveTo(xy[0],xy[1])
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
    c.closePath();c.fill()
  }

  // Pool gradients on very small, transparent canvases. Their falloff is
  // continuous so slow changes in light don't produce popping rings.
  const lamps=new Map()
  function light(c,x,y,w,h,color,alpha){
    if(!lamps.has(color)){
      const img=document.createElement('canvas')
      img.width=img.height=128
      const ctx=img.getContext('2d')
      const g=ctx.createRadialGradient(64,64,0,64,64,64)
      g.addColorStop(0,color)
      g.addColorStop(.26,color+'ac');g.addColorStop(.58,color+'3c')
      g.addColorStop(1,color+'00')
      ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
      lamps.set(color,img)
    }
    c.globalCompositeOperation='lighter'
    c.globalAlpha=alpha
    c.drawImage(lamps.get(color),x-w,y-h,w*2,h*2)
    c.globalCompositeOperation='source-over'
  }
  function glint(c,x,y,r,t,lightColor='#ffd05c'){
    // A narrow reflection passes over the bevel, not a blinking star.
    const v=max(0,cos(t))**10
    if(v<.008)return
    light(c,x,y,r*2.6,r*1.75,lightColor,.43*v)
    const s=r*(.17+.83*v)
    shape(c,'#fff5cf',v*.98,x-s,y,x-1.2,y-1,x+.1,y-s*.63,x+1.2,y-.7,x+s,y,x+1,y+.9,x-.2,y+s*.69,x-.9,y+1)
  }

  // Each material moves along hand-registered curves. Bake the Catmull-Rom
  // tangents once and look up a fractional position to avoid stepped motion.
  function channel(points){
    const knots=[]
    for(let i=1;i<points.length;i++){
      const p=points[i-2]||points[0],a=points[i-1],b=points[i],q=points[i+1]||b
      const steps=Math.ceil(hypot(b[0]-a[0],b[1]-a[1])/4)
      for(let j=0;j<steps;j++){
        const t=j/steps
        const k=[0,1,2].map(n=>{
          const d1=b[n]-p[n],d2=q[n]-a[n],d=b[n]-a[n]
          return a[n]+t*.5*(d1+t*(6*d-2*d1-d2+t*(d1+d2-4*d)))
        })
        knots.push(k)
      }
    }
    knots.push(points[points.length-1])
    return knots.map(([x,y,w],i)=>{
      const p=knots[i-1]||knots[0],b=knots[i+1]||knots[i]
      const dx=b[0]-p[0],dy=b[1]-p[1],scale=w/(hypot(dx,dy)||1)
      return {x,y,nx:-dy*scale,ny:dx*scale}
    })
  }
  function streak(c,path,head,len,lane,width,color,alpha){
    const n=path.length-1
    c.beginPath()
    for(let i=0;i<20;i++){
      const j=i<=10?i:20-i
      const u=j/10
      const z=max(0,min(n,head-len*u)),k=min(n-1,floor(z)),p=path[k],b=path[k+1],v=z-k
      const l=lane+width*(i<=10?1:-1)*(4*u*(1-u))*(1.34-.77*u)*(.9+.19*sin(14*u+lane*8))
        +.115*sin(8*u+lane*4)
      c.lineTo(p.x+(b.x-p.x)*v+(p.nx+(b.nx-p.nx)*v)*l,
               p.y+(b.y-p.y)*v+(p.ny+(b.ny-p.ny)*v)*l)
    }
    c.closePath();c.globalAlpha=alpha;c.fillStyle=color;c.fill()
  }
  function current(c,path,t,water=false,power=1){
    const n=path.length-1
    const count=max(2,Math.round(n/18))
    // Different speeds in parallel filaments let the hot surface carry
    // slower cooling fragments without sliding the painted cliffs.
    for(let j=0;j<count;j++){
      const w=9+4*sin(j*5.4)
      const d=fract(j/count+t*(water?28:19)/(n+2*w))
      const h=d*(n+2*w),a=sin(PI*d)*power
      const offset=.51*sin(j*4.5+t*.87)
      streak(c,path,h,w*2,offset,.245,water?'#002330':'#c51f04',a*(water?.23:.43))
      streak(c,path,h+.8,w*1.63,offset-.26,.105,water?'#64fffb':'#ff970c',a*.48)
      const f=fract(.3+j/count+t*(water?44:26)/(n+w))
      streak(c,path,f*(n+w),w,-.44*cos(7.3*j+t*.83),.156,water?'#abfffa':'#ffed60',sin(PI*f)*.59*power)
    }
  }
  function spray(c,x,y,t,water=false){
    // Detached droplets rise and fall around the lip under gravity.
    for(let i=0;i<7;i++){
      const v=fract(t*(1.42+.96*wave(i*3.7))+i*.71)
      const px=x+sin(i*14.3)*(5+v*(19+8*sin(i*6.8)))
      const py=y-v*(1-v)*(54+35*cos(i*3.45))
      const w=(.73+.75*wave(i*3.23))*sin(v*PI)
      shape(c,water?'#abfffa':'#ffe692',.88*sin(v*PI),px-w,py,px,py-w*1.7,px+w,py,px,py+w*1.56)
    }
  }

  const rooms=Object.create(null)
  const rivers=[
    [ [63,-8,0],[24,27,10],[74,61,12],[47,86,12],[-14,115,0] ],
    [ [-17,351,0],[44,369,9],[46,398,11],[-12,423,0] ],
    [ [120,416,0],[97,453,13],[33,491,19],[18,520,12],[44,561,12],[23,583,10],[29,613,0] ],
    [ [1599,-4,0],[1607,38,10],[1678,81,2] ],
    [ [1677,254,0],[1636,291,12],[1662,333,13],[1649,359,14],[1605,382,18],[1613,403,11],[1680,422,0] ],
    [ [1548,430,0],[1585,466,11],[1652,496,11],[1662,536,12],[1618,573,9],[1658,602,13],[1646,633,0] ]
  ].map(channel)
  rooms.chamber=(c,t)=>{
    for(let j=0;j<rivers.length;j++)current(c,rivers[j],t+j*3.94,false,j===2||j>=4?1:.64)
    spray(c,73,472,t);spray(c,1616,396,t+1.73)
    for(const side of [-1,1]){
      const f=sin(8.4*t+side)*.023+sin(3.7*t)*.028
      light(c,836+side*297,270,137,35,'#0fded6',.085+f)
      light(c,836+side*736,506,92,126,'#ff3206',.14+f)
    }
  }

  const tides=[
    [ [31,-6,0],[17,21,8],[64,43,7],[116,66,6],[153,109,10],[140,141,0] ],
    [ [-10,155,0],[35,168,12],[92,185,9],[80,213,11],[8,273,9],[-10,315,0] ],
    [ [-16,398,0],[17,423,11],[68,465,12],[32,510,7],[-9,526,0] ],
    [ [19,538,0],[7,580,9],[16,614,9],[-6,677,0] ],
    [ [1506,133,0],[1582,151,10],[1652,186,11],[1607,233,8],[1590,256,0] ],
    [ [1677,306,0],[1645,329,12],[1605,360,13],[1561,407,8],[1567,436,0] ],
    [ [1675,471,0],[1626,505,12],[1599,537,7],[1618,569,11],[1678,592,0] ]
  ].map(channel)
  function reflection(c,x,y,t,warm){
    const color=warm?'#ff7044':'#29dcca'
    light(c,x,y+28,50,77,color,.1+.032*sin(8*t))
    for(let i=0;i<11;i++){
      const a=.27*wave(i*3.4+t*4.7)*(.97-.052*i)
      const px=x+4*sin(i*.79+t*1.9)+9*cos(i*5.3)
      const py=y+i*6+sin(i*2.38+t*3)
      const len=9+7*sin(i*9.2+t*2.8)
      shape(c,warm?'#ff9865':'#78e6e2',a,px-len,py+.5,px-1,py-1,px+len,py-.5,px+1,py+1.7)
    }
  }
  function wake(c,x,y,t){
    // Only the downstream edge catches light as the water rejoins behind
    // a spectral wrist. Break up the contour so it can't read as a target.
    c.save();c.translate(x,y);c.scale(x<830||y<160?1:-1,1)
    for(let i=0;i<2;i++){
      const v=fract(t*.69+i*.5),r=14+22*v
      const dx=6+14*v,dy=2+11*v,waveHeight=sin(v*PI)
      c.fillStyle='#bbfff5';c.globalAlpha=.55*waveHeight
      c.beginPath();c.moveTo(dx-r,dy-4)
      c.bezierCurveTo(dx-r*.6,dy+8,dx+r*.23,dy-4,dx+r,dy+13)
      c.bezierCurveTo(dx+r*.27,dy,dx-r*.67,dy+11,dx-r,dy-4)
      c.fill()
      shape(c,'#66fce7',.5*waveHeight,dx+r*.34,dy+11,dx+r*.74,dy+12,dx+r*.93,dy+16,dx+r*.64,dy+13)
    }
    c.restore()
  }
  rooms.port=(c,t)=>{
    for(let j=0;j<tides.length;j++)current(c,tides[j],t+j*7.2,true)
    for(const [x,y] of [[48,171],[35,428],[1572,152],[1647,328],[1653,494]]){
      const time=t+.18*y
      wake(c,x,y,time)
      spray(c,x,y,time,true)
      light(c,x,y-16,54,79,'#03ffe9',.13+.079*sin(time*3.47))
    }
    reflection(c,519,267,t,true);reflection(c,1154,268,t+3,true)
    reflection(c,270,253,t*.51,false);reflection(c,1392,246,t*.51+3,false)
  }

  const foundry=[
    [ [773,145,0],[695,156,10],[632,173,5],[411,174,5],[328,209,12],[257,221,0] ],
    [ [10,67,0],[18,109,8],[6,181,12],[46,231,10],[109,264,0] ],
    [ [48,331,0],[74,354,9],[110,385,13],[92,437,10],[39,505,12],[24,553,7],[34,605,0] ]
  ].map(channel)
  function spill(c,x,y,w,h,t){
    const n=w>80?11:5
    for(let j=0;j<n;j++){
      const v=fract(t*(2.08+.49*sin(j*5.7))+.28*j)
      const px=x+w*(.84*(j/(n-1)-.5)+.019*sin(7*t+j))
      const py=y+h*(.155+.74*v*(.62+.38*v))
      const r=.43*w/n*(.76+.32*sin(14*t+j))
      const k=y+.41*h
      const bend=sin(t*9+j)*r
      c.fillStyle=j%3?'#fffca2':'#ff6306'
      c.globalAlpha=.26+.12*cos(t*13+j)
      c.beginPath();c.moveTo(px,y)
      c.bezierCurveTo(px+r+bend,y+h*.4,px-r,k,px+r*1.8,y+h)
      c.bezierCurveTo(px-r*1.87,y+h*.7,px-r+bend,k,px,y);c.fill()
      c.beginPath();c.moveTo(px,py-.24*h)
      c.bezierCurveTo(px+r*1.16,py,px,py,px+r*1.22,py+.15*h)
      c.quadraticCurveTo(px-r,py+r,px,py-h*.24)
      c.globalAlpha=sin(PI*v)*.47;c.fill()
    }
    spray(c,x,y+h,t)
    light(c,x,y+h,w*.91,h*.78,'#ff7708',.22+.08*sin(t*11))
  }
  rooms.forge=(c,t)=>{
    for(let i=0;i<2;i++){
      c.save()
      if(i){c.translate(1671,0);c.scale(-1,1)}
      for(let j=0;j<foundry.length;j++)current(c,foundry[j],t+i*8.2+j*3.77)
      spill(c,401,131,26,45,t+i)
      spray(c,86,451,t+i*2.8)
      light(c,204,777,30,29,'#ff7504',.29+.17*sin(t*4.3+i))
      c.restore()
    }
    spill(c,836,127,103,53,t)
    light(c,836,38,170,142,'#f83500',.19+.12*sin(t*2.1))
    light(c,836,198,202,87,'#ff4c04',.22+.05*sin(t*8)+.06*cos(t*4.5))
  }
  const beams=new Map()
  function shaft(c,x,y,dx,dy,w,alpha,color){
    if(!beams.has(color)){
      const img=document.createElement('canvas')
      img.width=96;img.height=224
      const ctx=img.getContext('2d')
      const g=ctx.createLinearGradient(0,0,0,224)
      g.addColorStop(0,color+'00');g.addColorStop(.046,color)
      g.addColorStop(.43,color+'78');g.addColorStop(1,color+'00')
      for(let r=8;r<=48;r+=2)shape(ctx,g,.066,48-r*.39,0,48+r*.39,0,48+r,224,48-r,224)
      beams.set(color,img)
    }
    c.save();c.translate(x,y);c.rotate(Math.atan2(-dx,dy))
    c.globalCompositeOperation='lighter';c.globalAlpha=alpha
    c.drawImage(beams.get(color),-w,0,w*2,hypot(dx,dy));c.restore()
  }
  const jewels=[
    [91,237,16],[41,291,13],[20,398,8],[61,464,19],[109,130,11],[258,139,8],
    [476,199,13],[667,70,10],[1003,72,12],[1183,199,13],[1416,130,16],
    [1524,226,14],[1640,268,18],[1636,321,14],[1611,479,19],[1575,402,13],
    [201,846,14],[1469,839,11]
  ]
  rooms.vault=(c,t)=>{
    for(const side of [-1,1]){
      const x=844+side*92,d=side*127+18*sin(t*.58+side)
      shaft(c,x,0,d,332,78,.115+.06*sin(.87*t-2*side),'#ffb249')
      shaft(c,x+11*side,0,d+24,310,17,.116+.048*cos(t*1.25+side),'#ffdf8a')
      light(c,x+d*.75,231,174,67,'#ffab3f',.1+.065*sin(1.17*t+side))
      for(let i=0;i<31;i++){
        const a=i*70.51+side*5
        const f=fract(.47*i+t*(.10+.029*sin(a)))
        const px=x+(d+80*sin(a))*(f+.046)+9*sin(a+t*1.7)
        const py=f*(340+45*cos(a))
        const w=1.22+.74*cos(a)
        const v=sin(f*PI)*(.4+.36*sin(t*1.9+a))
        shape(c,'#ffe7a3',v,px-w,py+.6,px,py-w*1.42,px+w*.61,py,px,py+w*1.36)
      }
    }
    for(let i=0;i<jewels.length;i++){
      const [x,y,r]=jewels[i]
      glint(c,x,y,r,t*(.92+.176*sin(i*7.3))+i*2.45)
    }
  }

  // The near plane gets a warmer, broader leaf. High wisteria sheds smaller
  // petals. Rotation and foreshortening settle before the contact shadow fades.
  const canopy=[
    [114,22,311,436,12],[259,22,429,539,7],[329,33,413,310,9],
    [17,469,342,692,14],[112,631,437,816,17],
    [1486,22,1330,367,10],[1550,12,1247,587,11],[1596,54,1418,439,7],
    [1653,527,1423,735,16],[1579,643,1280,787,14],
    [450,201,349,389,6,true],[549,174,439,355,5,true],[1110,166,1036,382,5,true],
    [1211,189,1163,414,6,true],[1371,69,1327,373,5,true],[236,57,218,379,5,true]
  ]
  const laurel=[
    [415,205,233,601,10],[584,134,400,445,9],[458,319,271,776,13],
    [1258,424,1420,734,12],[1065,173,1251,479,10],[1305,103,1492,376,9]
  ]
  function drift(c,leaves,t){
    for(let i=0;i<leaves.length;i++){
      const [x0,y0,x1,y1,r,petal]=leaves[i]
      const age=fract(i*.613+t/(10.6+2.2*sin(3.3*i)))
      const u=min(1,age/.77),f=u*u/(.9*u+.1)
      const flutter=sin(PI*u)
      const roll=sin(t*1.94+4.41*i)
      const tilt=cos(t*2.89+i*3.09)
      const x=x0+(x1-x0)*f+flutter*(36*roll+5*tilt)
      const y=y0+(y1-y0)*f+flutter*(9*cos(3.7*t+7.72*i)+5*roll)
      const a=min(1,age*15,(1-age)*6)*.84
      const landing=max(0,1-(y1-y)/70)
      if(landing>0){
        c.globalAlpha=.46*landing*a
        c.fillStyle='#09071b';c.beginPath()
        c.ellipse(x+2,y1+3,r*.98,r*.26,0,0,turn);c.fill()
      }
      const flip=.58+flutter*(.83*tilt-.2)
      const fold=min(1,max(0,.47+flip))
      c.save();c.translate(x,y)
      c.rotate(.28*sin(i*2.7)+flutter*(1.3*roll+.22))
      c.scale(r,r*Math.sqrt(.015+flip*flip))
      shape(c,petal?'#301942':'#401e0a',a,-1.21,.22,-.6,-.14,-.07,-.55,.64,-.48,1.02,-.29,.62,.23,.26,.56,-.41,.39,-.83,.08)
      shape(c,petal?'#9b50cb':'#d17d20',a,-.86,.02,.02,-.433,.87,-.31,.42,.3,.06,.45)
      shape(c,petal?'#e8a5ff':'#ffc955',a*fold,-.85,.015,-.04,-.43,.79,-.31,.38,-.08,-.14,.01,-.48,.14)
      shape(c,petal?'#efbdf4':'#ffd87f',a*.84,-1.04,.13,-.48,.02,.67,-.23,-.73,.16)
      c.restore()
    }
  }
  const stars=[[179,77],[266,64],[692,26],[1052,36],[1450,49],[1646,200],[37,406],[1652,322]]
  rooms.garden=(c,t)=>{
    light(c,873,58,279,190,'#8677ff',.19+.071*sin(.92*t))
    for(let i=0;i<stars.length;i++){
      const [x,y]=stars[i]
      glint(c,x,y,6+i%3,t*1.4+i*2.12,'#857dff')
    }
    drift(c,canopy,t)
  }
  // Loose torn strips stream from the pennons. The anchor doesn't move.
  // Wind travels from the pole to the end of a chain of fixed-length links.
  function streamer(c,x,y,sign,length,drop,t){
    c.save();c.translate(x,y);c.scale(sign,1)
    const n=32,ds=length/n
    let px=0,py=0
    const cloth=[]
    for(let i=0;i<=n;i++){
      const u=i/n,phase=9*u-3.8*t
      const tilt=drop+.26*cos(6*u)+(.08+.45*u)*sin(phase)+.22*u*sin(phase*2.2)
      const k=sin(tilt),l=cos(tilt)
      const w=(1-u**3)*(4.3+1.24*sin(phase*1.3)+.92*sin(27*i))*min(1,.4+7*u)
      cloth.push({x:px,y:py,nx:-w*k,ny:w*l,f:sin(phase*1.4)})
      px+=l*ds;py+=k*ds
    }
    function band(from,to,high,low,color,taper=0){
      c.beginPath()
      for(let i=from;i<=to;i++){
        const p=cloth[i]
        const k=high+p.f*.1
        c.lineTo(p.x+p.nx*k,p.y+p.ny*k)
      }
      for(let i=to;i>=from;i--){
        const p=cloth[i]
        const k=low+p.f*.1+taper*(high-low)*abs(2*(i-from)/(to-from)-1)
        c.lineTo(p.x+p.nx*k,p.y+p.ny*k)
      }
      c.closePath();c.fillStyle=color;c.fill()
    }
    const folds=c.createLinearGradient(0,0,px,py)
    for(let i=0;i<=8;i++){
      const k=cloth[i*4].f
      folds.addColorStop(i/8,'rgb('+Math.round(81+34*k)+',13,18)')
    }
    c.globalAlpha=.93
    band(0,n,-1,1,'#20080b');band(0,n-1,-.77,.79,folds)
    band(0,10,-.4,.33,'#2a090d',1);band(6,16,.59,.26,'#ab2715',1)
    band(14,23,-.7,.57,'#37090f',1);band(18,n-1,.61,.16,'#942015',1)
    band(10,15,.82,.56,'#fe6e2e',1);band(21,n-3,-.76,-.41,'#ca421e',1)
    band(23,29,.88,1.67,'#480b0d',1)
    c.restore()
  }
  rooms.arena=(c,t)=>{
    const sun=wave(t*.71)
    light(c,91,99,217,153,'#ff8c34',.19+.11*sun)
    shaft(c,77,80,389+12*sin(t*.79),405,121,.047+.031*sun,'#ffb049')
    light(c,306,392,314,231,'#ff9650',.036+.04*sun)
    streamer(c,249,85,-1,169,.38,t)
    streamer(c,1425,73,1,204,.59,t+.93)
    glint(c,251,22,14,t*.93+3.1)
    glint(c,1423,31,13,t*.97+2.2)
    glint(c,1533,171,12,t*1.16+4.8)
    glint(c,148,155,15,t*.83)
    drift(c,laurel,t)
  }
  function eye(c,x,y,r,a,t){
    // The lids close within the black recesses behind the iron bars.
    const u=min(1,max(0,(.043-abs(fract((t+.37)/6.3)-.11))/.036))
    const shut=u*u*(3-2*u)
    c.save();c.translate(x,y);c.rotate(a);c.scale(r,r)
    light(c,0,0,1.8,1.17,'#ff3500',(1-shut)*(.155+.072*cos(2.8*t)))
    if(shut>0){
      c.fillStyle='#040002';c.globalAlpha=min(1,shut*3.2)
      const top=.193-(1-shut)*.74,bottom=.083+(1-shut)*.67
      c.beginPath();c.moveTo(-1,-.16)
      c.bezierCurveTo(-.51,-.62,.54,-.62,1,-.16)
      c.bezierCurveTo(.5,top,-.5,top,-1,-.16);c.fill()
      c.beginPath();c.moveTo(-1,-.16)
      c.bezierCurveTo(-.47,.76,.47,.76,1,-.16)
      c.bezierCurveTo(.5,bottom,-.5,bottom,-1,-.16);c.fill()
    }
    c.restore()
  }
  function torch(c,x,t){
    const y=193
    light(c,x,y-24,145,115,'#ff4e09',.237+.071*sin(6.4*t)+.025*cos(13*t))
    light(c,x,y+74,111,29,'#f54c0b',.077+.031*sin(t*8.4))
    const hot=c.createLinearGradient(x,y-57,x,y)
    hot.addColorStop(0,'#fa440000');hot.addColorStop(.3,'#ff6f19')
    hot.addColorStop(.58,'#ffe370');hot.addColorStop(.91,'#fffbb400')
    c.globalCompositeOperation='lighter'
    for(let i=0;i<6;i++){
      const a=t*(5+.35*i)+5.7*i
      const h=24+22*wave(a)+10*cos(a*.41)
      const px=x-18+7*i
      const bend=12*sin(a*.71)
      c.fillStyle=hot
      c.globalAlpha=.27+.137*sin(a*.91);c.beginPath()
      c.moveTo(px-6,y)
      c.bezierCurveTo(px-8,y-.36*h,px+4-.44*bend,y-.55*h,px+bend,y-h)
      c.bezierCurveTo(px+13-.28*bend,y-.55*h,px+5,y-.36*h,px+6,y)
      c.fill()
      const v=fract(t*(.73+.14*sin(i*4.8))+.345*i)
      const ox=x+21*sin(i*3.7)+9*sin(i*4.6-v*5)
      const oy=y-v*97
      shape(c,'#ff9547',.59*sin(v*PI),ox-1,oy+3,ox-.4,oy-3,ox+1.3,oy-1,ox+.6,oy+2)
    }
    c.globalCompositeOperation='source-over'
  }
  rooms.kennel=(c,t)=>{
    eye(c,704,131,24,.36,t)
    eye(c,836,117,32,0,t+.071)
    eye(c,970,131,24,-.36,t-.047)
    torch(c,418,t);torch(c,1261,t+3.58)
    light(c,834,211,198,72,'#eb2800',.036+.043*wave(2.48*t))
  }

  const wails=[
    [[4,344,0],[64,367,10],[99,390,7],[104,444,0]],
    [[110,458,0],[79,421,9],[62,371,11],[3,352,0]],
    [[55,551,0],[33,506,8],[39,458,9],[6,430,0]]
  ].map(channel)
  rooms.throne=(c,t)=>{
    for(let side=0;side<2;side++){
      c.save()
      if(side){c.translate(1671,0);c.scale(-1,1)}
      const phase=t+side*4
      for(const y of [68,151,239,310,398,513]){
        const x=y<160?49:y<340?32:60
        light(c,x,y,52,64,'#ff5810',.04+.19*wave(t*3.64+y*.029+side))
      }
      current(c,wails[side],side?phase:-phase,false,.7)
      current(c,wails[2],phase+4.3,false,.68)
      // Firelight catches the hollow temples and cut stones of the two crowns.
      light(c,125,753,40,29,'#ff3308',.06+.27*wave(t*2.12))
      light(c,200,745,26,22,'#ff3308',.05+.23*wave(t*2.12))
      glint(c,106,682,16,t*1.2+side*3.1,'#f94910')
      c.restore()
      const edge=side?1:-1,a=.42*sin(1.8*t+side)
      light(c,842+edge*109*cos(a),55+119*sin(a),90,63,'#ff9a0b',.35+.13*sin(t*2.6))
    }
  }
  rooms.eclipse=(c,t)=>{
    // The circular rim is mostly above the camera. Fixed ray roots follow
    // that rim; the cloud cover changes intensity in travelling clusters.
    const cy=-163,r=216
    for(let i=-14;i<=14;i++){
      const a=i*.045
      const x=845+r*sin(a),y=cy+r*cos(a)
      const k=sin(i*.64+t*2.5)
      const len=33+29*wave(i*5.2)+60*wave(i*.66+t*1.35)
      const dx=sin(a)*len,dy=cos(a)*len
      shaft(c,x,y-3,dx,dy,13+7*sin(i*3.7),.16+.11*k,'#ff8d0a')
    }
    const a=.49*sin(.95*t)
    light(c,845+r*sin(a),cy+r*cos(a),141,65,'#ff6514',.31+.091*sin(t*3.3))
    light(c,835,199,175,65,'#ef2606',.168+.069*sin(t*1.92))
    // Sand is confined to the existing channel in the engraved hourglass.
    for(let j=0;j<8;j++){
      const v=fract(t*.826+j/8)
      const py=477+v*v*40
      const px=838+.47*sin(j*3.1)
      shape(c,'#ffbe60',.65*sin(v*PI),px-.8,py,px,py-1.4,px+.81,py,px,py+2)
    }
    light(c,838,518,22,12,'#ff8c13',.12+.059*cos(t*6.1))
  }
  scope.TempleAir=class TempleAir{
    constructor(art){this.art=art}
    draw(c,artName,t,motion=true){
      const room=rooms[artName]
      if(!room)return
      const source=this.art[artName]
      c.save()
      c.scale(1600/source.naturalWidth,900/source.naturalHeight)
      room(c,motion?t:1.3)
      c.restore()
    }
  }
})(window)
