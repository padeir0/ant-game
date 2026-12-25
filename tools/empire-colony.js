'use strict';
// Empire: adapt Federation's decentralised brood and the champions' local
// combat/foraging. All learned state is private bounded VM memory.
// Every emitted instruction is an ordinary ant instruction, never JS at run time.
const C=require('../src/config.js'),A=require('../src/assembler.js'),S=require('./selection-strategy.js');
const ins=(l,...xs)=>l.push(...xs.map(x=>x.endsWith(':')||x.startsWith(';')?x:'    '+x));
const src=(name,size,memory,l)=>['.class '+name,'.size '+size,'.memory '+memory,...l].join('\n')+'\n';
const dcode=d=>C.DIR[d];
// Memory [0,H): direct-mapped recent exploration-origin cache.
// Exact key = 1+x+128*y, bucket = key mod H. Zero denotes empty.
// M[H]: persisted bearing+1 (0 denotes no heading). M[H+1...] role-specific.
// On a revisited origin, change bearing; on a first visit, continue last bearing.
// A failed burst leaves the origin unchanged, so it forces a new draw next time.
// All position keys are local observations and cells may be replaced by collisions.
// Use r0,r1,r2,r3 as scratch and preserve r4,5,6,7.
function navigation(l,H,foodThreshold,fillThreshold,options={}){
 ins(l,'; Private origin history and persistent bearing.','position -> r0, r1','mov 128 -> r2','mul r1, r2 -> r1','add r0, r1 -> r1','add r1, r7 -> r1',
  `mov ${H} -> r2`,'mod r1, r2 -> r0','load [r0] -> r3','store r1 -> [r0]','set-e r3, r1 -> r3','goto navRandom if r3');
 if(options.trails){
  ins(l,'; Only unvisited origins consult a mark; bypass stale marks on revisit.','read -> r1','mov 100 -> r0','set-l r1, r0 -> r0','goto navRemember if r0',
   'mov 100 -> r0','sub r1, r0 -> r1','mov 8 -> r0','set-g r1, r0 -> r0','goto navRemember if r0','floor r1 -> r1',
   'mov 4 -> r0','set-e r1, r0 -> r0','goto navRemember if r0','mov 3 -> r0','rand r0 -> r0','goto navRemember if r0','goto navSave if r7');
 }
 if(options.pursue){
  ins(l,`mov ${H+1} -> r0`,'load [r0] -> r1','goto navPursue if r1','goto navRemember if r7',
   'navPursue:','mov 0 -> r2','store r2 -> [r0]','sub r1, r7 -> r1','goto navSave if r7');
 }
 ins(l,'navRemember:',`mov ${H} -> r0`,'load [r0] -> r1','goto navDecode if r1','navRandom:',
  'mov 8 -> r1','rand r1 -> r1','mov 4 -> r2','set-ge r1, r2 -> r2','add r1, r2 -> r1',
  'navSave:','add r1, r7 -> r1',`mov ${H} -> r0`,'store r1 -> [r0]','navDecode:','sub r1, r7 -> r1',`mov ${foodThreshold} -> r2`,`mov ${fillThreshold} -> r3`);
}
const randomBlock='    mov 8 -> r1\n    rand r1 -> r1\n    mov 4 -> r0\n    set-ge r1, r0 -> r0\n    add r1, r0 -> r1\n';
function patchNavigation(base,H,food,fill,options){
 const l=[];navigation(l,H,food,fill,options);
 if(!base.includes(randomBlock))throw Error('Expected random movement policy');
 return base.replace(randomBlock,l.join('\n')+'\n');
}
function worker(){
 const H=19,size=1150,fill=.86,foodMin=20;
 // Longstride's moderate worker body, efficient harvesting, Federation's
 // direct donations and food marks, with a persistent learned roaming state.
 const base=S.worker({size,rotation:1,reverse:false,threat:2,food:4,harvest:3,hits:1,stay:true,fill,foodMin,burst:4,randomHere:false,share:120,shareChecks:2,attackFirst:false});
 return patchNavigation(base.replace('.memory 0',`.memory ${H+1}`),H,foodMin*8,Math.floor(size*fill),{trails:true});
}
function scout(){
 const H=31,l=['; Scout: local directional marks plus a 31-bucket private exploration cache.'];
 ins(l,'mov 1 -> r7','mov TILE_BASE -> r6','mov 160 -> r2','loop:','harvest','harvest');
 const dirs=['top-left','top-right','bottom-right','bottom-left'];
 for(const [i,d] of dirs.entries())ins(l,`set-g ${d}, r2 -> r0`,`goto food${i} if r0`,`next${i}:`);
 navigation(l,H,160,0);
 ins(l,'move r1','harvest','move r1','harvest','move r1','harvest','move r1','harvest','move r1','goto loop if r7');
 for(const [i,d] of dirs.entries())ins(l,`food${i}:`,`mod ${d}, r6 -> r0`,`goto next${i} if r0`,`mov ${100+dcode(d)} -> r0`,'mark r0',`move ${d}`,'goto loop if r7');
 return src('scout',700,H+1,l);
}
function legionary(){
 const H=13,size=2400,fill=.79,food=20,dirs=['bottom','bottom-left','left','top-left','top'];
 let base=S.worker({size,rotation:5,reverse:false,threat:5,food:3,harvest:3,hits:2,stay:true,fill,foodMin:food,burst:3,randomHere:false,attackFirst:true,drain:850,drainTrigger:.72})
 .replace('.class worker','.class legionary').replace('.memory 0',`.memory ${H+2}`);
 // Keep last observed enemy bearing, not an enemy identity or global position.
 // On a later new roaming origin try it once, then clear the cached observation.
 for(const [i,d] of dirs.entries())base=base.replace(`hit${i}:\n`,`hit${i}:\n    mov ${H+1} -> r0\n    mov ${dcode(d)+1} -> r1\n    store r1 -> [r0]\n`);
 return patchNavigation(base,H,food*8,Math.floor(size*fill),{pursue:true});
}
function brood(name,size,reserve,rotation,costs,governor=false){
 const H=13,cur=H+1,alarm=H+2,init=H+3,memory=H+(governor?4:3);
 const l=['; Independent reproductive centre. Persistent brood cursor and recent enemy alert.'];
 const dirs=governor?['bottom-right','right','top-right','top-left']:['top-left','top','left','bottom-left'];
 const birthDirs=governor?['bottom-left','bottom','right','top-right']:['top-right','right','bottom-right','bottom'];
 const minimum=Math.min(...rotation.map(c=>costs[c]+reserve));
 ins(l,'mov 1 -> r7','mov TILE_BASE -> r6','mov ENEMY -> r5','mov 240 -> r2');
 if(governor){
  ins(l,`mov ${init} -> r0`,'load [r0] -> r1','goto loop if r1','store r7 -> [r0]',
   'mov 8 -> r1','rand r1 -> r1','mov 4 -> r0','set-ge r1, r0 -> r0','add r1, r0 -> r1','move r1','harvest','move r1','harvest','move r1','harvest','move r1');
 }
 ins(l,'loop:','harvest','harvest');
 for(const [i,d] of dirs.slice(0,2).entries())ins(l,`mod ${d}, r6 -> r0`,'set-e r0, r5 -> r0',`goto threat${i} if r0`);
 ins(l,'energy -> r3',`mov ${minimum} -> r0`,'set-l r3, r0 -> r0','goto forage if r0');
 // Select one valid adjacent tile and share its direction among all spawn
 // branches. Avoid duplicating four tile checks per child class.
 for(const [i,d] of birthDirs.entries())ins(l,`mod ${d}, r6 -> r0`,`goto birthnext${i} if r0`,`mov ${dcode(d)} -> r1`,'goto choose if r7',`birthnext${i}:`);
 ins(l,'goto moveNow if r7','choose:',`mov ${alarm} -> r0`,'load [r0] -> r0','goto emergency if r0',
  'regular:',`mov ${cur} -> r0`,'load [r0] -> r4');
 for(let i=0;i<rotation.length-1;i++)ins(l,`mov ${i} -> r0`,'set-e r4, r0 -> r0',`goto hatch_${rotation[i]} if r0`);
 ins(l,`goto hatch_${rotation.at(-1)} if r7`);
 for(const child of new Set(rotation)){
  ins(l,`hatch_${child}:`,`mov ${costs[child]+reserve} -> r0`,'set-l r3, r0 -> r0',`goto ${child==='governor'?'hatch_scout':'forage'} if r0`,`spawn ${child}, r1`,'goto afterbirth if r7');
 }
 ins(l,'emergency:',`mov ${costs.legionary+reserve} -> r0`,'set-l r3, r0 -> r0','goto regular if r0',
  'spawn legionary, r1',`mov ${alarm} -> r0`,'mov 0 -> r1','store r1 -> [r0]','goto forage if r7',
  'afterbirth:','add r4, r7 -> r4',`mov ${rotation.length} -> r0`,'mod r4, r0 -> r4',`mov ${cur} -> r0`,'store r4 -> [r0]',
  'forage:','set-g here, r7 -> r0','goto loop if r0','moveNow:');
 for(const [i,d] of dirs.entries())ins(l,`set-g ${d}, r2 -> r0`,`goto food${i} if r0`,`foodnext${i}:`);
 navigation(l,H,240,0);
 ins(l,'move r1','harvest','set-g here, r7 -> r0','goto loop if r0','move r1','harvest','set-g here, r7 -> r0','goto loop if r0','move r1','goto loop if r7');
 for(const [i,d] of dirs.entries())ins(l,`food${i}:`,`mod ${d}, r6 -> r0`,`goto foodnext${i} if r0`,`move ${d}`,'goto loop if r7');
 for(const [i,d] of dirs.slice(0,2).entries())ins(l,`threat${i}:`,`mov ${alarm} -> r0`,'store r7 -> [r0]',`attack ${d}`,'goto loop if r7');
 return src(name,size,memory,l);
}
function create(config=C.LEGACY){
 const children={worker:worker(),scout:scout(),legionary:legionary()};
 const cost=s=>C.spawnCost(A.compileClass(s,config),config);
 const costs=Object.fromEntries(Object.entries(children).map(([k,v])=>[k,cost(v)]));
 children.governor=brood('governor',3900,1050,['scout','worker','legionary','worker','scout'],costs,true);
 costs.governor=cost(children.governor);
 const queen=brood('queen',8000,2900,['governor','scout','worker','legionary','worker','scout'],costs);
 const classes=Object.entries({queen,...children}).map(([k,v])=>({file:k+'.ant',source:v}));
 const c={id:'empire',name:'Empire',description:'Memory-enabled colony: adaptive queens/governors, persistent exploration, scout food marks, worker donations and legionary pursuit.',queen:'queen',classes,origin:{type:'memory-aware',costs,profile:config.spawn,historyBuckets:{queen:13,governor:13,worker:19,scout:31,legionary:13}}};
 A.compileColony(c,config);return c;
}
module.exports={create,brood};
if(require.main===module){const c=create();console.table(Object.values(A.compileColony(c,C.LEGACY).classes).map(x=>({class:x.name,size:x.size,memory:x.memory,instructions:x.code.length,cost:C.spawnCost(x,C.LEGACY)})));}
