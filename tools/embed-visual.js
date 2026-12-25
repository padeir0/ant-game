#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('../src/assembler'),C=require('../src/config');
function load(){
 return ['engineers','watchers'].map(id=>{
  const dir=path.join(__dirname,'../tournament/watchers/colonies',id),{files,parameters,...meta}=JSON.parse(fs.readFileSync(path.join(dir,'colony.json'),'utf8'));
  const colony={...meta,classes:files.map(file=>({file,source:fs.readFileSync(path.join(dir,file),'utf8')}))};
  A.compileColony(colony,C.STAGE16_HISTORICAL);return colony;
 });
}
function embed(){fs.writeFileSync(path.join(__dirname,'../src/visual-colonies.js'),"(function(root,factory){\n const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AntGame.VisualColonies=api;\n})(globalThis,function(){return "+JSON.stringify(load(),null,2)+";});\n");}
module.exports={load,embed};if(require.main===module)embed();
