#!/usr/bin/env node
'use strict';
/**
 * Controlled re-evaluation of the historical tournament's exact entrants,
 * seeds, and seat assignments under the current engine and archived 64×64 tuning profile.
 * No remutation: the comparison keeps the original 32 strategy programs fixed.
 */
const fs=require('node:fs'),path=require('node:path');
const C=require('../src/config.js'),A=require('../src/assembler.js'),T=require('./tournament.js');
const root=path.resolve(__dirname,'..'),baseline=path.join(root,'tournament');
const arg=process.argv.find(x=>x.startsWith('--out='));
const out=path.resolve(root,arg?arg.slice(6):'tournament/tuned');
const config=C.validate(C.HISTORICAL);
const oldSummary=JSON.parse(fs.readFileSync(path.join(baseline,'summary.json'),'utf8'));
fs.mkdirSync(out,{recursive:true});
const start=Date.now(), rounds=[];
for(const n of [1,2]){
 const old=JSON.parse(fs.readFileSync(path.join(baseline,'generation-'+n+'.json'),'utf8'));
 const entrants=old.entrants, lookup=new Map(entrants.map(c=>[c.id,c]));
 for(const c of entrants)A.compileColony(c,config);
 const matches=[];
 for(const m of old.matches){
  matches.push(T.runOne(lookup.get(m.a),lookup.get(m.b),m.seed,config));
  if(matches.length%20===0||matches.length===old.matches.length)
   console.log('Tuned round '+n+': '+matches.length+'/'+old.matches.length+' matches, '+Math.round((Date.now()-start)/1000)+'s elapsed');
 }
 const result={round:n,entrants,matches,leaderboard:T.rank(entrants,matches)};
 fs.writeFileSync(path.join(out,'generation-'+n+'.json'),JSON.stringify(result,null,2)+'\n');
 console.log('Round '+n+' top 3',result.leaderboard.slice(0,3).map(r=>[r.id,r.points,r.wins,r.draws,r.losses]));
 rounds.push(result);
}
const second=rounds[1],champions=second.leaderboard.slice(0,3).map((r,i)=>T.publicColony(second.entrants.find(c=>c.id===r.id),i+1));
const summary={seed:oldSummary.seed,maps:oldSummary.maps,config,ranking:oldSummary.ranking,
 replayOf:'tournament/generation-1.json and generation-2.json (fixed entrants, seeds, seats)',
 victory:'Only colony with active ants wins; both inactive draw; otherwise cycle cap draws',
 first:rounds[0].leaderboard,second:second.leaderboard,champions};
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
fs.writeFileSync(path.join(out,'champions.json'),JSON.stringify(champions,null,2)+'\n');
console.log('Completed 480-match replay in '+Math.round((Date.now()-start)/1000)+'s.');
