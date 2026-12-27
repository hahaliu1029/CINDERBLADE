/* Portrait framing for a local replay of the closing exchange. Only the
   detached game canvas and our own game mix are passed to MediaRecorder. */
;(function(scope){
  'use strict'
  const en=scope.AshEnglish===true
  const {clamp,invitationCode,challengeCode,arsenal}=scope.Tartarus
  const {Player}=scope.AshReplay
  const {min,max,abs,sin,exp}=Math
  const gold='#ffd585',light='#fff0c8',jade='#71ffe0',ink='#090308'
  const blend=(value,low,high)=>{
    const u=clamp((value-low)/(high-low),0,1)
    return u*u*(3-2*u)
  }
  const count=(n,word)=>n+' '+word+(n===1?'':'s')
  const caption=g=>en?
    (g.sprint?(g.state==='won'?'100 Kills':count(g.kills,'Kill')):g.state==='won'?'King Slain':'Last Stand'):
    g.sprint?(g.state==='won'?'百斩达成':g.kills+' 斩'):(g.state==='won'?'弑王一击':'最后一战')
  const failed=en?'Export failed. Open the offline game in Chrome and retry.':'未能导出，请用 Chrome 打开离线单文件版重试'
  const replayOnly=en?'This browser supports replay only.':'此浏览器仅支持回看'
  const back=en?'Back':'返回'
  function camera(g,view,last,dt){
    const p=g.p,fall=view.fall
    const target=fall||g.boss||g.hunt||g.nearest(p)||p
    const {dx,scale}=fall?.camera||{dx:0,scale:1}
    const x=p.x*scale+dx
    const threat=target.x*scale+dx
    const gap=abs(threat-x)
    const pad=fall?170:113
    const width=clamp(gap+pad*2,872,1580)
    const ease=last?1-exp(-dt*(fall?11:7)):1
    const w=last?last.w+(width-last.w)*(1-exp(-dt*6)):width
    const middle=x+(threat-x)*(fall?.58:.37)
    const next=clamp(middle,w*.5,1600-w*.5)
    const follow=last?last.x+clamp((next-last.x)*ease,-1370*dt,1370*dt):next
    const inFrame=clamp(follow,x-w*.5+112,x+w*.5-112)
    return {x:clamp(inFrame,w*.5,1600-w*.5),w}
  }
  function design(cv,art,final){
    const c=cv.getContext('2d',{alpha:false})
    const k=cv.width/720
    c.setTransform(k,0,0,k,0,0)
    c.imageSmoothingQuality='high'
    c.textBaseline='middle'
    c.lineJoin='round'
    const i=arsenal.indexOf(final.weapon)
    const banner=art.crescents,hero=art['legend-'+final.weapon]||art.legend
    const color=['#ff8653',gold,jade][i]
    const bottom=en?(final.sprint?'100 Kills':final.daily?'Daily Trial':final.heat?'Heat '+final.heat:'The Five Gates'):
      final.sprint?'百斩试炼':(final.daily?'今日试炼':final.heat?'狱火 '+final.heat:'五殿试炼')
    function text(s,x,y,n,fill=light,limit=636,align='center',slant=false,mono=false,tracking=0){
      c.save()
      c.translate(x,y)
      if(slant)c.transform(1,0,-.11,1,0,0)
      c.font=mono?'700 '+n+'px Menlo,Consolas,monospace':'900 '+n+'px Georgia, "Songti SC", "STSong", "Noto Serif CJK SC", serif'
      if(en){
        if(tracking)c.letterSpacing=tracking+'px'
        const width=c.measureText(s).width
        if(width>limit)c.scale(limit/width,limit/width)
      }
      c.textAlign=align
      c.strokeStyle='#0b0207'
      c.lineWidth=max(3,n*.104)
      c.strokeText(s,0,2)
      c.fillStyle=fill
      c.fillText(s,0,0)
      c.restore()
    }
    function logo(x,y,w,h){
      if(en)text('CINDERBLADE',x+w/2,y+h/2,26,gold,w,'center',true,false,1)
      else c.drawImage(art.wordmark,x,y,w,h)
    }
    function fill(x,y,w,h,tone){c.fillStyle=tone;c.fillRect(x,y,w,h)}
    function wash(y,h,a,b){
      const grd=c.createLinearGradient(0,y,0,y+h)
      grd.addColorStop(0,a);grd.addColorStop(1,b)
      fill(0,y,720,h,grd)
    }
    function diamond(x,y,s,tone){
      c.beginPath()
      c.moveTo(x-s,y);c.lineTo(x,y-s*1.45);c.lineTo(x+s,y);c.lineTo(x,y+s*1.45)
      c.fillStyle=tone;c.fill()
    }
    function rule(y){
      const grd=c.createLinearGradient(0,0,720,0)
      grd.addColorStop(0,'#c6752300');grd.addColorStop(.5,gold);grd.addColorStop(1,'#c6752300')
      fill(0,y-1,720,2,grd)
      diamond(360,y,7,gold)
      diamond(339,y,3,gold);diamond(381,y,3,gold)
    }
    function sparkles(time){
      c.save()
      for(let n=0;n<30;n++){
        const u=(time*(.3+.037*(n%4))+n*.631)%1
        const x=(n*117)%746+11*sin(u*7+n)
        c.globalAlpha=sin(Math.PI*u)*.93
        const y=1280-u*322
        c.setTransform(k,0,0,k,x*k,y*k)
        c.rotate(.38)
        fill(0,0,n%3+1,n%7+5,n%3?'#ff471b':'#ffd458')
      }
      c.restore()
    }
    function fire(s,y,tone,energy){
      c.save()
      c.translate(360,y)
      const a=1+energy*.055
      c.scale(a,a)
      const size=en?76:min(76,420/(String(s).length+.15))
      for(const side of [-1,1]){
        c.save()
        c.scale(side,1)
        c.beginPath()
        c.moveTo(58,24);c.lineTo(320,-12);c.lineTo(184,-7)
        c.lineTo(256,-27);c.lineTo(53,0)
        c.fillStyle=i===2?'#107065':'#9c2513';c.fill()
        for(let j=0;j<5;j++){
          const xx=199+17*j,yy=-4.5*j
          c.beginPath()
          c.moveTo(xx,yy);c.lineTo(xx+9,yy-13)
          c.lineTo(xx+30,yy-19);c.lineTo(xx+17,yy-6)
          c.fillStyle=j%2?gold:'#e79535';c.fill()
        }
        c.restore()
      }
      text(s,0,1,size,tone,470,'center',true)
      c.restore()
    }
    function result(time){
      fill(0,0,720,1280,ink)
      c.drawImage(hero,0,0,720,1080)
      wash(499,479,'#09030800',ink)
      wash(0,120,'#09030890','#09030800')
      logo(31,18,222,74)
      text(final.loadout.name+(en?'  ·  ':'　·　')+bottom,360,652,30,light)
      fire(caption(final),743,light,0)
      text(final.score,354,865,125,gold,600,'center',true)
      rule(947)
      const stats=[[final.kills,en?'Kills':'击杀'],[final.bestCombo,en?'Best Combo':'最高连击'],[final.t.toFixed(2),en?'Time (s)':'用时 / 秒']]
      for(const [index,[s,label]] of stats.entries()){
        text(s,144+216*index,1006,49,light,194)
        text(label,144+216*index,1062,26,gold,194)
      }
      rule(1114)
      text(en?'Rival Run':'同 局 挑 战',360,1154,24,light,636,'center',false,false,2)
      text(invitationCode(final),360,1214,39,gold,636,'center',false,true)
      c.lineWidth=1.4;c.strokeStyle='#ffd87774';c.strokeRect(17,17,686,1246)
      sparkles(time)
    }
    return function draw(view,g,shot,time,finish,flash){
      const out=blend(finish,0,.28)
      if(out<1){
        fill(0,0,720,1280,ink)
        const h=720*900/shot.w
        const y=570-h*.5
        c.drawImage(view.canvas,shot.x-shot.w*.5,0,shot.w,900,0,y,720,h)
        const py=max(206,y)
        const foot=min(y+h,941)
        c.save()
        c.beginPath();c.moveTo(0,0);c.lineTo(720,0);c.lineTo(720,py-3);c.lineTo(0,py+12);c.closePath();c.clip()
        // A letterbox only opens when the two combatants separate. Vary
        // the reveal without stretching the painted helmet on the strip.
        const slice=max(145,py-29)
        const width=slice*1672/302
        c.drawImage(banner,0,4+314*i,1672,302, (720-width)*.29,0,width,slice)
        wash(slice-59,57,'#07030600','#070306ed')
        c.restore()
        logo(24,py-73,224,74)
        text(g.loadout.name+'  ·  '+bottom,681,py-31,24,light,405,'right')
        c.save();c.transform(1,-.021,0,1,0,13)
        fill(0,py-3,720,4,'#753318');fill(0,py-3,720,2,gold)
        c.restore()
        wash(foot-48,55,'#09030800',ink)
        wash(foot-3,118,'#36150e',ink)
        rule(foot)
        sparkles(time)
        const inMotion=flash&&(flash.verdict||flash.t<.89)
        const words=inMotion?flash.text:g.sprint?g.kills+' / 100':g.combo?g.combo+(en?'-Hit Combo':' 连击'):g.stage.name
        fire(words,foot+(1113-foot)*.43,inMotion?flash.color:light,inMotion?1-blend(flash.t,.0,.24):0)
        const y2=1112-(938-foot)*.23
        const status=g.sprint?(60-g.t).toFixed(1)+(en?'s':' 秒'):en?count(g.kills,'Kill'):g.kills+' 斩'
        const feat=en?(g.sprint?g.bestCombo+'-Hit Combo':count(g.perfects,'Perfect Dodge')):
          (g.sprint?g.bestCombo:g.perfects)+(g.sprint?' 连击':' 完美闪避')
        text(status,165,y2,40,gold,270,'center',true)
        text(feat,518,y2,37,color,305,'center',true)
        diamond(337,y2,6,gold)
        rule(1160)
        text(en?'Run code':'挑战码',105,1213,28,light,145)
        text(invitationCode(final),432,1214,35,gold,470,'center',false,true)
      }
      if(out>0){
        c.save()
        c.globalAlpha=out
        result(time)
        c.restore()
      }
    }
  }

  function download(blob,final,format){
    const url=URL.createObjectURL(blob)
    const a=document.createElement('a')
    a.href=url
    const title=en?'Cinderblade-'+caption(final).replaceAll(' ','-'):'烬狱之刃-'+caption(final).replace(' ','')
    a.download=title+'-'+challengeCode(final)+'-'+final.score+'.'+format
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  // Compatibility path for devices without a browser AVC or AAC encoder.
  function connect(canvas,audio,final,done,fail){
    const stream=canvas.captureStream(30)
    let mix,rec,timer,aborted=false,closed=false
    const chunks=[]
    function detach(){
      clearTimeout(timer)
      if(closed)return
      closed=true
      for(const v of stream.getVideoTracks())v.stop()
      mix?.detach()
    }
    function abort(){
      aborted=true
      if(rec&&rec.state!=='inactive')rec.stop()
      detach()
    }
    try{
      mix=audio.tap()
      if(mix?.track)stream.addTrack(mix.track)
      const formats=mix?.track?
        ['video/mp4;codecs="avc1.420028,mp4a.40.2"','video/mp4;codecs="avc1,mp4a.40.2"','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus']:
        ['video/mp4;codecs="avc1.420028"','video/mp4;codecs=avc1','video/webm;codecs=vp9','video/webm;codecs=vp8']
      for(const mimeType of formats){
        if(!MediaRecorder.isTypeSupported(mimeType))continue
        try{
          rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:12500000,audioBitsPerSecond:160000})
          break
        }catch{}
      }
      if(!rec)throw Error('Encoder not supported')
      rec.ondataavailable=e=>{if(e.data.size&&!aborted)chunks.push(e.data)}
      rec.onerror=()=>{if(!aborted){abort();fail()}}
      rec.onstop=()=>{
        if(aborted||closed)return
        detach()
        if(!chunks.length){fail();return}
        const format=rec.mimeType.includes('mp4')?'mp4':'webm'
        download(new Blob(chunks,{type:'video/'+format}),final,format)
        done(format.toUpperCase(),!!mix?.track)
      }
      rec.start()
      return {
        abort,
        finish(){
          if(aborted||closed)return
          if(rec.state!=='inactive')rec.stop()
          timer=setTimeout(()=>{if(!closed){abort();fail()}},12000)
        }
      }
    }catch(e){abort();throw e}
  }
  class Theater{
    constructor(canvas,panel,view,audio,game,tape){
      this.canvas=canvas
      this.view=view
      this.audio=audio
      this.final=game
      this.tape=tape
      this.message=panel.querySelector('[role=status]')
      this.meter=panel.querySelector('progress')
      this.replay=panel.querySelector('[data-click=replay]')
      this.save=panel.querySelector('[data-click=saveClip]')
      this.live=!!(scope.MediaRecorder?.isTypeSupported&&canvas.captureStream)
      this.hard=game.sprint||game.level===4||game.stage.art==='kennel'
      this.allowed=scope.AshFilm.available(audio.canMix(this.hard))||this.live
      this.save.disabled=!this.allowed
      this.closing=panel.querySelector('[data-click=back]')
      this.duration=tape.length+1.96
      this.meter.max=this.duration
      this.closing.focus({preventScroll:true,focusVisible:false})
      canvas.width=1080;canvas.height=1920
      this.draw=design(canvas,view.art,game)
      this.clock=view.clock
      view.portrait=true
      view.resize(true)
      this.start()
    }
    saved(format,sound){
      const partial=sound&&this.mix==='partial'
      this.message.textContent=en?
        format+(partial?' saved. Some sounds were unavailable.':(sound?' saved with audio.':' saved without audio.')+' Check downloads.'):
        '已生成 '+format+' '+(partial?'短片，部分声音未加载':(sound?'有声':'无声')+'短片，请查看下载列表')
    }
    start(save=false,fallback=false){
      if(this.capture)return
      const sound=this.audio.canMix(this.hard)
      this.mix=this.audio.mixState(this.hard)
      const offline=save&&!fallback&&scope.AshFilm.available(sound)
      const cues=[]
      if(save&&!offline){
        const done=(format,sound)=>{
          this.idle()
          this.saved(format,sound)
        }
        const fail=()=>{
          this.idle()
          this.message.textContent=failed
        }
        try{
          this.capture=connect(this.canvas,this.audio,this.final,done,fail)
        }catch{fail();return}
      }
      this.meter.value=0
      this.save.disabled=save||!this.allowed
      this.replay.disabled=save
      this.closing.textContent=save?(en?'Cancel export':'取消导出'):back
      if(save)this.closing.focus({preventScroll:true})
      const seconds=this.tape.length.toFixed(1)
      this.message.textContent=save?(en?'Exporting… Keep this tab visible.':'正在导出，请保持页面可见'):
        !this.allowed?replayOnly:en?'Last '+seconds+'s · Vertical replay':'本局最后 '+seconds+' 秒　·　竖屏回放'
      const view=this.view
      const play=(sound,pan,source)=>{
        if(offline)cues.push({sound,pan,source,time:this.player.time})
        else this.audio.play(sound,pan,source)
      }
      const emit=e=>{
        if(e.name==='sound')play(e.sound,e.pan,e.source)
        else view.handle(e)
        let text,color=gold
        if(e.name==='ultimate')text=this.final.loadout.ult
        if(e.name==='evade'){text=en?'Perfect Dodge':'完美闪避';color=jade}
        if(e.name==='clear'){
          if(e.boss)play('knell')
          text=en?(e.boss?'King Slain':this.final.sprint?'100 Kills':'Gate Cleared'):
            e.boss?'弑王':this.final.sprint?'百斩达成':'破殿'
        }
        if(text)this.flash={text,t:0,color,verdict:e.name==='clear'}
      }
      const reset=(g,clock)=>{
        this.flash=this.shot=null
        view.reset()
        view.clock=clock
        this.audio.setBoss(g.level===4||g.stage.art==='kennel'||g.sprint)
      }
      const tick=(dt,g)=>{
        view.tick(dt,g)
        this.shot=camera(g,view,this.shot,dt)
        if(this.flash)this.flash.t+=dt
      }
      this.audio.setPaused(offline)
      this.player=new Player(this.tape,emit,reset,tick)
      this.time=this.deadline=0
      this.playing=!offline
      this.first=true
      if(offline)this.encode(cues,sound)
      else this.step(0)
    }
    async encode(cues,sound){
      const encoder=this.capture=new scope.AshFilm()
      const fps=this.tape.count>this.tape.length*44?60:30
      const count=Math.ceil(this.duration*fps)
      const g=this.final,hard=this.hard
      try{
        const blob=await encoder.make(this.canvas,fps,count,(t,i,n)=>{
          this.time=t
          this.paint()
          if(i%10===0||i===n-1){
            const percent=Math.floor(100*(i+1)/n)
            this.message.textContent=en?'Exporting '+percent+'% · Keep this tab visible.':'正在生成短片　'+percent+'%　·　请保持页面可见'
          }
        },sound?samples=>this.audio.bounce(samples,cues,hard,g.seed):null)
        if(encoder.aborted)return
        this.meter.value=this.duration
        download(blob,this.final,'mp4')
        this.idle()
        this.saved('MP4',sound)
      }catch(error){
        if(encoder.aborted)return
        this.idle()
        if(this.live){
          console.info('Using real-time recording.',error.message)
          this.start(true,true)
        }else this.message.textContent=failed
      }
    }
    step(dt){
      if(!this.playing)return
      this.time=min(this.duration,this.time+dt)
      if(this.time+1e-5<this.deadline&&this.time<this.duration)return
      this.deadline=(Math.floor(this.time*30+.0003)+1)/30
      this.paint()
      if(this.time>=this.duration){
        this.playing=false
        this.audio.setPaused(true)
        if(this.capture)this.capture.finish()
        else this.message.textContent=this.allowed?(en?'Replay ended · Save as a vertical clip':'已播完　·　保存为竖屏短片'):replayOnly
      }
    }
    paint(){
      const view=this.view
      const dirty=this.player.advance(this.time)
      const g=this.player.game
      if(dirty||this.first){
        this.shot=this.shot||camera(g,view,null,0)
        view.draw(g)
        this.first=false
      }
      const finish=this.time-this.tape.length
      this.draw(view,g,this.shot,this.time,finish,this.flash)
      this.meter.value=this.time
    }
    idle(){
      this.capture=null
      this.playing=false
      this.audio.setPaused(true)
      this.save.disabled=!this.allowed
      this.replay.disabled=false
      this.closing.textContent=back
    }
    cancel(){
      if(!this.capture)return false
      this.capture.abort()
      this.idle()
      this.message.textContent=en?'Export canceled.':'已取消导出'
      return true
    }
    close(){
      this.cancel()
      this.idle()
      this.view.reset()
      this.view.portrait=false
      this.view.clock=this.clock
      this.view.resize()
      this.canvas.width=1;this.canvas.height=1
    }
  }
  scope.Highlights={caption,Theater,camera}
})(window)
