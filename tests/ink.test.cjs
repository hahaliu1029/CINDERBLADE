'use strict'
const {readFileSync}=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const test=require('node:test'),assert=require('node:assert/strict')
const window={Tartarus:require('../engine.js')}
for(const name of ['omens','inscriptions'])vm.runInNewContext(readFileSync(path.join(__dirname,'../'+name+'.js'),'utf8'),{window})
const {Omens,Inscriptions,Tartarus:{Game,TAU,Z}}=window
const sorted=a=>a.sort((a,b)=>a-b)
for(const [skill,type] of [['cast','m'],['fan','k'],['breath','h']]){
  for(const hard of [0,1])test('every '+skill+' step '+(1+hard)+' warning is on an actual projectile heading',()=>{
    const g=new Game({seed:17})
    const e=g.spawn(type,530,731,0,!!hard)
    e.phase=hard+1
    g.wind(e,skill,1,500)
    const a=sorted(Array.from(Omens.headings(e),x=>x+e.dir))
    g.release(e)
    const b=sorted(g.projectiles.map(p=>p.angle))
    assert.equal(a.length,b.length)
    a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<1e-6))
  })
}
test('melee, rush, beam and delayed blast marks respect the floor aspect, origin and width',()=>{
  const g=new Game({seed:18})
  const calls=[]
  const c=new Proxy({},{get:(_,fn)=>(...args)=>{calls.push([fn,...args])}})
  for(const shape of [
    {skill:'smash',reach:178,arc:TAU},
    {skill:'cut',reach:134,arc:2.52},
    {skill:'rush',length:430,width:65},
    {skill:'beam',reach:1400,width:49},
    {kind:'shade',life:.35,r:127}
  ]){
    calls.length=0
    const mark={x:g.p.x,y:g.p.y,dir:.487,duration:1,wait:.5,...shape}
    if(shape.skill)Omens.wind(c,mark)
    else Omens.zone(c,mark)
    assert.deepEqual(calls[0],['save'])
    assert.deepEqual(calls[1],['translate',mark.x,mark.y])
    assert.deepEqual(calls[2],['scale',1,Z])
    if(shape.skill)assert.deepEqual(calls[3],['rotate',mark.dir])
    if(shape.skill==='rush'){
      const arcs=calls.filter(r=>r[0]==='arc')
      assert.equal(arcs[0][3],mark.width)
      assert.equal(arcs[1][1],mark.length)
    }else if(shape.skill==='beam'){
      assert.deepEqual(calls.find(r=>r[0]==='rect'),['rect',0,-49,1400,98])
    }else{
      const r=calls.find(r=>r[0]==='arc')
      assert.equal(r[3],mark.reach||mark.r)
      assert.ok(Math.abs((r[5]-r[4])-(mark.arc||TAU))<1e-6)
    }
    for(const call of calls)assert.ok(call.every(v=>typeof v!=='number'||Number.isFinite(v)))
    assert.equal(calls.at(-1)[0],'restore')
  }
})
test('stacking simultaneous hits adds exact damage per target and preserves the crit cue',()=>{
  const text=new Inscriptions(),hits=[]
  const hit=(victim,damage,crit=false)=>text.damage(hits,{x:680,y:445,type:'s',victim,damage,crit},1)
  hit(16,23);hit(18,14);hit(16,32,true)
  assert.deepEqual(hits.map(i=>i.value),[55,14])
  assert.equal(hits[0].crit,true)
  hits[0].t=.18
  hit(16,70)
  assert.deepEqual(hits.map(i=>i.value),[55,14,70])
})
test('nearby damage numbers occupy independent lanes and placement is stable under hit stop',()=>{
  const text=new Inscriptions(),hits=[]
  const g=new Game({seed:918})
  for(let i=1;i<=5;i++)text.damage(hits,{x:g.p.x,y:g.p.y,type:'s',victim:i,damage:24},1)
  const layout=text.place(g,hits,1,1)
  for(let i=0;i<layout.length;i++){
    for(let j=0;j<i;j++){
      const a=layout[i],b=layout[j]
      assert.ok(Math.abs(a.x-b.x)>=a.w+b.w||Math.abs(a.y-b.y)>=a.h+b.h,'overlapping '+i+'/'+j)
    }
  }
  assert.equal(JSON.stringify(layout),JSON.stringify(text.place(g,hits,1,1)))
})
test('a bar dims over the hero and recovers outside the silhouette',()=>{
  const text=new Inscriptions(),g=new Game({seed:952})
  const b=g.spawn('b',g.p.x,g.p.y+141)
  text.place(g,[],1,1)
  assert.ok(text.bars.get(b).opacity<.1)
  b.x-=204
  text.place(g,[],1,1)
  assert.ok(text.bars.get(b).opacity>.72)
})
