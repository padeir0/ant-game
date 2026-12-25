'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/config'),A=require('../src/assembler'),B=require('../src/colonies'),V=require('../src/vm'),W=require('../src/world'),{Simulation}=require('../src/engine');
const source=(body,size=1,memory=1)=>'.class queen\n.size '+size+'\n.memory '+memory+'\n'+body;
const colony=(body,size=1)=>({name:'fixture',queen:'queen',classes:[{file:'queen.ant',source:source(body,size)}]});
const make=(body,regs=[],config={},size=1)=>{
 const w=W.createGrid(8,8),s=new Simulation({colonies:[colony(body,size),colony('mov 0 -> r0',size)],config,world:w,spawnQueens:false});
 const a=s.addAnt(0,'queen',W.index(w,1,1));s.addAnt(1,'queen',W.index(w,6,6));a.registers.set(regs);
 return{s,a};
};
test('all seven built-in starting queens have full 16000 energy; other body sizes and old queens are preserved',()=>{
 for(const [i,c] of B.stage17Builtins().entries()){
  const old=B.stage16Builtins()[i],prev=A.compileColony(old,C.STAGE16_HISTORICAL),now=A.compileColony(c,C.STAGE17_HISTORICAL);
  assert.equal(prev.classes[old.queen].size,8000);
  for(const [name,cls] of Object.entries(now.classes)){
   assert.equal(cls.size,name===c.queen?16000:prev.classes[name].size);
   assert.equal(cls.eyesight,prev.classes[name].eyesight);assert.equal(cls.code.length,prev.classes[name].code.length);
   assert.equal(C.spawnCost(cls,C.STAGE17_HISTORICAL)-C.spawnCost(prev.classes[name],C.STAGE16_HISTORICAL),name===c.queen?8014:14);
  }
  const s=new Simulation({colonies:[c,c],seed:'queen-energy'});
  assert.equal(s.ants.size,2);for(const ant of s.ants.values())assert.equal(ant.energy,16000);
 }
});
test('vector opcodes compute Euclidean distance, scalar product, dot product and sum in a single free cycle each',()=>{
 const cases=[
  ['dist r0,r1,r2,r3 -> r4',[3,4,0,0],{4:5}],
  ['scale r0,r1,r2 -> r4,r5',[3,4,2],{4:6,5:8}],
  ['inner r0,r1,r2,r3 -> r4',[3,4,2,-1],{4:2}],
  ['vecSum r0,r1,r2,r3 -> r4,r5',[3,4,2,-1],{4:5,5:3}],
  ['scale r0,r1,r2 -> r1,r0',[3,4,2],{1:6,0:8}],
  ['vecSum r0,r1,r2,r3 -> r2,r0',[3,4,2,-1],{2:5,0:3}]
 ];
 for(const [body,regs,expected] of cases){
  const {s,a}=make(body+'\nmov 0 -> r7',regs);s.tick();
  assert.equal(a.ip,1);assert.equal(a.energy,1);assert.equal(s.metrics.fees,0);assert.equal(s.log.length,0);
  for(const [r,v] of Object.entries(expected))assert.equal(a.registers[r],v);
 }
});
test('colinear uses inclusive absolute determinant tolerance with parallel, antiparallel and zero vectors',()=>{
 for(const [regs,result] of [[[3,4,6,8,0],1],[[3,4,-6,-8,0],1],[[0,0,6,8,0],1],[[3,4,2,1,5],1],[[3,4,2,1,4.99],0]]){
  const {s,a}=make('colinear r0,r1,r2,r3,r4 -> r5',regs);s.tick();
  assert.equal(a.registers[5],result);assert.equal(a.energy,1);assert.equal(s.log.length,0);
 }
});
test('invalid vector syntax and archived-profile opcodes are rejected; vector faults have no partial writes',()=>{
 for(const body of ['dist r0,r1,r2 -> r3','scale r0,r1,r2 -> r4,r4','vecSum r0,r1,r2,r3 -> here-energy,r4','inner 2,r1,r2,r3 -> r4','colinear r0,r1,r2,r3 -> r5'])
  assert.throws(()=>A.compileClass(source(body)));
 assert.throws(()=>A.compileClass(source('dist r0,r1,r2,r3 -> r4'),C.STAGE16_HISTORICAL),/Unknown instruction/);
 for(const [body,regs] of [
  ['scale r0,r1,r2 -> r4,r5',[1,Number.MAX_VALUE,2,0,8,9]],
  ['colinear r0,r1,r2,r3,r4 -> r5',[3,4,6,8,-1,9]],
  ['colinear r0,r1,r2,r3,r4 -> r5',[Number.MAX_VALUE,4,6,8,0,9]]
 ]){
  const {s,a}=make(body,regs);s.tick();assert.equal(s.log.length,1);assert.deepEqual([...a.registers].slice(0,regs.length),regs);assert.equal(a.energy,1);
 }
});
test('load/store are free; vector opcode fees can still be overridden independently',()=>{
 const {s,a}=make('store r0 -> [r1]\nload [r1] -> r2',[42,0]);
 s.tick();assert.equal(a.memory[0],42);s.tick();assert.equal(a.registers[2],42);assert.equal(a.energy,1);assert.equal(s.metrics.fees,0);
 const f=make('dist r0,r1,r2,r3 -> r4',[3,4,0,0],{costs:{dist:2}},3);
 f.s.tick();assert.equal(f.a.energy,1);assert.equal(f.a.registers[4],5);assert.equal(f.s.stats().instructionFees[0].dist,2);
 f.s.tick();assert.equal(f.a.energy,0);assert.equal(f.s.stats().instructionFees[0].dist,3);
 assert.equal(C.STAGE16_HISTORICAL.costs.load,1);assert.equal(C.STAGE16_HISTORICAL.costs.store,1);
});
test('paired economic diagnostic uses identical worlds and reconciles all recorded energy',()=>{
 const d=require('../tournament/economy/diagnostic.json');
 assert.equal(d.results.length,42);
 const previous=new Map(d.results.filter(r=>r.variant==='stage16').map(r=>[[r.id,r.type,r.seed,r.seat].join('|'),r]));
 for(const r of d.results){
  assert.equal(r.faults,0);assert.equal(r.net,r.initial-r.end);
  assert.equal(r.energy+r.metrics.fees+r.metrics.spawnOverhead,(r.variant==='stage16'?8000:16000)+r.net);
  assert.equal(Object.values(r.fees).reduce((a,b)=>a+b,0),r.metrics.fees);
  if(r.variant==='stage17'){
   const old=previous.get([r.id,r.type,r.seed,r.seat].join('|'));assert.ok(old);
   assert.deepEqual(r.config.world,old.config.world);assert.equal(r.initial,old.initial);
   assert.deepEqual(r.config.costs,C.STAGE17_HISTORICAL.costs);
  }else assert.deepEqual(r.config.costs,C.STAGE16_HISTORICAL.costs);
 }
});
