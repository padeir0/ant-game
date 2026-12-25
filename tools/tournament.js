#!/usr/bin/env node
'use strict';

/**
 * Reproducible, two-generation tournament using the actual MVP simulation.
 * Run: node tools/tournament.js [--maps=1] [--out=tournament/new-evolution] [--seed=ant-evolution-v1]
 * Each pair plays two mirrored games per map. The normal match cycle limit is kept.
 */
const fs=require('node:fs'),path=require('node:path');
const C=require('../src/config.js'), A=require('../src/assembler.js'), {Simulation}=require('../src/engine.js');
const DIRECTIONS=['top-left','top','top-right','right','bottom-right','bottom','bottom-left','left'];
const ROOT=path.resolve(__dirname,'..');
const SEED='ant-evolution-v1';
const ord=(n)=>String(n).padStart(2,'0');
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const wrap=(x,n)=>((x%n)+n)%n;
const integer=(rng,lo,hi)=>lo+Math.floor(rng()*(hi-lo+1));
function makeWorker(g){
 // All candidates share one small controller family. The genes alter how many
 // directions are checked for threats/food, their order, body size, and cadence.
 const order=Array.from({length:8},(_,i)=>DIRECTIONS[wrap(g.rotation+(g.reverse?-i:i),8)]);
 const threat=order.slice(0,g.threat),food=order.slice(0,g.food);
 const lines=[
  '.class worker','.size '+g.size,'.memory 0',
  '; Generated worker: harvest, scan for threats, optionally seek energy, explore.',
  '.const NINE 9','start:','    mov 1 -> r7','    mov TILE_BASE -> r6','    mov ENEMY -> r5',
  'loop:','    harvest'
 ];
 for(let i=1;i<g.harvest;i++)lines.push('    harvest');
 for(let i=0;i<threat.length;i++)lines.push(
  '    mod '+threat[i]+', r6 -> r0','    set-e r0, r5 -> r0','    goto hit'+i+' if r0'
 );
 // A food check looks for a resource-rich empty adjacent tile. Do not chase
 // occupied energy tiles (the destination would be invalid).
 if(food.length){
  lines.push('    mov 0 -> r4');
  for(let i=0;i<food.length;i++)lines.push(
   '    set-g '+food[i]+', here -> r0','    goto checkfood'+i+' if r0',
   'foodnext'+i+':'
  );
 }
 lines.push('    mov NINE -> r0','    rand r0 -> r1','    move r1','    goto loop if r7');
 for(let i=0;i<threat.length;i++){
  lines.push('hit'+i+':','    attack '+threat[i]);
  if(g.doubleHit)lines.push('    attack '+threat[i]);
  lines.push('    goto loop if r7');
 }
 for(let i=0;i<food.length;i++)lines.push(
   'checkfood'+i+':','    mod '+food[i]+', r6 -> r0','    set-e r0, r4 -> r0',
   '    goto gofood'+i+' if r0','    goto foodnext'+i+' if r7',
   'gofood'+i+':','    move '+food[i],'    goto loop if r7'
 );
 return lines.join('\n')+'\n';
}
function makeQueen(g,worker,config=C.HISTORICAL){
 const child=A.compileClass(worker,config,'worker.ant');
 const threshold=C.spawnCost(child,config)+g.reserve;
 const lines=[
  '.class queen','.size 8000','.memory 0',
  '; Equal 8000-energy starting queen. Reserve influences hatch/roam balance.',
  '.const NINE 9','.const THRESHOLD '+threshold,
  'start:','    mov 1 -> r7','    mov NINE -> r6',
  'loop:','    harvest','    energy -> r0',
  '    mov THRESHOLD -> r1','    set-ge r0, r1 -> r2','    goto birth if r2',
  '    rand r6 -> r1','    move r1','    goto loop if r7',
  'birth:','    rand r6 -> r1','    spawn worker, r1','    goto loop if r7'
 ];
 if(g.queenHarvest===2)lines.splice(lines.indexOf('    harvest')+1,0,'    harvest');
 return lines.join('\n')+'\n';
}
function candidate(id,name,g,parent=null,config=C.HISTORICAL){
 const worker=makeWorker(g),queen=makeQueen(g,worker,config);
 return {id,name,description:'Evolved ant policy: '+g.size+' energy worker · '+g.threat+' threat checks · '+g.food+' food checks.',queen:'queen',
  classes:[{file:'queen.ant',source:queen},{file:'worker.ant',source:worker}],genes:{...g},parent};
}
function initial(seed,config=C.HISTORICAL){
 const rng=C.rng(C.hash(seed+'|initial')), result=[];
 // Cross 4 body sizes with 4 controller variants; queen reserve is a small
 // additional seeded perturbation, while queen body size remains identical.
 const sizes=[200,310,450,650];
 const profiles=[
  {threat:2,food:0,harvest:1,doubleHit:false,queenHarvest:1},
  {threat:4,food:1,harvest:1,doubleHit:false,queenHarvest:1},
  {threat:6,food:2,harvest:1,doubleHit:true,queenHarvest:2},
  {threat:8,food:3,harvest:2,doubleHit:true,queenHarvest:1}
 ];
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  const n=result.length+1, g={size:sizes[i],...profiles[j],reserve:integer(rng,150,650),rotation:integer(rng,0,7),reverse:!!integer(rng,0,1)};
  result.push(candidate('g1-'+ord(n),'G1-'+ord(n),g,null,config));
 }
 return result;
}
function mutate(top,seed,config=C.HISTORICAL){
 const rng=C.rng(C.hash(seed+'|mutation')), result=[],seen=new Set(top.map(c=>JSON.stringify(c.genes)));
 const changes=['size','threat','food','reserve','rotation','reverse','harvest','doubleHit','queenHarvest'];
 for(let i=0;i<16;i++){
  const parent=top[i%top.length];let g, key;
  do {
   g={...parent.genes};
   const fields=new Set();
   const count=integer(rng,2,3);while(fields.size<count)fields.add(changes[integer(rng,0,changes.length-1)]);
   for(const field of fields){
    const sign=rng()<0.5?-1:1;
    switch(field){
     case 'size':g.size=clamp(Math.round((g.size+sign*integer(rng,30,115))/5)*5,130,900);break;
     case 'threat':g.threat=clamp(g.threat+sign*integer(rng,1,2),1,8);break;
     case 'food':g.food=clamp(g.food+sign,0,4);break;
     case 'reserve':g.reserve=clamp(g.reserve+sign*integer(rng,60,240),50,1400);break;
     case 'rotation':g.rotation=wrap(g.rotation+sign*integer(rng,1,3),8);break;
     case 'reverse':g.reverse=!g.reverse;break;
     case 'harvest':g.harvest=g.harvest===1?2:1;break;
     case 'doubleHit':g.doubleHit=!g.doubleHit;break;
     case 'queenHarvest':g.queenHarvest=g.queenHarvest===1?2:1;break;
    }
   }
   key=JSON.stringify(g);
  }while(seen.has(key));
  seen.add(key);
  result.push(candidate('g2-'+ord(i+1),'G2-'+ord(i+1),g,parent.id,config));
 }
 return result;
}
function runOne(a,b,seed,config){
 const s=new Simulation({colonies:[a,b],seed,config});
 // Accumulate per-colony active-energy over the match. On a draw the final
 // energy is sometimes zero on both sides; this is a useful secondary measure.
 const sums=[0,0];
 let iterations=0;
 while(!s.result){
   s.tick();
   for(const ant of s.ants.values())sums[ant.team]+=ant.energy;
   iterations++;
 }
 const stats=s.stats();
 if(s.log.length)throw Error(a.id+' vs '+b.id+' generated runtime fault: '+s.log[0].message);
 return {a:a.id,b:b.id,seed,winner:s.result.winner===null?null:(s.result.winner===0?a.id:b.id),
   reason:s.result.reason,cycles:s.cycle,teams:stats.teams,energyIntegral:sums,
   meanEnergy:sums.map(x=>x/Math.max(1,iterations)),metrics:stats.metrics};
}
function rank(entrants,matches){
 const rows=Object.fromEntries(entrants.map(c=>[c.id,{
  id:c.id,name:c.name,parent:c.parent,genes:c.genes,played:0,wins:0,draws:0,losses:0,points:0,
  energyDiff:0,meanEnergyDiff:0,activeDiff:0,populationDiff:0
 }]));
 for(const m of matches)for(const [i,id] of [m.a,m.b].entries()){
  const r=rows[id],o=1-i;r.played++;
  if(m.winner===id){r.wins++;r.points+=3;}else if(m.winner===null){r.draws++;r.points++;}else r.losses++;
  r.energyDiff+=m.teams[i].energy-m.teams[o].energy;
  r.meanEnergyDiff+=m.meanEnergy[i]-m.meanEnergy[o];
  r.activeDiff+=m.teams[i].awake-m.teams[o].awake;r.populationDiff+=m.teams[i].count-m.teams[o].count;
 }
 // Ranking: official football-style points first; then final energy difference,
 // time-average energy difference, final active population, and total living ants.
 return Object.values(rows).sort((a,b)=>b.points-a.points||b.wins-a.wins||b.energyDiff-a.energyDiff||
   b.meanEnergyDiff-a.meanEnergyDiff||b.activeDiff-a.activeDiff||b.populationDiff-a.populationDiff||a.id.localeCompare(b.id));
}
function tournament(entrants,{seed,round,maps,config,onProgress=()=>{}}){
 for(const c of entrants)A.compileColony(c,config);
 const games=[], total=entrants.length*(entrants.length-1)*maps;
 for(let i=0;i<entrants.length;i++)for(let j=i+1;j<entrants.length;j++)for(let k=0;k<maps;k++){
   const mapSeed=seed+'|round-'+round+'|pair-'+i+'-'+j+'|map-'+k;
   games.push(runOne(entrants[i],entrants[j],mapSeed,config));
   games.push(runOne(entrants[j],entrants[i],mapSeed,config));
   if(games.length%20===0||games.length===total)onProgress(games.length,total);
 }
 return {round,entrants,matches:games,leaderboard:rank(entrants,games)};
}
function publicColony(c,rankNo){
 return {id:'champion-'+rankNo,name:['Apex','Vanguard','Nimbus'][rankNo-1]+' ('+c.id.toUpperCase()+')',
  description:'Tournament #'+rankNo+' — '+c.description,queen:c.queen,classes:c.classes,origin:{id:c.id,parent:c.parent,genes:c.genes}};
}
function main(){
 const args=process.argv.slice(2);
 const opt=(key,def)=>args.find(x=>x.startsWith('--'+key+'='))?.split('=').slice(1).join('=')??def;
 const seed=opt('seed',SEED),maps=Number(opt('maps',1)),out=path.resolve(ROOT,opt('out','tournament/new-evolution'));
 if(!Number.isSafeInteger(maps)||maps<1||maps>8)throw Error('--maps must be 1–8');
 fs.mkdirSync(out,{recursive:true});const config=C.validate(C.LEGACY), start=Date.now();
 const progress=r=>(done,total)=>console.log('Generation '+r+': '+done+'/'+total+' games, '+Math.round((Date.now()-start)/1000)+'s elapsed');
 const first=tournament(initial(seed,config),{seed,round:1,maps,config,onProgress:progress(1)});
 fs.writeFileSync(path.join(out,'generation-1.json'),JSON.stringify(first,null,2)+'\n');
 console.log('Generation 1 top 3',first.leaderboard.slice(0,3).map(r=>[r.id,r.points,r.wins,r.draws,r.losses]));
 const parents=first.leaderboard.slice(0,3).map(r=>first.entrants.find(c=>c.id===r.id));
 const second=tournament(mutate(parents,seed,config),{seed,round:2,maps,config,onProgress:progress(2)});
 fs.writeFileSync(path.join(out,'generation-2.json'),JSON.stringify(second,null,2)+'\n');
 console.log('Generation 2 top 3',second.leaderboard.slice(0,3).map(r=>[r.id,r.points,r.wins,r.draws,r.losses]));
 const champions=second.leaderboard.slice(0,3).map((r,i)=>publicColony(second.entrants.find(c=>c.id===r.id),i+1));
 const summary={seed,maps,config,ranking:'Points (3W/1D/0L), wins, cumulative final energy differential, cumulative mean energy differential, active ants differential, living ants differential, ID',first: first.leaderboard,second:second.leaderboard,champions};
 fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
 fs.writeFileSync(path.join(out,'champions.json'),JSON.stringify(champions,null,2)+'\n');
 console.log('Complete in '+Math.round((Date.now()-start)/1000)+' seconds.');
}
if(require.main===module)main();
module.exports={makeWorker,makeQueen,candidate,initial,mutate,runOne,rank,tournament,publicColony};
