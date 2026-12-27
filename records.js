/* Draw the shareable card locally. No uploads or other network requests. */
(function(scope){
  'use strict'
  const {invitationCode,omen}=scope.Tartarus
  const en=scope.AshEnglish===true
  const two=v=>String(Math.floor(v)).padStart(2,'0')
  scope.drawRecord=(art,g)=>{
    const canvas=document.createElement('canvas')
    canvas.width=1024
    canvas.height=1536
    canvas.setAttribute('aria-label',en?'Cinderblade scorecard, '+g.score+' points, run code '+invitationCode(g):
      '烬狱之刃战绩　'+g.score+' 分，挑战码 '+invitationCode(g))
    const c=canvas.getContext('2d')
    const gold='#ffda8b',white='#fff0cf'
    function label(s,x,y,px,color=white,limit=884,align='center',skew=false,mono=false,tracking=0){
      c.save()
      c.translate(x,y)
      c.fillStyle=color
      c.font=mono?'bold '+px+'px Menlo, Consolas, monospace':'900 '+px+'px Georgia, "Songti SC", "Noto Serif CJK SC", serif'
      if(en){
        if(tracking)c.letterSpacing=tracking+'px'
        const width=c.measureText(s).width
        if(width>limit)c.scale(limit/width,limit/width)
      }
      c.textAlign=align
      c.textBaseline='middle'
      c.lineJoin='round'
      c.lineWidth=Math.max(4,px*.094)
      c.strokeStyle='#130906'
      if(skew)c.transform(1,0,-.12,1,0,0)
      c.strokeText(s,0,2)
      c.fillText(s,0,0)
      c.restore()
    }
    function star(x,y,r){
      c.save()
      c.translate(x,y)
      c.fillStyle=gold
      c.beginPath()
      c.moveTo(-r,0)
      for(let i=0;i<4;i++){
        c.rotate(Math.PI/2)
        c.lineTo(-r*.22,r*.22);c.lineTo(-r,0)
      }
      c.fill()
      c.restore()
    }
    function rule(y){
      const f=c.createLinearGradient(80,0,944,0)
      f.addColorStop(0,'#ffda8b00');f.addColorStop(.5,gold);f.addColorStop(1,'#ffda8b00')
      c.fillStyle=f;c.fillRect(75,y,874,2);star(512,y,12)
    }
    function honours({marks,speed,combo,count}){
      if(!count)return
      const badges=[speed+(en?'s':' 秒'),combo+(en?' hits':' 连'),en?'Untouched':'无伤']
        .filter((_,i)=>marks[i])
      const slot=223, span=count*slot/2
      c.save()
      c.translate(512,715)
      c.beginPath()
      for(const sign of [-1,1]){
        c.lineTo(sign*(span-4),-sign*30)
        c.lineTo(sign*(span+28),0)
        c.lineTo(sign*(span-4),sign*30)
      }
      c.closePath()
      c.fillStyle='#150907ee'
      c.fill()
      c.strokeStyle='#f3b451';c.lineWidth=2;c.stroke()
      star(-span-9,0,9);star(span+9,0,9)
      for(const [index,badge] of badges.entries()){
        const x=(index+.5)*slot-span
        c.save()
        c.translate(x-74,-1)
        c.beginPath()
        c.moveTo(-21,-9);c.lineTo(-8,0);c.lineTo(0,-15)
        c.lineTo(8,0);c.lineTo(21,-9);c.lineTo(14,9);c.lineTo(-14,9)
        c.closePath()
        c.fillStyle='#ffbd46';c.fill()
        c.strokeStyle='#ffe9a8';c.stroke()
        c.fillStyle=gold;c.fillRect(-14,13,28,3)
        c.restore()
        label(badge,x+28,1,30,gold,151)
      }
      c.restore()
    }
    const img=art['legend-'+g.weapon]||art.legend
    c.drawImage(img,0,0,1024,1536)
    const black=c.createLinearGradient(0,653,0,1520)
    black.addColorStop(0,'#08020500')
    black.addColorStop(.44,'#080204b0')
    black.addColorStop(.81,'#080204f5')
    black.addColorStop(1,'#080204')
    c.fillStyle=black;c.fillRect(0,653,1024,883)
    c.strokeStyle='#e7ae5177';c.lineWidth=2;c.strokeRect(24,24,976,1488)
    if(en||art.wordmark){
      const ink=c.createRadialGradient(124,69,30,124,69,298)
      ink.addColorStop(0,'#080104bd');ink.addColorStop(.55,'#0b040872');ink.addColorStop(1,'#07030800')
      c.save()
      c.translate(0,23);c.scale(1,.74)
      c.fillStyle=ink;c.fillRect(25,0,426,405)
      c.restore()
      if(en)label('CINDERBLADE',58,88,46,gold,405,'left',true,false,1.4)
      else c.drawImage(art.wordmark,49,41,285,95)
    }
    else label('烬狱之刃',66,93,48,gold,884,'left',true)
    const won=g.state==='won'
    if(won&&g.sprint)honours(g.crowns)
    const title=en?(g.sprint?(won?'100 Kills':g.kills+' of 100 Kills'):won?'All Gates Cleared':'Fell at '+g.stage.name):
      g.sprint?(won?'百斩达成':'百斩试炼　'+g.kills+' 斩'):won?'冥狱已破':'止步'+g.stage.name
    label(title,512,829,92,white,884,'center',true)
    label(g.score,512,985,168,gold,884,'center',true)
    const heat=en?(g.sprint?'60s Trial':(g.daily?'Daily Trial · ':g.locked?'Rival Run · ':'')+'Heat '+g.heat):
      g.sprint?'60 秒百斩':(g.daily?'每日试炼 · ':g.locked?'同局挑战 · ':'')+'狱火 '+g.heat
    const pact=omen[g.mode].name
    label(en?g.loadout.name+'  /  '+pact+' Pact  /  '+heat:
      g.loadout.name+'　／　'+pact+'契印　／　'+heat,512,1112,32)
    rule(1167)
    const elapsed=g.sprint?g.t.toFixed(2)+(en?'s':' 秒'):two(g.t/60)+':'+two(g.t%60)
    const metrics=en?[['Time',elapsed],['Best Combo',g.bestCombo],['Perfect Dodges',g.perfects],['Kills',g.kills]]:
      [['战斗用时',elapsed],['最高连击',g.bestCombo],['完美闪避',g.perfects],['击杀',g.kills]]
    for(const [i,[name,value]] of metrics.entries()){
      const x=188+216*i
      label(value,x,1230,49,white,194)
      label(name,x,1286,26,gold,194)
    }
    rule(1339)
    label(en?'Run code':'挑战码',190,1425,32,white,170)
    label(invitationCode(g),592,1425,48,gold,610,'center',false,true)
    return canvas
  }
})(window)
