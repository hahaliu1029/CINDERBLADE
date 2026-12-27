// Launch installed Google Chrome on a disposable local profile and drive it via CDP.
// Usage: node tests/chrome.cjs smoke|run|run-alt|run-bow|screens|touch|controls|variety|invite|book|benchmark|sprint|timing|fullscreen|demo|rehearse|foley|rushes|hands|pad|clip|duel|review|round|occlusion|profile|touchpit|devices|access|keyboard|gallery|branding|languages|fury|honours|laurels|offers|showcase|stream|published|cover|slate [path-to-build]
'use strict'
const fs=require('node:fs')
const {spawn}=require('node:child_process')
const path=require('node:path')
const os=require('node:os')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const mode=process.argv[2]||'smoke'
const showcase=process.argv[4]||'axe'
const film=['demo','rehearse','foley','rushes'].includes(mode)
const folder=mode==='demo'?(process.env.REEL_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'tartarus-film-'))):''
const en=process.env.TEST_LANG==='en'
const page=pathToFileURL(path.resolve(__dirname,'..',process.argv[3]||'index.html'))
if(en)page.search='lang=en'
const site=['showcase','stream','published'].includes(mode)
let server,target=page.href
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ash-chrome-'))
const out=process.env.SHOTS_DIR||os.tmpdir()
fs.mkdirSync(out,{recursive:true})
const exe=process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const chrome=spawn(exe,[...(mode==='fullscreen'||process.env.SHOW_CHROME?[]:['--headless=new']),...(process.env.CPU_GRAPHICS?['--disable-gpu']:[]),'--no-first-run','--no-default-browser-check','--disable-background-networking',
  '--disable-sync','--disable-component-update','--disable-extensions','--remote-debugging-pipe','--mute-audio','--window-size=1440,810','--user-data-dir='+profile,'about:blank'],
  {stdio:['ignore','ignore','pipe','pipe','pipe']})
