'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../src/config'),W=require('../src/world'),E=require('../tools/victory-experiments'),R=require('../tools/victory-report');
const sum=xs=>xs.reduce((a,b)=>a+b,0);
test('diagnostic worlds preserve controlled factors and leave production defaults unchanged',()=>{
 assert.deepEqual({...C.DEFAULT,victoryMode:undefined},{...C.STAGE19_HISTORICAL,victoryMode:undefined});
 for(const seed of E.seeds)for(const type of Object.keys(C.MAP_TYPES)){
  const base=E.schedule('extended',[seed]).find(t=>t.type===type);
  const standard=E.prepare(base),close=E.prepare({...base,variant:'close'}),small=E.prepare({...base,variant:'small'});
  assert.deepEqual(close.world.blocked,standard.world.blocked);assert.deepEqual(close.world.energy,standard.world.energy);
  assert.equal(close.world.queens[0],standard.world.queens[0]);assert.equal(W.distances(close.world,[close.world.queens[0]])[close.world.queens[1]],3);
  assert.equal(small.world.width,32);assert.equal(small.world.height,32);
  if(type==='maze'){
   const open=E.prepare({...base,variant:'open-maze'});assert.deepEqual(open.world.queens,standard.world.queens);assert.deepEqual(open.world.energy,standard.world.energy);
   assert.ok(open.world.blocked.every(x=>x===0));assert.ok(standard.world.blocked.some(x=>x===2));
  }
 }
});
test('all measured schedules, outcomes, checkpoints, fees and archive summary are consistent',()=>{
 const data=R.loadData(),counts={passive:84,small:252,close:252,'open-maze':84,extended:252};
 for(const [variant,rows] of Object.entries(data)){
  const tasks=E.schedule(variant);assert.equal(rows.length,counts[variant]);assert.equal(tasks.length,rows.length);
  const expected=tasks.map(t=>E.key({...t,a:t.a.id,b:t.b.id}));
  assert.deepEqual(rows.map(E.key),expected);assert.equal(new Set(expected).size,rows.length);
  for(const r of rows){
   assert.equal(r.faults,0);assert.equal(r.start,32000);
   assert.ok(r.cycles<=r.cap&&r.cycles>0);
   const [a,b]=r.teams.map(x=>x.energy),type=a===0&&b===0?null:!a||!b?'military':a===b?null:'resource';
   assert.equal(r.victoryType,type);assert.equal(r.winner,a===b?null:a>b?0:1);
   if(type==='resource'||a===b&&a>0)assert.equal(r.cycles,r.cap);
   assert.equal(sum(r.fees.flatMap(x=>Object.values(x))),r.metrics.fees);
   assert.equal(r.timeline.at(-1).cycle,r.cycles);assert.deepEqual(r.timeline.at(-1).teams,r.teams);
   for(const [i,s] of r.timeline.entries()){
    assert.equal(r.start+s.net,sum(s.teams.map(x=>x.energy))+s.metrics.fees+s.metrics.spawnOverhead);
    assert.ok(i===0||s.cycle>r.timeline[i-1].cycle);
   }
   if(variant==='passive'){const i=r.a==='passive'?0:1;assert.equal(sum(Object.values(r.fees[i])),0);assert.equal(r.enemyAttacks[i],0);}
   if(variant==='close')assert.equal(r.startPath,3);
  }
 }
 const s=R.build(data);assert.equal(s.measuredGames,924);assert.equal(s.rescoredGames,252);
 assert.deepEqual(s,require('../tournament/victory-experiments/summary.json'));
 assert.deepEqual(R.render(s),require('node:fs').readFileSync(require('node:path').join(__dirname,'../tournament/victory-experiments/README.md'),'utf8'));
});
test('real passive control reproduces a completed military match',()=>{
 const rows=R.loadData().passive,tasks=E.schedule('passive');
 // Fastest actual elimination, for a full end-to-end replay.
 const i=rows.reduce((min,r,i)=>r.victoryType==='military'&&r.cycles<rows[min].cycles?i:min,rows.findIndex(r=>r.victoryType==='military'));
 assert.deepEqual(E.run(tasks[i]),rows[i]);
});
