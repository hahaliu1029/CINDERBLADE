// W3C Standard Gamepad positions. Ignore raw vendor layouts instead of
// guessing whether a given button is the dodge or the ultimate.
;(function(){
  'use strict'
  const A=1,B=2,X=4,Y=8,LB=16,RB=32,LT=64,RT=128,VIEW=256,MENU=512
  const UP=4096,DOWN=8192,LEFT=16384,RIGHT=32768
  const xbox=['A','B','X','Y','LB','RB','LT','RT','View','Menu']
  const sony=['×','○','□','△','L1','R1','L2','R2','Share','Options']
  const bindings=['a','b','x','y','lb','rb','lt','rt','view','menu']
  function read(pad){
    let bits=0
    for(let i=0;i<16;i++){
      const b=pad.buttons[i]
      if(b?.pressed||b?.value>.55)bits|=1<<i
    }
    let x=pad.axes[0]||0,y=pad.axes[1]||0
    if(bits&(UP|DOWN|LEFT|RIGHT)){
      x=Number(!!(bits&RIGHT))-Number(!!(bits&LEFT))
      y=Number(!!(bits&DOWN))-Number(!!(bits&UP))
    }
    const length=Math.hypot(x,y)
    const scale=length<=.23?0:Math.min(1,(length-.23)/.77)/length
    return {bits:bits&~(1024|2048),x:x*scale,y:y*scale}
  }

  // Use the rendered rows. In portrait the cards stack, some shops have
  // disabled items, and an ending may have two or three actions.
  function adjacent(current,buttons,direction){
    const from=current.getBoundingClientRect()
    const horizontal=Math.abs(direction)===1
    let best=current,score=Infinity
    for(const b of buttons){
      if(b===current)continue
      const r=b.getBoundingClientRect()
      const dx=r.left-from.left+(r.width-from.width)/2
      const dy=r.top-from.top+(r.height-from.height)/2
      const row=Math.abs(dy)<Math.max(from.height,r.height)*.5
      if(horizontal!==row||(horizontal?dx:dy)*direction<=0)continue
      const gap=horizontal?Math.abs(dx)-(r.width+from.width)/2:Math.abs(dy)-(r.height+from.height)/2
      const cost=Math.max(0,gap)*5+Math.abs(horizontal?dy:dx)
      if(cost<score){score=cost;best=b}
    }
    return best
  }

  class AshPad{
    constructor(actions){
      this.actions=actions
      this.screen=document.querySelector('#screen')
      this.labels=null
      this.x=this.y=this.bits=0
      this.attack=false
      const switchBack=event=>{
        if(this.labels&&(!this.audioHint||event?.target!==this.audioHint))this.reset(this.moving||this.bits)
      }
      window.addEventListener('pointerdown',switchBack,true)
      window.addEventListener('keydown',switchBack,true)
      window.addEventListener('blur',()=>{this.rearm=true})
      window.addEventListener('gamepaddisconnected',e=>{
        if(this.labels&&e.gamepad.index===this.index)this.lost=true
      })
    }
    reset(rearm){
      this.x=this.y=this.bits=this.direction=this.blockAttack=0
      this.attack=this.moving=this.lockStick=this.lost=false
      this.rearm=!!rearm
      this.labels=this.panel=this.selected=this.mode=null
      this.audioHint?.remove()
      this.audioHint=null
      delete document.body.dataset.pad
      for(const name of bindings)document.body.style.removeProperty('--pad-'+name)
    }
    attach(pad){
      this.index=pad.index
      this.id=pad.id
      const ps=/054c|DualShock|DualSense|PlayStation|Sony|^Wireless Controller$/i.test(pad.id)
      this.labels=ps?sony:xbox
      document.body.dataset.pad=ps?'ps':'xbox'
      this.labels.forEach((code,i)=>document.body.style.setProperty('--pad-'+bindings[i],JSON.stringify(code)))
      if(navigator.userActivation?.hasBeenActive!==false)this.actions.unlock()
    }
    syncAudioHint(){
      // A Gamepad poll is not trusted activation for Web Audio. A real
      // click on the HUD goes through the same unlock path as a keyboard.
      if(navigator.userActivation?.hasBeenActive!==false||
        document.querySelector('.sound use')?.getAttribute('href')==='#muteIcon'){
        this.audioHint?.remove()
        this.audioHint=null
        return
      }
      if(this.audioHint)return
      const b=this.audioHint=document.createElement('button')
      b.className='padAudio'
      b.textContent=window.AshEnglish?'Tap for sound':'点此开启声音'
      b.onclick=()=>{
        this.actions.unlock()
        b.remove()
        this.audioHint=null
      }
      document.querySelector('.more').append(b)
    }
    poll(game,menu,edges,now){
      this.x=this.y=0
      this.attack=false
      if(this.disabled||document.hidden||!document.hasFocus())return
      let pads
      try{pads=navigator.getGamepads?.()}catch{this.disabled=true}
      let pad,sample
      if(this.labels){
        pad=pads?.[this.index]
        if(this.lost||!pad?.connected||pad.mapping!=='standard'||pad.id!==this.id){
          this.reset(true)
          if(!menu&&game.state==='fight')this.actions.pause()
          return
        }
        sample=read(pad)
      }else{
        for(const candidate of pads||[]){
          if(!candidate?.connected||candidate.mapping!=='standard')continue
          const s=read(candidate)
          // First acquisition needs a deliberate tilt. A resting stick
          // just beyond the movement dead zone mustn't steal the keyboard.
          if(s.bits||Math.hypot(s.x,s.y)>.1){pad=candidate;sample=s;break}
        }
        if(!pad){this.rearm=false;return}
        if(this.rearm)return
        this.attach(pad)
      }
      const {bits,x,y}=sample
      if(this.rearm){
        if(!bits&&!x&&!y){
          this.rearm=this.moving=false
          this.bits=this.direction=0
        }
        return
      }

      // Edge-trigger commands survive hit-stop in main's existing buffer.
      // Never carry a held dodge into a card confirmation, or movement
      // from a fight into the newly rendered menu.
      let press=bits&~this.bits
      const changed=this.mode!==(menu||game)
      if(changed){
        if(!menu)this.syncAudioHint()
        if(this.mode&&['choose','route','won','dead'].includes(menu))press&=~(A|X)
        this.mode=menu||game
        this.panel=this.selected=null
        this.direction=0
        this.lockStick=this.moving
        this.blockAttack=this.bits&(X|RT)
      }
      this.moving=!!(x||y)
      if(!this.moving)this.lockStick=false
      this.bits=bits
      this.blockAttack&=bits
      if(press&MENU||menu&&press&B){this.actions.pause();return}
      if(menu){
        this.navigate(menu,press,now,this.lockStick?0:x,this.lockStick?0:y)
        return
      }

      const pick=game.state==='ready'&&!game.t&&!game.level
      if(pick){
        if(press&VIEW){this.actions.toggleSprint();return}
        if(press&LT){this.actions.openMenu('trials');return}
        if(!game.locked&&press&(LB|RB)){
          const weapons=this.actions.arsenal
          const i=weapons.indexOf(game.weapon)+(press&RB?1:-1)
          this.actions.equip(weapons[(i+weapons.length)%weapons.length])
          return
        }
      }
      if(game.state!=='fight'&&game.state!=='ready')return
      if(!this.lockStick){this.x=x;this.y=y}
      this.attack=!!(bits&(X|RT)&~this.blockAttack)
      if(press&(X|RT))edges.slash=true
      if(press&A)edges.dash=true
      if(press&Y)edges.nova=true
      if(press&B)edges.ult=true
    }
    navigate(menu,press,now,x,y){
      if(press&X&&(menu==='choose'||menu==='pause'||menu==='book')){
        if(menu==='book')this.actions.pause()
        else this.actions.openMenu('book')
        return
      }
      // Sign gives direction, magnitude selects the horizontal/vertical
      // axis. Use hysteresis to avoid rapid jumps on a stick diagonal.
      let dir=0
      if(Math.max(Math.abs(x),Math.abs(y))>(this.direction ? .31 : .51)){
        const bias=Math.abs(this.direction)===1 ? -.13 : this.direction ? .13 : 0
        const horizontal=Math.abs(x)-Math.abs(y)>bias
        dir=horizontal?Math.sign(x):Math.sign(y)*2
      }
      const move=dir&&(dir!==this.direction||now>=this.repeatAt)
      if(move)this.repeatAt=now+(dir===this.direction?160:415)
      this.direction=dir
      const panel=this.screen.firstElementChild
      const rebuilt=this.panel!==panel
      if(!panel||!rebuilt&&!move&&!(press&A))return
      this.panel=panel
      const buttons=Array.from(panel.querySelectorAll('[data-click]:enabled')).filter(b=>b.getClientRects().length)
      const find=id=>buttons.find(b=>b.dataset.click===id)
      const chosen=buttons.find(b=>b.getAttribute('aria-pressed')==='true')
      const active=buttons.find(b=>b===document.activeElement)
      // Never focus a download by default. A menu redraw after a purchase
      // keeps the current control only while it is still enabled.
      let current=(!rebuilt&&active)||find(this.selected)||(this.selected==='extra'&&find('takeAll'))||
        (['poster','highlight'].includes(menu)?find('back'):menu==='book'?chosen:null)||
        active||find('take0')||find('route0')||buttons[0]
      if(!current)return
      if(move)current=adjacent(current,buttons,dir)
      this.selected=current.dataset.click
      if(document.activeElement!==current)current.focus({preventScroll:true,focusVisible:false})
      current.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
      const page=menu==='book'&&move&&current!==chosen&&this.selected.startsWith('group')
      if(press&A||page){
        current.click()
        // Reacquire focus before paint when an in-place action rebuilds
        // the shop, selected tab or equipment controls.
        const next=this.screen.firstElementChild
        if(next!==panel&&next?.classList.contains(menu))this.navigate(menu,0,now,x,y)
      }
    }
  }
  window.AshPad=AshPad
})()
