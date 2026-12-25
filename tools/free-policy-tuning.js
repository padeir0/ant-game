'use strict';
// Stage-15 policy candidates transform the frozen Stage-14 assembly, not VM semantics.
const A=require('../src/assembler'),C=require('../src/config');
const dirs=['top-left','top','top-right','right','bottom-right','bottom','bottom-left','left'];
const nums=dirs.map(x=>C.DIR[x]);
const line=(...lines)=>lines.map(x=>x.endsWith(':')||x.startsWith(';')?x:'    '+x).join('\n')+'\n';
const pick=()=>line('mov 8 -> r0','rand r0 -> r5','mov 4 -> r0','set-ge r5, r0 -> r0','add r5, r0 -> r5');
const opts={
 a:{navigation:'probe',fast:10,hungry:6,retries:4,queenReserve:3100,subReserve:900},
 b:{navigation:'checked',fast:8,hungry:4,chunk:1,queenReserve:3000,subReserve:850},
 c:{navigation:'checked',fast:12,hungry:6,chunk:2,queenReserve:2400,subReserve:650},
 d:{navigation:'probe',fast:16,hungry:8,retries:6,queenReserve:2200,subReserve:650,share:true},
 e:{navigation:'short',fast:14,hungry:7,queenReserve:3300,subReserve:900,share:true},
 g:{navigation:'grouped',fast:28,hungry:16,group:4,queenReserve:2900,subReserve:650,share:true},
 h:{navigation:'grouped',fast:40,hungry:20,group:5,queenReserve:3500,subReserve:800},
 i:{navigation:'grouped',fast:24,hungry:12,group:3,queenReserve:2300,subReserve:650,share:true},
 j:{navigation:'grouped',fast:32,hungry:24,group:4,queenReserve:2000,subReserve:650},
 f:{navigation:'probe',fast:8,hungry:4,retries:3,queenReserve:4000,subReserve:1000},
};
function checked(nav,fast,hungry,chunk){
 // Both urgency modes share the direction-specific path. r0=stop-on-food,
 // r1=chunks remaining, r2=temporary, r3=turn budget, r5=initial direction.
 // r4, r6 and r7 are untouched; restore r2/r3 before returning.
 const f=line('fast_stride:','mov 0 -> r0','mov '+Math.ceil(fast/chunk)+' -> r1','goto checked_dispatch if r7');
 let body=line('stride:','mov 1 -> r0','mov '+Math.ceil(hungry/chunk)+' -> r1','checked_dispatch:','mov 8 -> r3');
 // Direction register is in numeric 0,1,2,3,5,6,7,8 order. A balanced branch tree.
 function dispatch(ds){
  if(ds.length===1)return line('goto checked_'+ds[0]+' if r7');
  const mid=ds.length>>1,pivot=ds[mid],label='dispatch_'+pivot+'_'+ds.length;
  return line('mov '+pivot+' -> r2','set-ge r5, r2 -> r2','goto '+label+' if r2')+dispatch(ds.slice(0,mid))+line(label+':')+dispatch(ds.slice(mid));
 }
 body+=dispatch([0,1,2,3,5,6,7,8]);
 for(const [i,d] of dirs.entries()){
  const k=nums[i],next=nums[(i+1)%8];
  body+=line('checked_'+k+':');
  for(let n=0;n<chunk;n++)body+=line('goto turn_'+k+' if '+d+'-tags','move '+d,'mul here-energy, r0 -> r2','goto checked_done if r2');
  body+=line('sub r1, r7 -> r1','goto checked_'+k+' if r1','goto checked_done if r7','turn_'+k+':','sub r3, r7 -> r3','goto checked_'+next+' if r3','goto checked_done if r7');
 }
 body+=line('checked_done:','mov ENEMY -> r2','mov 0 -> r3','goto loop if r7');
 return [f,body];
}
function probe(fast,hungry,retries,full){
 // Free coordinate queries detect a failed first move. Retry a bounded number
 // of independent headings; then use a short burst, sampling progress in
 // groups of four rather than paying a long stream of blocked attempts.
 function part(mode,n){
  const stop=mode==='hungry',label=stop?'stride':'fast_stride',prefix='probe_'+mode;
  let s=line(label+':','mov '+retries+' -> r4',prefix+'_try:','position -> r0, r1','move r5','position -> r2, r3','set-e r0, r2 -> r0','set-e r1, r3 -> r1','mul r0, r1 -> r0','goto '+prefix+'_blocked if r0');
  if(stop)s+=line('goto probe_done if here-energy');
  let left=n-1;
  while(left>0){
   const group=Math.min(4,left);left-=group;
   if(left>0)s+=line('position -> r0, r1');
   for(let k=0;k<group;k++){s+=line('move r5');if(stop)s+=line('goto probe_done if here-energy');}
   if(left>0)s+=line('position -> r2, r3','set-e r0, r2 -> r0','set-e r1, r3 -> r1','mul r0, r1 -> r0','goto probe_done if r0');
  }
  s+=line('goto probe_done if r7',prefix+'_blocked:','sub r4, r7 -> r4','goto '+prefix+'_retry if r4','goto probe_done if r7',prefix+'_retry:')+pick()+line('goto '+prefix+'_try if r7');
  return s;
 }
 return [part('fast',fast),part('hungry',hungry)+line('probe_done:','mov ENEMY -> r2','mov 0 -> r3','mov '+full+' -> r4','goto loop if r7')];
}
function grouped(fast,hungry,group,full){
 function part(stop,n){
  const prefix=stop?'hungry_group':'fast_group';
  let s=line(stop?'stride:':'fast_stride:','mov '+Math.ceil(n/group)+' -> r4',prefix+':','position -> r0, r1');
  for(let k=0;k<group;k++){s+=line('move r5');if(stop)s+=line('goto grouped_done if here-energy');}
  s+=line('position -> r2, r3','set-e r0, r2 -> r0','set-e r1, r3 -> r1','mul r0, r1 -> r0','goto '+prefix+'_turn if r0',prefix+'_continue:','sub r4, r7 -> r4','goto '+prefix+' if r4','goto grouped_done if r7',prefix+'_turn:')+pick()+line('goto '+prefix+'_continue if r7');
  return s;
 }
 return [part(false,fast),part(true,hungry)+line('grouped_done:','mov ENEMY -> r2','mov 0 -> r3','mov '+full+' -> r4','goto loop if r7')];
}
function short(fast,hungry){
 return [line('fast_stride:',...Array(fast).fill('move r5'),'goto loop if r7'),line('stride:',...Array.from({length:hungry},()=>['move r5','goto loop if here-energy']).flat(),'goto loop if r7')];
}
function transform(source,p,champion){
 const cls=A.compileClass(source,C.STAGE15_HISTORICAL),name=cls.name,size=cls.size;
 if(name==='builder'){
  // Keep earthworks and local priority-aid protocol, using free explicit
  // comparisons for structural tags and the existing free position query.
  return source.replace(/sub ([\w-]+-tags), (r[0-7]) -> (r[0-7])\n    goto ([\w-]+) if \3/g,'set-ne $1, $2 -> $3\n    goto $4 if $3');
 }
 let s=source;
 // Detection no longer needs a stored target direction: strike already rechecks
 // every neighbor. Compact free equality branches reduce both latency and code cost.
 s=s.replace(/    sub ([\w-]+-tags), r2 -> r0\n    goto enemy_next\d+ if r0\n    mov \d+ -> r5\n    goto fight if r7\nenemy_next\d+:\n/g,'    set-e $1, r2 -> r0\n    goto fight if r0\n');
 // r3 was identically zero at food decision sites. A direct branch suffices;
 // structural tag checks still precede every local food choice.
 s=s.replace(/    set-g ([\w-]+-energy), r3 -> r0\n    goto (food\d+) if r0/g,'    goto $2 if $1');
 s=s.replace(/    sub ([\w-]+-tags), (r[0-7]) -> (r[0-7])\n    goto ([\w-]+) if \3/g,'    set-ne $1, $2 -> $3\n    goto $4 if $3');
 // Eliminate the 9-way sample with a biased centre-to-east remapping.
 s=s.replace(/    mov 9 -> r0\n    rand r0 -> r5\n    mov 4 -> r0\n    sub r5, r0 -> r0\n    goto (fast_stride|heading) if r0\n    mov 5 -> r5\n/g,pick());
 const full=Number(s.match(/mov (\d+) -> r4/)[1]);
 const [a,b]=p.navigation==='checked'?checked(true,p.fast,p.hungry,p.chunk):p.navigation==='grouped'?grouped(p.fast,p.hungry,p.group,full):p.navigation==='probe'?probe(p.fast,p.hungry,p.retries,full):short(p.fast,p.hungry);
 s=s.replace(/fast_stride:\n[\s\S]*?(?=roam:\n)/,a);
 s=s.replace(/^stride:\n[\s\S]*?(?=fight:\n)/m,b);
 if(p.share&&champion&&name==='worker'){
  // Use surplus capacity to provision a nearby friendly ant from a rich
  // tile. No blind deposit on empty ground in the solo path.
  let share=line('aid_or_seek:','goto provision if here-energy','goto seek if r7','provision:','energy -> r1','mov '+Math.floor(size*.8)+' -> r0','set-g r1, r0 -> r0','goto provision_scan if r0','goto seek if r7','provision_scan:','mov '+Math.floor(size*.22)+' -> r1');
  for(const [i,d] of dirs.entries())share+=line('set-ne '+d+'-tags, r7 -> r0','goto provision_next'+i+' if r0','deposit '+d+', r1','goto loop if r7','provision_next'+i+':');
  s=s.replace('aid_or_seek:\n',share);
 }
 return s;
}
function recalibrate(c,newClasses,p){
 const cost=n=>C.spawnCost(newClasses[n],C.STAGE15_HISTORICAL);
 for(const f of c.classes){
  const cls=newClasses[A.className(f.source)],name=cls.name;
  let s=f.source;
  if(s.includes('goto birth if r0')){
   let reserve=name==='queen'?p.queenReserve:p.subReserve;
   if(c.id==='engineers'&&name==='governor')reserve=Math.min(reserve,650);
   // Every old hatch label refers to one specific role, possibly after a sand gate.
   const roles=new Map();
   for(const m of s.matchAll(/^hatch(\d+):\n([\s\S]*?)(?=^role_next\d+:)/gm)){
    const child=m[2].match(/\bspawn ([\w-]+), r5/);if(!child)throw Error('No spawn at hatch '+m[1]);roles.set(m[1],child[1]);
   }
   if(!roles.size)throw Error('No hatch roles');
   // Do not make a reproductive slot permanently unaffordable. Make a
   // smaller reserve only for an otherwise impossible expensive slot,
   // but keep at least 150 energy if it is economically feasible.
   const threshold=n=>cost(n)+Math.min(reserve,Math.max(150,cls.size-cost(n)-2));
   s=s.replace(/mov (\d+) -> r0\n    set-g r1, r0 -> r0\n    goto hatch(\d+) if r0/g,(_,old,i)=>'mov '+threshold(roles.get(i))+' -> r0\n    set-g r1, r0 -> r0\n    goto hatch'+i+' if r0');
   const minimum=Math.min(...[...roles.values()].map(threshold));
   s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto birth if r0/,'mov '+minimum+' -> r0\n    set-g r1, r0 -> r0\n    goto birth if r0');
   const fb=s.match(/fallback_birth:\n    spawn ([\w-]+), r5/);
   if(fb)s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto fallback_birth if r0/,'mov '+threshold(fb[1])+' -> r0\n    set-g r1, r0 -> r0\n    goto fallback_birth if r0');
  }
  if(s.includes('goto recruit_scan if r0')){
   // Scout birth must retain a travel reserve. If code expansion precludes
   // an affordable recruitment, the candidate is rejected rather than dead code.
   const amount=cost('scout')+Math.min(150,cls.size-cost('scout')-2);
   if(amount-cost('scout')<90)throw Error('Scout recruitment cannot retain a 90-energy reserve');
   s=s.replace(/mov \d+ -> r0\n    set-g r1, r0 -> r0\n    goto recruit_scan if r0/,'mov '+amount+' -> r0\n    set-g r1, r0 -> r0\n    goto recruit_scan if r0');
  }
  f.source=s;
 }
 return c;
}
function create(original,mode){
 const p=typeof mode==='string'?opts[mode]:mode;if(!p)throw Error('Unknown candidate '+mode);
 const c={...original,classes:original.classes.map(f=>({...f,source:transform(f.source,p,original.id.startsWith('champion'))}))};
 recalibrate(c,A.compileColony(c,C.STAGE15_HISTORICAL).classes,p);
 A.compileColony(c,C.STAGE15_HISTORICAL);return c;
}
module.exports={create,opts};

// Regenerate candidate assembly from the archived Stage-14 sources. Explicit
// six-mode selection is required to avoid replacing trained defaults silently.
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),B=require('../src/colonies');
 const modes=process.argv.slice(2);
 if(modes.length!==6||modes.some(m=>!Object.hasOwn(opts,m)))throw Error('Provide one candidate name for each of the six colonies');
 for(const [i,original] of B.stage14Builtins().entries()){
  const c=create(original,modes[i]),{classes,...metadata}=c,dir=path.join(__dirname,'../tournament/solo-free/colonies',c.id);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'colony.json'),JSON.stringify({...metadata,files:classes.map(f=>f.file),parameters:{candidate:modes[i],...opts[modes[i]]}},null,2)+'\n');
  for(const f of classes)fs.writeFileSync(path.join(dir,f.file),f.source);
 }
 require('./embed-free').embed();
}
