// Verify an actual downloaded portrait replay, then re-enter the original
// match summary and a fresh fight. Browser and game storage are disposable.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
module.exports=async function(api){
  const {read,call,click,shot,wait,until,key,tap,size,out}=api
  const scene=process.argv[4]||'limit',btn=id=>'[data-click="'+id+'"]'
  if(scene==='duel'){
    await require('./table.cjs')({...api,mode:'duel'})
    await read('cadence.release()')
  }else{
    await tap('KeyB')
    await tap('Digit2')
    // Place the clock five seconds before the end while the simulation
    // is still in ready. From there use actual events at normal speed.
    await read('g.t=54.2')
    await key('KeyJ',true)
    await wait(740)
    await tap('KeyE')
    await wait(200)
    await tap('KeyQ')
    for(let i=0;i<4;i++){
      await until("g.state==='dead'||g.state==='choose'",15000)
      if(await read('g.state==="dead"'))break
      await key('KeyJ',false)
      await tap('Digit1')
      await key('KeyJ',true)
    }
    await key('KeyJ',false)
    assert.equal(await read('g.state'),'dead')
  }
  const score='[g.state,g.score,g.kills,g.p.hp,g.bestCombo,g.stepId,g.t,localStorage.getItem("tartarus.v1")]'
  const before=await read(score)
  await wait(580)
  await shot('clip-score')
  const folder=fs.mkdtempSync(path.join(api.profile,'ash-highlight-'))
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:folder},null)
  await read('window.orig=g;const previous=Highlights.Theater;Highlights.Theater=class extends previous{constructor(...args){super(...args);window.preview=this}};void 0')
  await click(btn('highlight'))
  await until('!!window.preview&&preview.time>.35')
  await shot('clip-1')
  assert.ok(await read('preview.tape.count<3001&&preview.duration<12.4&&preview.canvas.height===1920'))
  await size(390,844,true)
  await wait(510)
  await shot('clip-phone')
  assert.ok(await read("document.querySelector('[data-click=saveClip]').getBoundingClientRect().bottom<=innerHeight"))
  await size(1440,810)
  await click(btn('replay'))
  await wait(640)
  await shot('clip-2')
  await click(btn('saveClip'))
  await wait(637)
  await tap('Escape')
  assert.deepEqual(await read('[!!preview.capture,preview.playing,preview.message.textContent]'),
    [false,false,api.en?'Export canceled.':'已取消导出'])
  await tap('Escape')
  assert.equal(await read('orig===g'),true)
  assert.deepEqual(await read(score),before)
  assert.deepEqual(fs.readdirSync(folder).filter(n=>n.startsWith('烬狱之刃')||/\.(mp4|webm)(\.crdownload)?$/.test(n)),[])
  await click(btn('highlight'))
  await read("window.encodeInfo=[];const oldFilm=AshFilm.prototype.make;AshFilm.prototype.make=async function(...args){try{const f=await oldFilm.apply(this,args);encodeInfo.push([args[1],args[2],f.size]);return f}catch(e){encodeInfo.push(e.message);throw e}};void 0")
  if(process.env.CLIP_MUTE)await tap('KeyM')
  if(process.env.CLIP_REALTIME)await read('AshFilm.available=()=>false;void 0')
  await read(`(()=>{
    const bounce=AudioBus.bounce
    AudioBus.bounce=async(...args)=>{
      const sound=await bounce(...args)
      const data=sound.getChannelData(0)
      const candidates=args[1].filter(q=>q.time>.12&&q.time<sound.duration-.24)
      const list=['hit','evade','knell','death','victory'].map(name=>candidates.find(q=>q.sound===name)).filter(Boolean)
      if(!list.length)list.push({time:.22,sound:'music'})
      window.clipPoints=list.map(q=>{
        const i=Math.round(q.time*48000)
        return {id:q.sound,i,x:Array.from(data.slice(i,i+5200))}
      })
      return sound
    }
  })()`)
  await click(btn('saveClip'))
  assert.equal(await read('!!preview.capture'),true)
  await wait(2000)
  await shot('clip-3')
  await until('preview.time>=preview.tape.length-.86',56000)
  await shot('clip-last')
  await until('!preview.capture',14000)
  await shot('clip-end')
  console.log('CLIP',await read('[encodeInfo,preview.message.textContent,preview.duration,preview.tape.count,preview.tape.length,g.t,preview.player.game.t]'))
  assert.equal(await read('preview.player.game!==g&&preview.player.game.score===g.score&&preview.player.game.t===g.t&&preview.player.game.bestCombo===g.bestCombo&&preview.player.game.state===g.state'),true)
  if(process.env.CLIP_MUTE)await tap('KeyM')
  const videos=()=>fs.readdirSync(folder).filter(n=>/\.(mp4|webm)$/.test(n))
  for(let i=0;i<40&&!videos().length;i++)await wait(100)
  assert.equal(videos().length,1)
  const file=path.join(folder,videos()[0])
  const dest=path.join(out,videos()[0])
  fs.copyFileSync(file,dest)
  console.log('VIDEO',dest,fs.statSync(file).size)
  assert.ok(fs.statSync(file).size>110000)
  await click(btn('back'))
  await wait(360)
  assert.deepEqual(await read(score),before)
  await click(btn('poster'))
  await wait(260)
  assert.ok(await read('!!document.querySelector("#posterPreview canvas")'))
  await click(btn('back'))
  await click(btn('retry'))
  await key('KeyJ',true)
  await until('g!==orig&&g.t>.22')
  await key('KeyJ',false)
  assert.ok(await read('!preview.view.portrait&&preview.view.canvas.width>0&&g.state==="fight"'))
  await shot('clip-rematch')
  await require('./av.cjs').probe(dest,read)
}
