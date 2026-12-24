#!/usr/bin/env node
'use strict';
// Deterministic restartable hill climbing of generated ant policies.
// No engine, arena, victory-rule or opponent changes during search.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const C=require('../src/config.js'),X=require('./optimization-parameters.js'),R=require('./selection-runner.js');
const ROOT=path.resolve(__dirname,'..');
const champions=require('../tournament/selection/champions.json');
const old=[require('../tournament/tuned/generation-1.json'),require('../tournament/tuned/generation-2.json')].flatMap(r=>r.entrants);
const guided=[1,2,3,4].flatMap(n=>require('../tournament/selection/generation-'+n+'.json').entrants);
const all=[...old,...guided],lookup=new Map(all.map(c=>[c.id,c]));
const TRAIN=['s4-01','s4-07','s4-02','s3-09','s4-11','g2-13'];
const HOLD=['g2-14','g2-09','s1-03','s2-08','s3-16','s4-16'];
const config=C.validate(C.HISTORICAL),FIELDS=['points','wins','energyDiff','meanEnergyDiff','activeDiff','populationDiff'];
const files=['src/engine.js','src/world.js','src/assembler.js','src/vm.js','src/config.js','tools/selection-strategy.js','tools/optimization-parameters.js','tools/selection-runner.js','tools/optimize-champions.js'];
const version=()=>X.hash(files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')));
function fitness(candidate,matches){
 const out={played:matches.length,wins:0,draws:0,losses:0,points:0,energyDiff:0,meanEnergyDiff:0,activeDiff:0,populationDiff:0};
 for(const m of matches){
  const i=m.a===candidate.id?0:m.b===candidate.id?1:-1;if(i<0)throw Error('Wrong candidate in match');
  const j=1-i,t=m.teams[i],o=m.teams[j];
  if(m.winner===candidate.id){out.wins++;out.points+=3;}else if(m.winner===null){out.draws++;out.points++;}else out.losses++;
  out.energyDiff+=t.energy-o.energy;out.meanEnergyDiff+=m.meanEnergy[i]-m.meanEnergy[j];out.activeDiff+=t.awake-o.awake;out.populationDiff+=t.count-o.count;
 }
 return out;
}
// Positive if a is strictly better; equality is not an improvement. No ID
// tie-break here, because names/hashes are not evidence of fitness.
function compare(a,b,objective='points'){
 const fields=objective==='wins'?['wins','points',...FIELDS.slice(2)]:FIELDS;
 for(const k of fields){const d=a[k]-b[k];if(d)return Math.sign(d);}
 return 0;
}
function jobs(candidates,opponents,maps,seed,phase){
 return candidates.flatMap(c=>opponents.flatMap(o=>Array.from({length:maps},(_,k)=>{
  // Common random numbers: candidate ID, root and search iteration are omitted.
  const s=seed+'|'+phase+'|opponent-'+o.id+'|map-'+k;
  return [{a:c.id,b:o.id,seed:s},{a:o.id,b:c.id,seed:s}];
 }).flat()));
}
function compact(m){const {actions,samples,...rest}=m;return rest;}
async function evaluate(candidates,opponents,maps,seed,phase,workers,progress=()=>{}){
 if(!candidates.length||!maps)return [];
 const schedule=jobs(candidates,opponents,maps,seed,phase);
 const matches=await R.execute([...candidates,...opponents],schedule,workers,progress);
 const n=opponents.length*maps*2;
 return candidates.map((c,i)=>{const m=matches.slice(i*n,(i+1)*n).map(compact);return {candidate:c,fitness:fitness(c,m),matches:m};});
}
// A pure one-neighborhood decision, shared with tests. "complete" means
// every admissible, distinct neighbor has an actual comparable score.
function decide(base,neighbors,records,objective='points'){
 let best=null,checked=0;
 for(const c of neighbors){const r=records[c.key];if(!r)continue;checked++;if(compare(r.fitness,base.fitness,objective)>0&&(!best||compare(r.fitness,best.fitness,objective)>0))best=r;}
 return {best,checked,total:neighbors.length,complete:checked===neighbors.length};
}
function atomic(file,value){const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2)+'\n');fs.renameSync(tmp,file);}
function panel(ids){if(ids==='all')return all;if(ids==='original')return old;const result=ids.split(',').map(x=>{const c=lookup.get(x.trim());if(!c)throw Error('Unknown opponent '+x);return c;});if(!result.length||new Set(result.map(c=>c.id)).size!==result.length)throw Error('Panel must contain distinct opponents');return result;}
function argumentsFor(argv){
 const opts={champion:'all',out:'tournament/optimization/run',workers:Math.min(os.availableParallelism?.()||os.cpus().length,8),maps:2,holdoutMaps:2,seed:'ant-local-search-v1',panel:TRAIN.join(','),holdoutPanel:HOLD.join(','),budget:0,batch:6,objective:'points',neighborhood:'both'};
 const names={'holdout-maps':'holdoutMaps','holdout-panel':'holdoutPanel'};
 for(const a of argv){const m=/^--([^=]+)=(.*)$/.exec(a);if(!m)throw Error('Use --name=value; run --help for options');const key=names[m[1]]||m[1];if(!Object.hasOwn(opts,key))throw Error('Unknown option '+m[1]);opts[key]=typeof opts[key]==='number'?Number(m[2]):m[2];}
 for(const k of ['workers','maps','holdoutMaps','budget','batch'])if(!Number.isSafeInteger(opts[k])||opts[k]<(k==='holdoutMaps'||k==='budget'?0:1))throw Error('Invalid '+k);
 if(!['all','1','2','3'].includes(opts.champion)||!['points','wins'].includes(opts.objective)||!['both','fine','coarse'].includes(opts.neighborhood))throw Error('Invalid champion/objective/neighborhood');
 if(!opts.seed||!opts.out)throw Error('Empty seed/output');
 return opts;
}
function existingState(file,meta,start){
 if(!fs.existsSync(file))return {schema:2,meta,initial:start.key,current:start.key,currentGenes:start.genes,records:{},steps:[],status:'new'};
 const s=JSON.parse(fs.readFileSync(file,'utf8'));
 if(s.schema!==2||X.hash(s.meta)!==X.hash(meta)||s.initial!==start.key)throw Error('Checkpoint configuration/code mismatch: choose a new --out directory. Do not mix incomparable scores.');
 return s;
}
async function optimize(root,index,opts,opponents,holdout,out){
 const start=X.build(root.origin.genes);
 if(!start||X.hash(start.classes)!==X.hash(root.classes))throw Error('Starting program cannot be reproduced');
 const meta={root:root.origin.id,code:version(),config,objective:opts.objective,neighborhood:opts.neighborhood,seed:opts.seed,maps:opts.maps,holdoutMaps:opts.holdoutMaps,opponents:opponents.map(c=>({id:c.id,hash:X.hash(c.classes)})),holdout:holdout.map(c=>({id:c.id,hash:X.hash(c.classes)}))};
 const file=path.join(out,'champion-'+index+'-state.json'),s=existingState(file,meta,start);
 const save=()=>atomic(file,s);
 let used=0;const remaining=()=>opts.budget?Math.max(0,opts.budget-used):Infinity;
 const progress=(done,total)=>{if(done===total||done%100===0)console.log(root.origin.id+' '+done+'/'+total+' matches');};
 async function score(batch){
  if(!batch.length)return;
  const results=await evaluate(batch,opponents,opts.maps,opts.seed,'training',opts.workers,progress);
  for(const r of results)s.records[r.candidate.key]=r;
  used+=results.length;console.log(root.origin.id+' evaluated '+used+' candidates this invocation, '+Object.keys(s.records).length+' cached');save();
 }
 if(!s.records[start.key])await score([start]);
 // Each accepted move improves the same finite fitness function; a full
 // no-improvement audit is the only condition called a local maximum.
 while(true){
  const current=X.build(s.currentGenes);if(!current||current.key!==s.current)throw Error('Checkpoint current policy mismatch');
  const base=s.records[s.current],near=X.neighbors(current,opts.neighborhood),d=decide(base,near,s.records,opts.objective);
  s.audit={base:s.current,checked:d.checked,total:d.total,neighbors:near.map(c=>({key:c.key,change:c.change})),complete:d.complete};
  if(d.best){
   const candidate=near.find(c=>c.key===d.best.candidate.key);
   s.steps.push({from:s.current,to:candidate.key,change:candidate.change,genes:candidate.genes,fromFitness:base.fitness,toFitness:d.best.fitness,checked:d.checked,total:d.total});
   s.current=candidate.key;s.currentGenes=candidate.genes;s.status='improving';save();
   console.log(root.origin.id+' improved '+candidate.change.parameter+' '+candidate.change.from+' -> '+candidate.change.to+'; '+d.best.fitness.wins+'W '+d.best.fitness.draws+'D '+d.best.fitness.losses+'L; energy Δ '+Math.round(d.best.fitness.energyDiff));
   continue;
  }
  if(d.complete){s.status='local-maximum';save();break;}
  if(remaining()===0){s.status='budget-exhausted';save();break;}
  const missing=near.filter(c=>!s.records[c.key]).slice(0,Math.min(opts.batch,remaining()));
  s.status='searching';save();await score(missing);
 }
 const best={...s.records[s.current],candidate:X.build(s.currentGenes)},baseline={...s.records[s.initial],candidate:start};
 // Holdout never affects the training search. Keep baseline and final scores
 // on separate seeds and unseen opponents (unless custom panels overlap).
 if(opts.holdoutMaps&&holdout.length){
  s.holdout??={};
  const candidates=[baseline.candidate,best.candidate].filter((c,i,a)=>a.findIndex(x=>x.key===c.key)===i&&!s.holdout[c.key]);
  for(const r of await evaluate(candidates,holdout,opts.holdoutMaps,opts.seed,'holdout',opts.workers,progress))s.holdout[r.candidate.key]=r;
  save();
 }
 const publicColony={id:'champion-'+index,name:root.name+' [Tuned]',description:'Automatically tuned local policy ('+s.status+').',queen:best.candidate.queen,classes:best.candidate.classes,origin:{...root.origin,genes:best.candidate.genes,optimization:{status:s.status,key:best.candidate.key,parentProgram:root.origin.id}}};
 const result={root:root.origin.id,name:root.name,status:s.status,localMaximum:s.status==='local-maximum',evaluations:Object.keys(s.records).length,trainingMatches:Object.values(s.records).reduce((n,r)=>n+r.matches.length,0),steps:s.steps.length,neighborhood:{checked:s.audit.checked,total:s.audit.total,mode:opts.neighborhood},baseline:{genes:baseline.candidate.genes,fitness:baseline.fitness},best:{genes:best.candidate.genes,fitness:best.fitness,spawnCost:best.candidate.spawnCost,hatchThreshold:best.candidate.hatchThreshold,instructions:best.candidate.instructions},holdout:s.holdout?{baseline:s.holdout[baseline.candidate.key]?.fitness,best:s.holdout[best.candidate.key]?.fitness}:null,colony:publicColony};
 atomic(path.join(out,'champion-'+index+'-result.json'),result);
 console.log(root.origin.id+' '+s.status+' ('+s.audit.checked+'/'+s.audit.total+' neighbors audited, '+s.steps.length+' improvements)');return result;
}
async function main(){
 if(process.argv.includes('--help')){console.log('node tools/optimize-champions.js [--champion=all|1|2|3] [--out=tournament/optimization/run] [--workers=8] [--maps=2] [--holdout-maps=2] [--panel=all|original|comma-separated-ids] [--holdout-panel=comma-separated-ids] [--seed=ant-local-search-v1] [--objective=points|wins] [--neighborhood=both|coarse|fine] [--budget=0] [--batch=6]\nBudget is new training candidate evaluations PER CHAMPION PER INVOCATION; zero=unlimited. Reuse output/options to resume, change budget/workers/batch freely. No defaults are replaced.');return;}
 const opts=argumentsFor(process.argv.slice(2)),out=path.resolve(ROOT,opts.out),opponents=panel(opts.panel),holdout=opts.holdoutMaps?panel(opts.holdoutPanel):[];
 fs.mkdirSync(out,{recursive:true});
 const roots=opts.champion==='all'?[1,2,3]:[Number(opts.champion)],results=[];
 for(const i of roots)results.push(await optimize(champions[i-1],i,opts,opponents,holdout,out));
 atomic(path.join(out,'summary.json'),{objectives:opts.objective,neighborhood:opts.neighborhood,maps:opts.maps,panel:opponents.map(c=>c.id),holdoutPanel:holdout.map(c=>c.id),results});
 // A single-root continuation never silently exposes a stale combined export.
 if(roots.length===3)atomic(path.join(out,'champions.json'),results.map(r=>r.colony));
 else if(fs.existsSync(path.join(out,'champions.json')))console.log('Combined champions.json not refreshed; use individual result or rerun --champion=all.');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exit(1);});
module.exports={fitness,compare,jobs,decide,evaluate,argumentsFor,optimize};
