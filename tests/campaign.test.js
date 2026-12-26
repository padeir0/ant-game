'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const P=require('../src/campaign'),C=require('../src/config'),B=require('../src/colonies'),W=require('../src/world'),D=require('../src/campaign-data');
const root=path.resolve(__dirname,'..'),builtins=B.builtins(),colony=id=>builtins.find(c=>c.id===id);
const hashes=[
 'd7e712aee95c9ca62c4554eb34e0de3139e64791359da6608bbf8dea5ab01ff1',
 '937a9a714bda1dc2232e38a74a2daae1d5141600e0217b44fa0d1461363a5989',
 '0bc9d64a8b10d0f18a85ade633a9f902ff34a95204d22b906a55690ca65a4a1a',
 '1abed82476e8d6d75e8a63d92511b3d200dd36e8040047681d679caab7364f59',
 'fc76b8b0e8c89c9916a2a1ccf52e2dff986c3e263bfd7400ed9cc7beb401edc4',
 'b2b9a26d2a3ace1c9a40741528d42fa9018b94ed3d9127e44c875841c2218bb5',
 '7c1806247e60b24f53022068867072d8a97c96e2c701ca2f2a224703802d3c8b',
 '2d36125b4b9ff3b556fb717d1a418b9647f82eed6f93b04d5cc8b599efc2035d',
 'd30e6023e6de2629b4ae7bbc8bb290ed85ec007b7b369000b53ad10600d0fa20',
 '89dd554ad23f96d40995355b347e271b0551ef1a404bc2ab72d2ae216a938be7',
 '351605806d296b0e9a9c504d66e044dcfd04a045063e67d5a388e066d9ba1e91',
 '9a70ab33b64ced7fe78c2889370f2ff5183a829fecc489331a3df4974c09a3a8',
 'bfd4e4acdb94b3a6eab86b99b0fd377faca8bf8d4c2f535e255b469ebaa51d45'];
test('all thirteen original calibration grids, spawn counts, caps and opponents are exact and isolated',()=>{
 assert.equal(P.TOTAL,13);
 assert.deepEqual(D.opponents,builtins);
 assert.deepEqual(P.level(1).spawnIndices,[119]);
 for(let n=1;n<=13;n++){
   const l=P.describe(n),s=new P.CampaignSimulation(n,P.starter()),solo=[1,2,3,6].includes(n);
   assert.equal(crypto.createHash('sha256').update(JSON.stringify([l.terrain,l.food,l.spawnIndices])).digest('hex'),hashes[n-1]);
   assert.deepEqual(Array.from(s.world.blocked),l.terrain);assert.deepEqual(Array.from(s.world.energy),l.food);
   assert.deepEqual(s.world.queens,l.spawnIndices);
   assert.equal(s.ants.size,solo?1:2);assert.equal(s.stats().teams[1].energy,solo?0:16000);
   assert.equal(s.stats().teams[0].energy,16000);assert.equal(s.config.limits.maxCycles,l.cycles);
   assert.deepEqual(s.config.costs,C.DEFAULT.costs);assert.deepEqual(s.config.spawn,C.DEFAULT.spawn);
   if(!solo){assert.equal(s.definitions[1].id,l.opponent);assert.equal(W.distances(s.world,[l.spawnIndices[0]])[l.spawnIndices[1]],l.initialPath);}
   if(l.worldType==='desert'||l.worldType==='maze')assert.ok(l.terrain.every(t=>t!==1));
   const original=s.snapshot();s.advance(10);s.world.energy.fill(0);s.world.blocked.fill(0);
   assert.deepEqual(new P.CampaignSimulation(n,P.starter()).snapshot(),original);
 }
 const grazer=new P.CampaignSimulation(4,P.starter()).colonies[1].classes.queen;
 assert.ok(grazer.code.every(i=>!['attack','spawn','deposit','build','send','mark'].includes(i.op)));
});
test('solo waits for the cap, accepts exact half, rejects less, extinction and net deposits',()=>{
 const s=new P.CampaignSimulation(1,P.starter());
 s.tick();assert.equal(s.result,null,'absence of opponent cannot grant military victory');
 s.world.energy.fill(0);s.world.energy[0]=7200;s.tick();assert.equal(s.result,null,'half depleted is not an early pass');
 s.cycle=s.config.limits.maxCycles-1;s.tick();assert.equal(s.result.passed,true);
 const bad=new P.CampaignSimulation(1,P.starter());bad.world.energy.fill(0);bad.world.energy[0]=7201;bad.cycle=7999;bad.tick();assert.equal(bad.result.passed,false);
 const dead=new P.CampaignSimulation(1,P.starter());dead.world.energy.fill(0);dead.setEnergy(dead.ants.get(1),0);dead.tick();assert.equal(dead.result.passed,false);assert.equal(dead.cycle,1);
 const deposit=new P.CampaignSimulation(1,P.starter());deposit.world.energy[0]=100;assert.equal(deposit.progress().net,-100);
});
test('duel military precedence, resource wins, ties, and simultaneous inactivity',()=>{
 function attempt(a,b,cap){const s=new P.CampaignSimulation(4,P.starter());s.setEnergy(s.ants.get(1),a);s.setEnergy(s.ants.get(2),b);if(cap)s.cycle=s.config.limits.maxCycles-1;s.tick();return s.result;}
 assert.deepEqual([attempt(1,0,false).passed,attempt(1,0,true).victoryType],[true,'military']);
 assert.equal(attempt(16000,15999,true).victoryType,'resource');assert.equal(attempt(16000,15999,true).passed,true);
 assert.equal(attempt(15999,16000,true).passed,false);assert.equal(attempt(16000,16000,true).passed,false);assert.equal(attempt(0,0,true).passed,false);
 assert.equal(attempt(16000,16000,false),null);
});
test('rejects invalid assembly and starting size; runtime fault ends attempt without a clear',()=>{
 const p=P.starter();p.classes[0].source=p.classes[0].source.replace('16000','16001');assert.throws(()=>new P.CampaignSimulation(1,p),/16000/);
 p.classes[0].source=P.starter().classes[0].source+'nonsense';assert.throws(()=>P.run(1,p),/Unknown instruction/);
 p.classes[0].source=P.starter().classes[0].source+'mov 0 -> r0\ndiv r0, r0 -> r1\n';
 const r=P.run(1,p);assert.equal(r.passed,false);assert.equal(r.faults,1);assert.match(r.outcome.reason,/fault/i);assert.ok(r.log.length);
});
test('progress unlocks one consecutive level, persists editable source and never regresses',()=>{
 const p=P.freshProgress();
 assert.throws(()=>P.select(p,2),/locked/);
 const source=p.colony.classes[0].source+='; retained';
 const report=(level,passed,faults=0)=>({level,passed,faults,outcome:{passed}});
 assert.throws(()=>P.record(p,report(2,true)),/locked/);
 P.record(p,report(1,false));assert.equal(p.completed,0);
 P.record(p,report(1,true,1));assert.equal(p.completed,0);
 for(let i=1;i<=13;i++){P.select(p,i);P.record(p,report(i,true));assert.equal(p.completed,i);}
 P.select(p,1);P.record(p,report(1,false));assert.equal(p.completed,13);
 assert.equal(P.validateProgress(JSON.parse(JSON.stringify(p))).colony.classes[0].source,source);
 assert.throws(()=>P.select(p,14),/locked/);assert.throws(()=>P.validateProgress({...p,completed:14}),/Invalid/);
});
// Selected exact stage-21 evidence rows, one real replay per level (not simulated metrics).
const calibration=[
 [1,'empire',8000,null,null,14400,6308,0,true],
 [2,'empire',12000,null,null,14141,9796,0,true],
 [3,'empire',24000,null,null,5725,443,0,true],
 [4,'empire',11437,0,'military',155500,61817,0,true],
 [5,'empire',4312,0,'military',9933,10237,0,true],
 [6,'empire',32000,null,null,16781,2174,0,true],
 [7,'champion-1',32000,0,'resource',20931,518,258,true],
 [8,'champion-1',32000,0,'resource',677776,20584,19629,true],
 [9,'champion-1',32000,1,'resource',29410,40,8945,false],
 [10,'champion-2',4367,1,'military',6862,0,22362,false],
 [11,'champion-1',32000,1,'resource',18411,82,4376,false],
 [12,'champion-1',10368,1,'military',465214,0,197454,false],
 [13,'champion-1',32000,1,'resource',18764,479,483,false]];
