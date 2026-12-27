// Select a language before any game labels are built. Only an explicit
// language-button press changes the preference in this browser.
;(function(win){
  'use strict'
  const url=new URL(win.location.href)
  const pref='cinderblade.lang'
  let saved
  try{saved=win.localStorage.getItem(pref)}catch{}
  const en=win.AshEnglish=(url.searchParams.get('lang')||saved)==='en'
  const $=s=>document.querySelector(s)
  if(en){
    document.documentElement.lang='en'
    document.title='CINDERBLADE'
    const label=(el,name)=>el.setAttribute('aria-label',name)
    label($('#board'),'Cinderblade. Pick a weapon with 1, 2 or 3 before moving. WASD to move, hold J to attack, Space to dash, E for a special, Q for your ultimate, Esc to pause.')
    label($('.vitals'),'Health and dash charges')
    label($('#relics'),'Boons')
    label($('#loadout'),'Pick a weapon before moving')
    label($('#pause'),'Pause')
    label($('#fullscreen'),'Toggle fullscreen')
    label($('[data-action="dash"]'),'Dash with Space or K')
    $('#sprintButton').title='Switch between The Five Gates and 100 Kills (B)'
    $('#challengeButton').title='Daily Trial and run codes (T)'
    const [kills,gold]=document.querySelectorAll('.tools .count')
    kills.title='Kills'
    gold.title='Gold'
    $('#pause').title='Pause (Esc)'
    $('#fullscreen').title='Fullscreen (F)'
    $('#combo em').textContent='hits'
    $('.moveHelp>span').textContent='Move'
    $('.assist').innerHTML='Hold <kbd>J</kbd> to auto-aim'
    $('[data-action="slash"] kbd').lastChild.data='LMB'
    $('[data-action="nova"] kbd').lastChild.data='RMB'
    $('[data-action="dash"] kbd').textContent='Space'
    $('[data-action="dash"] .bind span').textContent='Dash'
    $('#help').lastChild.data='Guide'
    $('#help').title='How to play (H)'
    $('#language').textContent='中'
    $('#language').title='切换为中文'
    $('#language').lang='zh-CN'
    $('#loading span').textContent='Lighting the pyres'
  }
  const route=code=>{
    const next=new URL(url)
    next.search=''
    if(en)next.searchParams.set('lang','en')
    next.hash='run='+code
    return next
  }
  win.AshLanguage={
    online:['https:','http:'].includes(url.protocol),
    share(game){return route(win.Tartarus.invitationCode(game)).href},
    sync(game){
      // An unlocked setup is a one-navigation hand-off, not a permanent
      // link to a fixed seed. Keep a challenge URL honest on a mode change.
      const next=new URL(win.location.href)
      if(!/^(?:#daily$|#run=|#gear=)/.test(next.hash))return
      const code=win.Tartarus.challengeCode(game)
      next.hash=game.daily?'daily':game.locked?'run='+code+(game.targetScore==null?'':'+'+game.targetScore):''
      if(next.href!==win.location.href){
        try{win.history.replaceState(win.history.state,'',next.href)}catch{}
      }
    },
    launch(){
      const {challengeFrom,dailyChallenge}=win.Tartarus
      const token=url.hash.slice(1)
      if(token==='daily')return dailyChallenge()
      // A fragment is never sent to the static file host. Use the same
      // strict run-code parser as the challenge form, including the score.
      if(token.startsWith('run='))return challengeFrom(token.slice(4))
      if(token.startsWith('gear=')){
        const gear=challengeFrom(token.slice(5))
        if(gear&&gear.targetScore==null)return {...gear,locked:false}
      }
      return undefined
    },
    change(game){
      if(game.state!=='ready'||game.t||game.level)return
      const {challengeCode}=win.Tartarus
      const next=route(challengeCode(game)+(game.targetScore==null?'':'+'+game.targetScore))
      if(game.daily)next.hash='daily'
      else if(!game.locked)next.hash='gear='+challengeCode(game)
      const lang=en?'zh':'en'
      next.searchParams.set('lang',lang)
      try{win.localStorage.setItem(pref,lang)}catch{}
      win.location.replace(next.href)
    }
  }
})(window)
