// Stage a local release only. No Git or network operations.
// Usage: node dev/release.cjs <new-directory>
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {pipeline}=require('node:stream/promises')
const root=path.resolve(__dirname,'..')
const files=[
  ['烬狱之刃.html','CINDERBLADE.html'],
  ['实战演示.mp4','CINDERBLADE-Trailer.mp4'],
  ['百斩挑战-竖屏.mp4','CINDERBLADE-100.mp4'],
  ['百斩战绩.png','CINDERBLADE-Poster.png'],
  ['LICENSE','LICENSE'],
  ['NOTICE','NOTICE']
]
async function sha(file){
  const hash=createHash('sha256')
  await pipeline(fs.createReadStream(file),hash)
  return hash.digest('hex')
}
async function stage(output,from=root){
  if(!output)throw Error('Choose a new directory, e.g. node dev/release.cjs dist')
  for(const [source] of files){
    const info=fs.lstatSync(path.join(from,source))
    if(!info.isFile()||!info.size)throw Error('Missing or empty '+source)
  }
  const dest=path.resolve(output)
  fs.mkdirSync(dest)
  const manifest=[]
  for(const [file,filename] of files){
    const source=path.join(from,file)
    const target=path.join(dest,filename)
    // Prefer copy-on-write when supported. Changing the next build must
    // never change the staged one. Avoid linking the source inode.
    fs.copyFileSync(source,target,fs.constants.COPYFILE_FICLONE|fs.constants.COPYFILE_EXCL)
    manifest.push(await sha(target)+'  '+filename)
  }
  fs.writeFileSync(path.join(dest,'SHA256SUMS'),manifest.join('\n')+'\n',{flag:'wx'})
  return manifest
}
if(require.main===module)stage(process.argv[2]).then(lines=>console.log(lines.join('\n')))
  .catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={stage,files}
