'use strict';
// This exercises the actual classic scripts and DOM event handlers in a minimal simulated DOM.
// It is NOT a browser-rendering or visual-layout test.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..');
class Element {
 constructor(tag='div'){
   this.tagName=tag.toUpperCase();this.value='';this.textContent='';this.children=[];this.events={};this.style={};this.attrs={};this.disabled=false;this.checked=false;this.hidden=false;this.readOnly=false;
   this.bounds={left:100,top:60,width:840,height:560};this.transforms=[];this.scrollTop=0;this.scrollLeft=0;this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x),toggle:(x,v)=>v===undefined?(this.classes.has(x)?!this.classes.delete(x):Boolean(this.classes.add(x))):(v?this.classes.add(x):this.classes.delete(x))};
 }
 append(...els){this.children.push(...els);}
 replaceChildren(...els){this.children=[...els];}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(e,fn){(this.events[e]??=[]).push(fn);}
 dispatchEvent(e){for(const fn of this.events[e.type]||[])fn(e);}
 click(){if(!this.disabled)this.dispatchEvent({type:'click'});}
 focus(){this.focused=true;}
 getBoundingClientRect(){return this.bounds;}
 getContext(){return {setTransform:(...args)=>this.transforms.push(args),fillRect(){},beginPath(){},arc(){},stroke(){},fill(){},moveTo(){},lineTo(){}};}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
function harness(mode='sandbox',storage=new Map()){
 const html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),elements=new Map();
 for(const m of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/gi)){
   const el=new Element(m[1]);const value=/\bvalue="([^"]*)"/.exec(m[2]);if(value)el.value=value[1];
   elements.set(m[3],el);
 }
 const $=id=>{assert.ok(elements.has(id),'Missing HTML element '+id);return elements.get(id);};
 $('board').parentElement=new Element();
 const raf=[],timers=new Map();let timer=0,now=1,simulation;
 const box=vm.createContext({
   document:{getElementById:$,createElement:tag=>new Element(tag)},window:{devicePixelRatio:1,addEventListener(){}},
   requestAnimationFrame:cb=>{raf.push(cb);return raf.length;},setTimeout:cb=>{timers.set(++timer,cb);return timer;},clearTimeout:id=>timers.delete(id),
   localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},performance:{now:()=>now},
   structuredClone,console,Event:class{constructor(type){this.type=type;}},prompt:()=> 'renamed',confirm:()=>true
 });
 for(const m of html.matchAll(/<script defer src="([^"]+)"><\/script>/g)){
   vm.runInContext(fs.readFileSync(path.join(dir,m[1]),'utf8'),box,{filename:m[1]});
   if(m[1]==='src/engine.js'){const api=box.AntGame.Engine;box.AntGame.Engine={...api,Simulation:class extends api.Simulation{constructor(...args){super(...args);simulation=this;}}};}
 }
 if(mode==='sandbox')$('mode-toggle').click();
 return {$,box,storage,sim:()=>simulation,frame:ms=>{now+=ms;const callbacks=raf.splice(0);for(const cb of callbacks)cb(now);},flush:()=>{for(const cb of timers.values())cb();timers.clear();}};
}
test('standalone scripts load in a browser-like context and wire match, editor, and config controls',()=>{
 const h=harness(),{$}=h;
 assert.equal($('cycle').textContent,'0');
 assert.match($('match-status').textContent,/Ready/);
 assert.match($('compile-message').textContent,/valid/);
 assert.equal($('source').readOnly,true);
 $('step').click();assert.equal($('cycle').textContent,'1');
 $('play').click();assert.equal($('play').textContent,'Pause');h.frame(50);h.frame(100);$('play').click();
 assert.ok(Number($('cycle').textContent)>1);assert.equal($('play').textContent,'Resume');
 assert.equal($('editor-toggle').textContent,'<');assert.equal($('editor-toggle').attrs['aria-label'],'Collapse editor');
 $('editor-toggle').click();assert.ok($('workspace').classes.has('collapsed'));assert.equal($('editor-toggle').textContent,'>');assert.equal($('editor-toggle').attrs['aria-expanded'],'false');assert.equal($('editor-toggle').attrs['aria-label'],'Expand editor');
 $('editor-toggle').click();assert.ok(!$('workspace').classes.has('collapsed'));assert.equal($('editor-toggle').textContent,'<');assert.equal($('editor-toggle').attrs['aria-expanded'],'true');
 $('duplicate').click();assert.equal($('source').readOnly,false);assert.match($('colony-name').value,/copy/);
 $('add-class').click();assert.match($('source').value,/\.class worker1/);
 $('rename-class').click();assert.match($('source').value,/\.class renamed/);
 const valid=$('source').value;
 $('source').value=valid+'\ninvalid-op';$('source').dispatchEvent({type:'input'});h.flush();assert.match($('compile-message').textContent,/Unknown instruction/);
 $('restart').click();assert.match($('match-status').textContent,/Match not started/);assert.equal($('play').disabled,true);
 $('source').value=valid;$('source').dispatchEvent({type:'input'});h.flush();$('validate').click();assert.match($('compile-message').textContent,/valid/);
 $('restart').click();assert.equal($('cycle').textContent,'0');assert.equal($('play').disabled,false);
 $('delete-class').click();assert.match($('compile-message').textContent,/valid/);
 $('open-settings').click();assert.equal($('settings-dialog').open,true);
 const settings=JSON.parse($('config-json').value);settings.costs.move=7;$('config-json').value=JSON.stringify(settings);$('apply-settings').click();
 assert.equal($('settings-dialog').open,false);assert.match($('match-status').textContent,/pending/);
 $('reference').click();assert.equal($('reference-dialog').open,true);assert.ok($('opcode-reference').children.length>=30);
 $('restart').click();$('seed').value='different';$('seed').dispatchEvent({type:'input'});$('step').click();
 assert.match($('map-info').textContent,/different/);assert.equal($('cycle').textContent,'1');
});
test('Federation is selectable and exposes all five class files',()=>{
 const {$}=harness();assert.equal($('colony-a').children.length,7);
 $('colony-a').value='federation';$('colony-a').dispatchEvent({type:'change'});
 $('restart').click();assert.equal($('cycle').textContent,'0');assert.match($('compile-message').textContent,/valid/);
 assert.equal($('queen-class').children.length,5);
});

