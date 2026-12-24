'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),X=require('../tools/optimization-parameters.js'),O=require('../tools/optimize-champions.js'),S=require('../tools/selection-cohorts.js'),A=require('../src/assembler.js'),C=require('../src/config.js'),T=require('../tools/tournament.js');
const champions=require('../tournament/selection/champions.json'),base=champions.map(c=>X.build(c.origin.genes));
test('all 38 policy parameters have explicit domains and reconstruct historical champions exactly',()=>{
 assert.equal(Object.keys(X.P).length,38);
 for(const [i,c] of champions.entries()){
  assert.equal(Object.keys(base[i].genes).length,38);
  assert.deepEqual(base[i].classes,c.classes);
  assert.ok(base[i].hatchThreshold<=8000);
 }
 for(let n=1;n<=4;n++)assert.deepEqual(S.cohort(n),require('../tournament/selection/cohort-'+n+'.json'));
});
test('complete search neighborhoods contain only distinct legal one-coordinate mutations',()=>{
 for(const b of base)for(const mode of ['both','fine','coarse']){
  const ns=X.neighbors(b,mode);assert.ok(ns.length>40);assert.equal(new Set(ns.map(c=>c.key)).size,ns.length);
  for(const c of ns){
   assert.notEqual(c.key,b.key);assert.deepEqual(Object.keys(c.genes).filter(k=>c.genes[k]!==b.genes[k]),[c.change.parameter]);
   assert.ok(c.hatchThreshold<=8000);assert.ok(A.compileColony(c,C.HISTORICAL));
  }
 }
 assert.equal(X.build({...base[0].genes,size:7000,reserve:7800}),null);
 assert.equal(X.build({...base[0].genes,drain:4900}),null);
 assert.deepEqual(X.values('shareChecks',base[0].genes),[]);
 assert.ok(X.values('share',base[0].genes).some(n=>n>0));
});
test('new optional parameters affect the real generated instructions, not historical defaults',()=>{
 const b=base[0];const variants=[{drainTrigger:.65},{qRotation:3},{randomHere:false},{burstHarvest:2},{burstStop:false},{qRandomHere:false},{qBurstHarvest:0},{qBurstStop:false},{qDrain:500},{share:100},{pursuit:1},{birthChecks:0,birthHere:false}];
 for(const v of variants){const c=X.build({...b.genes,...v});assert.ok(c,JSON.stringify(v));assert.notEqual(c.key,b.key);}
});
test('each candidate receives exactly the same opponent map seeds and mirrored seat schedule',()=>{
 const opponents=require('../tournament/selection/generation-4.json').entrants.slice(3,5);
 const schedule=O.jobs(base,opponents,2,'test','training');assert.equal(schedule.length,24);
 const first=schedule.slice(0,8);
 for(let i=1;i<3;i++)assert.deepEqual(schedule.slice(i*8,(i+1)*8).map(x=>x.seed),first.map(x=>x.seed));
 for(let i=0;i<schedule.length;i+=2){assert.equal(schedule[i].a,schedule[i+1].b);assert.equal(schedule[i].b,schedule[i+1].a);assert.equal(schedule[i].seed,schedule[i+1].seed);}
 assert.notEqual(O.jobs(base,opponents,2,'test','holdout')[0].seed,first[0].seed);
});
test('fitness uses actual official outcomes and original tie breaks; local optimum requires full no-improvement audit',()=>{
 const b=base[0],a=base[1],c=base[2],m=(winner,energy)=>({a:b.id,b:a.id,winner,teams:[{energy,awake:2,count:3},{energy:10,awake:1,count:2}],meanEnergy:[energy,10]});
 const f=O.fitness(b,[m(b.id,30),m(null,20),m(a.id,0)]);assert.deepEqual(f,{played:3,wins:1,draws:1,losses:1,points:4,energyDiff:20,meanEnergyDiff:20,activeDiff:3,populationDiff:3});
 const baseline={candidate:b,fitness:f},same={candidate:a,fitness:{...f}},better={candidate:c,fitness:{...f,energyDiff:f.energyDiff+1}};
 assert.equal(O.compare(same.fitness,f),0);assert.equal(O.compare(better.fitness,f),1);
 assert.equal(O.decide(baseline,[a,c],{[a.key]:same}).complete,false);
 assert.equal(O.decide(baseline,[a,c],{[a.key]:same,[c.key]:better}).best.candidate.key,c.key);
 assert.deepEqual(O.decide(baseline,[a,c],{[a.key]:same,[c.key]:{candidate:c,fitness:{...f,energyDiff:0}}}),{best:null,checked:2,total:2,complete:true});
});
test('parallel objective evaluation matches the production simulator',async()=>{
 const c=base[0],opponent=require('../tournament/selection/generation-4.json').entrants[1];
 const [r]=await O.evaluate([c],[opponent],1,'optimization-replay','training',2);
 const seeds=O.jobs([c],[opponent],1,'optimization-replay','training');
 assert.deepEqual(r.matches,[T.runOne(c,opponent,seeds[0].seed,C.HISTORICAL),T.runOne(opponent,c,seeds[1].seed,C.HISTORICAL)]);
 assert.deepEqual(r.fitness,O.fitness(c,r.matches));
});
