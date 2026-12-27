/* Load after engine.js and blessings.js, before the first game is created. */
(function(scope){
  'use strict'
  if(scope.AshEnglish!==true)return
  const {objectives,trial,weapons,types,boons,unions,omen}=scope.Tartarus
  // Keep the original objects. Routes, reward draws and room seeds use their identity.
  const rooms={
    chamber:{name:'Ash Temple'},
    port:{name:'Styx Crossing',goal:'Guide the souls',
      desc:'Guard each of the 3 blue flames for 2s. You keep your progress if you leave.',
      prize:'Soulfire',benefit:'Gain 22 max HP and heal 22 HP'},
    vault:{name:'Gold Vault',goal:'Hunt the scarab',
      desc:'Kill the scarab within 12s for the full bounty. After that, it drops by 8 gold/s.',
      prize:'Midas’s Gift',benefit:'Gain 40 to 120 extra gold'},
    forge:{name:'Molten Forge',goal:'Smash the cores',
      desc:'Break all 3 cores. Dash out of red circles and let the lava burn your pursuers.',
      prize:'Reforge',benefit:'Change how your weapon attacks'},
    kennel:{name:'Chain Pit',goal:'Tame Ironfang',
      desc:'Defeat the three-headed hound. Dodge his landing, then the waves of fire.',
      prize:'Hound’s Soul',benefit:'Ironfang hunts foes by your side'},
    garden:{name:'Night Court',goal:'Survive the eclipse',
      desc:'Survive for 22s. Slip through gaps in the purple volleys or dash through them.',
      prize:'Moon’s Grace',benefit:'Heal 40 HP and revive once'},
    arena:{name:'Blood Arena',goal:'Slay both champions',
      desc:'Kill both champions. When one falls, the other enrages and calls for aid.',
      prize:'Laurel Crown',benefit:'Crit chance +20% · Crit damage 2.5×'},
    throne:{name:'Sun Throne'}
  }
  for(const room of objectives)Object.assign(room,rooms[room.art])
  trial.name='100 Kills'

  Object.assign(weapons.sword,{
    name:'Hellfire Sword',attack:'Slash',skill:'Nova',ult:'Firewheel',style:'Melee · Break orbs',
    basic:'Break orbs with each swing. Your third slash spins and interrupts common foes.',
    special:'Knock back nearby foes and clear orbs.',
    finisher:'Spin through foes, moving freely and immune to damage for 2s.',
    forge:'Each slash echoes in fire. The third spins twice.'
  })
  Object.assign(weapons.bow,{
    name:'Sunbow',attack:'Pierce',skill:'Arrow Rain',ult:'Nine Suns',style:'Ranged · Pierce foes',
    basic:'Fire through foes as you retreat. Every third shot fans out into 3 arrows.',
    special:'Rain 4 volleys on your cursor or the nearest foe, slowing targets.',
    finisher:'Call down 9 beams that seek out foes and blast the area around them.',
    forge:'Fire 3 arrows per shot and 5 on every third shot.'
  })
  Object.assign(weapons.axe,{
    name:'Tide Axe',attack:'Throw',skill:'Vortex',ult:'Riptide',style:'Midrange · Hit twice',
    basic:'Move to steer the returning axe and hit again. Every third throw sends 2 axes.',
    special:'Pull foes into a whirlpool that destroys orbs.',
    finisher:'Four axes circle you for 5s. Stay close to foes and keep attacking.',
    forge:'Each axe unleashes a wave as it turns back.'
  })

  const enemies={
    s:'Bone Guard',m:'Soul Guide',b:'Bull Warden',g:'Gorgon Priest',v:'Gold Scarab',
    h:'Ironfang · Three-Headed Hound',a:'Soul Altar',k:'Acheron · King of the Eclipse'
  }
  for(const [id,name] of Object.entries(enemies))types[id].name=name

  // Static summaries describe a first rank. Cards and the codex use live stats.
  const blessings={
    fury:['Warblade','Attack','Attack damage +35%.'],
    bolt:['Judgment','Bolt','Every third attack zaps up to 4 foes for 40 each.'],
    life:['Titan’s Heart','Health','Gain 35 max HP and heal 35 HP.'],
    quick:['Swift Hands','Attack','Attack speed +25%.'],
    armor:['Iron Guard','Guard','Take 25% less damage.'],
    wing:['Winged Boots','Dash','Gain 1 dash charge and 15% move speed.'],
    ghost:['Ghost Step','Dash','Dash through foes for 42 damage. Recharge +25%.'],
    nova:['Power Surge','Special','Special damage +60%. Cooldown −1.5s.'],
    soul:['Soul Burst','Chain','Slain foes explode for 38 damage.'],
    bite:['Bloodfang','Drain','Heal 3 HP per kill.'],
    star:['Sun Crown','Crit','Crit chance +22%. Crits deal double damage.'],
    edge:['Sky Splitter','Ranged','Each attack fires a piercing blade for 18 damage.'],
    revive:['Last Ember','Revival','Revive once at half HP and unleash Nova.'],
    sweep:['Giant’s Grip','Attack','Range +32%. Every third attack deals 40% more damage.'],
    embers:['Hearthfire','Burn','Attacks burn foes for 7 damage every 0.5s for 2s.'],
    orbit:['Twin Stars','Orbit','Two stars circle you and deal 24 damage on contact.'],
    burstStep:['Blast Trail','Dash','Dash leaves a mine that explodes for 85 damage.'],
    rage:['Blood Rite','Ultimate','Fury gain +45%. Your Ultimate heals 12 HP.'],
    echo:['Echo Seal','Special','Every third attack cuts Special cooldown by 1s on hit.'],
    mark:['Hunter’s Mark','Chain','Your Special marks foes for 5s. Attack to blast for 28.'],
    spark:['Storm Eye','Counter','Perfect Dodge triggers chain lightning for 70 damage.']
  }
  for(const boon of boons){
    const [name,tag,desc]=blessings[boon.id]
    Object.assign(boon,{name,tag,desc})
  }
  const bonds={
    blades:['Blades','Every third attack fires 8 blades'],
    thunder:['Stormstep','Dash to cast chain lightning'],
    sun:['Sundown','Special calls down 3 sunbeams'],
    ward:['Ward','Block one hit every 12s'],
    souls:['Seekers','Fire 3 homing shots every 10 combo hits']
  }
  for(const bond of unions){
    const [name,desc]=bonds[bond.id]
    Object.assign(bond,{name,desc})
  }
  Object.assign(omen.ash,{name:'Ash',desc:'100 HP · Balanced'})
  Object.assign(omen.blood,{name:'Blood',desc:'75 HP · Attack damage +35%'})
  Object.assign(omen.aegis,{name:'Aegis',desc:'135 HP · Special cooldown +2s'})
})(globalThis)
