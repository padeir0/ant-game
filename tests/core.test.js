'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const C=require('../src/config.js'),A=require('../src/assembler.js'),W=require('../src/world.js'),V=require('../src/vm.js'),{Simulation}=require('../src/engine.js'),B=require('../src/colonies.js');
const code=(name,size,memory,body)=>({file:name+'.ant',source:'.class '+name+'\n.size '+size+'\n.memory '+memory+'\n'+body});
const colony=(name,classes,queen='queen')=>({name,queen,classes});
const cl=(name,size,body,memory=0)=>colony(name,[code('queen',size,memory,body)]);
const config=(over={})=>C.validate(Object.fromEntries(Object.entries(C.LEGACY).map(([k,v])=>[k,{...v,...over[k]}])));
function fixture(a,b,extra={}){
 const w=W.createGrid(8,8),s=new Simulation({colonies:[a,b],config:config(extra),seed:'fixture',world:w,spawnQueens:false});
 return {s,w,at:(x,y)=>W.index(w,x,y),add:(team,x,y,birth=0,name='queen')=>s.addAnt(team,name,W.index(w,x,y),birth)};
}
const total=s=>s.world.energy.reduce((a,b)=>a+b,0)+[...s.ants.values()].reduce((a,b)=>a+b.energy,0);
test('assembler: constants, enumerations, labels, finite numbers and source line diagnostics',()=>{
 const source=code('a',80,4,`.const PI 3.14159
.enum NORTH, EAST, SOUTH
start: mov PI -> r0
mov SOUTH -> r1
goto start if r1`).source;
 const cls=A.compileClass(source,config());
 assert.equal(cls.code.length,3);assert.equal(cls.constants.PI,3.14159);assert.equal(cls.constants.SOUTH,2);
 assert.equal(cls.code[2].args[0],0);assert.ok(Object.isFrozen(cls.code));
 for(const [body,error] of [
  ['mov 1 -> left',/writable/],['goto nowhere if r0',/Unknown or empty label/],['.const X 1\n.const X 2\nmov X -> r0',/duplicate/],
  ['bogus r0',/Unknown instruction/],['mov Infinity -> r0',/finite numeric literal/],
  ['sense -> r0, r0, r1',/distinct/],['add r0,,r1 -> r2',/operand count/],['move 9',/Direction/]
 ])assert.throws(()=>A.compileClass(code('bad',20,0,body).source,config(),'bad.ant'),error);
 assert.throws(()=>A.compileColony(cl('bad',200,'spawn missing, left')),/Unknown spawn class/);
 assert.throws(()=>C.validate({costs:{move:-1}}),/costs.move/);
});
test('VM float arithmetic, floor/ceil, private memory, conditional goto and nonfinite faults',()=>{
 const f=fixture(cl('A',100,`mov 1 -> r0
mov 2 -> r1
div r0, r1 -> r2
mov 0 -> r3
store r2 -> [r3]
load [r3] -> r4
mov -1.25 -> r5
floor r5 -> r6
ceil r5 -> r7
div r0, r3 -> r6
goto finish if r0
mov 99 -> r2
finish: sqrt r1 -> r0`,1),cl('B',100,'move here'));
 const a=f.add(0,1,1),b=f.add(1,7,7);f.s.advance(9);
 assert.equal(a.registers[2],.5);assert.equal(a.memory[0],.5);assert.equal(a.registers[4],.5);assert.equal(a.registers[6],-2);assert.equal(a.registers[7],-1);
 f.s.tick();assert.equal(a.registers[6],-2);assert.match(f.s.log.at(-1).message,/Nonfinite/);
 f.s.advance(2);assert.equal(a.registers[2],.5);assert.equal(a.registers[0],Math.sqrt(2));assert.ok(b.energy<100);
});
test('VM evaluation does not mutate registers, memory, queues, or energy',()=>{
 const cls=A.compileClass(code('a',100,1,'sense -> r0, r1, r2').source,C.LEGACY);
 const a={cls,energy:100,...V.createState(cls)};a.sensing.push([3,4,12]);
 const delta=V.evaluate(a,{x:0,y:0,neighbors:a.neighbors,mark:C.EMPTY},C.LEGACY,()=>0);
 assert.deepEqual([...a.registers],Array(8).fill(0));assert.equal(a.sensing.length,1);assert.equal(a.energy,100);
 V.apply(a,delta);assert.deepEqual([...a.registers].slice(0,3),[3,4,12]);assert.equal(a.sensing.length,0);
});
test('world generation is deterministic, connected, resource-proximate, with obstacles',()=>{
 const cfg=config();
 for(let i=0;i<24;i++){
   const w=W.generate(cfg,'map-'+i), w2=W.generate(cfg,'map-'+i);
   assert.deepEqual(w.queens,w2.queens);assert.deepEqual(w.blocked,w2.blocked);assert.deepEqual(w.energy,w2.energy);
   assert.ok(w.blocked.some(x=>x===1));assert.ok(w.energy.some(e=>e>0));
   assert.ok(W.validPlacements(w,w.queens,cfg.world.resourceDistance,cfg.world.queenDistance));
   for(let j=0;j<w.energy.length;j++)if(w.blocked[j])assert.equal(w.energy[j],0);
 }
 assert.throws(()=>W.generate(config({world:{obstacleThreshold:.8,retries:2}}),'impossible'),/Cannot generate/);
});
test('diagonal movement ignores blocked orthogonal corners; here is paid no-op',()=>{
 const f=fixture(cl('A',100,'move bottom-right\nmove here'),cl('B',100,'move here'));
 const a=f.add(0,2,2);f.add(1,7,7);f.w.blocked[f.at(3,2)]=1;f.w.blocked[f.at(2,3)]=1;
 assert.equal(W.distances(f.w,[f.at(2,2)])[f.at(3,3)],1);
 f.s.tick();assert.equal(a.tile,f.at(3,3));assert.equal(a.energy,99);
 f.s.tick();assert.equal(a.tile,f.at(3,3));assert.equal(a.energy,98);
});
test('contests favor smaller ant before age; equal sizes favor younger then stable ID',()=>{
 for(const [leftSize,rightSize,leftBirth,rightBirth,winner] of [[100,50,9,0,1],[50,50,0,9,1],[50,50,0,0,0]]){
   const f=fixture(cl('A',leftSize,'move right'),cl('B',rightSize,'move left'));
   const a=f.add(0,2,2,leftBirth),b=f.add(1,4,2,rightBirth);
   // Reverse iteration order: logical priority must remain identical.
   f.s.ants=new Map([[b.id,b],[a.id,a]]);
   f.s.tick();assert.equal(f.w.occupied[f.at(3,2)],winner===0?a.id:b.id);
   assert.equal(a.energy,leftSize-C.DEFAULT.costs.move);assert.equal(b.energy,rightSize-C.DEFAULT.costs.move);
 }
});
test('same-cycle deposits and sends are invisible to evaluated energy and recv instructions',()=>{
 const f=fixture(cl('Sender',100,'deposit right, r0\nsend right, r1'),cl('Receiver',100,'energy -> r2\nrecv -> r3\nrecv -> r4'));
 const a=f.add(0,1,1),b=f.add(1,2,1);b.energy=30;a.registers[0]=40;a.registers[1]=4.25;
 f.s.tick();assert.equal(b.registers[2],30);assert.equal(b.energy,69);
 f.s.tick();assert.equal(b.registers[3],C.EMPTY);assert.deepEqual(b.inbox,[4.25]);
 f.s.tick();assert.equal(b.registers[4],4.25);
});
test('neighbor observations reflect old grid, separate FIFO queues, marks stay local',()=>{
 const f=fixture(cl('A',120,'mov right -> r0\nsense -> r1, r2, r3\nread -> r4'),cl('B',100,'move right'),{sensing:{capacity:3,inboxCapacity:1}});
 const a=f.add(0,1,1),b=f.add(1,2,1);f.w.marks[a.tile]=3.5;f.w.energy[b.tile]=10;a.inbox.push(17);
 f.s.tick();assert.equal(a.registers[0],82);assert.equal(b.tile,f.at(3,1));assert.equal(a.sensing.length,3);
 f.s.tick();assert.notEqual(a.registers[1],-1);assert.deepEqual(a.inbox,[17]);
 f.s.tick();assert.equal(a.registers[4],3.5);
});
test('harvest and deposit respect size, sources, capacity, and fee conservation',()=>{
 const f=fixture(cl('A',100,'harvest\ndeposit here, r0'),cl('B',100,'move here'));
 const a=f.add(0,2,2);f.add(1,7,7);a.energy=20;a.registers[0]=100;f.w.energy[a.tile]=100;
 const before=total(f.s);f.s.tick();assert.equal(a.energy,48);assert.equal(f.w.energy[a.tile],70);assert.equal(total(f.s),before-3);
 f.s.tick();assert.equal(a.energy,0);assert.equal(a.ip,0);assert.equal(f.w.energy[a.tile],116);
 assert.equal(total(f.s),before-6);
});
test('coma preserves memory and registers but restarts at first instruction, revive next tick',()=>{
 const f=fixture(cl('A',200,'deposit right, r0\nmove here'),cl('B',60,'mov 12 -> r1\nmove here',2));
 const a=f.add(0,1,1),b=f.add(1,2,1);b.ip=1;b.memory[0]=4;b.registers[0]=8;f.s.setEnergy(b,0);assert.equal(b.ip,0);a.registers[0]=20;
 f.s.tick();assert.equal(b.energy,20);assert.equal(b.ip,0);assert.equal(b.registers[1],0);assert.equal(f.s.result,null);
 f.s.tick();assert.equal(b.registers[1],12);assert.equal(b.ip,1);assert.equal(b.memory[0],4);assert.equal(b.registers[0],8);
});
test('fee depletion resets program counter; harvest may revive a paid pending action',()=>{
 const f=fixture(cl('A',60,'mov 1 -> r0\nharvest'),cl('B',60,'move here'));
 const a=f.add(0,2,2);f.add(1,7,7);a.energy=3;f.w.energy[a.tile]=20;
 f.s.tick();assert.equal(a.energy,2);assert.equal(a.ip,1);
 f.s.tick();assert.equal(a.energy,18);assert.equal(a.ip,0);
});
test('attack transfers bounded energy and a second attack on coma kills',()=>{
 const f=fixture(cl('A',50,'attack right'),cl('B',100,'mark r0'),{transfer:{attack:0.5}});
 const a=f.add(0,2,2),b=f.add(1,3,2);f.add(1,7,7);a.energy=20;b.energy=10;b.registers[0]=33;
 f.s.tick();assert.equal(b.energy,0);assert.equal(a.energy,25);assert.equal(f.w.marks[b.tile],33);
 f.s.tick();assert.equal(f.s.ants.has(b.id),false);assert.equal(f.w.occupied[b.tile],-1);assert.equal(f.s.result,null);
});
test('spawn cost includes quadratic code and memory; successful child starts full and acts next cycle',()=>{
 const q=code('queen',2000,0,'spawn worker, right'),worker=code('worker',100,4,'mov 12 -> r0\nmove here'),longer=code('worker',100,4,'mov 12 -> r0\nmove here\nmove here');
 const cfg=config({spawn:{memoryCoeff:2,codeCoeff:3}});
 const a=A.compileClass(worker.source,cfg),b=A.compileClass(longer.source,cfg);
 assert.equal(C.spawnCost(b,cfg)-C.spawnCost(a,cfg),15);
 const noExtra=A.compileClass(worker.source.replace('mov 12 -> r0','.const F 12\n; comment\nstart: mov F -> r0'),cfg);
 assert.equal(C.spawnCost(noExtra,cfg),C.spawnCost(a,cfg));
 const f=fixture(colony('A',[q,worker]),cl('B',100,'move here'),cfg);
 const parent=f.add(0,1,1);f.add(1,7,7);f.s.tick();const baby=[...f.s.ants.values()].find(x=>x.cls.name==='worker');
 assert.ok(baby);assert.equal(baby.energy,100);assert.equal(baby.registers[0],0);assert.equal(parent.energy,2000-C.spawnCost(a,cfg));
 f.s.tick();assert.equal(baby.registers[0],12);assert.equal(f.s.ants.size,3);
});
test('unaffordable spawn and invalid obstacles pay only opcode fee',()=>{
 const f=fixture(colony('A',[code('queen',100,0,'spawn worker,right\nmove right'),code('worker',100,0,'move here')]),cl('B',100,'move here'));
 const a=f.add(0,1,1);f.add(1,7,7);f.s.tick();assert.equal(f.s.ants.size,2);assert.equal(a.energy,100-C.DEFAULT.costs.spawn);
 f.w.blocked[f.at(2,1)]=1;f.s.tick();assert.equal(a.tile,f.at(1,1));assert.equal(a.energy,100-C.DEFAULT.costs.spawn-C.DEFAULT.costs.move);
});
test('fractional addresses and action quantities produce deterministic faults',()=>{
 const f=fixture(cl('A',100,'mov 0.5 -> r0\nload [r0] -> r1\ndeposit here, r0',1),cl('B',100,'move here'));
 const a=f.add(0,1,1);f.add(1,7,7);f.s.advance(3);assert.equal(a.registers[1],0);assert.equal(f.s.log.length,2);
});
test('configured fee changes energy without code changes',()=>{
 const a=cl('A',100,'move here'),b=cl('B',100,'move here');
 const x=fixture(a,b,{costs:{move:7}}),y=fixture(a,b,{costs:{move:2}});
 const xx=x.add(0,1,1),yy=y.add(0,1,1);x.add(1,7,7);y.add(1,7,7);x.s.tick();y.s.tick();assert.equal(xx.energy,93);assert.equal(yy.energy,98);
});
test('queue overflow and empty sentinel, local marking and clearing',()=>{
 const f=fixture(cl('A',100,'send right, r0\nmark r0\nmark r1\nread -> r2'),cl('B',100,'move here'),{sensing:{inboxCapacity:1,capacity:2}});
 const a=f.add(0,1,1),b=f.add(1,2,1);a.registers[0]=1.25;a.registers[1]=C.EMPTY;b.inbox.push(9);
 f.s.tick();assert.deepEqual(b.inbox,[9]);assert.equal(a.sensing.length,2);
 f.s.tick();assert.equal(f.w.marks[a.tile],1.25);f.s.tick();assert.equal(f.w.marks[a.tile],C.EMPTY);
 f.s.tick();assert.equal(a.registers[2],C.EMPTY);
});
test('built-in matches are deterministic, conserve energy, spawn, move, finish with no faults',()=>{
 const colonies=B.builtins().slice(0,2);
 for(const seed of ['ant-game','second','third']){
   const a=new Simulation({colonies,seed,config:{limits:{maxCycles:1600}}}),b=new Simulation({colonies,seed,config:{limits:{maxCycles:1600}}});
   let prev=total(a);
   for(let i=0;i<1600&&!a.result;i++){
     a.tick();const now=total(a);assert.ok(now<=prev,'energy cannot increase');prev=now;
     assert.equal(a.ants.size,new Set([...a.ants.values()].map(x=>x.tile)).size);
     for(const x of a.ants.values())assert.ok(x.energy>=0&&x.energy<=x.size);
   }
   b.advance(1600);assert.deepEqual(a.snapshot(),b.snapshot());assert.ok(a.result);
   assert.ok(a.metrics.spawns>0);assert.ok(a.metrics.moves>0);assert.equal(a.log.length,0);
 }
});
test('all comatose colonies terminate as a draw',()=>{
 const f=fixture(cl('A',10,'move here'),cl('B',10,'move here'));
 const a=f.add(0,1,1),b=f.add(1,7,7);a.energy=b.energy=0;f.s.tick();assert.equal(f.s.result.winner,null);
});
test('contested simultaneous combat can kill a target and cancel its pending action',()=>{
 const f=fixture(colony('A',[code('queen',40,0,'attack right'),code('other',50,0,'attack left')]),cl('B',100,'mark r0'),{transfer:{attack:1}});
 const a=f.add(0,1,1),b=f.add(1,2,1),c=f.add(0,3,1,0,'other');a.energy=20;c.energy=25;b.energy=12;b.registers[0]=99;
 f.s.tick();assert.equal(f.s.ants.has(b.id),false);assert.equal(f.w.marks[f.at(2,1)],C.EMPTY);
});
test('new default tuning matches the approved 64x64 arena and combat economics',()=>{
 const w=C.DEFAULT.world,t=C.DEFAULT.transfer,c=C.DEFAULT.costs;
 assert.deepEqual([w.width,w.height,w.obstacleScale,w.obstacleThreshold,w.resourceScale,w.resourceThreshold,w.resourceMin,w.resourceMax,w.queenDistance],[64,64,5.5,.18,4,-.02,120,1400,10]);
 assert.equal(t.attack,.65);assert.equal(t.harvest,.30);assert.equal(c.move,1);
});
test('an all-comatose colony loses while its living ants remain on the grid',()=>{
 const f=fixture(cl('A',100,'move here'),cl('B',100,'move here'));
 f.add(0,1,1);const b=f.add(1,7,7);b.energy=0;
 f.s.tick();assert.equal(f.s.result.winner,0);assert.equal(f.s.result.reason,'Opponent has no active ants');assert.equal(f.s.ants.has(b.id),true);
});
test('simultaneous final energy depletion draws even if both colonies retain living ants',()=>{
 const f=fixture(cl('A',1,'move here'),cl('B',1,'move here'));
 f.add(0,1,1);f.add(1,7,7);f.s.tick();
 assert.equal(f.s.result.winner,null);assert.equal(f.s.result.reason,'No active ants remain');assert.equal(f.s.ants.size,2);
});