test('Empire is selectable with all five memory-enabled class files',()=>{
 const {$}=harness();assert.equal($('colony-a').children.length,7);
 $('colony-a').value='empire';$('colony-a').dispatchEvent({type:'change'});
 $('restart').click();assert.equal($('cycle').textContent,'0');assert.match($('compile-message').textContent,/valid/);
 assert.equal($('queen-class').children.length,5);
 $('step').click();assert.equal($('cycle').textContent,'1');
});

test('map presets can be selected, restarted and synchronized with settings',()=>{
 const {$}=harness();
 assert.match($('cycle-limit').textContent,/32,000/);
 for(const [id,name] of [['desert','Desert'],['maze','Maze'],['rich-cave','Rich Cave']]){
  $('map-type').value=id;$('map-type').dispatchEvent({type:'change'});
  $('restart').click();assert.match($('map-info').textContent,new RegExp(name));assert.equal($('cycle').textContent,'0');
  $('open-settings').click();assert.equal(JSON.parse($('config-json').value).world.type,id);
  $('apply-settings').click();
 }
});

test('Engineers is selectable with its six editable class files including Builder',()=>{
 const {$}=harness();assert.equal($('colony-a').children.length,7);
 $('colony-a').value='engineers';$('colony-a').dispatchEvent({type:'change'});
 $('restart').click();assert.match($('compile-message').textContent,/valid/);
 assert.equal($('queen-class').children.length,6);
 assert.ok($('queen-class').children.some(x=>x.value==='builder'));
 $('step').click();assert.equal($('cycle').textContent,'1');
});

function screenPoint(h,ant){
 const board=h.$('board'),sim=h.sim(),[s,,,sy,x,y]=board.transforms.at(-2);
 return {x:board.bounds.left+x+(ant.tile%sim.world.width+.5)*s,y:board.bounds.top+y+(Math.floor(ant.tile/sim.world.width)+.5)*sy};
}
function pointer(board,type,point,button=0){
 board.dispatchEvent({type,button,pointerId:1,clientX:point.x,clientY:point.y,preventDefault(){}});
}
function clickBoard(board,p){pointer(board,'pointerdown',p);pointer(board,'pointerup',p);}

