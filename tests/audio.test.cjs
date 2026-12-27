'use strict'
const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const {Game,makeRandom} = require('../engine.js')
const acoustics = require('./acoustics.cjs')

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
const source = read('audio.js')
const bank = vm.runInNewContext(read('audio/bank.js'), {window:{}})
const ids = Object.keys(bank.lengths)
const tracks = {
  effects:'slash1 slash2 slash3 hit crit kill hurt dash nova cast pickup boon select enter boss warn death victory'.split(' '),
  relics:'bow axe ultimate howl pot pact'.split(' '),
  iron:['haul','slam','rend']
}
const feedback = ['evade','counter','block','guard','deflect']
const joined = [...feedback,'knell','oath']
const all = [...Object.values(tracks).flat(),...joined]
const sourceFor = id => ['haul','slam','howl','block','warn'].includes(id)?'foe':
  ['slash1','slash2','slash3','bow','axe','dash','nova','cast','ultimate','hurt','rend',...feedback].includes(id)?'player':'scene'

// Record Web Audio scheduling and routing, optionally injecting real decoded
// data. The graph itself does not run browser DSP or access audio hardware.
function rig(rate=48000, warm=true, pcm={}){
  const decode={}, timers=new Map()
  const param=()=>({value:0,events:[],setTargetAtTime(v){this.value=v},
    setValueAtTime(v,t){this.events.push(['set',v,t])},
    linearRampToValueAtTime(v,t){this.events.push(['ramp',v,t])}})
  const node=attrs=>({...attrs,connect(next){return this.next=next},disconnect(){this.next=null}})
  class Context {
    currentTime=0
    state='running'
    starts=[]
    destination=node({})
    constructor(channels,length,sampleRate){Object.assign(this,{channels,length,sampleRate})}
    startRendering(){return Promise.resolve(this)}
    createGain(){return node({gain:param()})}
    createStereoPanner(){return node({pan:param()})}
    createDynamicsCompressor(){return node({threshold:{},knee:{},ratio:{},attack:{},release:{}})}
    createWaveShaper(){return node({})}
    createBufferSource(){
      const starts=this.starts
      return node({playbackRate:param(),start(...args){starts.push({src:this,args})},stop(){this.stopped=true}})
    }
    createBuffer(channels,length,sampleRate){
      assert.equal(channels,1)
      const data=new Float32Array(length)
      return {sampleRate,length,duration:length/sampleRate,getChannelData:()=>data,copyToChannel:a=>data.set(a)}
    }
    decodeAudioData(bytes){
      const id=ids[new Uint8Array(bytes)[0]]
      return new Promise((resolve,reject)=>{
        decode[id]=(fail=false)=>{
          if(fail)return reject(new Error('decode failed: '+id))
          if(pcm[id])return resolve(pcm[id])
          const length=Math.round(bank.lengths[id]*rate/48000)
          resolve({sampleRate:rate,duration:length/rate,getChannelData:()=>new Float32Array(length).fill(.25)})
        }
      })
    }
  }
  const ctx=new Context()
  const encoded=Object.fromEntries(ids.map((id,i)=>[id,btoa(String.fromCharCode(i))]))
  const window={Tartarus:{makeRandom},TartarusSound:{clips:bank.clips,lengths:bank.lengths,...encoded},
    AudioContext:function(){return ctx},OfflineAudioContext:warm?Context:undefined}
  vm.runInNewContext(source,{window,atob,Math:Object.assign(Object.create(Math),{random:()=>.5}),
    clearTimeout:id=>timers.delete(id),setTimeout:fn=>{timers.set(fn,fn);return fn}})
  const bus=window.AudioBus
  const finish=async(...names)=>{
    for(const id of names.length?names:ids)decode[id]()
    await new Promise(resolve=>setImmediate(resolve))
  }
  return {ctx,bus,starts:ctx.starts,finish,timers,decode}
}

test('three mono atlases have isolated cuts and exactly seven cues are built at decode time',()=>{
  assert.deepEqual(ids.slice().sort(),[...Object.keys(tracks),'forge','gaoler'].sort())
  assert.equal(new Set(all).size,34)
  assert.deepEqual(Object.keys(bank.clips).sort(),Object.values(tracks).flat().sort())
  for(const [name,list] of Object.entries(tracks)){
    let end=0
    for(const id of list){
      const [start,count,track='effects']=bank.clips[id]
      assert.equal(track,name,id)
      assert.equal(start-end,2400,id)
      assert.ok(Number.isInteger(count)&&count>0,id)
      end=start+count
    }
    assert.equal(end+2400,bank.lengths[name],name)
  }
})

