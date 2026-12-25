#!/usr/bin/env node
'use strict';
// A small paired solo diagnostic, NOT a retuning search or tournament. Stage
// 16 and 17 use identical seeds/starting seats but their respective economies.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const C=require('../src/config'),B=require('../src/colonies'),{execute}=require('./solo-benchmark');
async function main(){
 const arg=(k,d)=>process.argv.slice(2).find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
 const jobs=+arg('jobs',Math.min(8,os.availableParallelism())),maps=+arg('maps',1),prefix=arg('seed','economy-check-v1');
 const cycles=+arg('cycles',24000),seats=arg('seats','0').split(',').map(Number);
 if(!Number.isSafeInteger(jobs)||jobs<1||jobs>64||!Number.isSafeInteger(maps)||maps<1||maps>32||!Number.isSafeInteger(cycles)||cycles<1||cycles>1000000||seats.some(x=>x!==0&&x!==1))throw Error('Invalid arguments');
 const tasks=[];
 for(const [variant,profile,colonies] of [['stage16',C.STAGE16_HISTORICAL,B.stage16Builtins()],['stage17',C.STAGE17_HISTORICAL,B.stage17Builtins()]])
  for(const colony of colonies)for(const type of Object.keys(C.MAP_TYPES))for(let i=0;i<maps;i++)for(const seat of seats)
   tasks.push({variant,colony,type,seed:prefix+'-'+i,seat,options:{cycles,profile}});
 const results=await execute(tasks,jobs);
 if(results.some(r=>r.faults))throw Error('Diagnostic VM fault');
 const out=path.resolve(arg('out','tournament/economy/diagnostic.json'));
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({seedPrefix:prefix,maps,seats,cycles,results},null,2)+'\n');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
