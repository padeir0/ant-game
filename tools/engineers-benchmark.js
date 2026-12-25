#!/usr/bin/env node
'use strict';
// Thirty mirrored matches per map seed index, against all stage-10 opponents.
// Observation-only subclass: all VM and world mutations still go through the engine.
const fs=require('node:fs'),path=require('node:path');
const C=require('../src/config'),B=require('../src/colonies'),W=require('../src/world'),{Simulation}=require('../src/engine');
const roleCount=()=>({queen:0,worker:0,scout:0,legionary:0,builder:0,governor:0});
const modeCount=()=>({passage:0,wall:0});
function classify(ant,sources){
 const i=ant.cls.code[ant.ip],source=sources[ant.cls.name];
 if(i?.op!=='build')return null;
 const text=source[i.line-1];
 return /;\s*wall\b/.test(text)?'wall':/;\s*passage\b/.test(text)?'passage':null;
}
class ObservedSimulation extends Simulation{
 constructor(options,engineerTeam){
  super(options);this.engineerTeam=engineerTeam;
  this.sources=Object.fromEntries(options.colonies[engineerTeam].classes.map(f=>[f.file.replace('.ant',''),f.source.split('\n')]));
  this.audit={births:roleCount(),peak:roleCount(),attempts:modeCount(),successes:modeCount(),priorityAid:{queen:0,governor:0,builder:0},priorityEvents:{queen:0,governor:0,builder:0},ordinaryAid:{queen:0,governor:0,builder:0}};
  this.audit.births.queen=1;this.modes=new Map();
 }
 addAnt(...args){
  const ant=super.addAnt(...args);
  if(ant&&this.audit&&ant.team===this.engineerTeam)this.audit.births[ant.cls.name]++;
  return ant;
 }
 tick(){
  this.modes.clear();
  for(const a of this.ants.values())if(a.team===this.engineerTeam&&a.energy>0){
   const m=classify(a,this.sources);if(m)this.modes.set(a.id,m);
  }
  const progressed=super.tick(),live=roleCount();
  for(const a of this.ants.values())if(a.team===this.engineerTeam&&a.energy>0)live[a.cls.name]++;
  for(const k of Object.keys(live))this.audit.peak[k]=Math.max(this.audit.peak[k],live[k]);
  return progressed;
 }
 commitBuilds(pending){
  // Attribute engine successes by the same frozen candidate set and priority.
  // The observer never edits terrain, ants, queues or instruction state.
  const w=this.world,candidates=[],a=this.audit;
  for(const {ant,result} of pending){
   const intent=result.action;if(intent?.kind!=='build')continue;
   const mode=this.modes.get(ant.id);if(!mode)throw Error('Unclassified build');
   a.attempts[mode]++;
   const from=W.index(w,intent.x,intent.y),to=W.index(w,intent.toX,intent.toY);
   if(ant.size<this.config.build.minSize||intent.dir===4||intent.toDir===4||from<0||to<0||from===to||w.blocked[from]!==2||w.blocked[to]||w.occupied[to]!==-1)continue;
   candidates.push({ant,mode,from,to});
  }
  candidates.sort((a,b)=>b.ant.size-a.ant.size||b.ant.birth-a.ant.birth||a.ant.id-b.ant.id);
  const froms=new Set(),tos=new Set(),winners=[];
  for(const p of candidates)if(!froms.has(p.from)&&!tos.has(p.to)){froms.add(p.from);tos.add(p.to);winners.push(p);}
  const before=this.metrics.builds;super.commitBuilds(pending);
  if(this.metrics.builds-before!==winners.length)throw Error('Build observation mismatch');
  for(const p of winners){
   if(w.blocked[p.from]!==0||w.blocked[p.to]!==2)throw Error('Build observation mismatch');
   a.successes[p.mode]++;
  }
 }
 commit(ant,intent){
  if(ant.team!==this.engineerTeam||ant.cls.name!=='worker'||intent.kind!=='deposit')return super.commit(ant,intent);
  const tile=W.index(this.world,intent.x,intent.y),target=this.ants.get(this.world.occupied[tile]);
  if(!target||target.team!==ant.team||!Object.hasOwn(this.audit.priorityAid,target.cls.name))return super.commit(ant,intent);
  const before=target.energy;super.commit(ant,intent);const gain=target.energy-before;
  if(intent.amount>=300){this.audit.priorityAid[target.cls.name]+=gain;if(gain>0)this.audit.priorityEvents[target.cls.name]++;}
  else this.audit.ordinaryAid[target.cls.name]+=gain;
 }
}
function run(a,b,seed,config){
 const engineerTeam=a.id==='engineers'?0:1,s=new ObservedSimulation({colonies:[a,b],seed,config},engineerTeam),integral=[0,0];
 while(!s.result){
  s.tick();for(const ant of s.ants.values())integral[ant.team]+=ant.energy;
 }
 const stats=s.stats();if(s.log.length)throw Error('Runtime fault: '+s.log[0].message);
 return {a:a.id,b:b.id,seed,winner:s.result.winner===null?null:[a,b][s.result.winner].id,reason:s.result.reason,cycles:s.cycle,teams:stats.teams,energyIntegral:integral,meanEnergy:integral.map(x=>x/s.cycle),metrics:stats.metrics,engineers:s.audit};
}
function summarize(matches){
 const wins=matches.filter(x=>x.winner==='engineers').length,draws=matches.filter(x=>x.winner===null).length;
 const totals={births:roleCount(),peak:roleCount(),attempts:modeCount(),successes:modeCount(),priorityAid:{queen:0,governor:0,builder:0},priorityEvents:{queen:0,governor:0,builder:0},ordinaryAid:{queen:0,governor:0,builder:0}};
 for(const m of matches)for(const [k,v] of Object.entries(totals))for(const role of Object.keys(v))v[role]=k==='peak'?Math.max(v[role],m.engineers[k][role]):v[role]+m.engineers[k][role];
 return {played:matches.length,wins,draws,losses:matches.length-wins-draws,points:3*wins+draws,...totals};
}
function main(){
 const opt=(k,d)=>process.argv.slice(2).find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
 const count=Number(opt('maps',1)),prefix=opt('seed','engineers-v1'),out=path.resolve(opt('out','tournament/engineers/benchmark.json'));
 if(!Number.isSafeInteger(count)||count<1||count>32)throw Error('--maps must be 1–32');
 const entrants=B.builtins(),engineer=entrants.find(x=>x.id==='engineers'),opponents=entrants.filter(x=>x.id!=='engineers');
 const result={mapsPerType:count,seedPrefix:prefix,entrants,arenas:{}};
 for(const type of Object.keys(C.MAP_TYPES)){
  const config=C.withMap(C.TERRAIN_HISTORICAL,type),matches=[];
  for(let k=0;k<count;k++)for(const o of opponents)for(const [a,b] of [[engineer,o],[o,engineer]]){
   const m=run(a,b,prefix+'-'+k,config);matches.push(m);
   console.log(type,matches.length+'/'+(10*count),a.id,b.id,'winner='+m.winner,'cycles='+m.cycles,'builders='+m.engineers.births.builder,'builds='+JSON.stringify(m.engineers.successes),'aid='+JSON.stringify(m.engineers.priorityAid));
  }
  result.arenas[type]={config,matches,summary:summarize(matches),opponents:opponents.map(o=>({id:o.id,...summarize(matches.filter(m=>m.a===o.id||m.b===o.id))}))};
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 }
}
module.exports={ObservedSimulation,run,summarize};
if(require.main===module)main();
