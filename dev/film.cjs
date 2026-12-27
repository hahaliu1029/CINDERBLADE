// Local build of the two game films. See dev/验证与录制.md for usage.
// Record once. Then iterate on captions, grading and the two edits.
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const {ranges}=require('./cuts.cjs')
const root=path.resolve(__dirname,'..')
const [mode,dir]=process.argv.slice(2)
const valid=['record','plates','preview','export','web','verify']
if(!valid.includes(mode)||!dir)throw Error('node dev/film.cjs '+valid.join('|')+' <recording-directory>')
const out=path.resolve(dir)
const absolute=name=>path.join(root,name)
const run=(bin,args,env={})=>execFileSync(bin,args,{cwd:root,stdio:'inherit',
  env:{...process.env,SHOTS_DIR:out,TEST_LANG:'zh',...env}})
const node=(...args)=>run(process.execPath,args)
const chrome=(name,key,...args)=>run(process.execPath,
  ['tests/chrome.cjs',name,'烬狱之刃.html',...(key?[key]:[]),...args],
  name==='demo'?{REEL_DIR:path.join(out,key)}:{})
const main='实战演示.mp4',portrait='百斩挑战-竖屏.mp4',web='watch/intro.mp4'
if(mode==='record'){
  fs.mkdirSync(out) // do not overwrite an existing set of rushes
  node('build.cjs')
  for(const key of ['sword','guard','axe','bow']){
    chrome('foley',key)
    chrome('demo',key,ranges(key))
  }
}
if(!fs.statSync(out).isDirectory())throw Error('Expected a recording directory')
if(mode==='record'||mode==='plates'){
  require('./plates.cjs').refresh(out,staging=>{
    for(const name of ['cover','slate']){
      run(process.execPath,['tests/chrome.cjs',name,'烬狱之刃.html'],{SHOTS_DIR:staging})
    }
  })
}
if(mode==='preview'){
  node('dev/trailer.cjs',out,'preview')
  chrome('portrait-sample')
}
if(mode==='export'){
  node('dev/trailer.cjs',out)
  chrome('portrait')
  node('dev/check-film.cjs',main,portrait)
  fs.copyFileSync(path.join(out,'tartarus-100.png'),absolute('百斩战绩.png'))
}
if(mode==='web'){
  const scratch=fs.mkdtempSync(absolute('.film-'))
  try{
    const part=path.join(scratch,'web.mp4')
    run('ffmpeg',['-v','error','-nostdin','-threads','3','-i',main,'-vf',
      'fps=30,scale=1280:720:flags=lanczos+accurate_rnd+full_chroma_int,setsar=1',
      '-c:v','libx264','-threads','3','-preset','slow','-crf','22','-maxrate','3M',
      '-bufsize','5M','-g','60','-c:a','aac','-b:a','160k','-movflags','+faststart',
      '-metadata','title=CINDERBLADE | 烬狱之刃 · Trailer','-map_metadata','-1',part])
    node('dev/check-film.cjs',part)
    fs.renameSync(part,absolute(web))
    node('dev/captions.cjs')
  }finally{fs.rmSync(scratch,{recursive:true,force:true})}
}
if(mode==='verify')node('dev/check-film.cjs',main,portrait,web)
