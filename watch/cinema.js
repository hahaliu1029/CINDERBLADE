// Keep the unlocalized controls out of the very first rendered frame,
// even when the document itself arrives in several network packets.
document.documentElement.classList.add('preparing')
document.addEventListener('DOMContentLoaded',function(){
  'use strict'
  document.documentElement.classList.remove('preparing')
  const url=new URL(location.href)
  let saved
  try{saved=localStorage.getItem('cinderblade.lang')}catch{}
  let en=(url.searchParams.get('lang')||saved)==='en'
  const $=selector=>document.querySelector(selector)
  const film=$('#film'),start=$('#start'),nav=$('#chapters'),lang=$('#language')
  const panel=$('.subtitles'),caption=$('#caption')
  const heading=panel.querySelector('span'),restore=$('#restore')
  const marks=Array.from(nav.querySelectorAll('button'))
  const labels=Array.from(document.querySelectorAll('[data-en]'),el=>[el,el.textContent])
  const zhTitle=document.title,zhFilm=film.getAttribute('aria-label')
  const cues=window.CinderbladeCaptions||[]
  let active=-1,fullscreen=false
  const buffer=$('#buffer'),time=buffer.querySelector('time'),chapter=buffer.querySelector('strong')
  let timer=0
  function loading(){
    return !film.error&&!film.ended&&start.hidden&&!fullscreen&&$('#error').hidden&&
      (film.seeking||film.readyState<2||(!film.paused&&film.readyState<3))
  }
  function describeWait(){
    const t=film.currentTime
    const mark=marks.findLast(button=>Number(button.dataset.time)<=t)||marks[0]
    const label=mark.querySelector('span').textContent
    const stamp='00:'+String(Math.round(t)).padStart(2,'0')
    if(time.textContent!==stamp)time.textContent=stamp
    if(chapter.textContent!==label)chapter.textContent=label
  }
  function clearWait(){
    clearTimeout(timer)
    timer=0
    buffer.hidden=true
    caption.hidden=false
  }
  // Only replace the current subtitle for sustained waits. Leave the native
  // transport and all chapter buttons available to change course mid-seek.
  function checkWait(){
    if(!loading())return clearWait()
    if(!buffer.hidden)return describeWait()
    if(!timer)timer=setTimeout(()=>{
      timer=0
      if(!loading())return
      describeWait()
      caption.hidden=true
      buffer.hidden=false
    },600)
  }

  // The native player owns its fullscreen surface. Reuse the same cues there
  // and listen for native cut boundaries while the inline tracks are hidden.
  const tracks=[]
  if(cues.length&&window.VTTCue&&film.addTextTrack){
    for(const [name,code,column] of [['中文','zh-CN',2],['English','en',3]]){
      const track=film.addTextTrack('subtitles',name,code)
      for(const cue of cues)track.addCue(new VTTCue(cue[0],cue[1],cue[column]))
      track.addEventListener('cuechange',updateCaption)
      tracks.push(track)
    }
  }
  function updateCaption(){
    const t=film.currentTime
    const cue=start.hidden&&cues.find(([from,to])=>from<=t&&t<to)
    const text=cue?cue[en?3:2]:''
    if(caption.textContent!==text)caption.textContent=text
    if(!buffer.hidden)describeWait()
  }
  function syncTracks(){
    tracks.forEach((track,i)=>{
      track.mode=i!==Number(en)?'disabled':fullscreen?'showing':'hidden'
    })
    updateCaption()
  }
  function setFullscreen(on){
    fullscreen=on
    checkWait()
    if(on)collapse()
    if(film.ended)film.controls=on
    syncTracks()
  }
  // If the browser denies fullscreen, fit the player to the current tab.
  // Keep the same <video> in the document, including its native controls.
  const root=document.documentElement
  function collapse(){
    if(!root.classList.contains('expanded'))return
    root.classList.remove('expanded')
    film.focus({preventScroll:true})
  }
  film.addEventListener('fullscreenerror',()=>{
    if(!fullscreen&&start.hidden&&!panel.hidden)root.classList.toggle('expanded')
  })
  restore.onclick=collapse
  document.addEventListener('keydown',e=>{if(e.key==='Escape')collapse()})
  document.addEventListener('fullscreenchange',()=>setFullscreen(document.fullscreenElement===film))
  film.addEventListener('webkitbeginfullscreen',()=>setFullscreen(true))
  film.addEventListener('webkitendfullscreen',()=>setFullscreen(false))

  function translate(){
    root.lang=en?'en':'zh-CN'
    document.title=en?'CINDERBLADE · Gameplay Trailer':zhTitle
    film.setAttribute('aria-label',en?'Gameplay trailer with English and Chinese subtitles':zhFilm)
    nav.setAttribute('aria-label',en?'Chapters':'影片章节')
    restore.title=en?'Exit expanded view':'退出放大'
    restore.setAttribute('aria-label',restore.title)
    for(const [el,zh] of labels)el.textContent=en?el.dataset.en:zh
    if(film.ended)$('#start strong').textContent=en?'Replay trailer':'重播预告'
    lang.lang=en?'zh-CN':'en'
    lang.textContent=en?'中文':'EN'
    lang.title=en?'切换为中文':'Switch to English'
    lang.setAttribute('aria-label',lang.title)
    const next=new URL(url)
    next.searchParams.set('lang',en?'zh':'en')
    lang.href=next.href
    for(const a of document.querySelectorAll('[data-game]')){
      const game=new URL(a.href)
      if(url.protocol!=='file:')game.pathname=game.pathname.replace(/index\.html$/,'')
      if(en||url.searchParams.has('lang'))game.searchParams.set('lang',en?'en':'zh')
      a.href=game.href
    }
    syncTracks()
  }
  // Keep a real link for opening a different edition in a new tab. An
  // ordinary click leaves this video, its controls and the game profile alone.
  lang.addEventListener('click',event=>{
    if(event.button||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return
    event.preventDefault()
    en=!en
    url.searchParams.set('lang',en?'en':'zh')
    try{history.replaceState(history.state,'',url)}catch{}
    translate()
  })
  function update(){
    updateCaption()
    const t=film.currentTime
    const i=marks.findLastIndex(button=>Number(button.dataset.time)<=t)
    if(i<0)return
    if(i!==active){
      for(const b of marks)b.removeAttribute('aria-current')
      marks[i].setAttribute('aria-current','true')
      active=i
    }
    const a=Number(marks[i].dataset.time)
    const b=i<marks.length-1?Number(marks[i+1].dataset.time):film.duration
    marks[i].style.setProperty('--progress',Math.max(0,Math.min(1,(t-a)/(b-a)))||0)
  }
  function showError(){
    collapse()
    start.hidden=nav.hidden=panel.hidden=true
    $('#error').hidden=false
    clearWait()
  }
  function reveal(){
    film.controls=true
    start.hidden=heading.hidden=true
    update()
    checkWait()
  }
  function jump(at){
    if(film.error)return showError()
    const paused=start.hidden&&film.paused
    film.currentTime=at
    reveal()
    if(!paused)film.play().catch(err=>{
      if(err.name==='NotAllowedError'||err.name==='AbortError')return
      showError()
    })
  }
  translate()
  if(film.error)return showError()
  film.controls=false
  start.hidden=nav.hidden=false
  panel.hidden=!cues.length
  start.onclick=()=>{jump(0);film.focus({preventScroll:true})}
  for(const b of marks)b.onclick=()=>jump(Number(b.dataset.time))
  film.addEventListener('error',showError)
  film.addEventListener('play',reveal)
  for(const event of ['waiting','seeking','seeked','pause','loadeddata','canplay'])film.addEventListener(event,checkWait)
  film.addEventListener('playing',clearWait)
  for(const event of ['timeupdate','seeking','seeked','pause'])film.addEventListener(event,update)
  film.addEventListener('ended',()=>{
    clearWait()
    collapse()
    const hadFocus=document.activeElement===film
    film.controls=fullscreen
    $('#start strong').textContent=en?'Replay trailer':'重播预告'
    start.hidden=heading.hidden=false
    update()
    if(hadFocus&&!fullscreen)start.focus({preventScroll:true})
  })
  update()
},{once:true})
