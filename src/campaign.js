(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./config'):root.AntGame.Config,node?require('./assembler'):root.AntGame.Assembler,
   node?require('./world'):root.AntGame.World,node?require('./engine'):root.AntGame.Engine,node?require('./campaign-data'):root.AntGame.CampaignData);
 if(node)module.exports=api;else root.AntGame.Campaign=api;
})(globalThis,function(C,A,W,E,D){
 'use strict';
 const clone=x=>structuredClone(x), sum=xs=>xs.reduce((a,b)=>a+b,0);
 function freeze(x){if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;}
 freeze(D);
 const TOTAL=D.levels.length, QUEEN_SIZE=16000;
 const opponent=id=>id==='grazer'?D.passiveOpponent:D.opponents.find(c=>c.id===id);
 const starter=()=>({id:'campaign-player',name:'Your colony',queen:'queen',classes:[{file:'queen.ant',source:'.class queen\n.size 16000\n.memory 0\nmov 1 -> r0\n'}]});
 function level(n){
   if(!Number.isInteger(n)||n<1||n>TOTAL)throw Error('Level must be an integer from 1 to '+TOTAL);
   return D.levels[n-1];
 }
 function task(l){return l.goal.kind==='solo'?'Survive '+l.cycles.toLocaleString('en-US')+' cycles and deplete at least '+Math.ceil(l.initialGroundEnergy/2).toLocaleString('en-US')+' ground energy (50%).':'Defeat '+opponent(l.opponent).name+' by military or resource victory.';}
 const skills=['Movement and harvesting','Obstacle avoidance and detours','Sparse search and optional construction','Resource competition','Scarcity and sustained economy','Maze navigation and construction','Visual sensing and coordination','Construction and competition','Maze navigation and combat','Pursuit and combat','Efficient resource management','Persistent distributed strategies','Final competitive challenge'];
 const mapNames=['Open ground','Rock partitions','Shifting Sands','Rich Cave','Desert','Thin Maze','Desert','Rich Cave','Thin Maze','Thin Maze','Desert','Rich Cave','Desert'];
 function summary(n){
   const {terrain,food,...meta}=level(n);
   return {...clone(meta),opponentName:meta.opponent?opponent(meta.opponent).name:null,mapName:mapNames[n-1],task:task(meta),skill:skills[n-1]};
 }
 function describe(n){const l=level(n);return {...summary(n),terrain:[...l.terrain],food:[...l.food]};}
 function config(n){
   const l=level(n),base=C.withMap({...C.STAGE19_HISTORICAL,victoryMode:'military-or-resources'},l.worldType);
   return C.validate({...base,world:{...base.world,width:l.width,height:l.height,
     ...(l.worldType==='desert'?{sandFraction:1}:{}),
     queenDistance:l.worldType==='maze'?8:n===4?8:l.opponent?12:base.world.queenDistance},
     limits:{...base.limits,maxCycles:l.cycles}});
 }
 function createWorld(n){
   const l=level(n),w=W.createGrid(l.width,l.height);
   if(l.terrain.length!==w.blocked.length||l.food.length!==w.energy.length||l.food.some((e,i)=>!Number.isSafeInteger(e)||e<0||l.terrain[i]&&e)||l.terrain.some(t=>![0,1,2].includes(t))||sum(l.food)!==l.initialGroundEnergy)throw Error('Invalid campaign fixture '+n);
   w.blocked.set(l.terrain);w.energy.set(l.food);w.queens=[...l.spawnIndices];
   const c=config(n);
   if(l.goal.kind==='versus'){
     if(!W.validPlacements(w,w.queens,c.world.resourceDistance,c.world.queenDistance))throw Error('Invalid campaign duel placement '+n);
   }else{
     const i=w.queens[0];if(w.queens.length!==1||!Number.isInteger(i)||i<0||i>=w.blocked.length||w.blocked[i]||!W.neighbors(w,i).length||W.resourceDistances(w)[i]<0)throw Error('Invalid campaign solo placement '+n);
   }
   return w;
 }
 function assertQueenSize(compiled){
   if(compiled.classes[compiled.queen].size!==QUEEN_SIZE)throw Error('Campaign starting queen must have .size 16000');
   return compiled;
 }
 function compilePlayer(player,cfg){return assertQueenSize(A.compileColony(player,cfg));}
 // The underlying engine retains its two team slots for statistics and the debugger.
 // Solo attempts populate only team 0 and override termination, never action resolution.
 class CampaignSimulation extends E.Simulation{
   constructor(n,player){
     const l=level(n),cfg=config(n),w=createWorld(n);
     const other=l.opponent?clone(opponent(l.opponent)):{...starter(),id:'absent',name:'No opponent'};
     super({colonies:[player,other],config:cfg,world:w,seed:l.seed,spawnQueens:false});
     assertQueenSize(this.colonies[0]);
     this.level=n;this.goal=l.goal;this.initialGroundEnergy=l.initialGroundEnergy;this.faults=0;
     this.definitions=[clone(player),other];
     for(let team=0;team<w.queens.length;team++)if(!this.addAnt(team,this.colonies[team].queen,w.queens[team],0))throw Error('Cannot place campaign queen');
   }
   note(message){this.faults++;super.note(message);}
   progress(){
     const remaining=sum(this.world.energy),net=this.initialGroundEnergy-remaining;
     return {initial:this.initialGroundEnergy,remaining,net,fraction:net/this.initialGroundEnergy,target:Math.ceil(this.initialGroundEnergy/2)};
   }
   finishIfNeeded(){
     if(this.faults){this.result={winner:null,victoryType:null,passed:false,reason:'Runtime fault — inspect diagnostics'};return;}
     if(this.goal.kind==='solo'){
       const awake=[...this.ants.values()].some(a=>a.team===0&&a.energy>0);
       if(!awake)this.result={winner:null,victoryType:null,passed:false,reason:'No active player ants remain'};
       else if(this.cycle>=this.config.limits.maxCycles){
         const passed=2*this.progress().net>=this.initialGroundEnergy;
         this.result={winner:null,victoryType:null,passed,reason:passed?'Survived and depleted at least half of ground energy':'Cycle limit reached — less than half of ground energy depleted'};
       }
     }else{
       super.finishIfNeeded();
       if(this.result)this.result={...this.result,passed:this.result.winner===0};
     }
   }
   report(){
     const s=this.stats();
     return {level:this.level,name:level(this.level).name,seed:this.seed,goal:this.goal,maxCycles:this.config.limits.maxCycles,
       cycles:s.cycle,outcome:s.result,passed:s.result?.passed??false,depletion:this.progress(),teams:s.teams,
       actions:s.metrics,instructionFees:s.instructionFees,visual:s.visual,faults:this.faults,log:clone(this.log)};
   }
 }
 function run(n,player,interval=0){
   if(!Number.isSafeInteger(interval)||interval<0)throw Error('Invalid timeline interval');
   const sim=new CampaignSimulation(n,player),timeline=[];
   const collect=()=>{const s=sim.stats();timeline.push({cycle:s.cycle,teams:s.teams,depletion:sim.progress()});};
   if(interval)collect();
   while(!sim.result){sim.tick();if(interval&&(sim.cycle%interval===0||sim.result))collect();}
   return {...sim.report(),...(interval?{timeline}:{})};
 }
 // Store a contiguous completion count, a selected unlocked level, and editable source.
 // Invalid assembly may be saved during editing but can never clear an attempt.
 function freshProgress(){return {version:1,completed:0,level:1,colony:starter()};}
 function validateProgress(p){
   if(!p||p.version!==1||!Number.isInteger(p.completed)||p.completed<0||p.completed>TOTAL||
      !Number.isInteger(p.level)||p.level<1||p.level>Math.min(TOTAL,p.completed+1)||
      !p.colony||typeof p.colony.id!=='string'||typeof p.colony.name!=='string'||typeof p.colony.queen!=='string'||
      !Array.isArray(p.colony.classes)||!p.colony.classes.length||p.colony.classes.some(f=>!f||typeof f.file!=='string'||typeof f.source!=='string'))throw Error('Invalid campaign progress');
   return clone(p);
 }
 function isUnlocked(p,n){return Number.isInteger(n)&&n>=1&&n<=Math.min(TOTAL,p.completed+1);}
 function select(p,n){if(!isUnlocked(p,n))throw Error('Level '+n+' is locked');p.level=n;return p;}
 function record(p,report){
   if(!isUnlocked(p,report.level))throw Error('Level '+report.level+' is locked');
   if(report.outcome?.passed===true&&report.passed===true&&report.faults===0&&report.level===p.completed+1)p.completed++;
   return p;
 }
 return Object.freeze({TOTAL,QUEEN_SIZE,starter,level,summary,describe,config,createWorld,compilePlayer,CampaignSimulation,run,
   freshProgress,validateProgress,isUnlocked,select,record});
});
