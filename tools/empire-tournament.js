#!/usr/bin/env node
'use strict';
// Real simulator with observational counters; no gameplay overrides.
const fs=require('node:fs'),path=require('node:path'),{Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const C=require('../src/config.js'),A=require('../src/assembler.js'),S=require('./specialized-tournament.js'),P=require('./empire-colony.js');
const OUT=path.resolve(__dirname,'../tournament/empire');
const opponents=()=>[...require('../tournament/specialization/champions.json'),require('../tournament/specialization/challenger.json')];
const emptyMemory=()=>({loads:0,stores:0,historyWrites:0,revisitedOrigins:0,peakUsedCells:0,alertWrites:0,alertClears:0,directionWrites:0,cursorWrites:0,pursuitWrites:0,pursuitConsumes:0});
class Observed extends S.Observed{
 constructor(opts,history){
  super(opts);this.history=history;this.teamIds=opts.colonies.map(c=>c.id);
  this.memoryMetrics=this.colonies.map(c=>Object.fromEntries(Object.keys(c.classes).map(k=>[k,emptyMemory()])));
 }
 tick(){
  for(const a of this.ants.values()){
   if(a.energy<=0)continue;
   const cmd=a.cls.code[a.ip],m=this.memoryMetrics[a.team][a.cls.name];
   if(cmd.op!=='load'&&cmd.op!=='store'||a.energy<this.config.costs[cmd.op])continue;
   const addr=cmd.args[cmd.op==='load'?0:1],i=addr.type==='reg'?a.registers[addr.index]:a.neighbors[addr.index];
   if(!Number.isSafeInteger(i)||i<0||i>=a.memory.length)continue;
   const H=this.teamIds[a.team].startsWith('empire')?this.history[a.cls.name]:undefined;
   if(cmd.op==='load')m.loads++;
   else{
    m.stores++;const v=cmd.args[0],value=v.type==='reg'?a.registers[v.index]:a.neighbors[v.index];
    if(H!==undefined){
     if(i<H){m.historyWrites++;if(a.memory[i]===value)m.revisitedOrigins++;}
     else if(i===H)m.directionWrites++;
     else if(['queen','governor'].includes(a.cls.name)){
      if(i===H+1)m.cursorWrites++;if(i===H+2){if(value)m.alertWrites++;else m.alertClears++;}
     }else if(a.cls.name==='legionary'&&i===H+1){if(value)m.pursuitWrites++;else m.pursuitConsumes++;}
    }
   }
  }
  const ok=super.tick();
  // Sampling of occupancy (not a count of every cell ever used).
  if(this.cycle%250===0||this.result)for(const a of this.ants.values()){
   if(a.memory.length){const m=this.memoryMetrics[a.team][a.cls.name];m.peakUsedCells=Math.max(m.peakUsedCells,a.memory.reduce((n,v)=>n+ +(v!==0),0));}
  }
  return ok;
 }
}
function run(a,b,seed,config=C.LEGACY,history=P.create().origin.historyBuckets){
 const s=new Observed({colonies:[a,b],seed,config},history),energyIntegral=[0,0],samples=[S.snapshot(s)];
 while(!s.result){
  s.tick();const counts=s.colonies.map(c=>Object.fromEntries(Object.keys(c.classes).map(k=>[k,0]))),active=[0,0];
  for(const ant of s.ants.values()){energyIntegral[ant.team]+=ant.energy;if(ant.energy>0){counts[ant.team][ant.cls.name]++;active[ant.team]++;}}
  for(let t=0;t<2;t++){s.peaks[t]=Math.max(s.peaks[t],active[t]);for(const [k,n] of Object.entries(counts[t]))s.peakByClass[t][k]=Math.max(s.peakByClass[t][k],n);}
  if(s.cycle%1000===0)samples.push(S.snapshot(s));
 }
 if(samples.at(-1).cycle!==s.cycle)samples.push(S.snapshot(s));
 if(s.log.length)throw Error(a.id+' vs '+b.id+': '+JSON.stringify(s.log));
 const stats=s.stats();
 return {a:a.id,b:b.id,seed,winner:s.result.winner===null?null:[a.id,b.id][s.result.winner],reason:s.result.reason,cycles:s.cycle,teams:stats.teams,energyIntegral,meanEnergy:energyIntegral.map(n=>n/s.cycle),metrics:stats.metrics,classMetrics:s.classMetrics,birthRoutes:s.birthRoutes,peaks:s.peaks,peakByClass:s.peakByClass,samples,memoryMetrics:s.memoryMetrics};
}
function schedule(challenger,others,maps,phase){
 return others.flatMap(o=>Array.from({length:maps},(_,i)=>{const seed='ant-empire-v1|'+phase+'|map-'+i;return [{a:challenger.id,b:o.id,seed},{a:o.id,b:challenger.id,seed}];}).flat());
}
function summarize(challenger,matches){
 const summary=S.summarize(challenger,matches);
 const memory=Object.fromEntries(challenger.classes.map(f=>[A.className(f.source),emptyMemory()]));
 for(const m of matches){
  const t=m.a===challenger.id?0:1;
  for(const [k,v] of Object.entries(m.memoryMetrics[t]))for(const f of Object.keys(v)){
   if(f==='peakUsedCells')memory[k][f]=Math.max(memory[k][f],v[f]);else memory[k][f]+=v[f];
  }
 }
 return {...summary,memory};
}
async function execute(entrants,jobs,workers,config,history){
 const lookup=Object.fromEntries(entrants.map(c=>[c.id,c])),results=new Array(jobs.length);let next=0,done=0;
 await Promise.all(Array.from({length:Math.min(workers,jobs.length)},()=>new Promise((resolve,reject)=>{
  const w=new Worker(__filename,{workerData:{lookup,config,history}});let finished=false;
  const send=()=>{if(next>=jobs.length){finished=true;w.terminate().then(resolve,reject);return;}const index=next++;w.postMessage({index,...jobs[index]});};
  w.on('message',({index,result,error})=>{if(error){reject(Error(error));w.terminate();return;}if(!Number.isInteger(index)||index<0||index>=results.length||!result||results[index]){reject(Error('Invalid worker reply '+JSON.stringify({index,hasResult:!!result})));w.terminate();return;}results[index]=result;done++;if(done%4===0||done===jobs.length)console.log(done+'/'+jobs.length+' matches');send();});
  w.on('error',reject);w.on('exit',code=>{if(!finished)reject(Error('Worker quit '+code));});send();
 })));return results;
}
// Disable just the learned navigation decisions, retaining all memory cells,
 // instruction counts, spawn thresholds, threat memory and mark protocol.
 // Comparisons are replaced by same-cost instructions, not deleted.
function navigationAblation(c=P.create()){
 const classes=c.classes.map(f=>{
  const source=f.source.replace('set-e r3, r1 -> r3','set-ne r7, r7 -> r3').replace('goto navDecode if r1','goto navDecode if r3');
  if(source===f.source)throw Error('No navigation gates in '+f.file);
  return {...f,source};
 });
 return {...c,id:'empire-nav-ablated',name:'Empire (navigation ablation)',description:'History and persisted heading do not control exploration; other memory functions remain.',classes};
}
async function main(){
 const phase=process.argv[2]||'benchmark',workers=Number(process.argv[3]||8);
 if(!['pilot','benchmark','extended','ablation'].includes(phase)||workers<1||!Number.isSafeInteger(workers))throw Error('Usage: node tools/empire-tournament.js pilot|benchmark|extended|ablation [workers]');
 const challenger=phase==='ablation'?navigationAblation():P.create(),others=phase==='ablation'?opponents().filter(c=>c.id==='federation'):opponents(),maps=phase==='pilot'?1:phase==='benchmark'?4:2;
 // Extended diagnostic reuses the first two benchmark maps (not independent).
 const config=['extended','ablation'].includes(phase)?C.validate({...C.LEGACY,limits:{...C.LEGACY.limits,maxCycles:24000}}):C.LEGACY;
 const matches=await execute([challenger,...others],schedule(challenger,others,maps,['extended','ablation'].includes(phase)?'benchmark':phase),workers,config,challenger.origin.historyBuckets);
 const report={phase,maps,config,previousConfig:C.SPECIALIZATION,challenger,opponents:others,matches,summary:summarize(challenger,matches)};
 fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,phase+'.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report.summary,null,2));
}
if(!isMainThread){const {lookup,config,history}=workerData;parentPort.on('message',({index,a,b,seed})=>{try{parentPort.postMessage({index,result:run(lookup[a],lookup[b],seed,config,history)});}catch(e){parentPort.postMessage({index,error:e.stack});}});}
else if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={run,schedule,summarize,execute,opponents,navigationAblation};
