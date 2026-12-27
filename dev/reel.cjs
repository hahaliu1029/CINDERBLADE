// Compact intermediate footage for the Chrome director. One frame number is
// one call to advanceVideo, including menus and any intentionally frozen ticks.
// await sink.write(frame, pngOrJpeg) applies back pressure to the capture loop.
// Use try { ...; await sink.close() } finally { await sink.abort() }.
// for await (const {row,data} of frames([{dir,frame},...],{format:'yuv420p'}))
// yields in edit order. Use format 'png' or 'jpeg' for the portrait compositor.
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {spawn,execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')

const pngSignature=Buffer.from('89504e470d0a1a0a','hex')
const trailer={jpeg:Buffer.from('ffd9','hex'),png:Buffer.from('0000000049454e44ae426082','hex')}
const flags='flags=lanczos+accurate_rnd+full_chroma_int'
const tags=['-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709']
const validFrame=n=>Number.isSafeInteger(n)&&n>=0
function geometry({width,height,fps}){
  assert.ok([width,height].every(n=>Number.isInteger(n)&&n>=2&&n%2===0),'Expected even frame dimensions')
  assert.ok(Number.isInteger(fps)&&fps>0&&fps<=240,'Expected integer fps')
}
function imageSize(buf,format){
  assert.ok(Buffer.isBuffer(buf),'Pass a binary screenshot')
  if(format==='png'){
    assert.ok(buf.subarray(0,8).equals(pngSignature),'Expected a PNG screenshot')
    return [buf.readUInt32BE(16),buf.readUInt32BE(20)]
  }
  // Chrome JPEGs have no embedded thumbnail. Locate the Start Of Frame
  // segment even if ICC or comment markers precede the quantization tables.
  assert.equal(buf.readUInt16BE(0),0xffd8,'Expected a JPEG screenshot')
  for(let p=2;p+8<buf.length;){
    if(buf[p++]!==255)break
    while(buf[p]===255)p++
    const marker=buf[p++]
    if(marker>=0xc0&&marker<=0xc3)return [buf.readUInt16BE(p+5),buf.readUInt16BE(p+3)]
    const size=buf.readUInt16BE(p)
    if(size<2||marker===0xda)break
    p+=size
  }
  throw Error('JPEG has no frame header')
}
function run(args,write){
  const child=spawn('ffmpeg',['-hide_banner','-loglevel','error','-xerror','-nostdin','-filter_threads','1',
    '-threads','2',...args],{stdio:write?['pipe','ignore','pipe']:['ignore','pipe','pipe']})
  let error,stderr=''
  child.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-2400)})
  child.on('error',e=>{error=e})
  child.stdin?.on('error',e=>{error??=e})
  const stopped=new Promise(resolve=>child.once('close',(code,signal)=>resolve({code,signal})))
  return {
    child,
    async verify(){
      const {code,signal}=await stopped
      if(error||code!==0)throw Error('ffmpeg '+(signal||code)+': '+(stderr.trim()||error?.message))
    },
    async stop(){
      if(child.exitCode===null&&!child.signalCode)child.kill('SIGKILL')
      await stopped
    }
  }
}

function create(dir,{width=1920,height=1080,fps=60,format='png',crf=12,maxrate=26}={}){
  geometry({width,height,fps})
  assert.ok(['png','jpeg'].includes(format),'Expected png or jpeg')
  assert.ok(Number.isFinite(crf)&&crf>=0&&crf<=51)
  assert.ok(Number.isInteger(maxrate)&&maxrate>0,'maxrate is in megabits per second')
  const video=path.resolve(dir,'reel.mp4'),index=path.resolve(dir,'reel.json')
  fs.mkdirSync(dir,{recursive:true})
  assert.ok(!fs.existsSync(video)&&!fs.existsSync(index),'Use a fresh capture folder')
  const scratch=fs.mkdtempSync(path.resolve(dir,'.reel-'))
  const part=path.join(scratch,'capture.mp4')
  // JPEG carries a full-range 601 matrix. PNG carries RGB. Convert exactly
  // once into the limited-range 709 working space, keeping chroma at 4:4:4.
  const input=format==='jpeg'?'in_color_matrix=bt601:':''
  const filter='scale='+input+'in_range=full:out_range=limited:out_color_matrix=bt709:'+flags+',format=yuv444p,setsar=1'
  const proc=run(['-f','image2pipe','-framerate',String(fps),'-vcodec',format==='jpeg'?'mjpeg':'png','-i','pipe:0',
    '-an','-vf',filter,'-c:v','libx264','-preset','fast','-crf',String(crf),'-threads','2','-g',String(fps),
    '-maxrate',maxrate+'M','-bufsize',maxrate+'M',...tags,part],true)
  const ranges=[]
  const inputPipe=proc.child.stdin
  let count=0,closed=false,busy=false
  return {
    async write(frame,buf){
      assert.ok(!closed&&!busy,'Await each write and close the reel once')
      const last=ranges.at(-1)
      assert.ok(validFrame(frame)&&(!last||last[1]<frame),'Capture frame numbers must increase')
      assert.deepEqual(imageSize(buf,format),[width,height],'Screenshot dimensions changed at '+frame)
      busy=true
      try{
        await new Promise((resolve,reject)=>inputPipe.write(buf,e=>e?reject(e):resolve()))
        if(last&&frame===last[1]+1)last[1]=frame
        else ranges.push([frame,frame])
        count++
      }finally{busy=false}
    },
    async close(){
      assert.ok(!closed&&!busy,'Cannot close an inactive or busy reel')
      assert.ok(count,'No captured frames')
      closed=true
      try{
        inputPipe.end()
        await proc.verify()
        const {streams:[s]}=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0',
          '-show_entries','stream=width,height,nb_frames,pix_fmt,color_range,color_space,r_frame_rate','-of','json',part]))
        assert.deepEqual([s.width,s.height,+s.nb_frames,s.pix_fmt,s.color_range,s.color_space,s.r_frame_rate],
          [width,height,count,'yuv444p','tv','bt709',fps+'/1'],'Intermediate frame count, size, frame rate or color mismatch')
        const meta={version:1,width,height,fps,count,ranges,bytes:fs.statSync(part).size}
        // Publish without overwriting existing takes or duplicating video data.
        fs.linkSync(part,video)
        try{fs.writeFileSync(index,JSON.stringify(meta)+'\n',{flag:'wx'})}
        catch(e){fs.unlinkSync(video);throw e}
        return meta
      }finally{fs.rmSync(scratch,{recursive:true,force:true})}
    },
    async abort(){
      if(closed)return
      closed=true
      await proc.stop()
      fs.rmSync(scratch,{recursive:true,force:true})
    }
  }
}

