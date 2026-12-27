// CINDERBLADE • 60 Hz. All coordinates refer to Chrome presentation frames.
// The original 150 BPM battle cue gives exactly 24 frames per beat.
'use strict'
const fps=60,beat=24,samples=48000/fps
// [take, first frame, beats, portrait, upper line, lower line, optional hold frame]
// Briefly hold the accepted wager and result before the next screen.
// Keep the gameplay unaltered. A title uses its own painted plate.
const feature=[
  ['axe',1797,7,'kennel','第三殿，冥犬要撕碎你','At the third gate, the hound hunts you.'],
  ['axe',2005,7,'chain','迎着红链冲刺，一刀斩断','Dash through the chain to break it.'],
  ['axe',2274,6,'kennel','击败冥犬，解开枷锁','Defeat the hound. Set it free.'],
  ['axe',2624,6,'companion','第四殿，它为你而战','Now it fights at your side.'],
  ['slate',0,6],
  ['sword',478,6,'sword','狱火剑　斩碎飞弹，近身轮舞','Hellfire Sword   /   Cut through a volley.'],
  ['bow',1915,6,'bow','逐日弓　一箭贯穿，九日齐坠','Sunbow   /   Rain down nine suns.'],
  ['axe',498,6,'axe','回潮斧　走位拉回飞斧','Tide Axe   /   Move to bend the return path.'],
  ['axe',779,8,'blood','押上 18 点生命，活着多选一张','Stake 18 HP. Survive for an extra boon.',939],
  ['axe',1046,5,'vault','追上金甲虫，夺取赏金','Hunt the golden scarab for a bounty.'],
  ['guard',806,5,'port','或守住冥河的三处魂火','Or guard three flames by the Styx.'],
  ['guard',1700,5,'forge','击碎熔核，重铸兵器','Shatter the cores to reforge your weapon.'],
  ['guard',3063,5,'garden','穿过月刃，换一次重生','Dodge the crescents. Earn a second life.'],
  ['axe',3102,6,'throne','第五殿，蚀日之王','The fifth gate   /   King of the Eclipse'],
  ['axe',3327,8,'throne','王盾升起，刀枪不入','His shield blocks every blow.'],
  ['axe',3519,5,'shrine','打碎两座祭坛，破盾','Destroy both altars to bring it down.'],
  ['axe',3713,8,'throne','最后一击，弑王','One last strike. End his reign.'],
  ['bow',3117,6,'bow','换把弓，挑战六十秒百斩','One bow. 100 kills in 60 seconds.'],
  ['bow',3529,6,'bow','还差几箭，别断连击','Keep the streak alive.'],
  ['bow',3697,4,'bow','百斩达成　44.69 秒，134 连击','100 kills   /   44.69 seconds   /   134-hit combo',3774],
  ['slate',144,7]
]
// Portrait edition. Same seed, actions, rolls and clock as the scorecard.
// Menus and cinematics have their own reframing in vertical-art.js.
const portrait=[
  [35,6,'一把弓，百斩要多久？','按住普攻，自动瞄准'],
  [182,3,'先拿「日冕之光」','暴击率 7% → 29%'],
  [977,11,'重铸之后，一箭变三箭','第三击同时射出五箭'],
  [2301,4,'第 62 斩，冥犬苏醒','接下来的战斗有了帮手'],
  [2431,15,'冥犬追击，日光轰炸','奥义 · 九日齐坠'],
  [3119,9,'弓手也能打出剑气','千刃共鸣 · 第三击射向八方'],
  [3342,13,'最后一波，别断连击','冲出紫圈，避开落雷'],
  [3700,3,'百斩达成','用时 44.69 秒　·　134 连击'],
  [3776,8]
]
function ranges(key) {
  const parts=[]
  for(const [shot,first,count] of feature)if(shot===key)parts.push([first,first+beat*count-1])
  if(key==='bow')for(const [first,count] of portrait.slice(0,-1))parts.push([first,first+beat*count-1])
  const all=[]
  for(const [a,b] of parts.sort((a,b)=>a[0]-b[0])){
    if(all.length&&a<=all.at(-1)[1]+1)all.at(-1)[1]=Math.max(b,all.at(-1)[1])
    else all.push([a,b])
  }
  if(!all.length)throw Error('Unknown take '+key)
  return all.map(pair=>pair.join('-')).join(',')
}
module.exports={fps,beat,samples,feature,portrait,ranges}
if(require.main===module)process.stdout.write(ranges(process.argv[2])+'\n')
