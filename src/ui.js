// Presentation-only helpers. Do not mutate or evaluate simulation state.
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./config.js'):root.AntGame.Config);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.AntGame.UI=api;
})(globalThis,function(C){
 'use strict';
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
 const MIN_ZOOM=.5, MAX_ZOOM=16;
 // Monotonic, logarithmic size scale, bounded to a single tile.
 function antAppearance(size,maxSize){
   const strength=clamp(Math.log1p(size/100)/Math.log1p(maxSize/100),0,1);
   return {radius:.16+.26*strength,intensity:.45+.55*strength};
 }
 const fitCamera=world=>({x:world.width/2,y:world.height/2,zoom:1});
 const constrain=(camera,world)=>({x:clamp(camera.x,0,world.width),y:clamp(camera.y,0,world.height),zoom:clamp(camera.zoom,MIN_ZOOM,MAX_ZOOM)});
 function transform(camera,world,width,height){
   const scale=Math.min(width/world.width,height/world.height)*camera.zoom;
   return {scale,left:width/2-camera.x*scale,top:height/2-camera.y*scale};
 }
 const toWorld=(view,x,y)=>({x:(x-view.left)/view.scale,y:(y-view.top)/view.scale});
 function tileAt(view,world,x,y){
   if(!(view.scale>0))return -1;
   const p=toWorld(view,x,y),tx=Math.floor(p.x),ty=Math.floor(p.y);
   return tx>=0&&ty>=0&&tx<world.width&&ty<world.height?ty*world.width+tx:-1;
 }
 function zoomAt(camera,world,width,height,x,y,factor){
   const view=transform(camera,world,width,height);
   if(!(view.scale>0))return camera;
   const anchor=toWorld(view,x,y),zoom=clamp(camera.zoom*factor,MIN_ZOOM,MAX_ZOOM);
   const scale=Math.min(width/world.width,height/world.height)*zoom;
   return constrain({zoom,x:anchor.x-(x-width/2)/scale,y:anchor.y-(y-height/2)/scale},world);
 }
 function panBy(camera,world,width,height,dx,dy){
   const {scale}=transform(camera,world,width,height);
   if(!(scale>0))return camera;
   return constrain({...camera,x:camera.x-dx/scale,y:camera.y-dy/scale},world);
 }

 const escape=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const ops=new Set(C.OP_NAMES),directives=new Set(['.class','.size','.memory','.eyesight','.const','.enum']);
 // Keep all characters, including malformed source, safe and visible; adorn tokens only.
 const tokenPattern=/[;#].*|\.[A-Za-z_][\w-]*|[A-Za-z_](?:\w|-(?!>))*:?|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|->|[^]/g;
 function highlightLine(line){
   return (line.match(tokenPattern)||[]).map(token=>{
     const lower=token.toLowerCase();let kind='';
     if(/^[;#]/.test(token))kind='comment';
     else if(directives.has(lower))kind='directive';
     else if(token.endsWith(':'))kind='label';
     else if(ops.has(lower)||lower==='if')kind='opcode';
     else if(/^r[0-7]$/.test(lower)||C.DIR_NAMES.some(d=>lower===d+'-energy'||lower===d+'-tags'))kind='register';
     else if(/^[+-]?(?:\d|\.\d)/.test(token))kind='number';
     else if(Object.hasOwn(C.CONSTANTS,token)||Object.hasOwn(C.DIR,lower)||/^[A-Z_][A-Z0-9_-]*$/.test(token))kind='constant';
     else if(token==='->')kind='operator';
     const safe=escape(token);
     return kind?'<span class="tok-'+kind+'">'+safe+'</span>':safe;
   }).join('');
 }
 const highlight=source=>source.split('\n').map(highlightLine).join('\n');
 function antSnapshot(sim,ant){
   const next=ant.cls.code[ant.ip];
   return {id:ant.id,team:ant.team,name:ant.cls.name,file:ant.cls.file,cycle:sim.cycle,birth:ant.birth,
     x:ant.tile%sim.world.width,y:Math.floor(ant.tile/sim.world.width),size:ant.size,eyesight:ant.cls.eyesight??0,energy:ant.energy,ip:ant.ip,
     line:next?.line,op:next?.op,registers:Array.from(ant.registers),memory:Array.from(ant.memory),
     neighborEnergy:Array.from(ant.neighborEnergy),neighborTags:Array.from(ant.neighborTags),
     sensing:ant.sensing.map(event=>[...event]),inbox:ant.inbox.map(e=>Array.isArray(e)?[...e]:e)};
 }
 return Object.freeze({MIN_ZOOM,MAX_ZOOM,fitCamera,transform,toWorld,tileAt,zoomAt,panBy,antAppearance,highlight,highlightLine,antSnapshot});
});
