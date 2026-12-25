#!/usr/bin/env node
'use strict';
// All five playable policies, balanced mirrored seats, common fresh maps.
// Each 24k trajectory is also observed at the 6k official time limit.
// No engine or gameplay changes; independently replay the shorter prefix.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const C=require('../src/config.js'),B=require('../src/colonies.js'),A=require('../src/assembler.js'),T=require('./tournament.js'),S=require('./specialized-tournament.js');
const OUT=path.resolve(__dirname,'../tournament/round-robin');
const SEED='ant-round-robin-v1',STANDARD=6000,EXTENDED=24000;
function schedule(entrants,maps=8,seed=SEED){
 const jobs=[];
 for(let i=0;i<entrants.length;i++)for(let j=i+1;j<entrants.length;j++)for(let k=0;k<maps;k++){
  const s=seed+'|map-'+k,a=entrants[i].id,b=entrants[j].id;
  jobs.push({a,b,seed:s},{a:b,b:a,seed:s});
 }
 return jobs;
}
function run(a,b,seed,shortConfig=C.LEGACY,longConfig=C.validate({...C.LEGACY,limits:{...C.LEGACY.limits,maxCycles:EXTENDED}})){
 const s=new S.Observed({colonies:[a,b],seed,config:longConfig});
 const energyIntegral=[0,0],samples=[S.snapshot(s)],memoryOps=[{loads:0,stores:0},{loads:0,stores:0}];
 let short=null;
 function capture(result){
  const stats=s.stats(),history=samples.at(-1).cycle===s.cycle?samples:[...samples,S.snapshot(s)];
  return structuredClone({a:a.id,b:b.id,seed,winner:result.winner===null?null:[a.id,b.id][result.winner],reason:result.reason,cycles:s.cycle,teams:stats.teams,energyIntegral,meanEnergy:energyIntegral.map(e=>e/s.cycle),metrics:stats.metrics,classMetrics:s.classMetrics,birthRoutes:s.birthRoutes,peaks:s.peaks,peakByClass:s.peakByClass,samples:history,memoryOps});
 }
 while(!s.result){
  // Observe just affordable memory instructions; any VM fault fails the match.
  for(const ant of s.ants.values())if(ant.energy>0){
   const op=ant.cls.code[ant.ip].op;
   if((op==='load'||op==='store')&&ant.energy>=s.config.costs[op])memoryOps[ant.team][op==='load'?'loads':'stores']++;
  }
  s.tick();
  const counts=s.colonies.map(c=>Object.fromEntries(Object.keys(c.classes).map(k=>[k,0]))),active=[0,0];
  for(const ant of s.ants.values()){
   energyIntegral[ant.team]+=ant.energy;
   if(ant.energy>0){active[ant.team]++;counts[ant.team][ant.cls.name]++;}
  }
  for(let t=0;t<2;t++){s.peaks[t]=Math.max(s.peaks[t],active[t]);for(const [k,n] of Object.entries(counts[t]))s.peakByClass[t][k]=Math.max(s.peakByClass[t][k],n);}
  if(s.cycle%1000===0)samples.push(S.snapshot(s));
  if(s.cycle===shortConfig.limits.maxCycles)short=capture(s.result||{winner:null,reason:'Cycle limit reached'});
 }
 if(s.log.length)throw Error(a.id+' vs '+b.id+' '+seed+': '+JSON.stringify(s.log));
 const extended=capture(s.result);
 if(short===null)short=structuredClone(extended);
 return {standard:short,extended};
}
function summarize(entrants,matches){
 const standings=T.rank(entrants,matches).map((r,i)=>{
  const games=matches.filter(m=>m.a===r.id||m.b===r.id);
  const mean=(fn)=>games.reduce((n,m)=>n+fn(m,m.a===r.id?0:1),0)/games.length;
  const won=games.filter(m=>m.winner===r.id);
  const lost=games.filter(m=>m.winner!==null&&m.winner!==r.id);
  const metric=(key)=>games.reduce((n,m)=>n+Object.values(m.classMetrics[m.a===r.id?0:1]).reduce((a,b)=>a+b[key],0),0);
  const {genes,parent,...base}=r;
  return {rank:i+1,...base,meanFinalEnergy:mean((m,t)=>m.teams[t].energy),meanFinalEnergyDiff:r.energyDiff/r.played,meanEnergyDiffPerGame:r.meanEnergyDiff/r.played,
   meanActive:mean((m,t)=>m.teams[t].awake),meanPeakActive:mean((m,t)=>m.peaks[t]),meanCycles:mean(m=>m.cycles),meanWinCycles:won.length?won.reduce((n,m)=>n+m.cycles,0)/won.length:null,
   meanLossCycles:lost.length?lost.reduce((n,m)=>n+m.cycles,0)/lost.length:null,births:metric('spawned'),enemyKills:metric('enemyKills'),harvested:metric('harvested'),
   stolen:metric('enemyStolen'),deposited:metric('deposited'),meanEnergyLeadRate:mean((m,t)=>+(m.teams[t].energy>m.teams[1-t].energy)),
   memoryLoads:games.reduce((n,m)=>n+m.memoryOps[m.a===r.id?0:1].loads,0),memoryStores:games.reduce((n,m)=>n+m.memoryOps[m.a===r.id?0:1].stores,0)};
 });
 const pairs=[];
 for(let i=0;i<entrants.length;i++)for(let j=i+1;j<entrants.length;j++){
  const a=entrants[i].id,b=entrants[j].id,games=matches.filter(m=>(m.a===a&&m.b===b)||(m.a===b&&m.b===a));
  const mean=(fn)=>games.reduce((n,m)=>n+fn(m,m.a===a?0:1),0)/games.length;
  const byMap=Object.fromEntries([...new Set(games.map(m=>m.seed))].map(seed=>{const ms=games.filter(m=>m.seed===seed);return [seed,{aWins:ms.filter(m=>m.winner===a).length,bWins:ms.filter(m=>m.winner===b).length,draws:ms.filter(m=>m.winner===null).length,meanFinalEnergyDiff:ms.reduce((sum,m)=>{let t=m.a===a?0:1;return sum+m.teams[t].energy-m.teams[1-t].energy},0)/ms.length}];}));
  pairs.push({a,b,played:games.length,aWins:games.filter(m=>m.winner===a).length,bWins:games.filter(m=>m.winner===b).length,draws:games.filter(m=>m.winner===null).length,
   meanFinalEnergyDiff:mean((m,t)=>m.teams[t].energy-m.teams[1-t].energy),meanEnergyDiff:mean((m,t)=>m.meanEnergy[t]-m.meanEnergy[1-t]),meanCycles:mean(m=>m.cycles),byMap});
 }
 return {played:matches.length,decisive:matches.filter(m=>m.winner!==null).length,draws:matches.filter(m=>m.winner===null).length,
  reasons:matches.reduce((s,m)=>(s[m.reason]=(s[m.reason]||0)+1,s),{}),
  seatWins:[matches.filter(m=>m.winner===m.a).length,matches.filter(m=>m.winner===m.b).length],standings,pairs};
}
async function execute(entrants,jobs,workers,shortConfig,longConfig,onProgress=()=>{}){
 const lookup=Object.fromEntries(entrants.map(c=>[c.id,c])),results=new Array(jobs.length);let next=0,done=0;
 await Promise.all(Array.from({length:Math.min(workers,jobs.length)},()=>new Promise((resolve,reject)=>{
  const w=new Worker(__filename,{workerData:{lookup,shortConfig,longConfig}});let finished=false;
  const send=()=>{if(next>=jobs.length){finished=true;w.terminate().then(resolve,reject);return;}const index=next++;w.postMessage({index,...jobs[index]});};
  w.on('message',({index,result,error})=>{if(error){reject(new Error(error));w.terminate();return;}
   if(!Number.isInteger(index)||index<0||index>=results.length||results[index]||!result){reject(new Error('Invalid worker reply'));w.terminate();return;}
   results[index]=result;onProgress(++done,jobs.length);send();});
  w.on('error',reject);w.on('exit',code=>{if(!finished)reject(Error('Worker quit '+code));});send();
 })));return results;
}
async function main(){
 const maps=Number(process.argv[2]||8),workers=Number(process.argv[3]||Math.min(8,os.availableParallelism()));
 if(!Number.isInteger(maps)||maps<1||maps>32||!Number.isInteger(workers)||workers<1||workers>64)throw Error('Usage: node tools/round-robin.js [maps 1–32] [workers 1–64]');
 const entrants=B.archivedBuiltins(),shortConfig=C.validate(C.LEGACY),longConfig=C.validate({...C.LEGACY,limits:{...C.LEGACY.limits,maxCycles:EXTENDED}});
 if(shortConfig.limits.maxCycles!==STANDARD)throw Error('Unexpected standard cap');
 entrants.forEach(c=>A.compileColony(c,longConfig));
 const scheduleJobs=schedule(entrants,maps),results=await execute(entrants,scheduleJobs,workers,shortConfig,longConfig,(done,total)=>{
  if(done%10===0||done===total)console.log(done+'/'+total+' complete');
 });
 fs.mkdirSync(OUT,{recursive:true});
 const data={seedPrefix:SEED,maps,entrants,standardConfig:shortConfig,extendedConfig:longConfig,
  schedule:scheduleJobs,standard:results.map(r=>r.standard),extended:results.map(r=>r.extended)};
 data.summary={standard:summarize(entrants,data.standard),extended:summarize(entrants,data.extended)};
 fs.writeFileSync(path.join(OUT,'matches.json'),JSON.stringify(data,null,2)+'\n');
 console.log(JSON.stringify({standard:data.summary.standard.standings.map(r=>[r.name,r.wins,r.draws,r.losses,r.points,r.meanFinalEnergyDiff]),extended:data.summary.extended.standings.map(r=>[r.name,r.wins,r.draws,r.losses,r.points,r.meanFinalEnergyDiff])},null,2));
}
if(!isMainThread&&require.main===module){
 const {lookup,shortConfig,longConfig}=workerData;
 parentPort.on('message',({index,a,b,seed})=>{try{parentPort.postMessage({index,result:run(lookup[a],lookup[b],seed,shortConfig,longConfig)});}catch(e){parentPort.postMessage({index,error:e.stack});}});
}else if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={run,schedule,summarize,execute,STANDARD,EXTENDED,SEED};
