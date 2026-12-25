'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/config'),A=require('../src/assembler'),B=require('../src/colonies'),W=require('../src/world'),{Simulation}=require('../src/engine');
const {SoloSimulation,runSolo}=require('../tools/solo-benchmark'),{load}=require('../tools/embed-solo');
test('six tuned colonies match editable source, preserve IDs, worker sizes and class names, and compile',()=>{
 assert.deepEqual(B.stage14Builtins(),load());
 assert.deepEqual(B.stage15Builtins(),require('../tools/embed-free').load());
 assert.equal(B.builtins().length,7);
 for(const [i,c] of B.builtins().slice(0,6).entries()){
  const before=B.preSoloBuiltins()[i],shape=(x,profile=C.DEFAULT)=>Object.values(A.compileColony(x,profile).classes).map(a=>[a.name,a.size]);
  assert.equal(c.id,before.id);assert.equal(c.queen,before.queen);
  assert.deepEqual(shape(c),shape(before,C.STAGE15_HISTORICAL).map(([name,size])=>[name,name===c.queen?16000:size]));assert.notDeepEqual(c.classes,before.classes);
  assert.ok(A.compileColony(c).classes.queen.code.some(x=>x.op==='spawn'));
 }
});
test('modern Maze has zero rock, same seeded corridor geometry and energy as archived mixed Maze',()=>{
 for(const seed of ['solo-maze-0','solo-maze-1','solo-maze-2']){
  const modern=W.generate(C.validate({world:{type:'maze'}}),seed),old=W.generate(C.withHistoricalMap('maze'),seed);
  assert.ok(modern.blocked.some(x=>x===2));assert.ok(!modern.blocked.some(x=>x===1));
  assert.ok(old.blocked.some(x=>x===1));assert.ok(old.blocked.some(x=>x===2));
  assert.deepEqual(modern.blocked.map(x=>+!!x),old.blocked.map(x=>+!!x));assert.deepEqual(modern.energy,old.energy);assert.deepEqual(modern.queens,old.queens);
 }
 assert.equal(C.withMap(C.DEFAULT,'maze').world.sandFraction,1);
 assert.equal(C.withHistoricalMap('maze').world.sandFraction,.12);
 // Explicit custom terrain fractions remain supported.
 assert.equal(C.validate({world:{type:'maze',sandFraction:.5}}).world.sandFraction,.5);
});
test('solo runner uses no dummy opponent, runs to cycle cap or real extinction, and is deterministic',()=>{
 const colony={id:'a',name:'a',queen:'queen',classes:[{file:'queen.ant',source:'.class queen\n.size 100\n.memory 0\nmov 1 -> r0\n'}]};
 const config=C.validate({limits:{maxCycles:20}}),world=W.generate(config,'solo-fixture');
 const make=K=>{const s=new K({colonies:[colony,colony],config,world:structuredClone(world),spawnQueens:false});s.addAnt(0,'queen',world.queens[0]);return s;};
 const modern=make(Simulation);modern.tick();assert.equal(modern.result.winner,0);
 const solo=make(SoloSimulation);solo.advance(20);assert.equal(solo.cycle,20);assert.equal(solo.result.reason,'cycle limit');assert.equal(solo.ants.size,1);
 assert.deepEqual(solo.stats().teams[1],{count:0,awake:0,energy:0});
 const dead=make(SoloSimulation);dead.setEnergy(dead.ants.get(1),0);dead.tick();assert.equal(dead.result.reason,'extinct');
 const options={cycles:400};const a=runSolo(B.builtins()[0],'desert','solo-fixture',0,options);
 assert.deepEqual(a,runSolo(B.builtins()[0],'desert','solo-fixture',0,options));
 assert.equal(a.cycles,400);assert.equal(a.faults,0);assert.equal(a.net,a.initial-a.end);
 assert.equal(a.energy+a.metrics.fees+a.metrics.spawnOverhead,16000+a.net);
});
test('tuned recruiting workers can actually afford a scout on local rich food',()=>{
 for(const id of ['federation','engineers']){
  const colony=B.builtins().find(c=>c.id===id),w=W.createGrid(8,8);
  const s=new SoloSimulation({colonies:[colony,colony],world:w,seed:'recruit',spawnQueens:false});
  const a=s.addAnt(0,'worker',W.index(w,3,3));w.energy[W.index(w,4,3)]=900;
  for(let i=0;i<200&&!s.metrics.spawns&&!s.result;i++)s.tick();
  assert.ok([...s.ants.values()].some(x=>x.cls.name==='scout'),id);
  assert.ok(a.energy>0);assert.equal(s.log.length,0);
 }
});
test('tuned policies execute on all presets without VM faults or conservation failures',()=>{
 for(const c of B.builtins())for(const type of Object.keys(C.MAP_TYPES)){
  const r=runSolo(c,type,'solo-smoke',0,{cycles:900});
  assert.equal(r.faults,0,c.id+' '+type);
  assert.ok(r.net>=0&&r.net<=r.initial);
  assert.ok(r.metrics.moves>0,c.id+' '+type);
 }
});
test('tuned Engineers can produce builders near sand from a queen and governor',()=>{
 const c=B.builtins().find(x=>x.id==='engineers');
 for(const role of ['queen','governor']){
  const w=W.createGrid(8,8),s=new SoloSimulation({colonies:[c,c],world:w,seed:'builder-brood',spawnQueens:false});
  s.addAnt(0,role,W.index(w,3,3));w.blocked[W.index(w,2,3)]=2;
  for(let i=0;i<300&&!s.metrics.spawns&&!s.result;i++)s.tick();
  assert.ok([...s.ants.values()].some(a=>a.cls.name==='builder'),role);
  assert.equal(s.log.length,0);
 }
});
test('benchmark archive pairs the same worlds and replays one Desert run per default and variant',()=>{
 const archive=require('../tournament/solo/benchmark.json'),rows=archive.results;
 assert.equal(rows.length,144);assert.equal(archive.maps,2);assert.deepEqual(archive.seats,[0,1]);
 const key=r=>[r.id,r.type,r.seed,r.seat].join('|');
 const before=new Map(rows.filter(r=>r.variant==='before').map(r=>[key(r),r]));
 assert.equal(before.size,72);
 for(const r of rows.filter(r=>r.variant==='after')){
  const b=before.get(key(r));assert.ok(b);assert.deepEqual(r.config,b.config);assert.equal(r.initial,b.initial);
  assert.equal(r.faults,0);assert.equal(b.faults,0);
 }
 for(const [variant,colonies] of [['before',B.preSoloBuiltins()],['after',B.stage14Builtins()]]){
  for(const c of colonies){
   const {variant:_,...row}=rows.find(r=>r.id===c.id&&r.type==='desert'&&r.variant===variant);
   assert.deepEqual(runSolo(c,row.type,row.seed,row.seat,{profile:C.SOLO_HISTORICAL}),row);
  }
 }
});
test('new-economy archive pairs all three policy sets and replays the final Desert policies',()=>{
 const archive=require('../tournament/solo-free/benchmark.json'),rows=archive.results;
 assert.equal(rows.length,216);assert.deepEqual(archive.variants,['before','stage14','after']);
 const key=r=>[r.id,r.type,r.seed,r.seat].join('|');
 const groups=Object.fromEntries(archive.variants.map(v=>[v,new Map(rows.filter(r=>r.variant===v).map(r=>[key(r),r]))]));
 for(const g of Object.values(groups))assert.equal(g.size,72);
 for(const [k,a] of groups.after){
  for(const g of Object.values(groups)){
   const b=g.get(k);assert.ok(b);assert.deepEqual(a.config,b.config);assert.equal(a.initial,b.initial);
   assert.equal(b.faults,0);assert.equal(b.net,b.initial-b.end);
   assert.deepEqual(b.config.costs,C.STAGE15_HISTORICAL.costs);
   assert.equal(b.energy+b.metrics.fees+b.metrics.spawnOverhead,8000+b.net);
  }
 }
 for(const c of B.stage15Builtins()){
  const {variant:_,...row}=rows.find(r=>r.variant==='after'&&r.id===c.id&&r.type==='desert');
  assert.deepEqual(runSolo(c,row.type,row.seed,row.seat,{profile:C.STAGE15_HISTORICAL}),row);
 }
});
