#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),P=require('../src/campaign');
function readJSON(file){return JSON.parse(fs.readFileSync(file,'utf8'));}
function loadColony(file){
 const c=readJSON(file);
 if(!c||typeof c!=='object')throw Error('Invalid colony definition');
 if(Array.isArray(c.files)&&!c.classes){
   c.classes=c.files.map(f=>({file:f,source:fs.readFileSync(path.resolve(path.dirname(file),f),'utf8')}));
 }
 // Normalize manifest and embedded formats, preserving source text.
 if(!Array.isArray(c.classes))throw Error('Colony must contain classes or files');
 return {id:String(c.id||'campaign-player'),name:String(c.name||'Your colony'),queen:c.queen,
   classes:c.classes.map((f,i)=>typeof f==='string'?{file:'class-'+i+'.ant',source:f}:{file:f.file||'class-'+i+'.ant',source:f.source})};
}
function readProgress(file){try{return P.validateProgress(readJSON(file));}catch(e){if(e.code==='ENOENT')return P.freshProgress();throw e;}}
function saveProgress(file,progress){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const temp=file+'.'+process.pid+'.tmp';
 let created=false;
 try{const fd=fs.openSync(temp,'wx');created=true;try{fs.writeFileSync(fd,JSON.stringify(progress,null,2)+'\n');}finally{fs.closeSync(fd);}fs.renameSync(temp,file);created=false;}
 finally{if(created)fs.unlinkSync(temp);}
}
function main(args){
 const command=args[0]||'list',opts={};
 for(const a of args.slice(1)){
   const m=/^--(level|colony|json|timeline|progress)(?:=(.*))?$/.exec(a);
   if(!m||Object.hasOwn(opts,m[1])||(!['json','timeline'].includes(m[1])&&m[2]===undefined))throw Error('Invalid argument: '+a);
   opts[m[1]]=m[2]??true;
 }
 const file=path.resolve(opts.progress||'.ant-game-campaign.json');
 const n=opts.level===undefined?undefined:Number(opts.level),interval=opts.timeline===true?1000:Number(opts.timeline??0);
 const assertOptions=(allowed)=>{for(const k of Object.keys(opts))if(k!=='json'&&!allowed.includes(k))throw Error('--'+k+' is not supported by '+command);};
 let result;
 if(command==='list'){
   assertOptions(['progress']);const p=readProgress(file);
   result={completed:p.completed,level:p.level,levels:Array.from({length:P.TOTAL},(_,i)=>({...P.summary(i+1),unlocked:P.isUnlocked(p,i+1),completed:i+1<=p.completed}))};
 }else if(command==='describe'){
   assertOptions(['level']);result=P.describe(n);
 }else if(command==='progress'){
   assertOptions(['progress']);result=readProgress(file);
 }else if(command==='run'||command==='submit'){
   assertOptions(['level','colony','timeline','progress']);
   // A trial with explicit source does not even need to read local progress.
   const p=command==='submit'||!opts.colony||n===undefined?readProgress(file):null;
   const selected=n??p.level;
   if(command==='submit'&&!P.isUnlocked(p,selected))throw Error('Level '+selected+' is locked');
   const colony=opts.colony?loadColony(path.resolve(opts.colony)):p.colony;
   // Validate editable format as well as assembly before any official state change.
   if(command==='submit')P.validateProgress({...p,colony});
   result=P.run(selected,colony,interval);
   if(command==='submit'){
     p.colony=colony;P.select(p,selected);P.record(p,result);
     if(result.passed&&selected===p.completed&&selected<P.TOTAL)P.select(p,selected+1);
     saveProgress(file,p);
     result={...result,progress:{completed:p.completed,level:p.level,complete:p.completed===P.TOTAL}};
   }
   if(!result.passed)process.exitCode=1;
 }else throw Error('Commands: list, describe, run, submit, progress');
 if(opts.json)console.log(JSON.stringify(result,null,2));
 else if(command==='list')for(const l of result.levels)console.log(l.level+'. '+l.name+' '+(l.completed?'[cleared]':l.unlocked?'[unlocked]':'[locked]')+' — '+l.task);
 else if(command==='run'||command==='submit')console.log((result.passed?'PASS':'FAIL')+' — '+result.name+' — '+result.outcome.reason+'\n'+JSON.stringify(result,null,2));
 else console.log(JSON.stringify(result,null,2));
}
if(require.main===module){try{main(process.argv.slice(2));}catch(e){if(process.argv.includes('--json'))console.log(JSON.stringify({passed:false,error:e.message}));else console.error(e.message);process.exitCode=2;}}
module.exports={loadColony,readProgress,saveProgress};