// Map sparse capture numbers to successive encoded frames before starting a
// decode. This also fails early on a missing frame rather than shifting sound.
function plan(timeline,{width,height}={}){
  const sources=new Map()
  const groups=[]
  for(const row of timeline){
    const {dir,frame}=row
    if(dir===null){groups.push({row});continue}
    if(!sources.has(dir)){
      const src=JSON.parse(fs.readFileSync(path.resolve(dir,'reel.json')))
      geometry(src)
      width??=src.width
      height??=src.height
      assert.deepEqual([src.version,src.width,src.height],[1,width,height],'Inconsistent reel dimensions')
      src.video=path.resolve(dir,'reel.mp4')
      assert.equal(fs.statSync(src.video).size,src.bytes,'Truncated recording')
      const slots=new Map()
      for(const [a,b] of src.ranges){
        assert.ok(validFrame(a)&&validFrame(b)&&a<=b&&b-a<src.count,'Invalid capture interval')
        for(let f=a;f<=b;f++)slots.set(f,slots.size)
      }
      assert.equal(slots.size,src.count,'Invalid frame count')
      sources.set(dir,{...src,slots})
    }
    const src=sources.get(dir),slot=src.slots.get(frame)
    assert.ok(slot!==undefined,'Uncaptured frame '+frame+' in '+dir)
    const g=groups.at(-1),gap=slot-g?.last
    if(g?.src===src&&gap===0)g.rows.at(-1).push(row) // freeze
    else if(g?.src===src&&gap>0&&gap<=4&&(!g.step||gap===g.step)){
      g.rows.push([row])
      g.last=slot
      g.step=gap
    }else groups.push({src,first:slot,last:slot,rows:[[row]]})
  }
  return groups
}

// image2pipe may split a marker across chunks. Retain just its short suffix,
// keeping everything else as slices until a complete frame can be delivered.
async function* packets(stream,type,bytes){
  const end=trailer[type]
  let list=[],carry=Buffer.alloc(0),size=0
  for await(let chunk of stream){
    if(carry.length){chunk=Buffer.concat([carry,chunk]);carry=Buffer.alloc(0)}
    while(chunk.length){
      const i=end?chunk.indexOf(end):-1
      const full=end?i>=0:size+chunk.length>=bytes
      const take=end?(full?i+end.length:Math.max(0,chunk.length-end.length+1)):Math.min(bytes-size,chunk.length)
      if(take){list.push(chunk.subarray(0,take));size+=take}
      chunk=chunk.subarray(take)
      if(full){
        yield list.length===1?list[0]:Buffer.concat(list,size)
        list=[];size=0
      }else if(end){carry=chunk;break}
    }
  }
  assert.ok(!size&&!carry.length,'Incomplete decoded frame')
}

async function* frames(timeline,{format='yuv420p',width,height}={}){
  const raw=format==='yuv420p'||format==='yuv444p'
  assert.ok(raw||format==='jpeg'||format==='png','Unknown output format')
  for(const {src,row,first,rows,step=1} of plan(timeline,{width,height})){
    if(!src){yield {row,data:null};continue}
    // Seek to a whole second and trim by frame number. No rounding fractional
    // timestamps at 60 Hz. A constant stride permits exact 60 -> 30 edits.
    const second=Math.floor(first/src.fps)
    const filters=['trim=start_frame='+(first-second*src.fps)]
    if(step>1)filters.push('select=not(mod(n\\,'+step+'))')
    const convert='scale=in_range=limited:in_color_matrix=bt709:'+flags
    if(raw)filters.push(convert+':out_range=limited:out_color_matrix=bt709','format='+format)
    if(format==='jpeg')filters.push(convert+':out_range=full:out_color_matrix=bt601','format=yuvj444p')
    if(format==='png')filters.push(convert+':out_range=full','format=rgb24')
    const codec=raw?['-c:v','rawvideo','-f','rawvideo']:
      format==='png'?['-c:v','png','-compression_level','2','-f','image2pipe']:
        ['-c:v','mjpeg','-q:v','1','-f','image2pipe']
    const proc=run(['-ss',String(second),'-i',src.video,'-an','-vf',filters.join(','),
      '-frames:v',String(rows.length),'-fps_mode','passthrough','-threads','1',...codec,'pipe:1'],false)
    let i=0
    try{
      const bytes=src.width*src.height*(format==='yuv420p'?1.5:3)
      for await(const data of packets(proc.child.stdout,format,bytes)){
        for(const entry of rows[i++])yield {row:entry,data}
      }
      await proc.verify()
      assert.equal(i,rows.length,'Unexpected end of reel')
    }finally{await proc.stop()}
  }
}
module.exports={create,frames}
