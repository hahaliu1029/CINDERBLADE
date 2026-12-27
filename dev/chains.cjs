// Repack just the three chain effects. Preserve the existing four streams
// byte-for-byte, including their sample-accurate loop points.
'use strict'
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const {execFileSync:run}=require('node:child_process'),assert=require('node:assert/strict')
const file=process.argv[2]
assert.ok(file,'Usage: node dev/chains.cjs ./my-chain-effects.wav (see dev/audio-notes.md)')
const atlas=path.join(__dirname,'../audio/bank.js')
const before=fs.readFileSync(atlas,'utf8')
const bank=vm.runInNewContext(before,{window:{}})
const cues=[['haul',.137,1.37],['slam',2.169,1.047],['rend',4.177,1.26]]
const pcm=[Buffer.alloc(4800)]
let frames=2400
for(const [id,a,len] of cues){
  const args=['-v','error','-nostdin','-i',path.resolve(file),'-ss',String(a),'-t',String(len)]
  const s=run('ffmpeg',[...args,'-ar','48000','-ac','1','-f','s16le','-'])
  assert.equal(s.length,Math.round(len*48000)*2)
  const n=s.length/2
  let peak=0
  for(let i=0;i<n;i++){
    const env=Math.sin(Math.min(1,i/128,(n-1-i)/3210)*Math.PI/2)**2
    const v=Math.round(s.readInt16LE(i*2)*env)
    s.writeInt16LE(v,i*2);peak=Math.max(peak,Math.abs(v))
  }
  console.log(id,frames,n,+(20*Math.log10(peak/32768)).toFixed(2)+' dBFS')
  bank.clips[id]=[frames,n,'iron']
  frames+=n+2400
  pcm.push(s,Buffer.alloc(4800))
}
bank.lengths.iron=frames
const args=['-v','error','-nostdin','-ar','48000','-ac','1','-f','s16le','-i','pipe:0','-codec:a','libmp3lame','-q:a','3','-y']
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'shackle-'))
const mp3=path.join(tmp,'iron.mp3')
try{
  run('ffmpeg',[...args,mp3],{input:Buffer.concat(pcm)})
  const decoded=run('ffmpeg',['-v','error','-i',mp3,'-ac','1','-f','s16le','pipe:1'])
  assert.equal(decoded.length,frames*2)
  bank.iron=fs.readFileSync(mp3).toString('base64')
  console.log('Iron track',bank.iron.length,'bytes embedded')
  fs.writeFileSync(atlas,before.slice(0,before.indexOf('{'))+JSON.stringify(bank)+';\n')
}finally{
  if(fs.existsSync(mp3))fs.unlinkSync(mp3)
  fs.rmdirSync(tmp)
}
