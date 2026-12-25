'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../src/config.js'),A=require('../src/assembler.js'),B=require('../src/colonies.js'),P=require('../tools/specialized-colony.js'),T=require('../tools/tournament.js'),S=require('../tools/specialized-tournament.js');
const dir=path.join(__dirname,'../tournament/specialization'),challenger=require(dir+'/challenger.json'),champions=require(dir+'/champions.json'),old=require('../tournament/optimization/release/champions.json');
const load=(name)=>require(dir+'/'+name+'.json');
const main=load('benchmark-recalibrated'),literal=load('benchmark-literal'),extended=load('extended-recalibrated'),pilot=load('pilot-recalibrated');
test('new spawn overhead is cheaper, conserves energy and changes no other defaults',()=>{
 assert.deepEqual(C.SPECIALIZATION.spawn,{alpha:1,memoryCoeff:.3,codeCoeff:.005});
 assert.deepEqual(C.HISTORICAL.spawn,{alpha:1,memoryCoeff:.6,codeCoeff:.018});
 assert.deepEqual({...C.SPECIALIZATION,spawn:C.HISTORICAL.spawn},C.HISTORICAL);
 const compiled=A.compileColony(challenger,C.SPECIALIZATION).classes;
 assert.deepEqual(Object.keys(compiled),['queen','worker','scout','defender','sub-queen']);
 for(const cls of Object.values(compiled)){
  const n=cls.code.length,m=cls.memory,s=cls.size,c=C.spawnCost(cls,C.SPECIALIZATION);
  assert.equal(c,Math.ceil(36+s+.3*m*m+.005*n*n));assert.ok(c>=s);assert.ok(c<C.spawnCost(cls,C.HISTORICAL));
 }
 assert.equal(C.spawnCost({size:100,memory:10,code:Array(20)},C.SPECIALIZATION),168);
});
test('current playable defaults exactly match tested policies and exported role files',()=>{
 assert.deepEqual(P.create(),challenger);assert.deepEqual(P.recalibrate(),champions);
 assert.deepEqual(B.archivedBuiltins().slice(0,4),[...champions,challenger]);assert.deepEqual(main.challenger,challenger);assert.deepEqual(main.opponents,champions);
 for(const f of challenger.classes)assert.equal(fs.readFileSync(path.join(dir,'colony',f.file),'utf8'),f.source);
 for(const [i,c] of champions.entries()){
  assert.deepEqual(c.classes.find(f=>f.file==='worker.ant'),old[i].classes.find(f=>f.file==='worker.ant'));
  assert.notDeepEqual(c.classes.find(f=>f.file==='queen.ant'),old[i].classes.find(f=>f.file==='queen.ant'));
  assert.equal(c.id,old[i].id);
  for(const f of c.classes)assert.equal(fs.readFileSync(path.join(dir,'recalibrated',c.id,f.file),'utf8'),f.source);
 }
});
test('mirrored benchmarks preserve schedules, exact contestants and official victory rules',()=>{
 for(const [r,maps,phase,opponents] of [[main,8,'benchmark',champions],[literal,8,'benchmark',old],[extended,8,'benchmark',champions],[pilot,2,'pilot',champions]]){
  assert.deepEqual(r.challenger,challenger);assert.deepEqual(r.opponents,opponents);assert.deepEqual(r.previousConfig,C.HISTORICAL);
  assert.deepEqual(r.config,r===extended?C.validate({...C.SPECIALIZATION,limits:{...C.SPECIALIZATION.limits,maxCycles:12000}}):C.SPECIALIZATION);
  assert.deepEqual(r.matches.map(({a,b,seed})=>({a,b,seed})),S.schedule(challenger,opponents,maps,phase));
  assert.deepEqual(S.summarize(challenger,r.matches),r.summary);
  for(const m of r.matches){
   assert.ok(m.cycles<=r.config.limits.maxCycles);
   if(m.winner!==null){const i=m.a===m.winner?0:1;assert.ok(m.teams[i].awake>0);assert.equal(m.teams[1-i].awake,0);}
   const sum=(key)=>m.classMetrics.flatMap(Object.values).reduce((n,x)=>n+x[key],0);
   assert.equal(sum('spawned'),m.metrics.spawns);assert.equal(sum('born'),m.metrics.spawns+2);assert.equal(sum('harvested'),m.metrics.harvested);
   assert.equal(sum('stolen'),m.metrics.stolen);assert.equal(sum('deposited'),m.metrics.transferred);assert.equal(sum('moves'),m.metrics.moves);
   assert.equal(m.birthRoutes.flatMap(Object.values).reduce((a,b)=>a+b,0),m.metrics.spawns);
  }
 }
 assert.deepEqual([main.summary.wins,main.summary.draws,main.summary.losses],[0,48,0]);
 assert.deepEqual([literal.summary.wins,literal.summary.draws,literal.summary.losses],[0,48,0]);
 assert.deepEqual([extended.summary.wins,extended.summary.draws,extended.summary.losses],[15,33,0]);
});
test('specialization activates every role and the instrumented simulation reproduces a real engine match',()=>{
 const m=main.matches[0],{classMetrics,birthRoutes,peaks,peakByClass,samples,...actual}=m;
 assert.deepEqual(T.runOne(challenger,champions[0],m.seed,C.SPECIALIZATION),actual);
 for(const name of ['queen','worker','scout','defender','sub-queen'])assert.ok(main.summary.classes[name].born>0);
 assert.ok(main.summary.classes.scout.marks>0);assert.ok(main.summary.classes.defender.enemyKills>0);assert.ok(main.summary.classes.worker.deposited>0);
 assert.ok(main.summary.routes['sub-queen -> worker']>0);assert.ok(main.summary.routes['sub-queen -> defender']>0);
 assert.ok(main.summary.meanFinalEnergyDiff>0);
});
