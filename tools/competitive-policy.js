// Stage 18 candidate transformations over immutable stage 17 assembly.
// Only assembly decisions change; no VM/world shortcuts or shared colony state.
'use strict';
const C=require('../src/config'),A=require('../src/assembler');
const directions=['top-left','top','top-right','right','bottom-right','bottom','bottom-left','left'];
const L=(...xs)=>xs.map(x=>x.endsWith(':')||x.startsWith(';')?x:'    '+x).join('\n')+'\n';
const presets={
 baseline:null,
 frugal:{stride:2,fast:4,food:22,queen:9000,brood:1800,guard:0,queenGuard:400},
 balanced:{stride:4,fast:7,food:16,queen:6500,brood:1250,guard:45,queenGuard:250},
 reserve:{stride:6,fast:10,food:26,queen:11000,brood:2100,guard:75,queenGuard:600},
 harvester:{stride:8,fast:12,food:16,queen:4800,brood:850,guard:0,queenGuard:250,best:true,adaptive:true},
 surge:{stride:12,fast:18,food:20,queen:7000,brood:1200,guard:35,queenGuard:400,best:true,adaptive:true},
};
function nav(p,full,guard){
 // Dispatch a chosen heading; stop on blocked neighbors without paying a
 // move fee. Stop for any worthwhile local fuel, and periodically rescan.
 let s=L('stride:','mov '+p.stride+' -> r4','goto nav_start if r7','nav_fast:','mov '+p.fast+' -> r4','nav_start:');
 if(guard){
  s+=L('energy -> r0','mov '+(guard+(p.adaptive?9:0))+' -> r1','set-le r0, r1 -> r0','goto nav_done if r0');
  if(p.adaptive)s+=L('energy -> r0','mov '+guard+' -> r1','sub r0, r1 -> r0','mov 10 -> r1','div r0, r1 -> r0','floor r0 -> r0','clamp r0, r7, r4 -> r4');
 }
 // Keep the selected direction and the bounded stride in r5/r4.

 function dispatch(ds){
  if(ds.length===1)return L('goto nav_'+ds[0]+' if r7');
  const n=ds.length>>1,pivot=ds[n],label='nav_dispatch_'+pivot;
  return L('mov '+pivot+' -> r0','set-ge r5, r0 -> r0','goto '+label+' if r0')+dispatch(ds.slice(0,n))+L(label+':')+dispatch(ds.slice(n));
 }
 s+=dispatch([0,1,2,3,5,6,7,8]);
 for(const [i,d] of directions.entries()){
  const k=C.DIR[d];
  s+=L('nav_'+k+':','goto nav_done if '+d+'-tags','move '+d,'goto nav_done if here-energy',
   'sub r4, r7 -> r4','goto nav_'+k+' if r4','goto nav_done if r7');
 }
 return s+L('nav_done:','mov ENEMY -> r2','mov 0 -> r3','mov '+full+' -> r4','goto loop if r7');
}
function transform(f,p,id){
 let s=f.source;const cls=A.compileClass(s,C.STAGE17_HISTORICAL),{size,name}=cls,breeder=/\bspawn \w+, r5/.test(s);
 if(name==='builder'){
  // The builder's existing obstacle-checked navigation and earthworks are
  // retained. Don't harvest a full body or tiny deposits. Aid requests
  // remain intact.
  s=s.replace('    goto builder_eat if here-energy',L('energy -> r0','mov '+(size-30)+' -> r1','set-ge r0, r1 -> r0','goto builder_after_eat if r0','mov 6 -> r0','set-ge here-energy, r0 -> r0','goto builder_eat if r0').trimEnd());
  s=s.replace('builder_eat:\n    harvest\n    harvest','builder_eat:\n    harvest');
  return {...f,source:s};
 }
 const full=Math.max(1,size-40);
 // Avoid burning energy on tiny deposits. No extra sensing/world state.
 s=s.replaceAll('    goto eat if here-energy',L('mov 6 -> r0','set-ge here-energy, r0 -> r0','goto eat if r0').trimEnd());
 if(p.best){
  let scan=L('food_scan:','mov '+(p.food-1)+' -> r1','mov 4 -> r5');
  // Retain colony-specific tie order. Probe each free adjacent tile once.
  const order=[...s.matchAll(/goto food\d+ if ([\w-]+)-energy/g)].map(m=>m[1]);
  for(const [i,d] of order.entries()){
   scan+=L('goto best_next'+i+' if '+d+'-tags','set-le '+d+'-energy, r1 -> r0','goto best_next'+i+' if r0','mov '+d+'-energy -> r1','mov '+C.DIR[d]+' -> r5','best_next'+i+':');
  }
  scan+=L('mov 4 -> r0','set-ne r5, r0 -> r0','goto best_move if r0');
  s=s.replace(/^food_scan:\n[\s\S]*?(?=^food_next7:)/m,scan);
  let move=L('best_move:');
  if(name==='scout')move+=L('mov 100 -> r0','add r5, r0 -> r0','mark r0, 60');
  move+=L('move r5','goto loop if r7');
  s=s.replace(/^food0:\n[\s\S]*?(?=^fast_roam:)/m,move);
 }else{
  s=s.replace('food_scan:\n','food_scan:\n'+L('mov '+p.food+' -> r1'));
  s=s.replace(/    goto (food\d+) if ([\w-]+-energy)/g,(_,l,d)=>L('set-ge '+d+', r1 -> r0','goto '+l+' if r0').trimEnd());
 }
 // Use the same checked route for full and hungry ants. Existing origin
 // memory (roam..heading), scan order, roles, and broadcast logic stay intact.
 s=s.replace(/^fast_stride:\n[\s\S]*?(?=^roam:)/m,L('fast_stride:','goto nav_fast if r7'));
 s=s.replace(/^stride:\n[\s\S]*?(?=^fight:)/m,nav(p,full,name==='queen'?p.queenGuard:breeder?Math.min(180,p.queenGuard):p.guard));
 // Sighted workers now route with the native direction opcode. They continue
 // to validate message ranges and detect a failed move; no omniscient path.
 if(id==='watchers'&&name==='worker'){
  s=s.replace(/    sub r5, r0 -> r5\n    sub r6, r1 -> r6\n[\s\S]*?    goto watch_route_idle if r2/,L('dirTo r0, r1, r5, r6 -> r5','mov 4 -> r2','set-e r5, r2 -> r2','goto watch_route_idle if r2').trimEnd());
  s=s.replace('    set-e r0, r2 -> r0\n    set-e r1, r3 -> r1', '    vecSub r0, r1, r2, r3 -> r0, r1\n    mov 0 -> r2\n    set-e r0, r2 -> r0\n    set-e r1, r2 -> r1');
 }
 return {...f,source:s};
}
function calibrate(c,p){
 let compiled=A.compileColony(c).classes;
 const cost=n=>C.spawnCost(compiled[n],C.DEFAULT);
 for(const f of c.classes){
  const cls=compiled[A.className(f.source)],name=cls.name;
  let s=f.source,roles=[];
  // Match every existing guarded role's actual target, including Watchers.
  s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto (hatch[\w-]+) if r0/g,(part,label)=>{
   const target=s.slice(s.indexOf('\n'+label+':\n')).match(/\bspawn ([\w-]+), r5/)?.[1];
   if(!target)throw Error('Missing hatch '+label+' in '+c.id+'/'+name);
   const reserve=name==='queen'?p.queen:p.brood;
   const threshold=cost(target)+Math.min(reserve,Math.max(100,cls.size-cost(target)-2));
   roles.push(threshold);
   return 'mov '+threshold+' -> r0\n    set-g r1, r0 -> r0\n    goto '+label+' if r0';
  });
  const fallback=s.match(/^fallback_birth:\n    spawn ([\w-]+), r5/m)?.[1];
  if(fallback){
   const n=cost(fallback)+Math.min(name==='queen'?p.queen:p.brood,Math.max(100,cls.size-cost(fallback)-2));roles.push(n);
   s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto fallback_birth if r0/,'mov '+n+' -> r0\n    set-g r1, r0 -> r0\n    goto fallback_birth if r0');
  }
  if(roles.length)s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto birth if r0/,'mov '+Math.min(...roles)+' -> r0\n    set-g r1, r0 -> r0\n    goto birth if r0');
  if(s.includes('goto recruit_scan if r0')){
   const n=cost('scout')+Math.max(40,Math.min(150,cls.size-cost('scout')-2));
   s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto recruit_scan if r0/,'mov '+n+' -> r0\n    set-g r1, r0 -> r0\n    goto recruit_scan if r0');
  }
  f.source=s;
 }
 A.compileColony(c);return c;
}
function create(original,mode){
 if(mode==='baseline')return structuredClone(original);
 const p=presets[mode];if(!p)throw Error('Unknown navigation mode '+mode);
 return calibrate({...original,classes:original.classes.map(f=>transform(f,p,original.id))},p);
}
module.exports={presets,create,calibrate};

