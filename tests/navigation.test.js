'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/config'),A=require('../src/assembler'),V=require('../src/vm'),B=require('../src/colonies'),W=require('../src/world'),{Simulation}=require('../src/engine');
const source=body=>'.class queen\n.size 20\n.memory 0\n'+body;
const evalOp=(body,regs,profile=C.DEFAULT)=>{
 const cls=A.compileClass(source(body),profile),ant={cls,energy:20,...V.createState(cls)};
 ant.registers.set(regs);const d=V.evaluate(ant,{x:1,y:1},profile,()=>0);V.apply(ant,d);
 return {d,ant};
};
test('dirTo maps all eight headings and HERE from the first point to the second',()=>{
 for(let d=0;d<9;d++){
  const {d:delta,ant}=evalOp('dirTo r0,r1,r2,r3 -> r0',[17,20,17+4*C.DX[d],20+9*C.DY[d]]);
  assert.equal(ant.registers[0],d);assert.equal(delta.fee,0);assert.equal(delta.fault,undefined);
 }
 const {ant}=evalOp('dirTo r0,r1,r2,r3 -> r4',[-Number.MAX_VALUE,0,Number.MAX_VALUE,0]);assert.equal(ant.registers[4],5);
});
test('vecSub is atomic and clamp bounds inclusively, with input aliasing',()=>{
 const r=evalOp('vecSub r0,r1,r2,r3 -> r1,r0',[4,8,2,3]);assert.deepEqual([...r.ant.registers].slice(0,2),[5,2]);
 for(const [n,expected] of [[-3,2],[2,2],[3,3],[4,4],[5,4]]){
  const {d,ant}=evalOp('clamp r0,r1,r2 -> r0',[n,2,4]);assert.equal(ant.registers[0],expected);assert.equal(d.fee,0);
 }
 const {d,ant}=evalOp('clamp r0,r1,r2 -> r3',[2,4,1,17]);assert.match(d.fault.message,/lower bound/);assert.equal(ant.registers[3],17);
 const f=evalOp('vecSub r0,r1,r2,r3 -> r4,r5',[7,Number.MAX_VALUE,1,-Number.MAX_VALUE,12,15]);
 assert.match(f.d.fault.message,/Nonfinite/);assert.deepEqual([...f.ant.registers].slice(4,6),[12,15]);
 assert.throws(()=>A.compileClass(source('vecSub r0,r1,r2,r3 -> r4,r4')),/distinct/);
 assert.throws(()=>A.compileClass(source('clamp r0,r1 -> r4')),/operand count/);
});
test('new instructions each take exactly one cycle with independent fees; frozen stage17 rejects them',()=>{
 const body='dirTo r0,r1,r2,r3 -> r4\nvecSub r2,r3,r0,r1 -> r2,r3\nclamp r2,r0,r1 -> r5';
 const c={name:'fixture',queen:'queen',classes:[{file:'queen.ant',source:source(body)}]};
 const w=W.createGrid(8,8),s=new Simulation({colonies:[c,c],world:w,spawnQueens:false,config:{costs:{clamp:2}}});
 const a=s.addAnt(0,'queen',W.index(w,1,1));s.addAnt(1,'queen',W.index(w,6,6));a.registers.set([0,8,3,9]);
 for(let i=0;i<3;i++){s.tick();assert.equal(a.ip,(i+1)%3);assert.equal(a.energy,i===2?18:20);}
 assert.deepEqual([a.registers[4],a.registers[2],a.registers[3],a.registers[5]],[8,3,1,3]);
 assert.equal(s.stats().instructionFees[0].clamp,2);
 for(const op of C.NAV_OPS){assert.equal(C.DEFAULT.costs[op],0);assert.equal(C.STAGE17_HISTORICAL.costs[op],undefined);}
 assert.throws(()=>A.compileClass(source(body),C.STAGE17_HISTORICAL),/Unknown instruction/);
 assert.deepEqual(C.validate(C.STAGE17_HISTORICAL),C.STAGE17_HISTORICAL);
});
test('selected builtins reproduce editable sources, preserve roles and body/eyesight, and retain affordable spawning',()=>{
 const P=require('../tools/competitive-policy'),E=require('../tools/embed-competitive'),selection=require('../tournament/competitive/selection.json');
 assert.deepEqual(B.builtins(),E.load());
 for(const [i,c] of B.builtins().entries()){
  const old=B.stage17Builtins()[i],s=selection[i];
  assert.equal(s.id,c.id);assert.deepEqual(c,P.combat(P.create(old,s.mode),s.combat,s.mode));
  const before=A.compileColony(old,C.STAGE17_HISTORICAL).classes,after=A.compileColony(c).classes;
  assert.deepEqual(Object.keys(before),Object.keys(after));
  for(const [name,a] of Object.entries(after)){
   assert.equal(a.size,before[name].size);assert.equal(a.eyesight,before[name].eyesight);assert.equal(a.memory,before[name].memory);
   for(const instr of a.code.filter(x=>x.op==='spawn'))assert.ok(C.spawnCost(after[instr.args[0]],C.DEFAULT)<a.size,c.id+'/'+name);
  }
 }
 const watcher=A.compileColony(B.builtins().find(c=>c.id==='watchers')).classes.worker;
 for(const op of ['dirto','vecsub'])assert.ok(watcher.code.some(x=>x.op===op));
 assert.ok(B.builtins().some(c=>Object.values(A.compileColony(c).classes).some(a=>a.code.some(x=>x.op==='clamp'))));
});
test('instrumented benchmark yields the same outcome, counters and fees as real engine',()=>{
 const T=require('../tools/competitive-benchmark'),[a,b]=B.builtins(),type='maze',seed='usage-verification',cycles=300;
 const r=T.run({a,b,type,seed,cycles,mode:'test'});
 const s=new Simulation({colonies:[a,b],seed,config:C.validate({...C.withMap(C.DEFAULT,type),limits:{...C.DEFAULT.limits,maxCycles:cycles}})});
 while(!s.result)s.tick();
 const stats=s.stats();assert.equal(r.winner,s.result.winner);assert.equal(r.cycles,s.cycle);
 assert.deepEqual(r.teams,stats.teams);assert.deepEqual(r.metrics,stats.metrics);assert.deepEqual(r.fees,stats.instructionFees);
 assert.equal(r.net,r.initial-s.world.energy.reduce((x,y)=>x+y,0));
 for(let i=0;i<2;i++)assert.equal(Object.values(r.usage[i]).reduce((x,y)=>x+y,0),r.antCycles[i]);
});
test('stage17 archived diagnostic still replays exactly',()=>{
 const {variant,...row}=require('../tournament/economy/diagnostic.json').results.find(r=>r.variant==='stage17'&&r.type==='desert');
 const c=B.stage17Builtins().find(c=>c.id===row.id);
 assert.deepEqual(require('../tools/solo-benchmark').runSolo(c,row.type,row.seed,row.seat,{profile:C.STAGE17_HISTORICAL}),row);
});
test('competitive archive has complete paired schedules, exact accounting and reproducible rankings',()=>{
 const T=require('../tools/competitive-report'),rows=T.read(),manifest=require('../tournament/competitive/manifest.json'),summary=require('../tournament/competitive/summary.json');
 assert.equal(rows.length,1134);assert.deepEqual(T.summarize(rows),summary);
 assert.deepEqual(summary.phaseCounts,manifest.phases);
 for(const r of rows){
  const start=r.b?32000:16000;assert.equal(r.faults,0);
  assert.equal(start+r.net,r.teams.reduce((n,t)=>n+t.energy,0)+r.metrics.fees+r.metrics.spawnOverhead);
  assert.equal(r.fees.flatMap(x=>Object.values(x)).reduce((a,b)=>a+b,0),r.metrics.fees);
  for(let i=0;i<2;i++)assert.equal(Object.values(r.usage[i]).reduce((a,b)=>a+b,0),r.antCycles[i]);
  for(const key of Object.keys(r.actions[0]))assert.equal(r.actions[0][key]+r.actions[1][key],r.metrics[key]);
 }
 for(const kind of ['solo','duel']){
  const base=rows.filter(r=>r.phase===kind+'-holdout-before'),final=rows.filter(r=>r.phase===kind+'-holdout-after');
  const key=r=>[r.a,r.b,r.type,r.seed,r.seat].join('|'),old=new Map(base.map(r=>[key(r),r]));
  assert.equal(old.size,base.length);assert.equal(final.length,base.length);
  for(const r of final){const b=old.get(key(r));assert.ok(b);assert.equal(r.initial,b.initial);}
 }
 const S=require('../tools/competitive-select');
 const selections=S.selectSolo(rows.filter(r=>r.phase==='solo-train'));
 assert.deepEqual(S.selectVersus(rows.filter(r=>r.phase==='versus-train'),selections),require('../tournament/competitive/selection.json'));
});
