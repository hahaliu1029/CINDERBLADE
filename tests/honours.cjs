// Local fixtures exercise the actual bilingual checkout, victory and scorecard
// interfaces. The separate film tracks use normal input from start to finish.
'use strict'
const assert=require('node:assert/strict')
module.exports=async({read,call,click,tap,shot,wait,until,size,en})=>{
  const press=id=>click('[data-click="'+id+'"]')
  const ready='window.g&& !document.querySelector("#hud").hidden && g.state==="ready"'
  async function fit(label){
    await wait(300)
    const clipped=await read(`[...document.querySelectorAll('.after .pace,.market button,.crests,.crests span,.scoreLine,.versus,.action,.stake')].filter(e=>{
      const r=e.getBoundingClientRect()
      return r.left<-1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1||e.scrollWidth>e.offsetWidth+2
    }).map(e=>[e.innerText,e.scrollWidth,e.offsetWidth,Math.round(e.getBoundingClientRect().bottom)])`)
    assert.deepEqual(clipped,[],label)
  }
  for(const [w,h,touch] of [[1440,810,false],[844,390,true],[390,844,true],[360,740,true],[667,375,true],[320,568,true],[1280,720,false]]){
    await size(w,h,touch)
    await call('Page.reload')
    await until(ready,15000)
    await read('g.heat=9;g.money=280;g.between()')
    await press('take0')
    await wait(270)
    await press('stake')
    await press('route1')
    await read('g.between()')
    await wait(265)
    assert.equal(await read('g.picksLeft'),2)
    await press('extra')
    await fit('all '+w)
    await shot('take-all-'+w)
    const cards=await read('g.options.map(b=>b.id)')
    assert.equal(await read('g.canTakeAll'),true)
    if(touch)await press('takeAll')
    else{
      await read('document.querySelector("[data-click=takeAll]").focus()')
      await tap('Enter')
    }
    assert.equal(await read('g.state'),'route')
    const got=await read("JSON.parse(localStorage.getItem('tartarus.v1')).collection")
    for(const id of cards)assert.ok(got.includes(id))
    assert.deepEqual(await read('[g.bestowed,g.wagerCost]'),[4,44])
    await fit('price '+w)
    assert.ok(await read("document.querySelector('.stake').textContent.includes('44')"))
    await shot('stake-44-'+w)
    await call('Page.reload')
    await until(ready,15000)
    await tap('KeyT')
    await wait(290)
    await press('benchmark')
    if(touch){
      await tap('KeyH')
      const help=await read("document.querySelector('.guide').textContent")
      assert.ok(help.includes(en?'Hold Pierce':'按住「穿射」'))
      assert.ok(!/cursor|光标/.test(help))
      await wait(290)
      await shot('aim-'+w)
      await tap('Escape')
    }
    await read('g.t=18.1;g.kills=40;g.checkpoint=2;g.begin();g.horde(0)')
    await until('g.state==="choose"')
    await fit('pace '+w)
    assert.ok(await read('document.querySelector(".after .pace.behind").textContent.includes("0.31")'))
    await shot('split-'+w)
    await press('take1')
    const crowns=w===844?3:w===360?1:2
    await read(`g.begin();g.t=44.69;g.bestCombo=${crowns===1?33:134};g.kills=100;g.taken=${crowns===3?0:12};g.finish();g.between()`)
    await until('g.state==="won"')
    await fit('crowns '+w)
    await wait(335)
    assert.equal(await read("document.querySelectorAll('.crests .earned').length"),crowns)
    assert.equal(await read("JSON.parse(localStorage.getItem('tartarus.v1')).crowns.demo"),w===1440?2:3)
    await shot('crowns-'+w)
    await press('poster')
    await fit('poster '+w)
    await shot('laurels-'+w)
    assert.ok(await read('document.querySelector("#posterPreview canvas").getAttribute("aria-label").includes("X100-000000T+12731")'))
  }
  console.log('7 sizes: full offer via Enter or click, escalating bet, collection, 1–3 crowns, personal best and poster',en?'en':'zh')
}
