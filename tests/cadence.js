// Test-only fixed presentation clock. Input comes from Chrome's keyboard and
// pointer. Observe the real game loop and the pixels it presents on the board.
;(function (){
  'use strict'
  const waiting=[]
  const live=window.requestAnimationFrame.bind(window),now=performance.now.bind(performance)
  let i=0,seed=972118
  const time=()=>i*1000/60
  performance.now=time
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  window.requestAnimationFrame=callback=>waiting.push(callback)
  function make(w,h){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c.getContext('2d',{willReadFrequently:true})
  }
  const preview=make(384,216)
  const clips=new Map()
  const stats=[]
  const keep=[]
  let current=null,last=null,prior=null,previous=null,drawn
  const round=n=>Math.round(n*100)/100
  function record(board,g,v,freeze){
    const p=g.p,b=v.rig
    if(cadence.logic){
      const actors=g.foes.map(e=>({id:e.id,type:e.type,state:e.state,skill:e.skill,x:round(e.x),y:round(e.y),life:e.hp}))
      stats.push({n:i,now:round(g.t),frame:g.state,freeze,player:{x:round(p.x),y:round(p.y),dash:!!p.dash,moving:p.moving},cast:actors,hp:p.hp})
      return
    }
    preview.drawImage(board,0,0,384,216)
    const raw=preview.getImageData(0,0,384,216).data
    const light=new Uint8Array(raw.length/4)
    let full=light.length,mean=0,difference=0,bright=0,dark=0,jumps=0,pulse=0,count=0,maxChannel=0
    for(let k=0;k<full;k++){
      let j=k*4
      const l=light[k]=(raw[j]*54+raw[j+1]*183+raw[j+2]*19)>>8
      mean+=l
      bright+=l>=220
      dark+=l<6
      if(last){
        const diff=l-last[k]
        const a=Math.abs(diff)
        difference+=a
        maxChannel=Math.max(maxChannel,a)
        jumps+=a>52
        if(a)count++
        if(prior&&a>64&&(last[k]-prior[k])*diff< -4000)pulse++
      }
    }
    const player={
      x:round(p.x),y:round(p.y),facing:round(p.bearing),
      stride:round(b?.gait||0),run:round(b?.run||0),
      action:p.swing?p.swing.index+1:p.dash?'dash':p.novaPose?'skill':p.ult?'ult':'',
      phase:p.swing?round(p.swing.age/p.swing.duration):0,
      hit:p.flash>0
    }
    const joints=b?Array.from(b.joints.slice(0,18),round):[]
    const body=b&&previous?Array.from({length:6},(_,i)=>{
      const d=i*3
      return round(Math.hypot(previous.joints[d]-joints[d],previous.joints[d+1]-joints[d+1]))
    }):[]
    const fr={n:i,now:round(g.t),clock:round(v.clock),freeze,player,joints,body,
      effects:v.fx.map(f=>f.name),enemies:g.foes.map(e=>[e.id,e.type,e.state,round(e.x),round(e.y),e.face]),
      ammo:g.projectiles.filter(b=>b.friend).map(b=>[b.kind,round(b.x),round(b.y),round(b.age||0),!!b.back]),
      hp:p.hp,mean:round(mean/full),black:round(dark*100/full),whites:round(bright*100/full),
      change:round(difference/full),jumps:round(jumps*100/full),pulse:round(pulse*100/full),count,maxChannel}
    if(cadence.cast)fr.cast=[...g.foes,g.companion].filter(Boolean).map(e=>{
      const m=b?.monster(e)
      return {id:e.id||-1,type:e.type||'pet',state:e.state,skill:e.skill,phase:e.phase,
        x:round(e.x),y:round(e.y),life:round(e.hp||0),wait:round(e.wait||0),duration:round(e.duration||0),
        height:round(m?.lift||0),rad:round(m?.face||0),j:m?Array.from(m.joints,round):[]}
    })
    stats.push(fr)
    prior=last;last=light;previous=fr
    if(keep.includes(i))clips.set(i,preview.canvas.toDataURL('image/png').split(',')[1])
  }
  function tick(){
    i++
    const freeze=current?.freeze>0
    for(const call of waiting.splice(0))call(time())
    if(window.g&&current)record(drawn,g,current,!!freeze)
  }
  window.cadence={
    stats,keep,
    get motion(){return current?.motion},
    release(){
      performance.now=now
      window.requestAnimationFrame=live
      for(const cb of waiting.splice(0))live(cb)
    },
    install(){
      const saved=BattleView.prototype.draw
      BattleView.prototype.draw=function(...args){
        current=this
        drawn=this.canvas
        if(!cadence.logic)return saved.apply(this,args)
      }
    },
    advance(frames){
      for(let j=0;j<frames;j++)tick()
      const a=Array.from(clips)
      clips.clear()
      return {a,i,t:g.t,state:g.state,paused:!document.querySelector('#screen').hidden,hero:!!current?.rig}
    }
  }
})()
