// Compare samples rendered by the in-page mix with decoded video audio. Pick
// windows near action cues, not the silent head. Skip files kept in other tests.
'use strict'
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')

function alignment(ref,decoded,expected,maxShift=4400){
  let peak=-Infinity,offset
  for(let shift=-maxShift;shift<=maxShift;shift++){
    let xx=0,yy=0,xy=0
    const base=expected+shift
    if(base<0)continue
    for(let i=0;i<ref.length;i+=5){
      const a=ref[i],b=decoded[i+base]||0
      xx+=a*a;yy+=b*b;xy+=a*b
    }
    const r=xy/Math.sqrt(xx*yy)
    if(r>peak){peak=r;offset=shift}
  }
  return {lag:offset,ms:Math.round(100*offset/48)/100,r:Math.round(peak*10000)/10000}
}
async function probe(file,read){
  const data=execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,duration,avg_frame_rate,nb_frames,channels,sample_rate','-of','json',file])
  const {streams:[video,audio]}=JSON.parse(data)
  const [info,points]=await read('[encodeInfo[0],window.clipPoints]')
  assert.ok(info||process.env.CLIP_REALTIME,'Missing export')
  console.log('Encoded',video.avg_frame_rate,video.duration,'s',audio?.codec_name||'muted',info)
  if(process.env.CLIP_REALTIME)return
  assert.ok(Array.isArray(info),'Unexpected fall back to real time: '+info)
  assert.equal(video.codec_name,'h264')
  assert.equal(video.width,1080);assert.equal(video.height,1920)
  assert.equal(video.avg_frame_rate,info[0]+'/1')
  assert.equal(Number(video.nb_frames),info[1])
  if(process.env.CLIP_MUTE){assert.equal(audio,undefined);return}
  assert.equal(audio.codec_name,'aac')
  assert.equal(audio.channels,2)
  assert.equal(audio.duration,video.duration)
  const bytes=execFileSync('ffmpeg',['-v','error','-xerror','-i',file,'-af','pan=mono|c0=c0','-f','f32le','pipe:1'],{maxBuffer:6e6})
  const decoded=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
  const lags=[]
  for(const {id,i,x} of points)lags.push([id,i,alignment(x,decoded,i)])
  console.log('SAMPLE_SYNC',JSON.stringify(lags))
  assert.ok(lags.length>0)
  assert.ok(lags.every(([,,q])=>q.r>.78))
  assert.ok(lags.every(([,,q])=>Math.abs(q.lag)<480),'AAC differs from reference by 10 ms or more')
}
module.exports={alignment,probe}
