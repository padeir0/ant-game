'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../src/config'),W=require('../src/world'),{Simulation}=require('../src/engine');
const colony=(size=100,body='mov 1 -> r0')=>({id:'c',name:'C',queen:'queen',classes:[{file:'queen.ant',source:'.class queen\n.size '+size+'\n.memory 0\n'+body}]});
function fixture(a=colony(),b=colony(),over={}){
 const world=W.createGrid(8,8),sim=new Simulation({colonies:[a,b],world,spawnQueens:false,config:{limits:{maxCycles:1},...over}});
 return {sim,world,a:sim.addAnt(0,'queen',9),b:sim.addAnt(1,'queen',54)};
}
test('resource victory compares combined held energy, not population or unowned ground',()=>{
 const {sim,world,a,b}=fixture();sim.setEnergy(a,60);sim.setEnergy(b,99);
 const extra=sim.addAnt(0,'queen',10);sim.setEnergy(extra,40);
 world.energy[b.tile]=100000;sim.tick();
 assert.deepEqual(sim.result,{winner:0,reason:'Cycle limit reached — greater colony energy',victoryType:'resource'});
 assert.equal(sim.tick(),false);
 const f=fixture();f.sim.setEnergy(f.a,80);f.sim.tick();assert.equal(f.sim.result.winner,1);
});
test('resource victory uses last committed actions; no early victory from energy advantage',()=>{
 const f=fixture(colony(100,'harvest'),colony(),{limits:{maxCycles:2}});
 f.sim.setEnergy(f.a,35);f.sim.setEnergy(f.b,80);f.world.energy[f.a.tile]=100;
 f.sim.tick();assert.equal(f.sim.result,null);assert.equal(f.a.energy,60);f.sim.tick();assert.equal(f.a.energy,85);
 assert.equal(f.sim.result.winner,0);assert.equal(f.sim.result.victoryType,'resource');
});
test('military victory takes precedence at the cap; simultaneous inactivity and exact ties draw',()=>{
 for(const team of [0,1]){
  const f=fixture();f.sim.setEnergy(team?f.a:f.b,0);f.sim.tick();
  assert.deepEqual(f.sim.result,{winner:team,reason:'Opponent has no active ants',victoryType:'military'});
  assert.equal(f.sim.ants.size,2);
 }
 const f=fixture();f.sim.setEnergy(f.a,0);f.sim.setEnergy(f.b,0);f.sim.tick();assert.deepEqual(f.sim.result,{winner:null,reason:'No active ants remain',victoryType:null});
 const g=fixture();g.sim.tick();assert.deepEqual(g.sim.result,{winner:null,reason:'Cycle limit reached — equal colony energy',victoryType:null});
});
test('military victory occurs early and same-cycle revival prevents it',()=>{
 const f=fixture(colony(),colony(),{limits:{maxCycles:10}});f.sim.setEnergy(f.b,0);f.sim.tick();assert.equal(f.sim.cycle,1);assert.equal(f.sim.result.victoryType,'military');
 const g=fixture(colony(100,'deposit right, r0'),colony(),{limits:{maxCycles:10}});
 // A deposit can revive an opposing ant too. Place the target next to A.
 g.world.occupied[g.b.tile]=-1;g.b.tile=10;g.world.occupied[10]=g.b.id;
 g.a.registers[0]=30;g.sim.setEnergy(g.b,0);g.sim.tick();assert.equal(g.b.energy,30);assert.equal(g.sim.result,null);
});
test('full historical profiles preserve old result shape and ties at cap; default opts into new rule',()=>{
 assert.deepEqual(C.STAGE19_HISTORICAL,require('../tournament/cycle-32000/manifest.json').profile);
 assert.equal(C.validate(C.STAGE19_HISTORICAL).victoryMode,undefined);
 assert.equal(C.validate({limits:{maxCycles:2}}).victoryMode,'military-or-resources');
 assert.throws(()=>C.validate({victoryMode:'unknown'}),/victoryMode/);
 const world=W.createGrid(8,8),s=new Simulation({colonies:[colony(),colony()],world,spawnQueens:false,config:{...C.STAGE19_HISTORICAL,limits:{...C.STAGE19_HISTORICAL.limits,maxCycles:1}}});
 s.addAnt(0,'queen',9);s.setEnergy(s.addAnt(1,'queen',54),1);s.tick();assert.deepEqual(s.result,{winner:null,reason:'Cycle limit reached'});
});
