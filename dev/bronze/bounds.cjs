// Sweep steps and actions through a complete turn. The atlas has a strict
// gutter; a protruding horn or blade can otherwise leak into a nearby tile.
const fs=require('node:fs'),path=require('node:path')
const bytes=Buffer.from(fs.readFileSync(process.argv[2]||path.join(__dirname,'../../bronze.js'),'utf8').split("'")[1],'base64')
const r=new WebAssembly.Instance(new WebAssembly.Module(bytes),{env:{sinf:Math.sin,cosf:Math.cos,powf:Math.pow,atan2f:Math.atan2,expf:Math.exp,acosf:Math.acos}}).exports
const p=new Float32Array(r.memory.buffer,r.params(),64),j=new Float32Array(r.memory.buffer,r.anchors(),64)
const actions=[[1],[1],[4],[2,3],[1,2,3,9,10],[6,7,8,3],[5],[0],[7],[0]]
const report=[]
for(const type of (process.argv[3]?process.argv[3].split(',').map(Number):actions.map((_,i)=>i))){
  let worst=1000,edge=[],tri=0,risk=0,n=0
  let walk=0
  function pass(args){
    p.fill(0);p.set(args);p[20]=type
    if(type===0&&process.env.FORGED)p[17]=1
    r.begin()
    const count=r.queue(0,0)
    if(count<1||!j.slice(0,18).every(Number.isFinite))throw Error('bad vertices '+args)
    tri=Math.max(tri,count/3)
    let sides=[j[48],j[49],607-j[50],563-j[51]].map(x=>x/2)
    if(Math.min(...sides)<=3)risk++
    if(Math.min(...sides)<worst){
      worst=Math.min(...sides)
      edge=[sides,args.map(x=>+x.toFixed(2))]
    }
    n++
  }
  const directions=Number(process.argv[4])||20
  for(let i=0;i<directions;i++){
    const a=i/directions*Math.PI*2
    if(type===0){
      for(const w of [0,1,2])for(let k=0;k<19;k++){
        const t=k/18
        pass([t,a,t,1,a,w,0,0,0,0,0,0,0,0,0,a+Math.PI])
        for(const swing of [1,2,3])pass([t,a,t,0,a,w,swing,t,0,0,0,0,0,0,0,a+Math.PI])
        pass([t,a,t,0,a,w,0,0,0,Math.sin(Math.PI*t),0,0,0,0,0,a+Math.PI])
        pass([t,a,t,1,a,w,0,0,1,0,0,0,0,0,0,a+Math.PI])
      }
    }else{
      for(let k=0;k<=12;k++){
        const t=k/12
        pass([t,a,t,1,a,0,0,0,0,0,0,0,0])
        pass([t,a,t,.8,a,3,0,0,1,0,1,1,3])
        for(const m of actions[type]){
          if(type===5){
            pass([.78*t,a,.47,0,a,m,.81,0,0,0,1,0,3,0,0,0,0,0,t*1.22])
            if(m===7||m===8)pass([t,a,.47,0,a,m,1,t,0,0,0,0,3,0,m===7?1:0,0,0,0,0,t])
          }
          if(type===4)for(const w of [.73,1]){
            pass([.81*t,a,t,0,a,m,w,0,m===3?1:0,0,1,0,4,0,0,0,0,0,t*1.44])
          }
          const leap=m===7&&t>.72?Math.sin((t-.72)/.28*Math.PI):0
          pass([t,a,t,0,a,m,t,0,0,0,1,1,3,leap,m===7?Math.max(0,(t-.72)/.28):0])
          pass([t,a,t,0,a,m,1,t,0,0,0,1,0,0,m===7?1:0])
        }
      }
    }
  }
  report.push({type,tri,n,worst,risk,edge})
  console.log(type,tri+' tri',n+' poses',risk+' close','gutter',worst,JSON.stringify(edge))
}
