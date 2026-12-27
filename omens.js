/* Enemy tells, in floor space. Fixed outer edge = extent. Moving inner edge
   = time until release. Filled regions deal immediate damage, lines show
   the headings of individual projectiles. */
;(function(scope){
  'use strict'
  const {PI,cos,sin,min,max,ceil}=Math
  const {TAU,Z,clamp}=scope.Tartarus
  const red=['#fb3928','#ffae75','#3e090e','#fe2a10']
  const violet=['#c354fb','#ffd5ff','#300a3d','#cd51ff']
  const carmine=['#ff1758','#fff1af','#260312','#fb1747']
  const gold=['#ffae2e','#ffe9a9','#471307','#ff5e06']
  function stroke(c,color,w){
    c.lineWidth=w;c.strokeStyle=color;c.stroke()
  }
  function fill(c,color){c.fillStyle=color;c.fill()}
  function dash(c,x0,y0,x1,y1,width,color){
    c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);stroke(c,color,width)
  }
  function ring(c,x,y,r,a,b,col,w){
    if(r<=0)return
    c.beginPath()
    c.arc(x,y,r,a,b)
    stroke(c,col,w)
  }
  function chevron(c,x,y,h,color){
    c.beginPath()
    c.moveTo(x-h*.75,y-h)
    c.lineTo(x+h*.48,y)
    c.lineTo(x-h*.75,y+h)
    c.lineTo(x-h*.21,y)
    c.closePath()
    fill(c,color)
  }
  function pinpoint(c,x,y,r,tint){
    c.beginPath()
    c.moveTo(x-r,y);c.lineTo(x,y-r*1.35);c.lineTo(x+r,y);c.lineTo(x,y+r*1.35)
    c.closePath()
    fill(c,tint)
  }
  // Closely spaced launch points are separate lanes. A volley does not
  // turn the entire sector into a solid damage area.
  function headings(e){
    const list=[],hard=e.phase===2
    if(e.skill==='cast'){
      return e.elite?[-.28,0,.28]:[0]
    }
    if(e.skill==='fan'){
      const n=hard?30:11
      for(let i=0;i<n;i++)list.push(i*TAU/n)
    }
    if(e.skill==='breath'){
      const gap=hard?.204:.28
      for(let i=-3;i<=3;i++){
        list.push(gap*i)
        if(hard)list.push(gap*(i+.5))
      }
    }
    return list
  }
  function volley(c,e,f,remaining){
    const simple=e.skill==='cast',fan=e.skill==='fan'
    const shades=simple?carmine:red
    const n=fan?(e.phase===2?30:11):simple?(e.elite?3:1):e.phase===2?14:7
    const radius=fan?172:simple?e.reach:298
    const start=simple?39:74
    const last=clamp(1-remaining/.24,0,1)
    const arrows=headings(e)
    c.save()
    c.globalAlpha=.54+.44*f
    for(let i=0;i<n;i++){
      c.save();c.rotate(arrows[i])
      if(simple){
        dash(c,start,0,radius,0,9,shades[2]+'9a')
        dash(c,start,0,radius,0,6,shades[0]+'56')
        dash(c,start,0,radius,0,1.5,shades[0])
        const at=start+(radius-start)*f
        dash(c,start,0,at,0,2.1,shades[1])
        for(let j=start+84;j<radius-18;j+=104){
          chevron(c,j,0,9,at>j?shades[1]:shades[0])
        }
      }else{
        const slow=e.phase===2&&i%2
        const len=radius*(slow?.84:1)
        dash(c,start,0,len,0,3,shades[2])
        dash(c,start,0,len,0,1.58,shades[0])
        dash(c,start,0,start+(len-start)*f,0,2.63,shades[1])
        chevron(c,len+2,0,(slow?6:9)+last*2,shades[1])
      }
      c.restore()
    }
    c.restore()
  }
  function border(c,palette,emphasis){
    stroke(c,'#180710af',6.7)
    stroke(c,palette[0],3.68+emphasis*1.5)
    if(emphasis>.04)stroke(c,palette[1],emphasis*2.23)
  }
  function lane(c,e,f,heat){
    const beam=e.skill==='beam',tone=beam?violet:red
    const len=beam?e.reach:e.length,w=e.width
    c.beginPath()
    if(beam)c.rect(0,-w,len,2*w)
    else{
      c.arc(0,0,w,PI*.5,PI*1.5)
      c.arc(len,0,w,-PI*.5,PI*.5)
      c.closePath()
    }
    fill(c,tone[2]+'5c')
    fill(c,tone[0]+(beam?'3b':'31'))
    border(c,tone,heat)
    c.save();c.clip()
    const end=-w*.25+(len+w*.25)*f
    c.globalAlpha=.16+f*.16
    c.fillStyle=tone[3];c.fillRect(-w,-w,end+w,2*w)
    c.globalAlpha=.61
    for(let sign of [-1,1]){
      const j=sign*(w-8)
      dash(c,0,j,len,j,1.6,tone[0])
      for(let x=23;x<len;x+=37){
        dash(c,x,j,x+6,j+sign*6,3,x<=end?tone[1]:tone[3])
      }
    }
    c.globalAlpha=.92
    if(beam){
      dash(c,0,0,len,0,2.8,'#2e0e41')
      dash(c,0,0,end,0,3,tone[1])
      for(let x=81;x<len;x+=67){
        pinpoint(c,x,0,5.61,x<end?tone[1]:tone[0])
      }
    }else{
      const count=max(1,ceil((len-45)/102))
      for(let i=0;i<count;i++){
        let x=56+(len-66)*(i+.51)/count
        chevron(c,x,0,18.1,x<end?tone[1]:tone[0])
        chevron(c,x+11,0,18.1,x<end?tone[1]:tone[0])
      }
      chevron(c,len+28,0,w*.5,tone[1])
    }
    dash(c,end,-w,end,w,4+heat*2,tone[1])
    c.restore()
  }
  function radial(c,r,arc,palette,f,heat,shape){
    const disc=arc>=TAU-.001,a=-arc*.5,b=arc*.5
    const front=max(2,r*f),gap=min(.045,11/r)
    c.beginPath()
    if(!disc)c.moveTo(0,0)
    c.arc(0,0,r,a,b)
    c.closePath()
    fill(c,palette[2]+'4d')
    fill(c,palette[3]+'3b')
    border(c,palette,heat)
    c.save()
    c.clip()
    c.globalAlpha=.10+.23*f
    c.beginPath()
    c.arc(0,0,front,0,TAU)
    fill(c,palette[3])
    c.globalAlpha=.82
    ring(c,0,0,r-8,a,b,palette[2],2.31)
    ring(c,0,0,r-9,a,b,palette[0],1.42)
    if(!disc){
      for(const s of [-1,1]){
        dash(c,6,0,cos(a)*r,sin(a)*s*r,1.7,palette[1])
      }
    }
    const major=disc?8:max(3,Math.round(arc*1.37))
    const slice=arc/major
    for(let i=0;i<major;i++){
      const angle=a+slice*i
      const p=angle+slice*.5
      c.save()
      c.rotate(p)
      const color=f>.76?palette[1]:palette[0]
      if(disc){
        // Laconic bronze key motif in the outer border.
        const v=r-12
        c.beginPath()
        c.moveTo(v,-11);c.lineTo(v,7);c.lineTo(v-6,7);c.lineTo(v-6,-2);c.lineTo(v-12,-2);c.lineTo(v-12,5)
        stroke(c,color,2.25)
      }else{
        chevron(c,r-18,0,11,color)
      }
      c.restore()
      if(i!==0||disc)ring(c,0,0,r-2.9,angle-gap,angle+gap,palette[1],3.87)
    }
    c.globalAlpha=.73+.24*heat
    ring(c,0,0,front,a,b,palette[3],5.3)
    ring(c,0,0,front,a,b,palette[1],2.1)
    c.restore()
    if(!shape)return
    // Centre marks disambiguate the faster delayed threats.
    c.save()
    c.globalAlpha=.8
    c.rotate(PI*.055)
    if(shape==='fang'||shape==='claw'){
      for(let k=-1;k<=1;k++){
        c.beginPath()
        c.moveTo(-17+k*14,22);c.quadraticCurveTo(2+k*14,5,8+k*14,-20)
        c.quadraticCurveTo(2+k*14,2,-24+k*14,13);c.closePath()
        fill(c,palette[1])
      }
    }else if(shape==='brand'){
      c.beginPath();c.arc(0,0,17,0,TAU)
      fill(c,'#150616');stroke(c,palette[1],2.3)
      ring(c,0,0,20,.2,2.73,palette[0],4.7)
      for(let i=0;i<8;i++){
        c.rotate(PI*.25);pinpoint(c,27,0,i%2?3:5.2,palette[1])
      }
    }else{
      c.rotate(PI*.19*f)
      const n=shape==='gold'?4:shape==='shade'?6:8
      for(let i=0;i<n;i++){
        c.rotate(TAU/n)
        c.beginPath()
        c.moveTo(7,-2);c.lineTo(i%2?18:32,0);c.lineTo(8,3);c.lineTo(3,0);c.closePath()
        fill(c,palette[1])
      }
      ring(c,0,0,12,0,TAU,palette[2],4)
      ring(c,0,0,12,0,TAU,palette[1],1.5)
    }
    c.restore()
  }
  function wind(c,e){
    if(e.skill==='summon'||e.skill==='pounce')return
    const f=clamp(1-e.wait/e.duration,0,1),heat=clamp(1-e.wait/.225,0,1)
    c.save()
    c.translate(e.x,e.y);c.scale(1,Z);c.rotate(e.dir)
    c.lineJoin='round'
    if(e.skill==='rush'||e.skill==='beam')lane(c,e,f,heat)
    else if(e.skill==='cast'||e.skill==='fan'||e.skill==='breath')volley(c,e,f,e.wait)
    else radial(c,e.reach,e.arc,red,f,heat)
    c.restore()
  }
  // A dark sun on the ground, tethered to the altar that cast it.
  // Keep this cord thin and dashed. Only the solid disc can cause damage.
  function tether(c,z,f){
    const dx=z.x-z.sx,dy=z.y-z.sy,len=Math.hypot(dx,dy)
    if(len<z.r+59)return
    c.save()
    c.translate(z.sx,z.sy)
    c.rotate(Math.atan2(dy,dx))
    const cap=len-z.r*(.69+.31*dx*dx/(len*len))
    c.globalAlpha=.77
    for(let u=0;u<cap-5;u+=29){
      const w=min(14,cap-u)
      dash(c,u,0,u+w,0,4,'#220b08');dash(c,u,0,u+w,0,1.95,'#ff8d36')
    }
    for(let i=0;i<3;i++){
      const t=(i/3+f)%1
      const x=cap*t
      c.globalAlpha=sin(PI*t)*.92
      pinpoint(c,x,0,6.1,'#ffd981')
      pinpoint(c,x,0,3,'#fffccd')
    }
    c.restore()
  }
  function rake(c,r,f){
    c.save()
    c.rotate(.21)
    c.globalAlpha=.23+.54*f*f
    for(let i=-1;i<=1;i++){
      const d=i*r*.284
      for(const sign of [-1,1]){
        c.beginPath()
        c.moveTo(d+sign*7,-sign*29)
        c.lineTo(d+sign*13+7,-sign*r*.48)
        c.lineTo(d+sign*18,-sign*r*(i===sign?.67:.81))
        c.lineTo(d+sign*13-5,-sign*r*.46)
        c.closePath()
        fill(c,'#45100d');stroke(c,'#fa6c1d',2.6)
      }
    }
    c.restore()
  }
  function zone(c,z){
    const f=clamp(1-z.life/z.duration,0,1),heat=clamp(1-z.life/.21,0,1)
    c.save()
    if(z.kind==='brand')tether(c,z,f)
    c.translate(z.x,z.y);c.scale(1,Z)
    if(z.kind==='claw')rake(c,z.r,f)
    radial(c,z.r,TAU,z.kind==='shade'?violet:z.kind==='gold'||z.kind==='brand'?gold:red,f,heat,z.kind)
    if(z.kind==='shade'&&(z.echoes||z.repeat)){
      // Small lightning glyphs stay on this patch, not on the hero.
      // They count the current strike plus the repeats still to come.
      for(let i=0;i<=z.echoes;i++){
        c.save()
        const angle=(i-z.echoes*.5)*.38
        c.translate(z.r*.76*sin(angle),z.r*.76*cos(angle))
        c.beginPath()
        c.moveTo(-12,3);c.lineTo(2,-19);c.lineTo(11,-19)
        c.lineTo(3,-3);c.lineTo(13,-3);c.lineTo(-8,21)
        c.lineTo(-2,3);c.closePath()
        c.lineJoin='round'
        stroke(c,'#21062f',6);fill(c,z.repeat?'#fff2a7':'#ffe1ff')
        c.restore()
      }
    }
    c.restore()
  }
  // The hero's fiery third swing can fill a whole landing circle.
  // Restate four fixed pieces of its true border above the blade. The
  // paired fangs close along the rim, never outside the damage radius.
  function rim(c,z,p,r,life,duration,heavy,calm){
    const d=Math.hypot(z.x-p.x,(z.y-p.y)/Z)
    if(life<=0||d>=r+128)return
    const f=clamp(1-life/duration,0,1)
    const near=clamp(1+(r+16-d)/112,0,1)
    const danger=clamp(1-life/.3,0,1)
    const span=heavy?.39:.26,inner=calm?.086:.022+(1-f)*span*.58
    const swatch=z.kind==='shade'?violet:z.kind==='brand'||z.kind==='gold'?gold:carmine
    c.save()
    c.translate(z.x,z.y)
    c.scale(1,Z)
    c.globalAlpha*=near*clamp(f*6,0,1)*(heavy?.95:.76+.15*danger)
    c.lineJoin='round'
    c.lineCap='round'
    c.beginPath()
    for(let i=0;i<4;i++){
      const a=i*PI/2
      for(const side of [-1,1]){
        const from=a+side*inner
        c.moveTo(r*cos(from),r*sin(from))
        c.arc(0,0,r,from,a+side*span,side<0)
      }
    }
    stroke(c,'#150412',heavy?10.8:8.1)
    stroke(c,swatch[0],heavy?6.3:4.6)
    stroke(c,swatch[1],1.83+danger*1.73)
    for(let i=0;i<4;i++){
      c.rotate(PI/2)
      const h=(heavy?17.6:12.8)*(1+.17*danger)
      c.beginPath()
      c.moveTo(r+3,-h);c.lineTo(r-1,-h*.35)
      c.lineTo(r-h*.80,0);c.lineTo(r-1,h*.35);c.lineTo(r+3,h)
      c.lineTo(r+5.3,0);c.closePath()
      stroke(c,'#130313',6.7)
      fill(c,swatch[0])
      c.beginPath()
      c.moveTo(r+3,-h*.41);c.lineTo(r-h*.51,0);c.lineTo(r+3,h*.41);c.lineTo(r+1.2,0)
      c.closePath()
      fill(c,swatch[1])
    }
    c.restore()
  }
  function danger(c,g,motion=true){
    if(g.state!=='fight')return
    for(const z of g.zones)rim(c,z,g.p,z.r,z.life,z.duration,z.kind==='fang',!motion)
    for(const e of g.foes)if(e.state==='wind'&&e.skill==='smash')rim(c,e,g.p,e.reach,e.wait,e.duration,true,!motion)
  }
  scope.Omens={headings,wind,zone,danger}
})(window)
