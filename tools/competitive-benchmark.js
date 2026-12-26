#!/usr/bin/env node
'use strict';
// Instrument the real Simulation. No alternate action/VM physics.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const C=require('../src/config'),B=require('../src/colonies'),P=require('./competitive-policy'),{Simulation}=require('../src/engine'),{SoloSimulation}=require('./solo-benchmark');
const sum=xs=>xs.reduce((a,b)=>a+b,0);
function measured(Base){
 return class extends Base{
  constructor(options){
   super(options);
   this.usage=[0,1].map(()=>Object.fromEntries(C.OP_NAMES.map(op=>[op,0])));
   this.actionTotals=[0,1].map(()=>({moves:0,harvested:0,transferred:0,stolen:0,spawns:0,kills:0,spawnOverhead:0}));
   this.peak=[0,0];this.antCycles=[0,0];this.energyIntegral=[0,0];this.visited=[new Set(),new Set()];
  }
  observe(ant){
   if(ant.energy>0){this.usage[ant.team][ant.cls.code[ant.ip].op]++;this.antCycles[ant.team]++;this.visited[ant.team].add(ant.tile);}
   return super.observe(ant);
  }
  commit(ant,intent){
   const totals=this.actionTotals[ant.team], key={move:'moves',harvest:'harvested',deposit:'transferred',attack:'stolen',spawn:'spawns'}[intent.kind];
   if(!key)return super.commit(ant,intent);
   const before=this.metrics[key],k=this.metrics.kills,o=this.metrics.spawnOverhead;
   super.commit(ant,intent);totals[key]+=this.metrics[key]-before;
   totals.kills+=this.metrics.kills-k;totals.spawnOverhead+=this.metrics.spawnOverhead-o;
  }
  tick(){
   const ok=super.tick();if(!ok)return ok;
   const energy=[0,0],awake=[0,0];
   for(const ant of this.ants.values()){energy[ant.team]+=ant.energy;awake[ant.team]+=+(ant.energy>0);}
   for(let i=0;i<2;i++){this.peak[i]=Math.max(this.peak[i],awake[i]);this.energyIntegral[i]+=energy[i];}
   return ok;
  }
 };
}
function run(t){
 const profile=t.profile??C.DEFAULT;
 const config=C.validate({...C.withMap(profile,t.type),limits:{...profile.limits,maxCycles:t.cycles}}),solo=!t.b;
 const cls=measured(solo?SoloSimulation:Simulation),s=new cls({colonies:[t.a,t.b||t.a],config,seed:t.seed,spawnQueens:!solo});
 if(solo)s.addAnt(0,s.colonies[0].queen,s.world.queens[t.seat||0]);
 const initial=sum(s.world.energy),start=sum(s.stats().teams.map(t=>t.energy));
 while(!s.result)s.tick();
 const stats=s.stats(),net=initial-sum(s.world.energy),final=sum(stats.teams.map(x=>x.energy));
 if(start+net!==final+s.metrics.fees+s.metrics.spawnOverhead)throw Error('Conservation discrepancy');
 if(sum(stats.instructionFees.flatMap(t=>Object.values(t)))!==s.metrics.fees)throw Error('Fee discrepancy');
 for(let i=0;i<2;i++)if(sum(Object.values(s.usage[i]))!==s.antCycles[i])throw Error('Usage discrepancy');
 for(const k of Object.keys(s.actionTotals[0]))if(sum(s.actionTotals.map(x=>x[k]))!==s.metrics[k])throw Error('Action discrepancy '+k);
 if(s.log.length)throw Error('VM faults '+JSON.stringify(s.log.slice(0,2)));
 return {a:t.a.id,b:t.b?.id??null,mode:t.mode,type:t.type,seed:t.seed,seat:t.seat??null,cycles:s.cycle,winner:s.result.winner,reason:s.result.reason,...(Object.hasOwn(s.result,'victoryType')?{victoryType:s.result.victoryType}:{}),initial,net,teams:stats.teams,metrics:stats.metrics,fees:stats.instructionFees,usage:s.usage,actions:s.actionTotals,peak:s.peak,antCycles:s.antCycles,energyIntegral:s.energyIntegral,visited:s.visited.map(x=>x.size),visual:stats.visual,faults:s.log.length};
}
async function execute(tasks,jobs,onRow=()=>{}){
 // Persistent worker pool; results order is the input order.
 let next=0,done=0;const rows=Array(tasks.length);
 await Promise.all(Array.from({length:Math.min(jobs,tasks.length)},()=>new Promise((resolve,reject)=>{
  const w=new Worker(__filename);let index=-1;
  function dispatch(){if(next>=tasks.length){w.terminate().then(resolve,reject);return;}index=next++;w.postMessage(tasks[index]);}
  w.on('error',reject);w.on('message',r=>{
   if(r.error){w.terminate();reject(Error(r.error));return;}
   rows[index]=r;onRow(r,index);console.log(++done+'/'+tasks.length,r.mode,r.a,r.b??'solo',r.type,r.seat,r.net,r.teams.map(x=>x.awake).join('/'),r.winner);dispatch();
  });dispatch();
 })));
 return rows;
}
function save(file,a){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(a)+'\n');}
function arg(k,d){return process.argv.find(x=>x.startsWith('--'+k+'='))?.split('=').slice(1).join('=')??d;}
function soloTasks(entrants,modes,types,seed,seats,cycles){
 return modes.flatMap(mode=>entrants.flatMap(a=>types.flatMap(type=>seats.map(seat=>({a:P.create(a,mode),mode,type,seed,seat,cycles})))));
}
function roundRobin(entrants,types,seed,seats,cycles,mode){
 const tasks=[];
 for(let i=0;i<entrants.length;i++)for(let j=i+1;j<entrants.length;j++)for(const type of types)for(const seat of seats)
  tasks.push({a:entrants[seat?j:i],b:entrants[seat?i:j],type,seed,seat,cycles,mode});
 return tasks;
}
async function main(){
 const phase=arg('phase','solo'),jobs=+arg('jobs',Math.min(os.availableParallelism(),8)),cycles=+arg('cycles',arg('profile','stage18')==='stage20'?C.DEFAULT.limits.maxCycles:C.STAGE18_HISTORICAL.limits.maxCycles),seed=arg('seed','competitive-train-v1'),types=arg('types',Object.keys(C.MAP_TYPES).join(',')).split(','),seats=arg('seats','0,1').split(',').map(Number),out=arg('out','/tmp/competitive-'+phase+'.json');
 const old=B.stage17Builtins();
 const tasks=phase==='solo'?soloTasks(old,arg('modes',Object.keys(P.presets).join(',')).split(','),types,seed,seats,cycles):
  phase==='baseline'?roundRobin(old,types,seed,seats,cycles,'baseline'):
  phase==='cross'?old.flatMap(c=>{const fresh=B.builtins().find(x=>x.id===c.id),a={...fresh,id:fresh.id+'-tuned'};return types.flatMap(type=>seats.map(seat=>({a:seat?c:a,b:seat?a:c,type,seed,seat,cycles,mode:'cross'})));}):
  phase==='solo-final'?JSON.parse(fs.readFileSync(arg('entrants','/tmp/competitive-entrants.json'))).flatMap(a=>types.flatMap(type=>seats.map(seat=>({a,mode:'final',type,seed,seat,cycles})))):
  roundRobin(JSON.parse(fs.readFileSync(arg('entrants','/tmp/competitive-entrants.json'))),types,seed,seats,cycles,phase);
 const journal=out+'.jsonl';fs.writeFileSync(journal,'');
 // These CLI phases reproduce the stage-18 archive by default; opt into modern results explicitly.
 const profileName=arg('profile','stage18');if(!['stage18','stage20'].includes(profileName))throw Error('Unknown benchmark profile');
 const profile=profileName==='stage20'?C.DEFAULT:C.STAGE18_HISTORICAL;
 const results=await execute(tasks.map(t=>({...t,profile})),jobs,(r,index)=>fs.appendFileSync(journal,JSON.stringify({index,...r})+'\n'));
 save(out,{phase,seed,seats,types,cycles,results});
}
if(!isMainThread)parentPort.on('message',t=>{try{parentPort.postMessage(run(t))}catch(e){parentPort.postMessage({error:e.stack})}});
else if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={execute,run,roundRobin,soloTasks,save};
