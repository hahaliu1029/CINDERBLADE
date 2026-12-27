'use strict'
const test=require('node:test')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const root=path.join(__dirname,'..')
const text=file=>fs.readFileSync(path.join(root,file),'utf8')

test('the offline release reproducibly embeds all modules and artwork without runtime network or machine paths',()=>{
  let output
  const shim={...fs,writeFileSync:(_,data)=>{output=data}}
  vm.runInNewContext(text('build.cjs'),{__dirname:root,require:id=>id==='node:fs'?shim:require(id),Buffer})
  assert.ok(text('烬狱之刃.html')===output,'Run node build.cjs after changing a game asset or script')
  assert.equal((output.match(/data:image\/webp;base64,/g)||[]).length,fs.readdirSync(path.join(root,'art')).filter(x=>x.endsWith('.webp')).length)
  // Count actual start tags. The string used by the invitation exporter is inline JS.
  const scripts=[...text('index.html').matchAll(/<script src="([^"]+)"><\/script>/g)]
  assert.equal((output.match(/^<script data-game-bundle>$/gm)||[]).length,scripts.length+2)
  for(const [,script] of scripts)assert.ok(output.includes(text(script).replace(/<\/script/gi,'<\\/script')),script)
  assert.ok(!/(?:src|href)="https?:/.test(output))
  assert.ok(!output.includes('/Users/'))
  assert.ok(output.includes('<meta name="ash-challenge" content="">'))
  assert.ok(output.includes(text('LICENSE')))
  assert.ok(output.includes(text('NOTICE')))
})
test('all local links in both languages, including nested poster links and heading anchors, resolve in the public tree',()=>{
  const files=['','.github','dev','docs'].flatMap(dir=>fs.readdirSync(path.join(root,dir))
    .filter(f=>f.endsWith('.md')).map(f=>path.join(dir,f)))
  const headings=filename=>Array.from(text(filename).matchAll(/^#{1,6}\s+(.+)$/gm),
    ([,s])=>s.trim().toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replace(/ /g,'-'))
  for(const f of files){
    for(const [,href] of text(f).matchAll(/\]\(([^)\s]+)\)/g)){
      if(href.startsWith('https:'))continue
      const [rel,anchor]=decodeURIComponent(href).split('#')
      const page=rel?path.join(path.dirname(f),rel):f
      const location=f+' -> '+href
      assert.ok(!page.startsWith('..')&&!path.isAbsolute(rel),location)
      assert.ok(fs.existsSync(path.join(root,page)),location)
      if(anchor&&page.endsWith('.md'))assert.ok(headings(page).includes(anchor),location)
    }
  }
})
test('poster, gameplay stills and timed captions correspond to the published media',()=>{
  for(const [name,w,h] of [['cover',1920,1080],...['ironfang','sever','throne','firewheel'].map(n=>[n,1280,720])]){
    const buf=fs.readFileSync(path.join(root,'docs/media/'+name+'.webp'))
    assert.equal(buf.toString('ascii',0,4),'RIFF')
    assert.equal(buf.toString('ascii',8,16),'WEBPVP8 ')
    assert.equal(buf.readUInt16LE(26)&16383,w,name)
    assert.equal(buf.readUInt16LE(28)&16383,h,name)
    for(const readme of ['README.md','README.en.md'])assert.ok(text(readme).includes('docs/media/'+name+'.webp'))
  }
  const {cues,source}=require('../dev/captions.cjs')
  assert.equal(source,text('watch/captions.js'))
  for(let i=0;i<cues.length;i++){
    const [start,end,zh,en]=cues[i]
    assert.ok(start>=(cues[i-1]?.[1]??0)&&start<end&&end<=51.2)
    assert.ok(zh&&en)
  }
  const f=fs.openSync(path.join(root,'watch','intro.mp4'),'r')
  const buf=Buffer.alloc(64)
  try{fs.readSync(f,buf,0,buf.length,0)}finally{fs.closeSync(f)}
  assert.ok(buf.toString('latin1').includes('ftyp')&&buf.toString('latin1').includes('moov'),'Web movie must support progressive playback')
})

test('release stages the six public downloads and their checksums in a fresh directory only',async t=>{
  const os=require('node:os'),{createHash}=require('node:crypto')
  const {stage,files}=require('../dev/release.cjs')
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cinder-release-')),dest=path.join(tmp,'package')
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const put=(name,data)=>fs.writeFileSync(path.join(tmp,name),data)
  await assert.rejects(stage(dest,tmp),{code:'ENOENT'})
  assert.equal(fs.existsSync(dest),false)
  put('extra.log','local only')
  for(const [src] of files)put(src,'sample: '+src)
  const manifest=await stage(dest,tmp)
  const list=fs.readdirSync(dest).sort()
  assert.deepEqual(list,['CINDERBLADE.html','CINDERBLADE-Trailer.mp4','CINDERBLADE-100.mp4',
    'CINDERBLADE-Poster.png','LICENSE','NOTICE','SHA256SUMS'].sort())
  assert.equal(fs.readFileSync(path.join(dest,'SHA256SUMS'),'utf8'),manifest.join('\n')+'\n')
  assert.equal(manifest.length,6)
  for(const [src] of files)put(src,'next build')
  for(const [i,[src,file]] of files.entries()){
    const data=fs.readFileSync(path.join(dest,file),'utf8')
    assert.equal(data,'sample: '+src)
    assert.equal(manifest[i],createHash('sha256').update(data).digest('hex')+'  '+file)
    for(const doc of ['README.md','README.en.md'])assert.ok(text(doc).includes(file),file)
  }
  await assert.rejects(stage(dest,tmp),{code:'EEXIST'})
})

test('the mobile text remains through the two captioned holds, clearing for the title cards',()=>{
  const {cues}=require('../dev/captions.cjs')
  const cue=t=>cues.find(([a,b])=>a<=t&&t<b)
  for(const [hold,end] of [[22.92,23.2],[48.2,48.4]]){
    assert.equal(cue(hold)[1],end)
    assert.equal(cue(end-1/60),cue(hold))
    assert.notEqual(cue(end),cue(hold))
  }
  for(const t of [11,50])assert.equal(cue(t),undefined)
})
