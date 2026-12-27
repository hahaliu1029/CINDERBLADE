'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {Track,mux,matchDelay}=require('../movie.js')
const {makeRandom}=require('../engine.js')
const random=makeRandom(974)
function chunk(data,timestamp=0,type='key'){
  return {type,timestamp,byteLength:data.length,copyTo(out){out.set(data)}}
}
test('short silent and stereo files put their per-track chunk offsets on the first access unit',async()=>{
  for(const muted of [true,false]){
    const v=new Track(1080,1920,60),a=muted?null:new Track()
    v.append(chunk([4,3,2,1]),{decoderConfig:{description:new Uint8Array([1,3,4])}})
    v.append(chunk([5,1,3],16667,'delta'))
    for(let i=0;a&&i<3;i++)a.append(chunk([19,i],Math.round((i-1)*1024e6/48000)),{decoderConfig:{description:new Uint8Array([17,144])}})
    const blob=mux(v,a)
    const data=Buffer.from(await blob.arrayBuffer())
    const mediaStart=data.indexOf('mdat')+4
    const pos=data.indexOf('stco')
    assert.ok(mediaStart>pos&&data.indexOf('moov')<pos)
    assert.equal(data.readUint32BE(pos+12),mediaStart)
    assert.equal(data.readUint32BE(data.indexOf('stss')+12),1)
    assert.equal(data.indexOf('mp4a')<0,muted)
    if(!muted){
      assert.equal(data.readUint32BE(data.indexOf('stco',pos+4)+12),mediaStart+7)
      assert.equal(data.readUint32BE(data.indexOf('elst')+16),1024)
    }
  }
})
test('clip encoder never labels a missing or out-of-order frame as consecutive',()=>{
  const v=new Track(1080,1920,60)
  v.append(chunk([1]),{decoderConfig:{description:new Uint8Array([1,2])}})
  assert.throws(()=>v.append(chunk([2],33333)),/dropped/)
  assert.throws(()=>v.append(chunk([2],16667),{decoderConfig:{description:new Uint8Array([1,9])}}),/format change/)
  assert.throws(()=>mux(new Track(1080,1920,60),null),/configuration/)
})
test('AAC offset detection tolerates compression noise, refuses silence and stays inside padding',()=>{
  const reference=Float32Array.from({length:7901},()=>random()-.5)
  for(const delay of [0,1024,2112,2048]){
    const imported=new Float32Array(13500)
    for(let i=0;i<reference.length;i++)imported[i+delay]=reference[i]*.7+.02*(random()-.5)
    assert.equal(matchDelay(reference,imported,3750),delay)
    if(delay)assert.equal(matchDelay(reference,imported,delay-1),0)
  }
  assert.equal(matchDelay(reference,new Float32Array(12500),3072),0)
})