for(const [n,id,cycles,winner,kind,net,energy,enemy,passed] of calibration)test('reproduce calibration level '+n,()=>{
 const r=P.run(n,colony(id));
 assert.deepEqual([r.cycles,r.outcome.winner,r.outcome.victoryType,r.depletion.net,r.teams[0].energy,r.teams[1].energy,r.passed],[cycles,winner,kind,net,energy,enemy,passed]);
 assert.equal(r.faults,0);
 assert.equal((P.level(n).opponent?32000:16000)+net,energy+enemy+r.actions.fees+r.actions.spawnOverhead);
 assert.equal(r.instructionFees.flatMap(Object.values).reduce((a,b)=>a+b,0),r.actions.fees);
});
test('CLI trials are read-only; official submit carries source, enforces locks, and matches evaluator',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ant-campaign-test-'));
 try{
   const file=path.join(tmp,'progress.json'),manifest=path.join(root,'tournament/competitive/colonies/empire/colony.json');
   const cli=(...args)=>{const p=spawnSync(process.execPath,[path.join(root,'tools/campaign.js'),...args,'--json'],{cwd:tmp,encoding:'utf8',maxBuffer:4e6});return {status:p.status,data:JSON.parse(p.stdout)};};
   const run=cli('run','--level=1','--colony='+manifest,'--timeline=2000','--progress='+file);
   assert.equal(run.status,0);assert.deepEqual(run.data,P.run(1,colony('empire'),2000));assert.equal(fs.existsSync(file),false);
   assert.equal(cli('submit','--level=3','--colony='+manifest,'--progress='+file).status,2);assert.equal(fs.existsSync(file),false);
   const submit=cli('submit','--level=1','--colony='+manifest,'--progress='+file);assert.equal(submit.status,0);
   assert.deepEqual(submit.data.progress,{completed:1,level:2,complete:false});
   const saved=fs.readFileSync(file,'utf8');assert.equal(JSON.parse(saved).colony.id,'empire');
   assert.equal(cli('run','--level=2','--progress='+file).status,0);assert.equal(fs.readFileSync(file,'utf8'),saved);
   const broken=path.join(tmp,'bad.json');const p=P.starter();p.classes[0].source=p.classes[0].source.replace('16000','20000');fs.writeFileSync(broken,JSON.stringify(p));
   assert.equal(cli('submit','--level=2','--colony='+broken,'--progress='+file).status,2);assert.equal(fs.readFileSync(file,'utf8'),saved);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
