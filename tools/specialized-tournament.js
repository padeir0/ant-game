#!/usr/bin/env node
'use strict';
// Benchmark the five-role challenger on shared fresh seeds, using the actual
// simulator. Preserve literal champions and separately cost-recalibrated copies.
const fs=require('node:fs'),path=require('node:path'),{Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const C=require('../src/config.js'),W=require('../src/world.js'),A=require('../src/assembler.js'),{Simulation}=require('../src/engine.js'),P=require('./specialized-colony.js');
const OUT=path.resolve(__dirname,'../tournament/specialization');
const log=()=>({born:0,spawnAttempts:0,spawned:0,harvested:0,stolen:0,enemyStolen:0,enemyKills:0,deposited:0,marks:0,moves:0,moveAttempts:0});
class Observed extends Simulation{
 constructor(opts){
  super(opts);
  this.classMetrics=this.colonies.map(c=>Object.fromEntries(Object.keys(c.classes).map(k=>[k,log()])));
  for(const a of this.ants.values())this.classMetrics[a.team][a.cls.name].born++;
  this.birthRoutes=[{},{}];this.peaks=[0,0];this.peakByClass=this.colonies.map(c=>Object.fromEntries(Object.keys(c.classes).map(k=>[k,0])));
 }
 commit(ant,intent){
  const m=this.classMetrics[ant.team][ant.cls.name],k=intent.kind,old={...this.metrics};
  let target=null;
  if(k==='attack'){const i=W.index(this.world,intent.x,intent.y);if(i>=0)target=this.ants.get(this.world.occupied[i]);}
  super.commit(ant,intent);
  if(k==='spawn'){
   m.spawnAttempts++;
   if(this.metrics.spawns>old.spawns){m.spawned++;this.classMetrics[ant.team][intent.className].born++;const r=ant.cls.name+' -> '+intent.className;this.birthRoutes[ant.team][r]=(this.birthRoutes[ant.team][r]||0)+1;}
  }
  if(k==='harvest')m.harvested+=this.metrics.harvested-old.harvested;
  if(k==='move'){m.moveAttempts++;m.moves+=this.metrics.moves-old.moves;}
  if(k==='deposit')m.deposited+=this.metrics.transferred-old.transferred;
  if(k==='attack'){m.stolen+=this.metrics.stolen-old.stolen;if(target&&target.team!==ant.team){m.enemyStolen+=this.metrics.stolen-old.stolen;m.enemyKills+=this.metrics.kills-old.kills;}}
  if(k==='mark'&&W.index(this.world,intent.x,intent.y)>=0)m.marks++;
 }
}
function snapshot(s){
 const teams=s.colonies.map(c=>Object.fromEntries(Object.keys(c.classes).map(k=>[k,{living:0,active:0,energy:0}])));
 for(const a of s.ants.values()){const t=teams[a.team][a.cls.name];t.living++;t.active+=+(a.energy>0);t.energy+=a.energy;}
 return {cycle:s.cycle,teams};
}
function run(a,b,seed,config=C.SPECIALIZATION){
 const s=new Observed({colonies:[a,b],seed,config}),energyIntegral=[0,0],samples=[snapshot(s)];
 while(!s.result){
  s.tick();
  const counts=s.colonies.map(c=>Object.fromEntries(Object.keys(c.classes).map(k=>[k,0]))),active=[0,0];
  for(const ant of s.ants.values()){energyIntegral[ant.team]+=ant.energy;if(ant.energy>0){counts[ant.team][ant.cls.name]++;active[ant.team]++;}}
  for(let t=0;t<2;t++){s.peaks[t]=Math.max(s.peaks[t],active[t]);for(const [k,n] of Object.entries(counts[t]))s.peakByClass[t][k]=Math.max(s.peakByClass[t][k],n);}
  if(s.cycle%1000===0)samples.push(snapshot(s));
 }
 if(samples.at(-1).cycle!==s.cycle)samples.push(snapshot(s));
 if(s.log.length)throw Error(a.id+' vs '+b.id+': '+JSON.stringify(s.log));
 const stats=s.stats();
 return {a:a.id,b:b.id,seed,winner:s.result.winner===null?null:[a.id,b.id][s.result.winner],reason:s.result.reason,cycles:s.cycle,teams:stats.teams,energyIntegral,meanEnergy:energyIntegral.map(n=>n/s.cycle),metrics:stats.metrics,classMetrics:s.classMetrics,birthRoutes:s.birthRoutes,peaks:s.peaks,peakByClass:s.peakByClass,samples};
}
function schedule(challenger,opponents,maps,phase){
 return opponents.flatMap(o=>Array.from({length:maps},(_,i)=>{const seed='ant-specialization-v1|'+phase+'|map-'+i;return [{a:challenger.id,b:o.id,seed},{a:o.id,b:challenger.id,seed}];}).flat());
}
async function execute(entrants,jobs,workers,config=C.SPECIALIZATION){
 const lookup=Object.fromEntries(entrants.map(c=>[c.id,c])),results=new Array(jobs.length);let next=0,done=0;
 await Promise.all(Array.from({length:Math.min(workers,jobs.length)},()=>new Promise((resolve,reject)=>{
  const w=new Worker(__filename,{workerData:{lookup,config}});let finished=false;
  const send=()=>{if(next>=jobs.length){finished=true;w.terminate().then(resolve,reject);return;}const index=next++;w.postMessage({index,...jobs[index]});};
  w.on('message',({index,result,error})=>{if(error){reject(Error(error));w.terminate();return;}results[index]=result;done++;if(done%12===0||done===jobs.length)console.log(done+'/'+jobs.length+' matches');send();});
  w.on('error',reject);w.on('exit',code=>{if(!finished)reject(Error('Worker quit '+code));});send();
 })));return results;
}
function summarize(challenger,matches){
 const id=challenger.id,classes=Object.fromEntries(challenger.classes.map(f=>[A.className(f.source),log()]));
 const pairs={},routes={},out={played:matches.length,wins:0,draws:0,losses:0,meanEnergyDiff:0,meanFinalEnergyDiff:0,meanActive:0,meanPeakActive:0,classes,routes,pairs};
 for(const m of matches){
  const i=m.a===id?0:1,o=1-i,enemy=i===0?m.b:m.a;
  const p=pairs[enemy]??={played:0,wins:0,draws:0,losses:0,meanFinalEnergyDiff:0};
  p.played++;
  const result=m.winner===id?'wins':m.winner===null?'draws':'losses';p[result]++;out[result]++;
  p.meanFinalEnergyDiff+=m.teams[i].energy-m.teams[o].energy;out.meanFinalEnergyDiff+=m.teams[i].energy-m.teams[o].energy;out.meanEnergyDiff+=m.meanEnergy[i]-m.meanEnergy[o];out.meanActive+=m.teams[i].awake;out.meanPeakActive+=m.peaks[i];
  for(const [k,l] of Object.entries(m.classMetrics[i]))for(const f of Object.keys(l))classes[k][f]+=l[f];
  for(const [k,n] of Object.entries(m.birthRoutes[i]))routes[k]=(routes[k]||0)+n;
 }
 for(const p of Object.values(pairs))p.meanFinalEnergyDiff/=p.played;
 for(const k of ['meanEnergyDiff','meanFinalEnergyDiff','meanActive','meanPeakActive'])out[k]/=matches.length;
 return out;
}
async function main(){
 const phase=process.argv[2]||'benchmark',workers=Number(process.argv[3]||8);
 if(!['pilot','benchmark','extended'].includes(phase)||!Number.isInteger(workers)||workers<1)throw Error('Usage: node tools/specialized-tournament.js pilot|benchmark|extended [workers]');
 const challenger=P.create(),recal=P.recalibrate(),literal=require('../tournament/optimization/release/champions.json');
 const maps=phase==='pilot'?2:8;
 const config=phase==='extended'?C.validate({...C.SPECIALIZATION,limits:{...C.SPECIALIZATION.limits,maxCycles:12000}}):C.SPECIALIZATION;
 const fields={config,previousConfig:C.HISTORICAL,challenger,maps,phase};
 for(const [name,opponents] of phase==='pilot'||phase==='extended'?[['recalibrated',recal]]:[['recalibrated',recal],['literal',literal]]){
  console.log(phase,name,maps,'maps per opponent');
  const matches=await execute([challenger,...opponents],schedule(challenger,opponents,maps,phase==='extended'?'benchmark':phase),workers,config);
  const report={...fields,opponents,variant:name,matches,summary:summarize(challenger,matches)};
  fs.writeFileSync(path.join(OUT,phase+'-'+name+'.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report.summary,null,2));
 }
}
if(!isMainThread&&require.main===module){const {lookup,config}=workerData;parentPort.on('message',({index,a,b,seed})=>{try{parentPort.postMessage({index,result:run(lookup[a],lookup[b],seed,config)});}catch(e){parentPort.postMessage({index,error:e.stack});}});}
else if(require.main===module)main().catch(e=>{console.error(e);process.exit(1)});
module.exports={run,schedule,execute,summarize,Observed,snapshot};
