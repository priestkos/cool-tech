// Steady transport in a surveyed, single-thread channel. The water surface
// is prescribed. A local resistance profile divides ONE discharge between
// wet cells. Its cumulative flux supplies the lateral component at bends,
// contractions and split flow around obstacles. All distances in metres.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const lerp=(a,b,t)=>a+(b-a)*t;
function smooth(x){
  x=clamp(x,0,1);
  return x*x*(3-2*x);
}

const pairKey=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;

function readContour(input){
  if(!input||typeof input.length!=='number')throw new RangeError('Invalid obstacle contour');
  const points=[];
  if(input.length&&typeof input[0]==='number'){
    if(input.length%2)throw new RangeError('Invalid obstacle contour');
    for(let i=0;i<input.length;i+=2)points.push([input[i],input[i+1]]);
  }else for(const point of input){
    if(!point||point.length<2)throw new RangeError('Invalid obstacle contour');
    points.push([point[0],point[1]]);
  }
  if(points.length<3||points.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))
    throw new RangeError('Invalid obstacle contour');
  return points;
}

function prepareObstacle(obstacle){
  if(!obstacle||typeof obstacle!=='object')throw new RangeError('Invalid obstacle');
  const resistance=obstacle.resistance??1;
  if(!Number.isFinite(resistance)||resistance<0||resistance>1)throw new RangeError('Invalid obstacle');
  const source=obstacle.contours??(obstacle.polygon!==undefined?[obstacle.polygon]:null);
  if(source){
    if(!Array.isArray(source)||!source.length)throw new RangeError('Invalid obstacle contours');
    const contours=source.map(readContour);
    let minS=Infinity,maxS=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const contour of contours)for(const [s,y] of contour){
      minS=Math.min(minS,s);maxS=Math.max(maxS,s);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    }
    const halfS=(maxS-minS)*.5,halfY=(maxY-minY)*.5;
    const radius=obstacle.radius??Math.max(halfS,halfY);
    if(!Number.isFinite(radius)||radius<=0||!(halfS>0)||!(halfY>0))throw new RangeError('Invalid obstacle');
    return {kind:'polygon',contours,minS,maxS,minY,maxY,halfS,halfY,
      s:(minS+maxS)*.5,y:(minY+maxY)*.5,radius,resistance};
  }
  const {s,y,radius}=obstacle;
  if(![s,y,radius].every(Number.isFinite)||radius<=0)throw new RangeError('Invalid obstacle');
  return {kind:'circle',s,y,radius,halfS:radius,halfY:radius,
    minS:s-radius,maxS:s+radius,minY:y-radius,maxY:y+radius,resistance};
}

