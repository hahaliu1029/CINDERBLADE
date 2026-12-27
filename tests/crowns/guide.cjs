// Instantiate once per game. Call guide(g) every rendered frame, including menus.
// On 'choose' release combat keys and click the returned data-click id once.
// In combat hold exactly the returned letters (KeyW etc.), releasing the rest.
// Reading g.t for cadence keeps a key edge alive across presentation hit-stop.
function crownGuide({interval=4/60,lead=.068,stop,reach,near,ultR,reserve=1,chase=355}={}){
  const dist=(a,b)=>Math.hypot(b.x-a.x,(b.y-a.y)/.69)
  const dir=(a,b)=>Math.atan2((b.y-a.y)/.69,b.x-a.x)
  const walk=a=>['D','DS','S','AS','A','AW','W','DW'][(Math.round(a/(Math.PI/4))+8)%8]
  const order='bolt star soul edge quick fury sweep orbit rage ghost wing burstStep spark nova mark embers echo armor life revive bite'.split(' ')
  function shop(g){
    if(!g.extraBought && g.money>=g.extraPrice)return 'extra'
    const ranks=g.options.map(({id})=>{
      const u=g.family(id),link=u&&!g.links[u.id]&&g.progress(u)===1&&!g.rank(id)
      return order.indexOf(id)-(link?7:0)
    })
    return 'take'+ranks.indexOf(Math.min(...ranks))
  }
  function danger(g,p){
    if(p.invul>lead||p.dash||p.novaPose>.19)return false
    for(const z of g.zones)if(z.life<=lead&&z.life>p.invul-.009&&dist(z,p)<=z.r+lead*335)return true
    for(const b of g.projectiles){
      if(b.friend||b.dead)continue
      const d=dist(b,p)
      if(d<36+lead*(b.speed+355)&&(d<50||Math.cos(dir(b,p)-b.angle)>.06))return true
    }
    for(const e of g.foes){
      if(e.state==='rush'&&!e.struck&&dist(e,p)<e.width+lead*1510)return true
      if(e.state!=='wind'||e.wait>lead||e.wait<p.invul-.009)continue
      const d=dist(p,e),a=dir(e,p)-e.dir
      if(e.skill==='beam'){
        if(Math.abs(Math.sin(a)*d)<=e.width+lead*355&&Math.cos(a)>=-.1)return true
      }else if(e.skill==='rush'){
        if(d<e.width+lead*1250)return true
      }else if(e.skill==='cast'){
        if(d<36+lead*600)return true
      }else if(d<=e.reach+lead*350&&Math.cos(a)>=Math.cos(Math.min(Math.PI,e.arc/2+.33)))return true
    }
    return false
  }
  function steer(g){
    const p=g.p,t=g.nearest(p),bow=g.weapon==='bow',axe=g.weapon==='axe'
    const d=t?dist(p,t):Infinity,m=walk(dir(p,t||{x:800,y:510}))
    const attack=bow||d<(reach??(axe?395:209))+(g.rank('sweep')?64:0)||(g.rank('edge')&&d<530)?'J':''
    const keys=(t&&d>(stop??(bow?305:axe?125:100))?m:'')+attack
    const cast=!p.nova&&!p.novaPose&&!p.dash&&(!p.ult||bow||axe)
    if(danger(g,p)){
      if(g.chargeReady)return keys+'Q'
      if(cast)return keys+'E'
      if(p.charges)return m+attack+'K'
    }
    if(g.chargeReady&&d<(ultR??(bow?700:axe?351:240))&&!p.dash)return keys+'Q'
    if(cast&&d<(near??(bow?720:axe?415:235)))return keys+'E'
    if(!bow&&t&&d>chase&&p.charges>reserve&&!p.dash&&p.novaPose<.19&&(!p.swing||p.swing.done))return keys+'K'
    return keys
  }
  let t=-Infinity,held=''
  return function guide(g){
    if(g.state==='choose'){t=-Infinity;return shop(g)}
    if(g.state!=='ready'&&g.state!=='fight')return ''
    if(g.t-t>=interval-1e-7){held=steer(g);t=g.t}
    return g.t===t?held:held.replace(/[KEQ]/g,'')
  }
}
if(typeof module==='object'&&module.exports)module.exports=crownGuide
