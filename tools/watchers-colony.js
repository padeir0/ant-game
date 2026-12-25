#!/usr/bin/env node
'use strict';
// Build a transparent baseline using the proven Vanguard local foraging loop.
// The editable assembly output is authoritative. Tune via explicit options.
const fs=require('node:fs'),path=require('node:path'),A=require('../src/assembler'),C=require('../src/config');
const vanguard=require('../src/solo-free').find(c=>c.id==='champion-3');
const defaults={workerSize:1300,workerEye:3,coordinatorSize:2200,coordinatorEye:4,broodInterval:5,queenReserve:1900,reportFood:400,groupBudget:4};
const asm=(...a)=>a.map(x=>x.endsWith(':')||x.startsWith(';')?x:'    '+x).join('\n')+'\n';
function body(name,size,eye){
 return vanguard.classes.find(f=>f.file==='worker.ant').source
  .replace('.class worker','.class '+name).replace('.size 850','.size '+size)
  .replace('.memory 0','.memory 0\n.eyesight '+eye)
  .replaceAll('mov 810 -> r4','mov '+(size-40)+' -> r4')
  .replace('mov 680 -> r0','mov '+Math.floor(size*.8)+' -> r0')
  .replace('mov 340 -> r1','mov '+Math.floor(size*.4)+' -> r1');
}
function pursue(){
 // r6 = coordinate code; preserve the local combat and capacity registers.
 return asm('watch_route:','mov 128 -> r0','mod r6, r0 -> r5','div r6, r0 -> r6','floor r6 -> r6',
 'position -> r0, r1','sub r5, r0 -> r5','sub r6, r1 -> r6',
 'set-g r5, r3 -> r2','set-l r5, r3 -> r5','sub r2, r5 -> r5',
 'set-g r6, r3 -> r2','set-l r6, r3 -> r6','sub r2, r6 -> r6',
 'mov 3 -> r2','mul r6, r2 -> r6','add r5, r6 -> r5','mov 4 -> r2','add r5, r2 -> r5',
 'set-e r5, r2 -> r2','goto watch_route_idle if r2',
 'move r5','position -> r2, r3','set-e r0, r2 -> r0','set-e r1, r3 -> r1','mul r0, r1 -> r0',
 'mov ENEMY -> r2','mov 0 -> r3','goto roam if r0','goto loop if r7',
 'watch_route_idle:','mov ENEMY -> r2','mov 0 -> r3','goto roam if r7');
}
function create(p={}){
 p={...defaults,...p};
 let worker=body('worker',p.workerSize,p.workerEye);
 // Only report a productive current tile. The receiver gets its absolute coordinates.
 worker=worker.replace('aid_or_seek:\nseek:\n',asm('aid_or_seek:','mov '+p.reportFood+' -> r0','set-g here-energy, r0 -> r0','goto watch_report if r0','goto seek if r7','watch_report:','send 70001','seek:'));
 // Follow a relay only when no local food is visible (hungry) or when full
 // and the reported enemy is worth pursuing. Stale/blocked targets fall back.
 worker=worker.replace('    goto fast_roam if r7\nfood_scan:', '    goto watch_full_inbox if r7\nfood_scan:');
 worker=worker.replace('food_next7:\n    goto roam if r7\n',asm('food_next7:','recv -> r0, r1, r6','mov 100000 -> r0','set-l r6, r0 -> r1','goto roam if r1','mov 112288 -> r1','set-ge r6, r1 -> r1','goto watch_threat if r1','sub r6, r0 -> r6','goto watch_route if r7','watch_full_inbox:','recv -> r0, r1, r6','mov 200000 -> r0','set-l r6, r0 -> r1','goto fast_roam if r1','mov 212288 -> r1','set-ge r6, r1 -> r1','goto fast_roam if r1','sub r6, r0 -> r6','goto watch_route if r7','watch_threat:','mov 200000 -> r0','set-l r6, r0 -> r1','goto roam if r1','mov 212288 -> r1','set-ge r6, r1 -> r1','goto roam if r1','energy -> r1','mov '+Math.floor(p.workerSize*.65)+' -> r5','set-l r1, r5 -> r1','goto roam if r1','sub r6, r0 -> r6','goto watch_route if r7')+pursue());
 let coordinator=body('coordinator',p.coordinatorSize,p.coordinatorEye);
 // A sighting is separate from worker reports. Read a bounded number of
 // movement events and broadcast the first hostile sighting. Relay reports of
 // locally found food from worker broadcasts; don't relay another relay.
 coordinator=coordinator.replace('aid_or_seek:\nseek:\n',asm('aid_or_seek:','recv -> r0, r1, r6','mov 70001 -> r5','set-e r6, r5 -> r5','goto coord_food if r5','mov '+p.reportFood+' -> r5','set-g here-energy, r5 -> r5','goto coord_own_food if r5','goto coord_sense if r7','coord_own_food:','position -> r0, r1','coord_food:','mov 128 -> r5','mul r1, r5 -> r1','add r0, r1 -> r1','mov 100000 -> r5','add r1, r5 -> r1','send r1','coord_sense:','mov 3 -> r5','coord_poll:','sense -> r0, r1, r6','set-e r6, r2 -> r6','goto coord_enemy if r6','sub r5, r7 -> r5','goto coord_poll if r5','goto seek if r7','coord_enemy:','mov 128 -> r5','mul r1, r5 -> r1','add r0, r1 -> r1','mov 200000 -> r5','add r1, r5 -> r1','send r1','seek:'));
 // Coordinators stay local longer, so that workers may see their relays.
 coordinator=coordinator.replace('mov 8 -> r4\nfast_group:','mov '+p.groupBudget+' -> r4\nfast_group:').replace('mov 6 -> r4\nhungry_group:','mov '+Math.max(2,p.groupBudget-2)+' -> r4\nhungry_group:');
 const wc=C.spawnCost(A.compileClass(worker,C.STAGE16_HISTORICAL),C.STAGE16_HISTORICAL),cc=C.spawnCost(A.compileClass(coordinator,C.STAGE16_HISTORICAL),C.STAGE16_HISTORICAL);
 if(cc+p.queenReserve>=8000)throw Error('Coordinator brood threshold exceeds queen capacity');
 let queen=vanguard.classes.find(f=>f.file==='queen.ant').source;
 queen=queen.replace('mov 3026 -> r0','mov '+(wc+p.queenReserve)+' -> r0');
 queen=queen.replace(/^role:\n[\s\S]*?(?=^aid_or_seek:)/m,asm('role:','mov '+(p.broodInterval-1)+' -> r0','set-ge r6, r0 -> r0','goto try_coord if r0','goto try_worker if r7','try_coord:','mov '+(cc+p.queenReserve)+' -> r0','set-g r1, r0 -> r0','goto hatch_coord if r0','goto try_worker if r7','hatch_coord:','spawn coordinator, r5','mov 0 -> r6','goto loop if here-energy','goto aid_or_seek if r7','try_worker:','mov '+(wc+p.queenReserve)+' -> r0','set-g r1, r0 -> r0','goto hatch_worker if r0','goto aid_or_seek if r7','hatch_worker:','spawn worker, r5','add r6, r7 -> r6','goto loop if here-energy','goto aid_or_seek if r7'));
 // First viable brood is a coordinator, then every Nth brood. Initialize once,
 // because the loop returns to "loop" rather than repeating the entry.
 queen=queen.replace('mov 1 -> r7\n','mov 1 -> r7\n    mov '+(p.broodInterval-1)+' -> r6\n');
 const colony={id:'watchers',name:'Watchers',description:'Long-range coordinators relay worker food reports and enemy sightings to visual foragers.',queen:'queen',classes:[{file:'queen.ant',source:queen},{file:'worker.ant',source:worker},{file:'coordinator.ant',source:coordinator}]};
 A.compileColony(colony,C.STAGE16_HISTORICAL);return colony;
}
function write(p=defaults){
 const c=create(p),{classes,...meta}=c,dir=path.join(__dirname,'../tournament/watchers/colonies/watchers');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'colony.json'),JSON.stringify({...meta,parameters:{...defaults,...p},files:classes.map(f=>f.file)},null,2)+'\n');
 for(const f of classes)fs.writeFileSync(path.join(dir,f.file),f.source);
}
module.exports={create,write,defaults};if(require.main===module)write();