test('all 34 effects play through a single bounded output with no duplicate voices in one frame',async()=>{
  const {bus,starts,finish,ctx}=rig()
  await finish()
  bus.unlock()
  const score=starts[0].src
  const compressor=score.next.next.next, ceiling=compressor.next, master=ceiling.next
  assert.equal(master.next,ctx.destination)
  assert.equal(master.gain.value,.84)
  assert.deepEqual(['threshold','knee','ratio','attack','release'].map(k=>compressor[k].value),[-7,6,10,.002,.13])
  const curve=ceiling.curve
  assert.ok(curve.every((y,i)=>Number.isFinite(y)&&Math.abs(y*master.gain.value)<.8&&
    (!i||y>=curve[i-1])&&Math.abs(y+curve[curve.length-1-i])<1e-6))
  assert.equal(curve[(curve.length-1)/4],-.5)
  for(const id of all){
    const n=starts.length
    for(let i=0;i<3;i++)bus.play(id,.5,sourceFor(id))
    assert.equal(starts.length,n+1,id)
    const {src}=starts.at(-1)
    assert.equal(src.next.next.next,compressor,id)
    assert.ok(src.next.gain.value>0&&src.playbackRate.value>0,id)
    const pcm=src.buffer.getChannelData(0)
    assert.ok(pcm.every(v=>Number.isFinite(v)&&Math.abs(v)<1)&&pcm.some(v=>v!==0),id)
    if(joined.includes(id))assert.deepEqual([pcm[0],pcm.at(-1)],[0,0],id)
    src.onended()
    assert.equal(src.next.next.next,null)
  }
  for(const id of ['forge','gaoler','iron','toString','__proto__','missing'])bus.play(id)
  assert.equal(starts.length,all.length+1)
  assert.equal(new Set(starts.map(s=>s.src.buffer)).size,starts.length)
})

test('enemy chains recede, warnings and boss tells keep full gain, player and scene breaks remain independent',async()=>{
  const {bus,starts,finish}=rig()
  await finish('effects','relics','iron')
  bus.unlock()
  for(const id of ['haul','slam','warn','block','howl','boss']){
    bus.play(id,0,'foe')
    bus.play(id,0,'scene')
    const [foe,scene]=starts.slice(-2).map(s=>s.src)
    assert.equal(foe.buffer,scene.buffer,id)
    assert.equal(foe.next.gain.value,scene.next.gain.value*(['haul','slam'].includes(id)?.82:1),id)
    assert.equal(foe.playbackRate.value,scene.playbackRate.value*(['boss','howl'].includes(id)?1:.92),id)
  }
  bus.play('rend',.6,'player')
  bus.play('rend',.6,'scene')
  const [cut,release]=starts.slice(-2).map(s=>s.src)
  assert.equal(starts.length,14)
  assert.equal(cut.buffer,release.buffer)
  assert.equal(cut.next.next.pan.value,.6*.65)
  assert.equal(release.next.next.pan.value,.6)
})

test('a rejected track cannot silence other cues, including a queued collapse and release',async()=>{
  const {ctx,bus,starts,finish,decode}=rig(44100,false)
  bus.unlock()
  for(const id of ['haul','slam','rend','oath','knell','bow'])bus.play(id,0,sourceFor(id))
  decode.relics(true)
  ctx.currentTime=.12
  await finish('effects')
  assert.deepEqual(starts.map(s=>s.src.buffer.length),[1.894,1.540].map(t=>Math.round(t*44100)))
  ctx.currentTime=.18
  await finish('iron')
  assert.equal(starts.length,2)
  for(const id of tracks.iron)bus.play(id,0,sourceFor(id))
  assert.equal(starts.length,5)
})

test('player, rain and foe keep their own positions and cooldowns even on one frame',async()=>{
  const {ctx,bus,starts,finish}=rig()
  await finish('relics','effects')
  bus.unlock()
  bus.play('bow',.7)
  bus.play('bow',-.7,'player')
  bus.play('bow',-.1,'scene')
  bus.play('dash',.7,'foe')
  bus.play('dash',-.7,'player')
  bus.play('dash',.2,'foe')
  bus.play('warn',.2,'foe')
  bus.play('warn')
  assert.equal(starts.length,6)
  for(const [a,b] of [[0,1],[2,3]]){
    const distant=starts[a].src, hero=starts[b].src
    assert.ok(distant.next.gain.value<hero.next.gain.value)
    assert.ok(distant.playbackRate.value<hero.playbackRate.value)
    assert.ok(distant.next.next.pan.value>0 && hero.next.next.pan.value<0)
    assert.ok(Math.abs(hero.next.next.pan.value)<distant.next.next.pan.value)
    assert.equal(distant.next.next.next,hero.next.next.next)
  }
  ctx.currentTime=.081
  bus.play('dash',-8,'foe')
  assert.equal(starts.at(-1).src.next.next.pan.value,-.85)
  bus.play('dash',0,'foe')
  assert.equal(starts.length,7)
})

