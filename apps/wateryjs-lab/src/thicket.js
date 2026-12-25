// A belt of thin obstacles: mangrove roots, reeds, piles. Single stems are
// the business of shoreField and stoneCurrent. This bake holds what they do
// together: the current spreads around dense clusters and runs faster in the
// gaps, and waves lose height on their way through. Metres, world XZ.
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(x,hi))

/**
 * stems: [{x,z,radius}] at the waterline. current: free stream in m/s.
 * waves: direction of travel. drag and loss are dimensionless gains on the
 * frontal width per area (1/m). friction is the bed's share in 1/m.
 */
export function createThicket({minX,maxX,minZ,maxZ,columns=72,rows=columns,stems=[],
  current=[0,0],waves=[1,0],drag=1.2,loss=1,friction=.5,spread=.22}={}){
  if(![minX,maxX,minZ,maxZ,drag,loss,friction,spread,...current,...waves].every(Number.isFinite)||
     minX>=maxX||minZ>=maxZ||drag<0||loss<0||friction<=0||spread<=0||!Math.hypot(...waves)||
     ![columns,rows].every(n=>Number.isInteger(n)&&n>=4&&n<=512)||
     !Array.isArray(stems)||!stems.every(s=>[s.x,s.z,s.radius].every(Number.isFinite)&&s.radius>0))
    throw new RangeError('Expected finite bounds, a grid and stems with a radius')
  const n=columns*rows,dx=(maxX-minX)/(columns-1),dz=(maxZ-minZ)/(rows-1)
  const solid=new Float32Array(n),sent=new Float32Array(n)
  // A Gaussian with unit area keeps the total frontal width on any grid.
  const wide=Math.max(spread,dx,dz),reach=3*wide
  for(const {x,z,radius} of stems){
    const i0=Math.max(0,Math.ceil((x-reach-minX)/dx)),i1=Math.min(columns-1,Math.floor((x+reach-minX)/dx))
    const j0=Math.max(0,Math.ceil((z-reach-minZ)/dz)),j1=Math.min(rows-1,Math.floor((z+reach-minZ)/dz))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)
      solid[j*columns+i]+=2*radius*Math.exp(-.5*((minX+i*dx-x)**2+(minZ+j*dz-z)**2)/(wide*wide))/(2*Math.PI*wide*wide)
  }
  function read(data,x,z){
    const u=clamp((x-minX)/dx,0,columns-1),v=clamp((z-minZ)/dz,0,rows-1)
    const i=Math.min(columns-2,Math.floor(u)),j=Math.min(rows-2,Math.floor(v)),k=j*columns+i,a=u-i,b=v-j
    return (data[k]*(1-a)+data[k+1]*a)*(1-b)+(data[k+columns]*(1-a)+data[k+columns+1]*a)*b
  }
  // Porous flow: velocity is the fall of the head over the local resistance.
  // The rim holds the head of the free stream, so the discharge that a
  // cluster refuses has to pass beside it. No cell gains or loses water.
  const ease=Float32Array.from(solid,a=>1/(1+drag*a/friction)),head=new Float64Array(n)
  for(let j=0,k=0;j<rows;j++)for(let i=0;i<columns;i++,k++)head[k]=-(current[0]*(minX+i*dx)+current[1]*(minZ+j*dz))
  const join=(a,b)=>2*ease[a]*ease[b]/(ease[a]+ease[b])
  const omega=2/(1+Math.sin(Math.PI/Math.max(columns,rows))),ix=1/(dx*dx),iz=1/(dz*dz)
  for(let pass=0;pass<4*Math.max(columns,rows);pass++){
    let moved=0
    for(let j=1;j<rows-1;j++)for(let i=1;i<columns-1;i++){
      const k=j*columns+i
      const w=join(k,k-1)*ix,e=join(k,k+1)*ix,s=join(k,k-columns)*iz,t=join(k,k+columns)*iz
      const step=omega*((w*head[k-1]+e*head[k+1]+s*head[k-columns]+t*head[k+columns])/(w+e+s+t)-head[k])
      head[k]+=step
      moved=Math.max(moved,Math.abs(step))
    }
    if(moved<1e-7)break
  }
  // Average the flux of both faces: that keeps the balance of the solve.
  const face=(a,b)=>join(a,b)*(head[a]-head[b])
  const vx=new Float32Array(n),vz=new Float32Array(n)
  for(let j=0,k=0;j<rows;j++)for(let i=0;i<columns;i++,k++){
    const l=i?k-1:k,r=i<columns-1?k+1:k,a=j?k-columns:k,b=j<rows-1?k+columns:k
    vx[k]=(face(l,k)+face(k,r))/(dx*(r-l))
    vz[k]=(face(a,k)+face(k,b))*columns/(dz*(b-a))
  }
  // Drag takes energy with the cube of the height. That gives 1/(1+beta x),
  // not an exponential: the first roots work hardest. Waves also turn in
  // behind a cluster, so a point looks upwind through a narrow fan.
  const heading=Math.atan2(waves[1],waves[0]),stride=.7*Math.min(dx,dz),far=Math.hypot(maxX-minX,maxZ-minZ)
  for(let j=0,k=0;j<rows;j++)for(let i=0;i<columns;i++,k++){
    let height=0
    for(let f=-2;f<=2;f++){
      const ux=Math.cos(heading+.19*f),uz=Math.sin(heading+.19*f)
      let path=0
      for(let d=0;d<far;d+=stride){
        const x=minX+i*dx-ux*d,z=minZ+j*dz-uz*d
        if(x<minX||x>maxX||z<minZ||z>maxZ)break
        path+=read(solid,x,z)*stride
      }
      height+=[.1,.24,.32,.24,.1][f+2]/(1+loss*path)
    }
    sent[k]=height
  }
  return {
    // Frontal width of the stems per area, 1/m.
    density:(x,z)=>read(solid,x,z),
    // Wave height here over the height in open water, 0-1.
    transmission:(x,z)=>read(sent,x,z),
    velocity(x,z,out={}){
      out.x=read(vx,x,z)
      out.z=read(vz,x,z)
      return out
    }
  }
}
