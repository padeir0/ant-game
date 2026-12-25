#!/usr/bin/env node
'use strict';
// Current rules: all ten pairs, mirrored seats, common map seeds on each preset.
const fs=require('node:fs'),path=require('node:path');
const C=require('../src/config'),B=require('../src/colonies'),W=require('../src/world'),T=require('./tournament');
const args=process.argv.slice(2),opt=(k,d)=>args.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
const count=Number(opt('maps',1)),prefix=opt('seed','terrain-benchmark-v1'),out=path.resolve(opt('out','tournament/terrain/benchmark.json'));
if(!Number.isSafeInteger(count)||count<1||count>32)throw Error('--maps must be 1–32');
const entrants=B.terrainBuiltins(),result={mapsPerType:count,seedPrefix:prefix,entrants,arenas:{}};
for(const type of Object.keys(C.MAP_TYPES)){
 const config=C.withMap(C.TERRAIN_HISTORICAL,type),matches=[],maps=[];
 for(let k=0;k<count;k++){
  const seed=prefix+'-'+k,w=W.generate(config,seed);
  maps.push({seed,attempt:w.attempt,rock:w.blocked.filter(x=>x===1).length,sand:w.blocked.filter(x=>x===2).length,foodTiles:w.energy.filter(x=>x>0).length,energy:w.energy.reduce((a,b)=>a+b,0),queenPath:W.distances(w,[w.queens[0]])[w.queens[1]]});
 }
 for(let i=0;i<entrants.length;i++)for(let j=i+1;j<entrants.length;j++)for(const {seed} of maps)for(const [a,b] of [[entrants[i],entrants[j]],[entrants[j],entrants[i]]]){
  matches.push(T.runOne(a,b,seed,config));
  console.log(type,matches.length+'/'+(20*count),a.id,b.id,matches.at(-1).winner,matches.at(-1).cycles);
 }
 result.arenas[type]={config,maps,matches,standings:T.rank(entrants,matches)};
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');
}
