(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./config.js'):root.AntGame.Config);
  if(typeof module==='object'&&module.exports)module.exports=api; else root.AntGame.Assembler=api;
})(globalThis,function(C){
  'use strict';
  const IDENT=/^[A-Za-z_][A-Za-z0-9_-]*$/;
  const NUM=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  class AssemblyError extends Error {
    constructor(file,line,message){super(file+':'+line+': '+message);this.name='AssemblyError';this.file=file;this.line=line;}
  }
  const srcReg = (token,legacy) => {
    const t=token.toLowerCase(), m=/^r([0-7])$/.exec(t);
    if(m)return {type:'reg',index:Number(m[1])};
    if(legacy){const i=C.DIR_NAMES.indexOf(t);return i<0?null:{type:'neighbor',index:i};}
    const m2=/^(.+)-(energy|tags)$/.exec(t);
    if(!m2)return null;
    const i=C.DIR_NAMES.indexOf(m2[1]);return i<0?null:{type:m2[2]==='energy'?'neighborEnergy':'neighborTags',index:i};
  };
  const writable = token => /^r[0-7]$/i.test(token)?Number(token[1]):null;
  const split = s => s.trim().split(/\s*,\s*/).filter(x=>x.length);
  function compileClass(source,config=C.DEFAULT,file='class.ant'){
    if(typeof source!=='string') throw new AssemblyError(file,1,'Expected a source file');
    if(source.length>500000)throw new AssemblyError(file,1,'Source exceeds 500,000 characters');
    const lines=source.split(/\r?\n/), legacy=C.isLegacy(config), visual=C.isVisual(config), reg=t=>srcReg(t,legacy);
    const constants=Object.assign(Object.create(null),C.CONSTANTS), labels=Object.create(null);
    const meta=Object.create(null), pending=[];
    const fail=(ln,msg)=>{throw new AssemblyError(file,ln,msg);};
    function define(name,value,line){
      if(!IDENT.test(name)||reg(name)||Object.hasOwn(constants,name)||Object.hasOwn(labels,name))fail(line,'Invalid or duplicate constant '+name);
      constants[name]=value;
    }
    function literal(s,line){
      if(!NUM.test(s)||!Number.isFinite(Number(s)))fail(line,'Expected a finite numeric literal, got '+s);
      return Number(s);
    }
    for(let i=0;i<lines.length;i++){
      let line=lines[i].replace(/[;#].*$/,'').trim(), ln=i+1;
      if(!line)continue;
      if(line.startsWith('.')){
        const parts=line.match(/^\.(\S+)\s*(.*)$/), directive=parts[1].toLowerCase(), arg=parts[2].trim();
        if(['class','size','memory'].includes(directive)||(visual&&directive==='eyesight')){
          if(Object.hasOwn(meta,directive))fail(ln,'Duplicate .'+directive);
          if(directive==='class'){if(!IDENT.test(arg))fail(ln,'Invalid class name'); meta.class=arg;}
          else {const n=literal(arg,ln);if(!Number.isSafeInteger(n))fail(ln,'Expected integer .'+directive);meta[directive]=n;}
        }else if(directive==='const'){
          const m=arg.match(/^(\S+)\s+(.+)$/);if(!m)fail(ln,'Expected .const NAME VALUE');
          define(m[1],literal(m[2].trim(),ln),ln);
        }else if(directive==='enum'){
          const names=arg.split(',').map(x=>x.trim());
          if(!names.length||names.some(x=>!x))fail(ln,'Expected .enum NAME, NAME, …');
          names.forEach((n,j)=>define(n,j,ln));
        }else fail(ln,'Unknown directive .'+directive);
        continue;
      }
      const label=line.match(/^([A-Za-z_][A-Za-z0-9_-]*):\s*(.*)$/);
      if(label){
        if(Object.hasOwn(labels,label[1])||Object.hasOwn(constants,label[1])||reg(label[1]))fail(ln,'Invalid or duplicate label '+label[1]);
        labels[label[1]]=pending.length;line=label[2].trim();if(!line)continue;
      }
      const m=line.match(/^(\S+)\s*(.*)$/), op=m[1].toLowerCase();
      if(!C.opNames(config).includes(op)||(legacy&&op==='build'))fail(ln,'Unknown instruction '+op);
      pending.push({op,rest:m[2].trim(),line:ln});
    }
    for(const field of ['class','size','memory'])if(!Object.hasOwn(meta,field))fail(1,'Missing .'+field+' declaration');
    if(meta.size<1||meta.size>config.limits.maxSize)fail(1,'Body size out of bounds (1–'+config.limits.maxSize+')');
    if(meta.memory<0||meta.memory>config.limits.maxMemory)fail(1,'Memory size out of bounds (0–'+config.limits.maxMemory+')');
    if(visual){
      meta.eyesight??=0;
      if(meta.eyesight<0||meta.eyesight>config.sensing.maxRange)fail(1,'Eyesight out of bounds (0–'+config.sensing.maxRange+')');
    }
    if(!pending.length||pending.length>config.limits.maxInstructions)fail(1,'Program must have 1–'+config.limits.maxInstructions+' instructions');
    const binary=new Set(['add','sub','mul','div','mod','atan2','set-g','set-l','set-ge','set-le','set-e','set-ne']);
    const unary=new Set(['floor','ceil','abs','sqrt','sin','cos','rand']);
    const vectors={dist:[4,1],scale:[3,2],inner:[4,1],vecsum:[4,2],colinear:[5,1],dirto:[4,1],vecsub:[4,2],clamp:[3,1]};
    const outOnly={energy:1,position:2,sense:legacy||visual?3:4,recv:visual?3:1,read:1};
    const code=pending.map(({op,rest,line})=>{
      function src(t){const r=reg(t);if(!r)fail(line,'Expected a source register, got '+t);return r;}
      function dst(t){const r=writable(t);if(r===null)fail(line,'Expected a writable r0–r7 register, got '+t);return r;}
      function value(t){const r=reg(t);if(r)return r;if(Object.hasOwn(constants,t))return{type:'imm',value:constants[t]};return{type:'imm',value:literal(t,line)};}
      function addr(t){const m=t.match(/^\[\s*([^\]]+)\s*\]$/);if(!m)fail(line,'Expected [register] memory address');return src(m[1].trim());}
      function direction(t){
        const lower=t.toLowerCase();
        if(Object.hasOwn(constants,t)){
          const x=constants[t];if(!Number.isInteger(x)||x<0||x>8)fail(line,'Direction constant must be 0–8');return{type:'imm',value:x};
        }
        if(Object.hasOwn(C.DIR,lower))return{type:'imm',value:C.DIR[lower]};
        const v=value(t);if(v.type==='imm'&&(!Number.isInteger(v.value)||v.value<0||v.value>8))fail(line,'Direction must be 0–8');
        return v;
      }
      function arrow(ni,no){
        const pieces=rest.split('->');
        if(pieces.length!==2)fail(line,'Expected -> before destination');
        const ins=split(pieces[0]),outs=split(pieces[1]);
        if(ins.length!==ni||outs.length!==no||pieces[0].split(',').some((x,i,a)=>a.length>1&&!x.trim())||pieces[1].split(',').some((x,i,a)=>a.length>1&&!x.trim()))fail(line,'Wrong operand count');
        return [ins,outs];
      }
      function operands(n){
        if(!n){if(rest)fail(line,'No operands expected');return [];}
        const a=rest.split(',').map(x=>x.trim());
        if(a.length!==n||a.some(x=>!x))fail(line,'Expected '+n+' operand(s)');return a;
      }
      let args;
      if(binary.has(op)){const [a,b]=arrow(2,1);args=[src(a[0]),src(a[1]),dst(b[0])];}
      else if(unary.has(op)){const [a,b]=arrow(1,1);args=[src(a[0]),dst(b[0])];}
      else if(Object.hasOwn(vectors,op)){
        const [ni,no]=vectors[op],[a,b]=arrow(ni,no),out=b.map(dst);
        if(new Set(out).size!==out.length)fail(line,'Output registers must be distinct');
        args=[...a.map(src),...out];
      }
      else if(Object.hasOwn(outOnly,op)){const [,b]=arrow(0,op==='read'&&!legacy&&rest.includes(',')?2:outOnly[op]);args=b.map(dst);if(new Set(args).size!==args.length)fail(line,'Output registers must be distinct');}
      else if(op==='mov'){const [a,b]=arrow(1,1);args=[value(a[0]),dst(b[0])];}
      else if(op==='load'){const [a,b]=arrow(1,1);args=[addr(a[0]),dst(b[0])];}
      else if(op==='store'){const [a,b]=arrow(1,1);args=[src(a[0]),addr(b[0])];}
      else if(op==='goto'){
        const m=rest.match(/^(\S+)\s+if\s+(\S+)$/i);if(!m)fail(line,'Expected goto LABEL if REGISTER');
        if(!Object.hasOwn(labels,m[1])||labels[m[1]]>=pending.length)fail(line,'Unknown or empty label '+m[1]);args=[labels[m[1]],src(m[2])];
      }else if(op==='harvest')args=operands(0);
      else if(op==='move'||op==='attack')args=[direction(operands(1)[0])];
      else if(op==='mark'){const a=operands(legacy?1:2);args=legacy?[src(a[0])]:[src(a[0]),value(a[1])];}
      else if(op==='build'){const a=operands(2);args=[direction(a[0]),direction(a[1])];}
      else if(op==='send'&&visual){args=[value(operands(1)[0])];}
      else if(op==='send'||op==='deposit'){const a=operands(2);args=[direction(a[0]),src(a[1])];}
      else if(op==='spawn'){const a=operands(2);if(!IDENT.test(a[0]))fail(line,'Invalid class reference');args=[a[0],direction(a[1])];}
      else fail(line,'Unsupported instruction '+op);
      for(const a of args)if(a&&typeof a==='object')Object.freeze(a);
      return Object.freeze({op,args:Object.freeze(args),line});
    });
    const cls={name:meta.class,size:meta.size,memory:meta.memory,...(visual?{eyesight:meta.eyesight}:{}),code:Object.freeze(code),constants:Object.freeze(constants),file};
    return Object.freeze(cls);
  }
  const className=source => /^\s*\.class\s+([A-Za-z_][A-Za-z0-9_-]*)\s*(?:[;#].*)?$/mi.exec(source)?.[1]||'untitled';
  function compileColony(colony,config=C.DEFAULT){
    if(!colony||!Array.isArray(colony.classes)||!colony.classes.length||colony.classes.length>config.limits.maxClasses)throw Error('Colony must have 1–'+config.limits.maxClasses+' class files');
    const classes=Object.create(null);
    for(const [i,f] of colony.classes.entries()){
      const source=typeof f==='string'?f:f.source, file=(typeof f==='string'?className(f)+'.ant':f.file)||'class-'+i+'.ant';
      const cls=compileClass(source,config,file);
      if(Object.hasOwn(classes,cls.name))throw new AssemblyError(file,1,'Duplicate class '+cls.name);
      classes[cls.name]=cls;
    }
    for(const cls of Object.values(classes))for(const instr of cls.code)if(instr.op==='spawn'&&!Object.hasOwn(classes,instr.args[0]))throw new AssemblyError(cls.file,instr.line,'Unknown spawn class '+instr.args[0]);
    if(!Object.hasOwn(classes,colony.queen))throw Error((colony.name||'Colony')+': unknown starting queen class '+colony.queen);
    return Object.freeze({name:String(colony.name||'Colony'),queen:colony.queen,classes:Object.freeze(classes)});
  }
  return Object.freeze({AssemblyError,compileClass,compileColony,className});
});
