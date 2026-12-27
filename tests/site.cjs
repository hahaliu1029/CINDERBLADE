// A tiny preview of the exact public files for the browser test. No
// directory indexes, uploads, dependencies or listening outside loopback.
'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const {cues,source}=require('../dev/captions.cjs')
const prefix='/CINDERBLADE/'
const home='https://hahaliu1029.github.io'+prefix
const here=path.resolve(__dirname,'..')
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',mp4:'video/mp4',webp:'image/webp'}
async function serve(published){
  if(published)return {origin:home,close(){}}
  const requests=[],blocked=new Set(),delay=new Map()
  const server=http.createServer(async(req,res)=>{
    const end=status=>{res.writeHead(status);res.end()}
    if(!['GET','HEAD'].includes(req.method))return end(405)
    const url=req.url.split('?')[0]
    if(!url.startsWith(prefix))return end(404)
    let name=url.slice(prefix.length)
    if(!name||name==='watch/')name+='index.html'
    if(!/^(?:index\.html|[a-z-]+\.(js|css)|art\/[a-z-]+\.webp|audio\/bank\.js|watch\/(?:index\.html|cinema\.(?:css|js)|captions\.js|intro\.mp4)|docs\/media\/cover\.webp)$/.test(name))return end(404)
    const file=path.join(here,name)
    if(!fs.existsSync(file)||!fs.lstatSync(file).isFile())return end(404)
    if(blocked.has(name)){requests.push({name,status:503});return end(503)}
    if(delay.has(name)){
      const hold=delay.get(name)
      await (typeof hold==='number'?new Promise(resolve=>setTimeout(resolve,hold)):hold)
    }
    if(res.destroyed)return
    const size=fs.statSync(file).size
    const headers={'content-type':types[name.split('.').pop()],'accept-ranges':'bytes','cache-control':'max-age=90'}
    let start=0,stop=size-1,status=200
    if(req.headers.range){
      const m=req.headers.range.match(/^bytes=(\d+)-(\d*)$/)
      if(!m)return end(416)
      start=Number(m[1])
      if(m[2])stop=Math.min(stop,Number(m[2]))
      if(start>stop)return end(416)
      status=206
      headers['content-range']='bytes '+start+'-'+stop+'/'+size
    }
    requests.push({name,status,size:stop-start+1})
    res.writeHead(status,{...headers,'content-length':stop-start+1})
    if(req.method==='HEAD')return res.end()
    const stream=fs.createReadStream(file,{start,end:stop})
    res.on('close',()=>stream.destroy())
    stream.on('error',()=>res.destroy())
    stream.pipe(res)
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  return {origin:'http://127.0.0.1:'+server.address().port+prefix,requests,blocked,delay,close(){server.close();server.closeAllConnections()}}
}
async function inspect({server,read,call,wait,click,tap,shot,until,size,en}){
  const timeout=server.requests?20000:120000
  assert.equal(fs.readFileSync(path.join(here,'watch/captions.js'),'utf8'),source,'Run node dev/captions.cjs after editing the cuts')
  await until('window.firstCinemaFrame',timeout)
  assert.deepEqual(await read('window.firstCinemaFrame'),[en?'en':'zh-CN',en?'Play this run':'挑战片中同一局',false,false,false],
    'Initial paint must use the requested language and the final poster layout')
  const film='document.querySelector("#film")'
  if(server.releaseMovie){
    // Before metadata, use two chapter buttons and switch languages.
    // Deliver the original byte range only once the last choice is visible.
    await click('#chapters button:nth-child(4)')
    await until('document.querySelector("#buffer")?.hidden===false')
    const waiting=()=>read('document.querySelector("#buffer").innerText')
    assert.ok((await waiting()).includes(en?'The king':'破盾弑王'))
    assert.ok((await waiting()).includes('00:31'))
    await shot('watch-wait')
    await click('#language')
    await size(320,568,true)
    await wait(180)
    await click('#chapters button:nth-child(5)')
    await until('document.querySelector("#buffer").innerText.includes("00:42")')
    assert.ok((await waiting()).includes(en?'六十秒百斩':'100 kills'))
    assert.ok(await read('document.querySelector("#caption").hidden&&document.documentElement.scrollWidth<=innerWidth'))
    await shot('watch-wait-320')
    server.delay.delete('watch/intro.mp4')
    server.releaseMovie()
    await until(film+'.currentTime>42.08&&!'+film+'.seeking&&!'+film+'.paused',timeout)
    await until('document.querySelector("#buffer").hidden&&!document.querySelector("#caption").hidden')
    assert.ok(await read(film+'.currentTime<45'))
    await read(film+'.pause()')
    await size(1440,810)
    await call('Page.navigate',{url:server.origin+'watch/'+(en?'?lang=en':'')})
    await wait(175)
    await until('window.firstCinemaFrame && !document.querySelector("#start").hidden',timeout)
  }
  await until(film+'.readyState>=1',timeout)
  const meta=await read('['+film+'.videoWidth,'+film+'.videoHeight,'+film+'.duration]')
  assert.deepEqual(meta.slice(0,2),[1280,720])
  assert.ok(Math.abs(meta[2]-51.2)<.1)
  assert.equal(await read('document.documentElement.lang'),en?'en':'zh-CN')
  assert.deepEqual(await read('window.CinderbladeCaptions'),cues)
  assert.equal(await read('document.querySelector("#caption").textContent'),'')
  const url=await read('document.querySelector(".duel").href')
  assert.equal(url,server.origin+(en?'?lang=en':'')+'#run=X100-000000T+12731')
  console.log('video',meta,'target',url)
  const issues=[]
  await until('[...document.images].every(i=>i.complete&&i.naturalWidth)',timeout)
  await read('document.fonts.ready.then(()=>true)')
  const viewports=[[1440,810],[1280,720],[1200,564],[1024,768],[872,600],[912,1000],[768,1024],[568,320],[640,360],[844,390],[932,430],[430,932],[390,844],[360,800],[320,568],[2560,1080]]
  const layout='["#film","#chapters","aside"].map(s=>document.querySelector(s).getBoundingClientRect().top)'
  const poster=new Map()
  for(const [w,h] of viewports){
    const mobile=w<960
    await size(w,h,mobile)
    await wait(135)
    poster.set(w,await read(layout))
    const issue=await read(`(()=>{
      const errors=[],row=[]
      for(const el of document.querySelectorAll('button,a,header,footer,aside,.frame,h1,.tally,.subtitles')){
        if(!el.checkVisibility())continue
        const {width,height,x,y,right,bottom}=el.getBoundingClientRect()
        const tag=el.id||el.className||el.innerText
        if(!height||x<-.5||y<-.5||right>innerWidth+.5||el.scrollWidth>el.clientWidth+2)errors.push([tag,'overflow',x,y,width,el.scrollWidth])
        if(el.matches('a,button')){
          for(const [left,top,r,b,prev] of row)if(Math.min(r,right)-Math.max(left,x)>1&&Math.min(b,bottom)-Math.max(top,y)>1)errors.push([prev,'overlap',tag])
          row.push([x,y,right,bottom,tag])
        }
      }
      for(const el of document.querySelectorAll('.tally h2,.tally p span,.duel span')){
        if(el.getBoundingClientRect().height>parseFloat(getComputedStyle(el).fontSize)*1.65||
          el.scrollWidth>el.clientWidth+2)errors.push([el.textContent,'wrapped or clipped'])
      }
      if(document.documentElement.scrollWidth>innerWidth)errors.push('scroll x')
      if(innerWidth>=1024&&innerHeight>=720&&document.documentElement.scrollHeight>innerHeight)errors.push('scroll y '+document.documentElement.scrollHeight)
      return errors
    })()`)
    if(issue.length)issues.push([w,issue])
    await shot('watch-'+w)
  }
  if(issues.length)console.log('geometry',JSON.stringify(issues))
  await size(1440,810)
  await wait(180)
  await click('#start')
  await until(film+'.currentTime>.35 && !'+film+'.paused',timeout)
  const caption='document.querySelector("#caption")'
  const line=(t,english=en)=>cues.find(([a,b])=>a<=t&&t<b)?.[english?3:2]||''
  assert.equal(await read(caption+'.textContent'),line(0))
  assert.ok(await read(film+'.controls && '+caption+'.getBoundingClientRect().top>='+film+'.getBoundingClientRect().bottom'))
  assert.ok(await read('document.querySelector("#buffer").hidden'))
  await shot('watch-running')
  for(const [n,time] of [[4,42],[1,12.8],[3,31.2],[0,0],[2,20]]){
    await click('#chapters button:nth-child('+(n+1)+')')
    await until(film+'.currentTime>'+time+'+.12 && '+film+'.currentTime<'+time+'+3 && !'+film+'.seeking',timeout)
    assert.ok(await read('!!document.querySelector(\'#chapters button:nth-child('+(n+1)+')[aria-current]\')'))
  }
  const seek=async time=>{
    await read(film+'.currentTime='+time)
    await until('!'+film+'.seeking&&'+film+'.readyState>=2',timeout)
    assert.equal(await read(caption+'.textContent'),line(time),'caption at '+time)
  }
  const stable=async width=>{
    const before=poster.get(width),after=await read(layout)
    assert.ok(after.every((y,i)=>Math.abs(y-before[i])<1),'Layout moved at '+width+' '+JSON.stringify({before,after}))
    assert.ok(await read(`(()=>{
      const el=${caption},r=el.getBoundingClientRect()
      return r.width>0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&
        r.top>=${film}.getBoundingClientRect().bottom&&r.bottom<document.querySelector('#chapters').getBoundingClientRect().top&&
        parseFloat(getComputedStyle(el).fontSize)>=14&&document.documentElement.scrollWidth<=innerWidth
    })()`),'Missing, clipped or undersized caption at '+width)
  }
  const touch=async selector=>{
    const point=await read(`(()=>{
      const {x,y,width,height}=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect()
      return {x:x+width/2,y:y+height/2}
    })()`)
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
    await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
  const flip=async english=>{
    const before=await read('[performance.timeOrigin,'+film+'.currentTime,'+film+'.paused]')
    await touch('#language')
    await until('document.documentElement.lang==='+JSON.stringify(english?'en':'zh-CN'))
    const [origin,time,paused,muted,rate,lang,text,query,game]=await read(`[performance.timeOrigin,${film}.currentTime,${film}.paused,
      ${film}.muted,${film}.playbackRate,document.documentElement.lang,${caption}.textContent,location.search,document.querySelector('.duel').href]`)
    assert.deepEqual([origin,paused,muted,rate],[before[0],before[2],true,.75])
    assert.ok(paused?time===before[1]:time>=before[1]&&time<before[1]+1,'Language change reset playback')
    assert.equal(lang,english?'en':'zh-CN')
    assert.equal(text,line(time,english))
    assert.equal(query,english?'?lang=en':'?lang=zh')
    assert.equal(game,server.origin+query+'#run=X100-000000T+12731')
    assert.equal(await read('localStorage.getItem("cinderblade.lang")'),null)
  }
  // Exercise Chrome's own transport, not just programmatic currentTime.
  await read(film+'.pause();'+film+'.focus({preventScroll:true})')
  const prior=await read(film+'.currentTime')
  const press=async(control,ratio=.5)=>{
    const {model}=await call('DOM.getBoxModel',{backendNodeId:control.backendDOMNodeId})
    const [left,top,right,,,bottom]=model.content
    const x=left+ratio*(right-left),y=(top+bottom)/2
    for(const type of ['mouseMoved','mousePressed','mouseReleased'])
      await call('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mousePressed'?1:0,clickCount:1})
  }
  const {nodes}=await call('Accessibility.getFullAXTree')
  const seekbar=nodes.find(n=>n.role.value==='slider'&&n.properties.some(p=>p.name==='valuemax'&&Math.abs(p.value.value-meta[2])<.1))
  assert.ok(seekbar,'Native seek bar missing')
  const seekStart=Date.now()
  await press(seekbar,.835)
  await until(film+'.currentTime>'+prior+'+1&&!'+film+'.seeking',timeout)
  console.log('native seek',Date.now()-seekStart,'ms')
  assert.ok(await read(film+'.paused'))
  const targetTime=await read(film+'.currentTime')
  assert.ok(Math.abs(targetTime-meta[2]*.835)<1,'Unexpected native seek '+targetTime)
  assert.equal(await read(caption+'.textContent'),line(targetTime))
  const mute=nodes.find(n=>n.role.value==='button'&&/^(mute|静音)$/i.test(n.name.value))
  if(mute)await press(mute)
  else await read(film+'.muted=true')
  await until(film+'.muted')
  await read(film+'.playbackRate=.75')
  await size(390,844,true)
  await wait(130)
  await seek(2.55)
  await read(film+'.play()')
  await until(caption+'.textContent==='+JSON.stringify(line(3)),timeout)
  const cut=await read(film+'.currentTime')
  assert.ok(cut>=2.78&&cut<3.25,'Late or premature cut: '+cut)
  await read(film+'.pause()')
  await touch('#chapters button:nth-child(4)')
  await until(film+'.currentTime>31&&!'+film+'.seeking',timeout)
  assert.ok(await read(film+'.paused&&Math.abs('+film+'.currentTime-31.2)<.001'))
  assert.equal(await read(caption+'.textContent'),line(31.2))
  await stable(390)
  await shot('watch-king')
  await flip(!en)
  await stable(390)
  await flip(en)
  // Match every line, including the two captioned holds, and both clean
  // title cards. A paused seek cannot wait for the next playback tick.
  for(const [a,b] of cues){
    await seek((a+b)/2)
    await stable(390)
  }
  await shot('watch-score')
  for(const [t,captioned] of [[48.2,true],[50,false],[11,false],[22.92,true]]){
    assert.equal(!!line(t),captioned,'Text on held frame or title at '+t)
    await seek(t)
  }
  await seek(18.2)
  for(const [w,h] of viewports.filter(([w])=>w<=932)){
    await size(w,h,true)
    await wait(120)
    await stable(w)
    if(w===320||w===844)await shot('watch-caption-'+w)
  }
  // Fullscreen exposes only the video surface, so the selected native
  // text track must take over and return to hidden on leaving fullscreen.
  await size(844,390,true)
  await wait(120)
  const expand=(await call('Accessibility.getFullAXTree')).nodes.find(n=>n.role.value==='button'&&/enter full ?screen|进入全屏/i.test(n.name.value))
  if(expand)await press(expand)
  else await call('Runtime.evaluate',{expression:film+'.requestFullscreen().catch(()=>{})',userGesture:true,awaitPromise:true})
  await until('document.fullscreenElement===document.querySelector("#film")||document.querySelector("#restore").checkVisibility()')
  const full=await read('document.fullscreenElement==='+film)
  if(!full){
    // macOS can deny native fullscreen even with user activation. Check
    // the mobile player event path separately without claiming OS entry.
    await shot('watch-expanded')
    assert.ok(await read(`(()=>{
      const r=${film}.getBoundingClientRect(), c=${caption}.getBoundingClientRect()
      return r.width>=Math.min(innerWidth-2,(innerHeight-62)*16/9-2.1)&&r.top>=0&&
        c.top>=r.bottom&&c.bottom<=innerHeight&&${film}.controls&&${film}.paused&&${film}.muted
    })()`))
    await click('#restore')
    await until('!document.querySelector("#restore").checkVisibility()')
    await read(film+'.dispatchEvent(new Event("webkitbeginfullscreen"))')
  }
  const track=film+'.textTracks['+Number(en)+']'
  await wait(200)
  console.log('Player',full?'native fullscreen':'fullscreen denied, WebKit events simulated',await read('Array.from('+film+'.textTracks,t=>[t.mode,t.cues?.length,t.activeCues?.length])'))
  await shot(full?'watch-fullscreen':'watch-cc-preview')
  await until(track+'.mode==="showing"&&'+track+'.activeCues.length===1',timeout)
  assert.equal(await read(track+'.activeCues[0].text'),line(18.2))
  if(full)await read('document.exitFullscreen()')
  else await read(film+'.dispatchEvent(new Event("webkitendfullscreen"))')
  await until('!document.fullscreenElement&&'+track+'.mode==="hidden"',timeout)
  assert.ok(await read(film+'.paused&&'+film+'.muted&&'+film+'.controls'))
  await size(390,844,true)
  await wait(130)
  await seek(42.1)
  await read(film+'.play()')
  await until(film+'.currentTime>42.25',timeout)
  await flip(!en)
  await flip(en)
  await until(film+'.currentTime>42.6',timeout)
  await shot('watch-sprint')
  await size(1440,810)
  await wait(180)
  await read(film+'.playbackRate=1')
  await read(film+'.currentTime=50.78')
  await until(film+'.ended&&!document.querySelector("#start").hidden',timeout)
  assert.equal(await read(caption+'.textContent'),'')
  assert.equal(await read('document.querySelector("#start strong").textContent'),en?'Replay trailer':'重播预告')
  await shot('watch-finish')
  await click('#start')
  await until(film+'.currentTime>.25 && '+film+'.currentTime<3&&!'+film+'.paused',timeout)
  assert.equal(await read(caption+'.textContent'),line(0))
  assert.ok(await read(film+'.muted&&'+film+'.controls'))
  await read(film+'.pause()')
  if(server.requests)assert.ok(server.requests.some(r=>r.status===206&&r.name==='watch/intro.mp4'))
  const t=Date.now()
  await click('.duel')
  await wait(240)
  await until('window.g && !document.querySelector("#hud").hidden',timeout)
  const state=await read('[g.seed,g.weapon,g.targetScore,g.locked,g.sprint,g.t,AshEnglish,AshLanguage.online]')
  console.log('game ready in',(Date.now()-t)/1000,'s',state)
  assert.deepEqual(state,[29,'bow',12731,true,true,0,en,true])
  await shot('web-duel')
  await tap('KeyJ')
  await until('g.t>.25')
  await shot('web-fight')
  await read('g.hurt(999,0)')
  await until("g.state==='dead'")
  await wait(520)
  await click('[data-click=poster]')
  await wait(310)
  assert.ok(await read('!!document.querySelector("[data-click=shareLink]")'))
  assert.equal(await read('AshLanguage.share(g)'),server.origin+(en?'?lang=en':'')+'#run=X100-000000T+'+await read('g.score'))
  // Exercise manual copy without ever replacing the user's system clipboard.
  await read('Object.defineProperty(navigator,"clipboard",{value:undefined})')
  await click('[data-click=shareLink]')
  await wait(200)
  await shot('web-link')
  assert.ok(await read('document.querySelector(".poster").innerText.includes(AshLanguage.share(g))'))
  assert.deepEqual(issues,[])
  console.log('51.2s, chapters 5/5, '+cues.length+' captions, '+(full?'fullscreen':'expanded view + simulated full-player events')+', language, replay, '+viewports.length+' viewports, challenge, manual share',server.requests?'loopback':'GitHub Pages')
}
module.exports={serve,inspect}
