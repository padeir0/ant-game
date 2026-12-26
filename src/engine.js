(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./config.js'):root.AntGame.Config,node?require('./assembler.js'):root.AntGame.Assembler,
   node?require('./world.js'):root.AntGame.World,node?require('./vm.js'):root.AntGame.VM);
 if(node)module.exports=api;else root.AntGame.Engine=api;
})(globalThis,function(C,A,W,V){
 'use strict';
 const compare=(a,b)=>a.size-b.size||b.birth-a.birth||a.id-b.id;
 class Simulation{
   constructor({colonies,config={},seed='ant-game',world=null,spawnQueens=true}){
     if(!Array.isArray(colonies)||colonies.length!==2)throw Error('Select exactly two colonies');
     this.config=C.validate(config);this.legacy=C.isLegacy(this.config);this.visual=C.isVisual(this.config);
     this.colonies=Object.freeze(colonies.map(c=>A.compileColony(c,this.config)));
     this.seed=String(seed);this.world=world||W.generate(this.config,this.seed);
     this.ants=new Map();this.nextId=1;this.cycle=0;this.result=null;this.log=[];
     this.metrics={spawns:0,kills:0,moves:0,harvested:0,transferred:0,stolen:0,fees:0,spawnOverhead:0};
     this.instructionFees=[0,1].map(()=>Object.fromEntries(C.opNames(this.config).map(op=>[op,0])));
     this.activeMarks=new Set();
     if(this.visual)this.visualStats=[0,1].map(()=>({movesSeen:0,broadcasts:0,messagesReceived:0,senseReads:0,messageReads:0,senseDropped:0,inboxDropped:0}));
     if(!this.legacy){
       Object.assign(this.metrics,{buildAttempts:0,builds:0});
       for(let i=0;i<this.world.marks.length;i++)if(this.world.marks[i]!==C.EMPTY)this.activeMarks.add(i);
     }
     if(spawnQueens){
       if(!W.validPlacements(this.world,this.world.queens,this.config.world.resourceDistance,this.config.world.queenDistance))throw Error('Invalid initial queen placement');
       for(let team=0;team<2;team++){
         if(!this.addAnt(team,this.colonies[team].queen,this.world.queens[team],0))throw Error('Cannot place queen');
       }
     }
   }
   addAnt(team,className,tile,birth=this.cycle){
     const w=this.world, cls=this.colonies[team]?.classes[className];
     if(!cls||!Number.isInteger(tile)||tile<0||tile>=w.blocked.length||w.blocked[tile]||w.occupied[tile]!==-1||this.ants.size>=this.config.limits.maxAnts)return null;
     const ant={id:this.nextId++,team,cls,size:cls.size,energy:cls.size,tile,birth,lastDir:4,...V.createState(cls)};
     this.ants.set(ant.id,ant);w.occupied[tile]=ant.id;return ant;
   }
   setEnergy(ant,value){
     if(!Number.isSafeInteger(value)||value<0||value>ant.size)throw Error('Internal energy invariant violated');
     ant.energy=value;if(value===0)ant.ip=0;
   }
   removeAnt(ant){this.world.occupied[ant.tile]=-1;this.ants.delete(ant.id);this.metrics.kills++;}
   note(text){
     this.log.push({cycle:this.cycle,message:text});if(this.log.length>120)this.log.shift();
   }
   observe(ant){
     const w=this.world,[x,y]=W.coords(w,ant.tile), radius=this.config.sensing.radius, visible=new Map();
     for(let d=0;d<9;d++){
       if(this.legacy)ant.neighbors[d]=W.tileInfo(w,this.ants,ant.team,x+C.DX[d],y+C.DY[d]);
       else [ant.neighborEnergy[d],ant.neighborTags[d]]=W.tileObservation(w,this.ants,ant.team,x+C.DX[d],y+C.DY[d]);
     }
     if(!this.visual)for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
       const i=W.index(w,x+dx,y+dy);if(i<0)continue;
       const info=this.legacy?W.tileInfo(w,this.ants,ant.team,x+dx,y+dy):W.tileObservation(w,this.ants,ant.team,x+dx,y+dy);
       visible.set(i,info);const previous=ant.visible.get(i);
       if(this.legacy?previous!==info:!previous||previous[0]!==info[0]||previous[1]!==info[1]){
         ant.sensing.push(this.legacy?[x+dx,y+dy,info]:[x+dx,y+dy,...info]);
         if(ant.sensing.length>this.config.sensing.capacity)ant.sensing.shift();
       }
     }
     if(!this.visual)ant.visible=visible;
     return {x,y,neighbors:ant.neighbors,neighborEnergy:ant.neighborEnergy,neighborTags:ant.neighborTags,mark:w.marks[ant.tile],markTtl:Math.max(0,w.markExpiry[ant.tile]-this.cycle)};
   }
   tick(){
     if(this.result)return false;
     const active=[];
     if(this.visual){this.visualMoves=[];this.visualBroadcasts=[];}
     if(!this.legacy)for(const i of this.activeMarks)if(this.world.markExpiry[i]<=this.cycle){
       this.world.marks[i]=C.EMPTY;this.world.markExpiry[i]=0;this.activeMarks.delete(i);
     }
     // Snapshot phase: all observations are derived from the previous committed world.
     for(const ant of this.ants.values()){
       const local=this.observe(ant);
       if(ant.energy>0)active.push({ant,local});
     }
     // Evaluation phase: no energy, world, or writable VM state is mutated here.
     const pending=active.map(({ant,local})=>({ant,result:V.evaluate(ant,local,this.config,C.rng(C.hash(this.seed+'|'+this.cycle+'|'+ant.id)))}));
     // Commit phase, first private state and opcode fees. Fees use start-of-cycle affordability.
     for(const {ant,result} of pending){
       // Record the actual charge against the attempted opcode before IP changes.
       this.instructionFees[ant.team][ant.cls.code[ant.ip].op]+=result.fee;
       if(this.visual){if(result.popSense)this.visualStats[ant.team].senseReads++;if(result.popInbox)this.visualStats[ant.team].messageReads++;}
       V.apply(ant,result);
       this.metrics.fees+=result.fee;
       this.setEnergy(ant,ant.energy-result.fee);
       if(result.fault)this.note(this.colonies[ant.team].name+' #'+ant.id+' '+ant.cls.file+':'+result.fault.line+' '+result.fault.message);
     }
     // All action operands and targets are fixed before any action is committed.
     if(!this.legacy)this.commitBuilds(pending);
     pending.sort((a,b)=>compare(a.ant,b.ant));
     for(const {ant,result} of pending)if(result.action&&result.action.kind!=='build'&&this.ants.has(ant.id))this.commit(ant,result.action);
     if(this.visual)this.flushVisualEvents();
     this.cycle++;
     if(!this.legacy)for(const i of this.activeMarks)if(this.world.markExpiry[i]<=this.cycle){
       this.world.marks[i]=C.EMPTY;this.world.markExpiry[i]=0;this.activeMarks.delete(i);
     }
     this.finishIfNeeded();
     return true;
   }
   commitBuilds(pending){
     const w=this.world, candidates=[];
     for(const {ant,result} of pending){
       const a=result.action;if(a?.kind!=='build')continue;
       this.metrics.buildAttempts++;
       const from=W.index(w,a.x,a.y),to=W.index(w,a.toX,a.toY);
       if(ant.size<this.config.build.minSize||a.dir===4||a.toDir===4||from<0||to<0||from===to||w.blocked[from]!==2||w.blocked[to]||w.occupied[to]!==-1)continue;
       candidates.push({ant,from,to});
     }
     // Valid against the same pre-action grid. Larger, then younger, then stable ID.
     candidates.sort((a,b)=>b.ant.size-a.ant.size||b.ant.birth-a.ant.birth||a.ant.id-b.ant.id);
     const takenSources=new Set(),takenDestinations=new Set();
     for(const {from,to} of candidates){
       if(takenSources.has(from)||takenDestinations.has(to))continue;
       takenSources.add(from);takenDestinations.add(to);
       w.blocked[from]=0;w.blocked[to]=2;this.metrics.builds++;
     }
   }
   commit(ant,intent){
     const w=this.world,c=this.config, i=W.index(w,intent.x,intent.y);
     if(i<0||w.blocked[i])return;
     const target=w.occupied[i]===-1?null:this.ants.get(w.occupied[i]);
     const limit=kind=>Math.floor(c.transfer[kind]*ant.size);
     const transfer=(from,to,n)=>{
       if(n<=0)return;
       this.setEnergy(from,from.energy-n);this.setEnergy(to,to.energy+n);
     };
     switch(intent.kind){
       case 'move':
         if(intent.dir===4||target)return;
         w.occupied[ant.tile]=-1;w.occupied[i]=ant.id;ant.tile=i;ant.lastDir=intent.dir;this.metrics.moves++;
         if(this.visual)this.visualMoves.push({id:ant.id,team:ant.team,x:intent.x,y:intent.y});
         break;
       case 'harvest':{
         const amount=Math.min(limit('harvest'),w.energy[i],ant.size-ant.energy);
         w.energy[i]-=amount;this.setEnergy(ant,ant.energy+amount);this.metrics.harvested+=amount;break;
       }
       case 'deposit':{
         const budget=Math.min(intent.amount,limit('deposit'),ant.energy);
         if(target&&target.id!==ant.id){
           const amount=Math.min(budget,target.size-target.energy);transfer(ant,target,amount);this.metrics.transferred+=amount;
         }else{
           // Depositing beneath oneself puts energy on the ground.
           const amount=Math.min(budget,Number.MAX_SAFE_INTEGER-w.energy[i]);
           this.setEnergy(ant,ant.energy-amount);w.energy[i]+=amount;this.metrics.transferred+=amount;
         }break;
       }
       case 'attack':{
         if(!target||target.id===ant.id)return;
         if(target.energy===0){this.removeAnt(target);break;}
         const amount=Math.min(limit('attack'),target.energy,ant.size-ant.energy);
         transfer(target,ant,amount);this.metrics.stolen+=amount;break;
       }
       case 'spawn':{
         if(target||intent.dir===4||this.ants.size>=c.limits.maxAnts)return;
         const cls=this.colonies[ant.team].classes[intent.className];if(!cls)return;
         const additional=C.spawnCost(cls,c)-c.costs.spawn;
         if(ant.energy<additional)return;
         const child=this.addAnt(ant.team,cls.name,i,this.cycle+1);
         if(child){
           this.setEnergy(ant,ant.energy-additional);
           this.metrics.spawns++;this.metrics.spawnOverhead+=additional-child.size;
         }break;
       }
       case 'send':
         if(this.visual){this.visualBroadcasts.push({id:ant.id,x:intent.x,y:intent.y,value:intent.value});this.visualStats[ant.team].broadcasts++;break;}
         if(target&&target.id!==ant.id&&target.inbox.length<c.sensing.inboxCapacity)target.inbox.push(intent.value);break;
       case 'mark':
         w.marks[i]=intent.value;
         if(!this.legacy){
           if(intent.value===C.EMPTY){w.markExpiry[i]=0;this.activeMarks.delete(i);}
           else {w.markExpiry[i]=this.cycle+1+intent.ttl;this.activeMarks.add(i);}
         }break;
     }
   }
   // Observers use committed positions, independently of the action sort order.
   // An ant spawned this cycle did not witness its preceding actions.
   flushVisualEvents(){
     if(!this.visualMoves.length&&!this.visualBroadcasts.length)return;
     const capacity=this.config.sensing.capacity,inboxCapacity=this.config.sensing.inboxCapacity;
     for(const ant of this.ants.values()){
       const range=ant.cls.eyesight;
       if(!range||ant.birth>this.cycle)continue;
       const [x,y]=W.coords(this.world,ant.tile),stats=this.visualStats[ant.team];
       const sees=e=>e.id!==ant.id&&Math.abs(e.x-x)<=range&&Math.abs(e.y-y)<=range;
       for(const e of this.visualMoves)if(sees(e)){
         stats.movesSeen++;
         ant.sensing.push([e.x,e.y,e.team===ant.team?C.CONSTANTS.FRIEND:C.CONSTANTS.ENEMY]);
         if(ant.sensing.length>capacity){ant.sensing.shift();stats.senseDropped++;}
       }
       for(const e of this.visualBroadcasts)if(sees(e)){
         if(ant.inbox.length<inboxCapacity){ant.inbox.push([e.x,e.y,e.value]);stats.messagesReceived++;}
         else stats.inboxDropped++;
       }
     }
   }
   finishIfNeeded(){
     const modern=this.config.victoryMode==='military-or-resources',energy=[0,0];
     for(const ant of this.ants.values())energy[ant.team]+=ant.energy;
     // Checked only after the complete cycle commit: a revived ant counts.
     const finish=(winner,reason,victoryType)=>{this.result={winner,reason,...(modern?{victoryType}:{})};};
     if(!energy[0]&&!energy[1])finish(null,'No active ants remain',null);
     else if(!energy[1])finish(0,'Opponent has no active ants','military');
     else if(!energy[0])finish(1,'Opponent has no active ants','military');
     else if(this.cycle>=this.config.limits.maxCycles){
       if(!modern)finish(null,'Cycle limit reached',null);
       else if(energy[0]===energy[1])finish(null,'Cycle limit reached — equal colony energy',null);
       else finish(energy[0]>energy[1]?0:1,'Cycle limit reached — greater colony energy','resource');
     }
   }
   stats(){
     const teams=[{count:0,awake:0,energy:0},{count:0,awake:0,energy:0}];
     for(const a of this.ants.values()){const t=teams[a.team];t.count++;t.energy+=a.energy;if(a.energy>0)t.awake++;}
     return{teams,cycle:this.cycle,result:this.result,metrics:{...this.metrics},...(this.visual?{visual:this.visualStats.map(x=>({...x}))}:{}),instructionFees:this.instructionFees.map(team=>({...team}))};
   }
   advance(n){let count=0;for(let i=0;i<n&&this.tick();i++)count++;return count;}
   snapshot(){
     const w=this.world;
     return {cycle:this.cycle,result:this.result,energy:Array.from(w.energy),marks:Array.from(w.marks),blocked:Array.from(w.blocked),
       occupied:Array.from(w.occupied),...(this.legacy?{}:{markExpiry:Array.from(w.markExpiry)}),ants:[...this.ants.values()].sort((a,b)=>a.id-b.id).map(a=>({
         id:a.id,team:a.team,className:a.cls.name,tile:a.tile,birth:a.birth,energy:a.energy,ip:a.ip,registers:Array.from(a.registers),
         memory:Array.from(a.memory),...(this.visual?{eyesight:a.cls.eyesight}:{}),inbox:this.visual?a.inbox.map(e=>[...e]):[...a.inbox],sensing:[...a.sensing],...(this.legacy?{neighbors:Array.from(a.neighbors)}:{neighborEnergy:Array.from(a.neighborEnergy),neighborTags:Array.from(a.neighborTags)})
       })),metrics:{...this.metrics},instructionFees:this.instructionFees.map(team=>({...team}))};
   }
 }
 return Object.freeze({Simulation,compare});
});
