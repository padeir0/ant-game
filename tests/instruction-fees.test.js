'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/config'),W=require('../src/world'),{Simulation}=require('../src/engine');
const colony=(name,size,body)=>({name,queen:'queen',classes:[{file:'queen.ant',source:'.class queen\n.size '+size+'\n.memory 0\n'+body}]});
function fixture(a,b,config={}){
 const w=W.createGrid(8,8),s=new Simulation({colonies:[a,b],config,world:w,spawnQueens:false});
 return {s,w,a:s.addAnt(0,'queen',W.index(w,1,1)),b:s.addAnt(1,'queen',W.index(w,6,6))};
}
const free=['mov','add','sub','mul','div','mod','floor','ceil','abs','sqrt','sin','cos','atan2','set-g','goto','set-l','set-ge','set-le','set-e','set-ne','rand','position','energy'];
test('free computation and self queries are independently tunable; other and archived fees are unchanged',()=>{
 for(const op of C.OP_NAMES){
  assert.equal(C.DEFAULT.costs[op],free.includes(op)?0:C.TERRAIN_HISTORICAL.costs[op]);
  if(free.includes(op))assert.ok(C.TERRAIN_HISTORICAL.costs[op]>0);
  assert.equal(C.validate({costs:{[op]:0}}).costs[op],0);
  assert.equal(C.validate({costs:{[op]:7}}).costs[op],7);
  assert.throws(()=>C.validate({costs:{[op]:-1}}),/costs\./);
  assert.throws(()=>C.validate({costs:{[op]:.5}}),/costs\./);
 }
 assert.equal(C.withMap(C.DEFAULT,'maze').costs.mov,0);
 for(const op of ['set-l','set-ge','set-le','set-e','set-ne','rand','position','energy'])assert.equal(C.SOLO_HISTORICAL.costs[op],1);
 assert.equal(C.withMap(C.TERRAIN_HISTORICAL,'maze').costs.mov,1);
 assert.equal(C.validate({...C.LEGACY,costs:{...C.LEGACY.costs,move:0}}).costs.move,0);
 assert.equal(C.LEGACY.costs.mov,1);assert.equal(C.HISTORICAL.costs.sqrt,2);
});
test('one-energy ant executes each free instruction, one per cycle, without losing energy',()=>{
 const body=['mov 2 -> r0','mov 3 -> r2','mov -1.5 -> r3','mov 4 -> r4','mov 1 -> r6','add r0, r2 -> r1','sub r0, r2 -> r1','mul r0, r2 -> r1','div r0, r2 -> r1','mod r0, r2 -> r1','floor r3 -> r1','ceil r3 -> r1','abs r3 -> r1','sqrt r4 -> r1','sin r5 -> r1','cos r5 -> r1','atan2 r5, r6 -> r1'];
 const {s,a}=fixture(colony('A',1,body.join('\n')),colony('B',1,'mov 1 -> r0'));
 for(let i=0;i<body.length;i++){s.tick();assert.equal(a.energy,1);assert.equal(a.ip,(i+1)%body.length);}
 assert.equal(s.stats().metrics.fees,0);assert.equal(a.registers[0],2);assert.equal(a.registers[1],0);
 s.setEnergy(a,0);s.tick();assert.equal(a.ip,0);assert.equal(a.energy,0);assert.equal(s.result.winner,1);
});
test('per-colony instruction fees include full, faulted, failed and partial charges; do not count transfers',()=>{
 const {s,a,b,w}=fixture(colony('A',100,'mov 10 -> r0\nmark r0, 5\nmove left\ndiv r0, r1 -> r1\ndeposit here, r0'),colony('B',8,'mov 1 -> r0\nmove here\nattack top\nmark r0, 100'),{costs:{move:2},marking:{costPerCycle:1}});
 w.blocked[W.index(w,0,1)]=1;
 s.advance(4);assert.equal(a.energy,91);assert.equal(b.energy,0);assert.equal(b.ip,0);
 assert.equal(s.result.winner,0);assert.equal(s.log.length,1);
 const stats=s.stats(),[left,right]=stats.instructionFees;
 assert.equal(left.mov,0);assert.equal(left.mark,7);assert.equal(left.move,2);assert.equal(left.div,0);
 assert.equal(right.move,2);assert.equal(right.attack,3);assert.equal(right.mark,3);
 assert.equal(Object.values(left).reduce((x,y)=>x+y,0)+Object.values(right).reduce((x,y)=>x+y,0),stats.metrics.fees);
 left.mark=0;assert.equal(s.stats().instructionFees[0].mark,7);
 const d=fixture(colony('A',100,'deposit here, r0'),colony('B',100,'mov 1 -> r0'));d.a.registers[0]=10;d.s.tick();
 assert.equal(d.a.energy,88);assert.equal(d.s.stats().instructionFees[0].deposit,2);assert.equal(d.s.metrics.transferred,10);
});
test('custom positive arithmetic fees still charge the actual attempted opcode',()=>{
 const {s,a}=fixture(colony('A',2,'add r0, r0 -> r0'),colony('B',2,'mov 1 -> r0'),{costs:{add:3}});
 s.tick();assert.equal(a.energy,0);assert.equal(a.registers[0],0);assert.equal(s.stats().instructionFees[0].add,2);
});

test('zero-cost world action executes without deducting a fee',()=>{
 const {s,a}=fixture(colony('A',1,'move right'),colony('B',1,'mov 1 -> r0'),{costs:{move:0}});
 const previous=a.tile;s.tick();assert.equal(a.tile,previous+1);assert.equal(a.energy,1);assert.equal(s.stats().instructionFees[0].move,0);
});

test('set-g and goto are free by default and preserve comparison and branch behavior',()=>{
 const {s,a}=fixture(colony('A',1,'mov 1 -> r0\nloop: set-g r0, r1 -> r2\ngoto loop if r2'),colony('B',1,'mov 1 -> r0'));
 s.advance(3);assert.equal(a.registers[2],1);assert.equal(a.energy,1);assert.equal(a.ip,1);
 s.advance(8);assert.equal(a.energy,1);assert.equal(s.stats().metrics.fees,0);
});

test('newly free comparisons, rand, position and energy execute at one remaining energy',()=>{
 const body=['mov 4 -> r0','mov 3 -> r1','set-g r0, r1 -> r2','set-l r1, r0 -> r2','set-ge r0, r0 -> r2','set-le r1, r0 -> r2','set-e r0, r0 -> r2','set-ne r0, r1 -> r2','rand r0 -> r3','position -> r4, r5','energy -> r6'];
 const {s,a}=fixture(colony('A',1,body.join('\n')),colony('B',1,'mov 0 -> r0'));
 for(let i=0;i<body.length;i++){s.tick();assert.equal(a.energy,1);assert.equal(a.ip,(i+1)%body.length);}
 assert.equal(a.registers[2],1);assert.ok(a.registers[3]>=0&&a.registers[3]<4);
 assert.deepEqual(Array.from(a.registers.slice(4,7)),[1,1,1]);assert.equal(s.stats().metrics.fees,0);
 for(const op of ['set-g','set-l','set-ge','set-le','set-e','set-ne','rand','position','energy']){
  const x=fixture(colony('A',5,body.find(l=>l.startsWith(op+' '))||'energy -> r6'),colony('B',5,'mov 0 -> r0'),{costs:{[op]:2}});
  x.a.registers[0]=4;x.s.tick();assert.equal(x.a.energy,3);assert.equal(x.s.stats().instructionFees[0][op],2);
 }
});
