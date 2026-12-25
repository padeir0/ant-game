#!/usr/bin/env node
'use strict';
// Assemble the exact output of the reproducible training and holdout commands.
const fs=require('node:fs'),path=require('node:path'),C=require('../src/config'),B=require('../src/colonies'),assert=require('node:assert/strict');
const input=process.argv[2]||'/tmp',out=path.resolve(__dirname,'../tournament/competitive');
const files=[
 ['solo-train','solo'],['solo-train','solo2'],['versus-train','versus-train'],
 ...['','2'].flatMap(s=>[
  ['solo-holdout-before','solo-baseline-holdout'+s],['solo-holdout-after','solo-final-holdout'+s],
  ['duel-holdout-before','baseline-holdout'+s],['duel-holdout-after','final-holdout'+s],['cross-holdout','cross-holdout'+s]
 ])
];
const results=files.flatMap(([phase,p])=>JSON.parse(fs.readFileSync(path.join(input,'competitive-'+p+'.json'))).results.map(r=>({phase,...r})));
const expected=JSON.parse(fs.readFileSync(path.join(input,'competitive-entrants.json')));
assert.deepEqual(B.builtins(),expected);
const selected=JSON.parse(fs.readFileSync(path.join(input,'competitive-versus-train.json'))).selection;
assert.deepEqual(require('../tournament/competitive/selection.json'),selected);
const phases=Object.fromEntries([...new Set(results.map(r=>r.phase))].map(p=>[p,results.filter(r=>r.phase===p).length]));
fs.writeFileSync(path.join(out,'runs.jsonl'),results.map(r=>JSON.stringify(r)).join('\n')+'\n');
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({profile:C.STAGE18_HISTORICAL,baseline:'stage17Builtins',final:'builtins',trainingSeeds:['competitive-train-v1','competitive-versus-train-v1'],holdoutSeeds:['competitive-holdout-v1','competitive-holdout-v2'],cycles:24000,phases,files:files.map(([phase,p])=>({phase,file:'competitive-'+p+'.json'}))},null,2)+'\n');
console.log(phases,results.length);
