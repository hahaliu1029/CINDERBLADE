// Manual inspection in a disposable Chrome profile. Send '+j 60 -j space 9 #tag'
// to play and photograph. Numbers advance presentation ticks. Physical input
// comes from Chrome. Simulation, scoring and damage all belong to the game.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
module.exports=async({mode,read,click,shot,wait,key,tap,mouse,out,size})=>{
  const room=mode==='round'?process.argv[4]:'hands'
  const dest=path.join(out,room)
  fs.mkdirSync(dest,{recursive:true})
  const logic=mode==='duel'&&!!process.env.DUEL_LOGIC
  await read('cadence.install();cadence.cast=true;cadence.logic='+logic)
  const extract=(process.env.KEEP_FRAMES||'').split(',').filter(Boolean).map(v=>v.split('-').map(Number))
  const select=n=>process.env.PIXEL_PROBE==='all'||extract.some(([a,b=a])=>n>=a&&n<=b)
  let frame=0
  const go=async(n,keep=false)=>{
    const chosen=Array.from({length:n},(_,j)=>frame+j+1).filter(select)
    if(chosen.length)await read('cadence.keep.push(...'+JSON.stringify(chosen)+')')
    while(n>0){
      const k=Math.min(n,chosen.length?9:21)
      const o=await read('cadence.advance('+k+')')
      for(const [i,img] of o.a)fs.writeFileSync(path.join(dest,'small-'+i+'.png'),Buffer.from(img,'base64'))
      frame=o.i;n-=k
    }
  }
  const inspect=async()=>{
    function brief(){
      return {frame:cadence.stats.length,game:+g.t.toFixed(2),stage:g.stage.art,mode:g.state,hp:g.p.hp,
        pos:[Math.round(g.p.x),Math.round(g.p.y)],fury:Math.floor(g.p.fury),q:g.p.ult,kills:g.kills,perfects:g.perfects,
        actions:[...document.querySelectorAll('#screen button:enabled')].map(b=>b.dataset.click).filter(Boolean),
        foes:g.foes.map(e=>[e.type,e.state,e.skill,Math.round(e.x),Math.round(e.y),Math.ceil(e.hp),+e.wait.toFixed(2)])}
    }
    console.log(JSON.stringify(await read('('+brief+')()')))
  }
  async function stats(){
    const logs=[]
    for(let i=0;i<frame;i+=224)logs.push(...await read('cadence.stats.slice('+i+','+(i+224)+')'))
    fs.writeFileSync(path.join(dest,'motion.json'),JSON.stringify(logs))
    if(logic)return
    const alive=logs.filter(f=>f.now>0)
    assert.ok(logs.every(f=>f.mean>8&&f.black<82))
    const labels={}
    let incomplete=0,bad=0,stops=0
    const top=[]
    let memo={}
    for(const f of alive){
      if(f.freeze){stops++;if(f.count>0)bad++}
      const recent={}
      for(const e of f.cast){
        const k=e.type+'-'+(e.state||'move')+(e.skill?'-'+e.skill:'')
        const o=labels[k]||={first:f.n,last:f.n}
        o.last=f.n
        if(!e.j.length)incomplete++
        if(!e.j.every(Number.isFinite))throw Error('nonfinite joint '+f.n)
        recent[e.id]=e
        const prev=memo[e.id]
        if(prev?.j.length&&e.j.length){
          let d=0,at=0
          for(let j=0;j<6;j++){
            const v=Math.hypot(prev.j[j*3]-e.j[j*3],prev.j[j*3+1]-e.j[j*3+1])
            if(v>d){at=j;d=v}
          }
          top.push([Math.round(d*10)/10,f.n,k,at])
        }
      }
      memo=recent
    }
    top.sort((a,b)=>b[0]-a[0])
    const report={frame,stops,bad,incomplete,labels,top:top.slice(0,8)}
    console.log('FRAME_REPORT',JSON.stringify(report))
    if((mode==='round'||mode==='duel')&&!process.env.CPU_GRAPHICS){
      assert.equal(incomplete,0,'Lost a rigged actor')
      assert.equal(bad,0,'Motion in hit-stop')
      if(mode==='duel'&&top.length&&!process.env.DUEL_TAKE)assert.ok(top[0][0]<90,'Weapon tip jumped between frames '+top[0])
    }
  }
  if(mode==='round'){
    // Skip the fights preceding this test, leaving the normal reward and
    // navigation flow to set the backdrop, ability state and objective HUD.
    const at=await read('Tartarus.objectives.findIndex(s=>s.art==='+JSON.stringify(room)+')')
    assert.ok(at>=0,'Missing room '+room)
    if(process.argv[5]==='fall-bow')await tap('Digit2')
    const level=at>4?at-4:at
    for(let i=1;i<=level;i++){
      await read('g.between()')
      await click('[data-click="take0"]')
      if(i<=3)await click('[data-click="route'+(at>4&&i===level||level===4&&i===2?1:0)+'"]')
    }
    assert.ok(await read('g.stage.art==='+JSON.stringify(room)+'&&document.querySelector("#location").textContent===g.stage.name'))
    const scenario=process.argv[5]
    const present=()=>read('document.getElementById("hud").classList.contains("herald")')
    if(scenario==='entry'||scenario==='short'||scenario==='vertical'||scenario==='still'){
      if(scenario==='still'){
        await tap('Escape');await click('[data-click="shake"]')
        await tap('Escape')
      }
      const long=scenario==='entry'
      for(const n of long?[1,5,9,14,19,24,31,46,67,108,114,119,123,125,140]:[5,22,54]){
        await go(n-frame,true)
        await shot(room+'-'+scenario+'-'+n)
      }
      assert.equal(await present(),!long&&scenario!=='still')
      await key('KeyJ',true)
      await go(1,true)
      assert.ok(await read('g.state==="fight"&&!!g.p.swing'))
      await shot(room+'-attack')
      await go(14,true)
      assert.equal(await present(),false)
      await shot(room+'-started')
      await key('KeyJ',false)
      await stats()
      return
    }
    await go(2)
    await shot(room+'-ready')
    if(scenario?.startsWith('chain')){
      const still=scenario.endsWith('still')
      if(still){await tap('Escape');await click('[data-click="shake"]');await tap('Escape')}
      // Keep the encounter fully live. Wait until we can see a warning,
      // then physically press the direction perpendicular to the strip.
      await tap('KeyJ')
      for(let n=0;n<35&&!(await read('!!g.fetter'));n++)await go(6)
      assert.ok(await read('!!g.fetter'))
      const start=frame,point=f=>shot(room+'-'+scenario+'-'+f)
      const show=async f=>{await go(start+f-frame);await point(f)}
      for(const f of [6,18,33,49])await show(f)
      if(!scenario.includes('miss')){
        const dir=await read('Math.abs(g.fetter.dx)>.73?"KeyW":"KeyD"')
        if(!scenario.includes('tap'))await key(dir,true)
        await tap('Space')
        for(const f of [52,54,57,60,65,72,81,90,105])await show(f)
        if(!scenario.includes('tap'))await key(dir,false)
        assert.ok(await read('g.cuts===1&&!g.fetter'))
      }else{
        for(const f of [76,89,96,101,108,116,137,150,164,187])await show(f)
        assert.equal(await read('g.cuts'),0)
      }
      await inspect();await stats();return
    }
    if(scenario?.startsWith('oath')){
      assert.equal(room,'kennel')
      if(scenario==='oath-far')await read('g.hunt.x=1301;g.hunt.y=355;g.p.x=298;g.p.y=598')
      if(scenario==='oath-rim')await read('g.hunt.x=1151;g.hunt.y=754;g.p.x=1159;g.p.y=722')
      if(scenario==='oath-top')await read('g.hunt.x=315;g.hunt.y=290;g.p.x=219;g.p.y=323')
      if(scenario==='oath-still'){
        await tap('Escape');await click('[data-click="shake"]')
        await tap('Escape')
      }
      if(scenario==='oath'||scenario==='oath-still'||scenario==='oath-portrait')await read('g.hunt.x=999;g.hunt.y=516;g.p.x=722;g.p.y=545')
      await tap('KeyJ')
      if(scenario==='oath-air')await read('g.hunt.cd=0')
      await go(scenario==='oath-air'?65:27)
      const time=await read('g.t'),start=frame
      await read('g.hit(g.hunt,3300,0,0,"bolt")')
      const points=scenario==='oath'?[1,6,9,14,19,24,31,37,42,46,49,53,57,63,68,74,80,89,96,105,124,136,146]:[12,28,43,58,69,87,108,127,146]
      for(const f of points){
        await go(start+f-frame)
        if(f===146)await wait(360)
        await shot(scenario+'-'+f)
      }
      await inspect()
      assert.ok(await read('g.state==="choose"&&!!g.legacy.kennel&&g.companion.backAtHeel&&g.companion.leap===0&&Tartarus.dist(g.p,g.companion)>78'))
      assert.ok((await read('g.t'))-time<.023)
      await stats()
      return
    }
    if(scenario==='pressure'||scenario==='brand'){
      if(scenario==='pressure'){
        await read('g.inventory={orbit:1,armor:1,bite:1,soul:1};g.links={ward:true,souls:true};g.p.hp=82;g.p.fury=100')
        await key('KeyJ',true)
      }else{
        assert.equal(room,'throne')
        await read('g.boss.hp=Math.floor(g.boss.maxHp/2)')
        await tap('KeyJ')
      }
      const points=scenario==='pressure'?[46,74,87,96,110,127,145,166,188,199,214,226,262,292,318,335,361,386,414,457,480,516,538]:[160,174,201,215,232,238,260]
      for(const f of points){
        await go(f-frame)
        await shot(scenario+'-'+f)
      }
      if(scenario==='pressure')await key('KeyJ',false)
      await inspect()
      await stats()
      return
    }
    if(scenario==='rift'||scenario?.startsWith('fall')){
      assert.equal(room,'throne')
      await key('KeyA',true)
      await go(7,true)
      await key('KeyA',false)
      await read('g.boss.hp=Math.floor(g.boss.maxHp/2)')
      await go(4,true)
      assert.ok(await read('g.altars===2&&g.boss.phase===2'))
      for(const at of [13,21,41,63,81,103,137,149,164,184]){
        await go(at-frame,true)
        if(at===81||at===137){
          const life=await read('g.boss.hp')
          await read('g.hit(g.boss,70,0,0,"sword")')
          assert.equal(await read('g.boss.hp'),life)
          await read('g.hit(g.foes.find(e=>e.type==="a"&&e.hp>0),1200,0,0,"bolt")')
        }
        if(at===164){
          const life=await read('g.boss.hp')
          assert.equal(await read('g.altars'),0)
          await read('g.hit(g.boss,70,0,0,"sword")')
          assert.ok(await read('g.boss.hp')<life)
        }
        await shot('rift-'+at)
      }
      if(scenario!=='rift'){
        if(scenario==='fall-near')await read('g.p.x=g.boss.x+11;g.p.y=g.boss.y-7')
        if(scenario==='fall-edge')await read('g.boss.x=1310;g.boss.y=698')
        if(scenario==='fall-away')await read('g.p.x=233;g.p.y=451;g.boss.x=1234;g.boss.y=383')
        if(scenario==='fall-bow')await read('g.p.x=1394;g.p.y=384;g.p.face=-1;g.p.bearing=Math.PI;g.boss.x=558;g.boss.y=412')
        if(scenario==='fall-top')await read('g.boss.x=328;g.boss.y=257')
        await go(15)
        const duration=await read('g.t')
        await read('g.hit(g.boss,g.boss.hp,0,0,"bolt")')
        for(const f of [1,8,16,24,31,42,51,64,72,83,94,109,118]){
          await go(199+f-frame)
          await shot(scenario+'-'+f)
        }
        assert.ok(await read('g.state==="won"&&g.completed===5'))
        assert.ok((await read('g.t'))-duration<.023)
      }
      await stats()
      return
    }
    await key('KeyA',true)
    await go(9,true)
    await key('KeyA',false)
    const seq=process.argv[5]?.split(',').map(Number)||[42,93,104,109,116,124,146,204,251,269,329,383,421,477,490,530,580,637,681,738,794,840]
    for(const n of seq){
      await go(n-frame,true)
      await shot(room+'-'+n)
    }
    await inspect()
    await stats()
    return
  }
  await go(1)
  const keyCode=k=>k.length===1?/\d/.test(k)?'Digit'+k:'Key'+k.toUpperCase():k[0].toUpperCase()+k.slice(1)
  function checkpoint(){process.stdout.write('INPUT '+frame+'\n')}
  const readline=require('node:readline')
  const replay=mode==='duel'
  const axeDuel=replay&&!process.argv[4]&&!process.env.DUEL_TAKE
  const stakes=[]
  // A file-backed readline stream could finish while waiting for the
  // initial CDP query. Read the tiny score synchronously before the first tick.
  const lines=replay?fs.readFileSync(process.env.DUEL_TAKE||path.join(__dirname,'axe.play'),'utf8').trim().split(/\r?\n/):readline.createInterface({input:process.stdin,terminal:false})
  try{
    await inspect();checkpoint()
    for await(const line of lines){
      if(line.trim()==='end')break
      if(line.trim().startsWith('//'))continue
      if(replay&&process.argv[4]&&frame>=Number(process.argv[4]))break
      for(const s of line.trim().split(/\s+/)){
        if(!s)continue
        if(/^\d+$/.test(s))await go(+s)
        else if(/^digit[0-9]$/.test(s))await tap('Digit'+s.slice(-1))
        else if(s[0]==='#'&&!logic)await shot('live-'+(s.slice(1)||frame))
        else if(s[0]==='#')continue
        else if(s[0]==='!'){
          if(axeDuel&&s==='!stake')stakes.push(await read('[g.level,g.p.hp,g.wagerCost,g.p.hp-g.wagerCost]'))
          await click('[data-click="'+s.slice(1)+'"]')
        }
        else if(s[0]==='%')await wait(+s.slice(1))
        else if(s[0]==='@'){
          const [x,y,type='',button]=s.slice(1).split(',')
          await mouse(+x,+y,type==='up'?'mouseReleased':type==='move'?'mouseMoved':'mousePressed',button||'left')
          if(!type)await mouse(+x,+y,'mouseReleased',button||'left')
        }
        else if(s.startsWith('+')||s.startsWith('-'))await key(keyCode(s.slice(1)),s[0]==='+')
        else if(s!=='?')await tap(keyCode(s))
      }
      if(!replay||line.includes('#'))await inspect()
      if(!replay)checkpoint()
    }
  }finally{if(!replay)lines.close()}
  await stats()
  if(axeDuel){
    // A life boon adds 35 before the third wager. The last room heals
    // 113 + 18 (green jar) + 3 (on kill), one short of the 135 HP cap.
    assert.deepEqual(stakes,[[0,100,18,82],[1,82,26,56],[2,110,34,76]])
    assert.deepEqual(await read('[g.pacts,g.p.maxHp]'),[3,135])
    const result=await read('[g.state,g.score,g.kills,g.perfects,g.bestCombo,Number(g.t.toFixed(2)),g.completed,g.p.hp,g.ults,g.cuts]')
    console.log('ACTUAL_DUEL',result)
    assert.deepEqual(result,['won',12041,21,4,69,36.01,5,134,3,3])
  }
}
