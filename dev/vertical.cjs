// Portrait editorial cut of one uninterrupted 100-kill attempt.
// Reframe the actual 16:9 render. No extra runs or fabricated readouts.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {portrait,beat}=require('./cuts.cjs')
const {frames}=require('./reel.cjs')
const {conform,encode}=require('./post.cjs')
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
// The camera uses the game clock, not exported frame numbers. Shots use
// extra handles on both sides so a camera move has no discontinuity at a cut.
function reframe(log,frame,shot){
  const row=log[frame]
  const marker={kills:row[3],combo:row[10],seconds:row[8]}
  if(shot===1||shot===3)return {...marker,box:[208,0,1024,810]}
  if(shot===7)return {...marker,box:[380,0,1008,810]}
  let x=0,y=0,weight=0,crest=0
  for(let i=-28;i<=28;i++){
    const j=Math.max(1,frame+i)
    const r=log[j],w=29-Math.abs(i)
    x+=r[18]*w
    y+=r[19]*w
    weight+=w
    // A sword-shaped cut-in lasts just under 40 frames. Rise far
    // enough to include its lettering, with no switch to a letterboxed view.
    if(r[5]>log[j-1][5])crest=Math.max(crest,smooth((24-i)/21))
    if(log[j-40]&&r[5]>log[j-40][5])crest=Math.max(crest,smooth((25-Math.abs(i))/21))
  }
  const w=687,h=w*868/1080
  const cx=720+13*crest+(.9*x/weight-720)*(.82-crest*.82),cy=395+(.9*y/weight-450)*.43
  const follow=Math.max(114,Math.min(125,cy-276))
  const top=Math.max(0,Math.min(810-h,follow*(1-crest)))
  return {...marker,box:[cx-w/2,top,w,h]}
}

module.exports=async function({mode,read,out}){
  const sample=mode==='portrait-sample',edition=conform(out,true)
  const log=edition.log.bow
  const row=log.find(r=>r[2]==='won')
  assert.ok(row&&row[3]===100&&row[8].toFixed(2)==='44.69'&&row[20]===12731&&row[21]===134,'Recheck the captions for this run')
  const card=path.join(out,'tartarus-100.png')
  const poster=fs.readFileSync(fs.existsSync(card)?card:path.join(__dirname,'..','百斩战绩.png')).toString('base64')
  const src=fs.readFileSync(path.join(__dirname,'vertical-art.js'),'utf8')
  const captions=portrait.map(([, ,...text])=>text)
  await read(src+'\ncreateVertical("data:image/png;base64,'+poster+'",'+JSON.stringify(captions)+')')
  const timeline=sample?edition.timeline.filter(r=>
    r.age===Math.floor(portrait[r.shot][1]*beat*.51)||
    [137,169,1198,2365,2542,2565,2616,2816,3168,3455,3614,3644].includes(r.frame)):edition.timeline
  const render=async write=>{
    for await(const {row,data} of frames(timeline,{format:'jpeg',width:1920,height:1080})){
      const {frame,n,age,shot}=row
      const info={n,age,shot,...(data?reframe(log,frame,shot):{})}
      const result=await read('renderVertical('+JSON.stringify(info)+',"data:image/jpeg;base64,'+(data?.toString('base64')||'')+'")')
      const jpg=Buffer.from(result,'base64')
      if(sample)fs.writeFileSync(path.join(out,'portrait-'+String(n).padStart(4,'0')+'.jpg'),jpg)
      else await write(jpg)
    }
  }
  if(sample)await render()
  else await encode(edition,render)
  console.log('Portrait cut',timeline.length,'frames')
}
