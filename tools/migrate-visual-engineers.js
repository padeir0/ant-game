#!/usr/bin/env node
'use strict';
// Migrate the stage-15 Engineers only. Source of truth is the editable output;
// regenerate explicitly after changing the migration, not after manual edits.
const fs=require('node:fs'),path=require('node:path'),A=require('../src/assembler'),C=require('../src/config');
const previous=require('../src/solo-free').find(c=>c.id==='engineers');
function create(){
 const colony={...previous,classes:previous.classes.map(f=>{
  let s=f.source;
  const name=A.className(s);
  if(name==='queen'||name==='governor'){
   s=s.replace(/ask:\n[\s\S]*?(?=^after_ask:)/m,'ask:\n    send 32768\n');
  }else if(name==='builder'){
   s=s.replace('.memory 14\n','.memory 14\n.eyesight 1\n');
   s=s.replace(/    position -> r0, r1\n    mov 128 -> r2[\s\S]*?(?=^aidDone:)/m,'    send 16384\n');
   s=s.replace('; Broadcast own coordinates to adjacent tiles only when refueling is needed.','; Broadcast a refuel request; receivers obtain verified sender coordinates.');
   s=s.replace(/    recv -> r0\n[\s\S]*?(?=    position -> r0, r2)/,[
    '    recv -> r0, r1, r2','    mov 32768 -> r3','    set-ne r2, r3 -> r3','    goto forage if r3',
    '    mov 128 -> r2','    mul r1, r2 -> r1','    add r0, r1 -> r1',''
   ].join('\n'));
  }else if(name==='worker'){
   s=s.replace(/(^\.memory \d+\n)/m,'$1.eyesight 1\n');
   s=s.replace(/    recv -> r0\n[\s\S]*?(?=    energy -> r0\n    mov 679)/,[
    '    recv -> r0, r1, r5','    mov 16384 -> r6','    set-e r5, r6 -> r6','    goto priority_coords if r6',
    '    mov 32768 -> r6','    set-ne r5, r6 -> r6','    goto priority_done if r6',
    'priority_coords:','    mov 128 -> r5','    mul r1, r5 -> r1','    add r0, r1 -> r6',''
   ].join('\n'));
  }
  return {...f,source:s};
 })};
 // Retain the stage-15 target reserves while respecting actual changed child
 // instruction counts and eyesight overhead. All constants are class-local.
 const classes=A.compileColony(colony,C.STAGE16_HISTORICAL).classes,cost=n=>C.spawnCost(classes[n],C.STAGE16_HISTORICAL);
 for(const f of colony.classes){
  let s=f.source;const cls=classes[A.className(s)];
  if(s.includes('goto birth if r0')){
   const reserve=cls.name==='queen'?2900:650,roles=new Map();
   for(const m of s.matchAll(/^hatch(\d+):\n([\s\S]*?)(?=^role_next\d+:)/gm)){
    const child=m[2].match(/\bspawn ([\w-]+), r5/);if(!child)throw Error('Missing child');roles.set(m[1],child[1]);
   }
   const threshold=n=>cost(n)+Math.min(reserve,Math.max(150,cls.size-cost(n)-2));
   s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto hatch(\d+) if r0/g,(_,i)=>'mov '+threshold(roles.get(i))+' -> r0\n    set-g r1, r0 -> r0\n    goto hatch'+i+' if r0');
   s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto birth if r0/,'mov '+Math.min(...[...roles.values()].map(threshold))+' -> r0\n    set-g r1, r0 -> r0\n    goto birth if r0');
   const fb=s.match(/fallback_birth:\n    spawn ([\w-]+), r5/);
   if(fb)s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto fallback_birth if r0/,'mov '+threshold(fb[1])+' -> r0\n    set-g r1, r0 -> r0\n    goto fallback_birth if r0');
  }
  f.source=s;
 }
 A.compileColony(colony,C.STAGE16_HISTORICAL);return colony;
}
function write(c=create()){
 const dir=path.join(__dirname,'../tournament/watchers/colonies',c.id);fs.mkdirSync(dir,{recursive:true});
 const {classes,...meta}=c;fs.writeFileSync(path.join(dir,'colony.json'),JSON.stringify({...meta,files:classes.map(f=>f.file)},null,2)+'\n');
 for(const f of classes)fs.writeFileSync(path.join(dir,f.file),f.source);
}
module.exports={create,write};if(require.main===module)write();