let buf='',trace='',sid,counter=0
const queue=new Map(),errors=[],files=new Set()
chrome.stderr.on('data',s=>trace+=s)
chrome.stdio[4].setEncoding('utf8')
chrome.stdio[4].on('data',chunk=>{
  buf+=chunk
  let i
  while((i=buf.indexOf('\0'))>=0){
    const msg=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1)
    if(msg.id&&queue.has(msg.id)){
      const {resolve,reject,timeout}=queue.get(msg.id)
      clearTimeout(timeout)
      queue.delete(msg.id)
      if(msg.error)reject(new Error(msg.error.message))
      else resolve(msg.result)
    }
    if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text)
    if(msg.method==='Network.requestWillBeSent'&&msg.params.request.url.startsWith('file:'))files.add(msg.params.request.url)
  }
})
chrome.on('exit',()=>{
  for(const q of queue.values()){
    clearTimeout(q.timeout)
    q.reject(new Error(trace.slice(-1000)||'Chrome closed'))
  }
  fs.rmSync(profile,{recursive:true,force:true,maxRetries:3})
  for (const pipe of [chrome.stderr,chrome.stdio[3],chrome.stdio[4]])pipe?.destroy()
})
function call(method,params={},session=sid){
  return new Promise((resolve,reject)=>{
    const id=++counter
    const timeout=setTimeout(()=>{queue.delete(id);reject(Error('Timeout: '+method+' '+trace.slice(-1500)))},18000)
    queue.set(id,{resolve,reject,timeout})
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId:session||undefined})+'\0')
  })
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function read(expression){
  const {result,exceptionDetails}=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
  if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text)
  return result?.value
}
async function until(expr,timeout=6000){
  const t=Date.now()
  while(!await read(expr)){
    if(errors.length||Date.now()-t>timeout)throw Error('Timed out: '+expr+' '+errors.join(' / '))
    await wait(60)
  }
}
async function shot(name){
  await wait(55)
  // Frame metrics do not require archiving a folder full of identical
  // backgrounds. Only keep requested print candidates during long passes.
  if(process.env.KEEP_SHOTS&&!new RegExp(process.env.KEEP_SHOTS).test(name))return
  const {data}=await call('Page.captureScreenshot',{format:'png',fromSurface:true})
  fs.writeFileSync(path.join(out,'tartarus-'+name+'.png'),Buffer.from(data,'base64'))
  console.log('screen',name)
}
const key=(code,held)=>call('Input.dispatchKeyEvent',{type:held?'keyDown':'keyUp',key:code.replace('Key','').replace('Digit','').toLowerCase(),code})
async function tap(code){await key(code,true);await key(code,false)}
async function mouse(x,y,type='mousePressed',button='left'){
  const buttons=type==='mousePressed'?(button==='left'?1:2):0
  await call('Input.dispatchMouseEvent',{x,y,type,button,buttons,clickCount:1})
}
async function click(selector){
  const point=await read('(()=>{const el=document.querySelector('+JSON.stringify(selector)+');if(!el||el.disabled)return null;const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
  assert.ok(point,'Missing button '+selector)
  await mouse(...point);await mouse(...point,'mouseReleased')
}
async function size(width,height,mobile=false){
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:Number(process.env.TEST_RATIO||1),mobile})
  await call('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:mobile?5:1})
}
async function start(){
  const {targetInfos}=await call('Target.getTargets')
  const attached=await call('Target.attachToTarget',{targetId:targetInfos.find(x=>x.type==='page').targetId,flatten:true})
  sid=attached.sessionId
  await call('Page.enable')
  await call('Runtime.enable')
  await call('Network.enable')
  // A system accessibility setting must not silently change the simulation
  // clock of a recorded input sequence. Only override this disposable tab.
  const fixedClock=film||['review','round','duel','fury','laurels'].includes(mode)||mode==='clip'&&showcase==='duel'
  const motion=film?'full':process.env.MOTION||(fixedClock?'full':'')
  if(motion){
    assert.ok(['full','reduce'].includes(motion),'MOTION must be full or reduce')
    await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',
      value:motion==='reduce'?'reduce':'no-preference'}]})
  }
  if(mode==='devices'||mode==='occlusion'&&showcase==='mobile'||mode==='round'&&(process.argv[5]==='vertical'||process.argv[5]?.endsWith('-portrait')))await size(390,844,true)
  else if(film)await size(1920,1080)
  else if(mode!=='fullscreen')await size(1440,810)
  if(mode==='profile'&&process.argv[4]==='software'){
    await call('Page.addScriptToEvaluateOnNewDocument',{source:`
      const oldCtx=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(name,opts={}){
        return oldCtx.call(this,name,name==='2d'?{...opts,willReadFrequently:true}:opts)
      }`})
  }
  if(['review','hands','round','duel','pad','occlusion','fury','laurels'].includes(mode)||mode==='clip'&&showcase==='duel')await call('Page.addScriptToEvaluateOnNewDocument',{source:fs.readFileSync(path.join(__dirname,'cadence.js'),'utf8')})
  if(film){
    const track=showcase==='guard'?fs.readFileSync(path.join(__dirname,'guard.play'),'utf8'):''
    const settings={planOnly:['foley','rehearse'].includes(mode),fxOnly:mode==='foley',showcase,track}
    await call('Page.addScriptToEvaluateOnNewDocument',{source:'Object.assign(window,'+JSON.stringify(settings)+');\n'+fs.readFileSync(path.join(__dirname,'demo-clock.js'),'utf8')})
  }
  // Observe the actual running instance without shipping any debug interface.
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
    let api
    Object.defineProperty(window,'Tartarus',{get(){return api},set(v){
      api=v
      const G=v.Game
      v.Game=class extends G{constructor(args){super({...args,seed:args.seed??29});window.g=this}}
    }})
    window.sounds=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){window.sounds.push(this.buffer?.duration);return start.apply(this,args)}
    window.framesSeen=0
    requestAnimationFrame(function count(){window.framesSeen++;requestAnimationFrame(count)})
  `})
  if(site){
    server=await require('./site.cjs').serve(mode==='published')
    target=server.origin+(mode==='stream'?'':'watch/')+(en?'?lang=en':'')
    if(mode==='stream'){
      await call('Network.setCacheDisabled',{cacheDisabled:true})
      server.delay.set('art/chamber.webp',1500)
    }else{
      // A cold CDN can return video metadata before the player script.
      // Sample the first visible frame before any interaction.
      if(server.delay){
        server.delay.set('watch/cinema.js',650)
        server.delay.set('watch/intro.mp4',new Promise(resolve=>{server.releaseMovie=resolve}))
      }
      await call('Page.addScriptToEvaluateOnNewDocument',{source:`
        if(location.pathname.endsWith('/watch/'))requestAnimationFrame(function first(){
          const main=document.querySelector('main')
          if(!main?.checkVisibility({visibilityProperty:true}))return requestAnimationFrame(first)
          window.firstCinemaFrame=[document.documentElement.lang,
            document.querySelector('.duel span')?.textContent,
            document.querySelector('#start')?.hidden,document.querySelector('#chapters')?.hidden,
            document.querySelector('#film')?.controls]
        })
      `})
    }
  }
  await call('Page.navigate',{url:target})
  if(site)return
  await until('window.g && !document.querySelector("#hud").hidden',20000)
  await wait(260)
  assert.equal(await read('g.state'),'ready')
  if(motion)assert.equal(await read('matchMedia("(prefers-reduced-motion:reduce)").matches'),motion==='reduce')
  console.log('loaded',target,files.size+' local requests')
}
async function smoke(){
  await shot('ready')
  await click('#help')
  await wait(280);await shot('guide')
  await tap('Escape')
  assert.equal(await read('document.querySelector("#screen").hidden'),true)
  await click('.sound')
  assert.equal(await read('document.querySelector(".sound").getAttribute("aria-label")'),en?'Unmute':'打开声音')
  await tap('KeyM')
  await key('KeyD',true)
  await until('g.p.x>890')
  await key('KeyD',false)
  await tap('Space')
  await until('g.p.dash>0')
  await shot('dash')
  await mouse(1261,325)
  await until('g.p.swing?.done')
  await shot('swing')
  await mouse(1261,325,'mouseReleased')
  await mouse(1216,320,'mousePressed','right')
  await mouse(1216,320,'mouseReleased','right')
  await until('g.p.nova>0')
  await shot('burst')
  await tap('Escape')
  await wait(250);await shot('paused')
  const t=await read('g.t')
  await wait(300)
  assert.equal(await read('g.t'),t)
  await click('[data-click="setup"]')
  await click('[data-click="pact-blood"]')
  await wait(280);await shot('pact')
  await click('[data-click="start"]')
  assert.equal(await read('g.p.maxHp'),75)
  await key('KeyJ',true)
  await until('g.p.swing')
  const now=await read('[performance.now(),framesSeen]')
  await wait(1700)
  const update=await read('[performance.now(),framesSeen,sounds.length,sounds.slice(0,6),g.t]')
  console.log('fps',Math.round(1000*(update[1]-now[1])/(update[0]-now[0])),'sound starts',update.slice(2,4),'t',update[4])
  assert.ok(update[2]>2)
  await key('KeyJ',false)
  await shot('battle')
  await tap('Escape')
  await click('[data-click="resume"]')
  await until('g.t>'+update[4])
}
async function main(){
  try{
    await start()
    if(mode==='stream')await require('./stream.cjs')({server,read,call,wait,click,tap,shot,until,size,en})
    else if(site)await require('./site.cjs').inspect({server,read,call,wait,click,tap,shot,until,size,en})
    else if(mode==='smoke')await smoke()
    else if(['run','run-alt','run-bow','sprint'].includes(mode))await run()
    else if(mode==='variety')await variety()
    else if(mode==='invite')await invite()
    else if(mode==='book')await book()
    else if(mode==='benchmark')await benchmark()
    else if(mode==='laurels')await require('./laurels.cjs')({read,call,click,tap,key,shot,wait,until,size,en})
    else if(mode==='honours')await require('./honours.cjs')({read,call,click,tap,shot,wait,until,size,en})
    else if(mode==='timing')await timing()
    else if(['hands','round','duel'].includes(mode))await require('./table.cjs')({mode,read,call,click,shot,wait,until,key,tap,mouse,size,out})
    else if(mode==='codec'){
      console.log('aac',await read("window.AudioEncoder?AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:192000,aac:{format:'aac'}}):false"))
      console.log('h264',await read("Promise.all(['avc1.64002A','avc1.4D002A','avc1.42002A','avc1.420028'].map(async codec=>(await VideoEncoder.isConfigSupported({codec,width:1080,height:1920,framerate:60,bitrate:13500000,latencyMode:'realtime',avc:{format:'avc'}})).supported))"))
    }
    else if(mode==='clip')await require('./clip.cjs')({mode,read,call,click,shot,wait,until,key,tap,mouse,size,out,profile,en})
    else if(mode==='languages')await require('./language.cjs')({read,call,click,shot,wait,until,tap,size,target,en})
    else if(mode==='fury'){
      await read('cadence.install();cadence.advance(1)')
      // A player collected exactly 100 Fury with the last hit of wave 1.
      // Reproduce those inputs, then wait instead of pressing Q on empty air.
      const advance=n=>read('cadence.advance('+n+')')
      for(const item of '+j +a +s 32 -s 22 space 25 -a e 55 +d space 60 42 -d 55 +a 40 -a 150'.split(' ')){
        if(Number(item))await advance(Number(item))
        else if(item==='space')await tap('Space')
        else if(item==='e')await tap('KeyE')
        else await key('Key'+item[1].toUpperCase(),item[0]==='+')
      }
      const first=await read('g.t')
      assert.deepEqual(await read('[g.kills,g.foes.length,g.p.fury,g.p.hp,cadence.stats.length]'),[5,0,100,83,482])
      await shot('waiting')
      let empty=0,recommended=false,shown=0
      for(let i=0;i<255;i++){
        const x=await read(`(()=>{
          cadence.advance(1)
          return {n:cadence.stats.length,t:g.t,live:g.foes.filter(e=>e.hp>0&&e.state!=='rise').length,
            primed:g.chargeReady,lit:document.querySelector('[data-action=ult]').classList.contains('primed'),
            hint:/奥义就绪|Ultimate ready/.test(document.querySelector('#notice').textContent),target:g.ultimateInReach}
        })()`)
        assert.equal(x.lit,x.primed)
        if(x.primed&&!x.live)empty++
        if(x.hint){
          assert.ok(x.target,JSON.stringify(x))
          shown=x.t;await shot('aimed');recommended=true;break
        }
      }
      assert.ok(empty>12&&recommended,'empty '+empty)
      await key('KeyJ',false)
      await tap('KeyQ')
      await read('cadence.advance(6)')
      assert.ok(await read("g.p.ult>0&&g.ults===1&&!g.chargeReady"))
      console.log('full at',first.toFixed(2),'waited',empty,'empty frames, actionable prompt at',shown.toFixed(2))
    }
    else if(mode==='offers')await require('./offers.cjs')({mode,read,call,click,shot,wait,until,key,tap,mouse,size,out})
    else if(mode==='occlusion')await require('./occlusion.cjs')({read,shot,wait,size,showcase})
    else if(mode==='pad')await require('./pad.cjs')({mode,read,call,click,shot,wait,until,key,tap,mouse,size,out})
    else if(mode==='review')await require('./cadence.cjs')({mode,read,call,click,shot,wait,until,key,tap,mouse,size,out})
    else if(['profile','keyboard','direction','access','walking','clips','touchpit','devices','highlights','gallery'].includes(mode)){
      await require('./direction.cjs')({mode,read,call,click,shot,wait,until,key,tap,mouse,size,out,files,errors})
    }
    else if(mode==='branding'){
      await read("document.querySelector('#loading').hidden=false")
      await read("Promise.all(Array.from(document.querySelectorAll('#loading img'),a=>a.decode())).then(()=>true)")
      for(const [w,h] of [[1440,810],[390,844],[812,375],[2560,1080]]){
        await size(w,h,w<900)
        await wait(99)
        await shot('title-'+w)
      }
      assert.ok(await read("document.querySelector('#loading .gameTitle').naturalWidth>=1000"))
      await read("document.querySelector('#loading').hidden=true")
    }
    else if(mode==='cover'||mode==='slate'){
      await require('../dev/intertitles.cjs')({mode,read,call,out,showcase})
    }
    else if(mode==='screens')await screens()
    else if(mode==='touch')await touch()
    else if(mode==='controls')await controls()
    else if(mode==='fullscreen')await fullscreen()
    else if(film)await demo()
    else if(mode==='portrait'||mode==='portrait-sample'){
      const run=require('../dev/vertical.cjs')
      await run({mode,read,call,out})
    }
    else throw Error(mode)
    if(!site&&process.argv[3]&&page.pathname!==pathToFileURL(path.resolve(__dirname,'../index.html')).pathname){
      // A language change may reload the very same file with a new query.
      const paths=new Set(Array.from(files,s=>new URL(s).pathname))
      assert.equal(paths.size,mode==='invite'?3:1)
      assert.ok(paths.has(page.pathname))
    }
    assert.deepEqual(errors,[])
    console.log('PASS',mode)
  }finally{
    server?.close()
    const stop=setTimeout(()=>chrome.kill(),2500)
    stop.unref()
    await call('Browser.close',{},null).catch(()=>{})
    chrome.stdio[3].end()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;chrome.kill()})

async function run(){
  const weapon=mode==='run'?'sword':mode==='run-alt'?'axe':'bow'
  const path=mode==='run'?'000':mode==='run-alt'?'111':'101'
  const race=mode==='sprint'
  if(race){
    await click('#sprintButton')
    await until('g.sprint')
    await tap('KeyB')
    await until('!g.sprint')
    await tap('KeyB')
    await until('g.sprint')
  }
  await tap(weapon==='bow'?'Digit2':weapon==='axe'?'Digit3':'Digit1')
  assert.equal(await read('g.weapon'),weapon)
  if(race)await shot('sprint-ready')
  const held=new Set()
  async function change(names){
    for(const k of held)if(!names.includes(k)){await key(k,false);held.delete(k)}
    for(const k of names)if(!held.has(k)){await key(k,true);held.add(k)}
  }
  const pref=['edge','bolt','bite','sweep','quick','fury','star','life','revive','armor','nova','wing','ghost','soul','spark']
  const ends=Date.now()+240000
  const shots=new Set()
  let stage=-1
  while(Date.now()<ends){
    if(errors.length)throw Error(errors.join())
    const s=await read(`(()=>{
      const {dist,dir}=Tartarus,p=g.p
      const seal=g.seals.find(s=>!s.lit)
      const priority=g.hunt||g.foes.find(e=>e.hp>0&&e.type==='a'&&e.state!=='rise')
      const target=seal||priority||g.nearest(p)
      const d=target?dist(p,target):9999
      const a=target?dir(p,target):0
      const danger=g.foes.find(e=>e.state==='wind'&&e.wait<.19&&
        (e.skill==='rush'?dist(e,p)<260:dist(e,p)<e.reach&&e.skill!=='cast'))
      const zone=g.zones.some(z=>z.life<.25&&dist(z,p)<z.r)
      const evade=!!((danger||zone)&&!p.dash&&p.charges)
      const direction=evade?(zone?(p.x>800?Math.PI:0):dir(p,danger)+(danger.skill==='rush'?Math.PI/2:0)):a
      return {count:framesSeen,now:performance.now(),tier:g.checkpoint,ultimate:g.chargeReady,seal:!!seal,art:g.stage.art,skill:g.p.novaPose,hp:p.hp,max:p.maxHp,gold:g.money,heal:g.healPrice,kills:g.kills,d,dx:Math.round(Math.cos(direction)),dy:Math.round(Math.sin(direction)),canFire:!p.nova,evade,state:g.state,level:g.level,time:g.t,options:g.options.map(b=>b.id),phase:g.boss?.phase,warded:g.altars}
    })()`)
    if(stage!==s.level){
      stage=s.level
      console.log('Room',stage+1,'hp',s.hp,'kills',s.kills,'gold',s.gold,'t',Math.round(s.time))
      await shot('room-'+stage)
    }
    if(race&&s.state==='fight'&&s.kills>43&&!shots.has('horde')){
      shots.add('horde')
      await shot('sprint-mid')
    }
    if(race&&s.state==='fight'&&s.tier>=4&&!shots.has('companion')){
      shots.add('companion')
      await shot('sprint-pet')
    }
    if(s.state==='route'){
      await change([])
      await wait(240)
      await shot('fork-'+stage)
      if(stage===0&&s.hp>56){
        await click('[data-click="stake"]')
        await shot('stake')
      }
      await click('[data-click="route'+path[stage]+'"]')
      await until('g.level==='+(stage+1))
      continue
    }
    if(s.state==='choose'){
      await change([])
      await wait(255)
      await shot((race?'sprint-'+s.tier:'reward-'+stage)+'-'+s.options.length)
      assert.ok(await read("[...document.querySelectorAll('.panel button')].every(x=>x.getBoundingClientRect().bottom<=innerHeight+1&&x.getBoundingClientRect().top>=-1)"))
      if(await read('!document.querySelector("[data-click=heal]").disabled'))await click('[data-click="heal"]')
      if(await read('!!document.querySelector("[data-click=extra]:enabled")')){
        await click('[data-click="extra"]')
        assert.ok(await read('g.picksLeft>=2&&g.picksLeft<=3'))
      }
      if(await read('g.canTakeAll')){
        const prior=await read('g.bestowed')
        assert.equal(await read('g.picksLeft'),s.options.length)
        assert.ok(await read('!!document.querySelector("[data-click=takeAll]:enabled")'))
        await click('[data-click="takeAll"]')
        await until(stage===3?'g.level===4':"g.state==='route'")
        assert.equal(await read('g.bestowed'),prior+s.options.length)
        console.log('Took all',s.options)
        continue
      }
      const buyingTwo=await read('g.picksLeft>1')
      const picked=pref.find(id=>s.options.includes(id))
      console.log('Chosen',picked)
      const n=Math.max(0,s.options.indexOf(picked))
      if(stage%2)await tap('Digit'+(n+1))
      else await click('[data-click="take'+n+'"]')
      if(buyingTwo)await until('g.options.length==='+(s.options.length-1))
      else if(race){
        await until("g.state==='ready'")
        assert.equal(await read("g.t"),s.time)
        await tap('KeyB')
        assert.ok(await read('g.sprint && g.t>0 && document.querySelector("#challengeTools").hidden'))
      }
      else if(stage===3)await until('g.level===4')
      else await until("g.state==='route'")
      continue
    }
    if(s.state==='dead'||s.state==='won'){
      await change([])
      console.log('end',s.state,'hp',s.hp,'kills',s.kills,Math.round(s.time))
      await wait(550);await shot(race?'sprint-end':'end')
      if(race){
        const stats=await read('[g.score,g.checkpoint,g.activeLinks.map(u=>u.name),g.ults,g.perfects,g.t,g.kills,g.state,Tartarus.challengeCode(g)]')
        console.log('sprint',stats)
        assert.deepEqual([stats[1],stats[6],stats[7]],[5,100,'won'])
        await click('[data-click=poster]')
        await wait(220)
        await shot('sprint-poster')
        assert.ok(await read("document.querySelector('#posterPreview canvas').toDataURL().length>250000"))
        await tap('Escape')
        await tap('Enter')
        await until("g.sprint&&g.state==='ready'&&!g.t")
        await tap('KeyT')
        await click('#duel input')
        await call('Input.insertText',{text:stats[8]})
        await click('[data-click=duel]')
        await until("g.locked&&g.sprint")
        assert.equal(await read('Tartarus.challengeCode(g)'),stats[8])
        await tap('KeyB')
        assert.ok(await read("!g.sprint&&!g.locked"))
        return
      }
      if(s.state==='won'){
        assert.ok(await read('sounds.some(s=>s>51&&s<52)'))
        console.log('points',await read('[g.score,g.ults,g.perfects,g.route.map(s=>s.art),g.rewards,g.inventory]'))
        await click('[data-click="poster"]')
        await wait(270)
        await shot('poster-'+weapon)
        assert.ok(await read("document.querySelector('#posterPreview canvas').toDataURL().length>250000"))
        await click('[data-click="back"]')
        assert.equal(await read('document.activeElement.dataset.click'),'retry')
        await read('document.querySelector("[data-click=challenge]").focus()')
        await tap('Enter')
        assert.equal(await read('g.heat'),1)
        assert.equal(await read('g.state'),'ready')
      }
      assert.equal(s.state,'won')
      return
    }
    if(stage===4&&s.warded&&!shots.has('enrage')){
      shots.add('enrage')
      await shot('enrage')
    }
    if(s.phase===2&&!s.warded&&!shots.has('exposed')){
      shots.add('exposed')
      await shot('exposed')
    }
    const keys=[]
    if(s.evade||s.d>(s.seal?29:110)&&s.d<5000){
      if(s.dx)keys.push(s.dx>0?'KeyD':'KeyA')
      if(s.dy)keys.push(s.dy>0?'KeyS':'KeyW')
    }
    if(!s.seal&&(s.d<(weapon==='bow'?755:weapon==='axe'?385:215)||s.state==='ready'))keys.push('KeyJ')
    await change(keys)
    if(s.evade)await tap('Space')
    else if(s.ultimate&&s.d<391&&s.state==='fight'){
      await tap('KeyQ')
      if(!shots.has('ult')){shots.add('ult');await wait(180);await shot('ult-'+weapon)}
    }else if(s.canFire&&s.d<(weapon==='sword'?232:534))await tap('KeyE')
    await wait(105)
  }
  throw Error('run timed out')
}
async function screens(){
  await shot('ready')
  await click('#help')
  await wait(285)
  await shot('guide')
  assert.ok(await read('document.querySelector(".panel").getBoundingClientRect().height < innerHeight'))
  await tap('Escape')
  for(const [w,h] of [[1512,722],[1280,800],[1024,768],[2560,1080]]){
    await size(w,h)
    await wait(160)
    await shot(w+'')
  }
  await size(1440,810)
  await read('g.money=166;g.p.hp=54;g.between()')
  await wait(260)
  await shot('choose')
  await click('[data-click="reroll"]')
  assert.equal(await read('g.money'),151)
  await click('[data-click="heal"]')
  assert.equal(await read('g.money'),126)
  await click('[data-click="extra"]')
  assert.equal(await read('g.money'),21)
  await click('[data-click="take1"]')
  assert.deepEqual(await read('[g.options.length,g.picksLeft,g.level]'),[2,1,0])
  await shot('choose2')
  await click('[data-click="take0"]')
  await wait(260)
  await shot('roads')
  await click('[data-click="route0"]')
  assert.equal(await read('g.level'),1)
  await read('g.hurt(g.p.hp,0);g.begin();g.hurt(g.p.hp,0);if(g.revived){g.p.invul=0;g.hurt(g.p.hp,0)}')
  await wait(300)
  await shot('death')
  await click('[data-click="retry"]')
  assert.equal(await read('g.level===0&&g.p.hp===100'),true)
}

async function touch(){
  const event=async(type,points=[])=>call('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id}))})
  const point=async(sel,id=5)=>read('(()=>{const b=document.querySelector('+JSON.stringify(sel)+').getBoundingClientRect();return [Math.round(b.x+b.width/2),Math.round(b.y+b.height/2),'+id+']})()')
  const press=async sel=>{await event('touchStart',[await point(sel)]);await event('touchEnd');await wait(150)}
  for(const [w,h] of [[844,390],[390,844]]){
    await size(w,h,true)
    await call('Page.reload')
    await wait(650)
    await until('window.g&& !document.querySelector("#hud").hidden')
    await wait(260)
    await shot('phone'+w)
    await press('#sprintButton')
    await until('g.sprint')
    await shot('trial'+w)
    await press('#sprintButton')
    await until('!g.sprint')
    await press('#help')
    await wait(250)
    await shot('guide'+w)
    await press('[data-click="resume"]')
    await press('#challengeButton')
    await wait(260)
    await shot('daily'+w)
    await press('[data-click="back"]')
    const joy=await point('#joystick',1)
    await event('touchStart',[joy])
    joy[0]+=40
    await event('touchMove',[joy])
    await until('g.p.x>832')
    const k=await point('[data-action=slash]',2)
    await event('touchStart',[joy,k])
    await until('g.p.swing?.done')
    await shot('touch'+w)
    await event('touchEnd')
    await press('[data-action=dash]')
    await until('g.p.charges<g.maxDash')
    await press('[data-action=nova]')
    await until('g.p.nova>0')
    await press('#pause')
    await wait(250)
    await shot('pause'+w)
    await press('[data-click="resume"]')
    await read('g.money=160;g.p.hp=54;g.between()')
    await wait(330)
    await shot('reward'+w)
    await press('[data-click="book"]')
    await press('[data-click="group4"]')
    await shot('touch-book'+w)
    await press('[data-click="back"]')
    assert.ok(await read("!!document.querySelector('.panel.choose')"))
    await press('[data-click="heal"]')
    assert.equal(await read('g.money'),135)
    await press('[data-click="take1"]')
    await until("g.state==='route'")
    await wait(230);await shot('paths'+w)
    await press('[data-click="route0"]')
    await until('g.level===1')
    await shot('next'+w)
    console.log('touch tests',w,h)
  }
}

async function controls(){
  assert.equal(await read('g.t'),0)
  await click('#pause')
  assert.equal(await read('!!document.querySelector(".panel.pause")'),true)
  await click('[data-click="guide"]')
  await click('[data-click="back"]')
  assert.equal(await read('!!document.querySelector(".panel.pause")'),true)
  await click('[data-click="resume"]')
  await mouse(340,312)
  await until('g.p.swing?.done')
  assert.ok(await read('Math.cos(g.p.swing.a)<0'))
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:340,y:312,button:'right',buttons:3,clickCount:1})
  await wait(210)
  const dual=await read('g.p.nova')
  console.log('right click while holding left',dual)
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:340,y:312,button:'right',buttons:1,clickCount:1})
  await mouse(340,312,'mouseReleased')
  assert.ok(dual>0)
  await wait(640)
  assert.equal(await read('g.p.swing'),null)
  await read("window.dispatchEvent(new Event('blur'))")
  assert.equal(await read('!!document.querySelector(".panel.pause")'),true)
  await tap('Escape')
  await tap('KeyM')
  await call('Page.reload')
  await wait(900)
  await until('window.g&& !document.querySelector("#hud").hidden')
  assert.equal(await read('document.querySelector(".sound").getAttribute("aria-label")'),en?'Unmute':'打开声音')
  await tap('KeyM')
  await tap('KeyJ')
  await until('g.state==="dead"',50000)
  await wait(500)
  await shot('lost')
  await tap('Enter')
  assert.equal(await read('g.state'), 'ready')
  assert.equal(await read('g.p.hp'),100)
}
async function fullscreen(){
  await read(`(()=>{
    window.fslog=[]
    const native=Element.prototype.requestFullscreen
    Element.prototype.requestFullscreen=function(){
      fslog.push({activation:navigator.userActivation.isActive,focus:document.hasFocus(),enabled:document.fullscreenEnabled})
      const result=native.apply(this,arguments)
      result.catch(e=>fslog.push(e.toString()))
      return result
    }
    document.addEventListener('fullscreenchange',()=>fslog.push(!!document.fullscreenElement))
  })()`)
  await click('#fullscreen')
  await wait(950)
  console.log('click full',await read('fslog'))
  const full=await read('!!document.fullscreenElement')
  if(full)await click('#fullscreen')
  await wait(900)
  await call('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'f',code:'KeyF',windowsVirtualKeyCode:70})
  await key('KeyF',false)
  await wait(1000)
  console.log('key full',await read('fslog'))
  if(full)assert.equal(await read('!!document.fullscreenElement'),true)
  else assert.match(await read('document.querySelector("#notice").textContent'),en?/fullscreen/i:/切换全屏/)
}

async function demo(){
  console.log('Fixed-step demo',showcase,folder)
  assert.ok(['axe','sword','bow','guard'].includes(showcase))
  await wait(1250)
  const log=[]
  const plan=(process.argv[5]||'0-6599').split(',').map(pair=>{
    const [a,b=a]=pair.split('-').map(Number)
    assert.ok(a>=0&&a<=b)
    return [a,b]
  }).sort((a,b)=>a[0]-b[0])
  const cap=Math.min(showcase==='sword'?1080:6599,plan.at(-1)[1])
  const sink=mode==='demo'?require('../dev/reel.cjs').create(folder,{fps:60,width:1920,height:1080,format:'png',crf:11,maxrate:38}):null
  // Do not rasterise the arena when only the score and timings are needed.
  if(mode==='rehearse'||mode==='foley')await read('BattleView.prototype.draw=()=>{};void 0')
  let signal=''
  let files=0
  try{
  for(let i=0;i<=cap;){
    if(errors.length)throw Error(errors.join('\n'))
    const capture=(mode==='demo'||mode==='rushes')&&plan.some(([a,b])=>i>=a&&i<=b)
    const end=plan.find(range=>range[0]>i)?.[0]||cap+1
    const batch=capture?1:Math.min(16,cap+1-i,end-i)
    const series=await read('Array.from({length:'+batch+'},()=>advanceVideo())')
    for(const status of series){
      log.push(status)
      const tag=[status[1],status[2],status[5],status[9],status[11],status[16]].join()
      if(signal!==tag||i%300===0){
        console.log(i,status[12],status[2],'kills',status[3],'ult',status[5],'hp',status[6],'altars',status[9],'perfects',status[11],status[16]?'poster':'')
        signal=tag
      }
      if(i===60)assert.ok(status[4]>1)
      if(capture){
        if(sink){
          const {data}=await call('Page.captureScreenshot',{format:'png',optimizeForSpeed:true,fromSurface:true})
          await sink.write(i,Buffer.from(data,'base64'))
        }else{
          const {data}=await call('Page.captureScreenshot',{format:'jpeg',quality:93,fromSurface:true})
          fs.writeFileSync(path.join(out,'rush-'+showcase+'-'+i+'.jpg'),Buffer.from(data,'base64'))
        }
        files++
        if(files%180===0)console.log('   captured',files,'at',i)
      }
      i++
    }
    if(log.at(-1)[17]>193)break
  }
  if(sink)console.log('REEL',JSON.stringify(await sink.close()))
  }finally{await sink?.abort()}
  const dest=mode==='demo'?path.join(folder,'frames.json'):path.join(out,'tartarus-'+showcase+(mode==='rushes'?'-rushes':'-plan')+'.json')
  fs.writeFileSync(dest,JSON.stringify(log))
  console.log('log',dest)
  if(mode==='foley'){
    const pcm=path.join(out,'tartarus-'+showcase+'-foley.pcm')
    const size=await read('renderScore()')
    const n=1048576
    for(let i=0;i<size;i+=n){
      const audio=await read('sliceMix('+i+','+n+')')
      fs.writeFileSync(pcm,Buffer.from(audio,'base64'),{flag:i?'a':'w'})
    }
    if(showcase==='bow'&&await read("g.state==='won'&&!!document.querySelector('#posterPreview canvas')")){
      const data=await read("document.querySelector('#posterPreview canvas').toDataURL('image/png').split(',')[1]")
      fs.writeFileSync(path.join(out,'tartarus-100.png'),Buffer.from(data,'base64'))
      console.log('Actual poster',await read('[Tartarus.invitationCode(g),g.t,g.combo,g.bestCombo,g.ults,g.perfects]'))
    }
    console.log('Video frames',files,'audio events',log.at(-1)[4])
  }
}

async function variety(){
  const btn=id=>'[data-click="'+id+'"]'
  const show=async id=>{await wait(260);await shot(id)}
  const contained=async id=>{
    const rects=await read(`[...document.querySelectorAll('.panel button,.panel input')].map(el=>{
      const {x,y,bottom,right}=el.getBoundingClientRect()
      return [el.dataset.click||el.tagName,x,y,bottom,right,innerWidth,innerHeight]
    })`)
    for(const [name,x,y,b,r,w,h] of rects)assert.ok(x>=-1&&y>=-1&&b<=h+1&&r<=w+1,'offscreen '+id+' '+JSON.stringify([name,x,y,b,r,w,h]))
  }
  await click('[data-arm=bow]')
  await until("g.weapon==='bow'")
  await show('archer')
  await tap('KeyT')
  await show('trials')
  await contained('trials')
  await click(btn('daily'))
  await until('g.locked && g.daily')
  const daily=await read('[g.weapon,g.seed,g.mode,g.daily,Tartarus.challengeCode(g)]')
  await tap('Digit3');await tap('Digit2')
  assert.equal(await read('g.weapon'),daily[0])
  await shot('daily')
  await click('#challengeButton')
  await click('#duel input')
  assert.equal(await read("document.querySelector('#duel input').dispatchEvent(new MouseEvent('contextmenu',{cancelable:true,bubbles:true}))"),true)
  await call('Input.insertText',{text:'bad'})
  await click(btn('duel'))
  assert.ok(await read('document.getElementById("codeError").textContent.length'))
  await read('document.querySelector("#duel input").value=""')
  await click('#duel input')
  await call('Input.insertText',{text:'J210-00000AE'})
  await click(btn('duel'))
  assert.deepEqual(await read('[g.weapon,g.seed,g.mode,g.locked]'),['axe',374,'blood',true])
  await show('invited')
  await click('#challengeButton');await click(btn('free'))
  assert.equal(await read('g.locked'),false)
  await tap('Digit3')
  await show('reaver')
  await mouse(334,420,'mousePressed','right')
  await mouse(334,420,'mouseReleased','right')
  await until("g.fields.some(s=>s.kind==='tide'&&s.x>367&&s.x<376)")
  await tap('KeyJ')
  await wait(230)
  await shot('whirlpool')
  await read('g.p.fury=100')
  await tap('KeyQ')
  await until('g.p.ult>0')
  await wait(160);await shot('charge')
  await wait(550);await shot('ultimate')
  await read('g.p.hp=66;g.money=170;g.between()')
  await show('boon-var')
  await contained('boon-var')
  await click(btn('take0'))
  await show('fork')
  await contained('fork')
  await click(btn('stake'))
  await click(btn('route1'))
  await until("g.stage.art==='vault'&&g.state==='ready'")
  assert.equal(await read('g.p.hp'),58)
  await show('vault')
  await read('g.between()')
  await click(btn('extra'))
  assert.equal(await read('g.picksLeft'),3)
  for(let i=0;i<3;i++)await click(btn('take0'))
  await show('fork2')
  await contained('fork2')
  await click(btn('route1'))
  await show('kennel')
  await tap('KeyJ')
  await until("g.hunt?.skill==='pounce'&&g.hunt.wait>0")
  await shot('pounce')
  await read('g.between()')
  await click(btn('take0'))
  await show('fork3')
  await click(btn('route1'))
  await show('arena')
  assert.ok(await read('!!g.companion'))
  await read('g.between()')
  await click(btn('take0'))
  await show('kingpet')
  const survival=await read(`(()=>{
    g.begin()
    const ward=g.links.ward?1:0,revive=g.rank('revive')?1:0
    let strikes=0
    while(g.state==='fight'&&strikes<4){
      g.p.invul=0
      g.hurt(999,0);strikes++
    }
    return {ward,revive,strikes}
  })()`)
  assert.equal(survival.strikes,1+survival.ward+survival.revive)
  console.log('ward & revive',survival)
  await until("g.state==='dead'")
  await show('loss-v2')
  await contained('loss-v2')
  await click(btn('poster'))
  await show('card-axe')
  await contained('card-axe')
  assert.equal(await read("document.querySelector('.poster .code').dispatchEvent(new MouseEvent('contextmenu',{cancelable:true,bubbles:true}))"),true)
  const download=fs.mkdtempSync(path.join(profile,'ash-card-'))
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:download},null)
  await click(btn('savePoster'))
  for(let i=0;i<60&&!fs.readdirSync(download).find(f=>f.endsWith('.png'));i++)await wait(100)
  const name=fs.readdirSync(download).find(f=>f.endsWith('.png'))
  assert.ok(name,'Missing exported scorecard')
  const buf=fs.readFileSync(path.join(download,name))
  assert.ok(buf.length>1000000)
  assert.deepEqual([buf.readUInt32BE(16),buf.readUInt32BE(20)],[1024,1536])
  console.log('exported',name,buf.length,path.join(download,name))
  await tap('Escape')
  assert.equal(await read('!!document.querySelector(".ending.dead")'),true)
  await tap('Enter')
  await until("g.state==='ready'")
  await tap('Digit2')
  await read('g.p.fury=100')
  await tap('KeyQ')
  await until('g.p.ult>0')
  await wait(170);await shot('sun')
  await wait(590);await shot('sunburn')
  await click('#pause');await click(btn('setup'))
  await click(btn('arm-sword'));await click(btn('start'))
  assert.equal(await read('g.weapon'),'sword')
  console.log('day',daily,'combo',await read('[g.weapon,g.p.hp]'))
}
async function book(){
  const btn=id=>'[data-click="'+id+'"]'
  const controlsFit=async id=>{
    const missed=await read(`[...document.querySelectorAll('.panel button')].filter(el=>{
      const {top,left,right,bottom}=el.getBoundingClientRect()
      return top<-1||bottom>innerHeight+1||left<-1||right>innerWidth+1
    }).map(el=>el.dataset.click)`)
    assert.deepEqual(missed,[],id+' offscreen '+missed)
  }
  await tap('KeyC')
  assert.equal(await read('document.querySelectorAll(".bookTab").length'),5)
  await tap('ArrowLeft')
  await until("document.querySelector('[data-click=group4]').getAttribute('aria-pressed')==='true'")
  assert.equal(await read('document.querySelectorAll(".bookRow").length'),5)
  await controlsFit('desktop-book')
  await tap('KeyC')
  assert.equal(await read('document.querySelector("#screen").hidden'),true)
  await tap('KeyB')
  await tap('KeyJ')
  await until("g.t>.2")
  await tap('Escape')
  await click(btn('book'))
  await click(btn('group3'))
  await tap('Escape')
  assert.ok(await read('!!document.querySelector(".pause")'))
  await tap('Escape')
  // Set up a pair of offers. All purchases, activations and save operations
  // use the same event handlers as normal play.
  await read('g.money=150;g.kills=8;g.checkpoint=1;g.between()')
  await click(btn('extra'))
  await click(btn('take1'))
  const snapshot=await read('[g.state,g.t,g.picksLeft,g.inventory,g.options.map(b=>b.id),g.money]')
  assert.equal(snapshot[3].star,1)
  await click(btn('book'))
  await until('!!document.querySelector(".bookPage")')
  assert.ok(await read("document.querySelector('.bookPage header').textContent.includes(AshEnglish?'Seekers':'追魂')"))
  assert.equal(await read("document.querySelectorAll('.bookRow.lit').length"),1)
  await wait(270);await shot('book')
  await tap('Escape')
  assert.deepEqual(await read('[g.state,g.t,g.picksLeft,g.inventory,g.options.map(b=>b.id),g.money]'),snapshot)
  await shot('resonance')
  assert.equal(await read("document.querySelectorAll('.union.newLink').length"),1)
  await click(btn('take1'))
  assert.deepEqual(await read('g.activeLinks.map(x=>x.id)'),['souls'])
  assert.deepEqual(await read("JSON.parse(localStorage.getItem('tartarus.v1')).collection"),['star','orbit'])
  await tap('KeyC')
  assert.equal(await read("document.querySelectorAll('.bookRow.lit').length"),2)
  await shot('book-lit')
  await tap('KeyC')
  assert.equal(await read('g.state'),'ready')
  await call('Page.reload')
  await wait(900)
  await until('window.g && !document.querySelector("#hud").hidden && g.t===0',15000)
  await tap('KeyC')
  assert.ok(await read("document.querySelector('.book .sub').textContent.includes('2/21')"))
  assert.ok(await read("document.querySelector('.book .sub').textContent.includes('1/5')"))
  for(const [width,height] of [[844,390],[390,844],[1280,720]]){
    await size(width,height)
    await click(btn('group4'))
    await controlsFit('book '+width)
    await shot('book'+width)
    await click(btn('back'))
    await read("g.money=300;g.p.hp=36;g.between()")
    await controlsFit('choose '+width)
    await shot('offers'+width)
    await click(btn('book'))
    await click(btn('group4'))
    await click(btn('back'))
    assert.ok(await read("g.state==='choose' && !!document.querySelector('.panel.choose')"))
    await click(btn('take0'))
    await click(btn('route0'))
    await tap('KeyC')
  }
  console.log('5 groups, pair completion, storage, menu restoration, three viewports')
}
async function benchmark(){
  const inBounds=async(label)=>{
    const clips=await read(`[...document.querySelectorAll('#screen button,#screen input')].filter(el=>{
      const {left,right,bottom,top}=el.getBoundingClientRect()
      return top<-1||left<-1||right>innerWidth+1||bottom>innerHeight+1
    }).map(el=>el.dataset.click||el.tagName)`)
    assert.deepEqual(clips,[],label+' clipped '+clips)
  }
  for(const [w,h] of [[1440,810],[844,390],[390,844]]){
    await size(w,h)
    await tap('KeyT')
    await wait(270)
    await inBounds('trials-'+w)
    await shot('benchmark-pick-'+w)
    await click('[data-click=benchmark]')
    await until('g.targetScore===12731')
    assert.deepEqual(await read('[g.sprint,g.locked,g.seed,g.weapon,g.mode,g.heat,g.t]'),[true,true,29,'bow','ash',0,0])
    await shot('benchmark-'+w)
    await tap('Digit1')
    assert.equal(await read('g.weapon'),'bow')
    await tap('KeyT')
    await inBounds('switch-'+w)
    await tap('Escape')
    await tap('KeyJ')
    await until('g.t>0')
    await read('g.hurt(999,0)')
    await until("g.state==='dead'")
    await wait(260)
    await inBounds('lost-'+w)
    await shot('benchmark-end-'+w)
    await click('[data-click=poster]')
    await wait(240)
    await inBounds('card-'+w)
    await shot('benchmark-card-'+w)
    await tap('Escape')
    await tap('Enter')
    assert.deepEqual(await read('[g.targetScore,g.seed,g.t]'),[12731,29,0])
    await tap('KeyB')
    assert.equal(await read('g.sprint'),false)
  }
  await size(1440,810)
  await read('g.level=4;g.room();g.begin();g.finish(true);g.between()')
  await until("g.state==='won'")
  assert.equal(await read("document.activeElement.dataset.click"),'retry')
  await tap('Enter')
  assert.deepEqual(await read('[g.heat,g.level,g.state]'),[0,0,'ready'])
  await read('g.level=4;g.room();g.begin();g.finish(true);g.between()')
  await until("g.state==='won'")
  await read('document.querySelector("[data-click=challenge]").focus()')
  await tap('Enter')
  assert.deepEqual(await read('[g.heat,g.level,g.state]'),[1,0,'ready'])
  console.log('one-click challenge, repeat & return, enter targets the focused button')
}
async function invite(){
  const home=fs.mkdtempSync(path.join(profile,'ash-duel-'))
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:home},null)
  const source=fs.readFileSync(path.resolve(__dirname,'..',process.argv[3]),'utf8')
  await tap('KeyB')
  await tap('Digit3')
  await tap('KeyT')
  await click('#duel input')
  await call('Input.insertText',{text:'X200-000000T+6700'})
  await click('[data-click=duel]')
  await until('g.locked&&g.sprint&&g.targetScore===6700')
  await read("localStorage.setItem('privateData','do_not_export_123456')")
  // Focused UI fixtures. Actual combat completing all five drafts is tested in sprint.
  for(const kills of [70,42]){
    await read('g.begin();g.kills='+kills+';g.hurt(999,0)')
    await until("g.state==='dead'&&document.querySelector('.versus')")
    await wait(235)
    const label=await read("document.querySelector('.versus').textContent")
    assert.ok(label.includes(en?(kills===70?'Ahead by 300':'Behind by 2800'):(kills===70?'领先 300':'落后 2800')),label)
    await shot('rival-'+kills)
    const code=await read('Tartarus.invitationCode(g)')
    await click('[data-click=poster]')
    await wait(260)
    await shot('invite-'+kills)
    await click('[data-click=invite]')
    const name=path.join(home,(en?'Cinderblade-Duel-':'烬狱之刃-对战书-')+code+'.html')
    for(let i=0;i<120&&!fs.existsSync(name);i++)await wait(100)
    assert.ok(fs.existsSync(name),await read("document.querySelector('.poster .small').textContent"))
    const payload=fs.readFileSync(name,'utf8')
    assert.ok(!payload.includes('do_not_export_123456'))
    assert.ok(payload===source.replace('name="ash-challenge" content=""','name="ash-challenge" content="'+code+'"'),'Generated file must differ by challenge metadata only')
    await call('Page.navigate',{url:pathToFileURL(name).href+(en?'?lang=en':'')})
    await until('window.g && g.state==="ready"&&g.targetScore==='+kills*100,25000)
    assert.deepEqual(await read('[g.sprint,g.weapon,g.locked,g.seed]'),[true,'axe',true,29])
    await tap('Digit2')
    assert.equal(await read('g.weapon'),'axe')
    await shot('invite-play-'+kills)
    console.log('Reopened',code,'with only the score metadata changed')
  }
  await tap('KeyB')
  assert.deepEqual(await read('[g.sprint,g.locked,g.targetScore]'),[false,false,null])
}
async function timing(){
  for(const res of [[1440,810],[1920,1080]]){
    await size(...res)
    const perf=await read(`(async ()=>{
      const ms=()=>performance.now()
      const {width,height}=document.querySelector('#board')
      const now=ms()
      let frames=[],draws=[],prev=now
      const draw=BattleView.prototype.draw
      BattleView.prototype.draw=function(...args){const t=ms();let out=draw.apply(this,args);draws.push(ms()-t);return out}
      while(ms()-now<2800)await new Promise(done=>requestAnimationFrame(()=>{let t=ms();frames.push(t-prev);prev=t;done()}))
      BattleView.prototype.draw=draw
      const stats=arr=>{arr.sort((a,b)=>a-b);return [arr.length,(arr.reduce((s,n)=>s+n,0)/arr.length).toFixed(2),arr[Math.floor(.5*arr.length)].toFixed(2),arr[Math.floor(.95*arr.length)].toFixed(2)]}
      return {width,height,frames:stats(frames),draws:stats(draws)}
    })()`)
    console.log(res,perf)
  }
}
