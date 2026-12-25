#!/usr/bin/env node
'use strict';
// The editable assembly sources in tournament/solo/colonies are authoritative.
const fs=require('node:fs'),path=require('node:path'),A=require('../src/assembler'),C=require('../src/config');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'tournament/solo/colonies');
const ids=['champion-1','champion-2','champion-3','federation','empire','engineers'];
function load(){
 return ids.map(id=>{
  const folder=path.join(dir,id),{files,parameters,...metadata}=JSON.parse(fs.readFileSync(path.join(folder,'colony.json'),'utf8'));
  const colony={...metadata,classes:files.map(file=>({file,source:fs.readFileSync(path.join(folder,file),'utf8')}))};
  A.compileColony(colony,C.STAGE15_HISTORICAL);return colony;
 });
}
function embed(){fs.writeFileSync(path.join(root,'src/solo-tuned.js'),"(function(root,factory){\n const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AntGame.SoloTuned=api;\n})(globalThis,function(){return "+JSON.stringify(load(),null,2)+";});\n");}
module.exports={load,embed};if(require.main===module)embed();
