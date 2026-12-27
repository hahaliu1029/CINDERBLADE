// The optional codec checks run from audio.test.cjs. Decode the shipped MP3s,
// not the uncompressed masters. No browser, speaker, microphone or network.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawnSync,execFileSync}=require('node:child_process')
const available=spawnSync('ffmpeg',['-version'],{stdio:'ignore'}).status===0
const db=value=>20*Math.log10(value)
const dec=value=>+value.toFixed(2)

function decode(bank,rate){
  // A seekable file lets the MP3 decoder discard the encoder's final padding.
  // With stdin FFmpeg leaves up to one extra MP3 frame after the loop point.
  const root=fs.existsSync('/private/tmp')?'/private/tmp':os.tmpdir()
  const dir=fs.mkdtempSync(path.join(root,'tartarus-sound-check-'))
  const file=path.join(dir,'track.mp3'),pcm={}
  try{
    for(const [id,frames] of Object.entries(bank.lengths)){
      fs.writeFileSync(file,Buffer.from(bank[id],'base64'))
      const args=['-v','error','-xerror','-nostdin','-i',file]
      if(rate!==48000)args.push('-ar',String(rate))
      const bytes=execFileSync('ffmpeg',[...args,'-f','f32le','pipe:1'],{maxBuffer:36*1024*1024})
      const data=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
      const channels=['forge','gaoler'].includes(id)?2:1
      const length=Math.round(frames*rate/48000)
      assert.equal(data.length,length*channels,id+' frame count')
      pcm[id]={length,sampleRate:rate,duration:length/rate,channels,data,
        getChannelData(c){assert.equal(channels,1);assert.equal(c,0);return data}}
    }
    return pcm
  }finally{
    if(fs.existsSync(file))fs.unlinkSync(file)
    fs.rmdirSync(dir)
  }
}

function levels(data,gain=1){
  let peak=0,energy=0,at=0
  for(let i=0;i<data.length;i++){
    const v=data[i]*gain
    if(Math.abs(v)>peak){peak=Math.abs(v);at=i}
    energy+=v*v
  }
  assert.ok(energy>0&&Number.isFinite(energy),'non-finite or silent signal')
  return {peak,at,peakDB:dec(db(peak)),rmsDB:dec(db(Math.sqrt(energy/data.length)))}
}

// A pre-echo can pass a single-sample threshold well before the impact.
// Look for three adjacent 5 ms windows with RMS at or above -30 dBFS.
function sustainedStart(data,ms,gain){
  let active=0
  for(let t=0;t+5<=data.length*ms;t+=5){
    const a=Math.round(t/ms),b=Math.round((t+5)/ms)
    let sum=0
    for(let i=a;i<b;i++)sum+=(data[i]*gain)**2
    active=sum/(b-a)>=.001?active+1:0
    if(active===3)return t-10
  }
  return Infinity
}

function cue(id,src,joined){
  const data=src.buffer.getChannelData(0),gain=src.next.gain.value
  const ms=1000/(src.buffer.sampleRate*src.playbackRate.value)
  const {peak,at,peakDB,rmsDB}=levels(data,gain)
  const edge=Math.max(Math.abs(data[0]),Math.abs(data.at(-1)))*gain
  const audible=x=>Math.abs(x*gain)>=peak*.01
  const onset=data.findIndex(audible)*ms
  const tail=(data.length-1-data.findLastIndex(audible))*ms
  const sustainedMS=sustainedStart(data,ms,gain)
  const first50DB=levels(data.subarray(0,Math.round(50/ms)),gain).rmsDB
  assert.ok(peak>.1&&peak<1,id+' peak '+peakDB)
  assert.ok(joined?edge===0:edge<.004,id+' edge '+db(edge))
  assert.ok(onset<(id==='oath'?45:20),id+' onset '+onset)
  assert.ok(tail>.5,id+' abrupt cut '+tail)
  if(id==='slam'||id==='rend'){
    assert.ok(sustainedMS<=25&&first50DB>-24,id+' impact too late or soft: '+sustainedMS+' ms, '+first50DB+' dBFS')
  }
  // art.js holds motion before the blade strike and collar break.
  if(id==='knell')assert.ok(Math.abs(at*ms-(112+560))<25,id+' peak '+at*ms)
  if(id==='oath')assert.ok(Math.abs(at*ms-(79+627))<35,id+' peak '+at*ms)
  return {id,onsetMS:dec(onset),sustainedMS,peakMS:dec(at*ms),tailMS:dec(tail),first50DB,peakDB,rmsDB,edgeDB:dec(db(edge))}
}

function score(id,src){
  const {data,channels,duration}=src.buffer
  assert.ok(src.loop&&src.loopEnd===duration&&channels===2,id)
  const {peak,peakDB,rmsDB}=levels(data)
  assert.ok(peak<1,id+' peak '+peakDB)
  const jumps=[0,1].map(c=>Math.abs(data[c]-data[data.length-2+c]))
  assert.ok(Math.max(...jumps)<.002,id+' loop step '+jumps)
  return {id,peakDB,rmsDB,loopStepDB:dec(db(Math.max(...jumps)))}
}

// Approximate only the input to the shared dynamics stage. Model equal-power
// mono panning and linear interpolation at nominal pitch. Do not substitute
// this for browser compressor output, integrated LUFS or true peak.
function stress(score,sources){
  const {sampleRate,data}=score.buffer
  const mix=new Float32Array(4*sampleRate*2)
  for(let i=0;i<mix.length;i++)mix[i]=data[i]*score.next.gain.value
  const music=levels(mix)
  for(const src of sources){
    const signal=src.buffer.getChannelData(0),gain=src.next.gain.value
    const pan=(src.next.next.pan.value+1)*Math.PI/4
    const left=Math.cos(pan)*gain,right=Math.sin(pan)*gain
    const speed=src.playbackRate.value
    for(let j=0;j*speed<signal.length;j++){
      const pos=j*speed,i=Math.floor(pos),k=(sampleRate/4+j)*2
      const v=signal[i]+((signal[i+1]??0)-signal[i])*(pos-i)
      assert.ok(k+1<mix.length)
      mix[k]+=v*left
      mix[k+1]+=v*right
    }
  }
  const input=levels(mix)
  assert.ok(input.peak>music.peak&&input.rmsDB>music.rmsDB)
  const ceiling=score.next.next.next.next
  return {musicPeakDB:music.peakDB,inputPeakDB:input.peakDB,inputRmsDB:input.rmsDB,
    sampleBoundDB:dec(db(ceiling.curve.at(-1)*ceiling.next.gain.value))}
}

module.exports={available,decode,cue,score,stress}
