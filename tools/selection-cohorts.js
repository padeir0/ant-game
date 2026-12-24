'use strict';
// Every row is an authored experiment, selected after reading the previous round.
// Use: node tools/selection-cohorts.js N; see tournament/selection/selection-log.md.
const fs=require('node:fs'),path=require('node:path'),S=require('./selection-strategy.js');
const out=path.resolve(__dirname,'../tournament/selection');
const configs={
 1:[
  [0,'Apex Forager',{size:650,threat:2,food:3,reserve:2200,qFood:3},'Keep Apex’s cheap two-direction defense, add food seeking and a sustainable queen reserve.'],
  [0,'Apex Sprinter',{size:420,threat:1,food:2,reserve:1600,qFood:2},'Smaller quick worker and cheap movement; test whether reduced spawn investment improves persistence.'],
  [0,'Apex Grazer',{size:800,threat:0,food:3,harvest:2,fill:0.92,reserve:3000,qFood:4},'Invest in durable resource specialists and a queen that does not spend its last energy.'],
  [0,'Apex Raider',{size:950,threat:4,food:2,hits:2,reserve:2800,qThreat:2},'Larger capacity raises theft and harvest throughput; check twice before repeated attack.'],
  [0,'Apex Nomad',{size:650,threat:2,food:0,stay:false,reserve:4500,qFood:4,qThreat:2},'Preserve the parent’s rapid random exploration while protecting the mobile queen.'],
  [0,'Apex Seeder',{size:280,threat:0,food:1,reserve:1300,qFood:3,qMobile:false},'Low-cost brood, resource-following workers, and hatching bursts on food.'],
  [1,'Vanguard Sentinel',{size:650,threat:6,food:2,hits:2,reserve:2800,qFood:3,qThreat:2},'Retain Vanguard’s six-direction defense and double strike, guard repeat attacks and retain queen energy.'],
  [1,'Vanguard Skirmisher',{size:550,threat:3,food:3,hits:2,harvest:1,reserve:2200,qFood:3},'Cut expensive scans and retain enough offense to steal from neighboring ants.'],
  [1,'Vanguard Tank',{size:1250,threat:4,food:3,hits:2,harvest:2,reserve:3200,qFood:3,qThreat:2},'Heavier soldiers convert each successful attack and harvest into more energy.'],
  [1,'Vanguard Guard Queen',{size:650,threat:4,food:2,hits:2,reserve:3800,qThreat:6,qHits:2,qFood:3},'Queen actively defends and refuels by attacking; workers have shorter guard loops.'],
  [1,'Vanguard Economy',{size:480,threat:2,food:3,hits:1,harvest:1,reserve:1900,qFood:4,qThreat:0},'Reduce instruction count and worker cost; focus scarce turns on finding energy.'],
  [2,'Nimbus Navigator',{size:650,threat:4,food:4,reserve:2500,qFood:4},'Keep Nimbus’s moderate defense; add opportunistic resource navigation.'],
  [2,'Nimbus Wanderer',{size:650,threat:2,food:1,harvest:1,reserve:3500,qFood:3,qMobile:true},'Short, economical worker program paired with mobile reserve-aware queen.'],
  [2,'Nimbus Harvester',{size:500,threat:1,food:4,harvest:2,fill:0.9,reserve:2100,qFood:2},'Trade broad surveillance for draining a food tile efficiently.'],
  [2,'Nimbus Bulwark',{size:1050,threat:5,food:2,hits:2,reserve:4000,qFood:3,qThreat:3},'Prioritize queen longevity and bigger defenders.'],
  [2,'Nimbus Pioneer',{size:360,threat:0,food:2,stay:true,reserve:1700,qFood:4,qMobile:false},'Cheap pioneers that exploit terrain; queen can hatch repeatedly on rich tiles.'],
 ],
 2:[
  [0,'Grazer Careful Birth',{birthChecks:3,reserve:4000,qMobile:false},'Grazer won six despite no combat, but 561 of 1584 birth attempts failed. Check open tiles and hatch on food with a larger reserve.'],
  [0,'Grazer Deep Reserve',{size:1000,reserve:5500,birthChecks:4,qFood:4},'Grazer queen survived 26/30; preserve more energy and move to new food after birthing.'],
  [0,'Grazer Fast Harvest',{size:1100,harvest:3,food:4,fill:0.96,reserve:4200,birthChecks:3},'Heavy workers persist longer; drain patches with three inexpensive harvests.'],
  [0,'Grazer Nurse',{size:900,share:160,food:2,fill:0.88,reserve:4000,birthChecks:3},'Test local donation by nearly full workers to nearby allies, including comatose ants.'],
  [0,'Grazer Armed',{size:900,threat:2,hits:1,food:2,reserve:4300,birthChecks:4,qThreat:2},'Combine efficient grazing with short defensive scans and queen self-defense.'],
  [0,'Grazer Rush',{size:700,threat:1,food:2,stay:false,harvest:2,reserve:4500,birthChecks:3,qFood:3},'Faster exploration and reserve-protected queen, contrasting the slow stay-and-fill parent.'],
  [1,'Bulwark Mobile',{size:1150,threat:3,food:3,hits:2,harvest:2,reserve:4700,birthChecks:3,qThreat:2},'Parent had nine awake workers and queen survival 28/30; shorten defense for better food access.'],
  [1,'Bulwark Fortress',{size:1500,threat:4,food:2,harvest:2,reserve:5000,birthChecks:4,qThreat:4,qHits:2},'Fewer expensive but durable fighters; queen protects its large reserve with guarded double attacks.'],
  [1,'Bulwark Patrol',{size:1050,threat:4,food:2,stay:false,reserve:4300,birthChecks:3,qFood:3,qThreat:2},'Keep effective theft capacity but move more often to find resources and foes.'],
  [1,'Bulwark Nurse',{size:1050,threat:3,food:2,share:200,fill:0.88,reserve:4600,birthChecks:3,qThreat:2},'Explore revival and resource redistribution without sacrificing the large soldier body.'],
  [1,'Bulwark Monarch',{size:1050,threat:4,food:2,harvest:2,reserve:5700,birthChecks:3,qThreat:4,qFood:4},'High queen reserve plus active defense addresses rare queen depletion; contribute fewer children.'],
  [2,'Raider Refit',{size:1150,threat:4,food:3,harvest:2,reserve:4300,birthChecks:3,qThreat:2},'Raider queen survived only 20/30. Increase queen reserve and worker replenishment while retaining combat.'],
  [2,'Raider Heavy',{size:1700,threat:4,food:3,harvest:2,reserve:4000,birthChecks:4,qThreat:2},'Test large transfer cap against costly smaller soldiers; higher size sacrifices contest priority.'],
  [2,'Raider Scout',{size:740,threat:3,food:1,stay:false,reserve:4200,birthChecks:3,qThreat:3},'Use a lighter compact attack-and-roam controller, balanced by stronger queen reserve.'],
  [2,'Raider Nurse',{size:950,threat:3,food:2,share:140,fill:0.9,reserve:4500,birthChecks:3,qThreat:2},'Test donation from defended workers to reduce coma-induced population collapse.'],
  [2,'Raider Royal Guard',{size:1000,threat:3,food:2,reserve:5000,birthChecks:4,qThreat:6,qHits:2,qFood:2},'Broaden queen attack coverage to recover energy from enemies; keep workers roaming.'],
 ],
 3:[
  [0,'Fortress Drain Guard',{size:1500,drain:600,attackFirst:true,threat:4,food:2,reserve:5000},'Fortress survived all thirty games but stole only 1990 mean energy. Cache surplus energy before attack to create theft capacity; preserve queen.'],
  [0,'Fortress Stalker',{size:1500,pursuit:2,attackFirst:true,threat:4,food:2,reserve:5200},'Use local FIFO enemy events to steer when moving; no global enemy coordinates.'],
  [0,'Fortress Interceptor',{size:1250,threat:6,food:1,hits:2,attackFirst:true,drain:450,reserve:5000},'Broader front coverage and earlier attacks, with lighter soldiers to win movement contests.'],
  [0,'Fortress Royal Raid',{size:1400,threat:3,food:2,reserve:4700,qThreat:6,qDrain:1800,qHits:2},'Let the queen actively drain nearby enemies when its reserve and storage allow; retain defensive soldiers.'],
  [0,'Fortress Resupply',{size:1450,threat:3,food:3,share:240,fill:0.88,reserve:5000,qThreat:3},'Nurse variants in round two remained undefeated; test donation with better soldier bodies.'],
  [0,'Fortress Endurance',{size:2000,threat:2,food:2,harvest:2,fill:0.95,reserve:4600,qThreat:2},'Large body survives long gaps in food and lowers scan cost. Compare a survival-oriented child with offensive alternatives.'],
  [1,'Heavy Pursuer',{size:1700,pursuit:3,threat:4,attackFirst:true,food:2,reserve:4500},'Raiders won once by outlasting weak Grazer; test searching for contact using three FIFO observations.'],
  [1,'Heavy Drainer',{size:1700,drain:750,attackFirst:true,threat:4,food:3,reserve:4500},'Large body gives 1105 attack cap; make room for actual theft by dropping a local reserve before a strike.'],
  [1,'Heavy Shock Troops',{size:2200,threat:4,food:3,harvest:2,drain:850,attackFirst:true,reserve:4000},'One large hit can disable smaller workers and the high body improves endurance; test spawn investment tradeoff.'],
  [1,'Heavy Nomad',{size:1700,threat:3,food:2,stay:false,pursuit:1,attackFirst:true,reserve:4700},'Move more often to reach resource patches and enemy sightings instead of remaining near home.'],
  [1,'Heavy Hunter Queen',{size:1600,threat:4,food:2,attackFirst:true,reserve:4600,qThreat:5,qDrain:1600,qHits:2},'Aggressive queen checks more adjacent directions and occasionally frees storage to drain enemies.'],
  [2,'Refit Fast Predator',{size:1050,threat:4,food:2,attackFirst:true,drain:400,reserve:4800},'Refit was unbeaten and queen survived all matches; economical worker can beat larger targets to contested moves.'],
  [2,'Refit Explorer',{size:1150,threat:3,food:3,pursuit:2,attackFirst:true,reserve:4900},'Shorter scan loop plus local event-guided movement seeks encounters without forfeiting food.'],
  [2,'Refit Cooperative Assault',{size:1300,threat:3,food:2,share:180,fill:0.9,attackFirst:true,reserve:4800},'Combine donation and first-strike ordering to preserve teammates without intentional friendly attacks.'],
  [2,'Refit Sweeper',{size:1150,threat:6,food:1,attackFirst:true,hits:3,drain:400,reserve:5000},'Trade movement cadence for broad local combat and three guarded repeated strikes.'],
  [2,'Refit Conservative',{size:1350,threat:2,food:4,harvest:2,fill:0.93,reserve:5050,qThreat:1},'Prioritize foraging and survival to distinguish genuine offensive gains from endurance alone.'],
 ],
 4:[
  [0,'Predator Longstride',{size:1200,threat:3,food:2,drain:450,burst:3,reserve:4700,qBurst:2},'Only Predator won in round three. Retain energy-cache combat, increase range with persistent three-step travel to find more enemies.'],
  [0,'Predator Vanguard',{size:850,threat:3,drain:320,food:1,burst:3,stay:false,reserve:4800,qFood:3},'Faster smaller attack-first workers expand while the queen preserves a strong reserve; test cheaper spawn overhead and contest priority.'],
  [0,'Predator Ambusher',{size:1250,threat:5,hits:3,food:2,drain:500,reserve:4600,qThreat:3},'Focus on actual combat with more covered directions and guarded repeated strikes.'],
  [0,'Predator Northbound',{size:1050,rotation:2,reverse:false,threat:4,food:3,drain:350,burst:2,qFood:4,reserve:4750},'Change the inherited southward directional bias, test broader queen food search and cache-before-hit.'],
  [0,'Predator Rescue',{size:1150,threat:3,food:2,share:180,fill:0.88,drain:400,burst:2,reserve:4900},'Combine economical movement, surplus donation, and the successful predator tactic; tests cooperation with offensive headroom.'],
  [0,'Predator High Guard',{size:1400,threat:3,food:3,drain:500,harvest:3,reserve:5100,qFood:4,qThreat:2},'Increase body and refueling cadence; retain queen rather than repeatedly risking her capacity.'],
  [1,'Shock Lancers',{size:2400,threat:3,food:2,drain:950,burst:3,harvest:2,reserve:4100,qFood:3},'Shock Troops had high stored energy but no wins. Shorter scans and directional bursts seek encounters; heavy attack capacity remains.'],
  [1,'Shock Medium',{size:1750,threat:4,food:3,drain:650,burst:2,reserve:4500,qFood:3},'Bring high-energy soldiers down in size to hatch more cheaply and win contests against heavier workers.'],
  [1,'Shock Forage',{size:2100,threat:2,food:4,drain:650,attackFirst:true,burst:2,fill:0.94,reserve:4200,qFood:4},'Favor resource acquisition and stored energy while retaining a limited attack-first guard.'],
  [1,'Shock Rapid Attack',{size:2000,threat:4,food:1,drain:0,hits:3,stay:false,burst:3,reserve:4300,qFood:2},'Remove the slow caching setup, attack before harvesting, then travel quickly. Compare whether action cadence matters more than headroom.'],
  [1,'Shock Royal Patrol',{size:1850,threat:3,food:2,drain:650,burst:2,reserve:4550,qThreat:4,qFood:3,qBurst:3},'Keep queen mobile and defend locally; more movement attempts expose the colony to fresh energy and foes.'],
  [2,'Conservative Expedition',{size:1350,threat:2,food:4,burst:3,fill:0.9,reserve:4800,qFood:4,qBurst:2},'Round-three conservative had 12.2 active workers and high final energy; explore beyond nearby exhausted food.'],
  [2,'Conservative Relay',{size:1400,threat:2,food:3,share:220,fill:0.9,burst:2,reserve:4950,qFood:4},'Resupply variants donated substantially and remained undefeated; test local revival and distributed energy without broad combat.'],
  [2,'Conservative Heavy',{size:1850,threat:2,food:4,harvest:3,fill:0.95,reserve:4600,qFood:4,burst:2},'Larger bodies retain energy through barren terrain and harvest more per action.'],
  [2,'Conservative Hasty',{size:1050,threat:2,food:2,harvest:2,stay:false,burst:4,reserve:4700,qFood:3},'Compare fast expansion to the parent’s slower gather-and-fill strategy.'],
  [2,'Conservative Balanced',{size:1450,threat:3,food:3,rotation:0,reverse:false,attackFirst:true,fill:0.9,reserve:4950,qFood:4,burst:2},'Test balanced first-strike order, new bearing, and more efficient exploration while retaining a food-based economy.'],
 ],
};
function cohort(n){const prior=n===1?require('../tournament/tuned/generation-2.json'):JSON.parse(fs.readFileSync(path.join(out,`generation-${n-1}.json`),'utf8'));
 const top=prior.leaderboard.slice(0,3).map(r=>prior.entrants.find(e=>e.id===r.id));if(!configs[n]||configs[n].length!==16)throw Error('Round not yet authored');
 return configs[n].map(([p,name,patch,rationale],i)=>S.make(top[p],`s${n}-${String(i+1).padStart(2,'0')}`,name,patch,rationale));}
if(require.main===module){const n=Number(process.argv[2]);const c=cohort(n);fs.writeFileSync(path.join(out,`cohort-${n}.json`),JSON.stringify(c,null,2)+'\n');console.log(c.map(x=>[x.id,x.parent,x.name]));}
module.exports={cohort,configs};
