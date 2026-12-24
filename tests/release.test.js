'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const B=require('../src/colonies.js'),A=require('../src/assembler.js'),C=require('../src/config.js'),X=require('../tools/optimization-parameters.js'),O=require('../tools/optimize-champions.js');
const champions=require('../tournament/optimization/release/champions.json');
const release=require('../tournament/optimization/release/summary.json'),historic=require('../tournament/selection/champions.json');
test('release defaults exactly reproduce the three selected tuned policy sources and preserve previous champions',()=>{
 assert.deepEqual(B.builtins(),champions);assert.equal(champions.length,3);
 for(const [i,c] of champions.entries()){
  const r=release.results[i];assert.deepEqual(r.colony,c);assert.equal(c.origin.id,historic[i].origin.id);
  assert.notDeepEqual(c.classes,historic[i].classes);
  assert.deepEqual(X.build(c.origin.genes).classes,c.classes);
  assert.equal(A.compileColony(c,C.DEFAULT).classes.queen.size,8000);
  for(const f of c.classes)assert.equal(fs.readFileSync(path.join(__dirname,'../tournament/optimization/release',c.origin.id,f.file),'utf8'),f.source);
 }
});
test('release remains explicitly provisional; each promoted candidate improved its training objective',()=>{
 for(const [i,r] of release.results.entries()){
  assert.equal(r.status,'budget-exhausted');assert.equal(r.localMaximum,false);
  assert.ok(r.neighborhood.checked<r.neighborhood.total);assert.equal(champions[i].origin.optimization.status,r.status);
  assert.ok(O.compare(r.best.fitness,r.baseline.fitness,release.objectives)>0);
  assert.equal(r.evaluations,12);assert.equal(r.trainingMatches,144);
 }
});
