'use strict'
const fs=require('node:fs'),path=require('node:path')
const {feature,beat}=require('./cuts.cjs')
const reel=require('./reel.cjs')
module.exports=async function({mode,read,out}){
  await read(fs.readFileSync(path.join(__dirname,'type.js'),'utf8'))
  const asset=async(...args)=>Buffer.from(await read('AshTitles(...'+JSON.stringify(args)+')'),'base64')
  if(mode==='cover'){
    fs.writeFileSync(path.join(out,'cover.png'),await asset('cover',40))
    for(const [i,[,,,image,zh,en]] of feature.entries()){
      if(image)fs.writeFileSync(path.join(out,'caption-'+i+'.png'),await asset('subtitle',image,zh,en))
    }
    for(const [key,num] of [['intro',0],['intro',7],['intro',27],['intro',47],['outro',103]])
      fs.writeFileSync(path.join(out,key+'-'+num+'.png'),await asset(key,num))
    return
  }
  const sink=reel.create(path.join(out,'slate'),{format:'png',crf:10,maxrate:28})
  try{
    for(const [source,start,beats] of feature){
      if(source!=='slate')continue
      for(let k=0;k<beats*beat;k++)
        await sink.write(start+k,await asset(start?'outro':'intro',k))
    }
    console.log('REEL',await sink.close())
  }finally{await sink.abort()}
}
