'use strict';
// Five distinct assembly classes. Only legal local VM operations.
// No black-box controller, cross-ant memory, hidden global state or new game rules.
const C=require('../src/config.js'),A=require('../src/assembler.js'),S=require('./selection-strategy.js');
const ins=(lines,...xs)=>lines.push(...xs.map(x=>x.endsWith(':')||x.startsWith(';')?x:'    '+x));
const source=(name,size,lines)=>['.class '+name,'.size '+size,'.memory 0',...lines].join('\n')+'\n';
function noHere(lines){
 // Draw 0..7 and map to all eight moving directions (skip HERE=4).
 ins(lines,'mov 8 -> r1','rand r1 -> r1','mov 4 -> r0','set-ge r1, r0 -> r0','add r1, r0 -> r1');
}
function worker(){
 const base=S.worker({size:1100,rotation:1,reverse:false,threat:2,food:3,harvest:2,hits:1,stay:true,fill:.90,foodMin:20,burst:3,randomHere:false,share:100,shareChecks:2,attackFirst:false});
 // Food trails are numerical tile marks 100+direction (scouts mark the
 // current tile immediately before moving onto an adjacent food tile).
 // Read only when no directly scanned food was available. Values are
 // validated as directions; stale/foreign marks cannot cause VM faults.
 const trace=[
 '    read -> r1','    mov 100 -> r0','    set-l r1, r0 -> r0','    goto trailRandom if r0',
 '    mov 100 -> r0','    sub r1, r0 -> r1','    mov 8 -> r0','    set-g r1, r0 -> r0','    goto trailRandom if r0',
 '    floor r1 -> r1','    mov 3 -> r0','    rand r0 -> r0','    goto trailRandom if r0',
 '    move r1','    goto loop if r7','trailRandom:'
 ].join('\n')+'\n';
 return base.replace('    mov 8 -> r1\n    rand r1 -> r1\n',trace+'    mov 8 -> r1\n    rand r1 -> r1\n');
}
function scout(){
 const lines=['; Fast scout: mark a direction to nearby food, then explore.'];
 ins(lines,'mov 1 -> r7','mov TILE_BASE -> r6','mov 160 -> r2','loop:','harvest','harvest');
 // Cover diagonal bearings first; scan overhead remains small.
 const dirs=['top-left','top-right','bottom-right','bottom-left'];
 for(const [i,d] of dirs.entries())ins(lines,`set-g ${d}, r2 -> r0`,`goto food${i} if r0`,`next${i}:`);
 noHere(lines);ins(lines,'move r1','harvest','move r1','harvest','move r1','harvest','move r1','goto loop if r7');
 for(const [i,d] of dirs.entries())ins(lines,`food${i}:`,`mod ${d}, r6 -> r0`,`goto next${i} if r0`,`mov ${100+C.DIR[d]} -> r0`,'mark r0',`move ${d}`,'goto loop if r7');
 return source('scout',650,lines);
}
function defender(){
 // Large body, broad enemy checks, guarded repeat attacks and energy
 // caching make this soldier more effective near encounters.
 return S.worker({size:2100,rotation:5,reverse:false,threat:5,food:2,harvest:2,hits:2,stay:true,fill:.82,foodMin:20,burst:2,randomHere:false,attackFirst:true,drain:750,drainTrigger:.7}).replace('.class worker','.class defender').replace('; Local worker: optional guarded combat, exploit ground energy, then forage.','; Defender: attack before harvesting; guard repeated strikes and cache surplus.');
}
function brood(name,size,reserve,roles,costs,disperse=false){
 const lines=['; '+name+': independent local reproduction; rotate child roles and retain an energy margin.'];
 const foodDirs=disperse?['bottom-right','right','top-right','top-left']:['top-left','top','left','bottom-left'];
 const birthDirs=disperse?['bottom-left','bottom','right','top-right']:['top-right','right','bottom-right','bottom'];
 ins(lines,'mov 1 -> r7','mov TILE_BASE -> r6','mov ENEMY -> r5','mov 0 -> r4','mov 240 -> r2');
 if(disperse){noHere(lines);ins(lines,'move r1','harvest','move r1','harvest','move r1','harvest','move r1');}
 ins(lines,'loop:','harvest','harvest');
 for(const [i,d] of foodDirs.slice(0,2).entries())ins(lines,`mod ${d}, r6 -> r0`,'set-e r0, r5 -> r0',`goto attack${i} if r0`);
 for(let i=0;i<roles.length-1;i++)ins(lines,`mov ${i} -> r3`,'set-e r4, r3 -> r0',`goto birth${i} if r0`);
 ins(lines,`goto birth${roles.length-1} if r7`);
 for(const [i,child] of roles.entries()){
  ins(lines,`birth${i}:`,'energy -> r1',`mov ${costs[child]+reserve} -> r3`,'set-l r1, r3 -> r0',
   // Do not indefinitely wait for an expensive sub-queen: fall back to the
   // next cheaper role while maintaining the same energy floor.
   `goto ${child==='sub-queen'?'birth1':'forage'} if r0`);
  for(const [j,d] of birthDirs.entries())ins(lines,`mod ${d}, r6 -> r0`,`goto nextbirth${i}_${j} if r0`,`spawn ${child}, ${d}`,'goto afterbirth if r7',`nextbirth${i}_${j}:`);
  ins(lines,'goto moveNow if r7');
 }
 ins(lines,'afterbirth:','add r4, r7 -> r4',`mov ${roles.length} -> r3`,'mod r4, r3 -> r4','goto forage if r7',
  'forage:','set-g here, r7 -> r0','goto loop if r0','moveNow:');
 for(const [i,d] of foodDirs.entries())ins(lines,`set-g ${d}, r2 -> r0`,`goto food${i} if r0`,`foodnext${i}:`);
 noHere(lines);ins(lines,'move r1','harvest','set-g here, r7 -> r0','goto loop if r0','move r1','harvest','set-g here, r7 -> r0','goto loop if r0','move r1','goto loop if r7');
 for(const [i,d] of foodDirs.entries())ins(lines,`food${i}:`,`mod ${d}, r6 -> r0`,`goto foodnext${i} if r0`,`move ${d}`,'goto loop if r7');
 for(const [i,d] of foodDirs.slice(0,2).entries())ins(lines,`attack${i}:`,`attack ${d}`,'goto loop if r7');
 return source(name,size,lines);
}
function create(config=C.SPECIALIZATION){
 const children={worker:worker(),scout:scout(),defender:defender()};
 const cost=src=>C.spawnCost(A.compileClass(src,config),config);
 const costs=Object.fromEntries(Object.entries(children).map(([k,v])=>[k,cost(v)]));
 children['sub-queen']=brood('sub-queen',3600,1200,['scout','worker','defender','worker'],costs,true);
 costs['sub-queen']=cost(children['sub-queen']);
 const queen=brood('queen',8000,3400,['sub-queen','scout','worker','defender','worker','scout'],costs);
 const classes=Object.entries({queen,...children}).map(([k,v])=>({file:k+'.ant',source:v}));
 const c={id:'federation',name:'Federation',description:'Five-role colony: mobile queens and sub-queens reproduce locally, scouts leave food marks, workers gather/share, defenders fight.',queen:'queen',classes,origin:{type:'specialized',costs,roles:{queen:'sub-queen/scout/worker/defender/worker/scout', 'sub-queen':'scout/worker/defender/worker',worker:'resource gathering, limited sharing and trail use',scout:'fast exploration and local food marks',defender:'attack-first local patrol'}}};
 A.compileColony(c,config);return c;
}
function recalibrate(config=C.SPECIALIZATION){
 return require('../tournament/optimization/release/champions.json').map(c=>{
  const g=c.origin.genes,w=c.classes.find(f=>f.file==='worker.ant').source,queen=S.queen(g,w,config);
  return {...c,description:c.description+' Hatch threshold recalibrated for cheaper spawn overhead.',classes:c.classes.map(f=>f.file==='queen.ant'?{...f,source:queen}:f),origin:{...c.origin,spawnProfile:{...config.spawn}}};
 });
}
module.exports={create,recalibrate};
if(require.main===module){
 const c=create(),cls=A.compileColony(c,C.SPECIALIZATION);
 console.table(Object.values(cls.classes).map(x=>({class:x.name,size:x.size,instructions:x.code.length,cost:C.spawnCost(x,C.SPECIALIZATION),oldCost:C.spawnCost(x,C.HISTORICAL)})));
}
