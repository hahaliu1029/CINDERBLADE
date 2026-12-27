// Fixed foot placements to check legibility at the skill strip, including
// CSS scaling, orientation changes and touch. Combat is not scored here.
'use strict'
const assert=require('node:assert/strict')
module.exports=async({read,shot,wait,size,showcase})=>{
  const phone=showcase==='mobile'
  const displays=phone?[[390,844],[844,390],[740,360],[768,1024],[915,412]]:[[1440,810],[1024,768],[1920,800],[1280,720]]
  assert.equal(await read('document.body.classList.contains("touch")'),phone)
  await read('cadence.install();g.begin();g.foes=g.foes.slice(0,1);g.p.fury=100;g.p.nova=3;0')
  let total=0,changed=0
  for(const [w,h] of displays){
    await size(w,h,phone)
    await wait(130)
    await read('cadence.advance(2)')
    const boxes=await read("Array.from(document.querySelectorAll('.abilities .slot'),s=>{const v=s.getBoundingClientRect(),b=document.querySelector('#board').getBoundingClientRect();return {x:(v.left+v.width*.5-b.left)/b.width*1600,y:(v.top-b.top)/b.height*900,w:v.width/b.width*800}})")
    for(let k=0;k<5;k++){
      const x=k===4?801:Math.min(boxes[k].x,1184)
      const y=k===4?664:772
      await read('g.p.x='+x+';g.p.y='+y+';cadence.advance(1)')
      const marks=await read("Array.from(document.querySelectorAll('.abilities button'),b=>[b.classList.contains('overlap'),Number(getComputedStyle(b).opacity),Number(getComputedStyle(b.querySelector('.bind')).opacity),Number(getComputedStyle(b.querySelector('em')).opacity),Number(getComputedStyle(b.parentElement).opacity),b.querySelector('em').textContent,b.classList.contains('primed')])")
      for(const [i,b] of boxes.entries()){
        const covered=y+15>b.y&&Math.abs(x-b.x)<b.w+52
        assert.deepEqual(marks[i],[covered,1,1,1,1,i===2?'3':'',i===3],JSON.stringify({w,h,i,k,b,x,y}))
        if(covered)changed++
        total++
      }
      if(k===2||k===4){await wait(185);await shot('overlap-'+w+'-'+k)}
    }
    if(w>=h){
      // The bottom row of the garden crosses the ability icons while the
      // warrior is on the other side of the floor.
      const i=2,x=boxes[i].x
      await read('g.p.x=800;g.p.y=348;g.bullet({x:'+x+',y:796},0,361,11,"moon");cadence.advance(2)')
      if(boxes[i].y<822){
        assert.equal(await read("document.querySelectorAll('.abilities button')[2].classList.contains('overlap')"),true,'hidden projectile at '+w)
        total++
        if(w===1440||w===844){await wait(170);await shot('moon-'+w)}
      }
      await read('g.projectiles.length=0;cadence.advance(1)')
      assert.equal(await read("document.querySelectorAll('.abilities button')[2].classList.contains('overlap')"),false)
      total++
    }
  }
  assert.ok(changed>0)
  console.log('icon visibility',total,'checks,',changed,'player overlaps handled')
}
