#!/usr/bin/env node
'use strict';
// Run a fixed authored cohort with the production engine. Parallel execution
// changes only wall-clock scheduling, not the seed, seat, or engine rules.
const fs=require('node:fs'),path=require('node:path'),{Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const C=require('../src/config.js'),A=require('../src/assembler.js'),W=require('../src/world.js'),{Simulation}=require('../src/engine.js'),T=require('./tournament.js');
const OUT=path.resolve(__dirname,'../tournament/selection');
const config=C.validate(C.HISTORICAL);
const teamLog=()=>({harvest:0,harvestEnergy:0,move:0,moved:0,spawn:0,spawned:0,spawnOverhead:0,attack:0,enemyAttacks:0,friendlyAttacks:0,enemyEnergy:0,friendlyEnergy:0,enemyKills:0,friendlyKills:0,deposit:0,donated:0});
class Observed extends Simulation{
 constructor(opts){super(opts);this.actions=[{queen:teamLog(),worker:teamLog()},{queen:teamLog(),worker:teamLog()}];}
 commit(ant,intent){
  const log=this.actions[ant.team][ant.cls.name==='queen'?'queen':'worker'];
  const k=intent.kind;
  if(!['move','spawn','harvest','attack','deposit'].includes(k))return super.commit(ant,intent);
  log[k]++;const old=ant.energy,oldTile=ant.tile,oldSpawn=this.metrics.spawns,oldOverhead=this.metrics.spawnOverhead,oldKills=this.metrics.kills;
  let target=null;
  if(k==='attack'){const i=W.index(this.world,intent.x,intent.y);if(i>=0)target=this.ants.get(this.world.occupied[i]);if(target?.id===ant.id)target=null;}
  super.commit(ant,intent);
  if(k==='harvest')log.harvestEnergy+=ant.energy-old;
  if(k==='deposit')log.donated+=old-ant.energy;
  if(k==='move')log.moved+=+(ant.tile!==oldTile);
  if(k==='spawn'){log.spawned+=this.metrics.spawns-oldSpawn;log.spawnOverhead+=this.metrics.spawnOverhead-oldOverhead;}
  if(k==='attack'&&target){const prefix=target.team===ant.team?'friendly':'enemy';log[prefix+'Attacks']++;log[prefix+'Energy']+=ant.energy-old;log[prefix+'Kills']+=this.metrics.kills-oldKills;}
 }
}
function snapshot(s){const teams=[0,1].map(()=>({queenEnergy:0,workers:0,activeWorkers:0,workerEnergy:0}));for(const a of s.ants.values()){const t=teams[a.team];if(a.cls.name==='queen')t.queenEnergy+=a.energy;else{t.workers++;t.activeWorkers+=+(a.energy>0);t.workerEnergy+=a.energy;}}return {cycle:s.cycle,teams};}
function run(a,b,seed){
 const s=new Observed({colonies:[a,b],seed,config}),energyIntegral=[0,0],samples=[snapshot(s)];
 while(!s.result){s.tick();for(const ant of s.ants.values())energyIntegral[ant.team]+=ant.energy;if(s.cycle%1000===0)samples.push(snapshot(s));}
 if(samples.at(-1).cycle!==s.cycle)samples.push(snapshot(s));
 if(s.log.length)throw Error(a.id+' vs '+b.id+': '+JSON.stringify(s.log));
 const stats=s.stats();return {a:a.id,b:b.id,seed,winner:s.result.winner===null?null:[a.id,b.id][s.result.winner],reason:s.result.reason,cycles:s.cycle,teams:stats.teams,energyIntegral,meanEnergy:energyIntegral.map(x=>x/s.cycle),metrics:stats.metrics,actions:s.actions,samples};
}
function summarize(round){
 return round.leaderboard.map(row=>{
  const data={...row,meanQueenEnergy:0,queenSurvived:0,meanWorkers:0,meanAwakeWorkers:0,meanFinalEnergy:0,meanCycles:0,actions:{queen:teamLog(),worker:teamLog()}};
  for(const m of round.matches.filter(m=>m.a===row.id||m.b===row.id)){
   const i=m.a===row.id?0:1,t=m.samples.at(-1).teams[i];data.meanQueenEnergy+=t.queenEnergy;data.queenSurvived+=+(t.queenEnergy>0);data.meanWorkers+=t.workers;data.meanAwakeWorkers+=t.activeWorkers;data.meanFinalEnergy+=m.teams[i].energy;data.meanCycles+=m.cycles;
   for(const k of ['queen','worker'])for(const field of Object.keys(data.actions[k]))data.actions[k][field]+=(m.actions[i][k][field]||0);
  }
  for(const k of ['meanQueenEnergy','meanWorkers','meanAwakeWorkers','meanFinalEnergy','meanCycles'])data[k]/=row.played;return data;
 });
}
async function execute(entrants,jobs,workers,onProgress){
 const results=new Array(jobs.length),lookup=Object.fromEntries(entrants.map(c=>[c.id,c]));let next=0,done=0;
 await Promise.all(Array.from({length:Math.min(workers,jobs.length)},()=>new Promise((resolve,reject)=>{
  const w=new Worker(__filename,{workerData:{lookup}});let finished=false;
  const send=()=>{if(next>=jobs.length){finished=true;w.terminate().then(resolve,reject);return;}const index=next++;w.postMessage({index,...jobs[index]});};
  w.on('message',({index,result,error})=>{if(error){reject(Error(error));w.terminate();return;}results[index]=result;done++;onProgress(done,jobs.length);send();});w.on('error',reject);w.on('exit',code=>{if(!finished)reject(Error('Worker quit '+code));});send();
 })));return results;
}
function schedule(entrants,round){const jobs=[];for(let i=0;i<entrants.length;i++)for(let j=i+1;j<entrants.length;j++){
 const seed=`ant-guided-selection-v1|round-${round}|pair-${i}-${j}`;
 jobs.push({a:entrants[i].id,b:entrants[j].id,seed},{a:entrants[j].id,b:entrants[i].id,seed});
 }return jobs;}
async function main(){const n=Number(process.argv[2]),workers=Number(process.argv[3]||6);if(!Number.isInteger(n)||n<1||n>4||!Number.isInteger(workers)||workers<1)throw Error('Usage: node tools/selection-runner.js 1..4 [workers]');
 const entrants=JSON.parse(fs.readFileSync(path.join(OUT,`cohort-${n}.json`),'utf8'));if(entrants.length!==16||new Set(entrants.map(c=>c.id)).size!==16)throw Error('Expected 16 contestants');for(const e of entrants)A.compileColony(e,config);
 const start=Date.now(),matches=await execute(entrants,schedule(entrants,n),workers,(done,total)=>{if(done%20===0||done===total)console.log(`Round ${n}: ${done}/${total}, ${Math.round((Date.now()-start)/1000)}s`);});
 const round={round:n,config,entrants,matches,leaderboard:T.rank(entrants,matches)};round.diagnostics=summarize(round);
 fs.writeFileSync(path.join(OUT,`generation-${n}.json`),JSON.stringify(round,null,2)+'\n');console.log(round.leaderboard.slice(0,3).map(r=>[r.id,r.wins,r.draws,r.losses,r.points]));}
if(!isMainThread){const {lookup}=workerData;parentPort.on('message',({index,a,b,seed})=>{try{parentPort.postMessage({index,result:run(lookup[a],lookup[b],seed)});}catch(e){parentPort.postMessage({index,error:e.stack});}});}else if(require.main===module)main().catch(e=>{console.error(e);process.exit(1);});
module.exports={run,execute,schedule,summarize};
