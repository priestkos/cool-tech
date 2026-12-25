const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));

function readContour(input){
  if(!input||typeof input.length!=='number')throw new RangeError('Invalid obstacle contour');
  const points=[];
  if(input.length&&typeof input[0]==='number'){
    if(input.length%2)throw new RangeError('Invalid obstacle contour');
    for(let i=0;i<input.length;i+=2)points.push([input[i+1],input[i]]);
  }else for(const point of input){
    if(!point||point.length<2)throw new RangeError('Invalid obstacle contour');
    points.push([point[1],point[0]]);
  }
  if(points.length<3||points.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))
    throw new RangeError('Invalid obstacle contour');
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const [x,z] of points){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)}
  return {points,minX,maxX,minZ,maxZ};
}

function prepareObstacle(obstacle){
  const source=Array.isArray(obstacle)?[obstacle]:obstacle?.contours??(obstacle?.polygon!==undefined?[obstacle.polygon]:null);
  if(!Array.isArray(source)||!source.length)throw new RangeError('Invalid obstacle contours');
  const contours=source.map(readContour);
  return {
    contours,
    minX:Math.min(...contours.map(c=>c.minX)),maxX:Math.max(...contours.map(c=>c.maxX)),
    minZ:Math.min(...contours.map(c=>c.minZ)),maxZ:Math.max(...contours.map(c=>c.maxZ))
  };
}

function onSegment(x,z,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,len2=dx*dx+dz*dz;
  const t=clamp(((x-ax)*dx+(z-az)*dz)/(len2||1),0,1);
  return (x-ax-t*dx)**2+(z-az-t*dz)**2<1e-18;
}

function insideContour(contour,x,z){
  const p=contour.points;let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [ax,az]=p[j],[bx,bz]=p[i];
    if(onSegment(x,z,ax,az,bx,bz))return true;
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  }
  return inside;
}

function insideObstacles(obstacles,x,z){
  for(const obstacle of obstacles){
    if(x<obstacle.minX||x>obstacle.maxX||z<obstacle.minZ||z>obstacle.maxZ)continue;
    for(const contour of obstacle.contours)if(x>=contour.minX&&x<=contour.maxX&&z>=contour.minZ&&z<=contour.maxZ&&insideContour(contour,x,z))return true;
  }
  return false;
}

function eikonal(a,b,dx,dz){
  if(!Number.isFinite(a))return Number.isFinite(b)?b+dz:Infinity;
  if(!Number.isFinite(b))return a+dx;
  const invX=1/(dx*dx),invZ=1/(dz*dz);
  const A=invX+invZ,B=-2*(a*invX+b*invZ),C=a*a*invX+b*b*invZ-1;
  const root=(-B+Math.sqrt(Math.max(0,B*B-4*A*C)))/(2*A);
  return root>=Math.max(a,b)?root:Math.min(a+dx,b+dz);
}

function propagateDistance(distance,fixed,width,height,dx,dz){
  const inf=Infinity;
  for(let cycle=0;cycle<6;cycle++){
    let largest=0;
    for(const reverseZ of [false,true])for(const reverseX of [false,true]){
      const j0=reverseZ?height-1:0,jEnd=reverseZ?-1:height,jStep=reverseZ?-1:1;
      const i0=reverseX?width-1:0,iEnd=reverseX?-1:width,iStep=reverseX?-1:1;
      for(let j=j0;j!==jEnd;j+=jStep)for(let i=i0;i!==iEnd;i+=iStep){
        const k=j*width+i;if(fixed[k])continue;
        const ax=Math.min(i?distance[k-1]:inf,i+1<width?distance[k+1]:inf);
        const az=Math.min(j?distance[k-width]:inf,j+1<height?distance[k+width]:inf);
        const next=eikonal(ax,az,dx,dz);
        if(next<distance[k]){largest=Math.max(largest,distance[k]-next);distance[k]=next}
      }
    }
    if(largest<1e-5)break;
  }
}

/** Bake signed shoreline distance, inward-water direction and foam source potential. */
export function shoreField(options={}){
  return bakeShore(options,null);
}

