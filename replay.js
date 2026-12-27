/* Keep inputs, timing and a small rolling set of simulation checkpoints.
   No video encoder, event listeners, storage or network during the fight. */
;(function(scope){
  'use strict'
  const engine=typeof module==='object'&&module.exports?require('./engine.js'):scope.Tartarus
  const {Game,makeRandom}=engine
  const streams=['random','crits','draws','pack']
  function save(game){
    const {emit,random,crits,draws,pack,...state}=game
    // Sets in active swings and actor references shared by several effects
    // have to survive as one object graph. JSON would break both.
    return {state:structuredClone(state),seeds:streams.map(k=>game[k].state())}
  }
  function load(checkpoint,emit){
    const copy=Object.assign(Object.create(Game.prototype),structuredClone(checkpoint.state),{emit})
    streams.forEach((k,i)=>{copy[k]=makeRandom(checkpoint.seeds[i])})
    return copy
  }
  class Tape{
    constructor(){this.reset()}
    reset(){
      this.length=this.count=0
      this.bars=[]
      this.resumed=false
      this.disabled=typeof structuredClone!=='function'
    }
    suspend(){this.resumed=true}
    get ready(){return this.length>.45&&!this.disabled}
    push(g,dt,elapsed,input,clock){
      if(this.disabled||dt<=0||dt>.1)return
      const start=g.state==='ready'
      if(start&&(!input||!(Math.hypot(input.x,input.y)>.02||input.attack||input.slash||input.dash||input.nova||input.ult&&g.chargeReady)))return
      let b=this.bars.at(-1)
      if(!b||start||b.length>=.8||b.steps.length>=240){
        // Don't break the actual match if a browser disallows cloning.
        try{
          b={snap:save(g),start,clock,steps:[],length:0}
        }catch{
          this.reset()
          this.disabled=true
          return
        }
        this.bars.push(b)
      }
      // Capture game-space coordinates only. A held pointer can move again
      // before the corresponding slash gets out of the action buffer.
      let cmd=null
      if(input){
        cmd={...input}
        if(input.aimPoint)cmd.aimPoint={...input.aimPoint}
        if(input.target)cmd.target={...input.target}
      }
      b.steps.push({dt,elapsed,input:cmd,resume:this.resumed})
      this.resumed=false
      b.length+=dt
      this.length+=dt
      this.count++
      while(this.bars.length>1&&(this.length-this.bars[0].length>=9.5||this.count>3000||this.bars.length>22)){
        const old=this.bars.shift()
        this.count-=old.steps.length
        this.length-=old.length
      }
    }
    // Return a new iterator on each pass so rewinding is side effect free.
    *frames(emit=()=>{}){
      let game
      for(const b of this.bars){
        if(!game||b.start)game=load(b.snap,emit)
        let reset=b.start||b===this.bars[0]
        for(const step of b.steps){
          yield {game,reset,clock:b.clock,...step}
          reset=false
        }
      }
    }
  }
  // Cursor follows wall time. A 120 Hz run encoded at 30 fps still executes
  // every input in the original order, including hit-stop and slow motion.
  class Player{
    constructor(tape,emit,reset,tick){
      this.frames=tape.frames(emit)
      this.length=tape.length
      this.reset=reset
      this.tick=tick
      this.time=0
      this.end=false
      this.game=null
      this.next=this.frames.next()
    }
    advance(t){
      let dirty=false
      while(!this.next.done&&(!this.game||this.time+this.next.value.dt<=t+1e-7)){
        const {game,reset,clock,dt,elapsed,input,resume}=this.next.value
        this.game=game
        if(reset)this.reset?.(game,clock)
        if(resume)game.resetBuffers()
        if(input){
          game.update(elapsed,input)
          this.tick?.(dt,game)
          dirty=true
        }else if(reset)dirty=true
        this.time+=dt
        this.next=this.frames.next()
      }
      this.end=this.next.done
      return dirty
    }
  }
  const api={Tape,Player,save,load}
  if(typeof module==='object'&&module.exports)module.exports=api
  else scope.AshReplay=api
})(globalThis)
