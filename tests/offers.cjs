// Deterministic hands, real choose and codex views. Run via tests/chrome.cjs offers.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const en=process.env.TEST_LANG==='en'
const rules=vm.createContext({AshEnglish:en})
for(const name of ['engine','blessings','rules-en'])vm.runInContext(fs.readFileSync(require.resolve('../'+name+'.js'),'utf8'),rules)
const {Game,boons,unions}=rules.Tartarus
const {offer,detail}=rules.AshBlessings

// The first two cards in each of the first five hands used to share a tile.
const hands=[
  ['fury','edge','star'],['life','revive','armor'],['quick','sweep','rage'],
  ['ghost','burstStep','wing'],['bolt','spark','soul'],
  ['nova','echo','mark'],['embers','orbit','bite']
]
const card=id=>boons.find(b=>b.id===id)

// The standalone build embeds the atlases. Compare the actual artwork too,
// so a repeated painting in two different cells cannot pass on CSS alone.
async function paintings(){
  const atlases=await Promise.all(['icons','arsenal','oracles'].map(async name=>{
    const image=new Image()
    image.src=TartarusImages[name]
    await image.decode()
    return image
  }))
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=24
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const cells=Tartarus.boons.map(({icon})=>{
    const image=atlases[Math.floor(icon/12)],w=image.width/4,h=image.height/3
    ctx.clearRect(0,0,24,24)
    ctx.drawImage(image,icon%4*w,Math.floor(icon%12/4)*h,w,h,0,0,24,24)
    return canvas.toDataURL()
  })
  return new Set(cells).size
}

// Use actual line rectangles. In portrait, the title and tag intentionally
// occupy the same grid cell but their glyphs must still be disjoint.
function inspect(){
  const screen=document.querySelector('#screen'),errors=[]
  const rows=Array.from(screen.querySelectorAll('.boon,.bookRow'),row=>{
    const book=row.matches('.bookRow')
    const box=row.getBoundingClientRect(),parts=[]
    const fields=book?['b','span','small']:['h2','p','.boonTop span','.union b','.union span']
    const add=(r,label)=>{
      if(r.width<=0||r.height<=0||r.x<box.x-1||r.right>box.right+1||r.y<box.y-1||r.bottom>box.bottom+1)
        errors.push('outside '+row.innerText.slice(0,12)+' '+label)
      for(const [prev,name] of parts){
        if(label!==name&&Math.min(prev.right,r.right)-Math.max(prev.x,r.x)>1&&
            Math.min(prev.bottom,r.bottom)-Math.max(prev.y,r.y)>1)errors.push(name+' overlaps '+label)
      }
      parts.push([r,label])
    }
    if(box.left<0||box.right>innerWidth||box.top<0||box.bottom>innerHeight)
      errors.push('offscreen '+row.innerText.slice(0,12)+' '+JSON.stringify(box))
    const labels=fields.map(sel=>{
      const el=row.querySelector(sel),range=document.createRange()
      range.selectNodeContents(el)
      const lines=range.getClientRects()
      if(!lines.length||!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))errors.push('hidden '+sel)
      for(const rect of lines)add(rect,el.textContent)
      return el.textContent
    })
    const icon=row.querySelector('.icon'),css=getComputedStyle(icon)
    add(icon.getBoundingClientRect(),'icon')
    const source=['icons','arsenal','oracles'].findIndex(name=>{
      const property=key=>css.getPropertyValue('--'+key).trim()
      const raw=book&&property('small-'+name)||property(name)
      return raw&&css.backgroundImage==='url("'+new URL(raw.slice(5,-2),document.baseURI).href+'")'
    })
    const column=parseFloat(css.backgroundPositionX)*3/100,line=parseFloat(css.backgroundPositionY)*2/100
    if(source<0||css.backgroundSize!=='400% 300%'||Math.abs(column-Math.round(column))>.001||
       Math.abs(line-Math.round(line))>.001||!icon.checkVisibility({opacityProperty:true,visibilityProperty:true}))
      errors.push('invalid sprite for '+labels[0])
    return {labels,icon:source*12+Math.round(line)*4+Math.round(column)}
  })
  return {rows,errors}
}