// Versus changes only engagement scheduling; source roles and solo navigation
// are unchanged. Reprice brood after any executable code-size changes.
function combat(c,mode,soloMode){
 if(mode==='solo')return structuredClone(c);
 if(!['pressure','burst'].includes(mode))throw Error('Unknown combat mode '+mode);
 const result={...c,classes:c.classes.map(f=>{
  let s=f.source;
  if(!s.includes('\nfight:\n'))return {...f};
  if(mode==='pressure'){
   s=s.replace(/set-e ([\w-]+)-tags, r2 -> r0\n    goto fight if r0/g,(_,d)=>'set-e '+d+'-tags, r2 -> r0\n    goto pressure_'+d+' if r0');
   let tail=L('fight:','goto combat if r7');
   for(const d of directions)tail+=L('pressure_'+d+':','attack '+d,'set-e '+d+'-tags, r2 -> r0','goto pressure_'+d+' if r0','goto loop if r7');
   s=s.replace(/^fight:\n[\s\S]*$/m,tail);
  }else{
   // Existing one-time capacity-opening deposit, then a tight checked attack
   // loop rather than scanning and depositing again after every strike.
   s=s.replace(/    attack ([\w-]+)\n    goto loop if r7/g,(_,d)=>L('burst_'+d+':','attack '+d,'set-e '+d+'-tags, r2 -> r0','goto burst_'+d+' if r0','goto loop if r7').trimEnd());
  }
  return {...f,source:s};
 })};
 return calibrate(result,presets[soloMode]||presets.balanced);
}
module.exports.combat=combat;
