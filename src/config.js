(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (root.AntGame ??= {}).Config = api;
})(globalThis, function () {
  'use strict';
  const STAGE16_OP_NAMES = Object.freeze([
    'mov','load','store','add','sub','mul','div','mod','floor','ceil','abs','sqrt','sin','cos','atan2',
    'set-g','set-l','set-ge','set-le','set-e','set-ne','goto','energy','position','sense','send','recv',
    'mark','read','move','harvest','deposit','attack','spawn','rand','build'
  ]);
  const VECTOR_OPS=Object.freeze(['dist','scale','inner','vecsum','colinear']);
  const STAGE17_OP_NAMES=Object.freeze([...STAGE16_OP_NAMES,...VECTOR_OPS]);
  const NAV_OPS=Object.freeze(['dirto','vecsub','clamp']);
  const OP_NAMES=Object.freeze([...STAGE17_OP_NAMES,...NAV_OPS]);
  const DIR_NAMES = Object.freeze(['top-left','top','top-right','left','here','right','bottom-left','bottom','bottom-right']);
  const DX = Object.freeze([-1,0,1,-1,0,1,-1,0,1]);
  const DY = Object.freeze([-1,-1,-1,0,0,0,1,1,1]);
  const DIR = Object.freeze(Object.assign(Object.create(null), Object.fromEntries(DIR_NAMES.map((n,i)=>[n,i])),
    {nw:0,n:1,ne:2,w:3,stay:4,e:5,sw:6,s:7,se:8}));
  const EMPTY = -2147483648;
  const CONSTANTS = Object.freeze(Object.assign(Object.create(null), {EMPTY, GROUND:0, FRIEND:1, ENEMY:2, OBSTACLE:3, ROCK:3, OUTSIDE:4, SAND:5, TILE_BASE:8}));
  const freeze = o => {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) {
      for (const x of Object.values(o)) freeze(x);
      Object.freeze(o);
    }
    return o;
  };
  const LEGACY = freeze({
    world: { width:64, height:64, obstacleScale:5.5, resourceScale:4, obstacleThreshold:0.18,
      resourceThreshold:-0.02, resourceMin:120, resourceMax:1400, resourceDistance:4, queenDistance:10, retries:24 },
    spawn: { alpha:1, memoryCoeff:0.03, codeCoeff:0.005 },
    transfer: { harvest:0.30, attack:0.65, deposit:0.70 },
    sensing: { radius:2, capacity:64, inboxCapacity:16 },
    limits: { maxCycles:6000, maxAnts:256, maxSize:20000, maxMemory:1024, maxInstructions:512, maxClasses:24 },
    costs: Object.assign(Object.fromEntries(STAGE16_OP_NAMES.filter(op=>op!=='build').map(op=>[op,1])), {
      sense:3, send:2, recv:1, mark:2, read:1, move:1, harvest:2, deposit:2, attack:3, spawn:36,
      sqrt:2,sin:2,cos:2,atan2:2
    })
  });
  // Stage 07: exact archived Federation benchmark profile.
  const SPECIALIZATION=freeze({...LEGACY,spawn:{alpha:1,memoryCoeff:0.3,codeCoeff:0.005}});
  // Frozen configuration of the archived 64×64 tournaments and optimizer.
  const HISTORICAL=freeze({...LEGACY,spawn:{alpha:1,memoryCoeff:0.6,codeCoeff:0.018}});
  const MAP_TYPES=freeze({'rich-cave':{name:'Rich Cave',world:{obstacleThreshold:.18,resourceThreshold:-.02,resourceMin:120,resourceMax:1400,sandFraction:.18}},
    desert:{name:'Desert',world:{obstacleThreshold:.43,resourceThreshold:.33,resourceMin:45,resourceMax:350,sandFraction:.65}},
    maze:{name:'Maze',world:{obstacleThreshold:.18,resourceThreshold:.08,resourceMin:100,resourceMax:850,sandFraction:1}}});
  // Stage 10–12 terrain benchmark profile; retain original paid arithmetic.
  const TERRAIN_HISTORICAL=freeze({...LEGACY,world:{...LEGACY.world,type:'rich-cave',sandFraction:.18},
    limits:{...LEGACY.limits,maxCycles:24000},costs:{...LEGACY.costs,build:100},
    build:{minSize:2200},marking:{maxTtl:1200,costPerCycle:.04}});
  const STAGE14_FREE_OPS=Object.freeze(['mov','add','sub','mul','div','mod','floor','ceil','abs','sqrt','sin','cos','atan2','set-g','goto']);
  const SOLO_HISTORICAL=freeze({...TERRAIN_HISTORICAL,costs:{...TERRAIN_HISTORICAL.costs,...Object.fromEntries(STAGE14_FREE_OPS.map(op=>[op,0]))}});
  const STAGE16_FREE_OPS=Object.freeze([...STAGE14_FREE_OPS,'set-l','set-ge','set-le','set-e','set-ne','rand','position','energy']);
  const STAGE15_HISTORICAL=freeze({...SOLO_HISTORICAL,costs:{...SOLO_HISTORICAL.costs,...Object.fromEntries(STAGE16_FREE_OPS.map(op=>[op,0]))}});
  // Full archived modern profiles carry radius; new profiles carry per-class eyesight.
  const STAGE16_HISTORICAL=freeze({...STAGE15_HISTORICAL,spawn:{...STAGE15_HISTORICAL.spawn,eyesightCoeff:20},
    sensing:{capacity:64,inboxCapacity:16,maxRange:8}});
  const STAGE17_FREE_OPS=Object.freeze([...STAGE16_FREE_OPS,'load','store',...VECTOR_OPS]);
  const STAGE17_HISTORICAL=freeze({...STAGE16_HISTORICAL,costs:{...STAGE16_HISTORICAL.costs,
    move:10,harvest:5,deposit:5,attack:15,spawn:50,build:30,sense:1,send:1,recv:1,mark:1,
    ...Object.fromEntries(STAGE17_FREE_OPS.map(op=>[op,0]))}});
  const FREE_OPS=Object.freeze([...STAGE17_FREE_OPS,...NAV_OPS]);
  const STAGE18_HISTORICAL=freeze({...STAGE17_HISTORICAL,costs:{...STAGE17_HISTORICAL.costs,...Object.fromEntries(NAV_OPS.map(op=>[op,0]))}});
  const STAGE19_HISTORICAL=freeze({...STAGE18_HISTORICAL,limits:{...STAGE18_HISTORICAL.limits,maxCycles:32000}});
  const DEFAULT=freeze({...STAGE19_HISTORICAL,victoryMode:"military-or-resources"});
  const hasNavigation=c=>NAV_OPS.every(op=>Object.hasOwn(c?.costs||{},op));
  const hasVectors=c=>VECTOR_OPS.every(op=>Object.hasOwn(c?.costs||{},op));
  const opNames=c=>hasNavigation(c)?OP_NAMES:hasVectors(c)?STAGE17_OP_NAMES:STAGE16_OP_NAMES;
  // Full pre-stage20 navigation profiles must retain their recorded elimination-only results.
  const isArchivedNavigation=c=>!!c&&!Object.hasOwn(c,'victoryMode')&&Object.keys(STAGE19_HISTORICAL).every(k=>Object.hasOwn(c,k))
    &&isVisual(c)&&OP_NAMES.every(op=>Object.hasOwn(c.costs||{},op));
  const isArchivedVector=c=>!!c&&isVisual(c)&&Object.keys(STAGE17_HISTORICAL).every(k=>Object.hasOwn(c,k))&&Object.hasOwn(c.sensing||{},'maxRange')&&STAGE17_OP_NAMES.every(op=>Object.hasOwn(c.costs||{},op))&&!NAV_OPS.some(op=>Object.hasOwn(c.costs||{},op));
  const isArchivedVisual=c=>!!c&&isVisual(c)&&Object.keys(STAGE16_HISTORICAL).every(k=>Object.hasOwn(c,k))
    &&Object.hasOwn(c.sensing||{},'maxRange')&&STAGE16_OP_NAMES.every(op=>Object.hasOwn(c.costs||{},op))
    &&!VECTOR_OPS.some(op=>Object.hasOwn(c.costs||{},op));
  const isVisual=c=>Object.hasOwn(c?.spawn||{},'eyesightCoeff');
  const isArchivedModern=c=>!!c&&!isVisual(c)&&Object.keys(STAGE15_HISTORICAL).every(k=>Object.hasOwn(c,k))
    &&Object.hasOwn(c.sensing||{},'radius')&&!Object.hasOwn(c.sensing||{},'maxRange');
  const isLegacy=c=>!!c&&Object.keys(LEGACY).every(k=>Object.hasOwn(c,k))&&!Object.hasOwn(c,'build')&&!Object.hasOwn(c,'marking')&&!Object.hasOwn(c.world||{},'type')&&!Object.hasOwn(c.costs||{},'build');
  function withMap(config,type){
    if(!Object.hasOwn(MAP_TYPES,type))throw Error('Unknown map type '+type);
    if(isLegacy(config))throw Error('Map presets require current rules');
    return validate({...config,world:{...config.world,type,...MAP_TYPES[type].world,
      ...(config===TERRAIN_HISTORICAL&&type==='maze'?{sandFraction:.12}:{})}});
  }
  // Replay stages 10–13 with their original mixed rock/sand Maze.
  function withHistoricalMap(type){
    return withMap(TERRAIN_HISTORICAL,type);
  }
  function merge(base, input, path='config') {
    if (input === undefined) return structuredClone(base);
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error(path+' must be an object');
    const result = {};
    for (const k of Object.keys(input)) if (!Object.hasOwn(base,k)) throw Error('Unknown setting '+path+'.'+k);
    for (const [k,v] of Object.entries(base)) {
      result[k] = typeof v === 'object' ? merge(v,input[k],path+'.'+k) : (Object.hasOwn(input,k)?input[k]:v);
    }
    return result;
  }
  function number(value, path, lo, hi, integer=false) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value<lo || value>hi || (integer && !Number.isSafeInteger(value)))
      throw Error(path+' must be '+(integer?'an integer':'a number')+' in ['+lo+', '+hi+']');
  }
  function validate(input={}) {
    const legacy=isLegacy(input), type=input?.world&&Object.hasOwn(input.world,'type')?input.world.type:'rich-cave';
    if(!legacy&&(typeof type!=='string'||!Object.hasOwn(MAP_TYPES,type)))throw Error('Unknown map type '+type);
    const modern=isArchivedModern(input)?STAGE15_HISTORICAL:isArchivedVisual(input)?STAGE16_HISTORICAL:isArchivedVector(input)?STAGE17_HISTORICAL:isArchivedNavigation(input)?STAGE19_HISTORICAL:DEFAULT;
    const base=legacy?LEGACY:{...modern,world:{...modern.world,type,...MAP_TYPES[type].world}};
    const c=merge(base,input);
    if(Object.hasOwn(c,'victoryMode')&&c.victoryMode!=='military-or-resources')throw Error('Unknown victoryMode');
    const w=c.world, l=c.limits, q=c.sensing;
    number(w.width,'world.width',8,96,true); number(w.height,'world.height',8,96,true);
    number(w.obstacleScale,'world.obstacleScale',0.25,100); number(w.resourceScale,'world.resourceScale',0.25,100);
    for(const k of ['obstacleThreshold','resourceThreshold']) number(w[k],'world.'+k,-0.8,0.8);
    number(w.resourceMin,'world.resourceMin',1,1000000,true); number(w.resourceMax,'world.resourceMax',w.resourceMin,1000000,true);
    number(w.resourceDistance,'world.resourceDistance',0,96,true); number(w.queenDistance,'world.queenDistance',1,w.width*w.height-1,true);
    number(w.retries,'world.retries',1,64,true);
    number(c.spawn.alpha,'spawn.alpha',1,1000);
    number(c.spawn.memoryCoeff,'spawn.memoryCoeff',0.000001,1000);
    number(c.spawn.codeCoeff,'spawn.codeCoeff',0.000001,1000);
    for (const k of Object.keys(c.transfer)) number(c.transfer[k],'transfer.'+k,0,10);
    if(isVisual(c)){
      number(c.spawn.eyesightCoeff,'spawn.eyesightCoeff',0.000001,1000);
      number(q.maxRange,'sensing.maxRange',0,32,true);
    }else number(q.radius,'sensing.radius',1,8,true);
    number(q.capacity,'sensing.capacity',1,1024,true); number(q.inboxCapacity,'sensing.inboxCapacity',1,1024,true);
    number(l.maxCycles,'limits.maxCycles',1,1000000,true); number(l.maxAnts,'limits.maxAnts',2,2048,true);
    number(l.maxSize,'limits.maxSize',1,10000000,true); number(l.maxMemory,'limits.maxMemory',0,8192,true);
    number(l.maxInstructions,'limits.maxInstructions',1,4096,true); number(l.maxClasses,'limits.maxClasses',1,64,true);
    for (const op of (legacy?STAGE16_OP_NAMES.filter(op=>op!=='build'):opNames(c))) number(c.costs[op],'costs.'+op,0,10000000,true);
    if(!legacy){
      number(w.sandFraction,'world.sandFraction',0,1);
      number(c.build.minSize,'build.minSize',1,10000000,true);
      number(c.marking.maxTtl,'marking.maxTtl',1,1000000,true);
      number(c.marking.costPerCycle,'marking.costPerCycle',0.000001,1000);
    }
    return freeze(c);
  }
  const spawnCost = (cls,c) => Math.ceil(c.costs.spawn + c.spawn.alpha*cls.size + c.spawn.memoryCoeff*cls.memory**2 + c.spawn.codeCoeff*cls.code.length**2 + (isVisual(c)?c.spawn.eyesightCoeff*(cls.eyesight??0)**3:0));
  function hash(text) {
    let h=2166136261; for (let i=0;i<text.length;i++) h=Math.imul(h^text.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(seed) {
    let a=seed>>>0; return () => {
      a=(a+0x6D2B79F5)>>>0; let t=a;
      t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  return Object.freeze({OP_NAMES,STAGE16_OP_NAMES,STAGE17_OP_NAMES,VECTOR_OPS,NAV_OPS,opNames,hasVectors,hasNavigation,DIR_NAMES,DX,DY,DIR,EMPTY,CONSTANTS,DEFAULT,FREE_OPS,STAGE19_HISTORICAL,STAGE18_HISTORICAL,STAGE17_HISTORICAL,STAGE16_HISTORICAL,STAGE15_HISTORICAL,SOLO_HISTORICAL,TERRAIN_HISTORICAL,LEGACY,SPECIALIZATION,HISTORICAL,MAP_TYPES,isLegacy,isVisual,withMap,withHistoricalMap,validate,spawnCost,hash,rng});
});
