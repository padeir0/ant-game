#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const E=require('./victory-experiments'),C=require('../src/config'),B=require('../src/colonies');
const root=path.resolve(__dirname,'../tournament/victory-experiments');
const names=Object.fromEntries(B.builtins().map(c=>[c.id,c.name.split(' (')[0]]));names.passive='Passive Queen';
const sum=xs=>xs.reduce((a,b)=>a+b,0),avg=xs=>xs.length?sum(xs)/xs.length:0;
const winner=r=>r.winner===null?null:[r.a,r.b][r.winner];
const share=(r,i)=>{const total=sum(r.teams.map(t=>t.energy));return total?r.teams[i].energy/total:.5;};
function stats(rows){
 const contacts=rows.filter(r=>r.contacts),mf=rows.filter(r=>r.victoryType==='military');
 const groups=new Map();
 for(const r of rows){const k=[r.type,r.seed,...[r.a,r.b].sort()].join('|');const g=groups.get(k)??[];g.push(r);groups.set(k,g);}
 const pairs=[...groups.values()].filter(g=>g.length===2);
 return {games:rows.length,military:mf.length,resource:rows.filter(r=>r.victoryType==='resource').length,draws:rows.filter(r=>r.winner===null).length,
  sameWinnerMirrors:pairs.filter(g=>winner(g[0])!==null&&winner(g[0])===winner(g[1])).length,mirroredPairs:pairs.length,
  meanCycles:avg(rows.map(r=>r.cycles)),meanStartPath:avg(rows.map(r=>r.startPath??0)),meanInitialGround:avg(rows.map(r=>r.initial)),net:sum(rows.map(r=>r.net)),
  depletionFraction:avg(rows.map(r=>r.net/r.initial)),meanFinalEnergy:avg(rows.map(r=>sum(r.teams.map(t=>t.energy)))),meanFinalAwake:avg(rows.map(r=>sum(r.teams.map(t=>t.awake)))),
  meanDominantShare:avg(rows.map(r=>Math.max(share(r,0),share(r,1)))),
  noContact:contacts.length===rows.length?contacts.filter(r=>sum(r.contacts)===0).length:null,
  enemyAttackGames:contacts.length===rows.length?contacts.filter(r=>sum(r.enemyAttacks)>0).length:null,
  militaryWithoutVictorsTheft:contacts.length===rows.length?mf.filter(r=>r.enemyStolen[r.winner]===0).length:null,
  meanEnemyAttackIntents:contacts.length===rows.length?avg(rows.map(r=>sum(r.enemyAttacks))):null};
}
function ranking(rows){
 const m={};
 for(const r of rows)for(let i=0;i<2;i++){
  const id=[r.a,r.b][i],s=m[id]??={id,name:names[id],games:0,military:0,resource:0,loss:0,draw:0,energyShare:0};
  s.games++;s.energyShare+=share(r,i);
  if(r.winner===i)s[r.victoryType]++;else if(r.winner===null)s.draw++;else s.loss++;
 }
 return Object.values(m).map(s=>({...s,points:s.military+s.resource+s.draw*.5,energyShare:s.energyShare/s.games})).sort((a,b)=>b.points-a.points||b.energyShare-a.energyShare||a.id.localeCompare(b.id));
}
function group(rows){return {overall:stats(rows),rankings:ranking(rows),maps:Object.fromEntries(Object.keys(C.MAP_TYPES).filter(t=>rows.some(r=>r.type===t)).map(t=>{const rs=rows.filter(r=>r.type===t);return [t,{...stats(rs),rankings:ranking(rs)}];}))};}
function passiveStats(rows){
 const by=rs=>({games:rs.length,engineMilitary:rs.filter(r=>winner(r)!=='passive'&&r.victoryType==='military').length,engineResource:rs.filter(r=>winner(r)!=='passive'&&r.victoryType==='resource').length,passiveMilitary:rs.filter(r=>winner(r)==='passive'&&r.victoryType==='military').length,passiveResource:rs.filter(r=>winner(r)==='passive'&&r.victoryType==='resource').length,draws:rs.filter(r=>r.winner===null).length,noContact:rs.filter(r=>sum(r.contacts)===0).length,enemyAttackGames:rs.filter(r=>sum(r.enemyAttacks)>0).length});
 return {overall:by(rows),maps:Object.fromEntries(Object.keys(C.MAP_TYPES).map(t=>[t,by(rows.filter(r=>r.type===t))])),colonies:Object.fromEntries(B.builtins().map(c=>[c.id,{name:names[c.id],...by(rows.filter(r=>r.a===c.id||r.b===c.id)),maps:Object.fromEntries(Object.keys(C.MAP_TYPES).map(t=>[t,by(rows.filter(r=>r.type===t&&(r.a===c.id||r.b===c.id)))]))}]))};
}
function build(data){
 const baseline=E.archiveBaseline(),old=new Map(baseline.map(r=>[E.key(r),r])),extended=new Map(data.extended.map(r=>[E.key(r),r]));
 assert.equal(baseline.length,extended.size);
 // Every originally archived 32k match is verified against the same real
 // trajectory before extracting diagnostic contact counts.
 const standard=baseline.map(r=>{
  const e=extended.get(E.key(r));E.verifyExtended(e,old);
  const at=e.timeline.find(x=>x.cycle===r.cycles);
  return {...r,contacts:at.contacts,enemyAttacks:at.enemyAttacks,enemyStolen:at.enemyStolen,startPath:e.startPath};
 });
 const compare=(rs,baseRows)=>({games:rs.length,militaryBefore:baseRows.filter(r=>r.victoryType==='military').length,militaryAfter:rs.filter(r=>r.victoryType==='military').length,winnersChanged:rs.filter(r=>winner(r)!==winner(old.get(E.key(r)))).length});
 const matched=Object.fromEntries(['small','close','open-maze','extended'].map(v=>{
  const rows=data[v],keys=new Set(rows.map(E.key)),baseRows=standard.filter(r=>keys.has(E.key(r)));
  assert.equal(rows.length,baseRows.length);
  return [v,{overall:compare(rows,baseRows),maps:Object.fromEntries(Object.keys(C.MAP_TYPES).filter(t=>rows.some(r=>r.type===t)).map(t=>[t,compare(rows.filter(r=>r.type===t),baseRows.filter(r=>r.type===t))]))}];
 }));
 const priorDraws=data.extended.filter(r=>old.get(E.key(r)).victoryType!=='military');
 const trajectory=[32000,64000,96000,128000].map(cycle=>{
  const at=priorDraws.map(r=>({r,s:r.timeline.filter(x=>x.cycle<=cycle).at(-1)}));
  const shares=at.map(({s})=>Math.max(share(s,0),share(s,1))).sort((a,b)=>a-b);
  return {cycle,games:at.length,endedMilitary:at.filter(({r})=>r.victoryType==='military'&&r.cycles<=cycle).length,
   meanDominantEnergyShare:avg(shares),medianDominantEnergyShare:(shares[Math.floor((shares.length-1)/2)]+shares[Math.ceil((shares.length-1)/2)])/2,
   shareAtLeast75:shares.filter(x=>x>=.75).length,meanHeldEnergy:avg(at.map(({s})=>sum(s.teams.map(t=>t.energy)))),
   sameEnergyLeader:at.filter(({r,s})=>{const b=old.get(E.key(r));return b.winner!==null&&s.teams[b.winner].energy>s.teams[1-b.winner].energy;}).length};
 });
 return {profile:C.DEFAULT,seeds:E.seeds,measuredGames:sum(Object.values(data).map(x=>x.length)),rescoredGames:baseline.length,
  standard:group(standard),passive:passiveStats(data.passive),variants:Object.fromEntries(['small','close','open-maze','extended'].map(v=>[v,group(data[v])])),matched,trajectory};
}
const pct=x=>(100*x).toFixed(1)+'%',num=x=>Math.round(x).toLocaleString('en-US'),fmt=x=>x===null?'—':String(x);
function render(s){
 const lines=['# Stage 20 — victory types and controlled experiments','',
  '**Rule:** Military victory takes precedence when only one colony remains active after an entire cycle commit. Otherwise, at the cap, greater total current ant energy wins a resource victory. Equal energy or simultaneous inactivity draws. Comatose ants are not active; unowned ground energy, cumulative harvest and ant counts do not count toward scoring. No policy, cost, latency, or default geometry was changed.','',
  '## Design and scope','',
  'The original 252 stage-19 games are rescored exactly; their first 32,000 cycles have also been independently reproduced in the extended experiment (same early end, energy, populations, ground depletion and aggregate metrics). The '+s.measuredGames+' newly measured games use the two original holdout seeds, both seating orders and the unchanged seven policies. Passive controls use a stationary 16,000-energy queen executing one free mov repeatedly; it does not fight, forage, spawn or spend energy. Small maps are 32×32 with unchanged terrain/resource parameters and normal far placements. Close starts retain the 64×64 terrain, original first start and valid second start at exactly three shortest-path steps. The wall-free control removes all Maze walls while preserving exact original resource tiles and starts; the longer matches retain all standard geometry and run to 128,000 or military termination. These are diagnostic settings only.','',
  '## New standard rankings (32,000 cycles)','',
  'Points = military wins + resource wins + half draws; ties broken by mean final energy share for this report only. The match itself draws on exact energy equality.','',
  '| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |','|---:|---|---:|---:|---:|---:|---:|---:|'];
 function rankings(rs){rs.forEach((r,i)=>lines.push('| '+[i+1,r.name,r.military,r.resource,r.draw,r.loss,r.points,pct(r.energyShare)].join(' | ')+' |'));}
 rankings(s.standard.rankings);
 for(const [t,r] of Object.entries(s.standard.maps)){lines.push('','### '+C.MAP_TYPES[t].name,'','| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |','|---:|---|---:|---:|---:|---:|---:|---:|');rankings(r.rankings);}
 lines.push('','## Geometry and duration controls','','| Variant / map | Games | Military | Resource | Draw | No enemy contact | Enemy attack games | Mean initial path |','|---|---:|---:|---:|---:|---:|---:|---:|');
 for(const [v,r] of [['standard',s.standard],...Object.entries(s.variants)])for(const [t,g] of [['overall',r.overall],...Object.entries(r.maps)])lines.push('| '+[v+' / '+t,g.games,g.military,g.resource,g.draws,fmt(g.noContact),fmt(g.enemyAttackGames),g.meanStartPath.toFixed(1)].join(' | ')+' |');
 lines.push('','Contact is an active observer’s adjacent enemy tag (including possibly comatose bodies), not long-range sightings. Enemy attack counts refer to resolved attack intents targeting an enemy, not every attempted opcode. The sum of stolen energy counts repeated transfers, not unique resources. Military wins are elimination wins even if an opponent exhausted itself: zero-theft military wins below are cases where the victor never stole any enemy energy.','',
 '| Variant | Military without victor theft | Mirror pairs with same winner | Mean ground depletion | Mean final colony energy (both) | Mean active population (both) |','|---|---:|---:|---:|---:|---:|');
 for(const [v,r] of [['standard',s.standard],...Object.entries(s.variants)]){const g=r.overall;lines.push('| '+[v,g.militaryWithoutVictorsTheft,g.sameWinnerMirrors+'/'+g.mirroredPairs,pct(g.depletionFraction),num(g.meanFinalEnergy),g.meanFinalAwake.toFixed(1)].join(' | ')+' |');}
 lines.push('','### Matched outcome changes','','| Variant | Matched games | Baseline military | Experimental military | Different winner from standard |','|---|---:|---:|---:|---:|');
 for(const [v,g] of Object.entries(s.matched)){const r=g.overall;lines.push('| '+[v,r.games,r.militaryBefore,r.militaryAfter,r.winnersChanged].join(' | ')+' |');}
 lines.push('','## Passive opponent controls','','| Map | Games | Engine military | Engine resource | Passive military | Passive resource | Draw | No contact |','|---|---:|---:|---:|---:|---:|---:|---:|');
 for(const [t,r] of [['overall',s.passive.overall],...Object.entries(s.passive.maps)])lines.push('| '+[t,r.games,r.engineMilitary,r.engineResource,r.passiveMilitary,r.passiveResource,r.draws,r.noContact].join(' | ')+' |');
 lines.push('','| Colony | Rich Cave military / 4 | Desert military / 4 | Maze military / 4 | All wins / 12 |','|---|---:|---:|---:|---:|');
 for(const r of Object.values(s.passive.colonies))lines.push('| '+[r.name,r.maps['rich-cave'].engineMilitary,r.maps.desert.engineMilitary,r.maps.maze.engineMilitary,r.engineMilitary+r.engineResource].join(' | ')+' |');
 lines.push('','## Extended trajectory: the originally drawn matches','','All rows refer to the same originally drawn cohort; outcomes that have terminated are carried forward as absorbing final states for descriptive statistics, not simulated further. Leader retention compares the actual current energy leader with the 32k leader.','',
 '| Cycle | Games | Military terminations since 32k | Median leading energy share | At least 75% share | Mean remaining combined energy | Same energy leader as 32k |','|---:|---:|---:|---:|---:|---:|---:|');
 for(const r of s.trajectory)lines.push('| '+[num(r.cycle),r.games,r.endedMilitary,pct(r.medianDominantEnergyShare),r.shareAtLeast75,num(r.meanHeldEnergy),r.sameEnergyLeader].join(' | ')+' |');
 lines.push('','## Rankings by experiment','','Controls are not new default settings. All tables use both seeds/seats.','');
 for(const [v,g] of Object.entries(s.variants)){lines.push('### '+v,'','| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |','|---:|---|---:|---:|---:|---:|---:|---:|');rankings(g.rankings);lines.push('');}
 const std=s.standard.overall,maze=s.standard.maps.maze,long=s.variants.extended,close=s.variants.close,small=s.variants.small,open=s.variants['open-maze'].overall;
 lines.push('## Conclusions','','- **The old draw rate hid inequality.** The resource rule resolves all '+s.rescoredGames+' archived games, while those games contain just '+std.military+' military victories. Shock Lancers lead the standard tournament with '+s.standard.rankings[0].points+' points out of 72; '+std.sameWinnerMirrors+' of '+std.mirroredPairs+' mirrored pairs have the same winner. The seeds are fixed, so this does not demonstrate universal dominance.','- **Maze has a severe encounter bottleneck.** '+maze.noContact+' of '+maze.games+' standard Maze games have no adjacent enemy contact. Even at 128k, '+long.maps.maze.noContact+' have no contact. The passive queen is never contacted in '+s.passive.maps.maze.noContact+' of '+s.passive.maps.maze.games+' Maze trials. The standard initial walkable path averages '+maze.meanStartPath.toFixed(0)+' tiles; at close spawns '+close.maps.maze.military+' Maze games yield military victories; wall removal yields '+open.military+'.','- **Longer time is much less effective than more opportunities for contact.** The 128k cap yields '+long.overall.military+' military wins versus '+std.military+' standard, while 32×32 yields '+small.overall.military+' and three-step starts yield '+close.overall.military+'. Extra cycles still change '+s.matched.extended.overall.winnersChanged+' resource/military winners, so energy leadership at 32k is not a permanent ranking.','- **The game is not uniformly balanced and combat is not intrinsically ineffective.** In close trials every game sees enemy contact; the passive queen is eliminated in '+s.passive.overall.engineMilitary+' games. The geometry controls indicate an encounter-rate/search problem, while some games sustain combat without a knockout. I recommend testing an upper bound on the initial shortest-path distance (rather than automatically adopting three-step starts, which may overemphasize immediate queen combat), then retuning acquisition/retention and pursuit under the new score. The controls do not change default geometry.','');
 lines.push('## Reproduce and interpret','','Run `node tools/victory-experiments.js --jobs=8`, then `node tools/victory-report.js` and `npm test`. Raw JSONL includes result type, initial paths, positions, initial ground energy, final counters, team energies, instruction fees, enemy contacts and attacks, and 8k checkpoints. Every checkpoint reconciles energy and fees. This is a controlled comparison over two fixed seeds, not a confidence interval over the space of maps. Smaller maps simultaneously change total resources, geometry and start separation. Close starts change the second site’s resource neighborhood; wall removal changes navigability, not resource tiles or initial positions. Resource victory rewards stored energy at the cap, which may incentivize hoarding rather than activity; retuning against it was not part of this experiment.','');
 return lines.join('\n').trimEnd()+'\n';
}
function loadData(dir=root){return Object.fromEntries(E.variants.map(v=>[v,E.read(path.join(dir,v+'.jsonl'))]));}
if(require.main===module){const s=build(loadData());fs.writeFileSync(path.join(root,'summary.json'),JSON.stringify(s,null,2)+'\n');fs.writeFileSync(path.join(root,'README.md'),render(s));console.log('New measured games',s.measuredGames,'rescored',s.rescoredGames);}
module.exports={build,render,loadData};
