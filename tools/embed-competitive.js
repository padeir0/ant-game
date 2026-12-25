'use strict';
const fs=require('node:fs'),path=require('node:path'),B=require('../src/colonies'),A=require('../src/assembler'),P=require('./competitive-policy');
const root=path.resolve(__dirname,'../tournament/competitive');
function load(){
 const selection=JSON.parse(fs.readFileSync(path.join(root,'selection.json')));
 return selection.map(({id,mode,combat})=>{
  const dir=path.join(root,'colonies',id);
  const {files,parameters,...meta}=JSON.parse(fs.readFileSync(path.join(dir,'colony.json')));
  const c={...meta,classes:files.map(file=>({file,source:fs.readFileSync(path.join(dir,file),'utf8')}))};
  A.compileColony(c);return c;
 });
}
function regenerate(){
 const selection=JSON.parse(fs.readFileSync(path.join(root,'selection.json')));
 for(const c of B.stage17Builtins()){
  const s=selection.find(x=>x.id===c.id);if(!s)throw Error('Missing selection '+c.id);
  const entrant=P.combat(P.create(c,s.mode),s.combat,s.mode),{classes,...meta}=entrant,dir=path.join(root,'colonies',c.id);
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'colony.json'),JSON.stringify({...meta,files:classes.map(f=>f.file),parameters:{solo:s.mode,combat:s.combat}},null,2)+'\n');
  for(const f of classes)fs.writeFileSync(path.join(dir,f.file),f.source);
 }
}
function embed(){
 const colonies=load();
 fs.writeFileSync(path.resolve(__dirname,'../src/competitive-colonies.js'),'(function(root,factory){\n const api=factory();if(typeof module===\'object\'&&module.exports)module.exports=api;else (root.AntGame??={}).CompetitiveColonies=api;\n})(globalThis,function(){\n \'use strict\';\n return '+JSON.stringify(colonies,null,2)+';\n});\n');
}
if(require.main===module){if(process.argv.includes('--regenerate'))regenerate();embed();}
module.exports={load,regenerate,embed};
