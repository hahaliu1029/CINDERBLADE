// Render actual mesh frames at native scale and measure continuity in pixels.
'use strict'
const fs=require('node:fs'), path=require('node:path')
const code=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../../bronze.js'),'utf8').split("'")[1]
const env={sinf:Math.sin,cosf:Math.cos,powf:Math.pow,atan2f:Math.atan2,expf:Math.exp,acosf:Math.acos}
const r=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(code,'base64')),{env}).exports
const vars=new Float32Array(r.memory.buffer,r.params(),64),out=new Float32Array(r.memory.buffer,r.anchors(),64)
const summary=[]
const W=304,H=282
function audit(tag,clip){
  let last,peak=Array(6).fill(0),peaks=Array(6).fill(0),bounds=1000,white=0,black=1e6,empty=0,change=-1,t=-1,prev
  for(let i=0;i<clip.length;i++){
    const data=clip[i]
    vars.fill(0)
    vars.set(data)
    let ptr=r.render(1)
    const buf=new Uint32Array(r.memory.buffer,ptr,W*H)
    let w=0,d=0,full=0,difference=0
    for(let p=0;p<buf.length;p++){
      const a=buf[p]
      if(prev)difference+=((!!a)!=(!!prev[p]))?1:0
      if(!a)continue
      const l=(a&255)+((a>>8)&255)+((a>>16)&255)
      w+=l>660;d+=l<110;full++
    }
    if(full<1000)empty++
    black=Math.min(black,d)
    white=Math.max(white,w)
    if(prev&&difference>change){change=difference;t=i}
    bounds=Math.min(bounds,out[48],out[49],W-out[50],H-out[51])
    if(last)for(let j=0;j<peak.length;j++){
      const k=j*3,d=Math.hypot(out[k]-last[k],out[k+1]-last[k+1])
      if(d>peak[j]){peak[j]=d;peaks[j]=i}
    }
    last=out.slice();prev=buf.slice()
  }
  console.log(tag,clip.length,'pos and frame',peak.map((p,i)=>p.toFixed(0)+'@'+peaks[i]).join(' '),'border',bounds,'Δ',change+'@'+t,'empty',empty,'black',black,'white',white)
  summary.push({tag,frames:clip.length,peak,peaks,bounds,change,t,empty,black,white})
}
const make=(n,cb)=>Array.from({length:n},(_,i)=>cb(i,i/(n-1)))
const {PI}=Math
for(let w=0;w<3;w++){
  const series=[],label=['sword','bow','axe'][w]
  audit(label+' walk',make(61,(i,t)=>[i/60,.2,t*2,1,.2,w,0,0,0,0,0,0,0,0,0,.2+PI]))
  audit(label+' turn',make(121,(i,t)=>[i/60,t*PI*2,.12,0,0,w,0,0,0,0,0,0,0,0,0,t*PI*2+PI]))
  for(const k of [1,2,3]){
    const ticks=Math.ceil(({0:[.314,.335,.48],1:[.347,.347,.496],2:[.5,.5,.65]})[w][k-1]*60)
    for(let i=0;i<ticks;i++)series.push([series.length/60,.17,0,0,.17,w,k,i/ticks,0,0,0,0,0,0,0,.17+PI])
  }
  audit(label+' combo',series)
  audit(label+' cast',make(25,(i,t)=>[i/60,.17,0,0,.17,w,0,0,0,Math.sin(PI*t),0,0,0,0,0,.17+PI]))
}
audit('whirl',make(121,(i,t)=>[i/60,0,t*3,0,0,0,0,0,0,0,t,0,0,0,0,PI]))
console.log('frames',summary.reduce((n,x)=>n+x.frames,0))
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(summary,null,2))
