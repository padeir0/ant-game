'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/config'),A=require('../src/assembler'),B=require('../src/colonies'),W=require('../src/world'),V=require('../src/vm'),{Simulation}=require('../src/engine');
const {FRIEND,ENEMY,OUTSIDE,EMPTY}=C.CONSTANTS;
const source=(name,body,eye=0,size=500)=>({file:name+'.ant',source:'.class '+name+'\n.size '+size+'\n.memory 0\n.eyesight '+eye+'\n'+body+'\n'});
const colony=(name,classes)=>({id:name,name,queen:A.className(classes[0].source),classes});
const passive=source('idle','mov 1 -> r0');
function fixture(left,right,config={}){
 const world=W.createGrid(12,12),s=new Simulation({colonies:[colony('us',left),colony('them',right)],world,config,spawnQueens:false,seed:'visual-fixture'});
 const at=(x,y)=>W.index(world,x,y),add=(team,name,x,y)=>s.addAnt(team,name,at(x,y));
 return {s,world,at,add};
}
test('eyesight is optional, bounded, cubic, and unrelated to immediate touch',()=>{
 const blind=A.compileClass('.class a\n.size 500\n.memory 0\nmov 1 -> r0');
 assert.equal(blind.eyesight,0);
 for(const [r,fee] of [[0,0],[1,20],[2,160],[3,540],[4,1280]]){
  const cls=A.compileClass(source('a','mov 1 -> r0',r).source);
  assert.equal(C.spawnCost(cls,C.DEFAULT)-C.spawnCost(blind,C.DEFAULT),fee);
 }
 for(const r of [-1,1.2,9])assert.throws(()=>A.compileClass(source('a','mov 1 -> r0',r).source),/Eyesight|integer/);
 assert.throws(()=>A.compileClass(source('a','mov 1 -> r0',2).source,C.STAGE15_HISTORICAL),/directive/);
 assert.throws(()=>C.validate({spawn:{eyesightCoeff:-1}}),/eyesightCoeff/);
 assert.throws(()=>A.compileClass(source('a','mov 1 -> r0',2).source,C.validate({sensing:{maxRange:1}})),/Eyesight/);
 assert.equal(C.spawnCost(A.compileClass(source('a','mov 1 -> r0',3).source),C.validate({spawn:{eyesightCoeff:40}}))-C.spawnCost(blind,C.DEFAULT),1080);
 const {s,add,world,at}=fixture([source('touch','mov right-energy -> r1\nmov right-tags -> r2')],[passive]);
 const a=add(0,'touch',2,2);add(1,'idle',3,2);world.energy[at(3,2)]=63;s.advance(2);
 assert.equal(a.registers[1],63);assert.equal(a.registers[2],ENEMY);assert.deepEqual(a.sensing,[]);
});
test('new op arities, empty sentinels, and existing fees are precise',()=>{
 const cls=A.compileClass(source('a','sense -> r0,r1,r2\nrecv -> r3,r4,r5\nsend 43',3).source);
 const a={cls,energy:500,...V.createState(cls)};
 for(const body of ['sense -> r0,r1,r2,r3','recv -> r0','send top, r0','sense -> r0,r0,r2'])assert.throws(()=>A.compileClass(source('a',body,1).source));
 for(const [i,fee] of [[0,1],[1,1]]){
  const d=V.evaluate(a,{x:1,y:1},C.DEFAULT,()=>0);assert.equal(d.fee,fee);V.apply(a,d);
 }
 assert.deepEqual([...a.registers].slice(0,6),[-1,-1,OUTSIDE,-1,-1,EMPTY]);
 assert.equal(V.evaluate(a,{x:1,y:1},C.DEFAULT,()=>0).fee,1);
});
test('eyesight overhead is deducted from parent, not child energy, and included in conservation',()=>{
 const {s,add}=fixture([source('queen','spawn scout,right',0,2000),source('scout','mov 1 -> r0',3,300)],[passive]);
 const q=add(0,'queen',2,2);add(1,'idle',10,10);const cost=C.spawnCost(s.colonies[0].classes.scout,s.config);s.tick();
 const scout=[...s.ants.values()].find(a=>a.cls.name==='scout');assert.ok(scout);
 assert.equal(scout.energy,300);assert.equal(q.energy,2000-cost);assert.equal(s.metrics.spawnOverhead,cost-300-C.DEFAULT.costs.spawn);
 assert.deepEqual(q.sensing,[]);assert.deepEqual(scout.sensing,[]);assert.equal(scout.cls.eyesight,3);
});
test('only successful movement produces events, through walls, relative colony tag and after commit',()=>{
 const {s,add,world,at}=fixture([source('observer','sense -> r0,r1,r2',3),source('friend','move bottom')],[source('foe','move left'),passive]);
 const o=add(0,'observer',4,4);const friend=add(0,'friend',2,2),foe=add(1,'foe',8,4);add(1,'idle',4,2);
 world.blocked[at(6,4)]=1;world.blocked[at(3,3)]=2;world.energy[at(4,4)]=80;
 s.tick();assert.deepEqual([...o.registers].slice(0,3),[-1,-1,OUTSIDE]);
 // Destinations at (2,3) and (7,4) both lie in the square; wall x=6 doesn't block sight.
 assert.deepEqual(o.sensing,[[2,3,FRIEND],[7,4,ENEMY]]);
 assert.deepEqual(friend.sensing,[]);assert.deepEqual(foe.sensing,[]);
 // Stop friend, enemy blocked on next move. Changes to energy/terrain are invisible.
 friend.ip=0;friend.energy=0;world.energy[at(4,4)]=90;world.blocked[at(5,5)]=2;
 s.tick();assert.deepEqual([...o.registers].slice(0,3),[2,3,FRIEND]);assert.deepEqual(o.sensing,[[7,4,ENEMY]]);
 s.tick();assert.deepEqual([...o.registers].slice(0,3),[7,4,ENEMY]);assert.deepEqual(o.sensing,[]);
});
test('observer range uses final committed coordinates, never self or spawn events',()=>{
 const {s,add}=fixture([source('watch','move right',2,1000),source('queen','spawn idle,bottom',3,5000),passive],[source('foe','move left',0,300)]);
 const o=add(0,'watch',2,2),q=add(0,'queen',2,5);add(1,'foe',6,2);
 s.tick();
 // Foe acts first and moves to (5,2); observing ant moves to (3,2).
 assert.deepEqual(o.sensing,[[5,2,ENEMY]]);
 assert.ok([...s.ants.values()].some(a=>a.cls.name==='idle'));
 assert.ok(q.sensing.every(e=>e[0]!==2||e[1]!==6));assert.ok(q.sensing.some(e=>e[0]===3&&e[1]===2&&e[2]===FRIEND));
});
test('broadcast is receiver-range based, public to enemies, separate from movement, and next-cycle readable',()=>{
 const {s,add,world,at}=fixture([source('send','send 123',0),source('near','recv -> r0,r1,r2',2),source('blind','recv -> r0,r1,r2')],[source('far','recv -> r0,r1,r2',4),source('short','recv -> r0,r1,r2',2)],{sensing:{inboxCapacity:1}});
 const tx=add(0,'send',4,4),near=add(0,'near',2,2),blind=add(0,'blind',4,5),far=add(1,'far',8,8),short=add(1,'short',7,4);
 world.blocked[at(6,6)]=1;s.tick();
 for(const a of [near,blind,far,short])assert.deepEqual([...a.registers].slice(0,3),[-1,-1,EMPTY]);
 assert.deepEqual(near.inbox,[[4,4,123]]);assert.deepEqual(far.inbox,[[4,4,123]]);
 assert.deepEqual(blind.inbox,[]);assert.deepEqual(short.inbox,[]);assert.deepEqual(tx.inbox,[]);assert.deepEqual(near.sensing,[]);
 s.tick();assert.deepEqual([...near.registers].slice(0,3),[4,4,123]);assert.deepEqual([...far.registers].slice(0,3),[4,4,123]);
 assert.equal(s.visualStats[0].broadcasts,2);assert.equal(s.visualStats[1].messageReads,1);
});
test('bounded visual queues drop oldest movements and reject new messages on full inbox',()=>{
 const {s,add}=fixture([source('observer','mov 1 -> r0',4),source('tx','send 11')],[source('mover','move left'),source('tx2','send 22')],{sensing:{capacity:2,inboxCapacity:1}});
 const o=add(0,'observer',5,5);add(0,'tx',5,4);add(1,'mover',9,5);add(1,'tx2',5,6);
 s.advance(3);assert.deepEqual(o.sensing,[[7,5,ENEMY],[6,5,ENEMY]]);
 assert.equal(o.inbox.length,1);assert.deepEqual(o.inbox[0],[5,4,11]);
 assert.equal(s.visualStats[0].senseDropped,1);assert.equal(s.visualStats[0].inboxDropped,5);
});
test('new builtins preserve stage 15 originals and only charge eyesight for actual users',()=>{
 const originals=B.stage15Builtins(),current=B.stage16Builtins(),[engineers,watchers]=require('../tools/embed-visual').load();
 assert.deepEqual(current.slice(0,5),originals.slice(0,5));assert.deepEqual(current.slice(5),[engineers,watchers]);
 const e=A.compileColony(engineers).classes;assert.equal(e.worker.eyesight,1);assert.equal(e.builder.eyesight,1);
 for(const n of ['queen','governor','scout','legionary'])assert.equal(e[n].eyesight,0);
 const w=A.compileColony(watchers).classes;assert.ok(w.coordinator.eyesight>=4);assert.ok(w.worker.eyesight>0);
 assert.ok(w.coordinator.code.some(i=>i.op==='sense'));assert.ok(w.coordinator.code.some(i=>i.op==='send'));
 assert.ok(w.worker.code.some(i=>i.op==='recv'));
});
test('a Watchers coordinator actually relays worker food reports to a listening worker',()=>{
 const watchers=B.builtins().find(c=>c.id==='watchers');
 const {s,add}=fixture([...watchers.classes,source('reporter','mov 1 -> r7\nsend 70001\nwait: goto wait if r7')],[passive]);
 const c=add(0,'coordinator',4,4),w=add(0,'worker',2,4);add(0,'reporter',6,4);add(1,'idle',11,11);
 w.energy=600;
 const report=100000+6+128*4;let got=false,routed=false;
 // Capture real message delivery and a route instruction, not a synthetic queue.
 const routeLine=watchers.classes.find(f=>f.file==='worker.ant').source.split('\n').findIndex(l=>l==='watch_route:')+1;
 const endLine=watchers.classes.find(f=>f.file==='worker.ant').source.split('\n').findIndex(l=>l==='watch_route_idle:')+1;
 for(let i=0;i<200&&!s.result;i++){
  s.tick();
  got||=w.inbox.some(e=>e[0]===4&&e[1]===4&&e[2]===report);
  const line=w.cls.code[w.ip].line;routed||=line>routeLine&&line<endLine;
  if(got&&routed)break;
 }
 assert.ok(got,'worker received relayed food coordinates');assert.ok(routed,'worker entered message-driven steering');
 assert.ok(s.visualStats[0].messageReads>0);assert.ok(c.energy>0);assert.equal(s.log.length,0);
});
test('a distant enemy move causes an actual Watchers threat relay',()=>{
 const watchers=B.builtins().find(c=>c.id==='watchers');
 const {s,add}=fixture(watchers.classes,[source('foe','mov 1 -> r7\nmove left\nwait: goto wait if r7')]);
 const c=add(0,'coordinator',4,4),w=add(0,'worker',2,4);add(1,'foe',8,4);
 const report=200000+7+128*4;let got=false;
 for(let i=0;i<150&&!s.result;i++){s.tick();got||=w.inbox.some(e=>e[0]===4&&e[1]===4&&e[2]===report);if(got)break;}
 assert.ok(got,'worker received threat relay beyond its own eyesight');assert.ok(s.visualStats[0].senseReads>0);assert.ok(c.energy>0);assert.equal(s.log.length,0);
});
test('migrated Engineers consume real-coordinate visual requests and preserve priority refueling',()=>{
 const e=B.builtins().find(c=>c.id==='engineers');
 for(const role of ['queen','builder','governor']){
  const {s,add}=fixture(e.classes,[passive]);
  const w=add(0,'worker',3,3),recipient=add(0,role,2,3);add(1,'idle',11,11);
  s.setEnergy(recipient,0);w.energy=850;
  w.inbox.push([2,3,role==='builder'?16384:32768]);
  for(let i=0;i<250&&!s.result&&!recipient.energy;i++)s.tick();
  assert.equal(recipient.energy,350,role);assert.ok(w.energy>250);assert.equal(s.log.length,0);
 }
 // A blind queen broadcasts a request that a range-1 stationary worker receives.
 const {s,add}=fixture(e.classes,[passive]);
 const q=add(0,'queen',3,3),w=add(0,'worker',4,3);add(1,'idle',11,11);
 q.energy=2500;s.setEnergy(w,0);
 for(let i=0;i<120&&!s.result&&!w.inbox.length;i++)s.tick();
 assert.deepEqual(w.inbox[0],[3,3,32768]);assert.equal(q.cls.eyesight,0);
});
test('Watchers benchmark is paired and its final policy replays exactly',()=>{
 const archive=require('../tournament/watchers/benchmark.json'),T=require('../tools/watchers-benchmark');
 assert.equal(archive.results.length,72);assert.deepEqual(archive.entrants,B.stage16Builtins());assert.deepEqual(archive.profile,C.STAGE16_HISTORICAL);
 assert.deepEqual(archive.entrants.at(-1),require('../tools/watchers-colony').create());
 assert.deepEqual(archive.entrants.at(-2),require('../tools/migrate-visual-engineers').create());
 const schedules=new Map();
 for(const r of archive.results){
  const seat=r.a==='watchers'?0:1,opponent=seat?r.a:r.b,key=[opponent,r.type,r.seed].join('|');
  const pair=schedules.get(key)||[];pair.push(seat);schedules.set(key,pair);
  assert.equal(r.faults,0);assert.equal(r.net,r.initial-r.remaining);
  const start=16000,final=r.teams.reduce((t,v)=>t+v.energy,0);
  assert.equal(start+r.net,final+r.metrics.fees+r.metrics.spawnOverhead);
  assert.ok(r.peakCoord[seat]>0);
 }
 assert.equal(schedules.size,36);for(const pair of schedules.values())assert.deepEqual(pair.sort(),[0,1]);
 for(const type of ['desert','maze']){
  const r=archive.results.find(r=>r.type===type),{a,b}=r;
  const lookup=id=>archive.entrants.find(c=>c.id===id);
  assert.deepEqual(T.run(lookup(a),lookup(b),r.type,r.seed,archive.cycles),r);
 }
});
