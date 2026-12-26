#!/usr/bin/env node
'use strict';
// Diagnostic variants use real Simulation ticks, never modified VM/action physics.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const C=require('../src/config'),W=require('../src/world'),B=require('../src/colonies'),{Simulation}=require('../src/engine');
const seeds=['competitive-holdout-v1','competitive-holdout-v2'],types=Object.keys(C.MAP_TYPES);
const root=path.resolve(__dirname,'../tournament/victory-experiments');
const passive={id:'passive',name:'Passive Queen',queen:'queen',classes:[{file:'queen.ant',source:'.class queen\n.size 16000\n.memory 0\nmov 1 -> r0\n'}]};
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const key=r=>[r.type,r.seed,r.seat,r.a,r.b].join('|');
const variants=['passive','small','close','open-maze','extended'];
function schedule(variant,selectedSeeds=seeds){
 const roster=B.builtins(),tasks=[];
 const add=(a,b,type,seed,seat)=>tasks.push({a:seat?b:a,b:seat?a:b,type,seed,seat,variant,cycles:variant==='extended'?128000:32000});
 if(variant==='passive'){
  for(const seed of selectedSeeds)for(const type of types)for(const c of roster)for(const seat of [0,1])add(c,passive,type,seed,seat);
 }else{
  // Each geometry or long-cap control uses the prior holdout seeds, mirrored seats.
  for(const seed of selectedSeeds)for(const type of (variant==='open-maze'?['maze']:types))for(let i=0;i<roster.length;i++)for(let j=i+1;j<roster.length;j++)for(const seat of [0,1])add(roster[i],roster[j],type,seed,seat);
 }
 return tasks;
}
function prepare(t){
 let profile=C.withMap(C.DEFAULT,t.type),worldConfig={...profile.world};
 if(t.variant==='small')Object.assign(worldConfig,{width:32,height:32});
 let config=C.validate({...profile,world:worldConfig,limits:{...profile.limits,maxCycles:t.cycles}});
 const world=W.generate(config,t.seed),originalQueens=world.queens.slice();
 if(t.variant==='close'){
  // Preserve the terrain and first spawn of the matched standard world. Pick
  // a site exactly three legal steps away, preferring immediate resources.
  const rd=W.resourceDistances(world),d=W.distances(world,[originalQueens[0]]);
  const choices=Array.from(d.keys()).filter(i=>d[i]===3&&rd[i]>=0&&rd[i]<=config.world.resourceDistance&&W.validPlacements(world,[originalQueens[0],i],config.world.resourceDistance,3));
  choices.sort((a,b)=>rd[a]-rd[b]||C.hash(t.seed+'|close|'+a)-C.hash(t.seed+'|close|'+b)||a-b);
  assert.ok(choices.length,'No legal close spawn '+t.type+' '+t.seed);
  world.queens=[originalQueens[0],choices[0]];
  config=C.validate({...config,world:{...config.world,queenDistance:3}});
 }else if(t.variant==='open-maze'){
  // Same generated maze resources and starts; remove ALL walls only.
  world.blocked.fill(0);
  config=C.validate({...config,world:{...config.world,queenDistance:1}});
 }
 assert.ok(W.validPlacements(world,world.queens,config.world.resourceDistance,config.world.queenDistance));
 return {config,world,originalQueens};
}
class DiagnosticSimulation extends Simulation{
 constructor(options){
  super(options);
  this.contacts=[0,0];this.firstContact=[null,null];this.enemyAttacks=[0,0];this.enemyStolen=[0,0];this.enemyRemovals=[0,0];this.attempts=[0,0];
 }
 observe(ant){
  const local=super.observe(ant);
  if(ant.energy>0&&local.neighborTags.includes(C.CONSTANTS.ENEMY)){
   this.contacts[ant.team]++;this.firstContact[ant.team]??=this.cycle+1;
  }
  return local;
 }
 commit(ant,intent){
  if(intent.kind!=='attack')return super.commit(ant,intent);
  this.attempts[ant.team]++;
  const i=W.index(this.world,intent.x,intent.y),target=i>=0?this.ants.get(this.world.occupied[i]):null;
  if(!target||target.team===ant.team)return super.commit(ant,intent);
  this.enemyAttacks[ant.team]++;const before=this.metrics.stolen,k=this.metrics.kills;
  super.commit(ant,intent);
  this.enemyStolen[ant.team]+=this.metrics.stolen-before;this.enemyRemovals[ant.team]+=this.metrics.kills-k;
 }
}
function run(t){
 const {config,world,originalQueens}=prepare(t);
 const initial=sum(world.energy),startPath=W.distances(world,[world.queens[0]])[world.queens[1]],
  s=new DiagnosticSimulation({colonies:[t.a,t.b],config,world,seed:t.seed}),start=sum(s.stats().teams.map(t=>t.energy));
 const timeline=[];
 function collect(){
  const st=s.stats(),teams=st.teams;
  const occupied=[[],[]];for(const a of s.ants.values())if(a.energy>0)occupied[a.team].push(a.tile);
  let distance=null;
  if(occupied.every(x=>x.length)){
   const dist=W.distances(world,occupied[0]),reachable=occupied[1].map(i=>dist[i]).filter(d=>d>=0);
   if(reachable.length)distance=Math.min(...reachable);
  }
  const net=initial-sum(world.energy);
  assert.equal(start+net,sum(teams.map(x=>x.energy))+st.metrics.fees+st.metrics.spawnOverhead);
  assert.equal(sum(st.instructionFees.flatMap(x=>Object.values(x))),st.metrics.fees);
  timeline.push({cycle:s.cycle,teams,net,metrics:st.metrics,contacts:s.contacts.slice(),enemyAttacks:s.enemyAttacks.slice(),enemyStolen:s.enemyStolen.slice(),enemyRemovals:s.enemyRemovals.slice(),minActivePath:distance});
 }
 while(!s.result){s.tick();if(s.cycle%8000===0||s.result)collect();}
 assert.equal(s.log.length,0,'VM errors');
 const st=s.stats(),result=s.result;
 return {variant:t.variant,a:t.a.id,b:t.b.id,type:t.type,seed:t.seed,seat:t.seat,cap:t.cycles,cycles:s.cycle,winner:result.winner,victoryType:result.victoryType,reason:result.reason,width:world.width,height:world.height,queens:world.queens,originalQueens,startPath,initial,start,teams:st.teams,metrics:st.metrics,fees:st.instructionFees,net:initial-sum(world.energy),contacts:s.contacts,firstContact:s.firstContact,attackAttempts:s.attempts,enemyAttacks:s.enemyAttacks,enemyStolen:s.enemyStolen,enemyRemovals:s.enemyRemovals,timeline,faults:s.log.length};
}
function rescore(r){
 const [a,b]=r.teams.map(x=>x.energy);
 const winner=r.winner!==null?r.winner:a===b?null:a>b?0:1;
 return {...r,winner,victoryType:r.winner!==null?'military':winner!==null?'resource':null};
}
async function execute(tasks,jobs,onRow){
 let next=0,done=0;const rows=Array(tasks.length);
 await Promise.all(Array.from({length:Math.min(jobs,tasks.length)},()=>new Promise((resolve,reject)=>{
  const w=new Worker(__filename);let index=-1;
  function dispatch(){if(next>=tasks.length){w.terminate().then(resolve,reject);return;}index=next++;w.postMessage(tasks[index]);}
  w.on('error',reject);w.on('message',r=>{if(r.error){w.terminate();reject(Error(r.error));return;}
   rows[index]=r;onRow(r,index);console.log(++done+'/'+tasks.length,r.variant,r.type,r.a,r.b,r.seat,r.cycles,r.victoryType,r.winner);dispatch();});dispatch();
 })));
 return rows;
}
function read(file){return fs.readFileSync(file,'utf8').trim().split('\n').map(JSON.parse);}
function archiveBaseline(){return read(path.resolve(__dirname,'../tournament/cycle-32000/runs.jsonl')).map(rescore);}
function verifyExtended(r,base){
 const b=base.get(key(r));assert.ok(b);
 assert.equal(r.initial,b.initial);
 const snap=r.timeline.find(x=>x.cycle===Math.min(32000,b.cycles));
 assert.ok(snap,'Missing 32k snapshot');assert.deepEqual(snap.teams,b.teams);assert.deepEqual(snap.metrics,b.metrics);assert.equal(snap.net,b.net);
 if(b.victoryType==='military'){assert.equal(r.winner,b.winner);assert.equal(r.victoryType,'military');assert.equal(r.cycles,b.cycles);}
}
if(!isMainThread)parentPort.on('message',t=>{try{parentPort.postMessage(run(t));}catch(e){parentPort.postMessage({error:e.stack});}});
else if(require.main===module){
 const arg=(k,d)=>process.argv.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
 const selected=arg('variants',variants.join(',')).split(','),jobs=+arg('jobs',Math.min(8,os.availableParallelism())),out=path.resolve(arg('out',root));
 assert.ok(selected.every(x=>variants.includes(x))&&new Set(selected).size===selected.length&&Number.isInteger(jobs)&&jobs>0&&jobs<=64);
 fs.mkdirSync(out,{recursive:true});
 const selectedSeeds=arg('seeds',seeds.join(',')).split(',');assert.ok(selectedSeeds.every(x=>seeds.includes(x))&&new Set(selectedSeeds).size===selectedSeeds.length);
 const tasks=selected.flatMap(v=>schedule(v,selectedSeeds)),journal=path.join(out,'partial.jsonl');fs.writeFileSync(journal,'');
 const base=new Map(archiveBaseline().map(r=>[key(r),r]));
 execute(tasks,jobs,(r,index)=>fs.appendFileSync(journal,JSON.stringify({index,...r})+'\n')).then(rows=>{
  for(const r of rows)if(r.variant==='extended')verifyExtended(r,base);
  for(const v of selected)fs.writeFileSync(path.join(out,v+'.jsonl'),rows.filter(r=>r.variant===v).map(r=>JSON.stringify(r)).join('\n')+'\n');
  fs.unlinkSync(journal);
 }).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={run,schedule,prepare,read,archiveBaseline,rescore,verifyExtended,key,variants,passive,seeds};
