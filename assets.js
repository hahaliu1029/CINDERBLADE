// Only the web build streams future chambers. The single-file edition
// resolves everything locally, including the two-dimensional fallback.
;(function(win){
  'use strict'
  const online=win.AshLanguage.online
  const en=win.AshEnglish
  const embedded=win.TartarusImages||{}
  const art={wordmark:document.querySelector('.gameTitle'),duel:document.querySelector('.duelArt')}
  const loading=document.querySelector('#loading')
  const label=loading.querySelector('span')
  const msg=label.textContent
  const fallback=['hero','stride','archer','reaver']
  const opponents=['beast','boss']
  const endings=['aftermath','aftermath-axe','aftermath-bow']
  const initial=['chamber','eclipse','icons','arsenal','oracles','pediment','relics','labrys','tides',
    'impact','crescents','encounters','foes','march','serpent',
    'legend','legend-axe','legend-bow','fallen']
  const pending=new Map()
  let count=0,loadingError=false,total=initial.length+fallback.length
  // Inherited CSS variables must be small. Setting a cooldown or HP bar
  // would otherwise make the browser reparse megabytes of base64.
  function shortURL(src){
    if(!src?.startsWith('data:image/'))return src
    const sep=src.indexOf(',')
    const raw=src.slice(sep+1)
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(raw):Uint8Array.from(atob(raw),s=>s.charCodeAt(0))
    return URL.createObjectURL(new Blob([bytes],{type:src.slice(5,src.indexOf(';'))}))
  }
  function css(name,url){
    document.documentElement.style.setProperty('--'+name,'url("'+url+'")')
  }
  function meter(){
    if(!online||loadingError||loading.hidden)return
    const fraction=Math.min(count/total,1)
    label.textContent=msg+'  '+Math.round(fraction*100)+'%'
    loading.style.setProperty('--loaded',100*fraction+'%')
  }
  function failed(){
    if(loadingError||loading.hidden)return
    loadingError=true
    label.textContent=en?'Could not load the game.':'素材未能加载'
    const retry=loading.querySelector('button')
    retry.hidden=false
    retry.textContent=en?'Try again':'重新加载'
    retry.onclick=()=>location.reload()
  }
  async function decode(name,src,later){
    const img=new Image()
    if(later)img.fetchPriority='low'
    img.src=src
    await img.decode()
    art[name]=img
    css(name,src)
    if(!later){count++;meter()}
  }
  function get(name,later=false){
    if(art[name])return
    if(!pending.has(name)){
      const src=shortURL(embedded[name])||'art/'+name+'.webp'
      const request=decode(name,src,later).catch(async error=>{
        if(!online)throw error
        await new Promise(resolve=>setTimeout(resolve,320))
        await decode(name,src,later)
      }).finally(()=>pending.delete(name))
      pending.set(name,request)
    }
    return pending.get(name)
  }
  // Start fetching combat images while the browser reads the engine and
  // audio bank. A failed request is retried when that room is needed.
  if(online){
    loading.classList.add('stream')
    meter()
    for(const name of initial)get(name).catch(()=>{})
    for(const name of endings)css(name,'art/'+name+'.webp')
  }
  win.addEventListener('error',event=>{
    if(event.target?.tagName==='SCRIPT')failed()
  },true)
  async function start(rig,rooms){
    const names=initial.slice()
    if(!rig||!online)names.push(...fallback)
    if(!online)names.push(...opponents,...endings,...rooms.filter(name=>!initial.includes(name)))
    total=names.length+1
    meter()
    await Promise.all([...names.map(name=>get(name)),art.wordmark.decode().then(()=>{count++;meter()})])
    for(const name of ['icons','arsenal','oracles']){
      const tile=document.createElement('canvas')
      for(const [scale,cell] of [['small',72],['mid',126]]){
        if(scale==='mid'&&name==='oracles')continue
        tile.width=4*cell;tile.height=3*cell
        const ctx=tile.getContext('2d')
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(art[name],0,0,tile.width,tile.height)
        try{css(scale+'-'+name,shortURL(tile.toDataURL()))}catch{}
      }
    }
    return art
  }
  function ahead(g){
    if(!online||g.sprint)return
    const next=g.level===3?['throne']:g.paths.map(place=>place.art)
    // Chase and defeat poses must also be there on machines which fall
    // back to painted animation mid-fight. Warm them with their chambers.
    if(next.includes('kennel'))next.push('beast')
    if(next.includes('throne'))next.push('boss')
    const missing=next.filter(name=>!art[name])
    if(missing.length)return Promise.all(missing.map(name=>get(name,true)))
  }
  function warm(g){
    if(!online)return
    ahead(g)?.catch(()=>{})
    if(g.sprint||g.level===4)get('aftermath'+(g.weapon==='sword'?'':'-'+g.weapon),true)?.catch(()=>{})
  }
  win.AshAssets={start,failed,ahead,warm}
})(window)
