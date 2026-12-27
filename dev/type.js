// Typography and editorial plates rendered in the *same* Chrome as the game.
// No characters in these illustrations are displaced, cut apart or warped.
;(async()=>{
  const make=(w,h)=>{
    const cv=document.createElement('canvas')
    cv.width=w;cv.height=h
    return cv
  }
  const {sin,cos,PI,min,max,pow}=Math
  const TAU=PI*2,unit=t=>min(1,max(0,t)),ease=t=>unit(t)**2*(3-2*unit(t))
  const rng=Tartarus.makeRandom(94653)
  const embers=Array.from({length:156},(_,i)=>({
    x:i%2?((i%3?1280:1690)+rng()*243):394+rng()*281,y:rng(),hot:rng(),speed:87+rng()*233,
    side:i%2?-1:1,len:rng()*11+2,wind:rng()*90+65
  }))
  const art={}
  await Promise.all(['duel','wordmark','encounters','crescents','legend',
    'vault','forge','port','garden','throne','kennel'].map(async key=>{
      const img=art[key]=new Image()
      img.src=TartarusImages[key]
      await img.decode()
    }))
  const gold='#ffcd74',cream='#fff0cb',honey='#e9ac54',teal='#83f3ce'
  function text(c,s,x,y,size,fill=gold,spacing=0,align='center',latin=false){
    c.save()
    c.textBaseline='middle'
    c.textAlign=align
    c.letterSpacing=spacing+'px'
    c.font=(latin?'700 ':'900 ')+size+'px '+(latin?'Georgia, serif':'"Songti SC","STSong","Noto Serif CJK SC",serif')
    c.fillStyle=fill
    c.shadowColor='#090100'
    c.shadowOffsetY=2
    c.shadowBlur=4
    c.fillText(s,x+(align==='center'?spacing*.5:0),y)
    const used=c.measureText(s).width
    c.restore()
    return used
  }
  function cut(c,list,color){
    c.beginPath()
    c.moveTo(list[0],list[1])
    for(let i=2;i<list.length;i+=2)c.lineTo(list[i],list[i+1])
    c.closePath()
    if(color){c.fillStyle=color;c.fill()}
    else c.clip()
  }
  function star(c,x,y,r,col,angle=0){
    c.save()
    c.translate(x,y);c.rotate(angle);c.scale(r,r)
    cut(c,[1.3,0,.17,.12,0,1.48,-.14,.14,-1.3,0,-.14,-.1,0,-1.48,.14,-.14],col)
    c.restore()
  }
  function glimmer(c,x,y,rx,ry,color,alpha=1){
    if(alpha<=0)return
    c.save()
    c.translate(x,y);c.scale(rx,ry)
    c.globalCompositeOperation='lighter'
    c.globalAlpha*=unit(alpha)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(.29,color+'6d');g.addColorStop(1,color+'00')
    c.fillStyle=g;c.fillRect(-1,-1,2,2)
    c.restore()
  }
  function specks(c,t){
    for(const e of embers){
      const a=(e.y+t*e.speed/1280)%1,r=sin(a*PI)
      const x=e.x+e.side*(e.wind*a+23*sin(6*a+e.hot*9)),y=1150-1266*a
      c.save()
      c.globalAlpha=r*r*(e.hot*.74+.2)
      c.translate(x,y);c.rotate(e.side*(.24+sin(7*a+e.hot*17)*.66))
      if(e.hot>.73)glimmer(c,0,0,17,26,'#ff3805',.43)
      c.scale(.72*e.len,e.len)
      cut(c,[-.24,.03,0,-.94,.31,-.29,.028,.65],e.hot>.87?'#ffde76':e.hot>.35?'#ff5013':'#fc2406')
      c.restore()
    }
  }
  function laurel(c,x,y,s,sign=1,angle=.16){
    c.save()
    c.translate(x,y);c.scale(s*sign,s);c.rotate(-angle)
    cut(c,[0,2,45,-2,129,-24,62,-3,14,4],honey)
    for(let i=0;i<4;i++){
      c.save();c.translate(i*31,-i*3-i*i*.73);c.rotate(-i*.08)
      cut(c,[0,0,14,-22,35,-30,29,-17,11,-3],i===3?honey:cream)
      cut(c,[0,1,34,0,45,11,21,10],i===3?'#844823':honey)
      c.restore()
    }
    c.restore()
  }
  const home=make(1920,1080),board=home.getContext('2d')
  board.imageSmoothingQuality='high'
  const layer=make(1920,1080),base=layer.getContext('2d')
  base.imageSmoothingQuality='high'
  base.drawImage(art.duel,0,0,1920,1080)
  function plate(f,outro=false,cover=false){
    const c=board,t=f/60
    const arrive=cover?1:ease(t/.18)
    c.drawImage(layer,0,0)
    specks(c,t)
    const pulse=cover?.19:pow(max(0,1-Math.abs(t-.24)/.31),2)
    const gleam=cover?.5:ease((t-.29)/.87)
    const light=cover?.76:pow(max(0,sin(gleam*PI)),2)
    glimmer(c,1455,375,169,9,'#ff4215',.48+pulse*.52)
    glimmer(c,1455,375,49,39,'#ff581f',.58+pulse*.42)
    glimmer(c,493,445,75,14,'#ffcc61',.37+pulse*.43)
    glimmer(c,960,425,385,180,'#ff4805',.04+pulse*.32)
    const sun=cover?1:ease(t/.57)
    c.save()
    c.translate(960,223)
    c.globalAlpha=sun
    c.strokeStyle='#d38039'
    c.lineWidth=1.8
    c.beginPath();c.arc(0,0,48,0,TAU);c.stroke()
    for(let i=0;i<24;i++){
      c.rotate(PI/12)
      const l=i%6===0?94:i%2?61:72
      cut(c,[-3,51,.6,51+(l-51)*sun,3,51,0,57],i%6?gold:cream)
    }
    c.save()
    c.rotate(-.58);c.scale(.76,.76)
    cut(c,[0,-56,10,-30,5,20,25,26,24,33,6,28,5,44,0,52,-5,44,-6,28,-24,33,-25,26,-5,20,-10,-30],gold)
    cut(c,[0,-53,7,-30,2,20,0,25],cream)
    cut(c,[-2,17,-7,-29,0,-50],'#a73512')
    c.restore()
    c.restore()
    c.save()
    c.globalAlpha=arrive
    c.translate(960,443+(1-arrive)*13)
    c.drawImage(art.wordmark,-362,-121,724,242)
    c.restore()
    c.save()
    c.globalAlpha=cover?1:ease((t-.11)/.26)
    const face=c.createLinearGradient(0,559,0,612)
    face.addColorStop(0,'#ffd06e');face.addColorStop(.42,'#fff5c7');face.addColorStop(.48,'#ffda86');face.addColorStop(1,'#c67225')
    text(c,'CINDERBLADE',960,584,56,face,12.5+(cover?0:12*(1-arrive)),'center',true)
    c.restore()
    if(cover||t>.31){
      c.save()
      c.globalAlpha=cover?1:ease((t-.31)/.19)
      if(!outro){
        laurel(c,797,689,.72,-1,.08);laurel(c,1123,689,.72,1,.08)
        text(c,'冥  途  五  殿',960,680,37,gold,4)
        text(c,'ACTION ROGUELITE',960,744,22,'#d39753',6,'center',true)
      }else{
        text(c,'GitHub',960,677,28,cream,4,'center',true)
        laurel(c,859,682,.71,-1,.08);laurel(c,1061,682,.71,1,.08)
        text(c,'hahaliu1029/CINDERBLADE',960,741,35,gold,1.3,'center',true)
        text(c,'Apache License 2.0',960,802,24,'#dbb180',1.5,'center',true)
      }
      c.restore()
    }
    if(!cover){
      const x=606+gleam*713,y=513-gleam*135
      glimmer(c,x,y,128,33,'#ffae38',light*.6)
      glimmer(c,x,y,188,6,'#fffed0',light*.77)
      if(light>.02)star(c,x,y,24*light,cream,.41-.72*gleam)
      for(let k=0;k<70;k++){
        const v=t-.075-k%6*.012
        if(v<0||v>1.28)continue
        const x=695+(k*243.338)%510+v*(115+k*43%295),y=498-(k%7)*17-v*(k*19%361)+v*v*223
        c.save();c.globalAlpha=pow(1-v/1.28,2)*.78
        cut(c,[x-5,y+1,x+3,y-2,x+12+k%5,y-7,x,y+3],k%3?gold:'#ff4911')
        c.restore()
      }
    }
    return home
  }
  // Lower thirds occupy only the existing control strip. The top edge
  // is ragged charcoal, with a thin broken gold stroke as the catchlight.
  const band=make(1920,196)
  function subtitle(id,zh,en) {
    const c=band.getContext('2d')
    c.clearRect(0,0,1920,196)
    const random=Tartarus.makeRandom(934)
    const accent=['axe','port','companion','chain'].includes(id)?teal:gold
    const edge=[0,196]
    for(let x=0;x<1920;x+=17)edge.push(x,29+sin(x*.007)*7+random()*9-(x<441?9:0))
    edge.push(1920,28,1920,196)
    c.save()
    cut(c,edge)
    c.fillStyle='#080405'
    c.fillRect(0,0,1920,196)
    c.save()
    const index=['sword','bow','axe'].indexOf(id)
    let place=art[id]||art.throne
    if(index>=0){
      place=art.crescents
      c.drawImage(place,0,index*314+5,1672,302,-137,-1,1126,205)
    }else if(['kennel','chain','companion','throne','shrine'].includes(id)){
      place=art.encounters
      c.drawImage(place,0,['throne','shrine'].includes(id)?0:place.height/2,place.width,place.height/2,-26,-9,728,243)
    }else if(id==='blood'){
      c.drawImage(art.legend,-60,-92,535,803)
    }else{
      const r=place.width*.59
      c.drawImage(place,(place.width-r)*.5,0,r,r*.36,0,0,570,205)
    }
    c.restore()
    const wash=c.createLinearGradient(0,0,560,0)
    wash.addColorStop(0,'#05010038')
    wash.addColorStop(.52,'#08020236')
    wash.addColorStop(.87,'#130709')
    wash.addColorStop(1,'#18090b')
    c.fillStyle=wash;c.fillRect(0,0,1920,196)
    // Fade the last few feet of the strip to black and warm the lettering.
    const black=c.createLinearGradient(491,0,1920,0)
    black.addColorStop(0,'#07010100')
    black.addColorStop(.61,'#0b0605ad')
    black.addColorStop(1,'#070306')
    c.fillStyle=black;c.fillRect(390,0,1530,196)
    c.globalAlpha=.23
    c.drawImage(art.duel,1350,455,320,422,1590,-16,371,414)
    c.globalAlpha=1
    const veil=c.createLinearGradient(1590,0,1900,0)
    veil.addColorStop(0,'#080405')
    veil.addColorStop(1,'#0c050700')
    c.fillStyle=veil;c.fillRect(1590,0,330,196)
    glimmer(c,530,110,630,260,accent===gold?'#9d3617':'#159584',.11)
    c.restore()
    for(let i=0;i<17;i++){
      const x=random()*373,y=random()*19+15
      cut(c,[x,y+3,x+156,y-8,x+34,y+4,x+2,y+6],i%2?'#150c0aaf':'#22070585')
    }
    cut(c,[0,34,35,28,405,17,176,30,191,28,24,38],accent)
    cut(c,[1619,38,1814,30,1920,19,1920,25,1822,31],accent)
    star(c,431,111,14,accent)
    cut(c,[432,103,430,97,447,58],honey)
    cut(c,[430,119,432,125,417,164],honey)
    const width=text(c,zh,482,87,52,cream,1.6,'left')
    const widthEn=text(c,en,486,151,30,accent,.28,'left',true)
    if(width>1342||widthEn>1333)throw Error('Long caption '+zh)
    laurel(c,1802,127,.48,1,.33)
    if(id==='blood'){
      // The wager is on the bottom row. Mat the headings instead.
      const head=make(1920,196),brush=head.getContext('2d')
      const trim=edge.map((v,i)=>i%2?196-v:v)
      cut(brush,trim)
      brush.fillStyle='#0c0606'
      brush.fillRect(0,0,1920,196)
      brush.drawImage(band,0,-30)
      return head
    }
    return band
  }
  window.AshTitles=(mode,a,b,c)=>{
    const cv=mode==='subtitle'?subtitle(a,b,c):plate(a,mode==='outro',mode==='cover')
    return cv.toDataURL('image/png').split(',')[1]
  }
  return true
})()
