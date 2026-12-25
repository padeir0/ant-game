'use strict';
// This exercises the actual classic scripts and DOM event handlers in a minimal simulated DOM.
// It is NOT a browser-rendering or visual-layout test.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..');
class Element {
 constructor(tag='div'){
   this.tagName=tag.toUpperCase();this.value='';this.textContent='';this.children=[];this.events={};this.style={};this.attrs={};this.disabled=false;this.checked=false;this.hidden=false;this.readOnly=false;
   this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x),toggle:(x,v)=>v===undefined?(this.classes.has(x)?!this.classes.delete(x):Boolean(this.classes.add(x))):(v?this.classes.add(x):this.classes.delete(x))};
 }
 append(...els){this.children.push(...els);}
 replaceChildren(...els){this.children=[...els];}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(e,fn){(this.events[e]??=[]).push(fn);}
 dispatchEvent(e){for(const fn of this.events[e.type]||[])fn(e);}
 click(){if(!this.disabled)this.dispatchEvent({type:'click'});}
 getBoundingClientRect(){return {width:840,height:560};}
 getContext(){return {setTransform(){},fillRect(){},beginPath(){},arc(){},stroke(){},fill(){},moveTo(){},lineTo(){}};}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
function harness(){
 const html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),elements=new Map();
 for(const m of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/gi)){
   const el=new Element(m[1]);const value=/\bvalue="([^"]*)"/.exec(m[2]);if(value)el.value=value[1];
   elements.set(m[3],el);
 }
 const $=id=>{assert.ok(elements.has(id),'Missing HTML element '+id);return elements.get(id);};
 $('board').parentElement=new Element();
 const raf=[],timers=new Map(),storage=new Map();let timer=0,now=1;
 const box=vm.createContext({
   document:{getElementById:$,createElement:tag=>new Element(tag)},window:{devicePixelRatio:1,addEventListener(){}},
   requestAnimationFrame:cb=>{raf.push(cb);return raf.length;},setTimeout:cb=>{timers.set(++timer,cb);return timer;},clearTimeout:id=>timers.delete(id),
   localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},performance:{now:()=>now},
   structuredClone,console,Event:class{constructor(type){this.type=type;}},prompt:()=> 'renamed',confirm:()=>true
 });
 for(const m of html.matchAll(/<script defer src="([^"]+)"><\/script>/g)){
   vm.runInContext(fs.readFileSync(path.join(dir,m[1]),'utf8'),box,{filename:m[1]});
 }
 return {$,box,frame:ms=>{now+=ms;const callbacks=raf.splice(0);for(const cb of callbacks)cb(now);},flush:()=>{for(const cb of timers.values())cb();timers.clear();}};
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
 $('editor-toggle').click();assert.ok($('workspace').classes.has('collapsed'));$('editor-toggle').click();assert.ok(!$('workspace').classes.has('collapsed'));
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
 const {$}=harness();assert.equal($('colony-a').children.length,6);
 $('colony-a').value='federation';$('colony-a').dispatchEvent({type:'change'});
 $('restart').click();assert.equal($('cycle').textContent,'0');assert.match($('compile-message').textContent,/valid/);
 assert.equal($('queen-class').children.length,5);
});

test('Empire is selectable with all five memory-enabled class files',()=>{
 const {$}=harness();assert.equal($('colony-a').children.length,6);
 $('colony-a').value='empire';$('colony-a').dispatchEvent({type:'change'});
 $('restart').click();assert.equal($('cycle').textContent,'0');assert.match($('compile-message').textContent,/valid/);
 assert.equal($('queen-class').children.length,5);
 $('step').click();assert.equal($('cycle').textContent,'1');
});

test('map presets can be selected, restarted and synchronized with settings',()=>{
 const {$}=harness();
 assert.match($('cycle-limit').textContent,/24,000/);
 for(const [id,name] of [['desert','Desert'],['maze','Maze'],['rich-cave','Rich Cave']]){
  $('map-type').value=id;$('map-type').dispatchEvent({type:'change'});
  $('restart').click();assert.match($('map-info').textContent,new RegExp(name));assert.equal($('cycle').textContent,'0');
  $('open-settings').click();assert.equal(JSON.parse($('config-json').value).world.type,id);
  $('apply-settings').click();
 }
});

test('Engineers is selectable with its six editable class files including Builder',()=>{
 const {$}=harness();assert.equal($('colony-a').children.length,6);
 $('colony-a').value='engineers';$('colony-a').dispatchEvent({type:'change'});
 $('restart').click();assert.match($('compile-message').textContent,/valid/);
 assert.equal($('queen-class').children.length,6);
 assert.ok($('queen-class').children.some(x=>x.value==='builder'));
 $('step').click();assert.equal($('cycle').textContent,'1');
});
