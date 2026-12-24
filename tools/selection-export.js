#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),C=require('../src/config.js'),A=require('../src/assembler.js');
const out=path.resolve(__dirname,'../tournament/selection'),load=n=>JSON.parse(fs.readFileSync(path.join(out,`generation-${n}.json`)));
const old=[require('../tournament/tuned/generation-1.json'),require('../tournament/tuned/generation-2.json')],rounds=[1,2,3,4].map(load),all=[...old,...rounds].flatMap(r=>r.entrants),lookup=Object.fromEntries(all.map(c=>[c.id,c]));
function ancestry(c){const ids=[c.id];while(c.parent){c=lookup[c.parent];if(!c)throw Error('Missing parent');ids.push(c.id);}return ids.reverse();}
const archive=path.join(out,'contestants'),manifest=[];
for(const [i,r] of [...old,...rounds].entries())for(const c of r.entrants){
 const folder=path.join(archive,c.id);fs.mkdirSync(folder,{recursive:true});for(const f of c.classes)fs.writeFileSync(path.join(folder,f.file),f.source);
 const {classes,...meta}=c;const row={...meta,cohort:i<2?'historical-'+(i+1):'guided-'+(i-1),rank:r.leaderboard.findIndex(x=>x.id===c.id)+1,ancestry:ancestry(c),files:classes.map(f=>f.file)};
 fs.writeFileSync(path.join(folder,'colony.json'),JSON.stringify(row,null,2)+'\n');manifest.push({id:c.id,name:c.name,parent:c.parent,cohort:row.cohort,rank:row.rank,path:'contestants/'+c.id});
}
fs.writeFileSync(path.join(out,'contestants.json'),JSON.stringify(manifest,null,2)+'\n');
const final=rounds.at(-1),champions=final.leaderboard.slice(0,3).map((r,i)=>{
 const c=lookup[r.id];return {id:'champion-'+(i+1),name:c.name+' ('+c.id.toUpperCase()+')',description:'Guided selection #'+(i+1)+' — '+c.description,queen:c.queen,classes:c.classes,origin:{id:c.id,parent:c.parent,genes:c.genes,ancestry:ancestry(c)}};
});
fs.writeFileSync(path.join(out,'champions.json'),JSON.stringify(champions,null,2)+'\n');
const benchmark=require('../tournament/selection/benchmark.json');
const summary={config:C.validate(C.HISTORICAL),ranking:'Established 3W/1D/0L, wins, final energy difference, mean energy difference, active difference, population difference, ID',rounds:rounds.map(r=>({round:r.round,entrants:r.entrants.length,matches:r.matches.length,decisive:r.matches.filter(m=>m.winner!==null).length,champions:r.leaderboard.slice(0,3)})),totalContestants:all.length,totalNewMatches:rounds.reduce((n,r)=>n+r.matches.length,0),benchmarkMatches:benchmark.matches.length,champions,benchmark:benchmark.finalists};
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log('Archived',all.length,'contestants; final',champions.map(c=>c.name));
for(const c of champions){const {classes}=A.compileColony(c,C.HISTORICAL);console.log(c.name,Object.fromEntries(Object.entries(classes).map(([id,cl])=>[id,{size:cl.size,instructions:cl.code.length,spawnCost:C.spawnCost(cl,C.HISTORICAL)}])), 'birth threshold', C.spawnCost(classes.worker,C.HISTORICAL)+c.origin.genes.reserve);}