function signedDistance(obstacle,s,y){
  let inside=false,nearest=Infinity;
  for(const contour of obstacle.contours){
    let hit=false;
    for(let i=0,j=contour.length-1;i<contour.length;j=i++){
      const a=contour[j],b=contour[i],dx=b[0]-a[0],dy=b[1]-a[1];
      const t=clamp(((s-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
      nearest=Math.min(nearest,Math.hypot(s-a[0]-t*dx,y-a[1]-t*dy));
      if((a[1]>y)!==(b[1]>y)&&s<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;
    }
    inside ||= hit;
  }
  return inside?-nearest:nearest;
}

function convexHull(points){
  const sorted=[...new Map(points.map(p=>[`${p[0]},${p[1]}`,p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  if(sorted.length<3)return [];
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lower=[],upper=[];
  for(const p of sorted){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p)}
  for(let i=sorted.length-1;i>=0;i--){const p=sorted[i];while(upper.length>1&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p)}
  lower.pop();upper.pop();return lower.concat(upper);
}

/**
 * Slice a closed, indexed Three.js stone at a world-space water level.
 * The returned polygon coordinates are [s, y] = [world z, world x].
 * Matrix elements use Three.js' column-major Matrix4 layout.
 */
export function stoneSection(positions,indices,matrixElements,level=0){
  if(!positions||typeof positions.length!=='number'||positions.length<9||positions.length%3||
     !indices||typeof indices.length!=='number'||indices.length<3||indices.length%3||
     !matrixElements||matrixElements.length!==16||!Number.isFinite(level))
    throw new RangeError('Invalid stone section input');
  if(positions.length>750000||indices.length>1500000)throw new RangeError('Stone section exceeds geometry limits');
  for(let i=0;i<16;i++)if(!Number.isFinite(matrixElements[i]))throw new RangeError('Invalid stone matrix');
  const m=matrixElements,count=positions.length/3,world=new Float64Array(positions.length);
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<count;i++){
    const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
    if(![x,y,z].every(Number.isFinite))throw new RangeError('Invalid stone position');
    const wx=m[0]*x+m[4]*y+m[8]*z+m[12],wy=m[1]*x+m[5]*y+m[9]*z+m[13],wz=m[2]*x+m[6]*y+m[10]*z+m[14];
    if(![wx,wy,wz].every(Number.isFinite))throw new RangeError('Invalid transformed stone position');
    world[i*3]=wx;world[i*3+1]=wy;world[i*3+2]=wz;
    min[0]=Math.min(min[0],wx);min[1]=Math.min(min[1],wy);min[2]=Math.min(min[2],wz);
    max[0]=Math.max(max[0],wx);max[1]=Math.max(max[1],wy);max[2]=Math.max(max[2],wz);
  }
  const span=Math.max(max[0]-min[0],max[1]-min[1],max[2]-min[2],1e-4);
  const epsilon=Math.max(1e-8,span*1e-7,Math.max(...min.map(Math.abs),...max.map(Math.abs))*1e-12);
  if(level<min[1]-epsilon||level>max[1]+epsilon)return null;
  const points=[],pointIds=new Map(),normalSegments=new Map(),coplanarCounts=new Map();
  const addPoint=(s,y)=>{
    const a=Math.round(s/epsilon),b=Math.round(y/epsilon),key=`${a},${b}`;
    if(pointIds.has(key))return pointIds.get(key);
    const id=points.length;points.push([s,y]);pointIds.set(key,id);return id;
  };
  const addSegment=(store,a,b)=>{
    const ia=addPoint(a[0],a[1]),ib=addPoint(b[0],b[1]);
    if(ia===ib)return;
    const key=pairKey(ia,ib);store.set(key,(store.get(key)||0)+1);
  };
  for(let t=0;t<indices.length;t+=3){
    const ids=[indices[t],indices[t+1],indices[t+2]];
    if(ids.some(i=>!Number.isInteger(i)||i<0||i>=count))throw new RangeError('Invalid stone index');
    const v=ids.map(i=>[world[i*3+2],world[i*3],world[i*3+1]-level]);
    const on=v.map(p=>Math.abs(p[2])<=epsilon);
    if(on.every(Boolean)){
      for(let k=0;k<3;k++)addSegment(coplanarCounts,v[k],v[(k+1)%3]);
      continue;
    }
    const hits=[];
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],da=a[2],db=b[2];
      if(on[k])hits.push([a[0],a[1]]);
      if((da< -epsilon&&db>epsilon)||(da>epsilon&&db< -epsilon)){
        const q=da/(da-db);hits.push([lerp(a[0],b[0],q),lerp(a[1],b[1],q)]);
      }
    }
    const unique=[];
    for(const p of hits)if(!unique.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<=epsilon))unique.push(p);
    if(unique.length>=2){
      let a=unique[0],b=unique[1],best=-1;
      for(let i=0;i<unique.length;i++)for(let j=i+1;j<unique.length;j++){
        const d=(unique[i][0]-unique[j][0])**2+(unique[i][1]-unique[j][1])**2;
        if(d>best){best=d;a=unique[i];b=unique[j]}
      }
      addSegment(normalSegments,a,b);
    }
  }
  const edges=new Map(normalSegments);
  for(const [key,n] of coplanarCounts)if(n===1&&!edges.has(key))edges.set(key,1);
  if(!edges.size)return null;
  const adjacency=new Map();
  for(const key of edges.keys()){
    const [a,b]=key.split(':').map(Number);
    if(!adjacency.has(a))adjacency.set(a,[]);if(!adjacency.has(b))adjacency.set(b,[]);
    adjacency.get(a).push(b);adjacency.get(b).push(a);
  }
  const used=new Set(),contours=[];
  let closed=true;
  for(const key of edges.keys()){
    if(used.has(key))continue;
    const [start,next]=key.split(':').map(Number),loop=[start];
    let prev=start,at=next;used.add(key);
    while(at!==start&&loop.length<=edges.size+1){
      loop.push(at);
      const candidates=(adjacency.get(at)||[]).filter(n=>n!==prev&&!used.has(pairKey(at,n)));
      if(!candidates.length){closed=false;break}
      const n=candidates[0];used.add(pairKey(at,n));prev=at;at=n;
    }
    if(at!==start){closed=false;continue}
    const contour=loop.map(i=>points[i]);
    let area=0;for(let i=0,j=contour.length-1;i<contour.length;j=i++)area+=contour[j][0]*contour[i][1]-contour[i][0]*contour[j][1];
    if(contour.length>=3&&Math.abs(area)>epsilon*epsilon)contours.push(contour);
  }
  // A plane passing exactly through a pinched mesh vertex can make a contour
  // graph ambiguous. Its projected hull remains a stable, conservative slice.
  if(!closed||!contours.length){
    const hull=convexHull(points);
    if(hull.length>=3)contours.splice(0,contours.length,hull);else return null;
  }
  let minS=Infinity,maxS=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const contour of contours)for(const [s,y] of contour){minS=Math.min(minS,s);maxS=Math.max(maxS,s);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
  const halfS=(maxS-minS)*.5,halfY=(maxY-minY)*.5,radius=Math.max(halfS,halfY);
  if(!(radius>epsilon))return null;
  return {s:(minS+maxS)*.5,y:(minY+maxY)*.5,radius,resistance:1,
    bounds:{minS,maxS,minY,maxY},contours,polygon:contours[0]};
}

export function bakeReach({sections,obstacles=[],depthAt,speed=.52,discharge,columns=21,maxStep=.4}={}){
  if(!Array.isArray(sections)||sections.length<2||!Array.isArray(obstacles)||
     !Number.isInteger(columns)||columns<3||columns>129||
     !Number.isFinite(maxStep)||maxStep<=0||!Number.isFinite(speed)||speed<=0||
     (discharge!==undefined&&(!Number.isFinite(discharge)||discharge<0))||
     (depthAt!==undefined&&typeof depthAt!=='function'))throw new RangeError('Invalid reach options');
  if(sections.length>4096)throw new RangeError('Reach exceeds 4096 rows');
  const first=new Uint32Array(sections.length),spacing=new Float64Array(sections.length).fill(maxStep);
  for(let i=0;i<sections.length;i++){
    const {s,halfWidth,depth,bend=0}=sections[i];
    if(![s,halfWidth,depth,bend].every(Number.isFinite)||halfWidth<=0||depth<0||
       (i&&s<=sections[i-1].s))throw new RangeError('Invalid section at '+i);
  }
  const prepared=obstacles.map(prepareObstacle);
  for(const o of prepared){
    if(!o.resistance)continue;
    const detail=o.kind==='polygon'?Math.max(.005,(o.maxS-o.minS)/3):o.radius;
    if(detail>=maxStep)continue;
    const lo=o.kind==='polygon'?o.minS:o.s-o.radius,hi=o.kind==='polygon'?o.maxS:o.s+o.radius;
    for(let i=1;i<sections.length&&sections[i-1].s<=hi;i++)if(sections[i].s>=lo)spacing[i]=Math.min(spacing[i],detail);
  }
  let rows=1;
  for(let i=1;i<sections.length;i++){
    rows+=Math.ceil((sections[i].s-sections[i-1].s)/spacing[i]);
    if(rows>4096)throw new RangeError('Reach exceeds 4096 rows');
    first[i]=rows-1;
  }
  const station=new Float64Array(rows),half=new Float64Array(rows),area=new Float64Array(rows);
  const travel=new Float64Array(rows),depth=new Float32Array(columns*rows);
  const along=new Float32Array(depth.length),across=new Float32Array(depth.length);
  const share=new Float64Array(depth.length),step=2/columns;
  for(let j=0,k=0;j<rows;j++){
    if(j>first[k+1])k++;
    const a=sections[k],b=sections[k+1],t=(j-first[k])/(first[k+1]-first[k]);
    const s=station[j]=t===1?b.s:lerp(a.s,b.s,t);
    if(j&&s<=station[j-1])throw new RangeError('Insufficient station precision');
    const w=half[j]=lerp(a.halfWidth,b.halfWidth,t),h=lerp(a.depth,b.depth,t);
    const bend=clamp(lerp(a.bend??0,b.bend??0,t),-.55,.55);
    for(let i=0;i<columns;i++){
      const at=j*columns+i,r=(i+.5)*step-1;
      const d=depthAt?depthAt(s,r*w,w,h):h;
      if(!Number.isFinite(d))throw new RangeError('Non-finite bed sample');
      if(d<=0)continue;
      depth[at]=d;area[j]+=step*w*d;
      along[at]=Math.cbrt(d*d)*(1+bend*r)*smooth((1-Math.abs(r))/.19);
    }
  }
  // A solid core removes wet area, while the pressure shoulder and recovering
  // lee slow water. Polygons come from a real mesh section; circles stay as the
  // inexpensive, backwards-compatible pier representation.
  for(const o of prepared){
    if(!o.resistance)continue;
    const wakeLength=clamp(7*Math.max(o.halfS,o.halfY,.08),.5,9);
    for(let j=0;j<rows;j++){
      const s=station[j];
      if(o.kind==='circle'){
        const x=(s-o.s)/o.radius;
        if(x< -2.7||x>9)continue;
        for(let i=0;i<columns;i++){
          const at=j*columns+i,r=((i+.5)*step-1)*half[j],v=(r-o.y)/o.radius,rr=x*x+v*v;
          if(rr<1)depth[at]*=1-o.resistance;
          const shoulder=1-smooth((rr-1)/5.76);
          const lee=x>0?.89*(1-smooth(x/9))*Math.exp(-v*v/(1+.08*x)):0;
          along[at]*=1-o.resistance*Math.max(shoulder,lee);
        }
      }else{
        if(s<o.minS-wakeLength*.25||s>o.maxS+wakeLength)continue;
        const crossCell=2*half[j]/columns;
        const edgeSoft=Math.max(crossCell*.38,1e-5),shoulderRange=Math.max(o.halfY*1.6,.08);
        for(let i=0;i<columns;i++){
          const at=j*columns+i,y=((i+.5)*step-1)*half[j];
          if(y<o.minY-shoulderRange||y>o.maxY+shoulderRange)continue;
          const signed=signedDistance(o,s,y);
          const solid=smooth((edgeSoft-signed)/(2*edgeSoft));
          const shoulder=1-smooth(Math.max(0,signed)/shoulderRange);
          const dx=Math.max(0,s-o.maxS),wakeWidth=o.halfY+.06+.1*dx;
          const lee=dx>0?.88*(1-smooth(dx/wakeLength))*Math.exp(-(((y-o.y)/wakeWidth)**2)):0;
          depth[at]*=1-o.resistance*solid;
          along[at]*=1-o.resistance*Math.max(.96*solid,.32*shoulder,lee);
        }
      }
    }
  }
  const mean=discharge??Float64Array.from(first,j=>area[j]).sort()[first.length>>1]*speed;
  let open=true;
  for(let j=0;j<rows;j++){
    let flux=0;area[j]=0;
    const dx=step*half[j],start=j*columns;
    for(let at=start;at<start+columns;at++){
      const wet=depth[at]*dx;area[j]+=wet;
      const part=wet*along[at];share[at]=flux+.5*part;flux+=part;
    }
    if(!(flux>0)){open=false;break}
    for(let at=start;at<start+columns;at++){
      along[at]=depth[at]>0?along[at]*mean/flux:0;
      share[at]*=mean/flux;
    }
  }
  const flow=open?mean:0,foam=new Float32Array(depth.length);
  if(!flow)along.fill(0);
  for(let j=0;flow>0&&j<rows;j++){
    const a=Math.max(0,j-1),b=Math.min(rows-1,j+1),ds=station[b]-station[a];
    const slope=(half[b]-half[a])/ds;
    if(j)travel[j]=travel[j-1]+speed*(station[j]-station[j-1])*(area[j]+area[j-1])/(2*flow);
    for(let i=0;i<columns;i++){
      const at=j*columns+i,u=along[at];if(!u)continue;
      const change=(share[b*columns+i]-share[a*columns+i])/ds;
      across[at]=clamp(u*((i+.5)*step-1)*slope-change/depth[at],-u,u);
    }
  }
  // A compact divergence-free wake potential adds a counter-rotating pair
  // behind each stone. Its small longitudinal component is renormalised per
  // row so the prescribed discharge remains exact.
  const vortexCross=new Float32Array(depth.length);
  for(const o of prepared){
    if(!flow||!o.resistance)continue;
    const tailLength=clamp(4*Math.max(o.halfS,o.halfY,.06),.35,3.4),width=Math.max(o.halfY,.06),amp=.12*speed*o.resistance;
    for(let j=0;j<rows;j++){
      const x=station[j]-o.maxS;if(x<0||x>tailLength*4)continue;
      const X=x/tailLength,ramp=smooth(X/.22),rampD=(X<.22?6*(X/.22)*(1-X/.22)/.22:0);
      const decay=Math.exp(-X/1.55),f=ramp*decay,df=(rampD-ramp/1.55)*decay;
      const dx=2*half[j]/columns,start=j*columns;
      for(let i=0;i<columns;i++){
        const at=start+i;if(!depth[at])continue;
        const y=((i+.5)*step-1)*half[j],Y=(y-o.y)/width;
        if(Math.abs(Y)>3.6)continue;
        const g=Math.exp(-.5*Y*Y),u=amp*f*(1-Y*Y)*g,v=-amp*(width/tailLength)*df*Y*g;
        along[at]=Math.max(0,along[at]+u);vortexCross[at]+=v;
        // Two side ribbons shed from the section narrow and merge downstream.
        const spread=o.halfY*.55*Math.exp(-x/(tailLength*.9));
        const ribbon=Math.max(dx*.8,Math.min(.24,o.halfY*.13+x*.018),.025);
        const decayFoam=Math.exp(-x/(tailLength*1.7))*o.resistance;
        const side=Math.max(Math.exp(-.5*((y-o.y-spread)/ribbon)**2),Math.exp(-.5*((y-o.y+spread)/ribbon)**2));
        const center=.38*Math.exp(-.5*((y-o.y)/(ribbon*1.45))**2);
        foam[at]=Math.max(foam[at],clamp(.94*decayFoam*Math.max(side,center),0,1));
      }
    }
  }
  if(flow){
    for(let j=0;j<rows;j++){
      let flux=0;const start=j*columns,dx=step*half[j];
      for(let at=start;at<start+columns;at++)flux+=depth[at]*dx*along[at];
      if(flux>0){const scale=flow/flux;for(let at=start;at<start+columns;at++)along[at]*=scale}
      for(let at=start;at<start+columns;at++)if(depth[at])across[at]=clamp(across[at]+vortexCross[at],-along[at],along[at]);
    }
  }
  return {rows,columns,first,station,half,depth,along,across,travel,foam,flow,open};
}
