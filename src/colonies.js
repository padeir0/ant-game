(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./champions.js'):root.AntGame.Champions,node?require('./challenger.js'):root.AntGame.Challenger,node?require('./empire.js'):root.AntGame.Empire);
 if(node)module.exports=api;else root.AntGame.Colonies=api;
})(globalThis,function(champions,challenger,empire){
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
 function builtins(){return copy([...champions,challenger,empire]);}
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
 return Object.freeze({builtins,legacyBuiltins,starter});
});
