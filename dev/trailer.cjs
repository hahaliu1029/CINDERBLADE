// node dev/trailer.cjs <recording directory> [preview]
// Master footage stays in limited-range BT.709. Composite the small lower
// thirds directly instead of storing 3,072 full-size stills on disk.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {feature,beat}=require('./cuts.cjs')
const {frames}=require('./reel.cjs')
const {conform,encode}=require('./post.cjs')
const width=1920,full=width*1080,N=width*196
function caption(filename,upper){
  const layer=execFileSync('ffmpeg',['-v','error','-nostdin','-i',filename,
    '-vf','scale=in_range=full:out_range=limited:out_color_matrix=bt709:flags=area+accurate_rnd,format=yuva420p',
    '-f','rawvideo','pipe:1'],{maxBuffer:N*3})
  assert.equal(layer.length,N*2.5)
  const alpha=layer.subarray(N*1.5),mask=Buffer.alloc(N/4)
  for(let i=0;i<mask.length;i++){
    const j=2*i+Math.floor(2*i/width)*width
    mask[i]=(alpha[j]+alpha[j+1]+alpha[j+width]+alpha[j+width+1]+2)>>2
  }
  return data=>{
    const blend=(src,dst,coverage)=>{
      for(let i=0;i<coverage.length;i++){
        const a=coverage[i]
        if(a===255)data[dst+i]=layer[src+i]
        else if(a)data[dst+i]=Math.round((data[dst+i]*(255-a)+layer[src+i]*a)/255)
      }
    }
    const start=upper?0:full-N
    blend(0,start,alpha)
    blend(N,full+start/4,mask)
    blend(1.25*N,1.25*full+start/4,mask)
  }
}

async function assemble(out,sample){
  const edition=conform(out)
  const overlays=feature.map(([,,,id],i)=>id?caption(path.join(out,'caption-'+i+'.png'),id==='blood'):null)
  const timeline=sample?edition.timeline.filter(r=>r.age===Math.floor(feature[r.shot][2]*beat*.56)):edition.timeline
  const produce=async write=>{
    for await(const {row,data} of frames(timeline,{format:'yuv420p',width,height:1080})){
      // The hold repeats the same buffer, with its caption already drawn.
      // Blend it once to avoid changing opacity over the held frames.
      const [ ,first,,,,,hold=Infinity]=feature[row.shot]
      if(sample||row.age+first<=hold)overlays[row.shot]?.(data)
      await write(data,row)
    }
  }
  if(sample){
    await produce((data,row)=>{
      const file=path.join(out,'try-'+row.shot+'.jpg')
      execFileSync('ffmpeg',['-nostdin','-v','error','-f','rawvideo','-pixel_format','yuv420p',
        '-video_size','1920x1080','-colorspace','bt709','-i','pipe:0','-vf',
        'scale=1280:720:in_color_matrix=bt709:out_color_matrix=bt601:flags=lanczos','-q:v','1','-frames:v','1','-y',file],{input:data})
    })
    console.log('Previewed',timeline.length,'cuts')
  }else await encode(edition,produce)
}
if(require.main===module){
  const dir=process.argv[2]||process.env.SHOTS_DIR
  if(!dir||!fs.existsSync(dir))throw Error('Supply a recording directory')
  assemble(path.resolve(dir),process.argv[3]==='preview').catch(error=>{console.error(error);process.exitCode=1})
}
