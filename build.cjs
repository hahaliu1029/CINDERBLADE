/* No bundler or external network dependencies. Run with Node 22+. */
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const root=__dirname
const text=name=>fs.readFileSync(path.join(root,name),'utf8')
const assets={}
for(const name of fs.readdirSync(path.join(root,'art')).sort()){
  if(name.endsWith('.webp'))assets[name.slice(0,-5)]='data:image/webp;base64,'+fs.readFileSync(path.join(root,'art',name)).toString('base64')
}
const output=typeof process==='object'&&process.env.ASH_PREVIEW
  ?path.resolve(process.env.ASH_PREVIEW):path.join(root,'烬狱之刃.html')
const inject=js=>'<script data-game-bundle>\n'+js.replace(/<\/script/gi,'<\\/script')+'\n</script>'
const start='window.TartarusImages='+JSON.stringify(assets)+';\n'+
  'document.querySelector(".portrait").src=TartarusImages.portrait;\n'+
  'document.querySelector(".duelArt").src=TartarusImages.duel;\n'+
  'document.querySelector(".kingCrop").src=TartarusImages.duel;\n'+
  'document.querySelector(".gameTitle").src=TartarusImages.wordmark;\n'+
  'document.querySelector("link[rel=icon]").href=TartarusImages.portrait;'
const notice=text('NOTICE')+'\n'+text('LICENSE')
const html=text('index.html')
  .replace(/^  <meta (?:property="og:|name="twitter:)[^>]+>\n/gm,'')
  .replace('<head>','<head>\n<!--\n'+notice+'\n-->')
  .replace(/<link rel="stylesheet" href="([a-z-]+\.css)">/g,(_,name)=>'<style>\n'+text(name)+'\n</style>')
  .replace('href="art/portrait.webp"','href="data:,"')
  .replace(/src="art\/(?:portrait|duel|wordmark)\.webp"/g,'')
const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)]
if(!scripts.length)throw Error('Expected game scripts')
// Retain a clean shell. Exporting an invitation never serializes the live DOM,
// forms, browser storage, audio buffers or any user preferences.
const shell={head:html.slice(0,scripts[0].index),tail:html.slice(scripts.at(-1).index+scripts.at(-1)[0].length),count:scripts.length+2}
const bootstrap='window.TartarusShell='+JSON.stringify(shell).replace(/</g,'\\u003c')+';'
const build=shell.head+[bootstrap,start,...scripts.map(match=>text(match[1]))].map(inject).join('\n')+shell.tail
if(/(?:href|src)="(?:art|audio)\//.test(build)||/<script src=/.test(build))throw Error('Unpacked asset')
fs.writeFileSync(output,build)
console.log('Offline HTML:',output,(Buffer.byteLength(build)/1048576).toFixed(2),'MiB,',Object.keys(assets).length,'images')
