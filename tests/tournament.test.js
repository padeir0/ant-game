'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../tools/tournament.js'),C=require('../src/config.js'),A=require('../src/assembler.js'),B=require('../src/colonies.js');
const one=require('../tournament/generation-1.json'),two=require('../tournament/generation-2.json'),summary=require('../tournament/summary.json');
const tunedOne=require('../tournament/tuned/generation-1.json'),tunedTwo=require('../tournament/tuned/generation-2.json'),tunedSummary=require('../tournament/tuned/summary.json'),champs=require('../tournament/tuned/champions.json');
function validateRound(round){
 assert.equal(round.entrants.length,16);
 assert.equal(new Set(round.entrants.map(c=>c.id)).size,16);
 assert.equal(new Set(round.entrants.map(c=>JSON.stringify(c.classes))).size,16);
 const ids=new Set(round.entrants.map(c=>c.id)),pairings=new Map();
 for(const entrant of round.entrants){
  const c=A.compileColony(entrant,C.DEFAULT);
  assert.equal(c.classes[c.queen].size,8000);
 }
 assert.equal(round.matches.length,16*15*summary.maps);
 for(const m of round.matches){
  assert.ok(ids.has(m.a)&&ids.has(m.b)&&m.a!==m.b);
  assert.ok(m.winner===null||m.winner===m.a||m.winner===m.b);
  assert.ok(m.cycles>0&&m.cycles<=C.DEFAULT.limits.maxCycles);
  const key=[m.a,m.b].sort().join('|')+'|'+m.seed;
  (pairings.get(key)||pairings.set(key,[]).get(key)).push(m);
 }
 for(const pair of pairings.values()){
  assert.equal(pair.length,2);assert.equal(pair[0].a,pair[1].b);assert.equal(pair[0].b,pair[1].a);
 }
 for(const row of round.leaderboard){
  assert.equal(row.played,30*summary.maps);
  assert.equal(row.played,row.wins+row.draws+row.losses);
  assert.equal(row.points,3*row.wins+row.draws);
 }
 assert.deepEqual(T.rank(round.entrants,round.matches),round.leaderboard);
}
test('both generations contain 16 unique, valid strategies in complete mirrored tournaments',()=>{
 validateRound(one);validateRound(two);
 assert.deepEqual(T.initial(summary.seed),one.entrants);
});
test('all 16 second-generation candidates are mutations of first-generation top 3',()=>{
 const top=one.leaderboard.slice(0,3).map(r=>one.entrants.find(c=>c.id===r.id));
 assert.deepEqual(T.mutate(top,summary.seed),two.entrants);
 for(const child of two.entrants){
  const p=top.find(c=>c.id===child.parent);assert.ok(p);assert.notDeepEqual(p.genes,child.genes);
 }
});
test('tuned replay preserves the exact historical schedules and colony programs',()=>{
 for(const [old,replay] of [[one,tunedOne],[two,tunedTwo]]){
  validateRound(replay);assert.deepEqual(replay.entrants,old.entrants);
  assert.deepEqual(replay.matches.map(({a,b,seed})=>({a,b,seed})),old.matches.map(({a,b,seed})=>({a,b,seed})));
 }
 assert.deepEqual(tunedSummary.config,C.DEFAULT);
});
test('all tuned replay outcomes obey active-ant victory rule',()=>{
 for(const round of [tunedOne,tunedTwo])for(const m of round.matches){
  const awake=m.teams.map(t=>t.awake);
  if(m.winner){const win=m.winner===m.a?0:1;assert.ok(awake[win]>0);assert.equal(awake[1-win],0);}
  else if(awake[0]||awake[1]){assert.ok(awake[0]>0&&awake[1]>0);assert.equal(m.cycles,C.DEFAULT.limits.maxCycles);}
  else assert.equal(m.reason,'No active ants remain');
 }
});
test('built-in colonies are exactly the tuned top three second-round programs in ranked order',()=>{
 const defaults=B.builtins();
 assert.equal(defaults.length,3);assert.deepEqual(defaults,champs);
 for(let i=0;i<3;i++){
  const entrant=tunedTwo.entrants.find(c=>c.id===tunedTwo.leaderboard[i].id);
  assert.equal(defaults[i].origin.id,entrant.id);
  assert.deepEqual(defaults[i].classes,entrant.classes);
 }
});
test('a tuned recorded match can be replayed exactly using the shared seed and current default engine',()=>{
 const match=tunedTwo.matches.find(m=>m.a===tunedTwo.leaderboard[0].id||m.b===tunedTwo.leaderboard[0].id);
 const a=tunedTwo.entrants.find(c=>c.id===match.a),b=tunedTwo.entrants.find(c=>c.id===match.b);
 assert.deepEqual(T.runOne(a,b,match.seed,C.DEFAULT),match);
});
