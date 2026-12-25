(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./config.js'):root.AntGame.Config);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AntGame.World=api;
})(globalThis,function(C){
  'use strict';
  function perlin(seed){
    const random=C.rng(seed), p=Array.from({length:256},(_,i)=>i);
    for(let i=255;i>0;i--){const j=Math.floor(random()*(i+1));[p[i],p[j]]=[p[j],p[i]];}
    const perm=p.concat(p);
    const fade=t=>t*t*t*(t*(t*6-15)+10), lerp=(a,b,t)=>a+(b-a)*t;
    function grad(code,x,y){
      switch(code&7){case 0:return x;case 1:return -x;case 2:return y;case 3:return -y;
      case 4:return (x+y)*Math.SQRT1_2;case 5:return (x-y)*Math.SQRT1_2;
      case 6:return (-x+y)*Math.SQRT1_2;default:return (-x-y)*Math.SQRT1_2;}
    }
    return (x,y)=>{
      let ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;ix&=255;iy&=255;
      const u=fade(fx),v=fade(fy),a=perm[ix]+iy,b=perm[ix+1]+iy;
      return lerp(lerp(grad(perm[a],fx,fy),grad(perm[b],fx-1,fy),u),
        lerp(grad(perm[a+1],fx,fy-1),grad(perm[b+1],fx-1,fy-1),u),v);
    };
  }
  function createGrid(width,height){
    if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>10000)throw Error('Invalid grid dimensions');
    const n=width*height;
    return {width,height,blocked:new Uint8Array(n),energy:new Float64Array(n),marks:new Float64Array(n).fill(C.EMPTY),occupied:new Int32Array(n).fill(-1),markExpiry:new Float64Array(n),queens:[]};
  }
  const index=(w,x,y)=>x<0||y<0||x>=w.width||y>=w.height?-1:y*w.width+x;
  const coords=(w,i)=>[i%w.width,Math.floor(i/w.width)];
  function neighbors(w,i){
    const [x,y]=coords(w,i), ns=[];
    for(let d=0;d<9;d++){if(d===4)continue;const j=index(w,x+C.DX[d],y+C.DY[d]); if(j>=0&&!w.blocked[j])ns.push(j);}
    return ns;
  }
  function distances(w,starts){
    const distance=new Int32Array(w.blocked.length).fill(-1), queue=new Int32Array(distance.length);
    let head=0,tail=0;
    for(const i of starts)if(i>=0&&i<distance.length&&!w.blocked[i]&&distance[i]===-1){distance[i]=0;queue[tail++]=i;}
    while(head<tail){const i=queue[head++];for(const j of neighbors(w,i))if(distance[j]===-1){distance[j]=distance[i]+1;queue[tail++]=j;}}
    return distance;
  }
  function components(w){
    const labels=new Int32Array(w.blocked.length).fill(-1),groups=[];
    for(let i=0;i<labels.length;i++){
      if(w.blocked[i]||labels[i]!==-1)continue;
      const id=groups.length, group=[i];labels[i]=id;
      for(let h=0;h<group.length;h++)for(const j of neighbors(w,group[h]))if(labels[j]===-1){labels[j]=id;group.push(j);}
      groups.push(group);
    }
    return{labels,groups};
  }
  function resourceDistances(w){
    const resources=[];for(let i=0;i<w.energy.length;i++)if(!w.blocked[i]&&w.energy[i]>0)resources.push(i);
    return distances(w,resources);
  }
  function validPlacements(w,positions,resourceDistance,queenDistance){
    if(positions.length!==2||new Set(positions).size!==positions.length)return false;
    if(positions.some(i=>!Number.isInteger(i)||i<0||i>=w.blocked.length||w.blocked[i]||w.occupied[i]!==-1))return false;
    const d=resourceDistances(w);
    if(positions.some(i=>d[i]<0||d[i]>resourceDistance||!neighbors(w,i).some(j=>!positions.includes(j))))return false;
    return distances(w,[positions[0]])[positions[1]]>=queenDistance;
  }
  // Thick walls prevent diagonal corner-cutting from bypassing the DFS maze.
  function carveMaze(w,random){
    w.blocked.fill(1);
    const pitch=5, width=3, nx=Math.max(1,Math.floor((w.width-1)/pitch)),ny=Math.max(1,Math.floor((w.height-1)/pitch));
    const seen=new Uint8Array(nx*ny);
    const carve=(a,b=a)=>{
      const ax=1+(a%nx)*pitch, ay=1+Math.floor(a/nx)*pitch,
        bx=1+(b%nx)*pitch,by=1+Math.floor(b/nx)*pitch;
      for(let y=Math.min(ay,by);y<Math.max(ay,by)+width;y++)
        for(let x=Math.min(ax,bx);x<Math.max(ax,bx)+width;x++)if(index(w,x,y)>=0)w.blocked[index(w,x,y)]=0;
    };
    const adjacent=i=>[i%nx>0?i-1:-1,i%nx<nx-1?i+1:-1,i>=nx?i-nx:-1,i+nx<nx*ny?i+nx:-1].filter(j=>j>=0);
    const first=Math.floor(random()*seen.length),stack=[first];seen[first]=1;carve(first);
    while(stack.length){
      const a=stack[stack.length-1],choices=adjacent(a).filter(b=>!seen[b]);
      if(!choices.length){stack.pop();continue;}
      const b=choices[Math.floor(random()*choices.length)];seen[b]=1;carve(a,b);stack.push(b);
    }
  }
  function addSand(w,fraction,random){
    if(fraction===0)return;
    const walls=[];
    for(let i=0;i<w.blocked.length;i++)if(w.blocked[i]===1)walls.push(i);
    // Exact approximate fraction, chosen independently of placement RNG.
    for(let i=walls.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[walls[i],walls[j]]=[walls[j],walls[i]];}
    for(let i=0;i<Math.min(walls.length,Math.max(walls.length?1:0,Math.round(walls.length*fraction)));i++)w.blocked[walls[i]]=2;
  }
  function generate(config,seed){
    const c=config.world, legacy=C.isLegacy(config);
    for(let attempt=0;attempt<c.retries;attempt++){
      const base=String(seed)+'|'+attempt;
      const terrain=perlin(C.hash(base+'|terrain')),resources=perlin(C.hash(base+'|resources'));
      const w=createGrid(c.width,c.height);
      let obstacles=0, deposits=0;
      if(c.type==='maze')carveMaze(w,C.rng(C.hash(base+'|maze')));
      for(let y=0;y<w.height;y++)for(let x=0;x<w.width;x++){
        const i=index(w,x,y), n=terrain((x+0.37)/c.obstacleScale,(y+0.73)/c.obstacleScale);
        if(c.type==='maze'?w.blocked[i]:n>c.obstacleThreshold){w.blocked[i]=1;obstacles++;continue;}
        const e=resources((x+9.81)/c.resourceScale,(y+17.23)/c.resourceScale);
        if(e>c.resourceThreshold){
          const t=Math.max(0,Math.min(1,(e-c.resourceThreshold)/0.48));
          w.energy[i]=Math.round(c.resourceMin+(c.resourceMax-c.resourceMin)*t);deposits++;
        }
      }
      if((legacy||c.type==='rich-cave')&&!obstacles||!deposits)continue;
      if(!legacy)addSand(w,c.sandFraction,C.rng(C.hash(base+'|sand')));
      const d=resourceDistances(w), random=C.rng(C.hash(base+'|placement'));
      const {groups}=components(w);
      const viable=groups.map(g=>g.filter(i=>d[i]>=0&&d[i]<=c.resourceDistance&&neighbors(w,i).length>0))
        .filter(g=>g.length>=2).sort((a,b)=>b.length-a.length);
      for(const group of viable){
        // Try a bounded selection of seeded, resource-proximate starting tiles.
        const choices=group.map(i=>({i,score:random()+(d[i]===0?1:0)})).sort((a,b)=>b.score-a.score);
        for(let j=0;j<Math.min(32,choices.length);j++){
          const a=choices[j].i, path=distances(w,[a]);
          const options=group.filter(b=>path[b]>=c.queenDistance&&neighbors(w,a).some(k=>k!==b)&&neighbors(w,b).some(k=>k!==a));
          if(!options.length)continue;
          // Prefer substantially separated sites with equally immediate access to resources.
          let max=0;for(const b of options)max=Math.max(max,path[b]);
          const far=options.filter(b=>path[b]>=Math.max(c.queenDistance,Math.floor(max*0.72)));
          far.sort((b1,b2)=>d[b1]-d[b2]||path[b2]-path[b1]||b1-b2);
          const best=far.filter(b=>d[b]===d[far[0]]);
          const b=best[Math.floor(random()*best.length)];
          if(validPlacements(w,[a,b],c.resourceDistance,c.queenDistance)){
            w.queens=random()<0.5?[a,b]:[b,a];w.attempt=attempt;return w;
          }
        }
      }
    }
    throw Error('Cannot generate a connected map with the requested resources and queen placement constraints after '+c.retries+' attempts. Adjust world settings or seed.');
  }
  function tileInfo(w,ants,team,x,y){
    const i=index(w,x,y);if(i<0)return 4;if(w.blocked[i])return 3;
    const ant=w.occupied[i]===-1?null:ants.get(w.occupied[i]);
    const kind=ant?(ant.team===team?1:2):0;
    const e=Math.min(w.energy[i],Math.floor((Number.MAX_SAFE_INTEGER-7)/8));
    return 8*e+kind;
  }
  function tileObservation(w,ants,team,x,y){
    const i=index(w,x,y);if(i<0)return [0,C.CONSTANTS.OUTSIDE];
    const ant=w.occupied[i]===-1?null:ants.get(w.occupied[i]);
    const tags=w.blocked[i]===2?C.CONSTANTS.SAND:w.blocked[i]===1?C.CONSTANTS.ROCK:ant?(ant.team===team?C.CONSTANTS.FRIEND:C.CONSTANTS.ENEMY):C.CONSTANTS.GROUND;
    return [w.energy[i],tags];
  }
  return Object.freeze({perlin,createGrid,index,coords,neighbors,distances,components,resourceDistances,validPlacements,generate,tileInfo,tileObservation,carveMaze});
});
