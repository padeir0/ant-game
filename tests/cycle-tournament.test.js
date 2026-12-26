'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../src/config'),B=require('../src/colonies'),W=require('../src/world'),{Simulation}=require('../src/engine'),T=require('../tools/competitive-benchmark'),L=require('../tools/cycle-tournament');
const root=path.join(__dirname,'../tournament/cycle-32000');
const rows=()=>fs.readFileSync(path.join(root,'runs.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
test('stage19 archival profile changes only the cap and modern defaults preserve explicit overrides',()=>{
 assert.equal(C.DEFAULT.limits.maxCycles,32000);
 assert.deepEqual(C.STAGE18_HISTORICAL,require('../tournament/competitive/manifest.json').profile);
 assert.deepEqual({...C.STAGE19_HISTORICAL,limits:{...C.STAGE19_HISTORICAL.limits,maxCycles:24000}},C.STAGE18_HISTORICAL);
 for(const type of Object.keys(C.MAP_TYPES)){
  assert.equal(C.validate({world:{type}}).limits.maxCycles,32000);
  assert.equal(C.withMap(C.STAGE18_HISTORICAL,type).limits.maxCycles,24000);
  assert.equal(C.validate({world:{type},limits:{maxCycles:100}}).limits.maxCycles,100);
 }
});
test('real engine reaches 32000 cycles with surviving passive ants and terminates normally',()=>{
 const c={id:'passive',name:'passive',queen:'queen',classes:[{file:'queen.ant',source:'.class queen\n.size 1\n.memory 0\nmov 1 -> r0\n'}]};
 const world=W.createGrid(8,8),s=new Simulation({colonies:[c,c],world,spawnQueens:false});
 s.addAnt(0,'queen',W.index(world,1,1));s.addAnt(1,'queen',W.index(world,6,6));
 s.advance(31999);assert.equal(s.cycle,31999);assert.equal(s.result,null);s.tick();
 assert.equal(s.cycle,32000);assert.equal(s.result.winner,null);assert.equal(s.result.reason,'Cycle limit reached — equal colony energy');
 assert.equal(s.tick(),false);
});
test('archive covers the exact mirrored two-seed schedule and balances energy and fees',()=>{
 const a=rows(),tasks=L.schedule(),manifest=require('../tournament/cycle-32000/manifest.json');
 assert.deepEqual(manifest.profile,C.STAGE19_HISTORICAL);assert.equal(a.length,252);assert.equal(tasks.length,252);
 const key=r=>[r.a,r.b,r.type,r.seed,r.seat].join('|');
 assert.equal(new Set(a.map(key)).size,252);
 for(let i=0;i<a.length;i++){
  const r=a[i],t=tasks[i];assert.equal(key(r),key({...t,a:t.a.id,b:t.b.id}));
  assert.ok(r.cycles<=32000&&r.faults===0);
  assert.equal(32000+r.net,r.teams.reduce((n,x)=>n+x.energy,0)+r.metrics.fees+r.metrics.spawnOverhead);
  assert.equal(Object.values(r.fees[0]).reduce((a,b)=>a+b,0)+Object.values(r.fees[1]).reduce((a,b)=>a+b,0),r.metrics.fees);
 }
 assert.deepEqual(L.summarize(a),require('../tournament/cycle-32000/summary.json'));
 // Real-engine replay of one complete match with the new default cap.
 assert.deepEqual(T.run(tasks.find(t=>t.type==='desert')),a[tasks.findIndex(t=>t.type==='desert')]);
});
