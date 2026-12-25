#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../tournament/competitive');
const sum=xs=>xs.reduce((a,b)=>a+b,0),mean=xs=>sum(xs)/xs.length;
function read(){return fs.readFileSync(path.join(root,'runs.jsonl'),'utf8').trim().split('\n').map(JSON.parse);}
function counters(xs){const out={};for(const x of xs)for(const [k,v] of Object.entries(x))out[k]=(out[k]||0)+v;return out;}
function solo(rs){
 const stats=a=>({games:a.length,survived:a.filter(r=>r.teams[0].awake>0).length,net:sum(a.map(r=>r.net)),groundFraction:mean(a.map(r=>r.net/r.initial)),energy:sum(a.map(r=>r.teams[0].energy)),awake:sum(a.map(r=>r.teams[0].awake)),visited:sum(a.map(r=>r.visited[0])),cycles:sum(a.map(r=>r.cycles)),metrics:counters(a.map(r=>r.metrics)),usage:counters(a.map(r=>r.usage[0])),fees:counters(a.map(r=>r.fees[0]))});
 return {...stats(rs),colonies:Object.fromEntries([...new Set(rs.map(r=>r.a))].map(id=>[id,stats(rs.filter(r=>r.a===id))])),maps:Object.fromEntries([...new Set(rs.map(r=>r.type))].map(type=>[type,stats(rs.filter(r=>r.type===type))]))};
}
function duels(rs){
 const ids=[...new Set(rs.flatMap(r=>[r.a,r.b]))];
 const ranking=ids.map(id=>{
  const a=rs.filter(r=>r.a===id||r.b===id),seats=a.map(r=>r.a===id?0:1);
  const win=a.filter((r,i)=>r.winner===seats[i]).length,draw=a.filter(r=>r.winner===null).length;
  const team=a.map((r,i)=>r.teams[seats[i]]),usage=counters(a.map((r,i)=>r.usage[seats[i]])),fees=counters(a.map((r,i)=>r.fees[seats[i]]));
  return {id,games:a.length,win,draw,loss:a.length-win-draw,points:win+.5*draw,energyShare:mean(a.map((r,i)=>{const all=sum(r.teams.map(t=>t.energy));return all?r.teams[seats[i]].energy/all:.5;})),energy:sum(team.map(t=>t.energy)),awake:sum(team.map(t=>t.awake)),actions:counters(a.map((r,i)=>r.actions[seats[i]])),usage,fees,antCycles:sum(a.map((r,i)=>r.antCycles[seats[i]])),visual:counters(a.map((r,i)=>r.visual[seats[i]]))};
 }).sort((a,b)=>b.points-a.points||b.energyShare-a.energyShare||a.id.localeCompare(b.id));
 const maps=Object.fromEntries([...new Set(rs.map(r=>r.type))].map(type=>{const a=rs.filter(r=>r.type===type);return [type,{games:a.length,draw:a.filter(r=>r.winner===null).length,net:sum(a.map(r=>r.net)),kills:sum(a.map(r=>r.metrics.kills))}];}));
 return {games:rs.length,draw:rs.filter(r=>r.winner===null).length,net:sum(rs.map(r=>r.net)),energy:sum(rs.flatMap(r=>r.teams.map(t=>t.energy))),awake:sum(rs.flatMap(r=>r.teams.map(t=>t.awake))),cycles:sum(rs.map(r=>r.cycles)),metrics:counters(rs.map(r=>r.metrics)),usage:counters(rs.flatMap(r=>r.usage)),fees:counters(rs.flatMap(r=>r.fees)),visual:counters(rs.flatMap(r=>r.visual)),ranking,maps};
}
function cross(rs){
 const ids=[...new Set(rs.map(r=>(r.a.endsWith('-tuned')?r.a:r.b).replace(/-tuned$/,'')))];
 const colonies=ids.map(id=>{const a=rs.filter(r=>r.a===id+'-tuned'||r.b===id+'-tuned');const seats=a.map(r=>r.a.endsWith('-tuned')?0:1);const win=a.filter((r,i)=>r.winner===seats[i]).length,draw=a.filter(r=>r.winner===null).length;return {id,games:a.length,win,draw,loss:a.length-win-draw,energyTuned:sum(a.map((r,i)=>r.teams[seats[i]].energy)),energyOld:sum(a.map((r,i)=>r.teams[1-seats[i]].energy))};});
 return {games:rs.length,win:sum(colonies.map(x=>x.win)),draw:sum(colonies.map(x=>x.draw)),loss:sum(colonies.map(x=>x.loss)),colonies};
}
function summarize(rows=read()){
 const group=p=>rows.filter(r=>r.phase===p);
 return {games:rows.length,phaseCounts:Object.fromEntries([...new Set(rows.map(r=>r.phase))].map(p=>[p,group(p).length])),soloBefore:solo(group('solo-holdout-before')),soloAfter:solo(group('solo-holdout-after')),duelBefore:duels(group('duel-holdout-before')),duelAfter:duels(group('duel-holdout-after')),cross:cross(group('cross-holdout'))};
}
if(require.main===module)fs.writeFileSync(path.join(root,'summary.json'),JSON.stringify(summarize(),null,2)+'\n');
module.exports={read,summarize,duels};
