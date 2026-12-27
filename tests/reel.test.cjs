'use strict'
// Optional local FFmpeg checks. The offline game itself needs neither binary.
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {execFileSync,spawnSync}=require('node:child_process')
const reel=require('../dev/reel.cjs')
const scene=path.resolve(__dirname,'../art/eclipse.webp')
const tmp=fs.existsSync('/private/tmp')?'/private/tmp':require('node:os').tmpdir()
const binaries=['ffprobe','ffmpeg'].every(command=>spawnSync(command,['-version'],{stdio:'ignore'}).status===0)
const supported=binaries&&/ libx264 /.test(execFileSync('ffmpeg',['-v','error','-encoders'],{encoding:'utf8'}))
function check(name,body){
  test(name,{skip:supported?false:'FFmpeg with x264 and ffprobe required'},async t=>{
    const dir=fs.mkdtempSync(path.join(tmp,'tartarus-reel-'))
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
    await body(dir)
  })
}
function ff(args,input){
  return execFileSync('ffmpeg',['-v','error','-filter_threads','1','-threads','1','-i',input?'pipe:0':scene,
    '-threads','1',...args,'pipe:1'],{input,maxBuffer:8*1024*1024})
}
const pngEnd=Buffer.from('0000000049454e44ae426082','hex')
check('sparse reel retains exact frame identities through a whole-second seek, stride, hold and reverse edit',async dir=>{
  const width=144,height=72,fps=60
  const take=reel.create(dir,{width,height,fps})
  try{
    // Tiny animated crops of the in-game arena, all held in memory.
    const seq=ff(['-vf','scale=320:180,loop=88:1:0,crop=144:72:x=mod(n*2\\,176):y=mod(n*3\\,108)',
      '-frames:v','87','-c:v','png','-f','image2pipe'])
    let cursor=0
    for(let i=0;i<87;i++){
      const end=seq.indexOf(pngEnd,cursor)
      assert.ok(end>cursor)
      await take.write(i+(i<47?5:1000),seq.subarray(cursor,end+pngEnd.length))
      cursor=end+pngEnd.length
    }
    const m=await take.close()
    assert.deepEqual(m.ranges,[[5,51],[1047,1086]])
    assert.equal(m.count,87)
    assert.deepEqual(fs.readdirSync(dir).sort(),['reel.json','reel.mp4'])
  }finally{await take.abort()}
  const dim=width*height*3
  // Decode the complete compact strip independently, without the index.
  const full=execFileSync('ffmpeg',['-v','error','-threads','1','-i',path.join(dir,'reel.mp4'),
    '-threads','1','-f','rawvideo','-pix_fmt','yuv444p','pipe:1'],{maxBuffer:dim*88})
  assert.equal(full.length,dim*87)
  const edits=[49,50,51,1047,1047,1048,1066,1068,1070,1070,1086,null,5,6]
  const list=edits.map(frame=>({frame,dir:frame===null?null:dir}))
  let i=0
  for await(const {row,data} of reel.frames(list,{format:'yuv444p',width,height})){
    assert.equal(row,list[i++])
    if(row.dir===null){assert.equal(data,null);continue}
    const j=row.frame-(row.frame>1000?1000:5)
    assert.ok(data.equals(full.subarray(j*dim,(j+1)*dim)),'Wrong source for '+row.frame)
  }
  assert.equal(i,list.length)
  await assert.rejects(reel.frames([{dir,frame:52}]).next(),/Uncaptured frame/)
  await assert.rejects(reel.frames(list,{width:1920}).next(),/dimensions/)
  assert.throws(()=>reel.create(dir),/fresh capture folder/)
})

check('JPEG input, limited 709 master and streaming portrait exports preserve colors without intermediate stills',async dir=>{
  const width=640,height=360
  const jpeg=ff(['-vf','scale=640:360','-frames:v','1','-c:v','mjpeg','-q:v','1','-pix_fmt','yuvj444p','-f','image2pipe'])
  const capture=reel.create(dir,{width,height,fps:60,format:'jpeg'})
  try{
    await capture.write(37,jpeg)
    await assert.rejects(capture.write(37,jpeg),/increase/)
    await capture.write(38,jpeg)
    await capture.close()
  }finally{await capture.abort()}
  const rgb=b=>ff(['-frames:v','1','-f','rawvideo','-pix_fmt','rgb24'],b)
  const original=rgb(jpeg)
  const timeline=[{dir,frame:37},{dir,frame:38}]
  for(const format of ['yuv420p','png','jpeg']){
    let i=0
    for await(const {row,data} of reel.frames(timeline,{format})){
      assert.equal(row,timeline[i++])
      if(format==='yuv420p'){
        assert.equal(data.length,width*height*1.5)
        continue
      }
      const result=rgb(data)
      assert.equal(result.length,original.length)
      let error=0
      for(let j=0;j<result.length;j++)error+=Math.abs(result[j]-original[j])
      assert.ok(error/result.length<6,format+' RGB error '+error/result.length)
    }
    assert.equal(i,timeline.length)
  }
})
check('aborting a take frees staging data and leaves unrelated files intact',async dir=>{
  fs.writeFileSync(path.join(dir,'frames.json'),'[]')
  const capture=reel.create(dir,{width:800,height:450})
  try{
    await assert.rejects(capture.write(0,Buffer.from('bad PNG data')),/PNG/)
    await assert.rejects(capture.write(0,ff(['-vf','scale=128:72','-frames:v','1','-c:v','png','-f','image2pipe'])),/dimensions/)
    await assert.rejects(capture.close(),/No captured frames/)
  }finally{await capture.abort()}
  assert.deepEqual(fs.readdirSync(dir),['frames.json'])
})

test('title refresh can run twice and never mixes partial captions with old title footage',t=>{
  const {refresh,names}=require('../dev/plates.cjs')
  const {feature,beat,fps}=require('../dev/cuts.cjs')
  const root=fs.mkdtempSync(path.join(tmp,'tartarus-plates-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  const stub=(value,interrupt=false,countDelta=0)=>out=>{
    fs.mkdirSync(path.join(out,'slate'))
    for(const file of names){
      if(interrupt&&file.endsWith('mp4'))throw Error('interrupted')
      const count=feature.filter(r=>r[0]==='slate').reduce((n,r)=>n+r[2]*beat,countDelta)
      fs.writeFileSync(path.join(out,file),file.endsWith('json')?JSON.stringify({fps,count,bytes:value.length}):value)
    }
  }
  refresh(root,stub('a'))
  fs.writeFileSync(path.join(root,'slate','mine.txt'),'preserve')
  refresh(root,stub('second'))
  assert.throws(()=>refresh(root,stub('b',true)),/interrupted/)
  assert.throws(()=>refresh(root,stub('c',false,-1)),assert.AssertionError)
  for(const file of names.filter(f=>!f.endsWith('json')))assert.equal(fs.readFileSync(path.join(root,file),'utf8'),'second')
  assert.equal(fs.readFileSync(path.join(root,'slate','mine.txt'),'utf8'),'preserve')
  assert.ok(!fs.readdirSync(root).some(n=>n.startsWith('.plates-')))
})
