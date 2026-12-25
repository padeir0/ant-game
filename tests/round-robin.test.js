'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/config.js'),B=require('../src/colonies.js'),R=require('../tools/round-robin.js'),T=require('../tools/tournament.js');
const data=require('../tournament/round-robin/matches.json'),entrants=B.archivedBuiltins(),lookup=Object.fromEntries(entrants.map(c=>[c.id,c]));
const plain=({classMetrics,birthRoutes,peaks,peakByClass,samples,memoryOps,...rest})=>rest;
test('round robin uses every playable policy, all ten pairings, common maps and mirrored seats',()=>{
 assert.deepEqual(data.entrants,entrants);assert.equal(entrants.length,5);assert.equal(data.maps,8);
 assert.deepEqual(data.standardConfig,C.LEGACY);assert.deepEqual(data.extendedConfig,C.validate({...C.LEGACY,limits:{...C.LEGACY.limits,maxCycles:24000}}));
 assert.deepEqual(data.schedule,R.schedule(entrants,data.maps));
 for(const key of ['standard','extended']){
  const matches=data[key],s=data.summary[key];assert.equal(matches.length,160);
  assert.deepEqual(matches.map(({a,b,seed})=>({a,b,seed})),data.schedule);
  assert.deepEqual(s,R.summarize(entrants,matches));
  assert.equal(s.pairs.length,10);assert.ok(s.pairs.every(p=>p.played===16&&p.aWins+p.draws+p.bWins===16));
  assert.ok(s.standings.every(r=>r.played===64&&r.points===3*r.wins+r.draws));
  assert.equal(s.standings.reduce((n,r)=>n+r.wins,0),s.decisive);
  assert.equal(s.standings.reduce((n,r)=>n+r.losses,0),s.decisive);
  assert.equal(s.standings.reduce((n,r)=>n+r.draws,0),2*s.draws);
  assert.equal(s.standings.reduce((n,r)=>n+r.energyDiff,0),0);
 }
});
test('all results obey victory rules, snapshots and action accounting',()=>{
 for(const [label,list] of [['standard',data.standard],['extended',data.extended]])for(const m of list){
  const cap=data[label+'Config'].limits.maxCycles;
  assert.ok(m.cycles>0&&m.cycles<=cap);
  if(m.winner!==null){
   assert.ok(m.winner===m.a||m.winner===m.b);
   const t=+(m.winner===m.b);assert.ok(m.teams[t].awake>0);assert.equal(m.teams[1-t].awake,0);
  }else if(m.reason==='Cycle limit reached')assert.equal(m.cycles,cap);
  else assert.ok(m.teams.every(x=>x.awake===0));
  const sum=k=>m.classMetrics.flatMap(Object.values).reduce((n,x)=>n+x[k],0);
  assert.equal(sum('spawned'),m.metrics.spawns);assert.equal(sum('born'),m.metrics.spawns+2);
  for(const [k,metric] of [['harvested','harvested'],['deposited','transferred'],['moves','moves'],['stolen','stolen']])assert.equal(sum(k),m.metrics[metric]);
  const last=m.samples.at(-1);assert.equal(last.cycle,m.cycles);
  for(let t=0;t<2;t++){const c=Object.values(last.teams[t]);assert.equal(c.reduce((n,v)=>n+v.energy,0),m.teams[t].energy);assert.equal(c.reduce((n,v)=>n+v.active,0),m.teams[t].awake);assert.equal(c.reduce((n,v)=>n+v.living,0),m.teams[t].count);}
 }
 for(let i=0;i<data.schedule.length;i++){
  const a=data.standard[i],b=data.extended[i];
  assert.equal(a.seed,b.seed);
  if(b.cycles<=6000)assert.deepEqual(a,b);
  else{
   assert.equal(a.cycles,6000);assert.equal(a.winner,null);
   assert.deepEqual(b.samples.find(s=>s.cycle===6000),a.samples.at(-1));
   assert.ok(a.energyIntegral.every((v,t)=>v<=b.energyIntegral[t]));
  }
 }
});
test('independent standard-engine replays match the captured 6k prefix for each pairing',()=>{
 for(const p of data.summary.standard.pairs){
  const m=data.standard.find(x=>x.a===p.a&&x.b===p.b);
  assert.deepEqual(T.runOne(lookup[m.a],lookup[m.b],m.seed,data.standardConfig),plain(m));
 }
});
test('independent extended-engine replay matches a recorded Empire–Federation match',()=>{
 const m=data.extended.find(x=>x.a==='federation'&&x.b==='empire');
 assert.deepEqual(T.runOne(lookup[m.a],lookup[m.b],m.seed,data.extendedConfig),plain(m));
});
