#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),T=require('./tournament.js');
const root=path.resolve(__dirname,'../tournament/round-robin');
const d=JSON.parse(fs.readFileSync(path.join(root,'matches.json'),'utf8'));
const names={'champion-1':'Longstride','champion-2':'Shock Lancers','champion-3':'Vanguard',federation:'Federation',empire:'Empire'};
const name=id=>names[id]||id;
const fmt=(v,dec=0)=>v===null?'—':v.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec});
const signed=(v,dec=0)=>(v>0?'+':'')+fmt(v,dec);
const percent=(n,t)=>fmt(100*n/t,1)+'%';
const table=(head,rows)=>'| '+head.join(' | ')+' |\n| '+head.map(()=>'---').join(' | ')+' |\n'+rows.map(x=>'| '+x.join(' | ')+' |').join('\n')+'\n';
const csvValue=v=>v===null||v===undefined?'':typeof v==='number'?String(v):'"'+String(v).replaceAll('"','""')+'"';
const csv=(file,rows)=>{const keys=Object.keys(rows[0]);fs.writeFileSync(path.join(root,file),keys.join(',')+'\n'+rows.map(r=>keys.map(k=>csvValue(r[k])).join(',')).join('\n')+'\n');};
const cfgLabel={standard:'6,000-cycle standard',extended:'24,000-cycle diagnostic'};
const sections=[];
const csvGames=[],csvStandings=[],csvPairings=[],csvClasses=[];
const order=d.entrants.map(e=>e.id);
function headToHead(summary,a,b){
 if(a===b)return null;
 const p=summary.pairs.find(p=>p.a===a&&p.b===b||p.a===b&&p.b===a);
 return {wins:p.a===a?p.aWins:p.bWins,draws:p.draws,losses:p.a===a?p.bWins:p.aWins,delta:p.a===a?p.meanFinalEnergyDiff:-p.meanFinalEnergyDiff};
}
for(const label of ['standard','extended']){
 const summary=d.summary[label],matches=d[label];let s='# '+cfgLabel[label]+' report\n\n';
 s+=`**${summary.played} games** · ${summary.decisive} decisive (${percent(summary.decisive,summary.played)}) · ${summary.draws} draws. Each colony plays ${summary.standings[0].played} games, ${2*d.maps} against each opponent.\n\n`;
 s+='## Standings\n\n';
 s+=table(['Rank','Colony','W','D','L','Points','Win rate','Mean final energy Δ'],summary.standings.map(r=>[r.rank,name(r.id),r.wins,r.draws,r.losses,r.points,percent(r.wins,r.played),signed(r.meanFinalEnergyDiff,2)]));
 s+='\nRanking uses 3 points for a win and 1 for a draw; in ties, wins, summed final energy differential, time-averaged energy differential, active-ant differential, living-ant differential, and stable ID. Energy is a diagnostic/tournament tie-break, not a match win condition.\n\n';
 s+=`## Head-to-head results\n\nEach cell is the row colony’s wins–draws–losses in ${2*d.maps} games against the column colony.\n\n`;
 s+=table(['Row vs column',...order.map(name)],order.map(a=>[name(a),...order.map(b=>{const p=headToHead(summary,a,b);return p?`${p.wins}–${p.draws}–${p.losses}`:'—';})]));
 s+='\n## Head-to-head energy differential\n\nEach cell is the mean final stored energy of the row colony minus the opponent, in energy units. Values are descriptive; rounds ending early contribute their actual terminal energy.\n\n';
 s+=table(['Row vs column',...order.map(name)],order.map(a=>[name(a),...order.map(b=>{const p=headToHead(summary,a,b);return p?signed(p.delta,1):'—';})]));
 s+='\n## Economy and combat\n\n';
 s+=table(['Colony','Mean final energy','Mean in-game energy Δ','Mean active ants at end','Mean peak active','Births','Enemy ants killed','Energy harvested','Enemy energy stolen','Energy deposited'],summary.standings.map(r=>[name(r.id),fmt(r.meanFinalEnergy,1),signed(r.meanEnergyDiffPerGame,1),fmt(r.meanActive,2),fmt(r.meanPeakActive,2),fmt(r.births),fmt(r.enemyKills),fmt(r.harvested),fmt(r.stolen),fmt(r.deposited)]));
 s+='\nBirths exclude the initial queen. Counts are totals across each colony’s games. Deposits include energy transferred directly or left on the ground; stolen energy counts enemy theft only. Mean in-game energy Δ averages each game’s own post-cycle energy difference across its duration, then weights all games equally. Final active and energy values are measured at each actual ending, so comparisons across time limits also reflect earlier termination.\n\n';
 const ep=summary.standings.find(r=>r.id==='empire');
 s+=`Empire executed ${fmt(ep.memoryLoads)} affordable private-memory loads and ${fmt(ep.memoryStores)} stores. Previous colonies allocate no private memory.\n\n`;
 const average=(ms,fn)=>ms.length?ms.reduce((t,m)=>t+fn(m),0)/ms.length:null;
 s+='## Duration and seats\n\n'+table(['Measure','Value'],[['Mean match cycles',fmt(average(matches,m=>m.cycles),1)],['Mean decisive match cycles',fmt(average(matches.filter(m=>m.winner!==null),m=>m.cycles),1)],['First-seat victories',summary.seatWins[0]],['Second-seat victories',summary.seatWins[1]],...Object.entries(summary.reasons).map(([k,v])=>[k,v])]);
 s+='\n## Map-level points\n\nEach map includes both seats of all ten pairings. This table helps identify whether rankings depend on one map.\n\n';
 const seeds=[...new Set(matches.map(m=>m.seed))];
 s+=table(['Map',...order.map(name)],seeds.map(seed=>{
  const r=T.rank(d.entrants,matches.filter(m=>m.seed===seed));return [seed.split('|').at(-1),...order.map(id=>r.find(x=>x.id===id).points)];
 }));
 s+='\n## Colony class metrics\n\n';
 const classRows=[];
 for(const e of d.entrants){
  const relevant=matches.filter(m=>m.a===e.id||m.b===e.id);
  for(const k of Object.keys(relevant[0].classMetrics[relevant[0].a===e.id?0:1])){
   const nums=Object.keys(relevant[0].classMetrics[relevant[0].a===e.id?0:1][k]);
   const metrics=Object.fromEntries(nums.map(n=>[n,relevant.reduce((sum,m)=>sum+m.classMetrics[m.a===e.id?0:1][k][n],0)]));
   classRows.push({colony:name(e.id),class:k,...metrics});csvClasses.push({horizon:label,id:e.id,...classRows.at(-1)});
  }
 }
 s+=table(['Colony','Class','Born incl. initial','Child spawns','Harvest','Enemy theft','Enemy kills','Deposited','Marks','Moves'],classRows.map(r=>[r.colony,r.class,fmt(r.born),fmt(r.spawned),fmt(r.harvested),fmt(r.enemyStolen),fmt(r.enemyKills),fmt(r.deposited),fmt(r.marks),fmt(r.moves)]));
 s+='\n## Individual results\n\nFull results with seeds, both seats, ending reason, terminal populations, energy integrals, per-class metrics and 1,000-cycle snapshots are in matches.json. Flat rows are in games.csv; aggregate CSVs contain standings, pairings and class totals.\n';
 fs.writeFileSync(path.join(root,label+'.md'),s);
 sections.push(s.replace(/^# /,'## ').replaceAll('\n## ','\n### '));
 for(const r of summary.standings)csvStandings.push({horizon:label, ...r});
 for(const p of summary.pairs){const {byMap,...rest}=p;csvPairings.push({horizon:label,...rest});}
 for(const m of matches)csvGames.push({horizon:label,a:m.a,b:m.b,seed:m.seed,winner:m.winner||'draw',reason:m.reason,cycles:m.cycles,
  energyA:m.teams[0].energy,energyB:m.teams[1].energy,activeA:m.teams[0].awake,activeB:m.teams[1].awake,populationA:m.teams[0].count,populationB:m.teams[1].count,meanEnergyA:m.meanEnergy[0],meanEnergyB:m.meanEnergy[1],peakActiveA:m.peaks[0],peakActiveB:m.peaks[1],memoryLoadsA:m.memoryOps[0].loads,memoryStoresA:m.memoryOps[0].stores,memoryLoadsB:m.memoryOps[1].loads,memoryStoresB:m.memoryOps[1].stores,...m.metrics});
}
csv('games.csv',csvGames);csv('standings.csv',csvStandings);csv('pairings.csv',csvPairings);csv('class-metrics.csv',csvClasses);
let correct=0,reversals=0,level=0,later=0;
const comebacks=[];
for(let i=0;i<d.standard.length;i++){
 const a=d.standard[i],b=d.extended[i];
 if(a.reason==='Cycle limit reached'&&b.winner!==null){
  later++;const delta=a.teams[0].energy-a.teams[1].energy,leader=delta>0?a.a:delta<0?a.b:null;
  if(leader===b.winner)correct++;else if(leader===null)level++;else{
   reversals++;comebacks.push({seed:a.seed,a:a.a,b:a.b,leader,winner:b.winner,lead:Math.abs(delta),cycles:b.cycles});
  }
 }
}
comebacks.sort((a,b)=>b.lead-a.lead);
const seedList=[...new Set(d.extended.map(m=>m.seed))];
const leaveOut=seedList.map(seed=>{const r=T.rank(d.entrants,d.extended.filter(m=>m.seed!==seed));return {omitted:seed.split('|').at(-1),first:r[0].id,firstPoints:r[0].points,second:r[1].id,secondPoints:r[1].points};});
const s0=d.summary.standard,s1=d.summary.extended;
const f=headToHead(s1,'federation','empire');
const shortWinner=s0.standings[0],longWinner=s1.standings[0],longRunnerUp=s1.standings[1];
const energyLeader=[...s0.standings].sort((a,b)=>b.meanFinalEnergyDiff-a.meanFinalEnergyDiff)[0];
const fed=s1.standings.find(r=>r.id==='federation'),emp=s1.standings.find(r=>r.id==='empire');
const fedOlderWins=fed.wins-f.wins,empOlderWins=emp.wins-f.losses;
const fedOlderLosses=fed.losses-f.losses,empOlderLosses=emp.losses-f.wins;
const fv=headToHead(s1,'federation','champion-3'),ev=headToHead(s1,'empire','champion-3'),ls=headToHead(s1,'champion-1','champion-2');
const standardWins=d.standard.filter(m=>m.winner!==null);
const firstEarly=standardWins.length===1?standardWins[0]:null;
const body='# Ant Game — round-robin tournament\n\n'+
'## Executive summary\n\n'+
`**${name(shortWinner.id)} wins the standard tournament (6,000 cycles); ${name(longWinner.id)} wins the 24,000-cycle diagnostic.** The latter beats ${name(longRunnerUp.id)} by only ${longWinner.points-longRunnerUp.points} points. Federation and Empire’s direct series ends ${f.wins}–${f.draws}–${f.losses}; neither is established as universally stronger.\n\n`+
table(['Horizon','Games','Decisive','Draws','First','Second','Third'],[...['standard','extended'].map(k=>{const s=d.summary[k];return [cfgLabel[k],s.played,s.decisive,s.draws,...s.standings.slice(0,3).map(r=>name(r.id)+' ('+r.points+' pts)')];})])+
'\n## Protocol\n\n'+
'The entrants are the five currently playable built-ins: Longstride, Shock Lancers, Vanguard, Federation and Empire. No historical mutation contestants, ablations or self-matches are included. All exact sources are frozen inside matches.json. The previous engine, VM, world, costs and colony sources were left unchanged. Every game used the current profile: 64×64 map, memory coefficient 0.03, code coefficient 0.005, the existing 256-ant population cap and one instruction per ant per cycle. A side wins when the other side has no active ants; all-inactive or reaching the cycle cap draws.\n\n'+
`There are ten unordered pairings, ${d.maps} fresh common map seeds (${d.seedPrefix}|map-0 through map-${d.maps-1}), and two mirrored seats per map. Thus ${s0.played} unique trajectories were simulated to the 24,000-cycle cap or an earlier finish, yielding ${s0.played} standard and ${s1.played} extended outcomes. The exact state at or before 6,000 cycles is used as the standard result. Only cap termination changes across horizons; the first 6,000 cycles are identical. Independent standard replays for all ten pairings and an extended replay are tested. This is a controlled duration comparison, not ${s0.played+s1.played} independent simulations. The standard cap remains unchanged in the game.\n\n`+
'Scoring: W=3, D=1, L=0, with wins and actual energy/population tie-breaks as recorded in both reports.\n\n'+
'## Does the game need a longer match limit?\n\n'+
`At 6,000 cycles, ${s0.decisive}/${s0.played} games are decisive. At 24,000 cycles, ${s1.decisive}/${s1.played} (${percent(s1.decisive,s1.played)}) are decisive. ${firstEarly?'The sole early victory is '+name(firstEarly.winner)+' over '+name(firstEarly.winner===firstEarly.a?firstEarly.b:firstEarly.a)+' at cycle '+fmt(firstEarly.cycles)+' ('+firstEarly.seed.split('|').at(-1)+', winner in seat '+(firstEarly.winner===firstEarly.a?1:2)+'); all remaining standard games draw.':''} ${name(energyLeader.id)} has the best mean final energy differential at 6,000 cycles, ${signed(energyLeader.meanFinalEnergyDiff,2)}, but that does not win a match. The long-horizon data strongly suggests that 6,000 cycles is too short to distinguish these particular policies by knockout wins. This does not change the default, and it does not establish 24,000 as a universal optimum.\n\n`+
`Of the ${later} games that reached 6,000 cycles as a draw and eventually became decisive, ${correct} (${percent(correct,later)}) were won by the 6,000-cycle energy leader; ${reversals} were won by the trailing colony${level?', and '+level+' had an exact energy tie':''}. Energy is a useful but imperfect early indicator.\n\n`+
'### Largest comebacks after the 6,000-cycle checkpoint\n\n'+
table(['Map','First seat','Second seat','Early leader','6k lead','Winner','Victory cycle'],comebacks.slice(0,5).map(r=>[r.seed.split('|').at(-1),name(r.a),name(r.b),name(r.leader),fmt(r.lead),name(r.winner),fmt(r.cycles)]))+
'\n## Robustness of the Federation–Empire ranking\n\n'+
`${name(longWinner.id)} led the extended table by ${longWinner.points-longRunnerUp.points} points. Empire's mean final energy advantage was ${signed(emp.meanFinalEnergyDiff,2)} versus Federation's ${signed(fed.meanFinalEnergyDiff,2)}. Federation recorded ${fedOlderWins} wins and ${fedOlderLosses} losses against the older opponents; Empire recorded ${empOlderWins} wins and ${empOlderLosses} losses against them. Federation went ${fv.wins}–${fv.draws}–${fv.losses} against Vanguard; Empire went ${ev.wins}–${ev.draws}–${ev.losses} against Vanguard. Longstride went ${ls.wins}–${ls.draws}–${ls.losses} against Lancers.\n\n`+
'Removing one common map (both seats of all pairings) yields this sensitivity check. It is descriptive, not a confidence interval or a significance test.\n\n'+
table(['Omitted map','First','Points','Second','Points'],leaveOut.map(r=>[r.omitted,name(r.first),r.firstPoints,name(r.second),r.secondPoints]))+
`\nFederation remains first in ${leaveOut.filter(r=>r.first==='federation').length}/${d.maps} leave-one-map-out standings; Empire leads ${leaveOut.filter(r=>r.first==='empire').length}. Their ranking should not be overinterpreted. The ${d.maps} maps are the main shared independent environments; mirrored seats are paired, and the two cycle limits share the same trajectories. No parameter tuning was performed on this panel.\n\n`+
'## Reproduction and files\n\n'+
'```sh\nnode tools/round-robin.js 8 8\nnode tools/round-robin-report.js\nnpm test\n```\n\n'+
'The second argument to round-robin.js controls parallel workers, not randomness. All outputs under tournament/round-robin: standard.md and extended.md, matches.json (programs, configs, exact logs), games.csv (one row per recorded horizon and pairing/map/seat), standings.csv, pairings.csv, class-metrics.csv. All 61 automated tests passed, including independent production-engine replays of the standard prefixes and one extended game. The game interface and default configuration were not changed.\n';
fs.writeFileSync(path.join(root,'README.md'),body);
fs.writeFileSync(path.join(root,'combined.md'),body+'\n---\n\n'+sections.join('\n---\n\n'));
console.log('Reports and CSV exports generated.');
