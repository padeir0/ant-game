'use strict';
// Assembly emitters for deliberately designed, local-only policies. No mutation RNG.
const C=require('../src/config.js'),A=require('../src/assembler.js');
const D=['top-left','top','top-right','right','bottom-right','bottom','bottom-left','left'];
const ordered=(g,queen=false)=>{const rotation=queen?(g.qRotation??g.rotation):g.rotation,reverse=queen?(g.qReverse??g.reverse):g.reverse;return Array.from({length:8},(_,i)=>D[(rotation+(reverse?-i:i)+16)%8]);};
const source=(name,size,lines)=>[`.class ${name}`,`.size ${size}`,'.memory 0',...lines].join('\n')+'\n';
const ins=(lines,...xs)=>lines.push(...xs.map(x=>x.endsWith(':')||x.startsWith(';')?x:'    '+x));
// Registers: r7=1, r6=8, r5=enemy tag, r4=0, r3=energy threshold,
// r2=food threshold, r1=scratch/direction/energy, r0=predicate.
function pre(lines,threshold,foodThreshold){ins(lines,'mov 1 -> r7','mov TILE_BASE -> r6','mov ENEMY -> r5','mov 0 -> r4',`mov ${threshold} -> r3`,`mov ${foodThreshold*8} -> r2`);}
function threats(lines,dirs,hits,returnTo,drain=0,body=0,trigger=0.75){
 for(const [i,d] of dirs.entries())ins(lines,`mod ${d}, r6 -> r0`,'set-e r0, r5 -> r0',`goto hit${i} if r0`);
 return ()=>{for(const [i,d] of dirs.entries()){
  ins(lines,`hit${i}:`);
  if(drain){
   // Attack can only steal into available body capacity. Cache energy below
   // ourselves only when sufficiently charged, then confirm enemy again.
   ins(lines,'energy -> r1',`mov ${Math.floor(body*trigger)} -> r0`,'set-l r1, r0 -> r0',`goto strike${i} if r0`,`mov ${drain} -> r1`,'deposit here, r1',
    `strike${i}:`,`mod ${d}, r6 -> r0`,'set-ne r0, r5 -> r0',`goto ${returnTo} if r0`);
  }
  ins(lines,`attack ${d}`);
  for(let j=1;j<hits;j++)ins(lines,`mod ${d}, r6 -> r0`,'set-ne r0, r5 -> r0',`goto ${returnTo} if r0`,`attack ${d}`);
  ins(lines,`goto ${returnTo} if r7`);
 }};
}
function movement(lines,dirs,returnTo,burst=1,options={}){
 // Check adjacent food without confusing obstacle/occupant tags for energy.
 for(const [i,d] of dirs.entries())ins(lines,`set-g ${d}, r2 -> r0`,`goto food${i} if r0`,`next${i}:`);
 if(options.randomHere===false){
  ins(lines,'mov 8 -> r1','rand r1 -> r1','mov 4 -> r0','set-ge r1, r0 -> r0','add r1, r0 -> r1','move r1');
 }else ins(lines,'mov 9 -> r1','rand r1 -> r1','move r1');
 // A random-bearing burst expands territory more quickly than independent
 // one-tile random steps. Harvest during a burst; return to the main policy
 // immediately if the current tile still holds food.
 for(let i=1;i<burst;i++){
  for(let j=0;j<(options.burstHarvest??1);j++)ins(lines,'harvest');
  if(options.burstStop!==false)ins(lines,'set-g here, r7 -> r0',`goto ${returnTo} if r0`);
  ins(lines,'move r1');
 }
 ins(lines,`goto ${returnTo} if r7`);
 for(const [i,d] of dirs.entries())ins(lines,`food${i}:`,`mod ${d}, r6 -> r0`,'set-ne r0, r4 -> r0',`goto next${i} if r0`,`move ${d}`,`goto ${returnTo} if r7`);
}
function pursue(lines,g){
 // Try a few FIFO events; they are only historical local observations, not
 // live global coordinates. Steer one neighboring step toward an enemy event.
 for(let i=0;i<g.pursuit;i++)ins(lines,'sense -> r0, r1, r2','mod r2, r6 -> r2','set-e r2, r5 -> r2','goto chase if r2');
 ins(lines,'mov '+g.foodMin*8+' -> r2','goto normalMove if r7',
 'chase:','position -> r2, r3','set-g r0, r2 -> r4','set-l r0, r2 -> r0','sub r4, r0 -> r0','set-g r1, r3 -> r4','set-l r1, r3 -> r1','sub r4, r1 -> r1','mov 3 -> r4','mul r1, r4 -> r1','add r0, r1 -> r0','mov 4 -> r4','add r0, r4 -> r0','move r0',
 'mov 0 -> r4','mov '+Math.floor(g.size*g.fill)+' -> r3','mov '+g.foodMin*8+' -> r2','goto loop if r7','normalMove:');
}
function worker(g){
 const lines=['; Local worker: optional guarded combat, exploit ground energy, then forage.'];
 pre(lines,Math.floor(g.size*g.fill),g.foodMin);
 const order=ordered(g);ins(lines,'loop:');
 // A low-cost harvest occurs before threat checks, as in the original family.
 if(!g.attackFirst)for(let i=0;i<g.harvest;i++)ins(lines,'harvest');
 const hits=threats(lines,order.slice(0,g.threat),g.hits,'loop',g.drain,g.size,g.drainTrigger);
 if(g.attackFirst)for(let i=0;i<g.harvest;i++)ins(lines,'harvest');
 if(g.share){
  // Transfer only above the fill threshold. A local friend may be hungry or
  // comatose; the tile tag does not reveal its internal energy.
  ins(lines,'energy -> r1','set-l r1, r3 -> r0','goto feedDone if r0');
  for(const [i,d] of order.slice(0,g.shareChecks??2).entries()){
   ins(lines,`mod ${d}, r6 -> r0`,'set-ne r0, r7 -> r0',`goto feedNext${i} if r0`,`mov ${g.share} -> r1`,`deposit ${d}, r1`,'goto feedDone if r7',`feedNext${i}:`);
  }
  ins(lines,'feedDone:');
 }
 if(g.stay){ins(lines,'energy -> r1','set-ge r1, r3 -> r0','goto seek if r0','set-g here, r7 -> r0','goto loop if r0');}
 ins(lines,'seek:');if(g.pursuit)pursue(lines,g);movement(lines,order.slice(0,g.food),'loop',g.burst,{randomHere:g.randomHere,burstHarvest:g.burstHarvest,burstStop:g.burstStop});hits();
 return source('worker',g.size,lines);
}
function queen(g,child,config=C.HISTORICAL){
 const lines=['; Mobile queen: preserve reserve, hatch locally, forage, optionally attack.'];
 const cost=C.spawnCost(A.compileClass(child,config),config);
 pre(lines,cost+g.reserve,g.qFoodMin);
 const order=ordered(g,true);ins(lines,'loop:');
 for(let i=0;i<g.queenHarvest;i++)ins(lines,'harvest');
 const hits=threats(lines,order.slice(0,g.qThreat),g.qHits,'loop',g.qDrain,8000,g.qDrainTrigger);
 ins(lines,'energy -> r1','set-ge r1, r3 -> r0','goto birth if r0');
 // If the queen could still absorb useful food, stay; otherwise explore.
 if(g.qStay)ins(lines,'set-g here, r7 -> r0','goto loop if r0');
 ins(lines,'seek:');movement(lines,order.slice(0,g.qFood),'loop',g.qBurst,{randomHere:g.qRandomHere,burstHarvest:g.qBurstHarvest,burstStop:g.qBurstStop});
 ins(lines,'birth:');
 const after=g.qMobile?'seek':'loop';
 if(g.birthChecks){
  // An occupied/blocked tile has a nonzero low tag. Never pay a 36-energy
  // spawn fee for a tile already known to be blocked (simultaneous contests
  // can still defeat a checked spawn).
  for(const [i,d] of order.slice(0,g.birthChecks).entries()){
   ins(lines,`mod ${d}, r6 -> r0`,`goto birthnext${i} if r0`,`spawn worker, ${d}`,`goto ${after} if r7`,`birthnext${i}:`);
  }
  ins(lines,'goto seek if r7');
 }else{
  if(g.birthHere===false)ins(lines,'mov 8 -> r1','rand r1 -> r1','mov 4 -> r0','set-ge r1, r0 -> r0','add r1, r0 -> r1');
  else ins(lines,'mov 9 -> r1','rand r1 -> r1');
  ins(lines,'spawn worker, r1',`goto ${after} if r7`);
 }
 hits();return source('queen',8000,lines);
}
function genes(parent){
 const g=parent.genes;
 if(Object.hasOwn(g,'stay'))return {...g};
 return {...g,hits:g.doubleHit?2:1,stay:true,fill:0.85,foodMin:20,qStay:true,qFood:2,qFoodMin:40,qThreat:0,qHits:1,qMobile:true};
}
function make(parent,id,name,patch,rationale){
 const g={...genes(parent),...patch};delete g.doubleHit;
 const w=worker(g),q=queen(g,w);
 const c={id,name,parent:parent.id,genes:g,description:rationale,mutation:{changes:patch,rationale},queen:'queen',classes:[{file:'queen.ant',source:q},{file:'worker.ant',source:w}]};
 A.compileColony(c,C.HISTORICAL);return c;
}
module.exports={make,genes,worker,queen};
