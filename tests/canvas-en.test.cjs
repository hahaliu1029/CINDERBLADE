'use strict'
// Exercise the same text paths used by the board, scorecard and clip encoder.
// Use a deliberately wide font stub to exercise fitting without a browser.
const test=require('node:test'),assert=require('node:assert/strict')
const {readFileSync}=require('node:fs'),vm=require('node:vm')
const art={wordmark:{},legend:{},encounters:{},crescents:{}}
function paper(){
  const lines=[],stack=[],images=[]
  let x=0,y=0,sx=1,sy=1
  const c={
    globalAlpha:1,letterSpacing:'0px',
    save(){stack.push([x,y,sx,sy,this.globalAlpha,this.letterSpacing,this.font,this.textAlign])},
    restore(){[x,y,sx,sy,this.globalAlpha,this.letterSpacing,this.font,this.textAlign]=stack.pop()},
    translate(dx,dy){x+=dx*sx;y+=dy*sy},
    scale(a,b){sx*=a;sy*=b},
    setTransform(a,b,d,e,f,g){sx=a;sy=e;x=f;y=g},
    createLinearGradient(){return {addColorStop(){}}},
    createRadialGradient(){return {addColorStop(){}}},
    measureText(s){
      const px=Number(this.font.match(/([.\d]+)px/)[1])
      return {width:String(s).length*(px*.78+parseFloat(this.letterSpacing))}
    },
    fillText(s,dx,dy){
      const width=this.measureText(s).width*sx
      const left=x+sx*dx-width*(this.textAlign==='center'?.5:this.textAlign==='right'?1:0)
      lines.push({s:String(s),left,right:left+width,y:y+dy*sy})
    },
    drawImage(img){images.push(img)}
  }
  for(const key of ['rotate','transform','strokeText','beginPath','closePath','clip','moveTo','lineTo',
    'stroke','fill','fillRect','strokeRect','arc','ellipse'])c[key]=()=>{}
  return {lines,images,stack,getContext:()=>c,setAttribute(key,value){this[key]=value}}
}
function runtime(en){
  const downloads=[]
  const document={createElement:tag=>tag==='canvas'?paper():{click(){downloads.push(this.download)}}}
  const window=vm.createContext({document,downloads,structuredClone,setTimeout(){},URL:{createObjectURL:()=>'blob:test'}})
  window.window=window
  if(en!==undefined)window.AshEnglish=en
  for(const name of ['engine','blessings','rules-en','herald','knell','oath','art','records','replay','highlights']){
    vm.runInContext(readFileSync(require.resolve('../'+name+'.js'),'utf8'),window,{filename:name+'.js'})
  }
  return window
}
function check(cv){
  assert.equal(cv.stack.length,0)
  assert.ok(!cv.images.includes(art.wordmark))
  assert.ok(cv.lines.length)
  for(const [i,line] of cv.lines.entries()){
    assert.doesNotMatch(line.s,/[\p{Script=Han}　]|undefined/u)
    assert.ok(line.left>=15&&line.right<=cv.width-15&&line.left<line.right,line.s)
    for(const prev of cv.lines.slice(0,i))if(Math.abs(prev.y-line.y)<8){
      assert.ok(prev.right+8<line.left||line.right+8<prev.left,prev.s+' overlaps '+line.s)
    }
  }
  return cv.lines.map(l=>l.s)
}
function fight(w,options={}){
  const g=new w.Tartarus.Game({seed:4294967295,mode:'blood',weapon:'sword',...options})
  return Object.assign(g,{t:59.99,kills:1,perfects:1,bestCombo:123,state:'dead'})
}
test('shield text is replaced and removed by event type in both languages',()=>{
  for(const en of [undefined,false,true]){
    const w=runtime(en)
    const view=Object.assign(Object.create(w.BattleView.prototype),{
      numbers:[],fx:[],herald:{},actorScale:1,clock:12,scatter(){}
    })
    const emit=name=>view.handle({name,x:410,y:480})
    for(const name of ['counter','guard','sever','evade','block'])emit(name)
    assert.deepEqual(view.numbers.map(n=>n.value),en?
      ['2× Riposte','Ward','Severed','Perfect Dodge','Blocked']:['双倍反击','庇护','斩断','完美闪避','王盾抵挡'])
    view.numbers.at(-1).value='Other wording'
    emit('block')
    assert.equal(view.numbers.length,5)
    assert.equal(view.herald.blocked,12)
    emit('unseal')
    assert.equal(view.numbers.length,4)
    assert.equal(view.herald.blocked,-1)
  }
})
test('all three Ultimate ribbons, shrine prompts and boss titles fit English words as units',()=>{
  const w=runtime(true),view=Object.assign(Object.create(w.BattleView.prototype),{motion:true,art})
  const g=fight(w)
  for(const weapon of w.Tartarus.arsenal){
    const cv=paper();cv.width=1600
    view.cutIn={t:.23,duration:.64,weapon}
    view.panel(cv.getContext(),{loadout:w.Tartarus.weapons[weapon]})
    assert.deepEqual(check(cv),[w.Tartarus.weapons[weapon].ult])
    assert.ok(cv.lines[0].left>=820&&cv.lines[0].right<=1220)
  }
  const floor=paper();floor.width=1600
  Object.assign(view,{clock:1,shards:[],fx:[],actorScale:1,frames:{relics:{3:{sizes:[{}],h:96}}}})
  view.floorFx(floor.getContext(),{p:{x:1250,y:500},fields:[],seals:[300,750,1250].map((x,i)=>({x,y:500,r:120,progress:i*.5}))})
  assert.deepEqual(check(floor),['Hold','1.5s left','1.0s'])
  for(const stage of w.Tartarus.objectives.filter(s=>['kennel','throne'].includes(s.art))){
    const king=stage.art==='throne'
    const h=new w.Herald(art),cv=paper();cv.width=1600
    h.visible=true;h.age=.62
    h.opening(cv.getContext(),{stage},1)
    assert.deepEqual(check(cv),king?['King of the Eclipse','Acheron','Final Battle']:['Three-Headed Hound','Ironfang','Chain Pit'])
    const fall=king?new w.AshFall.Fall(g.p):new w.AshOath(g.p)
    fall.t=1.5;fall.moving=true
    let verdict
    fall.caption(cv.getContext(),(_,s)=>{verdict=s},1)
    assert.equal(verdict,king?'King Slain':'Ironfang Joins You')
  }
})
test('English scorecards fit full run codes, time and stats, Chinese keeps the painted logo',()=>{
  for(const en of [true,undefined]){
    const w=runtime(en)
    for(const sprint of [false,true])for(const state of ['won','dead'])for(const daily of [0,20261228]){
      const g=fight(w,{sprint,daily,heat:9,locked:true})
      Object.assign(g,{state,kills:state==='won'?100:1,scoreBase:400000})
      if(!sprint)g.level=1
      const cv=w.drawRecord(art,g),code=w.Tartarus.invitationCode(g)
      assert.ok(cv['aria-label'].endsWith(code))
      if(en){
        const words=check(cv)
        assert.doesNotMatch(cv['aria-label'],/\p{Script=Han}/u)
        assert.ok(words.includes(code)&&words.includes('CINDERBLADE')&&words.includes('Perfect Dodges'))
        assert.ok(words.includes(sprint?'59.99s':'00:59'))
      }else{
        assert.ok(cv.images.includes(art.wordmark))
        assert.match(cv['aria-label'],/烬狱之刃战绩/)
      }
    }
  }
})
function theater(w,g,event){
  const canvas=paper(),controls={}
  const panel={querySelector:key=>controls[key]??={focus(){}}}
  const view={art,clock:0,canvas:{},resize(){},reset(){},draw(){},handle(){}}
  const audio={canMix:()=>true,mixState:()=>'full',setPaused(){},setBoss(){},play(){}}
  const tape={length:1,count:30,*frames(emit){
    yield {game:g,reset:true,dt:1/30,clock:0}
    if(event)emit(event)
  }}
  // Stub only the encoder and download target. Use the real player and export callbacks.
  w.AshFilm=class {
    static available(){return true}
    async make(cv,fps,n,paint){
      if(w.fail)throw Error('Unsupported codec')
      paint(0,0,n)
      paint(2,n-1,n)
      return {}
    }
    abort(){this.aborted=true}
  }
  return new w.Highlights.Theater(canvas,panel,view,audio,g,tape)
}
test('portrait replay preserves code and singular counts, fits awards, title and verdict',()=>{
  const w=runtime(true)
  for(const [event,headline] of [[null,'Ash Temple'],[{name:'evade'},'Perfect Dodge'],
    [{name:'ultimate'},'Firewheel'],[{name:'clear'},'Gate Cleared'],[{name:'clear',boss:true},'King Slain']]){
    const g=fight(w),t=theater(w,g,event)
    const words=check(t.canvas)
    assert.ok(words.includes(headline)&&words.includes('1 Kill')&&words.includes('1 Perfect Dodge'))
    assert.ok(words.includes('Hellfire Sword  ·  The Five Gates'))
  }
  for(const sprint of [true,false])for(const state of ['won','dead']){
    const g=fight(w,{sprint,heat:9})
    Object.assign(g,{state,scoreBase:400000,perfects:103,kills:state==='won'?100:1})
    const t=theater(w,g,null),code=w.Tartarus.invitationCode(g)
    assert.ok(check(t.canvas).includes(code))
    t.canvas.lines.length=0
    t.step(t.duration)
    const words=check(t.canvas)
    assert.ok(words.includes(code)&&words.includes('Rival Run'))
    assert.ok(words.includes(sprint?(state==='won'?'100 Kills':'1 Kill'):state==='won'?'King Slain':'Last Stand'))
    assert.match(t.message.textContent,/Replay ended/)
  }
})
test('English clip export handles partial audio, cancel and encoder failure without downloading a second file',async()=>{
  const w=runtime(true),g=fight(w,{sprint:true,weapon:'axe'}),t=theater(w,g)
  const finish=()=>new Promise(resolve=>setImmediate(resolve))
  t.start(true)
  assert.match(t.message.textContent,/Exporting 100%/)
  assert.equal(t.closing.textContent,'Cancel export')
  await finish()
  assert.deepEqual(w.downloads,['Cinderblade-1-Kill-'+w.Tartarus.challengeCode(g)+'-'+g.score+'.mp4'])
  assert.equal(t.closing.textContent,'Back')
  assert.match(t.message.textContent,/with audio/)
  t.mix='partial'
  t.saved('MP4',true)
  assert.match(t.message.textContent,/Some sounds/)
  t.saved('WEBM',false)
  assert.match(t.message.textContent,/without audio/)
  t.start(true)
  assert.equal(t.cancel(),true)
  await finish()
  assert.match(t.message.textContent,/canceled/)
  w.fail=true
  t.start(true)
  await finish()
  assert.match(t.message.textContent,/Export failed/)
  assert.equal(w.downloads.length,1)
})
