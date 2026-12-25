'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/config'),A=require('../src/assembler'),W=require('../src/world'),V=require('../src/vm'),B=require('../src/colonies'),{Simulation}=require('../src/engine');
const colony=(id,size,body)=>({id,name:id,queen:'queen',classes:[{file:'queen.ant',source:'.class queen\n.size '+size+'\n.memory 0\n'+body}]});
function fixture(a,b,extra={}){
 const w=W.createGrid(8,8),s=new Simulation({colonies:[a,b],config:extra,seed:'terrain-fixture',world:w,spawnQueens:false});
 const at=(x,y)=>W.index(w,x,y);
 return {s,w,at,add:(team,x,y,birth=0)=>s.addAnt(team,'queen',at(x,y),birth)};
}
const sum=a=>a.reduce((x,y)=>x+y,0);
test('map presets have distinct deterministic density and valid connected queen sites',()=>{
 const stats={};
 for(const type of Object.keys(C.MAP_TYPES)){
  const config=C.validate({world:{type}});assert.equal(config.limits.maxCycles,24000);
  const maps=Array.from({length:12},(_,j)=>W.generate(config,'terrain-'+j));
  for(const [j,w] of maps.entries()){
   assert.deepEqual(w,W.generate(config,'terrain-'+j));
   assert.ok(W.validPlacements(w,w.queens,config.world.resourceDistance,config.world.queenDistance));
   assert.ok(w.blocked.some(x=>x===2));assert.ok(w.energy.some(e=>e>0));
   if(type==='maze')assert.equal(W.components(w).groups.length,1);
  }
  stats[type]={walls:sum(maps.map(w=>w.blocked.filter(x=>x>0).length))/(12*4096),energy:sum(maps.map(w=>sum([...w.energy])))/12};
 }
 assert.ok(stats.desert.walls<.05);assert.ok(stats['rich-cave'].walls>.1);assert.ok(stats.maze.walls>stats['rich-cave'].walls);
 assert.ok(stats.desert.energy<stats.maze.energy*.3);assert.ok(stats.maze.energy<stats['rich-cave'].energy*.6);
 const cfg=C.withMap(C.validate({costs:{move:7},world:{width:48,resourceDistance:3}}),'maze');
 assert.equal(cfg.world.width,48);assert.equal(cfg.costs.move,7);assert.equal(cfg.world.resourceDistance,3);
 for(const type of [null,42,'invalid'])assert.throws(()=>C.validate({world:{type}}),/Unknown map type/);
});
test('modern direct tile observation and sensing return raw energy and structural tags independently',()=>{
 const f=fixture(colony('A',100,'mov right-energy -> r0\nmov right-tags -> r1\nsense -> r2, r3, r4, r5'),colony('B',100,'move here'),{...C.STAGE15_HISTORICAL,sensing:{...C.STAGE15_HISTORICAL.sensing,capacity:64}});
 const a=f.add(0,2,2),b=f.add(1,3,2);f.w.energy[b.tile]=23;f.w.blocked[f.at(1,2)]=2;
 f.s.tick();assert.equal(a.registers[0],23);assert.equal(a.neighborTags[3],C.CONSTANTS.SAND);
 f.s.tick();assert.equal(a.registers[1],C.CONSTANTS.ENEMY);
 a.sensing=[[3,2,23,C.CONSTANTS.ENEMY]];a.inbox.push(77);
 f.s.tick();assert.deepEqual([...a.registers].slice(2,6),[3,2,23,2]);assert.deepEqual(a.inbox,[77]);
 assert.deepEqual(W.tileObservation(f.w,f.s.ants,0,-1,0),[0,4]);
 const cls=A.compileClass(colony('a',100,'sense -> r0,r1,r2,r3').classes[0].source,C.STAGE15_HISTORICAL),ant={cls,energy:100,...V.createState(cls)};
 const d=V.evaluate(ant,{},C.STAGE15_HISTORICAL,()=>0);V.apply(ant,d);assert.deepEqual([...ant.registers].slice(0,4),[-1,-1,0,4]);
 for(const body of ['mov right -> r0','sense -> r0,r1,r2','mark r0','mov 1 -> right-energy'])
  assert.throws(()=>A.compileColony(colony('bad',100,body),C.STAGE15_HISTORICAL));
});
test('mark expiry is exact, duration-priced, and readable before expiry',()=>{
 const f=fixture(colony('A',300,'mark r0, 3\nread -> r1, r2\nread -> r3, r4\nread -> r5, r6\nread -> r7'),colony('B',300,'move here'),{marking:{costPerCycle:1}});
 const a=f.add(0,2,2);f.add(1,7,7);a.registers[0]=42;
 f.s.tick();assert.equal(a.energy,296);assert.equal(f.w.markExpiry[a.tile],4);
 f.s.tick();assert.deepEqual([...a.registers].slice(1,3),[42,3]);
 f.s.tick();assert.deepEqual([...a.registers].slice(3,5),[42,2]);
 f.s.tick();assert.deepEqual([...a.registers].slice(5,7),[42,1]);assert.equal(f.w.marks[a.tile],C.EMPTY);
 f.s.tick();assert.equal(a.registers[7],C.EMPTY);
});
test('mark overwrite, early clear, invalid TTL and unaffordable duration are deterministic',()=>{
 const f=fixture(colony('A',300,'mark r0, 10\nmark r0, 2\nmark r1, 4\nmark r0, 0\nmark r0, 100'),colony('B',300,'move here'),{marking:{costPerCycle:1}});
 const a=f.add(0,2,2);f.add(1,7,7);a.registers[0]=7;a.registers[1]=C.EMPTY;
 f.s.tick();assert.equal(f.w.markExpiry[a.tile],11);
 f.s.tick();assert.equal(f.w.markExpiry[a.tile],4);
 f.s.tick();assert.equal(f.w.marks[a.tile],C.EMPTY);assert.equal(f.w.markExpiry[a.tile],0);
 f.s.tick();assert.match(f.s.log.at(-1).message,/duration/);assert.equal(f.w.marks[a.tile],C.EMPTY);
 a.energy=50;f.s.tick();assert.equal(a.energy,0);assert.equal(a.ip,0);assert.equal(f.w.marks[a.tile],C.EMPTY);
});
test('build source contests favor larger and then younger ants; all attempts pay',()=>{
 for(const [sa,sb,ba,bb,winner] of [[3000,4000,9,0,1],[3000,3000,0,9,1],[3000,3000,0,0,0]]){
  const f=fixture(colony('A',sa,'build right, bottom'),colony('B',sb,'build left, bottom'));
  const a=f.add(0,2,2,ba),b=f.add(1,4,2,bb);f.w.blocked[f.at(3,2)]=2;
  // Different destinations, shared source.
  f.s.ants=new Map([[b.id,b],[a.id,a]]);
  f.s.tick();assert.equal(f.w.blocked[f.at(3,2)],0);assert.equal(f.w.blocked[f.at(2,3)],winner===0?2:0);assert.equal(f.w.blocked[f.at(4,3)],winner===1?2:0);
  assert.equal(a.energy,sa-30);assert.equal(b.energy,sb-30);assert.equal(f.s.metrics.buildAttempts,2);assert.equal(f.s.metrics.builds,1);
 }
});
test('build destination contests favor larger/younger; losing sand remains; energy and marks stay on tiles',()=>{
 for(const [sa,sb,ba,bb,winner] of [[3000,4000,9,0,1],[3000,3000,7,0,0]]){
  const f=fixture(colony('A',sa,'build top, right'),colony('B',sb,'build top, left'));
  const a=f.add(0,2,2,ba),b=f.add(1,4,2,bb);const saTile=f.at(2,1),sbTile=f.at(4,1),dest=f.at(3,2);
  f.w.blocked[saTile]=f.w.blocked[sbTile]=2;f.w.energy[dest]=90;f.w.marks[dest]=99;f.w.markExpiry[dest]=100;f.s.activeMarks.add(dest);
  f.s.tick();assert.equal(f.w.blocked[dest],2);assert.equal(f.w.blocked[saTile],winner===0?0:2);assert.equal(f.w.blocked[sbTile],winner===1?0:2);
  assert.equal(f.w.energy[dest],90);assert.equal(f.w.marks[dest],99);assert.equal(f.w.markExpiry[dest],100);assert.equal(a.energy,sa-30);assert.equal(b.energy,sb-30);assert.equal(f.s.metrics.builds,1);
 }
});
test('build rejects rock, nonadjacent/center, occupied/different sand target and undersized ants',()=>{
 for(const [size,body,source,destination,occupied] of [
  [3000,'build right, bottom',1,0,false],[3000,'build right, here',2,0,false],
  [3000,'build right, right',2,0,false],[3000,'build right, bottom',2,1,false],
  [3000,'build right, bottom',2,2,false],[3000,'build right, bottom',2,0,true],
  [2199,'build right, bottom',2,0,false]
 ]){
  const f=fixture(colony('A',size,body),colony('B',3000,'move here'));
  const a=f.add(0,2,2);f.add(1,...(occupied?[2,3]:[7,7]));f.w.blocked[f.at(3,2)]=source;
  if(!occupied)f.w.blocked[f.at(2,3)]=destination;
  const before=[...f.w.blocked];f.s.tick();assert.deepEqual([...f.w.blocked],before);assert.equal(a.energy,size-30);assert.equal(f.s.metrics.builds,0);
 }
});
test('build commits before ordinary movement, with no chaining or new sand as a source',()=>{
 const f=fixture(colony('A',4000,'build top, right'),colony('B',3000,'move left'));
 f.add(0,2,2);const b=f.add(1,4,2);f.w.blocked[f.at(2,1)]=2;
 f.s.tick();assert.equal(f.w.blocked[f.at(3,2)],2);assert.equal(b.tile,f.at(4,2));
 const g=fixture(colony('A',4000,'build top, right'),colony('B',3000,'build left, top'));
 g.add(0,2,2);g.add(1,4,2);g.w.blocked[g.at(2,1)]=2;
 g.s.tick();assert.equal(g.w.blocked[g.at(3,2)],2);assert.equal(g.w.blocked[g.at(4,1)],0);assert.equal(g.s.metrics.builds,1);
});
test('all playable classes migrate to modern syntax without changing instruction counts or spawn costs',()=>{
 for(const [i,c] of B.terrainBuiltins().entries()){
  const modern=A.compileColony(c),old=A.compileColony(B.archivedBuiltins()[i],C.LEGACY);
  for(const [name,cls] of Object.entries(modern.classes)){
   assert.equal(cls.code.length,old.classes[name].code.length);
   assert.equal(C.spawnCost(cls,C.STAGE16_HISTORICAL),C.spawnCost(old.classes[name],C.LEGACY));
   assert.ok(cls.code.every(x=>x.args.every(a=>a?.type!=='neighbor')));
  }
 }
 assert.equal(C.DEFAULT.costs.build,30);assert.equal(C.DEFAULT.costs.spawn,Math.max(...Object.values(C.DEFAULT.costs)));
});
test('terrain benchmark covers all ten pairings per map, preserves exact sources and replays actual results',()=>{
 const T=require('../tools/tournament'),archive=require('../tournament/terrain/benchmark.json'),entrants=B.terrainBuiltins(),lookup=Object.fromEntries(entrants.map(x=>[x.id,x]));
 assert.deepEqual(archive.entrants,entrants);assert.equal(archive.mapsPerType,1);
 for(const [type,r] of Object.entries(archive.arenas)){
  assert.deepEqual(r.config,C.withHistoricalMap(type));assert.equal(r.matches.length,20);
  assert.equal(new Set(r.matches.map(m=>m.a+':'+m.b)).size,20);
  assert.deepEqual(r.standings,JSON.parse(JSON.stringify(T.rank(entrants,r.matches))));
  for(const m of r.matches){
   assert.ok(m.cycles<=24000);assert.ok(m.metrics.buildAttempts===0&&m.metrics.builds===0);
   if(m.winner!==null){const loser=+(m.winner===m.a);assert.equal(m.teams[loser].awake,0);}
  }
  const m=r.matches[0];assert.deepEqual(T.runOne(lookup[m.a],lookup[m.b],m.seed,r.config),m);
 }
});