// Bed heights and current samples are independent of the water level.
// Interval stages share them; only the contour, distance and potential
// are rebuilt per level, against that level's own stone sections.
function bakeShore({minX,minZ,maxX,maxZ,width,height,level=0,bed,obstacles=[],velocity}={},cache){
  if(![minX,minZ,maxX,maxZ,level].every(Number.isFinite)||minX>=maxX||minZ>=maxZ||
     ![width,height].every(n=>Number.isInteger(n)&&n>=2&&n<=4096)||
     typeof bed!=='function'||!Array.isArray(obstacles)||(velocity!==undefined&&typeof velocity!=='function'))
    throw new RangeError('Expected finite ordered bounds, a bed sampler and a valid grid');
  const dx=(maxX-minX)/(width-1),dz=(maxZ-minZ)/(height-1),size=width*height;
  let heights=cache?.heights;
  if(!heights){
    heights=new Float64Array(size);
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const h=bed(minX+i*dx,minZ+j*dz);
      if(!Number.isFinite(h))throw new RangeError('Non-finite bed sample');
      heights[j*width+i]=h;
    }
    if(cache)cache.heights=heights;
  }
  // Index by scanline so a large set of stone sections is visited only
  // near its own Z extent. Boundary interpolation still uses exact contours.
  const stones=obstacles.map(prepareObstacle),wet=new Uint8Array(size);
  const rows=Array.from({length:height},(_,j)=>{
    const z=minZ+j*dz;
    return stones.filter(o=>z>=o.minZ&&z<=o.maxZ);
  });
  const isWet=(x,z)=>{
    const h=bed(x,z);if(!Number.isFinite(h))throw new RangeError('Non-finite bed sample');
    return h<level&&!insideObstacles(stones,x,z);
  };

  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=j*width+i,x=minX+i*dx,z=minZ+j*dz,h=heights[k];
    wet[k]=h<level&&!insideObstacles(rows[j],x,z)?1:0;
  }

  const distance=new Float64Array(size).fill(Infinity),fixed=new Uint8Array(size);
  const boundary=(ka,kb,xa,za,xb,zb,span)=>{
    if(wet[ka]===wet[kb])return;
    let lo=0,hi=1,side=wet[ka];
    for(let n=0;n<20;n++){
      const t=(lo+hi)*.5,x=xa+(xb-xa)*t,z=za+(zb-za)*t;
      if(isWet(x,z)===Boolean(side))lo=t;else hi=t;
    }
    const t=(lo+hi)*.5,da=t*span,db=(1-t)*span;
    if(da<distance[ka]){distance[ka]=da;fixed[ka]=1}
    if(db<distance[kb]){distance[kb]=db;fixed[kb]=1}
  };
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=j*width+i,x=minX+i*dx,z=minZ+j*dz;
    if(i+1<width)boundary(k,k+1,x,z,x+dx,z,dx);
    if(j+1<height)boundary(k,k+width,x,z,x,z+dz,dz);
  }
  propagateDistance(distance,fixed,width,height,dx,dz);

  // Reuse the propagation buffer. Dry texels point away from dry land,
  // so the normal is continuous across the wet boundary.
  const signed=distance;
  for(let k=0;k<size;k++)if(!wet[k])signed[k]=-signed[k];
  const at=(i,j)=>signed[j*width+i];
  const nx=new Float32Array(size),nz=new Float32Array(size);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=j*width+i;
    const xSlope=i===0?(at(1,j)-at(0,j))/dx:i===width-1?(at(i,j)-at(i-1,j))/dx:(at(i+1,j)-at(i-1,j))/(2*dx);
    const zSlope=j===0?(at(i,1)-at(i,0))/dz:j===height-1?(at(i,j)-at(i,j-1))/dz:(at(i,j+1)-at(i,j-1))/(2*dz);
    const x=Number.isFinite(xSlope)?Math.fround(xSlope):0,z=Number.isFinite(zSlope)?Math.fround(zSlope):0;
    const mag=Math.hypot(x,z);if(mag>1e-8){nx[k]=x/mag;nz[k]=z/mag}
  }

  let flowX=velocity?cache?.flowX:null,flowZ=velocity?cache?.flowZ:null,speed=velocity?cache?.speed:null;
  if(velocity&&!speed){
    flowX=new Float32Array(size);flowZ=new Float32Array(size);speed=new Float32Array(size);
    if(cache)Object.assign(cache,{flowX,flowZ,speed});
    const out={x:0,z:0};
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const k=j*width+i;out.x=out.z=0;
      const v=velocity(minX+i*dx,minZ+j*dz,out)??out,vx=v.x??0,vz=v.z??0;
      if(!Number.isFinite(vx)||!Number.isFinite(vz))throw new RangeError('Non-finite velocity sample');
      flowX[k]=vx;flowZ[k]=vz;speed[k]=Math.hypot(vx,vz);
    }
  }

  const data=cache?.allocate?cache.allocate(size*4):new Uint8Array(size*4),band=clamp(3*Math.min(dx,dz),.12,1.1);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=j*width+i,d=signed[k],distanceOut=Number.isFinite(d)?clamp(d,-1,1):(wet[k]?1:-1);
    const normalX=nx[k],normalZ=nz[k];
    let curvature=0;
    if(i>0&&i+1<width)curvature+=(nx[k+1]-nx[k-1])/(2*dx);
    if(j>0&&j+1<height)curvature+=(nz[k+width]-nz[k-width])/(2*dz);
    const concave=clamp((curvature-.04)/.9,0,1);
    let potential=0;
    if(wet[k]&&Number.isFinite(d)){
      const near=Math.exp(-Math.max(0,d)/band);
      let flowActivity=0,impact=0,convergence=0;
      if(velocity){
        const v=speed[k],vx=flowX[k],vz=flowZ[k];
        flowActivity=clamp(v/.45,0,1);
        impact=v>1e-5?clamp(-(vx*normalX+vz*normalZ)/v,0,1):0;
        const dvx=i===0?(flowX[k+1]-vx)/dx:i===width-1?(vx-flowX[k-1])/dx:(flowX[k+1]-flowX[k-1])/(2*dx);
        const dvz=j===0?(flowZ[k+width]-vz)/dz:j===height-1?(vz-flowZ[k-width])/dz:(flowZ[k+width]-flowZ[k-width])/(2*dz);
        convergence=clamp(-(dvx+dvz)*.5,0,1);
      }
      potential=near*clamp(flowActivity*(.12+.78*impact)+.48*concave*(velocity ? .2+.8*flowActivity : .18)+.25*convergence,0,1);
    }
    const q=k*4;
    data[q]=Math.round(128+127*distanceOut);
    data[q+1]=Math.round(128+127*clamp(normalX,-1,1));
    data[q+2]=Math.round(128+127*clamp(normalZ,-1,1));
    data[q+3]=Math.round(255*clamp(potential,0,1));
  }
  return {minX,minZ,maxX,maxZ,width,height,data};
}

