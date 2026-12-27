/* Canvas stage: a painted floor, depth-sorted actors, then ink and light passes. */
(function (scope) {
  'use strict'
  const en=scope.AshEnglish===true
  const {Z,TAU,types,clamp,makeRandom} = scope.Tartarus
  const {sin,cos,PI,abs,floor,max,min,pow,hypot} = Math
  // Hand registered frames. [left, top, right, bottom, hipsX, footY, scale reference].
  const frames = {
    reaver:[
      [0,0,451,441,219,395,373],[451,0,888,441,684,393,374],[888,0,1337,441,1128,398,374],[1337,0,1774,441,1590,394,364],
      [0,441,423,887,239,858,378],[423,441,883,887,644,855,378],[883,441,1339,887,1095,855,378],[1339,441,1774,887,1550,860,379]
    ],
    archer:[
      [0,0,438,438,221,409,389],[438,0,866,438,673,408,388],[866,0,1295,438,1106,399,384],[1295,0,1774,438,1560,392,380],
      [0,438,443,887,208,862,382],[443,438,889,887,646,864,384],[889,438,1324,887,1105,863,386],[1324,438,1774,887,1542,861,380]
    ],
    relics:[
      [0,0,438,442,225,422,403],[438,0,885,441,672,423,402],[885,0,1334,442,1110,430,412],[1334,0,1774,442,1550,428,414],
      [0,443,438,887,219,804,251],[438,443,885,887,663,808,264],[885,443,1326,887,1090,792,255],[1326,443,1774,887,1542,795,267]
    ],
    beast:[
      [0,0,498,480,247,423,381],[498,0,990,480,730,404,372],[990,0,1536,480,1254,389,373],
      [0,480,473,1024,252,925,374],[473,480,1019,1024,730,921,379],[1019,480,1536,1024,1289,960,382]
    ],
    serpent:[
      [0,0,395,426,190,391,392],[395,0,870,426,609,379,390],
      [870,0,1228,426,1046,393,393],[1228,0,1774,426,1470,398,410],
      [0,426,420,887,218,851,403],[420,426,890,887,653,851,403],
      [890,426,1300,887,1103,851,403],[1300,426,1774,887,1533,851,403]
    ],
    stride:[
      [0,0,450,444,271,392,361],[450,0,870,444,688,393,358],
      [870,0,1332,444,1135,376,360],[1332,0,1774,444,1585,390,354],
      [0,444,450,887,255,836,367],[450,444,870,887,707,849,365],
      [870,444,1332,887,1127,851,369],[1332,444,1774,887,1572,853,370]
    ],
    march:[
      [0,0,449,444,256,364,327],[449,0,876,444,698,360,320],
      [876,0,1337,444,1125,361,325],[1337,0,1774,444,1560,375,332],
      [0,463,449,865,245,799,306],[449,463,876,865,673,803,311],
      [876,463,1337,865,1122,804,306],[1337,463,1774,865,1569,813,313]
    ],
    hero:[
      [0,12,350,333,185,316,282],[350,15,684,335,548,316,283],
      [717,25,1048,335,897,313,278],[1091,20,1440,335,1275,312,277],
      [0,356,312,706,176,688,290],[360,345,679,706,550,688,287],
      [682,371,1113,704,877,682,279],[1091,386,1448,704,1265,680,279],
      [0,716,359,1086,175,1053,300],[359,725,693,1086,527,1054,291],
      [707,727,1044,1086,886,1053,291],[1074,728,1448,1086,1231,1058,298]
    ],
    foes:[
      [0,0,345,346,199,324,307],[352,0,726,345,561,320,303],
      [743,0,1038,344,903,330,302],[1038,0,1448,350,1314,326,300],
      [55,349,350,742,198,710,346],[352,355,753,742,553,707,345],
      [758,341,1038,698,902,692,333],[1038,346,1448,735,1305,701,336],
      [0,743,350,1086,192,1053,300],[355,748,727,1086,533,1050,296],
      [735,698,1036,1086,899,1057,288],[1036,755,1448,1086,1276,1055,291]
    ],
    boss:[
      [0,0,514,482,298,436,435],[514,0,1033,492,778,448,433],
      [1033,0,1536,491,1266,452,439],[0,491,477,1024,240,980,437],
      [477,499,1021,1024,800,950,425],[1021,497,1536,1024,1283,980,438]
    ]
  }
  const emerald='#49f5a2', violet='#cd79ff'
  const ink = '#100909', gold = '#ffce64', cyan='#78ffeb'
  const rand = (a,b)=>a+(b-a)*Math.random()
  const easeOut = t=>1-(1-t)**3
  function poly(c,pts,color){
    c.beginPath()
    c.moveTo(pts[0],pts[1])
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
    c.closePath()
    if(color){c.fillStyle=color;c.fill()}
  }
  function oval(c,x,y,rx,ry,color){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=color;c.fill()
  }
  function ring(c,x,y,rx,ry,color,w=2){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  function font(c,str,x,y,size,fill,weight=900,italic=false,limit=0,tracking=0){
    c.save()
    c.translate(x,y)
    if(italic)c.transform(1,0,-.14,1,0,0)
    c.font=weight+' '+size+'px Georgia, "Songti SC", serif'
    if(en&&limit){
      if(tracking)c.letterSpacing=tracking+'px'
      const width=c.measureText(str).width
      if(width>limit)c.scale(limit/width,limit/width)
    }
    c.textBaseline='middle'
    c.textAlign='center'
    c.lineJoin='round'
    c.lineWidth=size*.16
    c.strokeStyle=ink
    c.strokeText(str,1,2)
    c.fillStyle=fill
    c.fillText(str,0,0)
    c.restore()
  }
  function spark(c,x,y,len,col,angle=0){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(len,len)
    poly(c,[0,-1,.095,-.12,.72,0,.095,.1,0,1,-.09,.1,-.71,0,-.1,-.1],col)
    c.restore()
  }
  function stamp(w,h){
    const cv=document.createElement('canvas')
    cv.width=w;cv.height=h
    return cv
  }
  // Downsample high-resolution sheets in stages on load. Small sprites then
  // retain the painted highlights without aliasing when running on GPU canvas.
  function reduced(img,width,height){
    let source=img
    while(source.width>width*1.65&&source.height>height*1.65){
      const half=stamp(Math.ceil(source.width/2),Math.ceil(source.height/2))
      half.getContext('2d').drawImage(source,0,0,half.width,half.height)
      source=half
    }
    const resized=stamp(width,height)
    const c=resized.getContext('2d')
    c.imageSmoothingQuality='high'
    c.drawImage(source,0,0,width,height)
    return resized
  }
  let contact
  function glowGround(c,x,y,w,h){
    if(!contact){
      contact=stamp(128,56)
      const ctx=contact.getContext('2d')
      ctx.scale(1,56/128)
      const f=ctx.createRadialGradient(64,64,0,64,64,64)
      f.addColorStop(0,'#070310db');f.addColorStop(.45,'#070311a6')
      f.addColorStop(.71,'#0b04115c');f.addColorStop(1,'#0b041100')
      ctx.fillStyle=f;ctx.fillRect(0,0,128,128)
    }
    c.drawImage(contact,x-w,y-h,w*2,h*2)
  }
  const glows={}
  function glow(c,x,y,rx,ry,color,alpha){
    if(alpha<.006)return
    let sprite=glows[color]
    if(!sprite){
      sprite=glows[color]=stamp(160,160)
      const g=sprite.getContext('2d')
      const f=g.createRadialGradient(80,80,0,80,80,80)
      f.addColorStop(0,color)
      f.addColorStop(.28,color+'98')
      f.addColorStop(.68,color+'2c')
      f.addColorStop(1,color+'00')
      g.fillStyle=f;g.fillRect(0,0,160,160)
    }
    c.save()
    c.globalCompositeOperation='lighter'
    c.globalAlpha*=min(1,alpha)
    c.drawImage(sprite,x-rx,y-ry,rx*2,ry*2)
    c.restore()
  }
  function frameSet(art){
    // WebGL supplies most poses. Store just the registration data until a
    // painted frame actually appears, including after a GPU context loss.
    const result={}
    for(const [sheet,rects] of Object.entries(frames)){
      result[sheet]=rects.map(([x,y,x1,y1,cx,cy,h])=>{
        const w=x1-x,ht=y1-y
        return {sheet,art,x,y,cx:cx-x,cy:cy-y,h,w,ht,sizes:[]}
      })
    }
    return result
  }
  function tint(f,col){
    if(!f[col]){
      const cv=f[col]=stamp(f.w,f.ht), ctx=cv.getContext('2d')
      ctx.drawImage(f.sizes[0],0,0)
      ctx.globalCompositeOperation='source-in'
      ctx.fillStyle=col;ctx.fillRect(0,0,f.w,f.ht)
    }
    return f[col]
  }
  let actorRatio=1,pixelScale=1
  function sprite(c,f,x,y,h,sign,hit=0,shade){
    if(!f.sizes[0]){
      const base=stamp(f.w,f.ht)
      base.getContext('2d').drawImage(f.art[f.sheet],f.x,f.y,f.w,f.ht,0,0,f.w,f.ht)
      f.sizes.push(base)
    }
    const sc=h/f.h
    c.save()
    c.translate(x,y)
    c.scale(sc*sign*actorRatio,sc)
    let i=0
    while(sc*pixelScale*(2**i)<.63&&i<3)i++
    if(!f.sizes[i])f.sizes[i]=reduced(f.sizes[0],Math.ceil(f.w/2**i),Math.ceil(f.ht/2**i))
    c.drawImage(shade?tint(f,shade):f.sizes[i],-f.cx,-f.cy,f.w,f.ht)
    if(hit>0){
      c.globalAlpha*=min(1,hit)
      c.drawImage(tint(f,'#fff9d6'),-f.cx,-f.cy)
    }
    c.restore()
  }

  class BattleView {
    static createRig(){
      try{return new scope.BronzeHero()}catch(error){
        console.warn('Using the painted animation sheets.',error)
        return null
      }
    }
    constructor(canvas,art,rig=BattleView.createRig()){
      this.canvas=canvas
      this.c=canvas.getContext('2d',{alpha:false})
      this.art=art
      this.air=new scope.TempleAir(art)
      this.ink=new scope.Inscriptions()
      this.herald=new scope.Herald(art)
      this.blades=new scope.AshImpacts.BladeTrail()
      this.rig=rig
      this.frames=frameSet(art)
      this.weaponAxe=reduced(art.labrys,156,156)
      this.splashes=reduced(art.tides,452,452)
      // The two rows of the brush sheet have different heights. Split at the
      // empty gutter (row 578), never at the arithmetic half of the atlas.
      this.strokes=reduced(art.impact,878,878)
      this.budget=2500000
      this.slowFrames=0
      this.clock=0
      this.motion=true
      this.reset()
      const random=makeRandom(19)
      this.dust=Array.from({length:155},(_,i)=>({
        x:i<105?(i%2?1600:0)+(i%2?-1:1)*random()*252:random()*1600,
        y:random(),phi:random()*TAU,v:.046+random()*.12,len:random()*4.4+1
      }))
    }
    reset(){
      this.rig?.reset()
      this.fall=null
      this.ink.clear()
      this.herald.reset()
      this.blades.clear()
      this.wheel=new scope.AshImpacts.FireWheel()
      this.fx=[];this.embers=[];this.numbers=[];this.trails=[]
      this.shake=0;this.hurtTime=0;this.freeze=0;this.fired=0
      this.rubble=[];this.shards=[];this.cutIn=null;this.slow=0
      this.ghostClock=0;this.footTime=0
      this.launch=new WeakMap()
    }
    resize(reel=false){
      const {width,height}=reel?{width:1600,height:900}:this.canvas.getBoundingClientRect()
      const ratio=reel?1:min(window.devicePixelRatio||1,Math.sqrt(this.budget/(width*height)),2.5)
      this.backdrop=null
      this.canvas.width=Math.round(width*ratio)
      this.canvas.height=Math.round(height*ratio)
      this.sx=this.canvas.width/1600;this.sy=this.canvas.height/900
      actorRatio=this.sy/this.sx
      pixelScale=this.sy
      // A portrait phone has fewer pixels across each silhouette. Let the
      // helmets and weapon hands read without changing the hit volumes.
      const boost=actorRatio>1.22?1+.088*clamp((620-width)/140,0,1):1
      this.actorScale=clamp(boost/Math.sqrt(actorRatio),.59,1.095)
      this.c.imageSmoothingEnabled=true
      this.c.imageSmoothingQuality='medium'
    }
    adapt(dt){
      if(dt>.030)this.slowFrames++
      else this.slowFrames=max(0,this.slowFrames-.6)
      if(this.slowFrames<26)return
      this.slowFrames=0
      const limit=Math.round(this.canvas.width*this.canvas.height*.73)
      if(limit<770000||limit>=this.budget)return
      this.budget=limit
      this.resize()
    }
    fxAdd(e,duration){
      const fx={...e,duration,t:0,seed:floor(rand(1,1e8))}
      this.fx.push(fx)
      return fx
    }
    text(x,y,value,col,size,duration=.72,drift=0,tag){
      this.numbers.push({x,y,value,col,size,duration,t:0,drift,tag})
    }
    scatter(x,y,n,color,velocity=280,angle=null,long=false){
      for(let i=0;i<n;i++){
        const a=angle==null?rand(0,TAU):angle+rand(-1.05,1.05)
        const v=velocity*rand(.18,1.23),life=rand(.19,.54)
        this.embers.push({x,y,vx:cos(a)*v,vy:sin(a)*v*.78-65,
          t:0,life,color:i%5?color:'#fffae3',size:rand(1,3.6),len:rand(.02,long?.114:.057)})
      }
      if(this.embers.length>450)this.embers.splice(0,this.embers.length-450)
    }
    quake(mag){if(this.motion)this.shake=max(this.shake,mag)}
    handle(e){
      switch(e.name){
        case 'room':this.reset();break
        case 'equip':this.scatter(800,480,16,e.weapon==='axe'?cyan:gold,255);break
        case 'shoot':this.scatter(e.x,e.y-60,11,gold,280,e.a,true);break
        case 'rain':this.fxAdd(e,.27);this.scatter(e.x,e.y,15,gold,279);break
        case 'ripple':this.fxAdd(e,.35);this.scatter(e.x,e.y,12,cyan,330);break
        case 'pot':
          this.scatter(e.x,e.y-30,21,e.kind==='gold'?gold:e.kind==='green'?emerald:'#f67722',225)
          this.shards.push(this.fxAdd(e,.53))
          if(this.shards.length>18)this.shards.shift()
          break
        case 'pillar':this.fxAdd(e,.375);this.quake(6);break
        case 'counter':
          if(this.motion)this.fxAdd(e,.31)
          this.text(e.x,e.y-123,en?'2× Riposte':'双倍反击',gold,32,.7)
          this.scatter(e.x,e.y-69,18,cyan,350,e.a,true);break
        case 'ultimate':
          this.cutIn={...e,duration:.64,t:0}
          this.quake(12);this.slow=.57
          this.scatter(e.x,e.y-73,60,e.weapon==='axe'?cyan:gold,418,null,true)
          break
        case 'hit':
          this.scatter(e.x,e.y-42,e.crit?22:12,e.kind==='bolt'?'#de9dff':'#ff9538',e.big?430:300,e.a,true)
          this.fxAdd(e,.156)
          this.ink.damage(this.numbers,e,this.actorScale)
          this.quake(e.crit||e.big?6.5:3)
          if(e.kind==='sword')this.freeze=max(this.freeze,e.big?.053:.03)
          else if(e.kind==='axe'||e.kind==='arrow')this.freeze=max(this.freeze,e.crit?.026:.012)
          break
        case 'hurt':
          this.hurtTime=.42
          this.scatter(e.x,e.y-55,18,'#ff2412',330,e.a,true)
          this.text(e.x,e.y-110,'−'+e.damage,'#ff7860',40,.8,42)
          this.quake(10);this.freeze=.064
          break
        case 'slash':
          if(!e.spin)this.fxAdd(e,e.enemy?.21:e.index===2?.305:.217)
          break
        case 'burst':
          this.fxAdd(e,.53)
          this.scatter(e.x,e.y-35,45,e.kind==='soul'||e.kind==='undertow'?cyan:e.kind==='shade'?'#c791ff':'#ff9c23',e.r*2.6,null,true)
          this.quake(e.kind==='nova'?12:6)
          break
        case 'bolt':this.fxAdd(e,.245);break
        case 'beam':{
          const mesh=this.rig?.lineup.actors.find(m=>m.actor.id===e.sourceId)
          const size=mesh?types.g.h*(mesh.actor.elite?1.19:1)*this.actorScale/mesh.h:0
          this.fxAdd({...e,dx:mesh?mesh.joints[15]*size*actorRatio:0,dy:mesh?mesh.joints[16]*size:-24},.35)
          this.quake(5)
          break
        }
        case 'guard':
          this.text(e.x,e.y-121,en?'Ward':'庇护',gold,34,.74)
          this.scatter(e.x,e.y-58,27,gold,329,null,true)
          break
        case 'block':case 'unseal':
          this.numbers=this.numbers.filter(n=>n.tag!=='block')
          if(e.name==='block')this.text(e.x,e.y-130*this.actorScale,en?'Blocked':'王盾抵挡',gold,27,.55,0,'block')
          this.herald.blocked=e.name==='block'?this.clock:-1
          break
        case 'sever':
          this.fxAdd(e,.56)
          this.quake(5.7)
          this.scatter(e.x,e.y-25,25,cyan,320,e.a+PI,true)
          this.text(e.x,e.y-103,en?'Severed':'斩断',cyan,37,.67,10)
          break
        case 'snap':this.fxAdd(e,.425);break
        case 'dash':
          this.scatter(e.x,e.y-35,22,cyan,360,e.a+PI,true)
          this.fxAdd(e,.245)
          this.ghostClock=0
          break
        case 'vanish':
          if(e.type==='h'){
            this.fall=new scope.AshOath(e,this.rig?.lineup.kneel(e.victim))
            this.quake(7);this.freeze=.079
            this.scatter(e.x,e.y-61,52,'#ffbf63',367,null,true)
            this.slow=0;this.cutIn=null
            break
          }
          if(e.type==='k'){
            this.fall=new scope.AshFall.Fall(e,this.rig?.lineup.kneel(e.victim))
            this.quake(9);this.freeze=.112
            this.scatter(e.x,e.y-63,69,'#ffd75e',416,null,true)
            this.slow=0;this.cutIn=null
            break
          }
          if(e.type==='a')this.rubble.push({x:e.x,y:e.y})
          this.scatter(e.x,e.y-41,30,e.type==='b'?'#ff5321':cyan,355)
          this.fxAdd({...e,remains:this.rig?.remains(e.victim,this.actorScale,actorRatio)},.49)
          break
        case 'rush':this.scatter(e.x,e.y-15,18,'#ff5621',240,e.a+PI);break
        case 'deflect':case 'rise':this.scatter(e.x,e.y-28,10,cyan,230);break
        case 'heal':this.text(e.x-18,e.y-108,'+'+e.amount,cyan,27,.85,-35);break
        case 'coin':this.text(e.x+19,e.y-58,'+'+e.value,gold,23,.64,42);break
        case 'evade':
          this.text(e.x,e.y-125,en?'Perfect Dodge':'完美闪避',cyan,34,.79,-30)
          this.slow=.30
          this.fxAdd(e,.4)
          this.scatter(e.x,e.y-40,22,cyan,419,null,true)
          break
        case 'clear':this.fired=.4;break
      }
    }
    tick(dt,g){
      this.clock+=dt
      if(this.cutIn&&(this.cutIn.t+=dt)>=this.cutIn.duration)this.cutIn=null
      this.slow=max(0,this.slow-dt)
      this.shake=max(0,this.shake-40*dt)
      this.hurtTime=max(0,this.hurtTime-dt)
      this.fired=max(0,this.fired-dt)
      // The first hit fires immediately. Drag the ink and cinders through
      // the held pose, then accelerate them back into the next strike.
      const inkStep=this.motion&&this.cutIn?dt*(.29+.71*(this.cutIn.t/this.cutIn.duration)**2):dt
      for(const k of ['fx','numbers','trails']){
        const collection=this[k]
        for(const e of collection)e.t+=k==='fx'?inkStep:dt
        this[k]=collection.filter(e=>e.t<e.duration)
      }
      for(const s of this.embers){
        s.t+=inkStep;s.x+=s.vx*inkStep;s.y+=s.vy*inkStep
        s.vx*=Math.exp(-3.3*inkStep)
        s.vy=s.vy*Math.exp(-2*inkStep)+inkStep*320
      }
      this.embers=this.embers.filter(s=>s.t<s.life)
      const p=g.p
      this.rig?.step(p,dt,this.clock,pixelScale,g.state,!this.motion,g,actorRatio,this.actorScale)
      // A lethal trade can end the run in the same simulation step.
      // Do not show a victory camera, or cover the last-strike replay.
      if(this.fall&&g.state==='dead')this.fall=null
      if(this.fall){
        const old=this.fall.t
        this.fall.advance(dt,g,this.actorScale,actorRatio,this.motion)
        const at=this.fall.oath?.627:.56
        if(old<at&&this.fall.t>=at)this.quake(5.7)
      }
      this.herald.step(dt,g,this.motion,this.rig,this.actorScale,actorRatio,this.clock)
      this.wheel.step(p,this.rig,this.actorScale,actorRatio,dt,this.motion)
      this.blades.step(p,this.rig,this.actorScale,actorRatio,this.clock,this.motion)
      this.ghostClock-=dt
      if((p.dash||p.weapon==='sword'&&p.swing&&p.swing.age/p.swing.duration<.49)&&this.ghostClock<=0){
        this.ghostClock=p.dash?.021:.046
        this.trails.push({x:p.x,y:p.y,f:this.rig?null:this.pose(p),img:this.rig?.echo(p.dash>0),face:p.face,t:0,duration:p.dash?.214:.102,dash:p.dash>0})
      }
      this.footTime-=dt
      const rig=this.rig
      if(g.state==='fight'&&p.moving&&!p.dash&&(rig?rig.landing>=0&&rig.run>.46:this.footTime<=0)){
        this.footTime=.12
        const joint=rig&&(3+rig.landing)*3
        this.scatter(p.x+(rig?rig.joints[joint]*this.actorScale*actorRatio:-8*p.face),
          p.y+(rig?rig.joints[joint+1]*this.actorScale:0),3,'#be976a',42)
      }
      // Register thrown weapons only once, at the moment they clear the hand.
      // Collision, projectile lifetime and return paths stay on the floor map.
      if(rig)for(const b of g.projectiles){
        if((b.kind==='wisp'||b.kind==='fire')&&b.sourceId!=null&&b.age<.1&&!this.launch.has(b)){
          const caster=g.foes.find(e=>e.id===b.sourceId),mesh=caster&&rig.monster(caster)
          if(mesh&&caster.type==='h'&&caster.skill==='breath'){
            const q=types.h.h*this.actorScale/mesh.h
            const dir=sin(b.angle-caster.dir),i=abs(dir)<.23?18:dir<0?21:24
            // Follow each muzzle for the brief ejection, then preserve the
            // projectile's floor path. The bite marker remains on the floor.
            this.launch.set(b,{x:mesh.joints[i]*q*actorRatio,y:mesh.joints[i+1]*q+26,breath:true})
          }else if(mesh&&caster.type==='m'){
            const q=types.m.h*(caster.elite?1.19:1)*this.actorScale/mesh.h
            this.launch.set(b,{x:mesh.joints[15]*q*actorRatio,y:mesh.joints[16]*q+26})
          }
        }
        const arrow=b.kind==='arrow'
        if(b.age>.12||(!arrow&&b.kind!=='axe')||this.launch.has(b))continue
        const index=arrow?6:3
        this.launch.set(b,{x:rig.joints[index]*this.actorScale*actorRatio,
          y:rig.joints[index+1]*this.actorScale+(arrow?51:49)})
      }
    }
    background(c,g){
      const t=this.clock,l=g.level,heat=g.stage.color,art=g.stage.art
      if(!this.backdrop||this.scene!==art){
        const {width,height}=this.canvas
        const cv=this.backdrop=stamp(width,height)
        this.scene=art
        const ctx=cv.getContext('2d',{alpha:false})
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(this.art[art],0,0,width,height)
        const darkness=ctx.createLinearGradient(0,0,0,height)
        darkness.addColorStop(0,'#03010885')
        darkness.addColorStop(.19,'#05020900')
        darkness.addColorStop(.6,'#0c01050c')
        darkness.addColorStop(.87,'#09040627')
        darkness.addColorStop(1,'#020001bc')
        ctx.fillStyle=darkness;ctx.fillRect(0,0,width,height)
      }
      c.drawImage(this.backdrop,0,0,1600,900)
      this.air.draw(c,art,t,this.motion)
      const quiet=art==='vault'||art==='garden'||art==='arena'
      const strength=quiet?.25:.55
      for(const side of [0,1]){
        const x=side?1570:30
        glow(c,x,392+sin(t+side)*145,295,420,heat,strength*(.36+sin(t*2.93+side)*.067))
        glow(c,x,610+cos(1.3*t+side)*210,296,418,heat,strength*(.21+cos(t*4)*.04))
        if(art==='port')this.flame(c,side?1125:476,123,'#ff4511',side?3:0)
        if(art==='chamber')this.flame(c,side?1122:478,132,'#03f5ca',side?3:0)
        if(art==='eclipse')this.flame(c,side?1240:366,118,'#ff5011',side?3:0)
      }
      if(quiet)return
      c.save()
      c.globalCompositeOperation='lighter'
      for(const s of this.dust){
        const f=(s.y+t*s.v)%1, y=907-920*f
        const x=s.x+18*sin(s.phi+f*10)+f*39
        const v=s.len*(.94+.28*sin(s.phi+8*t))
        c.globalAlpha=sin(f*PI)*(.56+.36*sin(s.phi+4.6*t))
        const a=art==='port'?'#56edde':l===3||art==='vault'?'#ffda68':s.len<3?'#ff3007':'#ffa434'
        poly(c,[x-v*.28,y+v,x+v*.34,y,x+v*.5,y-v*1.25,x-v*.33,y-v*.16],a)
        if(s.len>3.3)glow(c,x,y,12,14,heat,.68)
      }
      c.restore()
    }
    flame(c,x,y,col,offset){
      const t=this.clock+offset
      glow(c,x,y-27,159,157,col,.32+.085*sin(t*9)+.038*cos(t*15))
      glow(c,x,y+102,130,55,col,.07+.033*sin(t*4.6))
      c.save()
      c.globalCompositeOperation='lighter'
      for(let i=0;i<12;i++){
        const phase=(t*(.55+(i%3)*.23)+i*.172)%1, h=phase*120
        const px=x+19*sin(i*34)+sin(phase*8+i)*7,py=y-h
        c.globalAlpha=.8*sin(PI*phase)
        poly(c,[px-1.7,py+4,px+1,py-5,px+2.1,py-4,px+1,py+2],col)
      }
      for(let i=0;i<5;i++){
        const tm=t*6+i*2.34,s=x+sin(i*.83+2)*17,h=46+20*sin(tm)+27*cos(t*3+i)
        c.globalAlpha=.13+.075*cos(i+t*8)
        c.fillStyle=col;c.beginPath()
        c.moveTo(s-15,y)
        c.bezierCurveTo(s-16,y-27,s+sin(tm)*24,y-h*.4,s+cos(tm)*24,y-h)
        c.bezierCurveTo(s+28,y-h*.4,s+4,y-16,s+14,y)
        c.fill()
      }
      c.restore()
    }
    pose(p){
      const fr=this.frames.hero,sw=p.swing
      if(p.weapon!=='sword'){
        const bow=p.weapon==='bow',sprites=this.frames[bow?'archer':'reaver']
        let i=p.moving?1+floor(p.anim/1.5)%2:0
        if(p.dash)i=3
        else if(p.novaPose)i=bow?7:4
        else if(sw){
          const f=sw.age/sw.duration
          i=bow?(f<.18?4:f<.36?5:f<.71?6:0):(f<.265?4:f<.36?5:f<.77?6:7)
        }
        return sprites[i]
      }
      if(p.ult)return fr[[4,6,7,5,11,8][floor(p.ult*17)%6]]
      if(p.dash)return fr[p.back?10:3]
      if(p.novaPose)return fr[p.novaPose>.235?5:7]
      if(sw){
        const f=sw.age/sw.duration
        if(p.back&&f>.24)return fr[f<.78?11:8]
        const stages=sw.index===1?[7,4,6,5]:sw.index===2?[5,4,6,7]:[4,5,6,7]
        return fr[stages[f<.125?0:f<.27?1:f<.52?2:3]]
      }
      if(p.moving)return this.frames.stride[(p.back?4:0)+floor(p.anim)%4]
      return fr[p.back?8:0]
    }
    hero(c,p,g){
      const {x,y,face}=p
      const t=this.clock
      const still=!p.moving&&!p.dash&&!p.swing&&!p.novaPose
      const bob=still?sin(t*3.22)*1.95:p.moving&&!p.swing?-abs(sin(p.anim*PI/2))*6:0
      const h=135*this.actorScale
      const f=this.rig?null:this.pose(p)
      const ready=g.state==='ready'
      if(!p.dash){
        glow(c,x,y-61,122,119,'#ff5c12',.17+.04*sin(t*5))
        ring(c,x,y,54,18,'#180806',4.8)
        ring(c,x,y,54,18,'#ffd467',2.35)
        glow(c,x,y,91,32,'#ff980c',.29)
        c.save()
        c.translate(x,y);c.scale(1,.36);c.rotate(p.bearing)
        poly(c,[50,-10,70,0,50,10,54,0],'#ffda6a')
        c.restore()
      }
      c.save()
      if(p.invul>0&&!p.dash&&p.flash<.02){
        c.globalAlpha=.91+.085*cos(p.invul*13)
        glow(c,x,y-60,103,113,cyan,.27)
      }
      if(p.dash)glow(c,x,y-60,115,105,cyan,.29)
      if(this.rig)this.rig.draw(c,x,y,this.actorScale*actorRatio,this.actorScale,p.flash*3.4)
      else sprite(c,f,x,y+bob,h,face,p.flash*3.4)
      c.restore()
      if(ready&&!g.seals.some(s=>abs(s.x-x)<64&&abs(s.y+40-(y-h-27))<37)){
        const a=y-h-27+4*sin(t*3.45)
        glow(c,x,a,30,30,'#ff8d00',.52)
        poly(c,[x-14,a-8,x,a-3,x+14,a-8,x,a+11],'#201008')
        poly(c,[x-11,a-6,x,a-1,x+11,a-6,x,a+8],'#ffe696')
        poly(c,[x,a-1,x+11,a-6,x,a+8],'#ed8d20')
      }
      if(still&&!p.back&&p.weapon==='sword'){
        const n=t%2.9
        if(n<.7){
          const j=n/.7
          const m=this.rig?.joints
          const xx=x+(m?m[3]+(m[15]-m[3])*j:face*(-14+j*51))*this.actorScale*actorRatio
          const yy=y+(m?m[4]+(m[16]-m[4])*j:bob-36+j*33)*this.actorScale
          glow(c,xx,yy,29,28,'#ffda78',.88*sin(j*PI))
          spark(c,xx,yy,18*sin(j*PI),'#fffde4',.3+j)
        }
      }
    }
    enemy(c,e){
      const t=this.clock,spec=types[e.type],mage=e.type==='m',boss=e.type==='k'
      const rush=e.state==='rush',winding=e.state==='wind',release=e.state==='recover'
      let i=e.move||rush?1:0
      if(!rush&&winding)i=2
      if(release&&e.wait>e.duration*.38)i=3
      const h=spec.h*(e.elite?1.19:1)*this.actorScale
      const x=e.x,y=e.y
      const bob=mage?-6+6*sin(t*3.2+e.id):e.move?-4*abs(sin(e.anim*PI/2)):1.6*sin(e.id+3.1*t)
      let f
      const actor=this.rig?.monster(e)
      let jump=0
      if(e.type==='h'){
        i=e.move?1+floor(e.anim*.7)%2:0
        if(winding)i=e.skill==='breath'?5:3
        if(rush)i=2
        if(winding&&e.skill==='pounce'&&e.wait<.29){
          jump=actor?actor.lift:144*sin(PI*e.wait/.29)
          i=4
        }
        if(release)i=3
        f=this.frames.beast[i]
      }else if(e.type==='v'){
        f=this.frames.relics[e.move&&sin(t*23)>-.38?5:4]
        jump=actor?actor.lift:7+5*sin(t*8)
        glow(c,x,y-62,149,135,gold,.31)
      }else if(e.type==='a'){
        f=this.frames.serpent[e.hp<e.maxHp*.5?6:sin(t*4)>.33?5:4]
      }else if(e.type==='g'){
        f=this.frames.serpent[i]
      }else if(boss){
        if(winding)i=e.skill==='summon'||e.skill==='fan'?5:e.skill==='smash'?3:2
        if(rush||i===3&&!winding)i=4
        if(e.move)i=floor(e.anim)%2
        f=this.frames.boss[i]
      }else if((e.move||rush)&&!mage){
        f=this.frames.march[(e.type==='s'?0:4)+floor(e.anim)%4]
      }else f=this.frames.foes[({s:0,m:4,b:8})[e.type]+i]
      if(e.state==='rise'){
        const part=1-e.wait/e.duration
        glow(c,x,y,122*part,75,cyan,.68)
        ring(c,x,y,53,21,cyan,2)
        c.save()
        c.globalAlpha=part*.88
        if(actor)this.rig.draw(c,x,y,h/actor.h*actorRatio,h/actor.h,.84,e,cyan)
        else sprite(c,f,x,y,h,-e.face,.84,cyan)
        c.restore()
        return
      }
      if(mage||e.type==='s')glow(c,x,y-h*.65,85,80,'#07ffe4',mage?.12:.09)
      if(e.elite||e.phase===2)glow(c,x,y-h*.47,h*.73,h*.82,'#ff2710',.33)
      if(actor&&e.type==='s')actor.smoke(c,x,y,h/actor.h,actorRatio,this.clock*(this.motion?1:.27))
      if(actor)this.rig.draw(c,x,y-jump,h/actor.h*actorRatio,h/actor.h,e.hit*6.4,e)
      else sprite(c,f,x,y+bob-jump,h,-e.face,e.hit*7.8)
      if(actor&&e.type==='h'){
        const v=actor.joints,k=h/actor.h
        const howling=winding&&e.skill==='breath'?(1-e.wait/e.duration):0
        const rage=e.phase===2?.15:0
        glow(c,x+v[15]*k*actorRatio,y-jump+v[16]*k-11*k,41*k,44*k,'#ff3b04',.54+rage)
        if(sin(actor.face)>-.35)for(let j=0;j<3;j++){
          const a=18+j*3
          const gain=clamp((sin(actor.face)+.35)*1.43,0,1)
          const heat=24+howling*29
          const xx=x+v[a]*k*actorRatio,yy=y-jump+v[a+1]*k
          glow(c,xx,yy,heat*k,heat*k,'#ff3206',gain*(.37+howling*.35+rage))
          if(howling>.21)spark(c,xx,yy,14*k*howling,'#ffed92',t*2.4+j)
        }
      }
      if(e.burn>0){
        glow(c,x,y-h*.37,84,104,'#ff4400',.42)
        for(let n=0;n<7;n++){
          const z=(t*2+n*.43)%1,xx=x+sin(n*5)*31
          poly(c,[xx-6,y-12-z*63,xx+sin(t*7+n)*14,y-35-z*80,xx+6,y-10-z*63],n%2?'#ff5211ad':'#ffe375d0')
        }
      }
      if(e.mark>0){
        ring(c,x,y-h*.74,16,16,'#fff3c7',2.5)
        spark(c,x,y-h*.74,25,gold,t*.67)
      }
      if(e.type==='v'||e.core||e.champion){
        const top=y-h-(e.type==='v'?46:33)
        glow(c,x,top,24,24,gold,.82)
        spark(c,x,top,10+sin(t*4)*3,'#fff5b4')
      }
      if(e.type==='a'){
        const height=actor?-actor.joints[16]*h/actor.h:h*.76
        const color=e.core?'#ff5121':'#ff2012'
        glow(c,x,y-height,69,72,color,.38+.12*sin(t*4))
        spark(c,x,y-height,11+sin(t*5)*6,'#fff5b0',.36)
      }else if(actor&&e.type==='v'){
        const k=h/actor.h,v=actor.joints
        glow(c,x+v[15]*k*actorRatio,y+v[16]*k-jump,22,21,'#ff3420',.47)
      }
      if(e.type==='g'){
        if(actor){
          const v=actor.joints,k=h/actor.h
          const u=winding?1-e.wait/e.duration:0
          const xx=x+v[15]*k*actorRatio,yy=y+v[16]*k
          const gain=release?clamp(1-e.wait/e.duration*2.3,0,1):1
          glow(c,xx,yy,48+u*22,53+u*20,'#b72afc',(.46+.35*u)*gain)
          if(winding){
            spark(c,xx,yy,(8+u*18)*k,'#fbdcff',t*2)
            c.save();c.translate(xx,yy);c.rotate(t*1.7)
            for(let i=0;i<3;i++){
              c.rotate(TAU/3)
              const d=(21+u*5)*k
              poly(c,[d,-8,d+4,0,d,5,d-2,0],'#ec9dfa')
            }
            c.restore()
          }
        }else glow(c,x+h*.31*actorRatio*e.face,y-(winding?.87:.54)*h,65,68,'#d346ff',winding?.76:.34)
      }
      if(mage){
        const yy=winding?.92:.55
        const xx=winding?.12:i===3?.56:.13
        const size=winding?57+18*(1-e.wait/e.duration):38+cos(t*5)*6
        const light=winding?'#ff1252':actor||e.elite?'#ff4a23':cyan
        if(!actor)glow(c,x+xx*h*e.face,y+bob-h*yy,size,size,light,.56)
        else{
          const v=actor.joints,k=h/actor.h,x1=x+v[15]*k*actorRatio,y1=y+v[16]*k
          const gain=release?clamp(1-e.wait/e.duration*1.87,0,1):1
          glow(c,x1,y1,size,size,light,.67*gain)
          glow(c,x+(v[9]+v[12])*.5*k*actorRatio,y+(v[10]+v[13])*.5*k,57*k,57*k,e.elite?'#ff812d':cyan,.31)
          if(winding){
            spark(c,x1,y1,(12+10*(1-e.wait/e.duration))*k,'#fff4a8',t*3)
            c.save();c.translate(x1,y1);c.rotate(-t*1.42)
            c.beginPath()
            c.ellipse(0,0,23*k,14*k,0,.52,5.23)
            c.lineWidth=1.8;c.strokeStyle=light;c.stroke()
            spark(c,20*k,7*k,6*k,'#ffffee')
            c.restore()
          }
        }
      }
      if(e.type==='s'){
        const dx=actor?actor.joints[0]*h/actor.h*actorRatio:e.face*17
        const dy=actor?actor.joints[1]*h/actor.h:-h*.87
        glow(c,x+dx,y+dy,51,45,e.elite?'#ff4509':'#10ffc9',.25+.06*sin(t*6+e.id))
      }
      if(winding&&e.wait<.22&&!(e.type==='h'&&e.skill==='pounce')&&!('mg'.includes(e.type)&&actor)){
        spark(c,x+e.face*16,y-h*.79,22,'#fffadb',t*3)
        glow(c,x,y-h*.74,62,62,'#ff3117',.75)
      }
    }
    healthBar(c,e){
      const label=this.ink.bars.get(e)
      if(!label||label.opacity<.035||e.hp<=0)return
      const w=label.width
      c.save()
      c.globalAlpha=label.opacity
      c.translate(label.x,label.y)
      const a=w/2
      poly(c,[-a-4,0,-a-9,-5,a+9,-5,a+4,0,a+9,5,-a-9,5],'#100b0b')
      poly(c,[-a-1,-3,a+1,-3,a+3,0,a+1,3,-a-1,3,-a-3,0],'#471418')
      const bar=clamp(e.hp/e.maxHp,0,1)*w
      c.fillStyle=e.elite?'#ffa21b':'#d82b31';c.fillRect(-a,-2.5,bar,5)
      c.fillStyle=e.elite?'#fff2a5':'#ff745b';c.fillRect(-a,-2.5,bar,1.4)
      for(const s of [-1,1])poly(c,[s*a,0,s*(a+5),-4,s*(a+3),0,s*(a+5),4],e.elite?gold:'#ae7951')
      if(e.elite)poly(c,[-9,-16,-4,-12,0,-20,4,-12,9,-16,6,-7,-6,-7],gold)
      c.restore()
    }
    orbit(c,q,g,back){
      const p=g.p
      if((q.y<p.y)!==back)return
      c.save()
      if(this.fall)c.globalAlpha*=clamp(1-this.fall.t*2.4,0,1)
      // Trails follow the ellipse of the moving radius. The axes spin in
      // screen space. The back half of each arc is occluded by the player.
      const r=hypot(q.x-p.x,(q.y-p.y)/Z)
      const age=this.clock,k=this.actorScale
      const h=(q.blade?51:48)*k
      const end=q.a,span=q.blade?.56:-.74
      const light=q.blade?'#73fff2':'#ecb5ff'
      c.save()
      c.translate(p.x,p.y-h);c.scale(1,Z)
      c.beginPath()
      for(let j=0;j<=8;j++){
        const u=j/8,a=end-span*u,v=r*(1-u*.043)
        c.lineTo(v*cos(a),v*sin(a))
      }
      for(let j=8;j>=0;j--){
        const u=j/8,a=end-span*u,v=r*(1-u*.043)-16*k*(1-u)
        c.lineTo(v*cos(a),v*sin(a))
      }
      c.closePath()
      c.fillStyle=q.blade?'#16d9be70':'#c373ea78'
      c.fill()
      c.lineWidth=1.47
      c.beginPath();c.arc(0,0,r+3,end-span,end,span<0)
      c.strokeStyle=light;c.stroke()
      c.restore()
      const size=min(k,1/actorRatio)
      // Leave the sword hand and helmet readable when the radius contracts.
      if(q.blade)this.axe(c,q.x,q.y-h,1,.82*size,q.a+age*12.7,g.legacy.forge,.64)
      else{
        glow(c,q.x,q.y-h,50*size,48*size,violet,.81)
        c.save();c.globalCompositeOperation='lighter'
        c.translate(q.x,q.y-h);c.scale(actorRatio*size,size);c.rotate(age*4)
        c.globalAlpha*=.9
        c.drawImage(this.splashes,226,226,226,226,-31,-31,62,62)
        c.restore()
      }
      c.restore()
    }
    projectile(c,b,forged=false,p){
      const x=b.x,y=b.y
      if(b.kind==='arrow'||b.kind==='axe'){
        const m=this.launch.get(b),u=clamp(b.age/.154,0,1)
        const k=m?(1-u)*(1-u)*(1+2*u):0
        const xx=m?x+m.x*k:x,yy=m?y+m.y*k:y
        const axe=b.kind==='axe'
        // The flying labrys stays in the world map. When it skims the
        // hero's helmet, leave a contour instead of a mask of white foam.
        c.save()
        const K=this.actorScale
        const dx=(xx-p.x)/(actorRatio*K),dy=(yy-49-p.y)/K+82
        const d=hypot(dx,dy*.89)
        const v=clamp((d-18)/76,0,1),clear=v*v*(3-2*v)
        if(axe)c.globalAlpha*=.31+.69*clear
        if(b.swing?.counter){
          const a=b.angle,xx1=xx-cos(a)*135,yy1=yy-50-Z*sin(a)*135
          c.save()
          c.globalCompositeOperation='lighter'
          c.globalAlpha*=easeOut(min(1,b.age*12))*.78
          poly(c,[xx1,yy1,xx-14*sin(a),yy-50+12*cos(a),xx+14*sin(a),yy-50-12*cos(a)],'#11e7ce')
          spark(c,xx,yy-50,26,'#befbdf',a)
          c.restore()
        }
        if(b.kind==='arrow')this.arrow(c,xx,yy-51,b.angle,b.main?1.14:.87,false,b.age)
        else this.axe(c,xx,yy-49,1,min(1,K),b.heading+PI*.5+b.age*17.5,forged,.35+.65*clear)
        c.restore()
        return
      }
      if(b.kind==='seek'){
        c.save()
        c.globalCompositeOperation='lighter'
        c.translate(x,y-52)
        c.rotate(b.angle)
        poly(c,[-79,0,-12,10,7,0,-12,-10],'#c365ffdb')
        poly(c,[-54,0,0,4,7,0,0,-4],'#ffe8ff')
        c.rotate(this.clock*7)
        c.drawImage(this.splashes,226,226,226,226,-32,-32,64,64)
        c.restore()
        return
      }
      if(b.friend){
        this.arcFx(c,{x,y:y+10,r:50,a:b.angle,arc:2.8,index:0},.37)
        return
      }
      scope.AshCurrents.threat(c,b,this.launch.get(b),glow)
    }
    arrow(c,x,y,a,sc,rain=false,age=1){
      c.save()
      c.translate(x,y);c.scale(sc,sc*(rain?1:Z));c.rotate(a)
      c.scale(.3+.7*clamp(age/.128,0,1),.65+.35*clamp(age/.102,0,1))
      c.globalCompositeOperation='lighter'
      glow(c,-50,0,102,31,'#ffa200',.52)
      c.drawImage(this.splashes,0,263,226,130,-181,-45,194,90)
      spark(c,-10,0,10,'#fffdd6',.3)
      c.restore()
    }
    axe(c,x,y,dir,scale,spin=this.clock*16,forged=false,intensity=1){
      c.save()
      c.translate(x,y);c.scale(scale*dir*actorRatio,scale)
      c.rotate(spin)
      glow(c,0,0,99,99,'#0bffe4',.27*intensity)
      c.save()
      c.globalCompositeOperation='lighter'
      c.globalAlpha*=intensity
      c.drawImage(this.splashes,226,0,226,223,-71,-71,142,142)
      c.restore()
      if(forged){
        for(const side of [-1,1]){
          c.save()
          c.rotate(PI*.5*side)
          c.beginPath();c.arc(0,0,50,-.89,.33)
          c.lineWidth=4.3;c.strokeStyle='#058871';c.stroke()
          c.lineWidth=1.55;c.strokeStyle='#faffc1';c.stroke()
          spark(c,49,12,13,'#e4fff0',.67)
          c.restore()
        }
      }
      c.drawImage(this.weaponAxe,-47,-49,94,94)
      spark(c,27,-30,9,'#fffedb',.27)
      c.restore()
    }
    loot(c,s){
      const x=s.x,y=s.y-24-23*abs(sin(min(1,s.life*3)*PI))
      glow(c,x,y,42,41,'#ffb00a',.69)
      const width=11+11*abs(cos(s.life*10))
      c.save()
      c.translate(x,y);c.rotate(.1)
      c.beginPath();c.ellipse(0,0,width*.49,11.5,0,0,TAU);c.clip()
      c.drawImage(this.art.icons,1097,722,336,339,-width/2,-12,width,24)
      c.restore()
      spark(c,x+4,y-10,9,gold)
    }
    arcFx(c,e,f){
      // A moving nib leaves several tapering ribbons, each shorter than the last.
      const a=e.a, r=e.r*(.84+.18*easeOut(min(1,f*2.1)))
      const span=e.arc
      const dir=e.enemy||e.index===1||e.spin?1:-1
      const t0=-span*.5+span*pow(f,2.62)
      const t1=-span*.5+span*easeOut(min(1,.24+f*1.47))
      const thick=(e.enemy?19:e.index===2?42:34)*(1-f*.67)
      const col=e.enemy?'#ff2422':e.index===1?'#ff862a':'#ff4209'
      c.save()
      c.translate(e.x,e.y-38)
      c.scale(1,Z)
      c.rotate(a)
      c.scale(1,dir)
      c.globalAlpha=clamp((1-f)*2.7,0,1)
      function ribbon(rad,width,offset,fill,trim=0){
        c.beginPath()
        const start=t0+offset+trim*(t1-t0),end=t1+offset
        for(let i=0;i<=39;i++){
          const k=i/39, theta=start+k*(end-start)
          const radius=rad+width*sin(k*PI)*.15
          c.lineTo(radius*cos(theta),radius*sin(theta))
        }
        for(let i=39;i>=0;i--){
          const k=i/39,theta=start+k*(end-start)
          const radius=rad-width*(1-k*.35)*pow(sin(k*PI),.68)
          c.lineTo(radius*cos(theta),radius*sin(theta))
        }
        c.closePath();c.fillStyle=fill;c.fill()
      }
      if(!e.enemy){
        c.save()
        c.globalCompositeOperation='lighter'
        c.globalAlpha*=.83*(1-f*f)
        if(e.index===2){
          c.rotate(f*1.9)
          c.drawImage(this.strokes,440,0,438,404,-r*1.35,-r*1.28,r*2.7,r*2.56)
        }else{
          c.rotate(-.56+f*1.42)
          c.drawImage(this.strokes,0,0,437,404,-r*.68,-r*1.23,r*2.1,r*2.46)
        }
        c.restore()
      }
      if(!e.enemy)c.globalAlpha*=.47
      ribbon(r+4,thick*1.36,0,e.enemy?'#ad0b17cc':'#651907bc')
      ribbon(r-9,thick*1.65,-.05,col+'99')
      ribbon(r-2,thick*1.06,0,col)
      ribbon(r,thick*.78,.015,e.enemy?'#ff8756':'#ffc946',.07)
      ribbon(r+2,thick*.42,.035,'#ffffe9',.15)
      ribbon(r+14,thick*.085,-.11,e.enemy?'#ff9441':gold,.18)
      ribbon(r-43,thick*.11,.12,'#ffffc9',.28)
      ribbon(r-57,thick*.08,-.3,col,.48)
      const x=cos(t1)*r,y=sin(t1)*r
      glow(c,x,y,64,64,col,.9)
      spark(c,x,y,32*(1-f),'#fffbd5',t1)
      c.restore()
    }
    effect(c,e){
      const f=e.t/e.duration
      if(e.name==='sever')scope.Sundering.riposte(c,e,this.motion)
      else if(e.name==='rain'){
        const rnd=makeRandom(e.seed)
        for(let i=0;i<13;i++){
          const r=Math.sqrt(rnd())*e.r,a=rnd()*TAU
          const x=e.x+cos(a)*r,y=e.y+sin(a)*r*Z
          const height=390*Math.max(0,1-f*1.7+rnd()*.4)
          if(height>0)this.arrow(c,x-height*.36,y-height,1.34,.82,true)
          else spark(c,x,y,18*(1-f),gold)
        }
      }else if(e.name==='pillar'){
        c.save()
        c.translate(e.x,e.y)
        c.globalAlpha=1-f
        c.globalCompositeOperation='lighter'
        const r=94*(1-f)
        poly(c,[-r,-1050,r*1.7,-1050,r*.5,0,-r*.5,0],'#ff7008')
        poly(c,[-r*.38,-1050,r*.6,-1050,r*.23,0,-r*.15,0],'#ffffdf')
        glow(c,0,-66,129,328,'#ffba32',.78)
        c.restore()
      }else if(e.name==='pot'){
        scope.AshImpacts.clay(c,e,f,false)
      }else if(e.name==='counter')scope.AshImpacts.retort(c,e,f)
      else if(e.name==='evade'){
        c.save()
        c.translate(e.x,e.y-25)
        c.scale(1,Z)
        const r=45+easeOut(f)*188
        c.globalAlpha=1-f
        ring(c,0,0,r,r,'#60ffed',7)
        ring(c,0,0,r+16,r+16,'#efffff',2)
        c.restore()
      }else if(e.name==='slash')this.arcFx(c,e,f)
      else if(e.name==='burst')scope.AshImpacts.burst(c,e,f,true,this.strokes,glow)
      else if(e.name==='beam'){
        c.save()
        const v=1-f,u=Math.pow(v,1.55),w=e.width*u
        c.globalAlpha=u
        c.translate(e.x,e.y-24)
        // A prismatic stroke connects the gem to the head of the beam.
        // The parallel outer rails still follow the telegraphed lane.
        const dx=cos(e.a),dy=sin(e.a)*Z
        const a=e.dx,b=e.dy+24
        const end=76
        poly(c,[a,b,-dy*w*.8,dx*w*.8,dx*end,dy*end,dy*w*.7,-dx*w*.7],'#601497ad')
        c.globalCompositeOperation='lighter'
        poly(c,[a,b,-dy*w*.45,dx*w*.45,dx*end,dy*end,dy*w*.38,-dx*w*.38],'#df71f8')
        spark(c,a,b,36*v,'#ffeaff',f*4)
        c.scale(1,Z);c.rotate(e.a)
        c.fillStyle='#7426c9bf';c.fillRect(0,-w,e.reach,w*2)
        c.fillStyle='#bf6cff';c.fillRect(0,-w*.46,e.reach,w*.92)
        for(const j of [-1,1]){
          const wide=j*e.width
          poly(c,[0,wide*.87,86,wide,400,wide*.87,e.reach,wide*.76,0,wide*.7],'#ffccff98')
          for(let i=0;i<8;i++){
            const k=(i*171+e.seed%99+f*190)%e.reach
            const y=j*w*(.4+.43*abs(cos(i*67+e.seed)))
            poly(c,[k,y,k+78,y-j*5,k+169,y-j*9,k+64,y-j*8],'#d68aff')
          }
        }
        poly(c,[0,w*.23,91,w*.18,e.reach,1,e.reach,-3,80,-w*.24,0,-w*.18],'#fff4f8')
        spark(c,10,0,w*1.65,'#ffffff',f)
        c.restore()
      }else if(e.name==='bolt'){
        c.save();c.globalAlpha=1-f
        const random=makeRandom(e.seed+floor(e.t*16))
        c.beginPath();c.moveTo(e.x,e.y-48)
        for(let i=1;i<=9;i++){
          const offset=i===9?0:34
          c.lineTo(e.x+(e.toX-e.x)*i/9+(random()-.5)*offset,e.y-48+(e.toY-e.y)*i/9+(random()-.5)*offset)
        }
        c.lineWidth=11;c.strokeStyle='#a65aff';c.stroke()
        c.lineWidth=4;c.strokeStyle='#fffaff';c.stroke()
        glow(c,e.toX,e.toY-46,105,101,'#b854ff',.9)
        c.restore()
      }else if(e.name==='hit'){
        const x=e.x,y=e.y-49,h=(e.crit?85:e.big?75:58)*(1-f)
        c.save()
        c.translate(x,y);c.rotate(e.a+.42)
        c.save()
        c.globalCompositeOperation='lighter'
        c.globalAlpha*=.79
        c.rotate(-.78+f*.2)
        c.drawImage(this.strokes,441,405,437,458,-h*1.6,-h*1.6,h*3.2,h*3.2)
        c.restore()
        glow(c,0,0,h*1.65,h,'#ff6200',.9)
        poly(c,[-h*1.18,0,-9,-7,0,-h*.78,7,-8,h*1.32,0,4,7,0,h*.75,-3,7],gold)
        spark(c,0,0,h,'#fffef4',.98)
        c.restore()
      }else if(e.name==='vanish'){
        const cyanDeath=e.type==='s'||e.type==='m'
        const col=cyanDeath?'#27ffc7':'#ff4509',size=e.type==='k'?200:80
        const random=makeRandom(e.seed)
        c.save();c.globalAlpha=1-f
        glow(c,e.x,e.y-50,size*1.1,size,col,.65)
        for(let i=0;i<19;i++){
          const a=random()*TAU, d=random()*size*easeOut(f)
          const x=e.x+d*cos(a),y=e.y-45+d*sin(a)-48*f
          const w=size*(.03+random()*.14)*(1-f)
          poly(c,[x-w,y+w,x,y-w*1.5,x+w*.65,y-w],i%3?'#0c0a0e':col)
        }
        c.restore()
      }else if(e.name==='dash'){
        c.save();c.translate(e.x,e.y-49);c.scale(1,Z);c.rotate(e.a)
        c.globalAlpha=.75*(1-f)
        for(let i=-2;i<=2;i++){
          const y=i*22
          poly(c,[-65+abs(i)*24,y,110*f,y+4,220*f,y,120*f,y-3],i%2?'#96ffee':'#20daca')
        }
        c.restore()
      }
    }
    floorFx(c,g){
      const t=this.clock
      for(const s of this.shards)scope.AshImpacts.clay(c,s,min(1,s.t/s.duration),true)
      for(const s of this.fx)if(s.name==='burst')scope.AshImpacts.burst(c,s,s.t/s.duration,false,this.strokes,glow)
      for(const s of g.seals){
        const {x,y,lit,r}=s
        const near=!lit&&Math.hypot(g.p.x-x,(g.p.y-y)/Z)<=r
        c.save();c.translate(x,y);c.scale(1,Z)
        const color=lit?gold:cyan
        oval(c,0,0,r,r,lit?'#ef992814':near?'#02e5b54c':'#008c8c38')
        glow(c,0,0,r,r,color,near?.24:.075)
        ring(c,0,0,r,r,'#110d15',7)
        ring(c,0,0,r,r,color,3)
        c.beginPath()
        c.arc(0,0,r,-PI/2,-PI/2+PI*s.progress)
        c.lineWidth=11;c.strokeStyle=gold;c.stroke()
        c.rotate(t*.44)
        for(let i=0;i<24;i++){
          c.rotate(PI/12)
          poly(c,[r-15,-3,r-22,0,r-15,3],color)
        }
        c.restore()
        oval(c,x,y,41,11,'#0009')
        c.save()
        c.globalAlpha=near?.54:lit?.9:1
        sprite(c,this.frames.relics[3],x,y,96*this.actorScale,1)
        c.restore()
        glow(c,x,y-72,93,86,color,.34+sin(8*t)*.09)
        if(lit)spark(c,x,y-79,37,gold,t*.43)
        else{
          const left=(max(1,Math.ceil((2-s.progress)*10-1e-6))*.1).toFixed(1)
          const label=en?(near?left+'s':s.progress>0?left+'s left':'Hold'):
            near?left+' 秒':s.progress>0?'还需 '+left+' 秒':'驻守'
          font(c,label,x,y+45,near?26:23,near?'#fff6db':s.progress>0?'#ffda8f':'#a9fff4',900,false,156)
        }
      }
      if(g.storm){
        const {gap,side,wait}=g.storm
        const x=side>0?139:1461
        for(let i=0;i<10;i++){
          const y=265+i*59,open=i===gap||i===gap+1
          c.save();c.translate(x,y);c.scale(side,1)
          c.globalAlpha=.76+.19*cos(23*wait)
          if(open){
            for(const dx of [18,31,44])poly(c,[dx,-11,dx+10,0,dx,11,dx+4,0],cyan)
          }else{
            glow(c,0,0,78,64,violet,.58)
            poly(c,[-15,-14,18,0,-15,14,-7,0],violet)
            spark(c,0,0,14,'#fff5ff',t*4)
          }
          c.restore()
        }
      }
      for(const s of g.fields){
        if(s.kind==='sun')continue
        if(s.kind==='tide'){scope.AshCurrents.pull(c,s,this.art.tides,this.motion);continue}
        c.save()
        c.translate(s.x,s.y);c.scale(1,Z)
        const {r}=s,mine=s.kind==='mine'
        oval(c,0,0,r,r,'#ffc43920')
        ring(c,0,0,r,r,mine?'#ffbc40':gold,2.8)
        if(mine){
          const v=clamp(s.wait/.42,0,1)
          ring(c,0,0,r*v,r*v,'#ffee88',5)
          spark(c,0,0,43,'#fff4a3',t*5)
        }else{
          c.rotate(t)
          for(let i=0;i<9;i++){
            c.rotate(TAU/9)
            poly(c,[r,0,r-33,-6,r-17,0,r-33,6],gold)
          }
        }
        c.restore()
      }
      for(const e of this.fx)if(e.name==='ripple')scope.AshCurrents.ripple(c,e,e.t/e.duration)
    }
    prop(c,e){
      if(e.pot){
        if(e.broken)return
        const index={red:0,green:1,gold:2}[e.kind],h=68*this.actorScale
        const color=['#fa3618',emerald,gold][index]
        glow(c,e.x,e.y-h*.51,75,76,color,.12+sin(this.clock*3)*.025)
        sprite(c,this.frames.relics[index],e.x,e.y,h,1)
        const u=(this.clock*.77+e.x*.021)%1
        spark(c,e.x+7,e.y-h*.84,9*sin(PI*u),color,u*4)
      }else{
        const pet=this.rig?.monster(e)
        const jumping=!e.backAtHeel&&(e.leap>.105||!e.bond&&sin(e.run)>.32)
        const y=e.y-(pet?pet.lift:e.bond?46*sin(PI*e.leap/.32):jumping?14:0)
        glow(c,e.x,y-31,85,79,'#20ffcf',.25)
        if(pet){
          const k=74*this.actorScale/pet.h,v=pet.joints
          this.rig.draw(c,e.x,y,k*actorRatio,k,0,e)
          glow(c,e.x+v[15]*k*actorRatio,y+v[16]*k,31,31,cyan,.48)
          glow(c,e.x+v[0]*k*actorRatio,y+v[1]*k,41,38,cyan,.38)
        }else sprite(c,this.frames.relics[jumping?7:6],e.x,y,74*this.actorScale,-e.face)
      }
    }
    // Keep the strike, damage numbers and combo in front of the cut-in.
    // At the north wall a monster can even break the bottom border.
    panel(c,g){
      const e=this.cutIn
      if(!e||!this.motion)return
      const f=e.t/e.duration,entry=1-easeOut(min(1,f*5.7)),exit=pow(max(0,(f-.73)/.27),3)
      const i={sword:0,bow:1,axe:2}[e.weapon]
      const col=['#ff5716','#ffce44','#1ff7d2'][i]
      c.save()
      c.globalAlpha=clamp((1-f)*6,0,1)
      c.translate(0,-261*(entry+exit))
      poly(c,[-35,258,696,211,326,247,1635,142,1635,-90,-35,-90],ink)
      poly(c,[-35,246,1635,142,1635,-90,-35,-90],col)
      poly(c,[57,249,344,230,517,223,400,238,529,231,58,259],ink)
      poly(c,[-35,234,1635,135,1635,-90,-35,-90])
      c.clip()
      c.transform(1,-.060,0,1,0,0)
      c.drawImage(this.art.crescents,0,i*314+4,1672,302,-155*entry-42*f+129*exit,-19,1660,300)
      poly(c,[701,224,955,111,845,139,1262,21,1650,8,1650,264,650,264],'#0f0407bc')
      poly(c,[737,223,994,135,905,189,1283,75,1323,146,965,231],'#0c0508c2')
      font(c,g.loadout.ult,1020+99*entry-75*exit,149,80,'#ffe6ad',900,true,400,1.6)
      c.restore()
    }
    draw(g){
      const c=this.c
      if(!this.sx)this.resize()
      if(this.rig&&!this.rig.ready)this.rig.step(g.p,0,this.clock,pixelScale,g.state,!this.motion,g,actorRatio,this.actorScale)
      c.setTransform(this.sx,0,0,this.sy,0,0)
      c.save()
      if(this.shake>0&&this.motion){
        const s=this.shake*.63,t=this.clock
        c.translate((sin(t*71)*.63+sin(t*117)*.28)*s-s,(cos(t*79)*.57+cos(t*108)*.32)*s-s)
        c.scale(1+s/800,1+s/450)
      }
      if(this.fall)this.fall.aim(c)
      this.background(c,g)
      if(!this.portrait)this.panel(c,g)
      this.floorFx(c,g)
      this.fall?.under(c,glow)
      for(const a of this.rubble)sprite(c,this.frames.serpent[7],a.x,a.y,115*this.actorScale,1)
      this.herald.under(c)
      for(const ef of this.fx)if(ef.line)scope.Sundering.after(c,g,ef,this.motion)
      if(g.fetter)scope.Sundering.warn(c,g,this.motion)
      for(const z of g.zones)scope.Omens.zone(c,z)
      for(const e of g.foes)if(e.state==='wind')scope.Omens.wind(c,e)
      const p=g.p
      const actors=g.foes.concat(p,g.pots.filter(v=>!v.broken))
      const arrival=g.companion?.bond
      const alive=arrival?clamp((arrival.t-.871)/.167,0,1):1
      if(g.companion&&alive>0)actors.push(g.companion)
      actors.sort((a,b)=>a.y-b.y)
      for(const a of actors){
        if(a===p)this.rig?.shadow(c,p.x,p.y,this.actorScale*actorRatio,this.actorScale)
        const rigged=this.rig?.monster(a)
        const scale=rigged?(a===g.companion?74:types[a.type].h*(a.elite?1.19:1))*this.actorScale/rigged.h:0
        const lift=rigged?.lift||0
        if(rigged&&a.state!=='rise'){
          c.save()
          c.globalAlpha=(a===g.companion?alive:1)*(1-.53*lift/144)
          this.rig.shadow(c,a.x+lift*.14,a.y-lift*.071,scale*actorRatio,scale,a)
          c.restore()
        }
        const w=a===p?61:a.pot?28:a.type==='h'?115:a.type==='k'?91:a.type==='b'?72:45
        if(a.state==='rise')continue
        if(!rigged&&a!==p){
          oval(c,a.x,a.y,w+8,w*.338,'#10081749')
          oval(c,a.x,a.y,w,w*.29,'#08050b95')
          oval(c,a.x,a.y-2,w*.6,w*.15,'#08050bbb')
        }else{
          glowGround(c,a.x,a.y,w*1.23*(1-lift/300),w*.43*(1-lift/300))
          if(rigged&&a.type!=='m'&&lift<3)for(const i of a.type==='h'||a===g.companion?[9,12,27,30]:[9,12]){
            glowGround(c,a.x+rigged.joints[i]*scale*actorRatio,a.y+rigged.joints[i+1]*scale+5,16,6)
          }
        }
      }
      for(const e of this.fx)if(e.name==='vanish')scope.AshImpacts.ash(c,e,e.t/e.duration)
      for(const s of g.shards)this.loot(c,s)
      for(const s of this.trails){
        c.save();c.globalAlpha=(1-s.t/s.duration)*(s.dash?.48:.24)
        if(s.img){
          c.translate(s.x,s.y)
          c.scale(this.actorScale*actorRatio,this.actorScale)
          c.drawImage(s.img,-152,-211,304,282)
        }else sprite(c,s.f,s.x,s.y,135*this.actorScale,s.face,0,s.dash?'#10f9ea':'#ff521a')
        c.restore()
      }
      scope.AshImpacts.response(c,p,this.clock,this.actorScale,this.motion)
      if(this.fall){
        // As the seal closes the arena darkens. Keep pottery behind the
        // mask even if a firepot lines up with a corner of the crown.
        c.save()
        for(const a of actors)if(a.pot){
          const d=Math.hypot(a.x-this.fall.x,a.y-this.fall.y+85)
          c.globalAlpha=1-clamp(this.fall.t/.33,0,1)*(d<183?.94:.44)
          this.prop(c,a)
        }
        c.restore()
        this.fall.draw(c,this.rig,glow,(x,y)=>this.fall.oath?
          sprite(c,this.frames.beast[3],x,y,types.h.h*this.actorScale,1):
          sprite(c,this.frames.boss[2],x,y,types.k.h*this.actorScale,-1))
      }
      const moons=g.orbiters()
      for(const q of moons)this.orbit(c,q,g,true)
      this.herald.sweep(c)
      this.wheel.draw(c,this.strokes,glow,spark)
      this.blades.draw(c,this.clock)
      const blocks=[]
      for(const a of actors){
        if(a===p){this.hero(c,a,g);continue}
        if(a.pot&&this.fall)continue
        if(a.pot||a===g.companion){
          c.save()
          if(a===g.companion)c.globalAlpha=alive
          if(a.y>=p.y&&a.y-p.y<86&&abs(a.x-p.x)<64)c.globalAlpha*=.5
          this.prop(c,a)
          c.restore()
          continue
        }
        // Keep the player visible even when the boss runs over the same tile.
        c.save()
        const mesh=this.rig?.monster(a)
        if(mesh){
          const dx=abs(a.x-p.x)/actorRatio,dy=a.y-p.y
          if(dy>=0&&dy<(types[a.type].h*1.48*this.actorScale+(mesh.lift||0))
              &&dx<(a.r*1.23+93)*this.actorScale)blocks.push({e:a,m:mesh})
        }else if(a.y>=p.y && a.y-p.y<types[a.type].h*.8 && abs(a.x-p.x)<a.r+32)c.globalAlpha=.55
        this.enemy(c,a)
        c.restore()
      }
      if(blocks.length)this.rig.sight(c,p,blocks,this.actorScale,actorRatio)
      if(g.links.ward&&g.t>=p.ward){
        const r=67+cos(this.clock*3)*2
        ring(c,p.x,p.y-60,r,r,'#ffd5767d',2.8)
        for(let i=0;i<3;i++){
          const a=this.clock*1.6+i*TAU/3
          spark(c,p.x+r*cos(a),p.y-60+r*sin(a),11,gold,a)
        }
      }
      if(p.counter>0&&this.rig){
        const n=p.weapon==='bow'?6:15
        const x=p.x+this.rig.joints[n]*actorRatio*this.actorScale,y=p.y+this.rig.joints[n+1]*this.actorScale
        glow(c,x,y,59,55,'#0ffad0',.37)
        spark(c,x,y,17,'#efffd9',.4)
      }
      for(const q of moons)this.orbit(c,q,g,false)
      for(const b of g.projectiles)if(b.friend)this.projectile(c,b,!!g.legacy.forge,p)
      for(const ef of this.fx)this.effect(c,ef)
      // Detail pass confined to the hero. Flying axes may overlap the
      // leading hand, but the helmet must remain in front of their foam.
      // Enemy missiles are stamped last, so no tell is buried under a VFX.
      if(this.rig&&(moons.length||g.projectiles.some(b=>b.kind==='axe'))){
        const k=this.actorScale,m=this.rig.joints
        c.save()
        c.beginPath()
        c.ellipse(p.x+m[0]*.68*k*actorRatio,p.y+(m[1]+6)*k,58*k*actorRatio,54*k,0,0,TAU)
        c.clip()
        c.globalAlpha=p.dash?.5:.89
        this.rig.draw(c,p.x,p.y,k*actorRatio,k,p.flash*3.4)
        c.restore()
      }
      scope.Omens.danger(c,g,this.motion)
      for(const b of g.projectiles)if(!b.friend)this.projectile(c,b,!!g.legacy.forge,p)
      c.save()
      for(const s of this.embers){
        const v=1-s.t/s.life
        const w=s.size*v
        c.globalAlpha=min(1,v*1.68)
        poly(c,[s.x-s.vx*s.len,s.y-s.vy*s.len,s.x+w,s.y-w,s.x+s.vx*.013,s.y+s.vy*.013,s.x-w,s.y+w],s.color)
      }
      c.restore()
      const words=this.fall&&this.fall.t>.29?[]:this.ink.place(g,this.numbers,this.actorScale,actorRatio)
      for(const e of g.foes)this.healthBar(c,e)
      for(const w of words){
        c.save()
        c.globalAlpha=w.strength*(this.fall?clamp((.29-this.fall.t)/.158,0,1):1)
        if(!c.globalAlpha){c.restore();continue}
        const n=w.n
        if(n.crit){
          const len=w.w*1.34
          const x=w.x,y=w.y
          c.save()
          c.translate(x,y);c.rotate(-.12)
          c.globalAlpha*=.81
          poly(c,[-len,5,-len*.57,-8,-len*1.21,-10,len,-13,len*.5,-2,len*1.16,-1,-len*.45,12,-len*.28,4],'#ae240d')
          c.restore()
        }
        // Keep English callouts inside their collision lane even at peak scale.
        const limit=en&&typeof n.value==='string'?min(2*w.w-14,2*(min(w.x,1600-w.x)-24)):0
        font(c,n.value,w.x,w.y,w.size,n.col,900,true,limit)
        c.restore()
      }
      c.restore()
      if(this.hurtTime||p.hp>0&&p.hp<=25){
        const fill=c.createRadialGradient(800,450,185,800,450,870)
        fill.addColorStop(0,'#b0000000')
        fill.addColorStop(.52,'#b000000a')
        fill.addColorStop(1,'#e80000')
        c.save();c.globalAlpha=this.hurtTime>0?this.hurtTime*1.85:.33+.15*cos(this.clock*5)
        c.fillStyle=fill;c.fillRect(0,0,1600,900)
        c.restore()
      }
      // The portrait replay has its own typesetting outside the stage crop.
      if(!this.portrait){
        this.fall?.caption(c,font,actorRatio)
        this.herald.opening(c,g,actorRatio)
      }
    }
  }
  scope.BattleView=BattleView
})(window)
