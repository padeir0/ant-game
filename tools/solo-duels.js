#!/usr/bin/env node
'use strict';
// Secondary diagnostic: each tuned colony vs its own pre-tuning source,
// swapping seats on one common seed per map. Not a full tournament.
const fs=require('node:fs'),path=require('node:path');
const C=require('../src/config'),B=require('../src/colonies'),T=require('./tournament');
const arg=(k,d)=>process.argv.slice(2).find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)??d;
const profile=arg('profile','stage14'),freshSources=profile==='free'?B.stage15Builtins():B.stage14Builtins();
if(!['stage14','free'].includes(profile))throw Error('Invalid benchmark profile');
const against=arg('against','before');
if(!['before','stage14'].includes(against))throw Error('Invalid baseline');
const oldSources=against==='stage14'?B.stage14Builtins():B.preSoloBuiltins();
const seed=arg('seed','solo-duel-v1-0'),out=path.resolve(arg('out',profile==='free'?'tournament/solo-free/duels.json':'tournament/solo/duels.json')),results=[];
for(const type of Object.keys(C.MAP_TYPES))for(const [i,old] of oldSources.entries())for(const seat of [0,1]){
 const fresh={...freshSources[i],id:old.id+'-solo'},a=seat?old:fresh,b=seat?fresh:old;
 const r=T.runOne(a,b,seed,C.withMap(profile==='free'?C.STAGE15_HISTORICAL:C.SOLO_HISTORICAL,type));results.push({type,colony:old.id,seat,...r});
 console.log(type,old.id,seat,r.winner,r.cycles);
}
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({...(profile==='free'?{profile,against}:{}),seed,results},null,2)+'\n');