export const shoreSteps=32;
/**
 * Interval shore maps for a varying water level. Each level gets its own
 * contour from the real bed and its own stone sections (pass
 * `obstacles(level)` for level-dependent cuts). `select(level)` writes a
 * byte blend of the two neighbouring stages into `data` and returns true
 * only if the 1/32 blend step changed. The signed distance then crosses
 * zero between two stages, so the contour moves continuously in time and
 * space instead of jumping at a stage switch. Use fork(level) for a second
 * independently driven volume over the same read-only stage stack.
 */
export function shoreStages({levels,obstacles=[],level,...options}={}){
  if(!Array.isArray(levels)||levels.length<2||levels.length>16||!levels.every(Number.isFinite)||
     levels.some((v,i)=>i&&v<=levels[i-1])||(typeof obstacles!=='function'&&!Array.isArray(obstacles)))
    throw new RangeError('Expected 2–16 increasing finite levels and stone sections');
  const snapshot=levels.slice();
  // One backing store lets WebGPU upload the complete stage stack once.
  // Allocation happens only after bakeShore has validated the grid.
  let stack,offset=0;
  const cache={allocate(length){
    stack??=new Uint8Array(snapshot.length*length);
    const page=stack.subarray(offset,offset+length);
    offset+=length;
    return page;
  }};
  const stages=snapshot.map(at=>bakeShore({...options,level:at,
    obstacles:typeof obstacles==='function'?obstacles(at):obstacles},cache).data);
  const {minX,minZ,maxX,maxZ,width,height}=options;
  // Two byte lanes per multiply. Five weight bits plus eight colour bits
  // fit in each halfword, so carries never cross the separator.
  const rgba=stages.map(s=>new Uint32Array(s.buffer,s.byteOffset,s.byteLength/4));
  const survey={minX,minZ,maxX,maxZ,width,height,stack,stages,rgba,levels:snapshot};
  return shoreCursor(survey,Number.isFinite(level)?level:clamp(0,snapshot[0],snapshot[snapshot.length-1]));
}

