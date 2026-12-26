#!/usr/bin/env node
'use strict';
// Reproduce selected production campaign trajectories from the original calibration ZIP.
// Usage: unzip vibe/21-campaign-calibration.zip -d /tmp/campaign-calibration
//        node tools/verify-campaign.js /tmp/campaign-calibration
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const P=require('../src/campaign'),B=require('../src/colonies'),D=require('../src/campaign-data');
function verify(dir,log=console.log){
 const read=file=>JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
 const t=read('evidence/tutorial-results.json'),g=read('evidence/grazer-results.json'),a=read('evidence/arena-results.json'),f=read('levels.json');
 assert.deepEqual(D.levels,f.levels);assert.deepEqual(D.passiveOpponent,f.passiveOpponent);
 const starter={id:'starter',name:'Starter',queen:'queen',classes:[{file:'queen.ant',source:B.starter('queen').replace('.size 200','.size 16000')}]};
 const roster=[starter,D.passiveOpponent,...D.opponents],find=id=>roster.find(c=>c.id===id),counts={solo:0,grazer:0,arena:0};
 function replay(n,id,expected,type){
   const r=P.run(n,find(id));assert.equal(r.faults,0);assert.equal(r.depletion.net,expected.net,n+' '+id+' net');
   if(type==='solo'){
     if(expected.cycles!==undefined)assert.equal(r.cycles,expected.cycles);
     assert.equal(r.teams[0].awake,expected.awake);assert.equal(r.teams[0].energy,expected.energy);
     assert.equal(r.passed,expected.awake>0&&expected.net*2>=expected.initial);
   }else{
     assert.equal(r.cycles,expected.cycles);assert.equal(r.outcome.victoryType,expected.kind);
     assert.equal(r.outcome.winner,type==='grazer'?expected.winner===null?null:expected.winner==='player'?0:1:expected.winner);
     assert.deepEqual(r.teams,expected.teams);
   }
   assert.equal((P.level(n).opponent?32000:16000)+r.depletion.net,r.teams.reduce((x,y)=>x+y.energy,0)+r.actions.fees+r.actions.spawnOverhead);
   assert.equal(r.instructionFees.flatMap(Object.values).reduce((x,y)=>x+y,0),r.actions.fees);
   counts[type]++;log(n,id,type,r.passed?'PASS':'FAIL (expected)');
 }
 for(const row of t.original.filter(x=>x.level<=3))replay(row.level,row.id,row,'solo');
 for(const row of t.refinedMaze.filter(x=>x.strategy==='dense'))replay(6,row.id,row,'solo');
 for(const row of g.filter(x=>x.seat===0))replay(row.level,row.id,row,'grazer');
 for(let n=7;n<=13;n++){
   const l=P.level(n),b=a.roster.findIndex(c=>c.id===l.opponent);
   for(const row of a.results.filter(x=>x.type===l.worldType&&x.seed===l.seed&&x.b===b))replay(n,a.roster[row.a].id,row,'arena');
 }
 assert.deepEqual(counts,{solo:36,grazer:16,arena:42});
 return counts;
}
if(require.main===module){
 if(process.argv.length!==3){console.error('Usage: node tools/verify-campaign.js <extracted calibration directory>');process.exitCode=2;}
 else console.log(JSON.stringify(verify(process.argv[2])));
}
module.exports={verify};
