// Shared, frame-accurate picture and sound conform for both trailers.
// The recording, menu clock, game events and offline audio all run at 60 Hz.
'use strict'
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const {spawn,execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const {feature,portrait,beat,samples,fps}=require('./cuts.cjs')
const root=path.join(__dirname,'..')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const stride=samples*4 // s16le, two channels

function conform(out,vertical=false){
  const edit=vertical?portrait.map(([first,beats])=>['bow',first,beats]):feature
  const takes=new Set(edit.map(x=>x[0]).filter(key=>key!=='slate'))
  const log={},pcm={}
  for(const key of takes){
    const dir=path.join(out,key)
    const recorded=read(path.join(dir,'frames.json'))
    const audio=read(path.join(out,'tartarus-'+key+'-plan.json'))
    // Only the number of currently live audio sources can be different.
    assert.equal(read(path.join(dir,'reel.json')).fps,fps)
    assert.ok(audio.length>=recorded.length)
    for(const [i,row] of recorded.entries()){
      assert.ok(row.length===audio[i].length&&row.every((v,k)=>k===4||v===audio[i][k]),key+' diverged at frame '+i)
    }
    pcm[key]=fs.readFileSync(path.join(out,'tartarus-'+key+'-foley.pcm'))
    assert.equal(pcm[key].length,audio.length*stride)
    log[key]=audio
  }
  const timeline=[],foley=[]
  for(const [shot,[key,first,beats,,,,hold=Infinity]] of edit.entries()){
    const poster=vertical&&shot===edit.length-1
    const dir=poster?null:path.join(out,key)
    const count=beats*beat,buf=Buffer.alloc(count*stride)
    // A captured frame numbered i represents the state AFTER tick i+1.
    // Title plates leave room for the score. Close only discontinuous cuts.
    if(pcm[key]){
      const prev=edit[shot-1],next=edit[shot+1]
      const head=prev?.[0]===key&&prev[1]+prev[2]*beat===first
      const tail=next?.[0]===key&&first+count===next[1]
      const start=(first+1)*stride
      assert.ok(start<pcm[key].length&&(poster||start+buf.length<=pcm[key].length))
      pcm[key].copy(buf,0,start,start+buf.length)
      const last=Math.min(buf.length,pcm[key].length-start,(hold+1-first)*stride)/4-1
      buf.fill(0,(last+1)*4)
      for(let i=0;i<=last;i++){
        const gain=Math.min(1,head?1:i/480,tail?1:(last-i)/672)
        if(gain<1)for(const j of [4*i,4*i+2])buf.writeInt16LE(Math.round(buf.readInt16LE(j)*gain),j)
      }
    }
    foley.push(buf)
    for(let age=0;age<count;age++)timeline.push({shot,key,frame:Math.min(hold,first+age),age,dir,n:timeline.length})
  }
  return {timeline,log,audio:Buffer.concat(foley),vertical}
}

// The two title cards borrow the game's own blade, rumble and menu chime.
// Decode from the shipped bank. Keep gameplay audio on the simulation clock.
function titles(dir,bank,timeline,audio){
  const decoded=new Map()
  function cue(index,id,delay,level,pan=0,speed=1){
    const [offset,length,track='effects']=bank.clips[id]
    if(!decoded.has(track)){
      const file=path.join(dir,track+'.mp3')
      fs.writeFileSync(file,Buffer.from(bank[track],'base64'))
      const result=execFileSync('ffmpeg',['-v','error','-nostdin','-i',file,'-ar','48000','-ac','1','-f','s16le','pipe:1'],
        {maxBuffer:bank.lengths[track]*2+1000})
      assert.equal(result.length,bank.lengths[track]*2)
      decoded.set(track,result)
    }
    const src=decoded.get(track)
    const first=timeline.find(r=>r.shot===index).n*samples+Math.round(delay*48000)
    const count=Math.min(Math.floor((length-1)/speed),feature[index][2]*beat*samples-Math.round(delay*48000))
    for(let i=0;i<count;i++){
      const at=i*speed,j=offset+Math.floor(at),f=at%1
      const signal=src.readInt16LE(2*j)*(1-f)+src.readInt16LE(2*j+2)*f
      const gain=level*Math.min(1,i/144,(count-1-i)/2650)
      for(const side of [0,1]){
        const pos=(first+i)*4+side*2
        const add=signal*gain*Math.sqrt(.5+(side-.5)*pan)
        audio.writeInt16LE(Math.min(32767,Math.max(-32768,Math.round(audio.readInt16LE(pos)+add))),pos)
      }
    }
  }
  const intro=feature.findIndex(x=>x[0]==='slate'),outro=feature.length-1
  cue(intro,'slash3',0,.76,-.12,1.17)
  cue(intro,'ultimate',.16,.64,.05,.93)
  cue(intro,'boon',.63,.37,.26,1.15)
  cue(outro,'enter',0,.72,0,.91)
  cue(outro,'boon',.49,.46,-.08,.87)
}

function soundtrack(dir,edition){
  const {vertical,audio,timeline}=edition
  const bank=vm.runInNewContext(fs.readFileSync(path.join(root,'audio/bank.js'),'utf8'),{window:{}})
  const music=path.join(dir,'gaoler.mp3'),effects=path.join(dir,'actions.pcm')
  const seconds=timeline.length/fps,offset=vertical?11.2:0
  assert.ok((seconds+offset)*48000<=bank.lengths.gaoler)
  fs.writeFileSync(music,Buffer.from(bank.gaoler,'base64'))
  const mixdown=Buffer.from(audio)
  if(!vertical)titles(dir,bank,timeline,mixdown)
  fs.writeFileSync(effects,mixdown)
  const mix='[2:a]volume=0.84,afade=in:d=0.04[m];[1:a]volume=0.78[e];[e][m]amix=inputs=2:normalize=0:duration=first,'+
    'alimiter=limit=0.811:level=0:latency=1,afade=out:st='+(seconds-1.24)+':d=1.24[a]'
  return {inputs:['-f','s16le','-ar','48000','-ac','2','-i',effects,'-ss',String(offset),'-i',music],mix}
}

async function encode(edition,produce){
  const {vertical,timeline}=edition
  const scratch=fs.mkdtempSync(path.join(root,'.film-'))
  const part=path.join(scratch,'output.mp4')
  const name=vertical?'百斩挑战-竖屏':'实战演示'
  const width=vertical?1080:1920,height=vertical?1920:1080
  const seconds=timeline.length/fps
  let proc,exit
  try{
    const {inputs,mix}=soundtrack(scratch,edition)
    const feed=vertical?['-f','image2pipe','-vcodec','mjpeg']:['-f','rawvideo','-pixel_format','yuv420p',
      '-video_size','1920x1080','-color_range','tv','-colorspace','bt709']
    const convert=vertical?'scale=in_color_matrix=bt601:in_range=full:out_range=limited:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,':''
    const image='[0:v]'+convert+'setsar=1,fade=out:start_frame='+(timeline.length-17)+':nb_frames=16[v]'
    const args=['-nostdin','-loglevel','error','-xerror','-filter_complex_threads','2','-threads','2',...feed,
      '-framerate',String(fps),'-i','pipe:0',...inputs,'-filter_complex',image+';'+mix,
      '-map','[v]','-map','[a]','-c:v','libx264','-profile:v','high','-threads','3','-preset','medium',
      '-crf','16.5','-g',String(fps*2),'-maxrate','27M','-bufsize','36M',
      '-color_range','tv','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
      '-c:a','aac','-b:a','224k','-movflags','+faststart','-metadata','title=CINDERBLADE | 烬狱之刃 · '+name,part]
    proc=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit']})
    let error
    proc.on('error',e=>{error=e})
    proc.stdin.on('error',e=>{error??=e})
    exit=new Promise(resolve=>proc.once('close',code=>resolve(code)))
    let count=0
    await produce(async buf=>{
      if(error)throw error
      await new Promise((resolve,reject)=>proc.stdin.write(buf,e=>e?reject(e):resolve()))
      if(++count%480===0)console.log('Rendered',count,'/',timeline.length)
    })
    assert.equal(count,timeline.length)
    proc.stdin.end()
    assert.equal(await exit,0)
    if(error)throw error
    const {streams:[v,a]}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',part]))
    assert.deepEqual([v.codec_name,v.width,v.height,+v.nb_frames,v.r_frame_rate,v.pix_fmt,v.color_space],
      ['h264',width,height,timeline.length,fps+'/1','yuv420p','bt709'])
    assert.deepEqual([a.codec_name,+a.sample_rate,a.channels],['aac',48000,2])
    assert.ok(Math.abs(+v.duration-seconds)<.001&&Math.abs(+a.duration-seconds)<.002)
    fs.renameSync(part,path.join(root,name+'.mp4'))
    console.log('Finished',name,timeline.length,'frames',seconds,'seconds')
  }finally{
    if(proc&&proc.exitCode===null&&!proc.signalCode)proc.kill('SIGKILL')
    await exit
    fs.rmSync(scratch,{recursive:true,force:true})
  }
}

module.exports={conform,encode,soundtrack}
