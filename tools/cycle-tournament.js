#!/usr/bin/env node
'use strict';
// Reuse the measured production engine and the exact stage-18 holdout schedule.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const C=require('../src/config'),B=require('../src/colonies'),T=require('./competitive-benchmark'),R=require('./competitive-report');
const seeds=['competitive-holdout-v1','competitive-holdout-v2'],types=Object.keys(C.MAP_TYPES),seats=[0,1];
const root=path.resolve(__dirname,'../tournament/cycle-32000');
const key=r=>[r.a,r.b,r.type,r.seed,r.seat].join('|');
function schedule(){
 return seeds.flatMap(seed=>T.roundRobin(B.builtins(),types,seed,seats,C.STAGE19_HISTORICAL.limits.maxCycles,'final')).map(t=>({...t,profile:C.STAGE19_HISTORICAL}));
}
function summarize(rows,oldRows=R.read().filter(r=>r.phase==='duel-holdout-after')){
 const baseline=new Map(oldRows.map(r=>[key(r),r]));
 const pairs=rows.map(r=>{const old=baseline.get(key(r));assert.ok(old,'Missing baseline '+key(r));assert.equal(r.initial,old.initial);assert.ok(r.cycles>=old.cycles);
  // A match whose original result was decisive must remain identical.
  if(old.cycles<C.STAGE18_HISTORICAL.limits.maxCycles||old.winner!==null){const {phase,...prev}=old;assert.deepEqual(r,prev);}
  return {old,new:r};
 });
 const matchStats=ps=>({games:ps.length,oldDecisive:ps.filter(p=>p.old.winner!==null).length,newDecisive:ps.filter(p=>p.new.winner!==null).length,newlyDecisive:ps.filter(p=>p.old.winner===null&&p.new.winner!==null).length});
 const compare=ps=>({...matchStats(ps),before:R.duels(ps.map(p=>p.old)),after:R.duels(ps.map(p=>p.new))});
 return {overall:compare(pairs),maps:Object.fromEntries(types.map(type=>[type,compare(pairs.filter(p=>p.new.type===type))]))};
}
function writeArchive(rows,out=root){
 const tasks=schedule();assert.equal(rows.length,tasks.length);
 for(let i=0;i<rows.length;i++){
  const t=tasks[i],r=rows[i];assert.equal(key(r),key({...t,a:t.a.id,b:t.b.id}));assert.ok(r.cycles<=t.cycles&&r.faults===0);
 }
 fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'runs.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({profile:C.STAGE19_HISTORICAL,seeds,types,seats,colonies:B.builtins().map(c=>({id:c.id,name:c.name})),games:rows.length,comparison:'tournament/competitive/runs.jsonl (duel-holdout-after)'},null,2)+'\n');
 fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summarize(rows),null,2)+'\n');
}
if(require.main===module){
 const arg=(k,d)=>process.argv.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
 const jobs=+arg('jobs',Math.min(os.availableParallelism(),8)),out=path.resolve(arg('out',root));
 if(!Number.isSafeInteger(jobs)||jobs<1||jobs>64)throw Error('Invalid jobs');
 fs.mkdirSync(out,{recursive:true});
 const journal=path.join(out,'partial.jsonl');fs.writeFileSync(journal,'');
 T.execute(schedule(),jobs,(r,index)=>fs.appendFileSync(journal,JSON.stringify({index,...r})+'\n')).then(rows=>{writeArchive(rows,out);fs.unlinkSync(journal);}).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={schedule,summarize,writeArchive};
