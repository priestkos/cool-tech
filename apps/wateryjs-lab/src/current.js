// A metric, fixed-size current field. The first and last texels are
// located exactly on the supplied boundaries. Flat areas store exact zero.
export function currentMap({minX,maxX,minZ,maxZ,width=256,height=width,range=3,sample}={}){
  if(typeof sample!=='function'||![minX,maxX,minZ,maxZ,range].every(Number.isFinite)||
     minX>=maxX||minZ>=maxZ||range<=0||![width,height].every(n=>Number.isInteger(n)&&n>=2&&n<=4096))
    throw new RangeError('Expected finite ordered bounds, a positive range and a 2D sampling grid');
  const data=new Uint8ClampedArray(width*height*4),value={};
  let clipped=0,depth,mobility;
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4){
    const x=minX+(maxX-minX)*i/(width-1),z=minZ+(maxZ-minZ)*j/(height-1);
    value.x=value.z=value.foam=0;value.sun=1;value.depth=value.mobility=undefined;
    const s=sample(x,z,value)??value;
    const vx=s.x??0,vz=s.z??0,foam=s.foam??0,sun=s.sun??1;
    if(s.depth!==undefined){
      if(!Number.isFinite(s.depth))throw new RangeError('Non-finite depth')
      depth??=new Uint8ClampedArray(width*height).fill(255);
      depth[k/4]=s.depth*255;
    }
    if(s.mobility!==undefined){
      if(!Number.isFinite(s.mobility)||s.mobility<0||s.mobility>1)throw new RangeError('Expected sediment mobility 0–1')
      mobility??=new Uint8ClampedArray(width*height)
      mobility[k/4]=s.mobility*255
    }
    if(!Number.isFinite(vx+vz+foam+sun))throw new RangeError('Non-finite current at '+x+', '+z);
    if(Math.max(Math.abs(vx),Math.abs(vz))>range)clipped++;
    data[k]=128+127*Math.max(-1,vx/range);data[k+1]=128+127*Math.max(-1,vz/range);
    data[k+2]=255*foam;data[k+3]=255*sun;
  }
  return {data:new Uint8Array(data.buffer),width,height,minX,maxX,minZ,maxZ,range,clipped,
    depth:depth&&new Uint8Array(depth.buffer),mobility:mobility&&new Uint8Array(mobility.buffer)};
}

export function sampleCurrent(field,x,z,out={}){
  const {minX,maxX,minZ,maxZ,width:w,height:h,data,range}=field;
  const u=Math.max(0,Math.min(w-1,(x-minX)*(w-1)/(maxX-minX)));
  const v=Math.max(0,Math.min(h-1,(z-minZ)*(h-1)/(maxZ-minZ)));
  const i=Math.min(w-2,Math.floor(u)),j=Math.min(h-2,Math.floor(v));
  const dx=u-i,dy=v-j;
  const k=4*(i+w*j);
  function read(c){
    const a=k+c,b=k+w*4+c;
    return (data[a]*(1-dx)+data[a+4]*dx)*(1-dy)+(data[b]*(1-dx)+data[b+4]*dx)*dy;
  }
  out.x=(read(0)-128)*range/127;out.z=(read(1)-128)*range/127;
  out.foam=read(2)/255;out.sun=read(3)/255;
  const m=field.mobility,n=k/4
  if(m)out.mobility=((m[n]*(1-dx)+m[n+1]*dx)*(1-dy)+(m[n+w]*(1-dx)+m[n+w+1]*dx)*dy)/255
  else if(out.mobility!=null)out.mobility=0
  return out;
}

// Depth below the surveyed gauge, in metres. A saturated byte means
// unknown (at least a metre). An adjacent deep cell with zero bilinear
// weight must not turn a dry bank sample into an unbounded column.
export function currentDepth(field,x,z){
  if(!field?.depth)return null
  const {minX,maxX,minZ,maxZ,width:w,height:h,depth:d}=field
  if(!(x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ))return null
  const u=(x-minX)/(maxX-minX)*(w-1),v=(z-minZ)/(maxZ-minZ)*(h-1)
  const i=Math.min(w-2,Math.floor(u)),j=Math.min(h-2,Math.floor(v)),k=i+w*j
  const a=u-i,b=v-j
  const w00=(1-a)*(1-b),w10=a*(1-b),w01=(1-a)*b,w11=a*b
  if(w00>1e-12&&d[k]===255||w10>1e-12&&d[k+1]===255||
     w01>1e-12&&d[k+w]===255||w11>1e-12&&d[k+w+1]===255)return null
  return (w00*d[k]+w10*d[k+1]+w01*d[k+w]+w11*d[k+w+1])/255
}
