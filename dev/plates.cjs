// Build the entire set in isolation. The gameplay reels are not part of
// the swap. An interrupted Chrome capture leaves the previous titles usable.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {feature,beat,fps}=require('./cuts.cjs')
const names=['cover.png','intro-0.png','intro-7.png','intro-27.png','intro-47.png','outro-103.png',
  ...feature.flatMap((row,i)=>row[3]?['caption-'+i+'.png']:[]),'slate/reel.mp4','slate/reel.json']
function exists(file){
  return fs.lstatSync(file,{throwIfNoEntry:false})
}
function refresh(out,render){
  const slate=path.join(out,'slate')
  if(exists(slate))assert.ok(exists(slate).isDirectory(),'Expected a local slate directory')
  const scratch=fs.mkdtempSync(path.join(out,'.plates-'))
  const backup=path.join(scratch,'previous')
  let retain=false
  try{
    render(scratch)
    for(const name of names){
      const s=fs.lstatSync(path.join(scratch,name))
      assert.ok(s.isFile()&&s.size>0,'Missing plate '+name)
      const prior=exists(path.join(out,name))
      if(prior)assert.ok(prior.isFile(),'Unexpected entry '+name)
    }
    const m=JSON.parse(fs.readFileSync(path.join(scratch,'slate/reel.json'),'utf8'))
    const expected=feature.filter(row=>row[0]==='slate').reduce((n,row)=>n+row[2]*beat,0)
    assert.deepEqual([m.fps,m.count,m.bytes],[fps,expected,fs.statSync(path.join(scratch,'slate/reel.mp4')).size])
    fs.mkdirSync(path.join(backup,'slate'),{recursive:true})
    fs.mkdirSync(slate,{recursive:true})
    const saved=[],installed=[]
    try{
      for(const name of names){
        const target=path.join(out,name)
        if(exists(target)){
          fs.renameSync(target,path.join(backup,name))
          saved.push(name)
        }
        fs.renameSync(path.join(scratch,name),target)
        installed.push(name)
      }
    }catch(e){
      retain=true
      for(const name of installed.reverse())fs.renameSync(path.join(out,name),path.join(scratch,name))
      for(const name of saved)fs.renameSync(path.join(backup,name),path.join(out,name))
      retain=false
      throw e
    }
  }finally{
    if(retain)console.error('Title recovery directory:',scratch)
    else fs.rmSync(scratch,{recursive:true,force:true})
  }
}
module.exports={refresh,names}
