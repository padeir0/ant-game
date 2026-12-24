'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../tools/tournament.js'),C=require('../src/config.js'),A=require('../src/assembler.js'),B=require('../src/colonies.js');
const one=require('../tournament/generation-1.json'),two=require('../tournament/generation-2.json'),summary=require('../tournament/summary.json'),champs=require('../tournament/champions.json');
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
test('built-in colonies are exactly the top three second-round programs in ranked order',()=>{
 const defaults=B.builtins();
 assert.equal(defaults.length,3);assert.deepEqual(defaults,champs);
 for(let i=0;i<3;i++){
  const entrant=two.entrants.find(c=>c.id===two.leaderboard[i].id);
  assert.equal(defaults[i].origin.id,entrant.id);
  assert.deepEqual(defaults[i].classes,entrant.classes);
 }
});
test('a recorded match can be replayed exactly using the shared seed and default engine',()=>{
 const match=two.matches.find(m=>m.a===two.leaderboard[0].id||m.b===two.leaderboard[0].id);
 const a=two.entrants.find(c=>c.id===match.a),b=two.entrants.find(c=>c.id===match.b);
 assert.deepEqual(T.runOne(a,b,match.seed,C.DEFAULT),match);
});
