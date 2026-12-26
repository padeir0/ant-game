(function(){
 'use strict';
 const {Config:C,Assembler:A,World:W,Engine:E,Colonies:B,UI:U,Campaign:P}=globalThis.AntGame;
 const $=id=>document.getElementById(id), text=(id,value)=>{$(id).textContent=String(value);};
 const fmt=n=>new Intl.NumberFormat('en-US').format(n);
 const builtins=B.builtins(), builtinIds=new Set(builtins.map(x=>x.id));
 let custom=[];
 try{
   const loaded=JSON.parse(localStorage.getItem('ant-game-colonies-v1')||'[]');
   if(Array.isArray(loaded))custom=loaded.filter(x=>x&&typeof x.id==='string'&&!builtinIds.has(x.id)&&typeof x.name==='string'&&typeof x.queen==='string'&&Array.isArray(x.classes)&&x.classes.length&&x.classes.every(f=>f&&typeof f.source==='string'&&typeof f.file==='string')).slice(0,60);
 }catch{}
 const campaignKey='ant-game-campaign-v1';
 let progress=P.freshProgress(),progressWarning='';
 try{const saved=localStorage.getItem(campaignKey);if(saved)progress=P.validateProgress(JSON.parse(saved));}
 catch{progressWarning='Saved campaign data could not be read; starting a new session.';}
 const state={mode:'campaign',sandboxCfg:C.validate(),sandboxEditSide:0,sandboxFileIndex:0,selected:[builtins[0].id,builtins[1].id],editSide:0,fileIndex:0,cfg:C.validate(),sim:null,running:false,
   dirty:false,blocked:false,lastTime:0,accum:0,showMenu:true,menuTab:'code',camera:null,inspection:null,matchSources:[]};
 const all=()=>[...builtins,...custom], colony=id=>all().find(c=>c.id===id);
 const inCampaign=()=>state.mode==='campaign';
 const editing=()=>inCampaign()?progress.colony:colony(state.selected[state.editSide]);
 const readOnly=()=>!inCampaign()&&builtinIds.has(editing().id);
 const file=()=>editing().classes[state.fileIndex];
 function option(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o;}
 function saveCampaign(){
   try{localStorage.setItem(campaignKey,JSON.stringify(progress));progressWarning='';text('campaign-save','');return true;}
   catch{progressWarning='Progress could not be saved locally.';text('campaign-save',progressWarning);return false;}
 }
 function save(){
   if(inCampaign())return saveCampaign();
   try{localStorage.setItem('ant-game-colonies-v1',JSON.stringify(custom));return true;}catch{return false;}
 }
 function setStatus(message,error=false){const e=$('match-status');e.textContent=message;e.classList.toggle('error',error);}
 function resultTitle(sim){
   const r=sim.result;
   if(sim instanceof P.CampaignSimulation){
     if(r.passed&&sim.level===P.TOTAL&&progress.completed===P.TOTAL)return 'Campaign complete — 13/13';
     return r.passed?'Level cleared'+(r.victoryType?' — '+r.victoryType+' victory':''):'Level failed';
   }
   return r.winner===null?'Draw':sim.colonies[r.winner].name+' wins'+(r.victoryType?' — '+(r.victoryType==='military'?'Military victory':'Resource victory'):'');
 }
 function status(){
   if(state.blocked)return;
   if(!state.sim){setStatus('Ready to create a match.');return;}
   const result=state.sim.result;
   const suffix=state.dirty?' · Changes pending — restart to apply.':'';
   if(result)setStatus(resultTitle(state.sim)+' — '+result.reason+suffix);
   else setStatus((state.running?'Running':state.sim.cycle===0?'Ready — start or step the simulation.':'Paused')+suffix);
 }
 function markDirty(){state.dirty=true;status();}
 function renderPickers(){
   for(const [i,id] of ['colony-a','colony-b'].entries()){
     const el=$(id);el.replaceChildren();
     if(inCampaign()){
       const l=P.summary(progress.level),label=i===0?progress.colony.name:l.opponentName||'No opponent';
       el.append(option(i===0?progress.colony.id:l.opponent||'absent',label));el.value=el.children[0].value;
     }else{
       for(const c of all())el.append(option(c.id,c.name+(builtinIds.has(c.id)?'':' (custom)')));
       el.value=state.selected[i];
     }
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
     const c=(inCampaign()?P.compilePlayer(editing(),state.cfg):A.compileColony(editing(),state.cfg)), current=c.classes[A.className(file().source)];
     e.textContent='All '+Object.keys(c.classes).length+' classes valid.';e.classList.remove('error');
     summary.textContent=current?current.code.length+' instructions · eyesight '+(current.eyesight??0)+' · '+fmt(C.spawnCost(current,state.cfg))+' spawn energy':'';
     return true;
   }catch(err){e.textContent=err.message;e.classList.add('error');summary.textContent='';return false;}
 }
 function renderEditor(){
   const c=editing(),ro=readOnly();
   state.fileIndex=Math.max(0,Math.min(state.fileIndex,c.classes.length-1));
   $('edit-side').value=String(state.editSide);
   $('colony-name').value=c.name;$('colony-name').readOnly=ro;
   text('editor-description',inCampaign()?'Your campaign source. The starting queen must have size 16000.':ro?c.description||'Built-in colony. Duplicate to edit.':'Custom source files. Edits take effect on restart.');
   $('delete-colony').disabled=ro||inCampaign();$('add-class').disabled=ro||c.classes.length>=state.cfg.limits.maxClasses;
   $('rename-class').disabled=ro;$('delete-class').disabled=ro||c.classes.length===1||A.className(file().source)===c.queen;
   $('source').value=file().source;$('source').readOnly=ro;
   $('source').scrollTop=0;$('source').scrollLeft=0;highlightEditor();
   text('file-name',file().file||A.className(file().source)+'.ant');
   renderTabs();validateEditor();
   text('editor-hint',ro?'Duplicate the built-in colony to make your own editable copy.':'Tip: use Tab to indent. The editor never modifies a running match.');
 }
 const menuTabs=['match','colony','code','debug','stats'];
 function selectMenuTab(tab,focus=false){
   state.menuTab=tab;
   for(const name of menuTabs){
     const active=name===tab,button=$('tab-'+name);
     button.setAttribute('aria-selected',String(active));
     button.setAttribute('tabindex',active?'0':'-1');
     $('panel-'+name).hidden=!active;
   }
   $('editing-context').hidden=tab!=='colony'&&tab!=='code';
   if(tab==='code')syncHighlight();
   if(tab==='debug')updateDebug(true);
   if(tab==='stats')updateStats();
   if(focus)$('tab-'+tab).focus();
 }
 function setMenu(open){
   state.showMenu=open;$('workspace').classList.toggle('collapsed',!open);
   $('menu-body').hidden=!open;
   const toggle=$('editor-toggle'),label=open?'Collapse editor':'Expand editor';
   text('editor-toggle',open?'<':'>');
   toggle.setAttribute('aria-expanded',String(open));
   toggle.setAttribute('aria-label',label);toggle.title=label;
   if(open&&state.menuTab==='code')syncHighlight();
   if(open&&state.menuTab==='debug')updateDebug(true);
   if(open&&state.menuTab==='stats')updateStats();
   requestAnimationFrame(draw);
 }
 function updatePlay(){
   const has=!!state.sim, finished=has&&!!state.sim.result;
   $('play').disabled=!has||finished||state.blocked;$('step').disabled=!has||finished||state.blocked;
   text('play',state.running?'Pause':has&&state.sim.cycle?'Resume':'Start');
 }
 function stop(){state.running=false;state.accum=0;if(inCampaign())$('campaign-next').disabled=progress.level>progress.completed||progress.level===P.TOTAL;updatePlay();status();}
 function renderCampaign(){
   const active=inCampaign();
   $('campaign-bar').hidden=!active;
   text('mode-toggle',active?'Sandbox':'Campaign');
   text('restart',active?'Retry':'Restart');
   for(const id of ['colony-a','colony-b','seed','map-type','open-settings','edit-side','duplicate','new-colony'])$(id).disabled=active;
   if(!active){$('hud-team-b').hidden=false;$('team-b-card').hidden=false;return;}
   const l=P.summary(progress.level),picker=$('campaign-level');picker.replaceChildren();
   for(let n=1;n<=P.TOTAL;n++){const o=option(String(n),n+'. '+P.summary(n).name+(n<=progress.completed?' ✓':''));o.disabled=!P.isUnlocked(progress,n);picker.append(o);}
   picker.value=String(progress.level);
   text('campaign-name','Level '+l.level+' · '+l.name);
   text('campaign-task',l.task);
   text('campaign-cleared',progress.completed===P.TOTAL?'Campaign complete — 13/13':progress.completed+'/13 cleared');
   text('campaign-live','');
   text('campaign-save',progressWarning);
   $('campaign-next').disabled=progress.level>progress.completed||progress.level===P.TOTAL;
   $('hud-team-b').hidden=l.goal.kind==='solo';$('team-b-card').hidden=l.goal.kind==='solo';
   // Match selectors are sandbox-only; campaign terrain, opponents and fees are fixed.
   $('map-type').value=l.worldType;$('seed').value=l.seed;
 }
 function setMode(mode){
   stop();
   if(mode==='campaign'){
     state.sandboxCfg=state.cfg;state.sandboxSeed=$('seed').value;state.sandboxEditSide=state.editSide;state.sandboxFileIndex=state.fileIndex;
     state.mode=mode;state.editSide=0;state.fileIndex=0;state.cfg=P.config(progress.level);
   }else{
     state.mode=mode;state.cfg=state.sandboxCfg;state.editSide=state.sandboxEditSide;state.fileIndex=state.sandboxFileIndex;
     $('seed').value=state.sandboxSeed||'ant-game';$('map-type').value=state.cfg.world.type;
   }
   renderCampaign();renderPickers();renderEditor();restart();
 }
 function selectLevel(n){
   if(!inCampaign()||!P.isUnlocked(progress,n))return;
   P.select(progress,n);saveCampaign();state.cfg=P.config(n);
   renderCampaign();renderPickers();renderEditor();restart();
 }
 function restart(){
   stop();
   try{
     let sim,definitions;
     if(inCampaign()){
       state.cfg=P.config(progress.level);
       sim=new P.CampaignSimulation(progress.level,progress.colony);definitions=sim.definitions;
     }else{
       definitions=state.selected.map(colony);
       sim=new E.Simulation({colonies:definitions,config:state.cfg,seed:$('seed').value.trim()||'ant-game'});
     }
     state.sim=sim;
     state.matchSources=definitions.map(c=>new Map(c.classes.map(f=>[A.className(f.source),f.source])));
     state.camera=U.fitCamera(sim.world);clearInspection();
     state.dirty=false;state.blocked=false;state.lastTime=0;state.accum=0;
     draw();updateStats();updatePlay();status();
   }catch(err){
     state.blocked=true;
     if(inCampaign()){state.sim=null;clearInspection();$('board-result').hidden=true;text('campaign-live','Attempt not started — correct the source and retry.');}
     setStatus('Match not started: '+err.message,true);updatePlay();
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
   ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#101714';ctx.fillRect(0,0,cw,ch);
   if(!sim)return;
   const w=sim.world,view=U.transform(state.camera,w,bounds.width,bounds.height);
   const scale=view.scale*dpr;
   ctx.setTransform(scale,0,0,scale,view.left*dpr,view.top*dpr);
   const first=U.toWorld(view,0,0),last=U.toWorld(view,bounds.width,bounds.height);
   const x0=Math.max(0,Math.floor(first.x)),y0=Math.max(0,Math.floor(first.y));
   const x1=Math.min(w.width,Math.ceil(last.x)),y1=Math.min(w.height,Math.ceil(last.y));
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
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
     const [x,y]=W.coords(w,a.tile),color=teamColors[a.team],{radius:r,intensity}=U.antAppearance(a.size,sim.config.limits.maxSize);
     if(x<x0||x>=x1||y<y0||y>=y1)continue;
     ctx.lineWidth=.09;
     if(a.energy===0){
       ctx.strokeStyle=color;ctx.globalAlpha=intensity*.75;ctx.beginPath();ctx.arc(x+.5,y+.5,r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
       ctx.strokeStyle='#111b13';ctx.beginPath();ctx.moveTo(x+.5-r*.6,y+.5+r*.6);ctx.lineTo(x+.5+r*.6,y+.5-r*.6);ctx.stroke();continue;
     }
     ctx.fillStyle='#0d1712';ctx.beginPath();ctx.arc(x+.5,y+.5,r+.055,0,Math.PI*2);ctx.fill();
     ctx.fillStyle=color;ctx.globalAlpha=intensity;ctx.beginPath();ctx.arc(x+.5,y+.5,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
     const d=a.lastDir,dx=C.DX[d],dy=C.DY[d],norm=Math.hypot(dx,dy)||1;
     if(d!==4){ctx.fillStyle='#1d2e23';ctx.beginPath();ctx.arc(x+.5+dx/norm*r*.43,y+.5+dy/norm*r*.43,r*.25,0,Math.PI*2);ctx.fill();}
   }
   const selected=state.inspection&&sim.ants.get(state.inspection.id);
   if(selected){
     const [x,y]=W.coords(w,selected.tile);
     ctx.strokeStyle='#f3efbe';ctx.lineWidth=Math.min(.13,Math.max(.035,1.5/scale));
     ctx.beginPath();ctx.arc(x+.5,y+.5,.47,0,Math.PI*2);ctx.stroke();
   }
   ctx.setTransform(1,0,0,1,0,0);
   text('zoom-level',Math.round(state.camera.zoom*100)+'%');
   $('zoom-in').disabled=state.camera.zoom>=U.MAX_ZOOM;
   $('zoom-out').disabled=state.camera.zoom<=U.MIN_ZOOM;
 }
 const feeRows=new Map();
 function updateInstructionFees(s){
   if(!feeRows.size){
     for(const op of C.OP_NAMES){
       const row=document.createElement('tr'),name=document.createElement('th');
       name.setAttribute('scope','row');name.textContent=op;
       const cells=[0,1,2].map(()=>document.createElement('td'));
       row.append(name,...cells);$('instruction-fees').append(row);feeRows.set(op,cells);
     }
   }
   for(const [op,cells] of feeRows){
     const a=s.instructionFees[0][op]??0,b=s.instructionFees[1][op]??0;
     for(const [i,value] of [a,b,a+b].entries())cells[i].textContent=fmt(value);
   }
   text('instruction-fee-total',fmt(s.metrics.fees));
   text('spawn-overhead',fmt(s.metrics.spawnOverhead));
 }
 function updateStats(){
   if(!state.sim)return;
   const s=state.sim.stats(),sim=state.sim;
   if(inCampaign()){
     if(s.result?.passed){
       const before=progress.completed;P.record(progress,sim.report());
       if(before!==progress.completed){saveCampaign();renderCampaign();}
     }
     const a=s.teams[0],b=s.teams[1],d=sim.progress();
     const detail=sim.goal.kind==='solo'?fmt(a.awake)+' active · '+fmt(d.net)+' / '+fmt(d.target)+' net energy depleted ('+(d.fraction*100).toFixed(1)+'%)':
       fmt(a.awake)+' active · '+fmt(a.energy)+' player energy / '+fmt(b.energy)+' opponent energy';
     text('campaign-live','Cycle '+fmt(s.cycle)+' / '+fmt(sim.config.limits.maxCycles)+' · '+detail);
     $('campaign-next').disabled=state.running||progress.level>progress.completed||progress.level===P.TOTAL;
   }
   for(const [i,k] of ['a','b'].entries()){
     const t=s.teams[i];text('team-'+k+'-name',sim.colonies[i].name);text('team-'+k+'-count',fmt(t.count));
     text('team-'+k+'-awake',fmt(t.awake)+' active · '+fmt(t.count-t.awake)+' coma');text('team-'+k+'-energy',fmt(t.energy)+' energy');text('hud-'+k,fmt(t.count));
     $('team-'+k+'-meter').style.width=(t.count?100*t.awake/t.count:0)+'%';
   }
   text('cycle',fmt(s.cycle));text('hud-cycle',fmt(s.cycle));text('cycle-limit','/ '+fmt(sim.config.limits.maxCycles));$('cycle-meter').style.width=Math.min(100,s.cycle*100/sim.config.limits.maxCycles)+'%';
   for(const key of ['spawns','kills','harvested','stolen','builds'])text('stat-'+key,fmt(s.metrics[key]));
   if(state.showMenu&&state.menuTab==='stats')updateInstructionFees(s);
   text('map-info',(inCampaign()?P.summary(progress.level).mapName:C.MAP_TYPES[sim.config.world.type]?.name||'Archived cave')+' · '+sim.world.width+' × '+sim.world.height+' · seed '+sim.seed);
   text('fault-count',sim.faults??sim.log.length);text('runtime-log',sim.log.length?sim.log.slice(-24).map(x=>'['+x.cycle+'] '+x.message).join('\n'):'No runtime faults.');
   const result=$('board-result');result.hidden=!s.result;
   if(s.result){
     const inner=document.createElement('div');inner.className='result-inner';
     const title=document.createElement('strong');title.textContent=resultTitle(sim);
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
       tickWorld();steps--;done++;state.accum--;
     }
     if(done){draw();updateStats();updateDebug();}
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

 function syncHighlight(){
   const input=$('source');
   $('source-highlight').scrollTop=input.scrollTop;
   $('source-highlight').scrollLeft=input.scrollLeft;
   $('line-numbers').scrollTop=input.scrollTop;
 }
 function highlightEditor(){
   const source=$('source').value;
   // Extra terminal newline keeps the final blank row visible in the mirror.
   $('source-highlight').innerHTML=U.highlight(source)+'\n';
   text('line-numbers',source.split('\n').map((_,i)=>i+1).join('\n')+'\n');
   syncHighlight();
 }

 // Inspect committed engine state without modifying the VM, RNG, or cycle order.
 let debugRows=[],currentRow=null,previousRow=null;
 function clearInspection(){
   state.inspection=null;debugRows=[];currentRow=null;previousRow=null;
   $('debug-program').replaceChildren();updateDebug();
 }
 function inspectAnt(id){
   const sim=state.sim,ant=sim?.ants.get(id);
   if(!ant)return;
   stop();
   const snapshot=U.antSnapshot(sim,ant);
   state.inspection={id,last:snapshot,before:null,removedAt:null};
   const source=state.matchSources[ant.team].get(ant.cls.name);
   debugRows=[];currentRow=null;previousRow=null;
   const program=$('debug-program');program.replaceChildren();
   if(source!==undefined){
     for(const [i,line] of source.split(/\r?\n/).entries()){
       const row=document.createElement('div');row.className='debug-line';
       row.setAttribute('data-line',String(i+1));row.innerHTML=U.highlightLine(line)||' ';
       debugRows.push(row);program.append(row);
     }
   }else text('debug-program','Running source unavailable.');
   text('debug-ant','#'+id+' · '+ant.cls.name+' · Colony '+(ant.team===0?'A':'B'));
   text('debug-file',ant.cls.file);
   selectMenuTab('debug');setMenu(true);draw();
 }
 function tickWorld(){
   const sim=state.sim,inspection=state.inspection;
   const ant=inspection&&sim.ants.get(inspection.id);
   const before=ant?U.antSnapshot(sim,ant):null;
   const advanced=sim.tick();
   if(advanced&&before){
     inspection.before=before;
     const next=sim.ants.get(inspection.id);
     if(next)inspection.last=U.antSnapshot(sim,next);
     else{inspection.last=before;inspection.removedAt=sim.cycle;}
   }
   return advanced;
 }
 function updateDebug(forceScroll=false){
   const inspection=state.inspection;
   $('debug-empty').hidden=!!inspection;$('debug-content').hidden=!inspection;
   if(!inspection)return;
   const a=inspection.last,b=inspection.before,dead=inspection.removedAt!==null,awake=a.energy>0;
   const change=(v,old)=>b&&!dead&&!Object.is(v,old)?'* ':'  ';
   const field=(label,v,old)=>change(v,old)+label.padEnd(12)+String(v);
   text('debug-status',dead?'Eliminated at cycle '+fmt(inspection.removedAt)+' · last pre-cycle state':(awake?'Active':'Comatose')+' · cycle '+fmt(a.cycle));
   $('focus-ant').disabled=dead;
   text('debug-next',dead?'No next instruction':awake?'Next · L'+a.line+' · '+a.op:'Comatose · waiting for revival (IP 0)');
   text('debug-last',b?'Cycle '+fmt(b.cycle)+' → '+fmt(b.cycle+1)+' · '+(b.energy>0?'attempted L'+b.line+' · '+b.op:'no instruction (comatose)'):'No cycle stepped since selection');
   text('debug-state',[
     field('Position',a.x+', '+a.y,b?b.x+', '+b.y:undefined),
     field('Energy',a.energy+' / '+a.size,b?b.energy+' / '+b.size:undefined),
     field('Eyesight',a.eyesight,b?.eyesight),field('IP',a.ip,b?.ip),field('Birth cycle',a.birth,b?.birth)
   ].join('\n'));
   text('debug-registers',a.registers.map((v,i)=>field('r'+i,v,b?.registers[i])).join('\n'));
   text('debug-memory-count','('+a.memory.length+')');
   text('debug-memory',a.memory.length?a.memory.map((v,i)=>field('['+i+']',v,b?.memory[i])).join('\n'):'No private memory.');
   text('debug-neighbors',a.cycle===a.birth?'No observation yet.':'Direction    energy / tags\n'+C.DIR_NAMES.map((dir,i)=>dir.padEnd(12)+' '+a.neighborEnergy[i]+' / '+a.neighborTags[i]).join('\n'));
   text('debug-queue-count','('+a.sensing.length+' sensed, '+a.inbox.length+' inbox)');
   text('debug-queues',(state.sim.visual?'Sensing (x, y, colony tag)\n':'Sensing (x, y, energy, tags)\n')+(a.sensing.map(e=>'['+e.join(', ')+']').join('\n')||'Empty')+(state.sim.visual?'\n\nInbox (x, y, tag)\n':'\n\nInbox\n')+(a.inbox.map(e=>Array.isArray(e)?'['+e.join(', ')+']':e).join('\n')||'Empty'));
   const nextRow=!dead&&awake?debugRows[a.line-1]:null;
   const lastRow=b?.energy>0?debugRows[b.line-1]:null;
   if(currentRow&&currentRow!==nextRow)currentRow.classList.remove('current');
   if(previousRow&&previousRow!==lastRow)previousRow.classList.remove('previous');
   if(nextRow)nextRow.classList.add('current');
   if(lastRow)lastRow.classList.add('previous');
   const row=nextRow||lastRow;
   // Scroll only the read-only code viewer and only when the instruction changes.
   if(row&&(forceScroll||nextRow!==currentRow)&&state.menuTab==='debug'&&state.showMenu){
     const program=$('debug-program');
     if(row.offsetTop!==undefined&&program.clientHeight){
       const top=row.offsetTop, bottom=top+row.offsetHeight;
       if(top<program.scrollTop||bottom>program.scrollTop+program.clientHeight)program.scrollTop=Math.max(0,top-program.clientHeight*.4);
     }
   }
   currentRow=nextRow;previousRow=lastRow;
 }

 function boardPoint(event){const bounds=$('board').getBoundingClientRect();return {bounds,x:event.clientX-bounds.left,y:event.clientY-bounds.top};}
 function cameraZoom(factor,x,y){
   if(!state.sim)return;
   const bounds=$('board').getBoundingClientRect();
   state.camera=U.zoomAt(state.camera,state.sim.world,bounds.width,bounds.height,x??bounds.width/2,y??bounds.height/2,factor);draw();
 }
 function cameraPan(dx,dy){
   if(!state.sim)return;
   const bounds=$('board').getBoundingClientRect();
   state.camera=U.panBy(state.camera,state.sim.world,bounds.width,bounds.height,dx,dy);draw();
 }
 function cameraFit(){if(state.sim){state.camera=U.fitCamera(state.sim.world);draw();}}
 const board=$('board');let drag=null;
 board.addEventListener('wheel',event=>{
   event.preventDefault();const {x,y}=boardPoint(event);
   const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?240:1);
   cameraZoom(Math.exp(-Math.max(-1000,Math.min(1000,delta))*.002),x,y);
 },{passive:false});
 board.addEventListener('pointerdown',event=>{
   if(!state.sim||drag||![0,1].includes(event.button))return;
   event.preventDefault();board.focus({preventScroll:true});board.setPointerCapture?.(event.pointerId);
   drag={id:event.pointerId,x:event.clientX,y:event.clientY,button:event.button,moved:false};
 });
 board.addEventListener('pointermove',event=>{
   if(!drag||drag.id!==event.pointerId)return;
   const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
   if(!drag.moved&&Math.hypot(dx,dy)<4)return;
   drag.moved=true;drag.x=event.clientX;drag.y=event.clientY;board.classList.add('dragging');cameraPan(dx,dy);
 });
 board.addEventListener('pointerup',event=>{
   if(!drag||drag.id!==event.pointerId)return;
   const click=!drag.moved&&drag.button===0;
   drag=null;board.classList.remove('dragging');
   if(board.hasPointerCapture?.(event.pointerId))board.releasePointerCapture(event.pointerId);
   if(click&&state.sim){
     const {bounds,x,y}=boardPoint(event),w=state.sim.world,view=U.transform(state.camera,w,bounds.width,bounds.height);
     const tile=U.tileAt(view,w,x,y);
     if(tile>=0&&w.occupied[tile]!==-1)inspectAnt(w.occupied[tile]);
   }
 });
 function cancelDrag(event){if(drag?.id===event.pointerId){drag=null;board.classList.remove('dragging');}}
 board.addEventListener('pointercancel',cancelDrag);board.addEventListener('lostpointercapture',cancelDrag);
 board.addEventListener('keydown',event=>{
   const actions={ArrowLeft:()=>cameraPan(48,0),ArrowRight:()=>cameraPan(-48,0),ArrowUp:()=>cameraPan(0,48),ArrowDown:()=>cameraPan(0,-48),
     '+':()=>cameraZoom(1.25),'=':()=>cameraZoom(1.25),'-':()=>cameraZoom(.8),Home:cameraFit};
   if(Object.hasOwn(actions,event.key)){event.preventDefault();actions[event.key]();}
 });
 $('zoom-in').addEventListener('click',()=>cameraZoom(1.25));
 $('zoom-out').addEventListener('click',()=>cameraZoom(.8));
 $('zoom-fit').addEventListener('click',cameraFit);
 $('clear-ant').addEventListener('click',()=>{clearInspection();draw();});
 $('focus-ant').addEventListener('click',()=>{
   const ant=state.inspection&&state.sim?.ants.get(state.inspection.id);
   if(!ant)return;
   const [x,y]=W.coords(state.sim.world,ant.tile);
   state.camera={x:x+.5,y:y+.5,zoom:Math.max(4,state.camera.zoom)};draw();
 });
 for(const [i,id] of ['colony-a','colony-b'].entries())$(id).addEventListener('change',()=>{
   if(inCampaign())return;state.selected[i]=$(id).value;if(i===state.editSide){state.fileIndex=0;renderEditor();}markDirty();
 });
 $('seed').addEventListener('input',markDirty);
 $('map-type').addEventListener('change',()=>{if(inCampaign())return;state.cfg=C.withMap(state.cfg,$('map-type').value);markDirty();validateEditor();});
 $('edit-side').addEventListener('change',()=>{if(inCampaign())return;state.editSide=Number($('edit-side').value);state.fileIndex=0;renderEditor();});
 $('editor-toggle').addEventListener('click',()=>setMenu(!state.showMenu));
 for(const [i,tab] of menuTabs.entries()){
   const button=$('tab-'+tab);
   button.addEventListener('click',()=>selectMenuTab(tab));
   button.addEventListener('keydown',e=>{
     let next;
     if(e.key==='ArrowRight')next=(i+1)%menuTabs.length;
     else if(e.key==='ArrowLeft')next=(i+menuTabs.length-1)%menuTabs.length;
     else if(e.key==='Home')next=0;
     else if(e.key==='End')next=menuTabs.length-1;
     else return;
     e.preventDefault();selectMenuTab(menuTabs[next],true);
   });
 }
 $('mode-toggle').addEventListener('click',()=>setMode(inCampaign()?'sandbox':'campaign'));
 $('campaign-level').addEventListener('change',()=>selectLevel(Number($('campaign-level').value)));
 $('campaign-next').addEventListener('click',()=>selectLevel(progress.level+1));
 $('duplicate').addEventListener('click',()=>makeCustom(editing(),editing().name+' copy'));
 $('new-colony').addEventListener('click',()=>makeCustom(builtins[0],'New colony '+(custom.length+1)));
 $('delete-colony').addEventListener('click',()=>{
   if(readOnly()||inCampaign())return;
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
   if(readOnly())return;file().source=$('source').value;highlightEditor();updateCustom();clearTimeout(validationTimer);
   validationTimer=setTimeout(()=>{renderTabs();validateEditor();$('delete-class').disabled=editing().classes.length===1||A.className(file().source)===editing().queen;},180);
 });
 $('source').addEventListener('scroll',syncHighlight);
 $('source').addEventListener('keydown',e=>{
   if(e.key==='Tab'&&!readOnly()&&!e.shiftKey){e.preventDefault();const t=$('source');const pos=t.selectionStart;t.setRangeText('    ',pos,t.selectionEnd,'end');t.dispatchEvent(new Event('input'));}
 });
 $('validate').addEventListener('click',validateEditor);
 $('play').addEventListener('click',()=>{
   if(!state.sim||state.blocked||state.sim.result)return;
   if(!state.running&&state.dirty&&state.sim.cycle===0&&!state.inspection){restart();if(state.blocked)return;}
   if(state.running)stop();else{state.running=true;state.accum=0;state.lastTime=performance.now();if(inCampaign())$('campaign-next').disabled=true;status();updatePlay();}
 });
 $('step').addEventListener('click',()=>{if(!state.sim||state.blocked)return;if(state.dirty&&state.sim.cycle===0&&!state.inspection){restart();if(state.blocked)return;}stop();tickWorld();draw();updateStats();updateDebug();updatePlay();status();});
 $('restart').addEventListener('click',restart);
 $('speed').addEventListener('input',()=>text('speed-label',$('speed').value+' cycles/s'));
 $('marks').addEventListener('change',draw);
 $('open-settings').addEventListener('click',()=>{if(inCampaign())return;$('config-json').value=JSON.stringify(state.cfg,null,2);text('settings-error','');$('settings-dialog').showModal();});
 $('defaults').addEventListener('click',()=>{$('config-json').value=JSON.stringify(C.DEFAULT,null,2);text('settings-error','');});
 $('apply-settings').addEventListener('click',()=>{
   if(inCampaign())return;
   try{const raw=JSON.parse($('config-json').value);const cfg=C.validate(C.hasNavigation(raw)&&!Object.hasOwn(raw,'victoryMode')?{...raw,victoryMode:C.DEFAULT.victoryMode}:raw);if(C.isLegacy(cfg))throw Error('Archived rules are replayed from the CLI; use current settings in the editor.');state.cfg=cfg;$('map-type').value=cfg.world.type;$('settings-dialog').close();markDirty();validateEditor();}
   catch(e){text('settings-error',e.message);}
 });
 const formats={
   mov:'mov VALUE -> rD',load:'load [rA] -> rD',store:'store rV -> [rA]',goto:'goto LABEL if rA',energy:'energy -> rD',position:'position -> rX, rY',
   sense:'sense -> rX, rY, rTag',send:'send tag',recv:'recv -> rX, rY, rTag',
   dirto:'dirTo rX1, rY1, rX2, rY2 -> rDir',vecsub:'vecSub rX1, rY1, rX2, rY2 -> rDX, rDY',clamp:'clamp rV, rMin, rMax -> rD',dist:'dist rX1, rY1, rX2, rY2 -> rD',scale:'scale rX, rY, rVal -> rDX, rDY',inner:'inner rX1, rY1, rX2, rY2 -> rD',vecsum:'vecSum rX1, rY1, rX2, rY2 -> rDX, rDY',colinear:'colinear rX1, rY1, rX2, rY2, rTol -> rD',mark:'mark rV, TTL',read:'read -> rD [, rTTL]',move:'move dir',harvest:'harvest',deposit:'deposit dir, rV',attack:'attack dir',spawn:'spawn CLASS, dir',rand:'rand rA -> rD',build:'build FROM, TO'
 };
 const details={mov:'Copy value',load:'Read private memory',store:'Write private memory',goto:'Conditional branch',energy:'Current energy',position:'Current coordinates',
   sense:'Pop movement sighting',send:'Broadcast visual message',recv:'Pop sender coordinates and message',dirto:'Direction from first point to second (0–8)',vecsub:'Vector difference',clamp:'Clamp value to inclusive interval',dist:'Euclidean distance',scale:'Vector scalar multiplication',inner:'Dot product',vecsum:'Vector addition',colinear:'Absolute determinant ≤ nonnegative tolerance',mark:'Write expiring ground mark',read:'Read ground mark',move:'Attempt move',harvest:'Replenish energy',deposit:'Transfer energy',attack:'Steal energy or kill',spawn:'Create ant',rand:'Seeded integer below bound',build:'Move adjacent sand; larger ants win contests',
   add:'Addition',sub:'Subtraction',mul:'Multiplication',div:'Floating-point division',mod:'Remainder',floor:'Round down',ceil:'Round up',abs:'Absolute value',sqrt:'Square root',sin:'Sine (radians)',cos:'Cosine (radians)',atan2:'Angle atan2(y, x)','set-g':'Greater than','set-l':'Less than','set-ge':'Greater or equal','set-le':'Less or equal','set-e':'Equal','set-ne':'Not equal'};
 $('reference').addEventListener('click',()=>{
   const ref=$('opcode-reference');ref.replaceChildren();
   for(const op of C.OP_NAMES){
     const row=document.createElement('div');row.className='opcode-row';
     if(!Object.hasOwn(state.cfg.costs,op))continue;
     const archived=C.isVisual(state.cfg)?{}:{sense:C.isLegacy(state.cfg)?'sense -> rX, rY, rInfo':'sense -> rX, rY, rEnergy, rTags',send:'send dir, rV',recv:'recv -> rD'};
     const code=document.createElement('code');code.textContent=archived[op]||formats[op]||(['floor','ceil','abs','sqrt','sin','cos'].includes(op)?op+' rA -> rD':op==='atan2'?'atan2 rY, rX -> rD':op+' rA, rB -> rD');
     const cost=document.createElement('span');cost.textContent=state.cfg.costs[op]+' energy'+(op==='mark'?' + duration':op==='spawn'?' + body/code/memory'+(C.isVisual(state.cfg)?'/eyesight':''):'');cost.className='muted';
     const desc=document.createElement('span');desc.textContent=details[op]||'';row.append(code,cost,desc);ref.append(row);
   }
   $('reference-dialog').showModal();
 });
 if(typeof ResizeObserver==='function')new ResizeObserver(draw).observe($('board'));
 window.addEventListener('resize',draw);
 state.cfg=P.config(progress.level);selectMenuTab('code');setMenu(true);renderCampaign();renderPickers();renderEditor();restart();requestAnimationFrame(renderFrame);
})();
