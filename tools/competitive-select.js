#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),C=require('../src/config'),B=require('../src/colonies'),P=require('./competitive-policy'),T=require('./competitive-benchmark');
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const read=p=>JSON.parse(fs.readFileSync(p));
const old=B.stage17Builtins(),types=Object.keys(C.MAP_TYPES),cycles=24000;
const soloScore=r=>r.net/r.initial+.25*Number(r.teams[0].awake>0)+.2*r.teams[0].energy/(r.initial+16000);
function selectSolo(rows){
 return old.map(c=>{
  const modes=[...new Set(rows.filter(r=>r.a===c.id).map(r=>r.mode))];
  const scores=modes.map(mode=>({mode,score:mean(rows.filter(r=>r.a===c.id&&r.mode===mode).map(soloScore))})).sort((a,b)=>b.score-a.score||a.mode.localeCompare(b.mode));
  return {id:c.id,mode:scores[0].mode,scores};
 });
}
function versusScore(r,id){
 const i=r.a===id?0:1,a=r.teams[i].energy,b=r.teams[1-i].energy;
 return {points:r.winner===null?.5:Number(r.winner===i),share:a+b?a/(a+b):.5,harvested:r.actions[i].harvested};
}
function selectVersus(rows,selection){
 return selection.map(s=>{
  const scores=['solo','pressure','burst'].map(mode=>{
   // Experimental candidate seat is explicit, not inferred from ID.
   const runs=rows.filter(r=>r.candidate===s.id&&r.mode===mode);
   const a=runs.map(r=>versusScore(r,s.id));
   return {mode,points:a.reduce((t,v)=>t+v.points,0),share:mean(a.map(v=>v.share)),harvested:a.reduce((t,v)=>t+v.harvested,0),games:a.length};
  }).sort((a,b)=>b.points-a.points||b.share-a.share||b.harvested-a.harvested||a.mode.localeCompare(b.mode));
  return {...s,combat:scores[0].mode,versus:scores};
 });
}
async function main(){
 const solo=[...read('/tmp/competitive-solo.json').results,...read('/tmp/competitive-solo2.json').results];
 const selected=selectSolo(solo),soloEntrants=old.map((c,i)=>P.create(c,selected[i].mode));
 T.save('/tmp/competitive-solo-selected.json',{selected,entrants:soloEntrants});
 const tasks=[];
 // Two fixed solo-trained opponents at offsets +1 and +3 in stable roster order.
 // Each candidate plays both seats, all presets, and the same independent training seed.
 for(const [i,c] of soloEntrants.entries())for(const mode of ['solo','pressure','burst']){
  const candidate=P.combat(c,mode,selected[i].mode);
  for(const j of [(i+1)%7,(i+3)%7])for(const type of types)for(const seat of [0,1]){
   const enemy=soloEntrants[j];tasks.push({a:seat?enemy:candidate,b:seat?candidate:enemy,candidate:c.id,mode,type,seed:'competitive-versus-train-v1',seat,cycles});
  }
 }
 const journal='/tmp/competitive-versus-train.jsonl';fs.writeFileSync(journal,'');
 const results=await T.execute(tasks.map(t=>({...t,profile:C.STAGE18_HISTORICAL})),8,(r,i)=>fs.appendFileSync(journal,JSON.stringify({index:i,candidate:tasks[i].candidate,...r})+'\n'));
 results.forEach((r,i)=>r.candidate=tasks[i].candidate);
 const final=selectVersus(results,selected),entrants=soloEntrants.map((c,i)=>P.combat(c,final[i].combat,final[i].mode));
 T.save('/tmp/competitive-versus-train.json',{results,selection:final});
 T.save('/tmp/competitive-entrants.json',entrants);
 console.log('SELECTED',JSON.stringify(final));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={soloScore,selectSolo,selectVersus};