for(const rate of [44100,48000])test('short feedback is pre-mixed once, bounded and click-free at '+rate+' Hz',async()=>{
  const {bus,starts,finish,ctx}=rig(rate,false)
  bus.unlock()
  await finish('effects')
  for(const id of feedback)for(let n=0;n<5;n++)bus.play(id,0,id==='block'?'foe':'player')
  assert.equal(starts.length,feedback.length)
  assert.equal(new Set(starts.map(s=>s.src.buffer)).size,feedback.length)
  for(const {src,args} of starts){
    const pcm=src.buffer.getChannelData(0)
    assert.equal(src.buffer.sampleRate,rate)
    assert.ok(src.buffer.duration/src.playbackRate.value<.4)
    assert.equal(pcm[0],0)
    assert.equal(pcm.at(-1),0)
    assert.ok(pcm.some(v=>v>.03))
    assert.ok(pcm.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
    assert.deepEqual(args,[]) // tests/demo-clock.js supplies the capture time.
  }
  ctx.currentTime=1
  bus.play('evade',0,'player')
  assert.equal(starts.at(-1).src.buffer,starts[0].src.buffer)
})

test('late decoding preserves the first action per source, discards stale or muted requests',async()=>{
  const {ctx,bus,starts,finish}=rig(44100,false)
  bus.unlock()
  bus.play('bow',.7)
  bus.play('bow',-.7,'player')
  bus.play('block',.8,'foe')
  ctx.currentTime=.07
  await finish('relics')
  assert.equal(starts.length,2)
  assert.ok(starts[0].src.next.next.pan.value>0)
  assert.ok(starts[1].src.next.next.pan.value<0)
  ctx.currentTime=.2
  bus.play('evade',0,'player')
  await finish('effects')
  assert.equal(starts.length,3)
  assert.equal(starts[2].src.next.next.pan.value,0)
  const late=rig()
  late.bus.unlock()
  late.bus.play('guard',0,'player')
  late.bus.setMuted(true)
  late.bus.setMuted(false)
  await late.finish('effects')
  assert.equal(late.starts.length,0)
})

test('score keeps its original loop end and reuses a voice when changing rooms twice',async()=>{
  const {bus,starts,finish,timers}=rig()
  await finish('gaoler','forge')
  bus.unlock()
  bus.unlock()
  bus.setBoss(true)
  bus.setBoss(false)
  assert.deepEqual(starts.map(s=>s.src.loopEnd),[80,51.2])
  assert.ok(starts.every(s=>s.src.loop))
  assert.equal(timers.size,1)
  for(const stop of timers.values())stop()
  assert.ok(starts[1].src.stopped&&!starts[0].src.stopped)
})

test('pause lowers only music, mute lowers the master and blocks new voices and offline export',async()=>{
  const {bus,starts,finish}=rig()
  bus.setPaused(true)
  bus.setMuted(true)
  await finish()
  bus.unlock()
  const music=starts[0].src.next.next, master=music.next.next.next
  assert.equal(music.gain.value,.25)
  assert.equal(master.gain.value,0)
  assert.equal(bus.canMix(),false)
  bus.play('select')
  assert.equal(starts.length,1)
  bus.setMuted(false)
  assert.equal(master.gain.value,.84)
  assert.equal(bus.canMix(),true)
  bus.play('select')
  assert.equal(starts[1].src.next.next.next,music.next)
  bus.setPaused(false)
  assert.equal(music.gain.value,1)
})

test('offline film keeps cue offsets, deterministic pitch, per-source throttling and both end fades',async()=>{
  const {bus,starts,finish}=rig()
  await finish()
  bus.unlock()
  const cues=['haul','slam','rend','rend','rend','knell','oath'].map((sound,i)=>({
    sound,source:i===4?'scene':sourceFor(sound),time:[.1,.5,.8,.81,.81,1,2][i],pan:.5
  }))
  for(const hard of [false,true]){
    const render=()=>bus.bounce(48000*5,cues,hard,1234)
    const result=await render(),again=await render()
    assert.deepEqual([result.channels,result.length,result.sampleRate],[2,240000,48000])
    assert.deepEqual(result.starts.map(s=>s.args),[[0,hard?27:43],[.1],[.5],[.8],[.81],[1],[2]])
    assert.deepEqual(result.starts.map(s=>s.src.playbackRate.value),again.starts.map(s=>s.src.playbackRate.value))
    const score=result.starts[0].src,comp=score.next.next,master=comp.next.next
    assert.equal(score.buffer.duration,hard?51.2:80)
    assert.equal(master.next,result.destination)
    assert.deepEqual(master.gain.events,[['set',0,0],['ramp',.84,.035],['set',.84,4.51],['ramp',0,4.985]])
    for(const {src} of result.starts.slice(1))assert.equal(src.next.next.next,comp)
    assert.equal(result.starts[3].src.next.next.pan.value,.325)
    assert.equal(result.starts[4].src.next.next.pan.value,.5)
  }
  assert.equal(starts.length,1,'export must not send audio to the live context')
})

for(const rate of [44100,48000])test('shipped MP3 decode, cue envelopes, stereo loop joins and coincident peaks at '+rate+' Hz',
  {skip:acoustics.available?false:'local FFmpeg required'},async t=>{
    const pcm=acoustics.decode(bank,rate)
    const {bus,starts,finish}=rig(rate,rate===48000,pcm)
    bus.unlock()
    await finish()
    const forge=starts[0].src
    const scores=[acoustics.score('forge',forge)]
    const cues=all.map((id,i)=>{
      bus.play(id,0,sourceFor(id))
      assert.equal(starts.length,i+2,id)
      return acoustics.cue(id,starts.at(-1).src,joined.includes(id))
    })
    const stress=acoustics.stress(forge,starts.slice(1).map(s=>s.src))
    bus.setBoss(true)
    scores.push(acoustics.score('gaoler',starts.at(-1).src))
    t.diagnostic(JSON.stringify({rate,scores,stress}))
    if(process.env.TARTARUS_AUDIO_REPORT==='1')console.table(cues)
  })

test('only an active sword cut gets a deflect cue, while evade, counter and both shields remain distinct',()=>{
  const cues=[]
  const g=new Game({seed:9,emit:e=>{if(e.name==='sound')cues.push(e)}})
  const p=g.p
  g.begin()
  g.foes=[]
  g.pots=[]
  g.bullet(p,0,0,5,'wisp')
  g.updateBullets(1/120)
  assert.equal(cues.some(e=>e.sound==='deflect'),false)
  p.dash=p.invul=.12
  g.hurt(4,0)
  g.bullet(p,0,0,5,'wisp')
  g.slash({a:0,index:0,counter:true})
  p.dash=p.invul=0
  g.links.ward=true
  g.hurt(4,0)
  const king=g.spawn('k',1100,470)
  g.spawn('a',1180,540)
  g.hit(king,10,0,0,'arrow')
  assert.deepEqual(cues.filter(e=>feedback.includes(e.sound)).map(e=>[e.sound,e.source]),
    [['evade','player'],['counter','player'],['deflect','player'],['guard','player'],['block','foe']])
})

test('a damaged atlas has an explicit partial state and keeps surviving voices in the film',async()=>{
  const {bus,finish,decode}=rig()
  assert.equal(bus.mixState(),'empty')
  decode.iron(true)
  await finish('gaoler')
  assert.equal(bus.mixState(true),'partial')
  assert.equal(bus.canMix(false),false)
  await finish('forge','effects','relics')
  assert.equal(bus.mixState(true),'partial')
  assert.equal(bus.canMix(true),true)
  const film=await bus.bounce(96000,[{sound:'rend',time:.21},{sound:'knell',time:.25}],true,1)
  assert.equal(film.starts.length,2)
  bus.setMuted(true)
  assert.equal(bus.mixState(false),'muted')
  assert.equal(bus.canMix(true),false)
})

test('unrelated missing boss score does not downgrade the regular film',async()=>{
  const {bus,finish}=rig()
  await finish('effects','iron','relics','forge')
  assert.equal(bus.mixState(false),'ready')
  assert.equal(bus.mixState(true),'partial')
  await finish('gaoler')
  assert.equal(bus.mixState(true),'ready')
})

test('rapid hits yield to criticals and warning cues with matching gain in the replay',async()=>{
  const {ctx,bus,finish,starts}=rig()
  await finish()
  bus.unlock()
  const cues=[['hit',0],['hit',.03],['hit',.06],['crit',.07],['warn',.08],['hit',.125],['hit',.5],['warn',.51],['crit',1]]
  for(const [sound,time] of cues){
    ctx.currentTime=time
    bus.play(sound)
  }
  const live=starts.slice(1).map(s=>s.src.next.gain.value)
  const movie=await bus.bounce(48000*4,cues.map(([sound,time])=>({sound,time})),false,94)
  assert.deepEqual(movie.starts.slice(1).map(s=>s.src.next.gain.value),live)
  assert.equal(live.length,8)
  const [lead,repeat,crit,tell,after,last,warn,isolated]=live
  assert.ok(repeat>0&&repeat<.45*lead&&after<.45*lead)
  assert.ok(crit>=.6*isolated&&crit>after)
  assert.equal(lead,last)
  assert.equal(tell,warn)
})