// Active blend cursor over an immutable stage stack. Each fork owns only
// its materialised RGBA target and level/version state.
function shoreCursor(survey,initialLevel){
  const {minX,minZ,maxX,maxZ,width,height,stack,stages,rgba,levels}=survey;
  const data=new Uint8Array(stages[0].length),target=new Uint32Array(data.buffer);
  let ready=-1;
  function materialize(){
    if(ready===field.version)return data;
    const k=field.lower,step=field.weight,n=stages.length-1;
    const a=stages[k],b=stages[Math.min(n,k+1)];
    if(!step)data.set(a);
    else if(step===shoreSteps)data.set(b);
    else {
      const l=rgba[k],h=rgba[k+1],r=shoreSteps-step,mask=0x00ff00ff,bias=0x00100010;
      for(let i=0;i<target.length;i++){
        const x=l[i],y=h[i];
        const even=((x&mask)*r+(y&mask)*step+bias)>>>5;
        const odd=(((x>>>8)&mask)*r+((y>>>8)&mask)*step+bias)>>>5;
        target[i]=(even&mask)|((odd&mask)<<8);
      }
    }
    ready=field.version;
    return data;
  }
  function red(i){
    if(ready===field.version)return data[i];
    const k=field.lower,s=field.weight;
    return (stages[k][i]*(32-s)+stages[k+1][i]*s+16)>>5;
  }
  const field={minX,minZ,maxX,maxZ,width,height,get data(){return materialize()},stack,levels:levels.slice(),stages,
    level:NaN,lower:0,weight:0,version:0,
    select(value,defer=false){
      if(!Number.isFinite(value))throw new RangeError('Expected a finite level');
      const n=levels.length-1,v=clamp(value,levels[0],levels[n]);
      let k=0;
      while(k<n-1&&v>levels[k+1])k++;
      let step=Math.round((v-levels[k])/(levels[k+1]-levels[k])*shoreSteps);
      if(step===shoreSteps&&k<n-1){k++;step=0}
      field.level=value;
      if(field.version&&k===field.lower&&step===field.weight){
        if(!defer)materialize();
        return false;
      }
      field.lower=k;field.weight=step;field.version++;
      if(!defer)materialize();
      return true;
    },
    /** Signed distance in metres at the current blend, positive in water. */
    distance(x,z){
      const u=(x-minX)*(width-1)/(maxX-minX),w=(z-minZ)*(height-1)/(maxZ-minZ);
      if(!(u>=0&&w>=0&&u<=width-1&&w<=height-1))return -1;
      const i=Math.min(width-2,Math.floor(u)),j=Math.min(height-2,Math.floor(w)),a=u-i,b=w-j,k=4*(i+width*j);
      return ((1-b)*((1-a)*red(k)+a*red(k+4))+b*((1-a)*red(k+4*width)+a*red(k+4*width+4))-128)/127;
    },
    fork(nextLevel=field.level){return shoreCursor(survey,nextLevel)}
  };
  field.select(initialLevel);
  return field;
}
