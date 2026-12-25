'use strict';
// Policy generator only. The browser executes ordinary assembly, not this JS.
const fs=require('node:fs'),path=require('node:path'),C=require('../src/config'),A=require('../src/assembler'),B=require('../src/colonies'),E=require('./empire-colony');
const DIRS=['top-left','top','top-right','right','bottom-right','bottom','bottom-left','left'];
const d=(i)=>DIRS[(i+8)%8],code=dir=>C.DIR[dir];
const line=(l,...xs)=>l.push(...xs.map(x=>x.endsWith(':')||x.startsWith(';')?x:'    '+x));
const src=(name,size,memory,l)=>['.class '+name,'.size '+size,'.memory '+memory,...l].join('\n')+'\n';
const PARAMS=Object.freeze({builderSize:2500,builderHistory:13,buildReserve:1050,builderAidBelow:1900,queenAidBelow:6200,governorAidBelow:3200,workerAidMin:680,aidAmount:350,builderMessage:16384,broodMessage:32768});
function aidBroadcast(l,threshold,roleBase,restoreFood=null){
 line(l,'; Broadcast own coordinates to adjacent tiles only when refueling is needed.',
  'energy -> r0',`mov ${threshold} -> r1`,'set-ge r0, r1 -> r0','goto aidDone if r0',
  'position -> r0, r1','mov 128 -> r2','mul r1, r2 -> r1','add r0, r1 -> r1',`mov ${roleBase} -> r2`,'add r2, r1 -> r1');
 for(const dir of DIRS)line(l,`send ${dir}, r1`);
 line(l,'aidDone:');
 if(restoreFood!==null)line(l,`mov ${restoreFood} -> r2`);
}
function worker(base){
 const l=[];
 line(l,'; Priority aid: eat first, then process a local signed-coordinate request before generic donations.',
  'recv -> r0',`mov ${PARAMS.builderMessage} -> r1`,'set-l r0, r1 -> r1','goto priorityDone if r1',
  'mov 49152 -> r1','set-ge r0, r1 -> r1','goto priorityDone if r1',
  'floor r0 -> r1','set-ne r0, r1 -> r1','goto priorityDone if r1',
  'mov 16384 -> r1','mod r0, r1 -> r6','energy -> r0',`mov ${PARAMS.workerAidMin} -> r1`,
  'set-l r0, r1 -> r0','goto priorityDone if r0',
  'position -> r0, r1','mov 128 -> r5','mul r1, r5 -> r1','add r0, r1 -> r1','sub r6, r1 -> r6','mov ENEMY -> r5');
 for(const dir of DIRS){
  const idx=code(dir),delta=C.DX[idx]+128*C.DY[idx];
  line(l,`mov ${delta} -> r1`,'set-e r6, r1 -> r0',`goto priority_${dir} if r0`);
 }
 line(l,'goto priorityDone if r7');
 for(const dir of DIRS)line(l,`priority_${dir}:`,`set-ne ${dir}-tags, r7 -> r0`,'goto priorityDone if r0',
  `mov ${PARAMS.aidAmount} -> r1`,`deposit ${dir}, r1`,'goto loop if r7');
 line(l,'priorityDone:');
 const needle='    energy -> r1\n    set-l r1, r3 -> r0\n    goto feedDone if r0';
 if(!base.includes(needle))throw Error('Empire worker aid entry not found');
 return base.replace(needle,l.join('\n')+'\n'+needle);
}
function builder(){
 const H=PARAMS.builderHistory,l=['; Builder: persistent origin cache, resource-safe earthworks and local defensive walls.'];
 line(l,'mov 1 -> r7','mov ENEMY -> r5','mov SAND -> r6','loop:','harvest','harvest');
 aidBroadcast(l,PARAMS.builderAidBelow,PARAMS.builderMessage);
 line(l,'energy -> r0',`mov ${PARAMS.buildReserve} -> r1`,'set-l r0, r1 -> r0','goto forage if r0');
 // Threat wall: move sand from rear half-plane towards either adjacent flank
 // of a hostile ant. Never take a block from the threatened side.
 for(const dir of DIRS)line(l,`set-e ${dir}-tags, r5 -> r0`,`goto wall_${dir} if r0`);
 // A brood request also provides a local anchor for perimeter works. Facing
 // away from the requester, move sand from its immediate surroundings into an
 // outward flank. Reuse the threat-wall routine, but never attack an ally.
 line(l,'recv -> r0','mov 32768 -> r1','set-l r0, r1 -> r1','goto forage if r1',
  'mov 49152 -> r1','set-ge r0, r1 -> r1','goto forage if r1','floor r0 -> r1','set-ne r0, r1 -> r1','goto forage if r1',
  'mov 16384 -> r1','mod r0, r1 -> r1','position -> r0, r2','mov 128 -> r3','mul r2, r3 -> r2','add r0, r2 -> r2','sub r1, r2 -> r3');
 for(const [i,dir] of DIRS.entries()){
  const idx=code(dir),delta=C.DX[idx]+128*C.DY[idx],next=`broodNext_${dir}`;
  line(l,`mov ${delta} -> r0`,'set-ne r3, r0 -> r0',`goto ${next} if r0`,
   `set-ne ${dir}-tags, r7 -> r0`,'goto forage if r0',`goto wall_${d(i+4)} if r7`,next+':');
 }
 line(l,'forage:','energy -> r0','mov 2100 -> r1','set-ge r0, r1 -> r0','goto foodScan if r0','goto loop if here-energy','foodScan:');
 for(const dir of DIRS)line(l,`goto foodNext_${dir} if ${dir}-tags`,`goto food_${dir} if ${dir}-energy`,`foodNext_${dir}:`);
 // Copy the spirit of Empire's bounded origin cache, with one move per loop.
 line(l,'; Remember recent origins and the bearing, change bearing when a move stalls.',
  'position -> r0, r1','mov 128 -> r2','mul r1, r2 -> r1','add r0, r1 -> r1','add r1, r7 -> r1',
  `mov ${H} -> r2`,'mod r1, r2 -> r0','load [r0] -> r3','store r1 -> [r0]','set-e r3, r1 -> r3','goto navRandom if r3',
  `mov ${H} -> r0`,'load [r0] -> r1','goto navDecode if r1','navRandom:',
  'mov 8 -> r1','rand r1 -> r1','mov 4 -> r2','set-ge r1, r2 -> r2','add r1, r2 -> r1',
  'add r1, r7 -> r1',`mov ${H} -> r0`,'store r1 -> [r0]','navDecode:','sub r1, r7 -> r1');
 for(const dir of DIRS.slice(0,-1))line(l,`mov ${code(dir)} -> r0`,'set-e r1, r0 -> r0',`goto path_${dir} if r0`);
 line(l,`goto path_${DIRS.at(-1)} if r7`,'pathMove:','move r1','goto loop if r7');
 for(const dir of DIRS)line(l,`food_${dir}:`,`move ${dir}`,'goto loop if r7');
 // A desired sand heading is opened by shifting a block to an empty,
 // energy-free lateral position. All actions use the engine's
 // ordinary contest mechanics; after a failed build, movement may fail too.
 for(const [i,dir] of DIRS.entries()){
  line(l,`path_${dir}:`,`set-ne ${dir}-tags, r6 -> r0`,'goto pathMove if r0');
  for(const [j,to] of [d(i+2),d(i-2)].entries()){
   const next=`pathNext_${dir}_${j}`;
   line(l,`goto ${next} if ${to}-tags`,`goto ${next} if ${to}-energy`,`mov ${code(to)} -> r2`,'goto passageBuild if r7',next+':');
  }
  line(l,'goto loop if r7');
 }
 line(l,'passageBuild:','energy -> r0',`mov ${PARAMS.buildReserve} -> r3`,'set-l r0, r3 -> r0','goto loop if r0','build r1, r2 ; passage','move r1','goto loop if r7');
 // A wall is formed by shifting sand from the rear towards a threat flank.
 // No resource tile is buried; no teammate tile is used as a destination.
 for(const [i,dir] of DIRS.entries()){
  const destination=`wallDest_${dir}`,attack=`wallAttack_${dir}`;
  line(l,`wall_${dir}:`);
  for(const [j,from] of [d(i+4),d(i+3),d(i+5)].entries()){
   const next=`wallFrom_${dir}_${j}`;
   line(l,`set-ne ${from}-tags, r6 -> r0`,`goto ${next} if r0`,`mov ${code(from)} -> r1`,`goto ${destination} if r7`,next+':');
  }
  line(l,`goto ${attack} if r7`,destination+':');
  for(const [j,to] of [d(i-1),d(i+1)].entries()){
   const next=`wallTo_${dir}_${j}`;
   line(l,`goto ${next} if ${to}-tags`,`goto ${next} if ${to}-energy`,`mov ${code(to)} -> r2`,'goto wallBuild if r7',next+':');
  }
  line(l,attack+':','goto forage if r7');
 }
 line(l,'wallBuild:','energy -> r0',`mov ${PARAMS.buildReserve} -> r3`,'set-l r0, r3 -> r0','goto loop if r0','build r1, r2 ; wall','goto loop if r7');
 return src('builder',PARAMS.builderSize,H+1,l);
}
function brood(name,size,reserve,rotation,costs,governor=false){
 const l=[];
 aidBroadcast(l,governor?PARAMS.governorAidBelow:PARAMS.queenAidBelow,PARAMS.broodMessage,30);
 const base=B.migrateSource(E.brood(name,size,reserve,rotation,costs,governor));
 const needle='loop:\n    harvest\n    harvest\n';
 if(!base.includes(needle))throw Error('Empire brood loop not found');
 // After every regular birth return to harvest and broadcast before roaming.
 const guard=[];
 line(guard,'; Invest in builders only near sand or substantial ground energy.',
  'mov SAND -> r6');
 for(const dir of DIRS)line(guard,`set-e ${dir}-tags, r6 -> r0`,'goto builderReady if r0');
 line(guard,'mov 260 -> r6');
 for(const dir of ['here',...DIRS])line(guard,`set-g ${dir}-energy, r6 -> r0`,'goto builderReady if r0');
 line(guard,'goto hatch_scout if r7','builderReady:');
 return base.replace(needle,needle+l.join('\n')+'\n')
  .replace('hatch_builder:\n','hatch_builder:\n'+guard.join('\n')+'\n')
  .replace(`    mov ${costs.builder+reserve} -> r0\n    set-l r3, r0 -> r0\n    goto forage if r0\n    spawn builder, r1`,
   `    mov ${costs.builder+reserve} -> r0\n    set-l r3, r0 -> r0\n    goto hatch_scout if r0\n    spawn builder, r1`)
  .replace('    store r4 -> [r0]\nforage:', '    store r4 -> [r0]\n    goto loop if r7\nforage:');
}
function create(config=C.STAGE15_HISTORICAL){
 const empire=B.terrainBuiltins().find(c=>c.id==='empire');
 const old=Object.fromEntries(empire.classes.map(f=>[f.file.replace('.ant',''),f.source]));
 const children={worker:worker(old.worker),scout:old.scout,legionary:old.legionary,builder:builder()};
 const cost=s=>C.spawnCost(A.compileClass(s,config),config);
 const costs=Object.fromEntries(Object.entries(children).map(([k,v])=>[k,cost(v)]));
 children.governor=brood('governor',4500,650,['worker','scout','builder','worker','legionary','scout'],costs,true);
 costs.governor=cost(children.governor);
 const queen=brood('queen',8000,2250,['worker','scout','builder','worker','legionary','governor','worker','scout'],costs);
 const classes=Object.entries({queen,...children}).map(([k,v])=>({file:k+'.ant',source:v}));
 const c={id:'engineers',name:'Engineers',description:'Empire-inspired memory colony with earthmoving builders, defensive sand walls and priority local refueling for builders and brood ants.',queen:'queen',classes,origin:{type:'engineering',parent:'empire',costs,parameters:PARAMS,profile:config.spawn}};
 A.compileColony(c,config);return c;
}
function embed(){
 const c=create(),root=path.resolve(__dirname,'..'),out=path.join(root,'tournament/engineers/colonies');
 fs.mkdirSync(out,{recursive:true});
 for(const f of c.classes)fs.writeFileSync(path.join(out,f.file),f.source);
 fs.writeFileSync(path.join(root,'src/engineers.js'),"(function(root,factory){\n const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AntGame.Engineers=api;\n})(globalThis,function(){return "+JSON.stringify(c,null,2)+";});\n");
 console.table(Object.values(A.compileColony(c,C.STAGE15_HISTORICAL).classes).map(x=>({class:x.name,size:x.size,memory:x.memory,instructions:x.code.length,cost:C.spawnCost(x,C.STAGE15_HISTORICAL)})));
}
module.exports={create,PARAMS};
if(require.main===module)embed();
