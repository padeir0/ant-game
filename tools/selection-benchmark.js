#!/usr/bin/env node
'use strict';
// A separate, non-selective check: final champions vs every original contestant
// and every champion of the three preceding new generations, using fresh seeds.
const fs=require('node:fs'),path=require('node:path'),C=require('../src/config.js'),T=require('./tournament.js'),R=require('./selection-runner.js');
const out=path.resolve(__dirname,'../tournament/selection'),load=n=>JSON.parse(fs.readFileSync(path.join(out,`generation-${n}.json`))),top=r=>r.leaderboard.slice(0,3).map(x=>r.entrants.find(c=>c.id===x.id));
async function main(){
 const final=top(load(4)),old=[...require('../tournament/tuned/generation-1.json').entrants,...require('../tournament/tuned/generation-2.json').entrants],previous=[1,2,3].flatMap(n=>top(load(n))),opponents=[...old,...previous];
 const jobs=[];for(const a of final)for(const b of opponents){
  const seed=`ant-guided-holdout-v1|${a.id}|${b.id}`;jobs.push({a:a.id,b:b.id,seed},{a:b.id,b:a.id,seed});
 }
 const matches=await R.execute([...final,...opponents],jobs,Number(process.argv[2]||8),(n,total)=>{if(n%20===0||n===total)console.log('Benchmark',n+'/'+total);});
 const stats=(a,ids)=>{const m=matches.filter(m=>(m.a===a.id&&ids.includes(m.b))||(m.b===a.id&&ids.includes(m.a)));const wins=m.filter(m=>m.winner===a.id).length,draws=m.filter(m=>m.winner===null).length;return {played:m.length,wins,draws,losses:m.length-wins-draws,meanFinalEnergyDiff:m.reduce((sum,m)=>sum+(m.a===a.id?1:-1)*(m.teams[0].energy-m.teams[1].energy),0)/m.length};};
 const result={config:C.validate(C.HISTORICAL),note:'Independent evaluation only; does not change final cohort ranking. Each of 3 finalists faces 32 historical entrants and 9 prior guided champions, two mirrored seats on a new map per pair.',finalists:final.map(a=>({id:a.id,name:a.name,historical:stats(a,old.map(c=>c.id)),priorChampions:stats(a,previous.map(c=>c.id)),all:stats(a,opponents.map(c=>c.id))})),opponents:opponents.map(a=>a.id),matches};
 fs.writeFileSync(path.join(out,'benchmark.json'),JSON.stringify(result,null,2)+'\n');console.log(result.finalists);
}
if(require.main===module)main().catch(e=>{console.error(e);process.exit(1)});
