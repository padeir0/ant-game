(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./config.js'):root.AntGame.Config);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.AntGame.VM=api;
})(globalThis,function(C){
 'use strict';
 function createState(cls){
   return{registers:new Float64Array(8),memory:new Float64Array(cls.memory),ip:0,
     inbox:[],sensing:[],visible:new Map(),neighbors:new Float64Array(9),neighborEnergy:new Float64Array(9),neighborTags:new Float64Array(9)};
 }
 const binary={
   add:(a,b)=>a+b,sub:(a,b)=>a-b,mul:(a,b)=>a*b,div:(a,b)=>a/b,mod:(a,b)=>a%b,atan2:Math.atan2,
   'set-g':(a,b)=>+(a>b),'set-l':(a,b)=>+(a<b),'set-ge':(a,b)=>+(a>=b),'set-le':(a,b)=>+(a<=b),
   'set-e':(a,b)=>+(a===b),'set-ne':(a,b)=>+(a!==b)
 };
 const unary={floor:Math.floor,ceil:Math.ceil,abs:Math.abs,sqrt:Math.sqrt,sin:Math.sin,cos:Math.cos};
 function evaluate(ant,local,config,random){
   // Return a delta exclusively; don't mutate ant, queues, memory, or world.
   const instr=ant.cls.code[ant.ip], {op,args,line}=instr, legacy=C.isLegacy(config),visual=C.isVisual(config);
   const get=o=>o.type==='imm'?o.value:o.type==='reg'?ant.registers[o.index]:
     o.type==='neighborEnergy'?local.neighborEnergy[o.index]:o.type==='neighborTags'?local.neighborTags[o.index]:local.neighbors[o.index];
   const ttl=op==='mark'&&!legacy?get(args[1]):0;
   const validTtl=legacy||op!=='mark'||(Number.isSafeInteger(ttl)&&ttl>=1&&ttl<=config.marking.maxTtl);
   const fee=config.costs[op]+(op==='mark'&&!legacy&&validTtl?Math.ceil(ttl*config.marking.costPerCycle):0);
   if(ant.energy<fee)return {fee:ant.energy,affordable:false,ip:ant.ip,writes:[]};
   const next={fee,affordable:true,ip:(ant.ip+1)%ant.cls.code.length,writes:[]};
   const write=(i,v)=>{if(!Number.isFinite(v))throw Error('Nonfinite numerical result');next.writes.push([i,v]);};
   const addr=o=>{const i=get(o);if(!Number.isSafeInteger(i)||i<0||i>=ant.memory.length)throw Error('Memory address out of bounds: '+i);return i;};
   const dir=o=>{const d=get(o);if(!Number.isInteger(d)||d<0||d>8)throw Error('Invalid direction '+d);return d;};
   const action=(kind,d=4,extra={})=>{next.action={kind,x:local.x+C.DX[d],y:local.y+C.DY[d],dir:d,...extra};};
   try{
     if(Object.hasOwn(binary,op))write(args[2],binary[op](get(args[0]),get(args[1])));
     else if(Object.hasOwn(unary,op))write(args[1],unary[op](get(args[0])));
     else switch(op){
       // All inputs are from the same snapshot, including aliased input/output
       // registers. Vectors write one atomic delta; nonfinite results fault.
       case 'dist':write(args[4],Math.hypot(get(args[0])-get(args[2]),get(args[1])-get(args[3])));break;
       case 'scale':{
         const k=get(args[2]);write(args[3],get(args[0])*k);write(args[4],get(args[1])*k);break;
       }
       case 'inner':write(args[4],get(args[0])*get(args[2])+get(args[1])*get(args[3]));break;
       case 'vecsum':write(args[4],get(args[0])+get(args[2]));write(args[5],get(args[1])+get(args[3]));break;
       case 'dirto':{
         const x1=get(args[0]),y1=get(args[1]),x2=get(args[2]),y2=get(args[3]);
         // Compare directly to avoid overflowing a finite coordinate difference.
         write(args[4],((y2>y1)-(y2<y1)+1)*3+(x2>x1)-(x2<x1)+1);break;
       }
       case 'vecsub':write(args[4],get(args[0])-get(args[2]));write(args[5],get(args[1])-get(args[3]));break;
       case 'clamp':{
         const x=get(args[0]),lo=get(args[1]),hi=get(args[2]);
         if(lo>hi)throw Error('Clamp lower bound exceeds upper bound');
         write(args[3],Math.min(hi,Math.max(lo,x)));break;
       }
       case 'colinear':{
         const tolerance=get(args[4]);
         if(!Number.isFinite(tolerance)||tolerance<0)throw Error('Colinearity tolerance must be finite and nonnegative');
         const cross=get(args[0])*get(args[3])-get(args[1])*get(args[2]);
         if(!Number.isFinite(cross))throw Error('Nonfinite numerical result');
         write(args[5],+(Math.abs(cross)<=tolerance));break;
       }
       case 'mov':write(args[1],get(args[0]));break;
       case 'load':write(args[1],ant.memory[addr(args[0])]);break;
       case 'store':next.memoryWrite=[addr(args[1]),get(args[0])];break;
       case 'goto':if(get(args[1])!==0)next.ip=args[0];break;
       case 'energy':write(args[0],ant.energy);break;
       case 'position':write(args[0],local.x);write(args[1],local.y);break;
       case 'sense':{
         const e=ant.sensing[0]||(legacy?[-1,-1,0]:visual?[-1,-1,C.CONSTANTS.OUTSIDE]:[-1,-1,0,C.CONSTANTS.OUTSIDE]);for(let i=0;i<args.length;i++)write(args[i],e[i]);next.popSense=ant.sensing.length>0;break;
       }
       case 'recv':{
         const e=visual?(ant.inbox[0]||[-1,-1,C.EMPTY]):[ant.inbox.length?ant.inbox[0]:C.EMPTY];
         for(let i=0;i<args.length;i++)write(args[i],e[i]);next.popInbox=ant.inbox.length>0;break;
       }
       case 'read':write(args[0],local.mark);if(args.length===2)write(args[1],local.markTtl);break;
       case 'rand':{
         const bound=get(args[0]);if(!Number.isSafeInteger(bound)||bound<=0)throw Error('rand bound must be a positive safe integer');
         write(args[1],Math.floor(random()*bound));break;
       }
       case 'move':action(op,dir(args[0]));break;
       case 'attack':action(op,dir(args[0]));break;
       case 'harvest':action(op);break;
       case 'mark':
         if(!validTtl)throw Error('Mark duration must be an integer in [1, '+config.marking.maxTtl+']');
         action(op,4,{value:get(args[0]),...(legacy?{}:{ttl})});break;
       case 'build':action(op,dir(args[0]),{toDir:dir(args[1]),toX:local.x+C.DX[dir(args[1])],toY:local.y+C.DY[dir(args[1])]});break;
       case 'send':{
         const value=get(args[visual?0:1]);if(value===C.EMPTY)throw Error('EMPTY is reserved for the empty inbox');
         action(op,visual?4:dir(args[0]),{value});break;
       }
       case 'deposit':{
         const amount=get(args[1]);if(!Number.isSafeInteger(amount)||amount<0)throw Error('Deposit amount must be a nonnegative safe integer');
         action(op,dir(args[0]),{amount});break;
       }
       case 'spawn':action(op,dir(args[1]),{className:args[0]});break;
       default:throw Error('Unhandled opcode '+op);
     }
   }catch(error){return {fee,affordable:true,ip:next.ip,writes:[],fault:{line,message:error.message}};}
   return next;
 }
 function apply(ant,result){
   if(!result.affordable)return;
   for(const [r,v] of result.writes)ant.registers[r]=v;
   if(result.memoryWrite)ant.memory[result.memoryWrite[0]]=result.memoryWrite[1];
   if(result.popSense)ant.sensing.shift();
   if(result.popInbox)ant.inbox.shift();
   ant.ip=result.ip;
 }
 return Object.freeze({createState,evaluate,apply});
});
