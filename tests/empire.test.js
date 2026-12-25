'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../src/config.js'),A=require('../src/assembler.js'),V=require('../src/vm.js'),B=require('../src/colonies.js'),P=require('../tools/empire-colony.js'),E=require('../tools/empire-tournament.js'),T=require('../tools/tournament.js');
const dir=path.join(__dirname,'../tournament/empire'),colony=require(dir+'/challenger.json'),classes=A.compileColony(colony,C.LEGACY).classes;
const reports=['pilot','benchmark','extended','ablation'].map(x=>require(dir+'/'+x+'.json'));
test('Empire reduces only memory overhead and preserves both cost profiles',()=>{
 assert.equal(C.LEGACY.spawn.memoryCoeff,.03);
 assert.deepEqual({...C.LEGACY,spawn:{...C.LEGACY.spawn,memoryCoeff:.3}},C.SPECIALIZATION);
 assert.deepEqual({...C.LEGACY,spawn:C.HISTORICAL.spawn},C.HISTORICAL);
 for(const cls of Object.values(classes)){
  assert.ok(cls.memory>0);assert.ok(cls.code.some(x=>x.op==='load'));assert.ok(cls.code.some(x=>x.op==='store'));
  assert.equal(C.spawnCost(cls,C.LEGACY),Math.ceil(36+cls.size+.03*cls.memory**2+.005*cls.code.length**2));
  assert.ok(C.spawnCost(cls,C.LEGACY)<C.spawnCost(cls,C.SPECIALIZATION));
  assert.ok(C.spawnCost(cls,C.LEGACY)>=cls.size);
 }
 assert.equal(C.spawnCost({size:100,memory:32,code:Array(20)},C.LEGACY),169);
});
test('exact playable sources, reproducible cost-dependent thresholds and all class files',()=>{
 assert.deepEqual(P.create(),colony);assert.deepEqual(B.archivedBuiltins().at(-1),colony);assert.equal(B.archivedBuiltins().length,5);
 assert.deepEqual(Object.keys(classes),['queen','worker','scout','legionary','governor']);
 for(const f of colony.classes)assert.equal(fs.readFileSync(path.join(dir,'colony',f.file),'utf8'),f.source);
 for(const [k,cost] of Object.entries(colony.origin.costs))assert.equal(C.spawnCost(classes[k],C.LEGACY),cost);
 const spawnNames=(cls)=>new Set(cls.code.filter(x=>x.op==='spawn').map(x=>x.args[0]));
 assert.deepEqual([...spawnNames(classes.queen)].sort(),['governor','legionary','scout','worker']);
 assert.deepEqual([...spawnNames(classes.governor)].sort(),['legionary','scout','worker']);
});
function state(cls){
 const ant={cls,energy:cls.size,...V.createState(cls)};
 ant.registers[7]=1;ant.registers[6]=8;ant.registers[5]=2;return ant;
}
const local={x:3,y:2,neighbors:Float64Array.from([0,0,0,0,1,0,0,0,0]),mark:C.EMPTY};
function step(a){
 const d=V.evaluate(a,local,C.LEGACY,()=>0);assert.equal(d.fault,undefined);assert.ok(d.affordable);
 V.apply(a,d);a.energy-=d.fee;return d;
}
function untilAction(a){
 for(let i=0;i<150;i++){const d=step(a);if(d.action)return d.action;}
 throw Error('No action');
}
function labelIp(file,cls,label){
 const line=file.source.split('\n').findIndex(x=>x.trim()===label+':')+1;
 assert.ok(line>0);return cls.code.findIndex(x=>x.line>line);
}
test('same scout code chooses different bearings because of remembered origin; memory survives selection',()=>{
 const cls=classes.scout,H=colony.origin.historyBuckets.scout,key=1+local.x+128*local.y,bucket=key%H;
 const fresh=state(cls),revisited=state(cls);
 for(const a of [fresh,revisited]){a.ip=cls.code.findIndex(x=>x.op==='position');a.memory[H]=C.DIR.right+1;}
 revisited.memory[bucket]=key;
 assert.equal(untilAction(fresh).dir,C.DIR.right);
 assert.equal(untilAction(revisited).dir,C.DIR['top-left']);
 assert.equal(fresh.memory[bucket],key);assert.equal(revisited.memory[bucket],key);
 assert.equal(revisited.memory[H],C.DIR['top-left']+1);
 assert.notEqual(fresh.memory,revisited.memory);
});
test('reproductive alert changes spawn role and does not advance regular brood cursor',()=>{
 const cls=classes.queen,H=colony.origin.historyBuckets.queen,source=colony.classes.find(f=>f.file==='queen.ant');
 const ordinary=state(cls),alerted=state(cls);
 for(const a of [ordinary,alerted]){a.ip=labelIp(source,cls,'choose');a.registers[1]=C.DIR.right;a.registers[3]=8000;a.memory[H+1]=0;}
 alerted.memory[H+2]=1;
 assert.equal(untilAction(ordinary).className,'governor');
 assert.equal(untilAction(alerted).className,'legionary');
 for(let j=0;j<4;j++)step(alerted);
 assert.equal(alerted.memory[H+2],0);assert.equal(alerted.memory[H+1],0);
});
test('mirrored holdout logs have actual active-ant outcomes, real memory operations, and immutable policies',()=>{
 for(const r of reports){
  const isAblated=r.phase==='ablation',c=isAblated?E.navigationAblation():colony;
  const others=isAblated?E.opponents().filter(x=>x.id==='federation'):E.opponents();
  assert.deepEqual(r.challenger,c);assert.deepEqual(r.opponents,others);assert.deepEqual(r.previousConfig,C.SPECIALIZATION);
  assert.deepEqual(r.config,['extended','ablation'].includes(r.phase)?C.validate({...C.LEGACY,limits:{...C.LEGACY.limits,maxCycles:24000}}):C.LEGACY);
  assert.deepEqual(r.matches.map(({a,b,seed})=>({a,b,seed})),E.schedule(c,others,r.maps,['extended','ablation'].includes(r.phase)?'benchmark':r.phase));
  assert.deepEqual(E.summarize(c,r.matches),r.summary);
  for(const m of r.matches){
   if(m.winner!==null){const w=+(m.b===m.winner);assert.ok(m.teams[w].awake>0);assert.equal(m.teams[1-w].awake,0);}
   else if(m.reason==='Cycle limit reached')assert.equal(m.cycles,r.config.limits.maxCycles);
   const sum=k=>m.classMetrics.flatMap(Object.values).reduce((n,x)=>n+x[k],0);
   assert.equal(sum('spawned'),m.metrics.spawns);assert.equal(sum('born'),m.metrics.spawns+2);assert.equal(sum('harvested'),m.metrics.harvested);
  }
 }
 const b=reports[1].summary;assert.deepEqual([b.wins,b.draws,b.losses],[0,32,0]);
 assert.deepEqual([reports[2].summary.wins,reports[2].summary.draws,reports[2].summary.losses],[13,3,0]);
 for(const m of Object.values(b.memory)){assert.ok(m.loads>0);assert.ok(m.stores>0);assert.ok(m.historyWrites>0);assert.ok(m.revisitedOrigins>0);assert.ok(m.peakUsedCells>1);}
 assert.ok(b.memory.queen.alertWrites>0);assert.ok(b.memory.governor.alertClears>0);assert.ok(b.memory.legionary.pursuitConsumes>0);
});
test('instrumented match is identical to uninstrumented production-engine replay',()=>{
 const r=reports[1],m=r.matches[0],{classMetrics,birthRoutes,peaks,peakByClass,samples,memoryMetrics,...plain}=m;
 assert.deepEqual(T.runOne(colony,r.opponents[0],m.seed,r.config),plain);
});
test('navigation ablation retains memory allocations and identical code/spawn costs',()=>{
 const alt=A.compileColony(E.navigationAblation(),C.LEGACY).classes;
 for(const [k,c] of Object.entries(classes)){
  assert.equal(c.size,alt[k].size);assert.equal(c.memory,alt[k].memory);assert.equal(c.code.length,alt[k].code.length);assert.equal(C.spawnCost(c,C.LEGACY),C.spawnCost(alt[k],C.LEGACY));
  assert.notDeepEqual(c.code,alt[k].code);
 }
});
