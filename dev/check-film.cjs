// Diagnose cuts and single-frame luma spikes without dumping raw stills.
// Run the print through ffmpeg once. A high delta marks frames for human
// review, including intended hit stops, UI changes and comic cut-ins.
'use strict'
const path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync,spawn}=require('node:child_process')
const {feature,portrait,beat,fps}=require('./cuts.cjs')
const fs=require('node:fs')
const dec=n=>Number(n.toFixed(3))
async function inspect(file,portraitMode){
  const probe=args=>JSON.parse(execFileSync('ffprobe',['-v','error',...args,'-of','json',file],{maxBuffer:4*1024*1024}))
  const {streams:[v,a]}=probe(['-show_streams'])
  const ticks=probe(['-select_streams','v:0','-show_entries','packet=pts']).packets.map(p=>p.pts).sort((x,y)=>x-y)
  const [x,y]=portraitMode?[1080,1920]:[1920,1080],hz=Number(v.r_frame_rate.split('/')[0])/Number(v.r_frame_rate.split('/')[1])
  assert.deepEqual([v.codec_name,v.pix_fmt,v.color_space,v.color_range,a.codec_name,a.channels],['h264','yuv420p','bt709','tv','aac',2])
  assert.equal(v.width*y,v.height*x)
  assert.ok(hz===60||hz===30)
  const cuts=[],edits=portraitMode?portrait:feature
  let count=0
  for(const row of edits){cuts.push(count);count+=row[portraitMode?1:2]*beat*hz/fps}
  assert.equal(ticks.length,count)
  const [num,den]=v.time_base.split('/').map(Number)
  ticks.forEach((p,i)=>assert.equal(p*num*hz,i*den,'Unexpected timestamp at '+i))
  for(const s of [v,a]){
    assert.equal(Number(s.start_time),0)
    assert.ok(Math.abs(s.duration-count/hz)<.002,'Stream length mismatch '+s.duration)
  }
  const w=x/6,h=y/6,n=w*h
  const child=spawn('ffmpeg',['-nostdin','-hide_banner','-xerror','-threads','3','-filter_complex_threads','1',
    '-i',file,'-filter_complex','[0:v]scale='+w+':'+h+':flags=area,format=gray[v];[0:a]ebur128=peak=true[a]',
    '-map','[v]','-fps_mode','passthrough','-threads','1','-f','rawvideo','pipe:1','-map','[a]','-f','null','-'],
    {stdio:['ignore','pipe','pipe']})
  const exit=new Promise((ok,err)=>{child.on('close',ok);child.on('error',err)})
  let tail=''
  child.stderr.on('data',b=>{tail=(tail+b.toString()).slice(-2400)})
  const rows=[]
  let data=Buffer.alloc(n),last,prev,bytes=0
  for await (const buf of child.stdout){
    let i=0
    while(i<buf.length){
      const j=Math.min(buf.length-i,n-bytes)
      buf.copy(data,bytes,i,i+j)
      bytes+=j;i+=j
      if(bytes!==n)continue
      let sum=0,motion=0,again=0
      const f=rows.length
      for(let k=0;k<n;k++){
        sum+=data[k]
        if(last)motion+=Math.abs(data[k]-last[k])
        if(prev)again+=Math.abs(data[k]-prev[k])
      }
      rows.push({f,lum:dec(sum/n),step:dec(motion/n),two:dec(again/n)})
      const spare=prev
      prev=last;last=data;data=spare||Buffer.alloc(n)
      bytes=0
    }
  }
  assert.equal(await exit,0,tail.slice(-200))
  assert.equal(bytes,0)
  assert.equal(rows.length,count)
  const relative=rows.slice(1,-1).map((row,i)=>{
    const next=rows[i+2]
    return {...row,jump:dec(Math.abs(row.lum-rows[i].lum)),
      isolated:dec(Math.min(row.step,next.step)-next.two)}
  }).filter(row=>!cuts.includes(row.f)&&!cuts.includes(row.f+1))
  const top=(key,n)=>relative.slice().sort((a,b)=>b[key]-a[key]).slice(0,n).map(r=>[r.f,r[key]])
  const indices=key=>relative.filter(key).map(r=>r.f)
  const summary=tail.slice(tail.lastIndexOf('Summary:'))
  const report={file:path.basename(file),sizeMiB:dec(fs.statSync(file).size/1048576),
    width:v.width,height:v.height,hz,count,duration:count/hz,cuts,
    LUFS:Number(summary.match(/I:\s*(-?\d+(?:\.\d+)?)/)?.[1]),dBTP:Number(summary.match(/Peak:\s*(-?\d+(?:\.\d+)?)/)?.[1]),
    lumaChanges:top('jump',10),singleFrameSpikes:top('isolated',8),strongestMotion:top('step',8),
    blackFrames:indices(r=>r.lum<1&&r.f<count-hz/2),identicalFrames:indices(r=>r.step===0)}
  assert.ok(Number.isFinite(report.LUFS)&&report.dBTP<0)
  console.log(JSON.stringify(report))
}
async function run(){
  const files=process.argv.slice(2)
  if(!files.length)files.push('实战演示.mp4','百斩挑战-竖屏.mp4')
  for(const file of files)await inspect(file,/竖屏|[\-_]100\.mp4$/i.test(file))
}
run().catch(e=>{console.error(e);process.exitCode=1})