module.exports=async({read,call,click,shot,wait,until,tap,size})=>{
  assert.deepEqual(hands.flat().sort(),Array.from(boons,b=>b.id).sort())
  assert.equal(new Set(boons.map(b=>b.icon)).size,21)
  if(await read('!!window.TartarusImages'))assert.equal(await read('('+paintings+')()'),21)
  const issues=[]
  let total=0,bookTotal=0
  async function check(g,ids,book,label){
    const {rows,errors}=await read('('+inspect+')()')
    for(const error of errors)issues.push(label+' '+error)
    const expected=Array.from(ids,id=>{
      const b=card(id),rank=g.rank(id),u=g.family(id),count=g.progress(u)
      const link=en?(count>1?'Active':!count?'Pair to unlock':rank?'1 / 2 held':'Unlock · '+u.desc):
        count>1?'已激活':!count?'集齐两种激活':rank?'已持有 1 / 2':'可激活 · '+u.desc
      const labels=book?[b.name,detail(g,b),(en?'Held ×':'持有 ×')+rank]:
        [b.name,offer(g,b),b.tag+(rank?en?' ↑'+(rank+1):' · 强化':''),u.name,link]
      return {labels,icon:b.icon}
    })
    assert.deepEqual(rows,expected,label)
    if(book)bookTotal+=rows.length
    else total+=rows.length
  }
  async function deal(g,ids){
    const {inventory,legacy,weapon,mode}=g
    const links=Object.fromEntries(unions.filter(u=>g.progress(u)>1).map(u=>[u.id,true]))
    g.p.maxHp+=35*g.rank('life')
    await read(`Object.assign(g,${JSON.stringify({inventory,legacy,weapon,mode,links,state:'choose',money:125,picksLeft:1,rerolls:0,extraPicks:0,extraBought:false})})
      g.p.hp=g.p.maxHp=${g.p.maxHp}
      g.options=${JSON.stringify(ids)}.map(id=>Tartarus.boons.find(b=>b.id===id))
      g.event('choose')`)
  }
  for(const [w,h,mobile] of [[1440,810,false],[1024,768,false],[390,844,true],[844,390,true],[740,360,true],[375,667,true]]){
    await size(w,h,mobile)
    if(mobile&&!await read('document.body.classList.contains("touch")')){
      await call('Page.reload')
      await until('window.g && document.body.classList.contains("touch") && !document.querySelector("#hud").hidden',20000)
    }
    await wait(120)
    for(const phase of ['first','last','link'])for(const [i,ids] of hands.entries()){
      const g=new Game({seed:29,weapon:phase==='last'?'bow':phase==='link'?'axe':'sword',
        mode:phase==='last'?'blood':phase==='link'?'aegis':'ash'})
      if(phase==='last'){
        Object.assign(g.legacy,{forge:true,arena:true})
        for(const id of ids)g.inventory[id]=card(id).max-1
      }
      if(phase==='link')for(const id of ids)g.inventory[g.family(id).ids.find(k=>!ids.includes(k))]=1
      await deal(g,ids)
      if(phase==='first'&&!i)await until('getComputedStyle(document.querySelector("#screen")).opacity==="1"')
      await check(g,ids,false,[w,h,phase,i].join('-'))
      if(w===1440&&phase==='last'&&i<5||w===390&&phase!=='first'&&i===5||w===740&&phase==='last'&&i===5)
        await shot('offers-'+w+'-'+phase+'-'+ids[0])
      if(phase==='link'&&!i){
        // Buy another pick and use a real button. The remaining sibling
        // must now report an active link, without leaving the offer view.
        assert.equal(await read('!!document.querySelector("[data-click=take0] .union.newLink")'),true)
        await click('[data-click=extra]')
        await click('[data-click=take0]')
        assert.deepEqual(await read('g.activeLinks.map(u=>u.id)'),['blades'])
        assert.equal(await read('!!document.querySelector("[data-click=take0] .union.active")'),true)
        g.inventory.fury=1
        await check(g,ids.slice(1),false,w+'-activated')
      }
    }
    // Inspect every family at cap, where the codex must show current
    // values, never preview another rank or carry over an offer arrow.
    for(const [i,u] of unions.entries()){
      const g=new Game({seed:29,weapon:'bow'})
      g.legacy.forge=true
      for(const id of u.ids)g.inventory[id]=card(id).max
      await deal(g,hands.flat().filter(id=>!u.ids.includes(id)).slice(0,3))
      await tap('KeyC')
      await click('[data-click="group'+i+'"]')
      await check(g,u.ids,true,w+'-book-'+u.id)
    }
  }
  console.log('offers',total,'codex rows',bookTotal,'layout issues',issues.length)
  assert.deepEqual(issues,[])
}
