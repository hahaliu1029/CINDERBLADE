// Inspect real combat at 60 presentation samples per second.
'use strict'
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
module.exports=async ({mode,read,call,click,shot,wait,until,key,tap,mouse,size,out})=>{
  const w=process.argv[4]||'sword'
  const ID=['sword','bow','axe'].indexOf(w)
  if(ID<0)throw Error(w)
  const dest=path.join(out,w)
  fs.mkdirSync(dest,{recursive:true})
  await read('cadence.install()')
  await tap('Digit'+(ID+1))
  const seq=new Map([
    [40,()=>key('KeyD',true)],
    [87,()=>key('KeyW',true)],
    [114,()=>key('KeyW',false)],
    [118,()=>key('KeyD',false)],
    [122,()=>mouse(1345,372)],
    [217,()=>mouse(1345,372,'mouseReleased')],
    [222,()=>key('KeyA',true)],
    [236,()=>tap('Space')],
    [256,()=>key('KeyA',false)],
    [258,()=>key('KeyJ',true)],
    [317,()=>tap('KeyE')],
    [362,()=>key('KeyS',true)],
    [384,()=>key('KeyD',true)],
    [409,()=>tap('Space')],
    [427,()=>key('KeyD',false)],
    [439,()=>key('KeyS',false)],
    [474,()=>key('KeyJ',false)]
  ])
  const snapshots=new Set([1,40,65,113,126,130,136,146,164,181,199,218,237,240,246,257,279,310,321,327,335,350,393,451,496])
  let n=0
  const nomark=process.env.PIXEL_PROBE==='fast'
  const all=process.env.PIXEL_PROBE==='all'
  const frames=Array.from({length:496},(_,i)=>i+1)
  const extract=(process.env.KEEP_FRAMES||'').split(',').filter(Boolean).map(v=>v.split('-').map(Number))
  const select=n=>all||extract.some(([a,b=a])=>n>=a&&n<=b)
  await read('cadence.keep.push(...'+JSON.stringify(frames.filter(select))+')')
  const seq2=[...new Set([...(nomark?[496]:snapshots),...seq.keys()])].sort((a,b)=>a-b)
  for(const next of seq2){
    while(n<next){
      const result=await read('cadence.advance('+Math.min(next-n,12)+')')
      assert.equal(result.paused,false,JSON.stringify([n,result.t,result.state]))
      for(const [i,a] of result.a)fs.writeFileSync(path.join(dest,'small-'+i+'.png'),Buffer.from(a,'base64'))
      n=result.i
    }
    if(!nomark&&snapshots.has(next))await shot(w+'-'+n)
    if(seq.has(next))await seq.get(next)()
  }
  const samples=await read('cadence.stats')
  assert.equal(samples.length,n)
  fs.writeFileSync(path.join(dest,'motion.json'),JSON.stringify(samples))
  for(const sample of samples){
    assert.ok(sample.mean>12&&sample.black<74,'black frame '+sample.n)
    assert.ok(sample.joints.every(Number.isFinite),sample.n+' invalid joint')
  }
  const peak=cb=>samples.slice().sort((a,b)=>cb(b)-cb(a))[0]
  const max=cb=>{const z=peak(cb);return [cb(z),z.n]}
  const frozen=samples.filter(z=>z.freeze)
  const bad=frozen.filter(z=>z.count)
  const stats={
    weapon:w,frames:n,freeze:frozen.length,changedFreeze:bad.length,drift:bad[0]?.n,
    light:max(z=>z.mean),change:max(z=>z.change),jumps:max(z=>z.jumps),blink:max(z=>z.pulse),
    body:['head','arm','wrist','right','left','tip'].map((name,j)=>[name,...max(z=>z.body[j]||0)]),
    time:samples.at(-1).now
  }
  console.log('frame audit',JSON.stringify(stats))
  if(samples[0].joints.length)assert.equal(bad.length,0,'Hit-stop must present the exact same pose')
}
