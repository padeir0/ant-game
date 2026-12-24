'use strict';
// Domain of local search: all fields used by the generated worker/queen
// policies, not game rules, memory cells unused by these controllers or VM
// representation constants. New optional settings preserve historical bytecode.
const crypto=require('node:crypto'),C=require('../src/config.js'),A=require('../src/assembler.js'),S=require('./selection-strategy.js');
const numeric=(min,max,fine,coarse,description,active=()=>true)=>({kind:'number',min,max,fine,coarse,description,active});
const bool=(description,active=()=>true)=>({kind:'boolean',description,active});
const bearing=description=>({kind:'bearing',min:0,max:7,description,active:()=>true});
const P={
 // Worker: body size is energy capacity; code size is computed, not a free variable.
 size:numeric(100,7000,50,400,'Worker body/starting energy/capacity'),
 harvest:numeric(1,6,1,2,'Harvest instructions per noncombat loop'),
 threat:numeric(0,8,1,2,'Number of adjacent enemy checks'),
 hits:numeric(1,5,1,2,'Guarded attack attempts per detection',g=>g.threat>0),
 attackFirst:bool('Scan enemies before harvesting',g=>g.threat>0),
 drain:numeric(0,4900,25,250,'Energy cached under self before attack',g=>g.threat>0),
 drainTrigger:numeric(.25,.95,.025,.1,'Fraction of body required to cache',g=>g.threat>0&&g.drain>0),
 food:numeric(0,8,1,2,'Adjacent resource checks'),
 foodMin:numeric(0,1400,5,40,'Minimum nearby food energy',g=>g.food>0),
 stay:bool('Remain on food until fill threshold'),
 fill:numeric(.25,1,.025,.1,'Fill/donation threshold fraction',g=>g.stay||g.share>0),
 burst:numeric(1,8,1,2,'Maximum random-bearing movement burst'),
 burstHarvest:numeric(0,4,1,2,'Harvest count between burst steps',g=>g.burst>1),
 burstStop:bool('Stop burst after seeing food beneath ant',g=>g.burst>1),
 randomHere:bool('Include HERE in random movement'),
 rotation:bearing('Initial direction of worker scan order'),
 reverse:bool('Reverse worker scan order'),
 pursuit:numeric(0,6,1,2,'FIFO sensing events consumed during a move attempt'),
 share:numeric(0,4900,25,200,'Local donation amount'),
 shareChecks:numeric(1,8,1,2,'Adjacent friend checks for donation',g=>g.share>0),
 // Queen remains 8000 to match the tournament's fixed initial resource budget.
 queenHarvest:numeric(1,6,1,2,'Queen harvests per loop'),
 reserve:numeric(0,7800,50,500,'Queen hatch threshold margin above actual spawn cost'),
 qThreat:numeric(0,8,1,2,'Queen adjacent enemy checks'),
 qHits:numeric(1,5,1,2,'Queen guarded attack attempts',g=>g.qThreat>0),
 qDrain:numeric(0,5600,100,500,'Queen attack cache',g=>g.qThreat>0),
 qDrainTrigger:numeric(.25,.95,.025,.1,'Queen attack cache trigger fraction',g=>g.qThreat>0&&g.qDrain>0),
 qFood:numeric(0,8,1,2,'Queen adjacent food checks'),
 qFoodMin:numeric(0,1400,5,40,'Queen nearby food threshold',g=>g.qFood>0),
 qStay:bool('Queen remains on food if below hatch threshold'),
 qMobile:bool('Seek new tile after a birth attempt'),
 qBurst:numeric(1,8,1,2,'Queen fallback movement burst'),
 qBurstHarvest:numeric(0,4,1,2,'Queen harvest count between burst steps',g=>g.qBurst>1),
 qBurstStop:bool('Queen interrupts burst upon encountering food',g=>g.qBurst>1),
 qRandomHere:bool('Include HERE in queen random movement'),
 qRotation:bearing('Initial orientation of queen scan order'),
 qReverse:bool('Reverse queen scan order'),
 birthChecks:numeric(0,8,1,2,'Prechecked birth directions; 0=random spawn'),
 birthHere:bool('Include HERE in random birth only',g=>g.birthChecks===0)
};
const defaults={drainTrigger:.75,qDrain:0,qDrainTrigger:.75,pursuit:0,share:0,shareChecks:2,burst:1,qBurst:1,burstHarvest:1,qBurstHarvest:1,burstStop:true,qBurstStop:true,randomHere:true,qRandomHere:true,birthHere:true};
function normalize(g){
 const x={...defaults,...g,qRotation:g.qRotation??g.rotation,qReverse:g.qReverse??g.reverse};
 return Object.fromEntries(Object.keys(P).map(k=>{if(x[k]===undefined)throw Error('Missing gene '+k);return [k,x[k]];}));
}
function hash(value){return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');}
function build(genes){
 const g=normalize(genes);
 for(const [k,p] of Object.entries(P)){
  const v=g[k];
  if(p.kind==='boolean'){if(typeof v!=='boolean')return null;}
  else if(!Number.isFinite(v)||v<p.min||v>p.max||(Number.isInteger(p.min)&&Number.isInteger(p.max)&&!Number.isInteger(v)))return null;
 }
 // Reject wasteful over-cap deposits, or caches that can send the ant into coma
 // even before an attack. Inactive values are harmless when their feature is off.
 const safe=(amount,body,trigger)=>amount<=Math.floor(C.HISTORICAL.transfer.deposit*body)&&amount<=Math.floor(body*trigger)-10;
 if(g.threat&&g.drain&&!safe(g.drain,g.size,g.drainTrigger))return null;
 if(g.qThreat&&g.qDrain&&!safe(g.qDrain,8000,g.qDrainTrigger))return null;
 if(g.share&&(g.share>Math.floor(C.HISTORICAL.transfer.deposit*g.size)||g.share>Math.floor(g.size*g.fill)-10))return null;
 let worker,queen,compiled;
 try{worker=S.worker(g);queen=S.queen(g,worker);compiled=A.compileColony({queen:'queen',classes:[{file:'queen.ant',source:queen},{file:'worker.ant',source:worker}]},C.HISTORICAL);}
 catch(e){if(e instanceof A.AssemblyError)return null;throw e;}
 const spawnCost=C.spawnCost(compiled.classes.worker,C.HISTORICAL),hatchThreshold=spawnCost+g.reserve;
 // Hatch threshold above initial capacity would create an intentionally sterile queen.
 if(hatchThreshold>8000)return null;
 const classes=[{file:'queen.ant',source:queen},{file:'worker.ant',source:worker}],key=hash(classes);
 return {key,id:'opt-'+key,name:'Candidate '+key.slice(0,10),queen:'queen',classes,genes:g,spawnCost,hatchThreshold,instructions:{queen:compiled.classes.queen.code.length,worker:compiled.classes.worker.code.length}};
}
function values(k,g,mode='both'){
 const p=P[k],v=g[k];if(!p.active(g))return [];
 if(p.kind==='boolean')return [!v];
 if(p.kind==='bearing')return Array.from({length:8},(_,i)=>i).filter(x=>x!==v);
 const steps=mode==='fine'?[p.fine]:mode==='coarse'?[p.coarse]:[p.fine,p.coarse];
 // Clamp at boundaries; include exact on/off zero even when the current cache
 // amount is not a multiple of the search step.
 const candidates=steps.flatMap(s=>[-s,s].map(d=>Math.max(p.min,Math.min(p.max,Math.round((v+d)*1000)/1000))));
 if(['drain','qDrain','share','pursuit','birthChecks','food','qFood','threat','qThreat'].includes(k)&&v!==0)candidates.push(0);
 return [...new Set(candidates)].filter(x=>x!==v);
}
function neighbors(base,mode='both'){
 const found=new Map;
 for(const k of Object.keys(P))for(const val of values(k,base.genes,mode)){
  const c=build({...base.genes,[k]:val});if(c&&c.key!==base.key&&!found.has(c.key))found.set(c.key,{...c,change:{parameter:k,from:base.genes[k],to:val}});
 }
 return [...found.values()];
}
module.exports={P,normalize,build,values,neighbors,hash};
