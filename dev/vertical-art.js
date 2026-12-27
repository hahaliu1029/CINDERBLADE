// Layout for the portrait gameplay cut. Footage is taken directly from Chrome.
async function createVertical(posterData,captions){
  const w=1080,h=1920,y=423,gameH=868
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  const c=cv.getContext('2d',{alpha:false})
  c.imageSmoothingQuality='high'
  const load=async src=>{const a=new Image();a.src=src;await a.decode();return a}
  const [hero,arena,poster]=await Promise.all([load(TartarusImages['legend-bow']),load(TartarusImages.eclipse),load(posterData)])
  const ink='#0b0406',gold='#ffd882',ivory='#ffeccd',jade='#6dffda'
  function rect(x,y,a,b,col){c.fillStyle=col;c.fillRect(x,y,a,b)}
  function gradient(y,height,stops){
    const f=c.createLinearGradient(0,y,0,y+height)
    for(const [s,a] of stops)f.addColorStop(s,a)
    rect(0,y,w,height,f)
  }
  function text(s,x,y,size,col=ivory,align='center',slant=false,latin=false){
    c.save()
    c.translate(x,y)
    if(slant)c.transform(1,0,-.11,1,0,0)
    c.textAlign=align;c.textBaseline='middle'
    c.font='900 '+size+'px '+(latin?'Georgia, ':'')+'"Songti SC","STSong","Noto Serif CJK SC",serif'
    c.lineJoin='round'
    c.lineWidth=Math.max(5,size*.106)
    c.strokeStyle='#0c0405'
    c.strokeText(s,0,3)
    c.fillStyle=col;c.fillText(s,0,0)
    c.restore()
  }
  function star(x,y,size,col=gold){
    c.save()
    c.translate(x,y)
    c.beginPath();c.moveTo(0,-size)
    for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.lineTo(-size*.24,-size*.24);c.lineTo(0,-size)}
    c.fillStyle=col;c.fill();c.restore()
  }
  function line(y,short=false){
    const f=c.createLinearGradient(0,0,w,0)
    f.addColorStop(0,'#b2591200');f.addColorStop(.22,gold);f.addColorStop(.5,'#e79841');f.addColorStop(.78,gold);f.addColorStop(1,'#b2591200')
    rect(0,y-1.5,1080,3,f)
    if(short)star(540,y,16)
  }
  function sparks(n,time,top){
    for(let i=0;i<n;i++){
      const t=(i*.6833+time*(.3+.012*(i%9)))%1
      const x=i*211.58%1152-30+34*Math.sin(t*3.14+i),py=(top?402:1883)-t*(top?416:557)
      c.save();c.globalAlpha=Math.sin(t*Math.PI)*.9
      c.translate(x,py);c.rotate(.44)
      rect(0,0,2.5+i%4,7+i%11,i%3?'#ff461a':'#ffe665')
      c.restore()
    }
  }
  function score(s,label,x,color,wide=false){
    text(s,x,1432,wide?96:112,color,'center',true,true)
    text(label,x,1531,37,'#ffcc89')
  }
  window.renderVertical=async(a,src)=>{
    const {n,shot,age,kills,combo,seconds,box}=a
    const time=n/60
    rect(0,0,w,h,ink)
    if(shot===8){
      c.drawImage(arena,-1050,0,3200,h)
      rect(0,0,w,h,'#070309b8')
      c.drawImage(poster,47,100,986,1479)
      sparks(58,time,false)
      line(1624,true)
      text('你能快过 44.69 秒吗？',540,1718,74,ivory,'center',true)
      text('开局按 T，选择「挑战演示」',540,1824,40,gold)
    }else{
      const srcImg=await load(src)
      const cropY=hero.height*.097
      c.drawImage(hero,0,cropY,hero.width,hero.width*426/w,0,0,w,426)
      gradient(0,426,[[0,'#06010564'],[.48,'#17050300'],[.76,'#0b020467'],[1,'#050104f9']])
      sparks(48,time,true)
      text('烬狱之刃',61,76,50,gold,'left',true)
      text('实战剪辑',1017,76,35,ivory,'right',true)
      text('60 秒百斩',540,340,112,ivory,'center',true)
      star(212,334,20);star(876,334,20)
      c.save()
      c.beginPath();c.rect(0,y,w,gameH);c.clip()
      const k=srcImg.width/1440
      c.drawImage(srcImg,...box.map(v=>v*k),0,y,w,gameH)
      if(shot!==1&&shot!==3&&shot!==7){
        gradient(y,gameH,[[0,'#100406a1'],[.044,'#0a010200'],[.947,'#04000200'],[1,'#1202047d']])
      }
      c.restore()
      rect(0,y-6,w,7,'#fda52e');rect(0,y+gameH-3,w,6,'#ffc656')
      const bottom=y+gameH
      c.drawImage(arena,-18,bottom,1116,670)
      gradient(bottom,h-bottom,[[0,'#090309eb'],[.45,'#0d0205d7'],[1,'#060305f5']])
      sparks(43,time,false)
      const prog=kills/100
      rect(74,1331,932,10,'#291916');rect(74,1331,932*prog,10,'#ffaf30')
      star(74+932*prog,1336,19)
      score(kills,'击杀',210,gold)
      score(seconds.toFixed(2),'用时（秒）',540,ivory,true)
      score(combo,'连击',873,jade)
      line(1593,true)
      const rise=1-Math.min(1,(age+1)/12)
      text(captions[shot][0],540+rise*rise*94,1695,78,ivory,'center',true)
      text(captions[shot][1],540,1804,45,gold)
    }
    return cv.toDataURL('image/jpeg',.97).split(',')[1]
  }
  return true
}
