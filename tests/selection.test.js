'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../src/config.js'),A=require('../src/assembler.js'),T=require('../tools/tournament.js'),S=require('../tools/selection-cohorts.js'),R=require('../tools/selection-runner.js'),B=require('../src/colonies.js');
const folder=path.join(__dirname,'../tournament/selection'),read=name=>JSON.parse(fs.readFileSync(path.join(folder,name),'utf8'));
const original=[require('../tournament/tuned/generation-1.json'),require('../tournament/tuned/generation-2.json')],rounds=[1,2,3,4].map(n=>read('generation-'+n+'.json')),benchmark=read('benchmark.json'),champions=read('champions.json');
const all=[...original,...rounds].flatMap(r=>r.entrants),lookup=Object.fromEntries(all.map(c=>[c.id,c]));
function outcome(m){
 assert.ok(m.cycles>0&&m.cycles<=C.HISTORICAL.limits.maxCycles);
 const awake=m.teams.map(t=>t.awake);
 if(m.winner){assert.ok([m.a,m.b].includes(m.winner));const i=m.winner===m.a?0:1;assert.ok(awake[i]>0);assert.equal(awake[1-i],0);}
 else if(awake.some(Boolean)){assert.ok(awake.every(Boolean));assert.equal(m.cycles,C.HISTORICAL.limits.maxCycles);}
 else assert.equal(m.reason,'No active ants remain');
 assert.equal(m.samples[0].cycle,0);assert.equal(m.samples.at(-1).cycle,m.cycles);
 const totals=m.actions.flatMap(t=>[t.queen,t.worker]);const sum=k=>totals.reduce((n,t)=>n+(t[k]||0),0);
 assert.equal(sum('spawned'),m.metrics.spawns);assert.equal(sum('harvestEnergy'),m.metrics.harvested);
 assert.equal(sum('moved'),m.metrics.moves);assert.equal(sum('enemyEnergy')+sum('friendlyEnergy'),m.metrics.stolen);
 assert.equal(sum('enemyKills')+sum('friendlyKills'),m.metrics.kills);
 assert.equal(sum('donated'),m.metrics.transferred);assert.equal(sum('spawnOverhead'),m.metrics.spawnOverhead);
 for(let i=0;i<2;i++){const t=m.samples.at(-1).teams[i];assert.equal(t.queenEnergy+t.workerEnergy,m.teams[i].energy);assert.equal(+(t.queenEnergy>0)+t.activeWorkers,m.teams[i].awake);}
}
test('four authored cohorts contain 16 unique new programs, only from preceding top three',()=>{
 let previous=original[1];
 for(const r of rounds){const allowed=previous.leaderboard.slice(0,3).map(x=>x.id);assert.equal(r.entrants.length,16);assert.equal(new Set(r.entrants.map(c=>JSON.stringify(c.classes))).size,16);
  assert.deepEqual(r.entrants,read('cohort-'+r.round+'.json'));assert.deepEqual(S.cohort(r.round),r.entrants);
  assert.deepEqual([...new Set(r.entrants.map(c=>c.parent))].sort(),allowed.sort());
  for(const e of r.entrants){assert.ok(e.mutation.rationale);assert.notDeepEqual(e.classes,lookup[e.parent].classes);const compiled=A.compileColony(e,C.HISTORICAL);assert.equal(compiled.classes.queen.size,8000);}
  previous=r;
 }
 assert.equal(new Set(all.map(c=>c.id)).size,96);
});
test('all 960 selection matches have complete exact mirrored schedules, valid outcomes and reconciled action totals',()=>{
 for(const r of rounds){assert.deepEqual(r.config,C.HISTORICAL);assert.equal(r.matches.length,240);assert.deepEqual(r.matches.map(({a,b,seed})=>({a,b,seed})),R.schedule(r.entrants,r.round));r.matches.forEach(outcome);
  assert.deepEqual(T.rank(r.entrants,r.matches),r.leaderboard);for(const row of r.leaderboard)assert.equal(row.played,30);
  assert.deepEqual(R.summarize(r).map(({actions,...rest})=>rest),r.diagnostics.map(({actions,...rest})=>rest));
 }
});
test('all 96 contestant sources and metadata are preserved in the standalone archive',()=>{
 const manifest=read('contestants.json');assert.equal(manifest.length,96);assert.equal(new Set(manifest.map(x=>x.id)).size,96);
 for(const e of manifest){const c=lookup[e.id];assert.ok(c);const meta=read(e.path+'/colony.json');assert.equal(meta.id,c.id);assert.equal(meta.parent,c.parent);assert.equal(meta.ancestry.at(-1),c.id);for(const f of c.classes)assert.equal(fs.readFileSync(path.join(folder,e.path,f.file),'utf8'),f.source);}
});
test('all 246 holdout games include every historical entrant and nine prior champions, both mirrored seats',()=>{
 assert.equal(benchmark.matches.length,246);assert.equal(benchmark.opponents.length,41);assert.deepEqual(benchmark.config,C.HISTORICAL);
 const expected=[...original.flatMap(r=>r.entrants.map(c=>c.id)),...rounds.slice(0,3).flatMap(r=>r.leaderboard.slice(0,3).map(c=>c.id))];assert.deepEqual(benchmark.opponents,expected);
 benchmark.matches.forEach(outcome);
 for(const f of benchmark.finalists){const matches=benchmark.matches.filter(m=>m.a===f.id||m.b===f.id);assert.equal(matches.length,82);for(const o of expected){const pair=matches.filter(m=>m.a===o||m.b===o);assert.equal(pair.length,2);assert.equal(pair[0].a,pair[1].b);assert.equal(pair[0].b,pair[1].a);assert.equal(pair[0].seed,pair[1].seed);}
  assert.equal(f.all.wins,matches.filter(m=>m.winner===f.id).length);assert.equal(f.all.draws,matches.filter(m=>m.winner===null).length);assert.equal(f.all.losses,matches.filter(m=>m.winner&&m.winner!==f.id).length);
 }
});
test('historical guided champion snapshot exactly matches the final three ranked programs',()=>{
 assert.equal(champions.length,3);for(const [i,c] of champions.entries()){const row=rounds[3].leaderboard[i];assert.equal(c.origin.id,row.id);assert.deepEqual(c.classes,lookup[row.id].classes);}
});
test('one recorded match per guided cohort and a benchmark match reproduce using the unchanged production engine',()=>{
 for(const r of [...rounds,benchmark]){const m=r.matches[0];const {actions,samples,...base}=m;assert.deepEqual(T.runOne(lookup[m.a],lookup[m.b],m.seed,C.HISTORICAL),base);
  const replay=R.run(lookup[m.a],lookup[m.b],m.seed);if(r.round===1){for(const t of replay.actions)for(const k of ['queen','worker']){delete t[k].donate;delete t[k].deposit;delete t[k].donated;}}
  assert.deepEqual(replay,m);
 }
});