test('wide editor tabs, collapse and camera preserve source and cycle state',()=>{
 const h=harness(),{$}=h;const board=$('board');
 assert.equal($('panel-code').hidden,false);
 $('duplicate').click();
 const source=$('source').value+'\n; <markup> retained';
 $('source').value=source;$('source').dispatchEvent({type:'input'});h.flush();
 assert.match($('source-highlight').innerHTML,/tok-comment">; &lt;markup&gt; retained/);
 $('source').scrollTop=170;$('source').scrollLeft=30;$('source').dispatchEvent({type:'scroll'});
 assert.equal($('source-highlight').scrollTop,170);assert.equal($('source-highlight').scrollLeft,30);assert.equal($('line-numbers').scrollTop,170);
 const initial=h.sim().snapshot();
 $('tab-stats').click();assert.equal($('panel-stats').hidden,false);assert.equal($('panel-code').hidden,true);
 $('tab-stats').dispatchEvent({type:'keydown',key:'ArrowLeft',preventDefault(){}});
 assert.equal($('panel-debug').hidden,false);assert.equal($('tab-debug').focused,true);
 $('tab-code').click();$('editor-toggle').click();assert.equal($('menu-body').hidden,true);
 board.bounds={...board.bounds,width:1200,height:700};h.frame(1);
 $('zoom-in').click();assert.equal($('zoom-level').textContent,'125%');
 const fit=board.transforms.at(-2);
 pointer(board,'pointerdown',{x:500,y:400});pointer(board,'pointermove',{x:550,y:430});pointer(board,'pointerup',{x:550,y:430});
 assert.notDeepEqual(board.transforms.at(-2),fit);assert.equal($('debug-content').hidden,true);
 $('zoom-fit').click();assert.equal($('zoom-level').textContent,'100%');
 $('editor-toggle').click();assert.equal($('panel-code').hidden,false);assert.equal($('source').value,source);
 assert.deepEqual(h.sim().snapshot(),initial);
});

test('zoomed ant selection pauses, reads match source, and steps all ants deterministically',()=>{
 const h=harness(),{$,box}=h,board=$('board');
 $('play').click();h.frame(100);h.frame(100);
 const sim=h.sim(),ant=sim.ants.get(1),cycle=sim.cycle;
 const independent=new (Object.getPrototypeOf(box.AntGame.Engine.Simulation))({colonies:box.AntGame.Colonies.builtins().slice(0,2)});
 independent.advance(cycle+1);
 const p=screenPoint({$:h.$,sim:()=>sim},ant);
 board.dispatchEvent({type:'wheel',clientX:p.x,clientY:p.y,deltaY:-400,deltaMode:0,preventDefault(){}});
 const hit=screenPoint({$:h.$,sim:()=>sim},ant);
 clickBoard(board,hit);
 assert.equal($('play').textContent,'Resume');assert.equal($('panel-debug').hidden,false);
 assert.match($('debug-ant').textContent,/#1/);
 assert.match($('debug-next').textContent,new RegExp('L'+ant.cls.code[ant.ip].line+'\\b'));
 assert.equal($('debug-program').children[ant.cls.code[ant.ip].line-1].classes.has('current'),true);
 assert.equal(sim.cycle,cycle);
 const beforeLine=ant.cls.code[ant.ip].line;
 $('step').click();assert.equal(sim.cycle,cycle+1);assert.equal($('hud-cycle').textContent,String(cycle+1));
 assert.match($('debug-last').textContent,new RegExp('attempted L'+beforeLine+'\\b'));
 assert.equal($('debug-program').children[ant.cls.code[ant.ip].line-1].classes.has('current'),true);
 assert.deepEqual(sim.snapshot(),independent.snapshot());
 $('focus-ant').click();assert.ok(parseInt($('zoom-level').textContent)>=400);
 $('tab-code').click();$('duplicate').click();const source=$('source').value+'\n; pending edit';
 $('source').value=source;$('source').dispatchEvent({type:'input'});h.flush();
 $('tab-debug').click();assert.ok(!$('debug-program').children.some(row=>row.innerHTML?.includes('pending edit')));
 $('restart').click();assert.equal($('debug-content').hidden,true);assert.equal($('zoom-level').textContent,'100%');
});

test('a comatose ant remains selectable and reports no next instruction',()=>{
 const h=harness(),{$}=h,sim=h.sim(),ant=sim.ants.get(1),board=$('board');
 sim.setEnergy(ant,0);
 clickBoard(board,screenPoint(h,ant));
 assert.match($('debug-status').textContent,/Comatose/);
 assert.match($('debug-next').textContent,/waiting for revival/);
 $('step').click();
 assert.match($('debug-last').textContent,/no instruction/);
 assert.equal($('debug-program').children.some(row=>row.classes.has('current')),false);
});

test('inspection survives movement and explicitly reports removal of the selected ID',()=>{
 const h=harness(),{$,box}=h,sim=h.sim(),ant=sim.ants.get(1),other=sim.ants.get(2),w=sim.world;
 const C=box.AntGame.Config,A=box.AntGame.Assembler,W=box.AntGame.World;
 const [x,y]=W.coords(w,ant.tile);
 const dir=C.DX.findIndex((dx,d)=>d!==4&&W.index(w,x+dx,y+C.DY[d])>=0&&w.blocked[W.index(w,x+dx,y+C.DY[d])]===0&&w.occupied[W.index(w,x+dx,y+C.DY[d])]===-1);
 assert.ok(dir>=0);
 // Deterministic fixture: set one actual compiled move, retain the full real tick/commit path.
 ant.cls=A.compileClass('.class queen\n.size '+ant.size+'\n.memory 0\nmove '+dir,sim.config);
 ant.ip=0;
 const dest=W.index(w,x+C.DX[dir],y+C.DY[dir]);
 clickBoard($('board'),screenPoint(h,ant));$('step').click();
 assert.equal(ant.tile,dest);assert.match($('debug-state').textContent,/\* Position/);assert.match($('debug-ant').textContent,/#1/);
 // The opposing ant now attacks the comatose target from its vacated adjacent tile.
 sim.setEnergy(ant,0);
 w.occupied[other.tile]=-1;other.tile=W.index(w,x,y);w.occupied[other.tile]=other.id;
 other.cls=A.compileClass('.class queen\n.size '+other.size+'\n.memory 0\nattack '+dir,sim.config);other.ip=0;
 $('step').click();
 assert.equal(sim.ants.has(1),false);
 assert.match($('debug-status').textContent,/Eliminated at cycle 2.*last pre-cycle state/);
 assert.equal($('debug-next').textContent,'No next instruction');assert.equal($('focus-ant').disabled,true);
});

test('stepping an inspected cycle-zero ant does not silently restart for pending edits',()=>{
 const h=harness(),{$}=h,sim=h.sim();
 clickBoard($('board'),screenPoint(h,sim.ants.get(1)));
 $('tab-code').click();$('duplicate').click();
 const source=$('source').value+'\n; changed';
 $('source').value=source;$('source').dispatchEvent({type:'input'});h.flush();
 $('tab-debug').click();$('step').click();
 assert.equal(h.sim(),sim);assert.equal(sim.cycle,1);assert.equal($('debug-content').hidden,false);
 assert.match($('match-status').textContent,/pending/);
});

test('Stats shows every opcode with actual fees by colony and resets on restart',()=>{
 const h=harness(),{$,box}=h;
 $('tab-stats').click();const rows=$('instruction-fees').children;
 assert.equal(rows.length,box.AntGame.Config.OP_NAMES.length);
 const expected=()=>h.sim().stats().instructionFees;
 const check=()=>{
  const fees=expected();
  for(const row of rows){
   const op=row.children[0].textContent,a=fees[0][op],b=fees[1][op];
   assert.deepEqual(row.children.slice(1).map(cell=>cell.textContent),[a,b,a+b].map(n=>n.toLocaleString('en-US')));
  }
  assert.equal($('instruction-fee-total').textContent,h.sim().metrics.fees.toLocaleString('en-US'));
 };
 check();for(let i=0;i<100&&h.sim().metrics.fees===0;i++)$('step').click();check();
 assert.ok(h.sim().metrics.fees>0);
 for(const op of box.AntGame.Config.FREE_OPS)assert.equal(expected()[0][op],0);
 $('editor-toggle').click();$('step').click();$('editor-toggle').click();check();
 $('restart').click();check();assert.equal($('instruction-fee-total').textContent,'0');
});
test('Watchers is selectable, exposes eyesight-bearing coordinator source and spawn cost',()=>{
 const {$}=harness();
 $('colony-a').value='watchers';$('colony-a').dispatchEvent({type:'change'});
 assert.equal($('queen-class').children.length,3);
 const tabs=$('file-tabs').children;
 const coordinator=tabs.find(x=>x.textContent==='coordinator.ant');assert.ok(coordinator);coordinator.click();
 assert.match($('source').value,/\.eyesight 4/);assert.match($('code-summary').textContent,/eyesight 4/);assert.match($('compile-message').textContent,/valid/);
});

test('match status and result overlay distinguish military and resource victory',()=>{
 const h=harness(),{$}=h;
 $('open-settings').click();const cfg=JSON.parse($('config-json').value);cfg.limits.maxCycles=1;
 // A copied stage19 settings document is upgraded in the interactive UI.
 delete cfg.victoryMode;$('config-json').value=JSON.stringify(cfg);$('apply-settings').click();$('restart').click();
 let sim=h.sim();assert.equal(sim.config.victoryMode,'military-or-resources');
 sim.setEnergy(sim.ants.get(2),100);$('step').click();
 assert.match($('match-status').textContent,/Resource victory/);
 assert.match($('board-result').children[0].children[0].textContent,/Resource victory/);
 $('restart').click();sim=h.sim();sim.setEnergy(sim.ants.get(2),0);$('step').click();
 assert.match($('match-status').textContent,/Military victory/);
 assert.match($('board-result').children[0].children[0].textContent,/Military victory/);
});

test('campaign is the default, uses a solo queen, validates size and persists source across unlock, retry and reload',()=>{
 const h=harness('campaign'),{$,box}=h;
 assert.equal($('campaign-bar').hidden,false);assert.match($('campaign-name').textContent,/First Harvest/);
 assert.equal(h.sim().ants.size,1);assert.equal($('hud-team-b').hidden,true);
 assert.equal($('source').readOnly,false);assert.equal($('open-settings').disabled,true);assert.equal($('campaign-next').disabled,true);
 assert.equal($('campaign-level').children.length,13);assert.equal($('campaign-level').children[1].disabled,true);
 $('source').value=$('source').value.replace('16000','17000');$('source').dispatchEvent({type:'input'});h.flush();
 assert.match($('compile-message').textContent,/16000/);$('restart').click();assert.match($('match-status').textContent,/not started/);
 const source=box.AntGame.Colonies.starter('queen').replace('.size 200','.size 16000');
 $('source').value=source;$('source').dispatchEvent({type:'input'});h.flush();$('restart').click();
 const s=h.sim();assert.equal(s.ants.size,1);s.advance(7999);$('step').click();
 assert.equal(s.result.passed,true);assert.match($('match-status').textContent,/Level cleared/);
 assert.equal($('campaign-next').disabled,false);assert.equal($('campaign-level').children[1].disabled,false);
 assert.equal(JSON.parse(h.storage.get('ant-game-campaign-v1')).completed,1);
 $('campaign-next').click();assert.match($('campaign-name').textContent,/Broken Paths/);
 assert.equal($('source').value,source);assert.equal(h.sim().cycle,0);assert.equal(h.sim().ants.size,1);
 $('step').click();$('restart').click();assert.equal(h.sim().cycle,0);
 const reload=harness('campaign',h.storage);assert.match(reload.$('campaign-name').textContent,/Broken Paths/);assert.equal(reload.$('source').value,source);
 reload.$('mode-toggle').click();assert.equal(reload.$('campaign-bar').hidden,true);assert.equal(reload.sim().ants.size,2);
 reload.$('mode-toggle').click();assert.equal(reload.$('source').value,source);assert.equal(reload.sim().ants.size,1);
 reload.$('campaign-level').value='1';reload.$('campaign-level').dispatchEvent({type:'change'});assert.match(reload.$('campaign-name').textContent,/First Harvest/);
 assert.equal(JSON.parse(h.storage.get('ant-game-campaign-v1')).completed,1);
});

test('campaign runtime fault and final-completion UI match shared evaluator',()=>{
 const h=harness('campaign'),{$}=h;
 $('source').value='.class queen\n.size 16000\n.memory 0\nmov 0 -> r0\ndiv r0, r0 -> r1';$('source').dispatchEvent({type:'input'});h.flush();$('restart').click();$('step').click();$('step').click();
 assert.match($('match-status').textContent,/Level failed.*Runtime fault/);assert.equal($('campaign-next').disabled,true);
 const p=h.box.AntGame.Campaign.freshProgress();p.completed=12;p.level=13;
 const end=harness('campaign',new Map([['ant-game-campaign-v1',JSON.stringify(p)]]));
 const sim=end.sim();sim.setEnergy(sim.ants.get(2),0);end.$('step').click();
 assert.equal(sim.result.passed,true);assert.match(end.$('match-status').textContent,/Campaign complete — 13\/13/);assert.equal(end.$('campaign-next').disabled,true);
 assert.equal(JSON.parse(end.storage.get('ant-game-campaign-v1')).completed,13);
});
