'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../src/config'),A=require('../src/assembler'),B=require('../src/colonies'),W=require('../src/world'),{Simulation}=require('../src/engine'),G=require('../tools/engineers-colony');
const engineers=B.preSoloBuiltins().find(c=>c.id==='engineers'),P=G.PARAMS;
const enemy={id:'passive',name:'Passive',queen:'queen',classes:[{file:'queen.ant',source:'.class queen\n.size 10000\n.memory 0\nmove here\n'}]};
const payload=(role,x,y)=>(role==='builder'?P.builderMessage:P.broodMessage)+x+128*y;
function fixture(){
 const w=W.createGrid(8,8),s=new Simulation({colonies:[engineers,enemy],config:C.STAGE15_HISTORICAL,world:w,spawnQueens:false,seed:'engineers-test'});
 const at=(x,y)=>W.index(w,x,y),add=(role,x,y,team=0)=>s.addAnt(team,role,at(x,y));return {s,w,at,add};
}
function until(s,p,n=400){for(let i=0;i<n&&!p()&&!s.result;i++)s.tick();assert.ok(p(),'Expected policy event within '+n+' cycles');assert.equal(s.log.length,0);}
test('archived sixth colony exactly matches generated and exported six-class policies',()=>{
 assert.equal(B.builtins().length,7);assert.equal(B.terrainBuiltins().length,5);assert.equal(B.archivedBuiltins().length,5);
 assert.deepEqual(engineers,G.create());const {classes}=A.compileColony(engineers,C.STAGE15_HISTORICAL);
 assert.deepEqual(Object.keys(classes),['queen','worker','scout','legionary','builder','governor']);
 assert.ok(classes.builder.size>=C.DEFAULT.build.minSize);assert.ok(classes.builder.memory>0);
 assert.equal(classes.builder.code.filter(x=>x.op==='build').length,2);
 for(const f of engineers.classes)assert.equal(fs.readFileSync(path.resolve(__dirname,'../tournament/engineers/colonies',f.file),'utf8'),f.source);
 for(const [name,cost] of Object.entries(engineers.origin.costs))assert.equal(C.spawnCost(classes[name],C.STAGE15_HISTORICAL),cost);
 const empire=B.terrainBuiltins().find(x=>x.id==='empire');
 for(const name of ['scout','legionary'])assert.equal(engineers.classes.find(x=>x.file===name+'.ant').source,empire.classes.find(x=>x.file===name+'.ant').source);
});
test('builder follows its remembered bearing and opens a sand path into a side pocket',()=>{
 const {s,w,at,add}=fixture(),b=add('builder',3,3);add('queen',7,7,1);
 b.memory[P.builderHistory]=C.DIR.right+1;w.blocked[at(4,3)]=2;
 until(s,()=>s.metrics.builds===1);assert.equal(w.blocked[at(4,3)],0);
 assert.equal(w.blocked[at(3,4)],2);assert.equal(w.blocked[at(2,3)],0);
 until(s,()=>b.tile===at(4,3),5);assert.equal(w.occupied[at(4,3)],b.id);
});
test('builder places a defensive wall in a hostile flank, does not bury an energy deposit',()=>{
 const {s,w,at,add}=fixture();add('builder',3,3);add('queen',3,2,1);
 w.blocked[at(3,4)]=2;w.energy[at(2,2)]=80;
 until(s,()=>s.metrics.builds===1);assert.equal(w.blocked[at(3,4)],0);
 assert.equal(w.blocked[at(4,2)],2);assert.equal(w.blocked[at(2,2)],0);assert.equal(w.energy[at(2,2)],80);
});
test('builder uses a nearby brood request to move sand outward from the queen and not cover food',()=>{
 const {s,w,at,add}=fixture();const b=add('builder',3,3),q=add('queen',2,3);add('queen',7,7,1);s.setEnergy(q,0);
 b.inbox.push(payload('queen',2,3));w.blocked[at(2,4)]=2;w.energy[at(4,2)]=75;
 until(s,()=>s.metrics.builds===1);assert.equal(w.blocked[at(2,4)],0);
 assert.equal(w.blocked[at(4,4)],2);assert.equal(w.blocked[at(4,2)],0);assert.equal(w.energy[at(4,2)],75);
 assert.equal(w.occupied[at(2,3)],q.id);
});
test('builder low energy reserve prevents construction even when sand interrupts heading',()=>{
 const {s,w,at,add}=fixture(),b=add('builder',3,3);add('queen',7,7,1);b.energy=800;b.memory[P.builderHistory]=C.DIR.right+1;
 w.blocked[at(4,3)]=2;s.advance(130);assert.equal(s.metrics.builds,0);assert.equal(w.blocked[at(4,3)],2);assert.equal(s.log.length,0);
});
test('worker prioritizes a queen or builder request at a verified adjacent tile and retains a reserve',()=>{
 for(const role of ['queen','builder','governor']){
  const {s,add}=fixture(),worker=add('worker',3,3),recipient=add(role,2,3);add('queen',7,7,1);
  s.setEnergy(recipient,0);worker.energy=850;worker.inbox.push(payload(role,2,3));
  until(s,()=>recipient.energy>0);assert.equal(recipient.energy,P.aidAmount);
  assert.ok(worker.energy>250);assert.equal(s.metrics.transferred,P.aidAmount);
 }
});
test('worker drops a stale, malformed or hostile-coordinate request without donating there',()=>{
 for(const message of [payload('queen',4,3),payload('builder',6,6),payload('queen',4,3)+.25]){
  const {s,w,at,add}=fixture(),worker=add('worker',3,3);add('queen',4,3,1);worker.energy=850;worker.inbox.push(message);
  s.advance(95);assert.equal(s.metrics.transferred,0);assert.equal(w.energy[at(4,3)],0);assert.equal(s.log.length,0);
 }
});
test('hungry queen, governor and builder really emit their locally encoded refuel requests',()=>{
 for(const role of ['queen','governor','builder']){
  const {s,add}=fixture(),sender=add(role,3,3),receiver=add('worker',4,3);add('queen',7,7,1);
  sender.energy={queen:4000,governor:2500,builder:1400}[role];s.setEnergy(receiver,0);
  if(role==='governor')sender.memory[16]=1;
  until(s,()=>receiver.inbox.includes(payload(role,3,3)),100);assert.equal(receiver.energy,0);
 }
});
test('brood buys an affordable builder near sand, otherwise chooses a cheaper scout',()=>{
 for(const role of ['queen','governor'])for(const sand of [false,true]){
  const {s,w,at,add}=fixture(),q=add(role,3,3);add('queen',7,7,1);
  q.memory[14]=2;if(role==='governor')q.memory[16]=1;
  if(sand)w.blocked[at(2,3)]=2;
  until(s,()=>s.metrics.spawns>0,250);
  assert.ok([...s.ants.values()].some(a=>a.team===0&&a.id!==q.id&&a.cls.name===(sand?'builder':'scout')));
 }
});
test('pilot and final archives cover all five mirrored opponents and attribute construction and aid',()=>{
 const R=require('../tools/engineers-benchmark'),pilot=require('../tournament/engineers/pilot.json'),final=require('../tournament/engineers/benchmark.json');
 assert.deepEqual(final.entrants,B.preSoloBuiltins());assert.equal(final.mapsPerType,2);assert.equal(pilot.mapsPerType,1);
 for(const archive of [pilot,final]){
  const lookup=Object.fromEntries(archive.entrants.map(c=>[c.id,c]));
  assert.deepEqual(archive.entrants.slice(0,5),B.terrainBuiltins());
  for(const [type,r] of Object.entries(archive.arenas)){
   assert.deepEqual(r.config,C.withHistoricalMap(type));assert.equal(r.matches.length,10*archive.mapsPerType);
   assert.equal(new Set(r.matches.map(m=>[m.seed,m.a,m.b].join(':'))).size,r.matches.length);
   assert.deepEqual(r.summary,R.summarize(r.matches));
   for(const m of r.matches){
    assert.ok(m.cycles<=24000);assert.equal(m.metrics.buildAttempts,m.engineers.attempts.passage+m.engineers.attempts.wall);
    assert.equal(m.metrics.builds,m.engineers.successes.passage+m.engineers.successes.wall);
    assert.ok(Object.values(m.engineers.priorityAid).reduce((a,b)=>a+b,0)<=m.metrics.transferred);
    if(m.winner!==null)assert.equal(m.teams[+(m.winner===m.a)].awake,0);
   }
   if(archive===final){
    const m=r.matches[0];assert.deepEqual(R.run(lookup[m.a],lookup[m.b],m.seed,r.config),m);
    // Compare the observer's recorded result to the original production engine.
    const {engineers:observed,...result}=m;
    assert.deepEqual(require('../tools/tournament').runOne(lookup[m.a],lookup[m.b],m.seed,r.config),result);
   }
  }
 }
 assert.ok(final.arenas['rich-cave'].summary.successes.wall>0);
 assert.ok(final.arenas['rich-cave'].summary.priorityAid.queen>0);
 assert.ok(final.arenas['rich-cave'].summary.priorityAid.builder>0);
});
