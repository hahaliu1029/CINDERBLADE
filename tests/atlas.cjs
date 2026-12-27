'use strict'
const fs=require('node:fs'),path=require('node:path')
module.exports=async function({read,call,out}){
  await read(fs.readFileSync(path.join(__dirname,'..','bronze-gl.js'),'utf8'))
  const obs=await read(`(()=>{
    const rig=window.testRig=new BronzeHero()
    const atlas=window.atlas=new BronzeAtlas(rig.core)
    const gl=atlas.gl
    document.getElementById('game').hidden=true
    const canvas=window.grid=document.body.appendChild(document.createElement('canvas'))
    canvas.style.cssText='width:100vw;height:100vh;position:absolute;inset:0;z-index:100;display:block'
    canvas.width=1440;canvas.height=810
    window.print=(t,n,q,direct=false,type=0)=>{
      const c=canvas.getContext('2d',{alpha:false})
      c.fillStyle='#382f3c'
      c.fillRect(0,0,1440,810)
      const data=rig.controls
      const cols=n<=4?n:Math.ceil(n/3)
      if(!direct)atlas.begin(n,q)
      const local=(i,cb)=>{
        const w=n<=4?380:1430/cols,h=n<=4?280:265,x=w/2+(i%cols)*w,y=195+Math.floor(i/cols)*h
        c.save();c.translate(x,y)
        if(n>12)c.scale(.79,.79)
        cb(c);c.restore()
      }
      for(let i=0;i<n;i++){
        const a=.14+i*.524+t
        data.set([t+.74,a,t*2.5,.36,a,i%3,1,t%1,0,0,0,0,0,0,0,a+Math.PI,0,0,0,0,type])
        if(direct){
          rig.core.render(q)
          const p=rig.core.resolve()
          rig.drawing.width=152*q;rig.drawing.height=Math.floor(141*q)
          const data=new ImageData(new Uint8ClampedArray(rig.core.memory.buffer,p,rig.drawing.width*rig.drawing.height*4),rig.drawing.width,rig.drawing.height)
          rig.ctx.putImageData(data,0,0)
          rig.castContext.putImageData(rig.umbra,0,0)
          local(i,c=>{rig.shadow(c,0,0,1,1);rig.draw(c,0,0,1,1)})
        }else if(!atlas.submit(i))throw Error('overflow '+n)
      }
      if(!direct){
        atlas.finish()
        for(let i=0;i<n;i++)local(i,c=>{
          c.save();c.globalAlpha=.39;atlas.shadow(c,i);c.restore()
          atlas.draw(c,i)
        })
      }
    }
    print(0,12,2)
    return {max:atlas.max,err:gl.getError(),v:atlas.count,size:[atlas.board.width,atlas.board.height]}
  })()`)
  console.log('atlas',JSON.stringify(obs))
  for(const [name,cmd] of [['accelerated','print(0,12,2)'],['software','print(0,12,2,true)'],['sheet','print(.28,9,2)']]){
    const data=await read(cmd+';'+(name==='sheet'?'atlas.board':'grid')+'.toDataURL("image/png").split(",")[1]')
    fs.writeFileSync(path.join(out,'atlas-'+name+'.png'),Buffer.from(data,'base64'))
  }
  if(process.argv[4]==='visual')return
  // Suspend the main game behind the contact print.
  await read("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}))")
  for(const [units,q]of [[1,2],[6,2],[9,2],[12,2],[15,1.5],[9,3]]){
    const values=await read(`(async ()=>{
      const ms=[],frames=[]
      const end=performance.now()+2200
      let last=0,t
      while(performance.now()<end){
        await new Promise(r=>requestAnimationFrame(r))
        t=performance.now()
        if(last)frames.push(t-last)
        last=t
        print((t/2000)%6.28,${units},${q})
        ms.push(performance.now()-t)
      }
      const st=a=>{
        a.sort((x,y)=>x-y)
        return [a.length,a.reduce((s,x)=>s+x,0)/a.length,a[Math.floor(a.length*.5)],a[Math.floor(a.length*.95)]].map(x=>Number(x?.toFixed(2)))
      }
      return {count:${units},ss:${q},total:st(frames),js:st(ms),error:atlas.gl.getError()}
    })()`)
    console.log(values)
  }
}
