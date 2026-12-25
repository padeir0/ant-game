(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./champions.js'):root.AntGame.Champions,node?require('./challenger.js'):root.AntGame.Challenger,node?require('./empire.js'):root.AntGame.Empire,node?require('./engineers.js'):root.AntGame.Engineers,node?require('./solo-tuned.js'):root.AntGame.SoloTuned,node?require('./solo-free.js'):root.AntGame.SoloFree,node?require('./visual-colonies.js'):root.AntGame.VisualColonies,node?require('./competitive-colonies.js'):root.AntGame.CompetitiveColonies);
 if(node)module.exports=api;else root.AntGame.Colonies=api;
})(globalThis,function(champions,challenger,empire,engineers,tuned,free,visual,competitive){
 'use strict';
 const queen=(worker,size,threshold)=>`.class queen
.size ${size}
.memory 0
; A queen is simply a large ant. Try a random neighboring tile.
.const NINE 9
.const LOW ${threshold}
start:
    mov 1 -> r7
    energy -> r0
    mov LOW -> r1
    set-l r0, r1 -> r2
    goto refuel if r2
    mov NINE -> r0
    rand r0 -> r1
    spawn ${worker}, r1
    goto start if r7
refuel:
    harvest
    goto start if r7
`;
 const gatherer=`.class scout
.size 250
.memory 2
; Small foragers: replenish often and roam; attack a random neighbor.
.const NINE 9
start:
    mov 1 -> r7
loop:
    harvest
    mov NINE -> r0
    rand r0 -> r1
    attack r1
    move r1
    goto loop if r7
`;
 const directions=['top-left','top','top-right','left','right','bottom-left','bottom','bottom-right'];
 const raider=`.class raider
.size 420
.memory 0
; Scan the immediate neighborhood for enemy ants before moving.
.const NINE 9
start:
    mov 1 -> r7
    mov TILE_BASE -> r6
    mov ENEMY -> r5
loop:
    harvest
`+directions.map((d,i)=>`    mod ${d}, r6 -> r0
    set-e r0, r5 -> r0
    goto hit${i} if r0`).join('\n')+`
    mov NINE -> r0
    rand r0 -> r1
    move r1
    goto loop if r7
`+directions.map((d,i)=>`hit${i}:
    attack ${d}
    goto loop if r7`).join('\n')+'\n';
 const builtin=[
   {id:'wanderers',name:'Wanderers',description:'Small, numerous scouts that roam, harvest and attack opportunistically.',queen:'queen',
     classes:[{file:'queen.ant',source:queen('scout',8000,315)},{file:'scout.ant',source:gatherer}]},
   {id:'sentinels',name:'Sentinels',description:'Larger ants that inspect all eight neighboring tiles for threats.',queen:'queen',
     classes:[{file:'queen.ant',source:queen('raider',8000,530)},{file:'raider.ant',source:raider}]}
 ];
 const copy=x=>JSON.parse(JSON.stringify(x));
 function archivedBuiltins(){return copy([...champions,challenger,empire]);}
 // The archived strategies use encoded tile observations. Migrate only their
 // known source patterns, preserving each instruction count and all labels.
 const dir='(?:top-left|top-right|bottom-left|bottom-right|top|bottom|left|right|here)';
 function migrateSource(source){
   return source.split('\n').map(line=>{
     const code=line.split(';')[0];
     if(new RegExp('^\\s*mod '+dir+', r6 -> r0\\s*$').test(code))return line.replace(new RegExp('mod ('+dir+'), r6 -> r0'),'mov $1-tags -> r0');
     if(/^\s*set-g here, r7 -> r0\s*$/.test(code))return line.replace('set-g here, r7 -> r0','mov here-energy -> r0');
     if(new RegExp('^\\s*set-g '+dir+', r2 -> r0\\s*$').test(code))return line.replace(new RegExp('set-g ('+dir+'), r2'),'set-g $1-energy, r2');
     if(/^\s*mov (160|240|320) -> r2\s*$/.test(code))return line.replace(/mov (160|240|320) -> r2/,(_,n)=>'mov '+Number(n)/8+' -> r2');
     if(/^\s*mark r0\s*$/.test(code))return line.replace('mark r0','mark r0, 240');
     return line;
   }).join('\n');
 }
 function terrainBuiltins(){return archivedBuiltins().map(c=>({...c,classes:c.classes.map(f=>({...f,source:migrateSource(f.source)}))}));}
 function preSoloBuiltins(){return [...terrainBuiltins(),copy(engineers)];}
 function stage14Builtins(){return copy(tuned);}
 function stage15Builtins(){return copy(free);}
 function stage16Builtins(){return copy([...free.filter(c=>c.id!=='engineers'),...visual]);}
 // The modern economy changes the seven default policies mechanically only:
 // preserve the old absolute brood reserve and match queen capacity-dependent
 // combat/harvest thresholds to the new size. No historical source is mutated.
 function economySource(source,queen){
   let s=source.replace(/(^    mov )(\d+)( -> r0\n    set-g r1, r0 -> r0\n    goto (?:birth|hatch[\w-]+|fallback_birth|recruit_scan) if r0$)/gm,
     (_,a,n,b)=>a+(Number(n)+14)+b);
   if(queen)s=s.replace(/^\.size 8000$/m,'.size 16000')
     .replaceAll('mov 7960 -> r4','mov 15960 -> r4')
     .replace('fight:\n    energy -> r1\n    mov 6400 -> r0','fight:\n    energy -> r1\n    mov 12800 -> r0')
     .replace('strike_room:\n    mov 3200 -> r1','strike_room:\n    mov 6400 -> r1');
   return s;
 }
 function stage17Builtins(){return stage16Builtins().map(c=>({...c,classes:c.classes.map(f=>({...f,source:economySource(f.source,isQueenClass(c,f.source))}))}));}
 function builtins(){return copy(competitive);}
 function isQueenClass(c,source){return /^\s*\.class\s+([A-Za-z_][A-Za-z0-9_-]*)/m.exec(source)?.[1]===c.queen;}
 function legacyBuiltins(){return copy(builtin);}
 function starter(name='worker'){
   return `.class ${name}
.size 200
.memory 0
.const NINE 9
start:
    mov 1 -> r7
loop:
    harvest
    mov NINE -> r0
    rand r0 -> r1
    move r1
    goto loop if r7
`;
 }
 return Object.freeze({builtins,stage17Builtins,stage16Builtins,stage15Builtins,stage14Builtins,terrainBuiltins,preSoloBuiltins,archivedBuiltins,legacyBuiltins,starter,migrateSource});
});
