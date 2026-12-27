'use strict'
// Render contact prints of the same mesh that runs in Chrome, at 3x.
const fs=require('node:fs'),{execFileSync}=require('node:child_process')
const path=require('node:path')
const [, ,dest,mode='start',scale='2',option='0',custom]=process.argv
const factor=+scale
const code=fs.readFileSync(custom||path.resolve(__dirname,'../../bronze.js'),'utf8').split("'")[1]
const env={sinf:Math.sin,cosf:Math.cos,powf:Math.pow,atan2f:Math.atan2,expf:Math.exp,acosf:Math.acos}
const r=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(code,'base64')),{env}).exports
const data=new Float32Array(r.memory.buffer,r.params(),64)
const out=new Float32Array(r.memory.buffer,r.anchors(),64)
const crop=[232,226,36,29],pi=Math.PI
const W=crop[0]*factor,H=crop[1]*factor
let cols=3,rows=2,len,imgs=[],weapon=+option
function pose(a=.27,move=0,gait=0,w=weapon,action=0,phase=0,dash=0,special=0,ult=0,flinch=0,mv=a,wind=a+pi){
  data.set([.6+gait+phase,a,gait,move,mv,w,action,phase,dash,special,ult,flinch,0,0,0,wind])
  const index=r.render(factor)
  const buf=Buffer.from(r.memory.buffer,index,out[53]*out[54]*4)
  imgs.push(Buffer.from(buf))
}
function adversary(type,a=.22,gait=.14,run=0,skill=1,wind=0,release=0,dash=0,phase=0,elite=0,sample=0,impact=0,leap=0,flight=0,down=0,spring=0){
  data.fill(0)
  data.set([sample+gait,a,gait,run,a,skill,wind,release,dash,impact,phase,elite,3,leap,flight])
  data[20]=type;data[18]=down;data[19]=spring
  const index=r.render(factor)
  const buf=Buffer.from(r.memory.buffer,index,out[53]*out[54]*4)
  imgs.push(Buffer.from(buf))
}
if(mode==='down'){
  cols=4;rows=3
  const [a,skill=0,wind=0,release=0]=JSON.parse(option)
  for(const time of [0,.1,.18,.26,.32,.43,.56,.61,.69,.88,1,1.3])adversary(4,a,.26,0,skill,wind,release,0,1,0,time*.63,0,0,0,time)
}else if(mode==='oath'){
  cols=4;rows=3
  for(const t of [0,.1,.21,.32,.4,.48,.56,.63,.7,.86,1,1.13]){
    adversary(5,+option,.17,0,8,.63,0,0,1,0,t*.78,0,0,0,t)
  }
}else if(mode==='spring'){
  cols=4;rows=3
  for(const p of [0,.09,.17,.29,.4,.5,.6,.71,.84,.89,.96,1]){
    adversary(5,+option,0,0,8,1,p,0,0,0,p*.69,0,0,0,0,p)
  }
}else if(mode==='hound'){
  cols=4;rows=3
  for(const time of [0,.3,.66,.8,.85,.9,.97,1,1.18,1.42,1.61,1.83]){
    const flight=Math.max(0,Math.min(1,1-(1-time)*1.13/.29))
    adversary(5,+option,0,0,7,Math.min(1,time),Math.max(0,time-1),0,0,0,time,0,4*flight*(1-flight),flight)
  }
}else if(mode==='foe'){
  for(const a of [.16,.77,pi*.5,-.77,pi-.33,pi*1.5])adversary(weapon,a)
}else if(mode==='act'){
  cols=4;rows=3
  const [type,skill=1,angle=.18]=JSON.parse(option)
  for(const phase of [0,.26,.53,.79])adversary(type,angle,phase,1)
  for(const phase of [.15,.36,.71,.88])adversary(type,angle,.4,0,skill,phase)
  for(const phase of [0,.36,.65,.86])adversary(type,angle,.6,0,skill,1,phase)
}else if(mode==='one'){
  cols=rows=1;adversary(...JSON.parse(option))
}else if(mode==='start'){
  for(const a of [0,.57,1.57,2.25,3.15,-1.4])pose(a)
}else if(mode==='cycle'){
  cols=4;rows=3
  for(let i=0;i<12;i++)pose(.22,1,i/12)
}else if(mode==='forge'){
  cols=3;rows=2
  for(const on of [0,1]) for(const w of [0,1,2]){
    data[17]=on;data[18]=0
    pose(+option,0,.6,w)
  }
}else if(mode==='arms'){
  cols=3;rows=3
  for(const a of [0,.87,-.52]) for(const w of [0,1,2])pose(a,0,.6,w)
}else if(mode==='scan'){
  cols=4;rows=4
  for(let i=0;i<16;i++)pose(i*pi/8,0,0)
}else if(mode==='triptych'){
  cols=4;rows=3
  for(const w of [0,1,2])for(const f of [0,.18,.33,.52])pose(.12,0,.1,w,1,f)
}else if(mode==='attack'){
  cols=5;rows=3
  for(const n of [1,2,3])for(const f of [0,.15,.28,.4,.56])pose(.19,0,0,weapon,n,f)
}else if(mode==='case'){
  cols=rows=1
  pose(...JSON.parse(option))
}else if(mode==='time'){
  for(const q of [1,1.5,2,2.5,3]){
    const samples=[]
    for(let j=0;j<420;j++){
      data.set([j*.016,j*.05,j*.04,1,j*.05,j%3,1,(j%20)/20,0,0,0,0,0,0,0,j*.05+pi])
      const st=performance.now()
      r.render(q)
      if(j>45)samples.push(performance.now()-st)
    }
    samples.sort((a,b)=>a-b)
    console.log(q,'ms/render',...(samples.filter((_,i)=>[10,185,348].includes(i)).map(t=>t.toFixed(2))),out[52],'tris')
  }
  process.exit()
}
const board=Buffer.alloc(W*cols*H*rows*3)
for(let j=0;j<imgs.length;j++){
  const px=imgs[j],sx=j%cols*W,sy=Math.floor(j/cols)*H
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const a=((y+crop[3]*factor)*304*factor+x+crop[2]*factor)*4,b=((sy+y)*W*cols+sx+x)*3
    for(let ch=0;ch<3;ch++)board[b+ch]=px[a+3]?px[a+ch]:[54,48,62][ch]+Math.round((y/H)*16)
  }
}
execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',W*cols+'x'+H*rows,'-i','pipe:0','-frames:v','1',dest],{input:board})
