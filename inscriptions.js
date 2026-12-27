/* Labels are placed once, against the projected heads, weapons, other words
   and the hero. A floating number keeps its physical lane until it fades. */
;(function(scope){
  'use strict'
  const {abs,min,max,exp}=Math
  const {clamp,types}=scope.Tartarus
  const alpha=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
  const gap=(a,b)=>max(abs(a.x-b.x)-a.w-b.w,abs(a.y-b.y)-a.h-b.h)
  const numeric=s=>typeof s==='number'
  const sizeFor=(s,scale)=>s.size*scale*(1+.27*max(0,1-s.t*10))
  const fullWidth=s=>String(s).replace(/[\u3000-\uffff]/g,'aa').length
  function screenZone(x,y,w,h){return {x,y,w,h}}
  function weight(z,blocks){
    let total=0
    for(const b of blocks){
      const d=gap(z,b)
      if(d<4)total+=b.cost*(1+min(1,(4-d)/30))
    }
    return total
  }
  function stamp(n,s){
    const life=n.t/n.duration,size=sizeFor(n,s)
    return {x:n.start+n.drift*life,y:n.base+n.dy*(1-exp(-3.22*life))+11*life*life,
      w:fullWidth(n.value)*size*.305+7,h:size*.55+2,size,
      strength:min(1,3.5*(1-life)),n}
  }
  scope.Inscriptions=class Inscriptions{
    constructor(){this.clear()}
    clear(){
      this.bars=new WeakMap()
      this.visible=[]
    }
    // Stacked lightning, splashes and burning can all hit on the same beat.
    // Show their exact sum on the victim, never combine two victims.
    damage(list,e,actorScale){
      const size=e.crit?43:e.big?37:e.heavy?32:29
      const found=e.victim!=null&&list.find(n=>n.victim===e.victim&&n.t<.108)
      const top=types[e.type]?.h||103
      if(found){
        found.value+=e.damage
        found.size=max(found.size,size)
        found.crit=found.crit||e.crit
        found.col=found.crit?'#ffe05f':'#fff7e2'
        found.duration=max(found.duration,found.t+.58)
        return
      }
      list.push({victim:e.victim,t:0,duration:e.crit?.73:.62,size,crit:e.crit,value:e.damage,
        x:e.x,y:e.y-(top*.77+7)*actorScale,col:e.crit?'#ffe05f':'#fff7e2',drift:0})
    }
    place(g,list,k,ratio){
      const p=g.p,blocks=[],bars=[],heads=[]
      const zone=(x,y,w,h,cost)=>{
        const z=screenZone(x,y,w,h)
        z.cost=cost;blocks.push(z)
        return z
      }
      const body=zone(p.x,p.y-52*k,53*ratio*k,86*k,1700)
      const small=k<.86
      zone(800,31,830,small?104:69,9000)
      zone(202,67,244,63,9000)
      zone(1419,60,188,58,9000)
      if(g.combo>=3)zone(1465,286,62,62,1200)
      if(g.sprint||g.hunt||g.boss)zone(800,90,250,39,6000)
      for(const e of g.foes){
        if(e.state==='rise'||e.hp<=0)continue
        const h=types[e.type].h*(e.elite?1.19:1)*k
        const head=zone(e.x,e.y-h*.7,min(75,e.r*.92)*ratio,h*.26,114)
        head.owner=e;heads.push(head)
        if(e.type==='k'||e.type==='h'||e.type==='v')continue
        const w=(e.type==='b'||e.type==='a'?78:62)*k
        const floor=small?136:e.x<456?122:e.x>1220?103:110
        const y=max(floor,e.y-h-(e.type==='m'?22:13)*k)
        const box=screenZone(e.x,y,w/2+9*k,e.elite?15*k:5*k)
        const guard=alpha((gap(box,body)+7)/29)
        // Fade if a bar would cover a more important silhouette. No position
        // switches on adjacent frames as enemies pass one another.
        let cover=1
        for(const head of heads)if(head.owner!==e)cover=min(cover,.22+.78*alpha((gap(box,head)+14)/24))
        for(const b of bars)cover=min(cover,.06+.94*alpha((gap(box,b)+9)/15))
        const hp=clamp(e.hp/e.maxHp,0,1)
        const intensity=e.hit>0||e.hp<e.maxHp||e.elite?1:.91
        const bar={...box,opacity:guard*cover*intensity,width:w,hp,e}
        bars.push(bar)
        this.bars.set(e,bar)
      }
      for(const bar of bars){
        for(const head of heads)if(head.owner!==bar.e)bar.opacity=min(bar.opacity,.22+.78*alpha((gap(bar,head)+14)/24))
        if(bar.opacity>.08)zone(bar.x,bar.y,bar.w,bar.h,bar.opacity*97)
      }
      const visible=[]
      const scale=min(1.1,max(.84,k))
      for(const n of list){
        if(n.start===undefined){
          const shift=n.x>=p.x?1:-1
          const width=fullWidth(n.value)*n.size*scale*.36+10
          const xs=[0,shift*45,-shift*48,shift*84,-shift*91,shift*134,-shift*141]
          const ys=numeric(n.value)?[-13,-51,24,-88,56]:[-37,-76,2,-111,38]
          let best=Infinity,choice
          for(const dy of ys)for(const dx of xs){
            const x=clamp(n.x+dx,width+19,1581-width)
            const y=clamp(n.y+dy,138,765)
            const drift=shift*(dx===0?13:19)
            const z={x,y,w:width,h:n.size*scale*.64+1}
            const rise=y<195?25:-42
            const cost=weight(z,blocks)+.52*weight({...z,x:x+drift*.55,y:y+rise*.77},blocks)+abs(dx)*.63+abs(dy)*.72
            if(cost<best){choice={x,y,drift,rise};best=cost}
          }
          n.start=choice.x;n.base=choice.y;n.drift=choice.drift;n.dy=choice.rise
        }
        const word=stamp(n,scale)
        // In a fast charge a number may be caught by the moving hero. It
        // yields the foreground instead of sliding sideways over another hit.
        if(numeric(n.value))word.strength*=.33+.67*alpha((gap(word,body)+18)/24)
        for(const other of visible){
          if(other.strength>.28&&gap(other,word)<0)
            other.strength=min(other.strength,.16+.84*alpha((gap(other,word)+20)/20))
        }
        visible.push(word)
        if(word.strength>.2)zone(word.x,word.y,word.w,word.h,1170)
        for(const bar of bars)bar.opacity*=.13+.87*alpha((gap(word,bar)+12)/16)
      }
      this.visible=visible
      return visible
    }
  }
})(window)
