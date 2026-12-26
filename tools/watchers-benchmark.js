#!/usr/bin/env node
'use strict';
// Actual engine games: one Watchers entrant versus each of the other six,
// paired seeds and swapped starting sites. Instrumentation never mutates VM.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const C=require('../src/config'),B=require('../src/colonies'),{Simulation}=require('../src/engine');
const sum=xs=>xs.reduce((a,b)=>a+b,0);
class MeasuredSimulation extends Simulation{
 constructor(options){super(options);this.signals=[0,1].map(()=>({foodReports:0,foodRelays:0,enemyRelays:0}));}
 commit(ant,intent){
  super.commit(ant,intent);
  if(intent.kind!=='send'||this.colonies[ant.team].name!=='Watchers')return;
  const s=this.signals[ant.team],v=intent.value;
  if(ant.cls.name==='worker'&&v===70001)s.foodReports++;
  if(ant.cls.name==='coordinator'&&v>=100000&&v<112288)s.foodRelays++;
  if(ant.cls.name==='coordinator'&&v>=200000&&v<212288)s.enemyRelays++;
 }
}
function run(a,b,type,seed,cycles=C.STAGE16_HISTORICAL.limits.maxCycles,profile=C.STAGE16_HISTORICAL){
 const config=C.validate({...C.withMap(profile,type),limits:{...profile.limits,maxCycles:cycles}});
 const sim=new MeasuredSimulation({colonies:[a,b],seed,config}),initial=sum(sim.world.energy),start=sum(sim.stats().teams.map(t=>t.energy));
 const energyIntegral=[0,0],peak=[0,0],peakCoord=[0,0];
 while(!sim.result){
  sim.tick();
  const coord=[0,0],awake=[0,0];
  for(const ant of sim.ants.values()){
   energyIntegral[ant.team]+=ant.energy;
   if(ant.energy>0){awake[ant.team]++;if(ant.cls.name==='coordinator')coord[ant.team]++;}
  }
  for(const i of [0,1]){peak[i]=Math.max(peak[i],awake[i]);peakCoord[i]=Math.max(peakCoord[i],coord[i]);}
 }
 const stats=sim.stats(),remaining=sum(sim.world.energy),net=initial-remaining;
 if(start+net!==sum(stats.teams.map(t=>t.energy))+stats.metrics.fees+stats.metrics.spawnOverhead)throw Error('Energy conservation discrepancy');
 if(sum(stats.instructionFees.flatMap(t=>Object.values(t)))!==stats.metrics.fees)throw Error('Fee reconciliation discrepancy');
 if(sim.log.length)throw Error(a.id+' vs '+b.id+': '+JSON.stringify(sim.log[0]));
 return {a:a.id,b:b.id,type,seed,winner:sim.result.winner===null?null:[a.id,b.id][sim.result.winner],reason:sim.result.reason,cycles:sim.cycle,
   teams:stats.teams,energyIntegral,peak,peakCoord,signals:sim.signals,visual:stats.visual,fees:stats.instructionFees,metrics:stats.metrics,initial,remaining,net,faults:sim.log.length};
}
async function execute(tasks,jobs){
 const results=new Array(tasks.length);let next=0;
 await Promise.all(Array.from({length:Math.min(jobs,tasks.length)},async()=>{
  while(next<tasks.length){const i=next++,t=tasks[i];
   results[i]=await new Promise((resolve,reject)=>{const w=new Worker(__filename,{workerData:t});w.on('message',resolve);w.on('error',reject);w.on('exit',code=>{if(code)reject(Error('Worker exit '+code));});});
   const r=results[i];console.log(i+1+'/'+tasks.length,t.variant||'final',r.type,r.seed,r.a,r.b,r.winner,r.cycles);
  }
 }));
 return results;
}
async function main(){
 const arg=(k,d)=>process.argv.slice(2).find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
 const maps=+arg('maps',2),cycles=+arg('cycles',arg('profile','stage16')==='stage19'?C.STAGE19_HISTORICAL.limits.maxCycles:24000),jobs=+arg('jobs',Math.min(8,os.availableParallelism())),prefix=arg('seed','watchers-holdout-v1');
 const types=arg('types',Object.keys(C.MAP_TYPES).join(',')).split(','),seats=arg('seats','0,1').split(',').map(Number),ids=arg('opponents','').split(',').filter(Boolean);
 if(!Number.isSafeInteger(maps)||maps<1||maps>32||!Number.isSafeInteger(jobs)||jobs<1||jobs>64||!Number.isSafeInteger(cycles)||cycles<1||cycles>1000000||seats.some(x=>x!==0&&x!==1)||types.some(t=>!Object.hasOwn(C.MAP_TYPES,t)))throw Error('Invalid options');
 const profileName=arg('profile','stage16');if(!['stage16','stage17','stage18','stage19'].includes(profileName))throw Error('Invalid profile');
 const profile=profileName==='stage16'?C.STAGE16_HISTORICAL:profileName==='stage17'?C.STAGE17_HISTORICAL:profileName==='stage18'?C.STAGE18_HISTORICAL:C.STAGE19_HISTORICAL;
 const entrants=profileName==='stage16'?B.stage16Builtins():profileName==='stage17'?B.stage17Builtins():B.builtins(),watchers=entrants.find(c=>c.id==='watchers'),opponents=entrants.filter(c=>c.id!=='watchers'&&(!ids.length||ids.includes(c.id))),tasks=[];
 for(const type of types)for(const enemy of opponents)for(let i=0;i<maps;i++)for(const seat of seats)tasks.push({a:seat?enemy:watchers,b:seat?watchers:enemy,type,seed:prefix+'-'+i,cycles,profile});
 if(!tasks.length)throw Error('No tasks');
 const results=await execute(tasks,jobs),out=path.resolve(arg('out',profileName==='stage16'?'tournament/watchers/benchmark.json':profileName==='stage17'?'tournament/economy/watchers-benchmark.json':profileName==='stage18'?'tournament/competitive/watchers-benchmark.json':'tournament/cycle-32000/watchers-benchmark.json'));
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({profile,entrants,seedPrefix:prefix,maps,seats,types,cycles,results},null,2)+'\n');
}
if(!isMainThread){const {a,b,type,seed,cycles,variant,profile}=workerData;parentPort.postMessage({...(variant?{variant}:{}),...run(a,b,type,seed,cycles,profile)});}
else if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run,execute};
