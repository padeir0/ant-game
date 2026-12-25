(function(){
 'use strict';
 const {Config:C,Assembler:A,World:W,Engine:E,Colonies:B}=globalThis.AntGame;
 const $=id=>document.getElementById(id), text=(id,value)=>{$(id).textContent=String(value);};
 const fmt=n=>new Intl.NumberFormat('en-US').format(n);
 const builtins=B.builtins(), builtinIds=new Set(builtins.map(x=>x.id));
 let custom=[];
 try{
   const loaded=JSON.parse(localStorage.getItem('ant-game-colonies-v1')||'[]');
   if(Array.isArray(loaded))custom=loaded.filter(x=>x&&typeof x.id==='string'&&!builtinIds.has(x.id)&&typeof x.name==='string'&&typeof x.queen==='string'&&Array.isArray(x.classes)&&x.classes.length&&x.classes.every(f=>f&&typeof f.source==='string'&&typeof f.file==='string')).slice(0,60);
 }catch{}
 const state={selected:[builtins[0].id,builtins[1].id],editSide:0,fileIndex:0,cfg:C.validate(),sim:null,running:false,
   dirty:false,blocked:false,lastTime:0,accum:0,showEditor:true};
 const all=()=>[...builtins,...custom], colony=id=>all().find(c=>c.id===id);
 const editing=()=>colony(state.selected[state.editSide]);
 const readOnly=()=>builtinIds.has(editing().id);
 const file=()=>editing().classes[state.fileIndex];
 function option(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o;}
 function save(){
   try{localStorage.setItem('ant-game-colonies-v1',JSON.stringify(custom));return true;}catch{return false;}
 }
 function setStatus(message,error=false){const e=$('match-status');e.textContent=message;e.classList.toggle('error',error);}
 function status(){
   if(state.blocked)return;
   if(!state.sim){setStatus('Ready to create a match.');return;}
   const result=state.sim.result;
   const suffix=state.dirty?' · Changes pending — restart to apply.':'';
   if(result)setStatus((result.winner===null?'Draw':state.sim.colonies[result.winner].name+' wins')+' — '+result.reason+suffix);
   else setStatus((state.running?'Running':state.sim.cycle===0?'Ready — start or step the simulation.':'Paused')+suffix);
 }
 function markDirty(){state.dirty=true;status();}
 function renderPickers(){
   for(const [i,id] of ['colony-a','colony-b'].entries()){
     const el=$(id);el.replaceChildren();
     for(const c of all())el.append(option(c.id,c.name+(builtinIds.has(c.id)?'':' (custom)')));
     el.value=state.selected[i];
   }
 }
 function renderTabs(){
   const c=editing(), ro=readOnly();
   const tabs=$('file-tabs');tabs.replaceChildren();
   for(const [i,f] of c.classes.entries()){
     const b=document.createElement('button');b.className='tab '+(i===state.fileIndex?'active':'');b.type='button';b.textContent=A.className(f.source)+'.ant';
     b.setAttribute('role','tab');b.setAttribute('aria-selected',i===state.fileIndex?'true':'false');
     b.addEventListener('click',()=>{state.fileIndex=i;renderEditor();});tabs.append(b);
   }
   const queen=$('queen-class');queen.replaceChildren();
   const names=[...new Set(c.classes.map(f=>A.className(f.source)))];
   if(!names.includes(c.queen))queen.append(option(c.queen,c.queen+' (missing)'));
   for(const name of names)queen.append(option(name,name));
   queen.value=c.queen;queen.disabled=ro;
 }
 function validateEditor(){
   const e=$('compile-message'),summary=$('code-summary');
   try{
     const c=A.compileColony(editing(),state.cfg), current=c.classes[A.className(file().source)];
     e.textContent='All '+Object.keys(c.classes).length+' classes valid.';e.classList.remove('error');
     summary.textContent=current?current.code.length+' instructions · '+fmt(C.spawnCost(current,state.cfg))+' spawn energy':'';
     return true;
   }catch(err){e.textContent=err.message;e.classList.add('error');summary.textContent='';return false;}
 }
 function renderEditor(){
   const c=editing(),ro=readOnly();
   state.fileIndex=Math.max(0,Math.min(state.fileIndex,c.classes.length-1));
   $('edit-side').value=String(state.editSide);
   $('colony-name').value=c.name;$('colony-name').readOnly=ro;
   text('editor-description',ro?c.description||'Built-in colony. Duplicate to edit.':'Custom source files. Edits take effect on restart.');
   $('delete-colony').disabled=ro;$('add-class').disabled=ro||c.classes.length>=state.cfg.limits.maxClasses;
   $('rename-class').disabled=ro;$('delete-class').disabled=ro||c.classes.length===1||A.className(file().source)===c.queen;
   $('source').value=file().source;$('source').readOnly=ro;
   text('file-name',file().file||A.className(file().source)+'.ant');
   renderTabs();validateEditor();
   text('editor-hint',ro?'Duplicate the built-in colony to make your own editable copy.':'Tip: use Tab to indent. The editor never modifies a running match.');
 }
 function setEditor(open){
   state.showEditor=open;$('workspace').classList.toggle('collapsed',!open);
   text('editor-toggle',open?'Hide editor':'Show editor');$('editor-toggle').setAttribute('aria-expanded',String(open));
   requestAnimationFrame(draw);
 }
 function updatePlay(){
   const has=!!state.sim, finished=has&&!!state.sim.result;
   $('play').disabled=!has||finished||state.blocked;$('step').disabled=!has||finished||state.blocked;
   text('play',state.running?'Pause':has&&state.sim.cycle?'Resume':'Start');
 }
 function stop(){state.running=false;state.accum=0;updatePlay();status();}
 function restart(){
   stop();
   try{
     state.sim=new E.Simulation({colonies:state.selected.map(colony),config:state.cfg,seed:$('seed').value.trim()||'ant-game'});
     state.dirty=false;state.blocked=false;state.lastTime=0;state.accum=0;
     $('board').parentElement.style.aspectRatio=state.sim.world.width+' / '+state.sim.world.height;
     draw();updateStats();updatePlay();status();
   }catch(err){
     state.blocked=true;setStatus('Match not started: '+err.message,true);updatePlay();
     if(!state.sim)draw();
   }
 }
 const teamColors=['#f3a04d','#70cad5'];
 function draw(){
   const canvas=$('board'), sim=state.sim, bounds=canvas.getBoundingClientRect();
   if(bounds.width<1||bounds.height<1)return;
   const dpr=Math.min(2,window.devicePixelRatio||1),cw=Math.round(bounds.width*dpr),ch=Math.round(bounds.height*dpr);
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
   const ctx=canvas.getContext('2d');
   ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#19251c';ctx.fillRect(0,0,cw,ch);
   if(!sim)return;
   const w=sim.world;ctx.setTransform(cw/w.width,0,0,ch/w.height,0,0);
   for(let y=0;y<w.height;y++)for(let x=0;x<w.width;x++){
     const i=y*w.width+x;
     ctx.fillStyle=w.blocked[i]===2?'#a1814e':w.blocked[i]?'#4c584c':((x+y)%2?'#202f23':'#1d2b20');
     ctx.fillRect(x+.025,y+.025,.95,.95);
     if(w.blocked[i]){
       ctx.fillStyle=w.blocked[i]===2?'#ccaa6b':'#637061';ctx.fillRect(x+.08,y+.11,.78,.13);
       continue;
     }
     if(w.energy[i]>0){
       const strength=Math.min(1,Math.sqrt(w.energy[i]/sim.config.world.resourceMax));
       ctx.fillStyle='rgba(159,212,104,'+(.3+.65*strength)+')';
       ctx.beginPath();ctx.arc(x+.5,y+.5,.11+.24*strength,0,Math.PI*2);ctx.fill();
     }
     if($('marks').checked&&w.marks[i]!==C.EMPTY){
       ctx.fillStyle='#c39bea';ctx.fillRect(x+.08,y+.08,.20,.20);
     }
   }
   for(const a of sim.ants.values()){
     const [x,y]=W.coords(w,a.tile),color=teamColors[a.team],r=Math.min(.41,.22+.075*Math.log10(Math.max(1,a.size/100)));
     ctx.lineWidth=.09;
     if(a.energy===0){
       ctx.strokeStyle=color;ctx.globalAlpha=.55;ctx.beginPath();ctx.arc(x+.5,y+.5,r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
       ctx.strokeStyle='#111b13';ctx.beginPath();ctx.moveTo(x+.5-r*.6,y+.5+r*.6);ctx.lineTo(x+.5+r*.6,y+.5-r*.6);ctx.stroke();continue;
     }
     ctx.fillStyle='#0d1712';ctx.beginPath();ctx.arc(x+.5,y+.5,r+.055,0,Math.PI*2);ctx.fill();
     ctx.fillStyle=color;ctx.beginPath();ctx.arc(x+.5,y+.5,r,0,Math.PI*2);ctx.fill();
     if(a.cls.name===sim.colonies[a.team].queen){
       ctx.strokeStyle='#f1f4d7';ctx.lineWidth=.07;ctx.beginPath();ctx.arc(x+.5,y+.5,r-.09,0,Math.PI*2);ctx.stroke();
     }
     if(a.cls.name==='builder'){ctx.fillStyle='#f1f4d7';ctx.fillRect(x+.5-.105,y+.5-.105,.21,.21);}
     const d=a.lastDir,dx=C.DX[d],dy=C.DY[d],norm=Math.hypot(dx,dy)||1;
     if(d!==4){ctx.fillStyle='#1d2e23';ctx.beginPath();ctx.arc(x+.5+dx/norm*r*.43,y+.5+dy/norm*r*.43,.085,0,Math.PI*2);ctx.fill();}
   }
   ctx.setTransform(1,0,0,1,0,0);
 }
 function updateStats(){
   if(!state.sim)return;
   const s=state.sim.stats(),sim=state.sim;
   for(const [i,k] of ['a','b'].entries()){
     const t=s.teams[i];text('team-'+k+'-name',sim.colonies[i].name);text('team-'+k+'-count',fmt(t.count));
     text('team-'+k+'-awake',fmt(t.awake)+' active · '+fmt(t.count-t.awake)+' coma');text('team-'+k+'-energy',fmt(t.energy)+' energy');
     $('team-'+k+'-meter').style.width=(t.count?100*t.awake/t.count:0)+'%';
   }
   text('cycle',fmt(s.cycle));text('cycle-limit','/ '+fmt(sim.config.limits.maxCycles));$('cycle-meter').style.width=Math.min(100,s.cycle*100/sim.config.limits.maxCycles)+'%';
   for(const key of ['spawns','kills','harvested','stolen','builds'])text('stat-'+key,fmt(s.metrics[key]));
   text('map-info',(C.MAP_TYPES[sim.config.world.type]?.name||'Archived cave')+' · '+sim.world.width+' × '+sim.world.height+' · seed '+sim.seed);
   text('fault-count',sim.log.length);text('runtime-log',sim.log.length?sim.log.slice(-24).map(x=>'['+x.cycle+'] '+x.message).join('\n'):'No runtime faults.');
   const result=$('board-result');result.hidden=!s.result;
   if(s.result){
     const inner=document.createElement('div');inner.className='result-inner';
     const title=document.createElement('strong');title.textContent=s.result.winner===null?'Draw':sim.colonies[s.result.winner].name+' wins';
     const reason=document.createElement('span');reason.textContent=s.result.reason+' · cycle '+fmt(s.cycle);
     inner.append(title,reason);result.replaceChildren(inner);
   }
 }
 function renderFrame(now){
   if(!state.lastTime)state.lastTime=now;
   const dt=Math.min(120,now-state.lastTime);state.lastTime=now;
   if(state.running&&state.sim){
     state.accum+=dt*Number($('speed').value)/1000;
     let steps=Math.floor(state.accum),done=0;
     const start=performance.now();
     while(steps>0&&!state.sim.result&&done<80&&(done===0||performance.now()-start<12)){
       state.sim.tick();steps--;done++;state.accum--;
     }
     if(done){draw();updateStats();}
     if(state.sim.result)stop();
     // Slow machines may drop wall-clock time, never skip simulation cycles.
     state.accum=Math.min(state.accum,80);
   }
   requestAnimationFrame(renderFrame);
 }
 function makeCustom(base,name){
   const copy=JSON.parse(JSON.stringify(base));
   copy.id='custom-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
   copy.name=name;delete copy.description;custom.push(copy);
   state.selected[state.editSide]=copy.id;state.fileIndex=0;save();renderPickers();renderEditor();markDirty();
 }
 function updateCustom(){
   save();markDirty();
 }
 for(const [i,id] of ['colony-a','colony-b'].entries())$(id).addEventListener('change',()=>{
   state.selected[i]=$(id).value;if(i===state.editSide){state.fileIndex=0;renderEditor();}markDirty();
 });
 $('seed').addEventListener('input',markDirty);
 $('map-type').addEventListener('change',()=>{state.cfg=C.withMap(state.cfg,$('map-type').value);markDirty();validateEditor();});
 $('edit-side').addEventListener('change',()=>{state.editSide=Number($('edit-side').value);state.fileIndex=0;renderEditor();});
 $('editor-toggle').addEventListener('click',()=>setEditor(!state.showEditor));$('editor-close').addEventListener('click',()=>setEditor(false));
 $('duplicate').addEventListener('click',()=>makeCustom(editing(),editing().name+' copy'));
 $('new-colony').addEventListener('click',()=>makeCustom(builtins[0],'New colony '+(custom.length+1)));
 $('delete-colony').addEventListener('click',()=>{
   if(readOnly())return;
   const c=editing();if(!confirm('Delete custom colony "'+c.name+'"?'))return;
   custom=custom.filter(x=>x.id!==c.id);state.selected=state.selected.map((id,i)=>id===c.id?builtins[i].id:id);
   state.fileIndex=0;save();renderPickers();renderEditor();markDirty();
 });
 $('colony-name').addEventListener('change',()=>{
   if(readOnly())return;
   editing().name=$('colony-name').value.trim()||'Untitled colony';updateCustom();renderPickers();renderEditor();
 });
 $('queen-class').addEventListener('change',()=>{if(readOnly())return;editing().queen=$('queen-class').value;updateCustom();renderEditor();});
 $('add-class').addEventListener('click',()=>{
   if(readOnly())return;let n=1;const names=editing().classes.map(f=>A.className(f.source));
   while(names.includes('worker'+n))n++;
   const name='worker'+n;editing().classes.push({file:name+'.ant',source:B.starter(name)});state.fileIndex=editing().classes.length-1;updateCustom();renderEditor();
 });
 $('rename-class').addEventListener('click',()=>{
   if(readOnly())return;
   const c=editing(),old=A.className(file().source),name=prompt('Class name',old)?.trim();
   if(!name||name===old)return;
   if(!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(name)||c.classes.some(f=>A.className(f.source)===name)){text('compile-message','Invalid or duplicate class name.');$('compile-message').classList.add('error');return;}
   const oldFile=file();oldFile.source=oldFile.source.replace(/^(\s*\.class\s+)\S+/mi,'$1'+name);oldFile.file=name+'.ant';
   const escaped=old.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
   const re=new RegExp('^(\\s*spawn\\s+)'+escaped+'(?=\\s*,)','gmi');
   for(const f of c.classes)f.source=f.source.replace(re,'$1'+name);
   if(c.queen===old)c.queen=name;updateCustom();renderEditor();
 });
 $('delete-class').addEventListener('click',()=>{
   if(readOnly()||editing().classes.length===1||A.className(file().source)===editing().queen)return;
   if(!confirm('Delete '+file().file+'?'))return;
   editing().classes.splice(state.fileIndex,1);state.fileIndex=Math.max(0,state.fileIndex-1);updateCustom();renderEditor();
 });
 let validationTimer;
 $('source').addEventListener('input',()=>{
   if(readOnly())return;file().source=$('source').value;updateCustom();clearTimeout(validationTimer);
   validationTimer=setTimeout(()=>{renderTabs();validateEditor();$('delete-class').disabled=editing().classes.length===1||A.className(file().source)===editing().queen;},180);
 });
 $('source').addEventListener('keydown',e=>{
   if(e.key==='Tab'&&!readOnly()&&!e.shiftKey){e.preventDefault();const t=$('source');const pos=t.selectionStart;t.setRangeText('    ',pos,t.selectionEnd,'end');t.dispatchEvent(new Event('input'));}
 });
 $('validate').addEventListener('click',validateEditor);
 $('play').addEventListener('click',()=>{
   if(!state.sim||state.blocked||state.sim.result)return;
   if(!state.running&&state.dirty&&state.sim.cycle===0){restart();if(state.blocked)return;}
   if(state.running)stop();else{state.running=true;state.accum=0;state.lastTime=performance.now();status();updatePlay();}
 });
 $('step').addEventListener('click',()=>{if(!state.sim||state.blocked)return;if(state.dirty&&state.sim.cycle===0){restart();if(state.blocked)return;}stop();state.sim.tick();draw();updateStats();updatePlay();status();});
 $('restart').addEventListener('click',restart);
 $('speed').addEventListener('input',()=>text('speed-label',$('speed').value+' cycles/s'));
 $('marks').addEventListener('change',draw);
 $('open-settings').addEventListener('click',()=>{$('config-json').value=JSON.stringify(state.cfg,null,2);text('settings-error','');$('settings-dialog').showModal();});
 $('defaults').addEventListener('click',()=>{$('config-json').value=JSON.stringify(C.DEFAULT,null,2);text('settings-error','');});
 $('apply-settings').addEventListener('click',()=>{
   try{const cfg=C.validate(JSON.parse($('config-json').value));if(C.isLegacy(cfg))throw Error('Archived rules are replayed from the CLI; use current settings in the editor.');state.cfg=cfg;$('map-type').value=cfg.world.type;$('settings-dialog').close();markDirty();validateEditor();}
   catch(e){text('settings-error',e.message);}
 });
 const formats={
   mov:'mov VALUE -> rD',load:'load [rA] -> rD',store:'store rV -> [rA]',goto:'goto LABEL if rA',energy:'energy -> rD',position:'position -> rX, rY',
   sense:'sense -> rX, rY, rEnergy, rTags',send:'send dir, rV',recv:'recv -> rD',mark:'mark rV, TTL',read:'read -> rD [, rTTL]',move:'move dir',harvest:'harvest',deposit:'deposit dir, rV',attack:'attack dir',spawn:'spawn CLASS, dir',rand:'rand rA -> rD',build:'build FROM, TO'
 };
 const details={mov:'Copy value',load:'Read private memory',store:'Write private memory',goto:'Conditional branch',energy:'Current energy',position:'Current coordinates',
   sense:'Pop observation',send:'Send message',recv:'Pop message',mark:'Write expiring ground mark',read:'Read ground mark',move:'Attempt move',harvest:'Replenish energy',deposit:'Transfer energy',attack:'Steal energy or kill',spawn:'Create ant',rand:'Seeded integer below bound',build:'Move adjacent sand; larger ants win contests',
   add:'Addition',sub:'Subtraction',mul:'Multiplication',div:'Floating-point division',mod:'Remainder',floor:'Round down',ceil:'Round up',abs:'Absolute value',sqrt:'Square root',sin:'Sine (radians)',cos:'Cosine (radians)',atan2:'Angle atan2(y, x)','set-g':'Greater than','set-l':'Less than','set-ge':'Greater or equal','set-le':'Less or equal','set-e':'Equal','set-ne':'Not equal'};
 $('reference').addEventListener('click',()=>{
   const ref=$('opcode-reference');ref.replaceChildren();
   for(const op of C.OP_NAMES){
     const row=document.createElement('div');row.className='opcode-row';
     const code=document.createElement('code');code.textContent=formats[op]||(['floor','ceil','abs','sqrt','sin','cos'].includes(op)?op+' rA -> rD':op==='atan2'?'atan2 rY, rX -> rD':op+' rA, rB -> rD');
     const cost=document.createElement('span');cost.textContent=state.cfg.costs[op]+' energy'+(op==='mark'?' + duration':op==='spawn'?' + body/code/memory':'');cost.className='muted';
     const desc=document.createElement('span');desc.textContent=details[op]||'';row.append(code,cost,desc);ref.append(row);
   }
   $('reference-dialog').showModal();
 });
 if(typeof ResizeObserver==='function')new ResizeObserver(draw).observe($('board'));
 window.addEventListener('resize',draw);
 $('map-type').value=state.cfg.world.type;renderPickers();renderEditor();restart();requestAnimationFrame(renderFrame);
})();
