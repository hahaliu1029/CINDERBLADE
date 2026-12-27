/* Two threshold paintings and the moving eclipse. Everything here runs on
   the presentation clock. A title cannot consume an input or delay a room. */
;(function(scope){
  'use strict'
  const en=scope.AshEnglish===true
  const {sin,cos,PI,min,max,abs,pow,atan2,hypot}=Math
  const {clamp,TAU,makeRandom,types}=scope.Tartarus
  function ease(x){x=clamp(x,0,1);return x*x*(3-2*x)}
  function scratch(c,points,ink){
    c.fillStyle=ink
    c.beginPath();c.moveTo(points[0],points[1])
    for(let j=2;j<points.length;j+=2)c.lineTo(points[j],points[j+1])
    c.closePath();c.fill()
  }
  function pen(c,x,y,tx,ty,ink,w){
    c.strokeStyle=ink;c.lineWidth=w
    c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.stroke()
  }
  function circle(c,r,start,end,ink,width){
    c.strokeStyle=ink;c.lineWidth=width
    c.beginPath();c.arc(0,0,r,start,end);c.stroke()
  }
  const ember='#fc4314',gold='#ffcd70',jade='#2dfaeb'
  function diamond(c,x,y,s,r,ink){
    scratch(c,[x-s,y,x,y-r,x+s,y,x,y+r],ink)
  }
  // Cut on a ragged dry-brush boundary. The geometry stays fixed, while
  // the two passes advance at different speeds along the same direction.
  function strip(c,s,x,inset=0){
    const a=229*s+inset*s
    const b=-229*s-inset*s
    c.beginPath()
    c.moveTo(-140,a);c.lineTo(x-302,a);c.lineTo(x+33,a-18*s)
    c.lineTo(x-77,a-21*s);c.lineTo(x+101,a-51*s)
    c.lineTo(x+34,a-52*s);c.lineTo(x-21,s*119);c.lineTo(x+43,s*108)
    c.lineTo(x-109,s*67);c.lineTo(x+94,s*41);c.lineTo(x+27,s*34)
    c.lineTo(x+97,s*6);c.lineTo(x-30,-s*5);c.lineTo(x+24,-s*17)
    c.lineTo(x-83,-s*21);c.lineTo(x+9,-s*55);c.lineTo(x-54,-s*60)
    c.lineTo(x+98,-s*111);c.lineTo(x+14,-s*132)
    c.lineTo(x+164,-s*212);c.lineTo(x-63,-s*193)
    c.lineTo(x+152,b);c.lineTo(-140,b);c.closePath()
  }
  function letters(c,value,x,y,px,ink,tracking=0,limit=0){
    c.fillStyle=ink
    c.textAlign='center';c.textBaseline='middle'
    if(en){
      // Shape each Latin line as a unit so kerning survives the tracking.
      c.save()
      c.translate(x,y)
      c.font='900 '+px+'px Georgia, serif'
      c.letterSpacing=tracking+'px'
      const width=c.measureText(value).width
      if(width>limit)c.scale(limit/width,limit/width)
      c.fillText(value,0,0)
      c.restore()
      return
    }
    c.font='900 '+px+'px "Songti SC","STSong","Noto Serif CJK SC","SimSun",serif'
    if(tracking){
      let i=0
      for(const ch of value)c.fillText(ch,x+(i++-(value.length-1)*.5)*(px+tracking),y)
    }else c.fillText(value,x,y)
  }
  function seal(c,t,king,k,stage){
    c.save()
    c.translate(king?1277:1300,0)
    c.scale(k,k)
    const hot=king?ember:jade,ink=king?'#ff9166':'#62ffec'
    c.save()
    c.rotate(t*.094)
    const rad=164
    for(let j=0;j<24;j++){
      c.rotate(PI/12)
      const far=rad+(j%3?21:42)
      scratch(c,[-8,-rad,0,-far,4,-rad],'#b46d3522')
      circle(c,rad,0,.242,'#b6814c57',2)
      circle(c,rad-11,.083,.218,'#c68d584e',5)
      diamond(c,0,-rad,4,7,'#eba75370')
    }
    circle(c,rad-22,0,TAU,'#b6814c59',1.7)
    c.restore()
    for(const s of [-1,1]){
      scratch(c,[0,65,180*s,66,210*s,63,149*s,70,0,67],'#91562e')
      scratch(c,en?[230*s,-77,196*s,-78,180*s,-75,214*s,-81]:[212*s,-77,145*s,-78,128*s,-75,188*s,-81],ink)
      diamond(c,(en?177:125)*s,-77,7,5,gold)
    }
    if(en)letters(c,king?'King of the Eclipse':'Three-Headed Hound',0,-77,31,ink,.6,318)
    else letters(c,king?'蚀日之王':'三首冥犬',0,-77,35,ink,13)
    const fill=c.createLinearGradient(0,-46,0,48)
    fill.addColorStop(0,'#fffef6');fill.addColorStop(.52,'#fff2c5')
    fill.addColorStop(.53,'#f9d989');fill.addColorStop(1,'#db9344')
    c.save()
    c.transform(1,0,-.093,1,0,0)
    c.shadowBlur=0;c.shadowColor='#110306';c.shadowOffsetX=5;c.shadowOffsetY=6
    if(en)letters(c,king?'Acheron':'Ironfang',0,5,94,fill,2,405)
    else letters(c,king?'阿刻戎':'铸牙',0,5,king?106:114,fill,king?8:18)
    c.restore()
    diamond(c,0,65,42,3,hot)
    diamond(c,0,65,11,10,gold)
    diamond(c,0,65,6,7,'#370b0c')
    if(en)letters(c,king?'Final Battle':stage,0,105,28,'#e5c39c',3,282)
    else letters(c,king?'终焉之战':'断链深渊',0,105,22,'#e5c39c',9)
    c.restore()
  }
  function joint(e,i,rig,k,ratio,backup){
    const m=rig?.monster(e)
    if(!m)return {x:e.x,y:e.y-backup*k}
    const size=k*types[e.type].h/m.h
    return {x:e.x+m.joints[i*3]*size*ratio,y:e.y+m.joints[i*3+1]*size-m.lift}
  }
  // Two orientations of one hammered link. The hole is punched through the
  // broad link, so the floor remains visible even at the end of the chain.
  let chainPlates
  function castLink(broad){
    const img=document.createElement('canvas')
    img.width=64;img.height=40
    const c=img.getContext('2d')
    c.translate(32,20);c.scale(2,broad?2:1)
    scratch(c,[-15,-2,-9,-8,8,-8,15,-3,15,3,9,8,-8,8,-15,3],'#13080b')
    scratch(c,[-13,-2,-8,-6,7,-6,13,-2,13,2,8,6,-8,6,-13,2],'#9c3d0c')
    scratch(c,[-13,-2,-8,-6,7,-6,12,-3,-6,-2,-11,2,-11,4],gold)
    scratch(c,[-7,3,8,1,13,-2,13,1,8,5,-5,5],'#eb8a26')
    pen(c,-6,-5,4,-5,'#fff8bf',1.45)
    if(broad){
      c.globalCompositeOperation='destination-out'
      scratch(c,[-9,0,-6,-2.45,6,-2.45,9,0,6,2.45,-6,2.45],'#000')
    }else pen(c,-6,0,6,0,'#ffd357',2.47)
    return img
  }
  function chain(c,strand,k,ratio,time,age=-1){
    if(!chainPlates)chainPlates=[castLink(true),castLink(false)]
    const {to,from,seed,opacity}=strand
    const dx=(to.x-from.x)/ratio/k,dy=(to.y-from.y)/k
    const len=hypot(dx,dy),sag=min(len*.114,42)
    if(len<20)return
    // Gravity bows the chain downwards. Scale the sag by the horizontal
    // span so the two halves do not double back on a purely vertical link.
    const drop=sag*abs(dx)/len
    const pulse=(time*1.17+.17*seed)%1
    c.save()
    c.translate(from.x,from.y)
    c.scale(k*ratio,k)
    const alpha=c.globalAlpha*opacity
    const n=len/15.74
    for(let j=0;j<n;j++){
      const f=j/n,x=dx*f
      const t=max(0,age-f*.13)
      if(t>.37)continue
      const h=4*drop*f*(1-f)
      const wave=sin(j*.92+seed*4)*.75
      const d=atan2(dy+4*drop*(1-2*f),dx)
      const heat=max(0,1-abs(f-pulse)*10)
      const fall=t*t*735-t*136
      c.save()
      c.globalAlpha=alpha*min(1,(n-j)*.93)*(1-ease((t-.1)/.27))
      c.translate(x+t*(71*wave+44*dx/len),dy*f+h+fall-76*t*cos(j*2.7))
      c.rotate(d+t*(12*wave+2))
      const tall=pow(1+4*drop/len*dy/len*(1-2*f),.54)
      c.drawImage(chainPlates[j%2],-16*tall,-10,32*tall,20)
      if(heat>.02||t>0&&t<.25){
        c.globalAlpha*=max(heat,t>0?1-t*4:0)
        const b=(j&1)?-1.4:-4.4
        diamond(c,0,b,16,3.82,'#fff4a6')
        if(heat>.53||t>0)diamond(c,0,b,2.48,10,'#ffedbd')
      }
      c.restore()
    }
    c.restore()
  }
  function disc(c,t,o,spinning,broken=0){
    const u=o.r,hot=broken>0
    c.save()
    c.translate(o.x,o.y)
    c.scale(o.k*o.ratio,o.k)
    if(hot)c.globalAlpha*=1-ease(broken)
    c.rotate(spinning?t*.28:0)
    const chi=o.guarded
    const r=u*(1+.14*broken)
    if(!hot){
      const shade=c.createRadialGradient(0,0,r*.4,0,0,r*1.04)
      shade.addColorStop(0,chi?'#4e120822':'#17030821')
      shade.addColorStop(.78,chi?'#e895220c':'#23010254')
      shade.addColorStop(.91,chi?'#fab23c56':'#ff3412b0')
      shade.addColorStop(.94,'#ea3b0569');shade.addColorStop(1,'#5c0a0600')
      c.fillStyle=shade
      c.fillRect(-r*1.1,-r*1.1,r*2.2,r*2.2)
    }
    const color=chi?'#ffcf70':'#ff471b'
    for(let j=0;j<28;j++){
      c.save()
      c.rotate(j*TAU/28)
      const h=(j%2?10:19)+(j%7?0:12)
      if(hot){
        c.translate(cos(j*4)*22*broken,-broken*(h+46))
        c.rotate((j%2?2:-3)*broken)
      }
      scratch(c,[-5,-r+2,0,-r-h,6,-r+4,0,-r+13],chi?'#321009':'#6e0c0b')
      scratch(c,[-5,-r+2,0,-r-h,0,-r+8],j%2?color:'#e6843f')
      if(j%2===0)pen(c,0,-r-h+1,0,-r+2,chi?'#fff5b3':'#ffb57a',1.36)
      circle(c,r*.913,-1.67,-1.468,chi?'#41200e':'#72140e',6.31)
      circle(c,r*.913,-1.68,-1.46,color,3.13)
      if(j%2===0){
        diamond(c,0,-r*.92,5.91,8.23,'#371209')
        diamond(c,0,-r*.92,3.82,5.83,chi?'#fff5ac':'#ff7f39')
      }
      circle(c,r*.99,-1.679,-1.46,chi?'#ffc550bd':'#ff693bb2',1.25)
      c.restore()
    }
    c.restore()
  }
  class Herald{
    constructor(art){
      this.portraits=art.encounters
      this.reset()
      const rnd=makeRandom(527)
      this.grain=Array.from({length:118},()=>({
        x:rnd()*1870-80,y:rnd()*411-215,
        size:1.2+2.73*rnd(),v:rnd()*110+115,dy:rnd()*10-25
      }))
    }
    reset(){
      this.age=0;this.out=0;this.visible=false
      this.flashes=[];this.strands=new Map()
      this.tip=null;this.streaks=[];this.aura=null
      this.charge=0;this.gleam=0;this.spear=null;this.blocked=-1
    }
    step(dt,g,motion,rig,k,ratio,time){
      const eligible=g.stage.art==='kennel'||g.stage.art==='throne'
      this.age+=dt
      if(g.state!=='ready')this.out=this.age<.22?1:this.out+dt*2.95
      else if(this.age>=1.86)this.out+=dt
      this.visible=eligible&&motion&&this.age>0&&this.out<.217
      if(g.stage.art!=='throne')return
      this.time=time
      this.motion=motion
      this.k=k;this.ratio=ratio
      this.flashes=this.flashes.filter(f=>time-f.start<.51)
      this.streaks=this.streaks.filter(f=>time-f.start<.119)
      const king=g.boss
      if(!king){
        this.aura=this.tip=this.spear=null;this.strands.clear()
        return
      }
      const casting=king.state==='wind'
      const call=casting&&(king.skill==='summon'||king.skill==='fan')
      const part=king.duration?1-king.wait/king.duration:0
      const anchor=joint(king,6,rig,k,ratio,102)
      const head=joint(king,0,rig,k,ratio,154)
      const binds=new Map()
      for(const ob of g.foes)if(ob.type==='a'&&ob.hp>0){
        const from=joint(ob,0,rig,k,ratio,90)
        const opacity=ob.state==='rise'?ease((1-ob.wait/ob.duration)*1.57):1
        binds.set(ob.id,{from,to:anchor,opacity,seed:ob.id})
      }
      const guarded=binds.size>0
      if(motion){
        for(const [id,s] of this.strands)if(!binds.has(id))this.flashes.push({s,start:time})
        if(this.aura?.guarded&&!guarded)this.flashes.push({halo:this.aura,start:time})
      }else this.flashes.length=0
      this.strands=binds
      // Outlined shield around the torso. When free, the smaller black sun
      // follows the helmet only during projectile wind-up.
      const open=guarded?1:call?.66+.34*part:0
      this.charge=motion?this.charge+clamp(open-this.charge,-dt*6.5,dt*5.8):open
      if(this.aura?.guarded&&!guarded)this.charge=0
      this.aura=this.charge<=0?null:{
        x:guarded?king.x:head.x,y:guarded?king.y-100*k:head.y+7*k,
        k,ratio,guarded,r:guarded?108+14*this.charge:48+28*this.charge
      }
      this.gleam=0;this.spear=null
      const track=rig?.monster(king)
      const blade=king.skill==='smash'||king.skill==='cut'
      if(!motion||!track||!blade||!casting&&king.state!=='recover'){
        this.tip=null;return
      }
      this.gleam=casting?ease((part-.48)*2):1-ease(part*3.4)
      const tip=joint(king,5,rig,k,ratio,100),wrist=joint(king,1,rig,k,ratio,100)
      const key={tx:tip.x,ty:tip.y,x:wrist.x,y:wrist.y,start:time}
      if(this.tip&&(casting?part>.814:part<.14)){
        const d=hypot(this.tip.tx-key.tx,this.tip.ty-key.ty)
        if(d>5&&d<134)this.streaks.push({prev:this.tip,...key})
      }
      this.tip=key
      this.spear=tip
    }
    under(c){
      const {time:t,aura:o,motion,k,ratio}=this
      for(const a of this.strands.values())chain(c,a,k,ratio,motion?t:0)
      if(o){
        c.save()
        c.globalAlpha*=this.charge*(o.guarded?.92:.72)
        disc(c,t,o,motion)
        if(motion&&o.guarded&&t-this.blocked<.21){
          const f=(t-this.blocked)/.21
          c.translate(o.x,o.y)
          c.scale(o.k*o.ratio,o.k)
          c.globalCompositeOperation='lighter'
          c.globalAlpha*=.67*(1-f)
          circle(c,o.r*(.82+.16*f),0,TAU,'#ffcf71',15*(1-f))
        }
        c.restore()
      }
      for(const f of this.flashes){
        const age=t-f.start
        if(f.s)chain(c,f.s,k,ratio,f.start,age)
        if(f.halo)disc(c,f.start,f.halo,true,age/.51)
      }
      for(const a of this.strands.values()){
        const {from:b,opacity,seed}=a
        c.save()
        c.translate(b.x,b.y)
        c.scale(k*ratio,k);c.globalAlpha*=opacity
        const pos=motion?3.7*sin(t*5.2+seed):0
        for(const j of [-1,1]){
          c.save()
          c.scale(j,1)
          c.translate(44+pos,-13)
          scratch(c,[14,-15,-7,0,14,15,8,0],'#20080b')
          scratch(c,[11,-11,-3,0,11,11,6,0],'#ffcf6c')
          diamond(c,17,0,2.81,5,'#fff6bb')
          c.restore()
        }
        c.restore()
      }
    }
    sweep(c){
      if(!this.streaks.length&&!this.spear)return
      c.save()
      c.globalCompositeOperation='lighter'
      for(const b of this.streaks){
        const a=b.prev,u=clamp(1-(this.time-b.start)/.119,0,1)
        c.globalAlpha=.48*u
        scratch(c,[a.x,a.y,a.tx,a.ty,b.tx,b.ty,b.x,b.y],'#bb1003')
        c.globalAlpha=.72*u
        scratch(c,[a.tx,a.ty,b.tx,b.ty,b.tx*.69+b.x*.31,b.ty*.69+b.y*.31,
          a.tx*.91+a.x*.09,a.ty*.91+a.y*.09],'#ff2a04')
        pen(c,a.tx,a.ty,b.tx,b.ty,'#ffbb45',u*3.86)
      }
      if(this.spear&&this.gleam>0){
        const u=this.gleam,k=this.k*u
        c.translate(this.spear.x,this.spear.y)
        c.scale(k*this.ratio,k)
        c.globalAlpha=u*.75
        diamond(c,0,0,71,5,ember)
        diamond(c,0,0,11,24,'#ff9029')
        diamond(c,0,0,29,2.17,'#fffbc2')
      }
      c.restore()
    }
    opening(c,g,ratio){
      if(!this.visible)return
      const t=this.age
      const king=g.stage.art==='throne'
      const hue=king?ember:jade
      // Keep the same physical proportions on both narrow and wide boards.
      const k=min(1.10,1/ratio)
      const retreat=ease(this.out/.217)
      const x=2020*(1-pow(1-clamp(t/.51,0,1),3))*(1-retreat)-184
      const enter=ease(t/.14),glint=sin(PI*clamp((t-.12)/.33,0,1))
      c.save()
      c.fillStyle='rgba(5,2,7,'+.73*enter*(1-retreat)+')'
      c.fillRect(0,0,1600,900)
      c.translate(0,435+24/k)
      c.scale(1,k)
      c.transform(1,-.054,0,1,-retreat*114,0)
      // Retract one opaque ribbon. A stack of translucent ink and foil
      // fills would briefly turn brown in the middle of the wipe.
      c.globalAlpha=1
      for(const [width,color] of [[22,'#050307'],[14,'#a1561e'],[9,'#f7c373'],[6,'#120505'],[2,hue]]){
        strip(c,1,x+width*2.1,width)
        c.fillStyle=color;c.fill()
      }
      c.save()
      strip(c,1,x);c.clip()
      c.fillStyle='#000';c.fillRect(-30,-260,1900,520)
      const u=1-pow(1-min(t/.82,1),3)
      const start=(king?2:514)
      c.drawImage(this.portraits,1,start,1534,504,-161+113*u+9*t,-250,1632,530)
      // A second printed impression catches up in the first few frames.
      if(t<.28){
        c.save()
        c.globalAlpha*=.36*(1-t/.28)
        c.globalCompositeOperation='lighter'
        c.drawImage(this.portraits,1,start,1534,504,-44+120*(1-u),-248,1632,530)
        c.restore()
      }
      const veil=c.createLinearGradient(king?992:1090,0,1390,0)
      veil.addColorStop(0,'#06010300')
      veil.addColorStop(.47,'#080104aa');veil.addColorStop(1,'#080104f9')
      c.fillStyle=veil;c.fillRect(0,-247,1780,494)
      if(glint>0){
        c.save()
        c.globalCompositeOperation='lighter';c.globalAlpha*=glint*.63
        const x=(king?702:639)+30*(t-.24)
        const y=king?-65:-171
        scratch(c,[x-342,y-31,x,y-5,x+85,y+8,x,y+6],'#ff5722')
        scratch(c,[x-89,y-9,x,y-4,x+28,y+3,x,y+3],'#fff9ca')
        c.restore()
      }
      for(const b of this.grain){
        const x=(b.x+b.v*t+1960)%1960-126,y=b.y+b.dy*t
        if(x>1040&&abs(y)<135)continue
        scratch(c,[x,y,x+b.size*4,y-b.size,x+b.size*2,y+b.size],b.v>160?'#ff9748c9':'#ff4c186a')
      }
      c.save()
      c.globalAlpha*=ease((t-.094)/.21)
      c.translate(53*(1-u)-retreat*54,0)
      seal(c,t,king,.98+.13*(1-u),g.stage.name)
      c.restore()
      c.restore()
      for(const s of [-1,1]){
        const y=242*s
        for(let j=0;j<9;j++){
          const i=323*j%1705
          if(i+(.5+j)*16<x) scratch(c,[i-98,y+s*(j*2),i+89,y-s*(8-j),i+j*63,y+s*(j*2.8),i,y+s*4],j%3?'#0c0407':'#ba6430')
        }
      }
      c.restore()
    }
  }
  Herald.chain=chain
  scope.Herald=Herald
})(window)
