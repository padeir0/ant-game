#!/usr/bin/env node
'use strict';
// Evaluate isolation fitness without altering any production VM/world/action logic.
// Only match termination is replaced: absent opponent does not grant a victory.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const C=require('../src/config'),B=require('../src/colonies'),W=require('../src/world'),{Simulation}=require('../src/engine');
const sum=xs=>xs.reduce((a,b)=>a+b,0);
class SoloSimulation extends Simulation{
 finishIfNeeded(){
  if(![...this.ants.values()].some(a=>a.energy>0))this.result={winner:null,reason:'extinct'};
  else if(this.cycle>=this.config.limits.maxCycles)this.result={winner:null,reason:'cycle limit'};
 }
 note(message){this.faults=(this.faults||0)+1;super.note(message);}
}
function runSolo(colony,type,seed,seat=0,{cycles=C.DEFAULT.limits.maxCycles,sandFraction,profile=C.DEFAULT}={}){
 const map=C.withMap(profile,type);
 const config=C.validate({...map,world:{...map.world,...(sandFraction===undefined?{}:{sandFraction})},limits:{...map.limits,maxCycles:cycles}});
 const world=W.generate(config,seed),initial=sum(world.energy);
 const sim=new SoloSimulation({colonies:[colony,colony],config,world,seed,spawnQueens:false});
 if(!sim.addAnt(0,sim.colonies[0].queen,world.queens[seat],0))throw Error('Could not spawn solo queen');
 const start=sim.stats().teams[0].energy,timeline=[],visited=new Set([world.queens[seat]]);
 let peakAwake=1,queenAliveCycles=0;
 const collect=()=>{const t=sim.stats().teams[0];timeline.push({cycle:sim.cycle,net:initial-sum(world.energy),awake:t.awake,population:t.count,energy:t.energy});};
 while(!sim.result){
  sim.tick();
  let awake=0;
  for(const a of sim.ants.values()){if(a.energy>0){awake++;visited.add(a.tile);}}
  peakAwake=Math.max(peakAwake,awake);
  if(sim.ants.get(1)?.energy>0)queenAliveCycles++;
  if(sim.cycle%4000===0)collect();
 }
 if(timeline.at(-1)?.cycle!==sim.cycle)collect();
 const stats=sim.stats(),roles={};
 for(const a of sim.ants.values()){
  const r=roles[a.cls.name]??={total:0,awake:0,energy:0};
  r.total++;r.awake+=+(a.energy>0);r.energy+=a.energy;
 }
 const end=sum(world.energy),net=initial-end,team=stats.teams[0];
 if(start+net!==team.energy+stats.metrics.fees+stats.metrics.spawnOverhead)throw Error('Solo conservation discrepancy');
 if(sum(Object.values(stats.instructionFees[0]))!==stats.metrics.fees)throw Error('Fee reconciliation discrepancy');
 return {id:colony.id,type,seed,seat,config,initial,end,net,cycles:sim.cycle,survived:team.awake>0,reason:sim.result.reason,
  awake:team.awake,population:team.count,energy:team.energy,queenAliveCycles,peakAwake,visited:visited.size,roles,
  metrics:stats.metrics,fees:stats.instructionFees[0],faults:sim.faults||0,log:sim.log,timeline};
}
async function execute(tasks,jobs){
 const results=new Array(tasks.length);let next=0;
 await Promise.all(Array.from({length:Math.min(jobs,tasks.length)},async()=>{
  while(next<tasks.length){
   const i=next++;results[i]=await new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:tasks[i]});
    worker.on('message',resolve);worker.on('error',reject);worker.on('exit',code=>{if(code)reject(Error('Worker exit '+code));});
   });
   console.log(i+1+'/'+tasks.length,tasks[i].variant,tasks[i].colony.id,tasks[i].type,tasks[i].seed,tasks[i].seat,'net='+results[i].net,'awake='+results[i].awake);
  }
 }));
 return results;
}
async function main(){
 const opts=process.argv.slice(2),arg=(k,d)=>opts.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
 const maps=Number(arg('maps',2)),jobs=Number(arg('jobs',Math.min(8,os.availableParallelism()))),cycles=Number(arg('cycles',24000)),prefix=arg('seed','solo-holdout-v1');
 const seats=arg('seats','0,1').split(',').map(Number),types=arg('types',Object.keys(C.MAP_TYPES).join(',')).split(',');
 const profileName=arg('profile','stage14'),profile=profileName==='stage14'?C.SOLO_HISTORICAL:C.STAGE15_HISTORICAL;
 if(!['stage14','free'].includes(profileName))throw Error('Invalid benchmark profile');
 const variants=arg('variants',profileName==='free'?'before,stage14,after':'before,after').split(','),ids=arg('colonies','').split(',').filter(Boolean);
 if(!Number.isSafeInteger(maps)||maps<1||maps>32||!Number.isSafeInteger(jobs)||jobs<1||jobs>64||!Number.isSafeInteger(cycles)||cycles<1||cycles>1000000||seats.some(x=>x!==0&&x!==1))throw Error('Invalid run settings');
 if(types.some(t=>!Object.hasOwn(C.MAP_TYPES,t))||variants.some(v=>!['before','stage14','after'].includes(v)))throw Error('Invalid map or variant');
 const entrants={before:B.preSoloBuiltins(),stage14:B.stage14Builtins(),after:profileName==='stage14'?B.stage14Builtins():B.stage15Builtins()},tasks=[];
 for(const variant of variants)for(const colony of entrants[variant])if(!ids.length||ids.includes(colony.id))for(const type of types)for(let i=0;i<maps;i++)for(const seat of seats)
   tasks.push({variant,colony,type,seed:prefix+'-'+i,seat,options:{cycles,profile,...(type==='maze'?{sandFraction:1}:{})}});
 if(!tasks.length)throw Error('No matching tasks');
 const result=await execute(tasks,jobs);
 const out=path.resolve(arg('out',profileName==='free'?'tournament/solo-free/benchmark.json':'tournament/solo/benchmark.json'));
 fs.mkdirSync(path.dirname(out),{recursive:true});
 fs.writeFileSync(out,JSON.stringify({...(profileName==='free'?{profile:profileName}:{}),seedPrefix:prefix,maps,seats,types,cycles,variants,results:result},null,2)+'\n');
}
if(!isMainThread&&require.main===module){const {variant,colony,type,seed,seat,options}=workerData;parentPort.postMessage({variant,...runSolo(colony,type,seed,seat,options)});}
else if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={SoloSimulation,runSolo,execute};
