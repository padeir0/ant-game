'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const U=require('../src/ui'),E=require('../src/engine'),B=require('../src/colonies');

test('camera fits rectangular maps with uniform scale and rejects outside clicks',()=>{
 const w={width:80,height:40},camera=U.fitCamera(w);
 for(const [width,height] of [[1000,600],[375,812]]){
   const v=U.transform(camera,w,width,height);
   assert.equal(v.scale,Math.min(width/80,height/40));
   assert.equal(v.left,(width-80*v.scale)/2);
   assert.equal(v.top,(height-40*v.scale)/2);
   assert.equal(U.tileAt(v,w,v.left+v.scale*3.5,v.top+v.scale*2.5),163);
   assert.equal(U.tileAt(v,w,v.left-.01,v.top),-1);
   assert.equal(U.tileAt(v,w,v.left+80*v.scale,v.top),-1);
 }
});
test('zoom anchors the cursor, pan translates the world and camera is bounded',()=>{
 const w={width:64,height:64},width=800,height=600,cam=U.fitCamera(w);
 const x=440,y=260,point=U.toWorld(U.transform(cam,w,width,height),x,y);
 const next=U.zoomAt(cam,w,width,height,x,y,2);
 assert.deepEqual(U.toWorld(U.transform(next,w,width,height),x,y),point);
 const v=U.transform(next,w,width,height),panned=U.panBy(next,w,width,height,50,-80),p=U.transform(panned,w,width,height);
 assert.ok(Math.abs(p.left-v.left-50)<1e-9);assert.ok(Math.abs(p.top-v.top+80)<1e-9);
 assert.equal(U.zoomAt(cam,w,width,height,x,y,1e9).zoom,U.MAX_ZOOM);
 assert.equal(U.zoomAt(cam,w,width,height,x,y,1e-9).zoom,U.MIN_ZOOM);
 assert.deepEqual(U.panBy(next,w,width,height,1e9,-1e9),{x:0,y:64,zoom:2});
 assert.deepEqual(U.panBy(cam,w,0,height,50,50),cam);
});
test('assembly highlighting recognizes tokens, preserves text and escapes source HTML',()=>{
 const source='.class worker\nstart: mov 1.5e-2 -> r7\n    mov top-left-energy -> r0\n    goto start if r7 ; <img src=x onerror="x"> & # x\n';
 const markup=U.highlight(source);
 for(const token of ['directive','label','opcode','number','register','operator','comment'])assert.match(markup,new RegExp('tok-'+token));
 assert.doesNotMatch(markup,/<img/);assert.match(markup,/&lt;img/);
 const restored=markup.replace(/<\/?span[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&');
 assert.equal(restored,source);
 assert.match(U.highlight('mark r1, TTL\n# comment'),/tok-constant/);
 assert.match(U.highlight('mov -0.5 -> r0'),/tok-number">-0\.5</);
 assert.match(U.highlight('mov r0->r1'),/tok-register">r0<\/span><span class="tok-operator">-&gt;/);
});
test('debug snapshots are read-only copies and carry the actual next source line',()=>{
 const sim=new E.Simulation({colonies:B.builtins().slice(0,2)});sim.tick();
 const ant=sim.ants.get(1),before=sim.snapshot(),a=U.antSnapshot(sim,ant);
 assert.equal(a.ip,ant.ip);assert.equal(a.line,ant.cls.code[ant.ip].line);assert.equal(a.op,ant.cls.code[ant.ip].op);
 a.registers[0]=990;a.memory[0]=430;a.inbox.push(99);if(a.sensing.length)a.sensing[0][0]=99;
 assert.deepEqual(sim.snapshot(),before);
});

test('ant glyphs grow and brighten monotonically with body size, staying within a tile',()=>{
 const sizes=[1,100,1000,2500,8000,20000],forms=sizes.map(s=>U.antAppearance(s,20000));
 for(let i=1;i<forms.length;i++){
  assert.ok(forms[i].radius>forms[i-1].radius);assert.ok(forms[i].intensity>forms[i-1].intensity);
 }
 assert.ok(forms[0].radius>0);assert.ok(forms.at(-1).radius+.055<.5);
 assert.ok(forms[0].intensity>0);assert.equal(forms.at(-1).intensity,1);
});
