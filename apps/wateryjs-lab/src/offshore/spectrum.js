import {hash01} from './random.js'
import {createFFT} from '../lagoon/fft.js'

const g=9.81,tau=2*Math.PI
const finite=Number.isFinite
// cosh(k*(H-d))/cosh(k*H), expressed with negative exponents to avoid
// overflow and to recover exp(-k*d) in the deep-water limit.
export function oceanPressure(k,d,H){
  if(!(finite(k)&&k>=0&&finite(d)&&H>0))throw RangeError('Invalid dynamic pressure input')
  if(k===0||d<=0)return 1
  const y=Math.min(d,H)
  return (Math.exp(-k*y)+Math.exp(-k*(2*H-y)))/(1+Math.exp(-2*k*H))
}
const ramp=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
const defaults=[
  {height:1.75,period:9.6,heading:[-.55,-1],spread:15,gamma:4.9},
  {height:1.47,period:5.35,heading:[.84,-.63],spread:5,gamma:3.3}
]
export function oceanFrequency(k,depth){
  if(!(k>=0&&finite(k)&&depth>0))throw RangeError('Invalid dispersion input')
  return k===0?0:Math.sqrt(g*k*Math.tanh(k*depth))
}
export function oceanWavenumber(w,depth){
  if(!(w>=0&&finite(w)&&depth>0))throw RangeError('Invalid dispersion input')
  if(w===0||depth===Infinity)return w*w/g
  const p=w*w/g
  let k=Math.max(p,Math.sqrt(p/depth))
  for(let i=0;i<9;i++){
    const a=k*depth,f=Math.tanh(a)
    k-=(k*f-p)/(f+a*(1-f*f))
  }
  return k
}

function component(def){
  const {height,period,heading,spread,gamma}=def
  if(![height,period,gamma,spread,heading?.[0],heading?.[1]].every(finite)||height<0||height>30||
    period<=.15||period>55||gamma<=0||gamma>20||spread<0||spread>96||!Math.hypot(...heading))
    throw RangeError('Invalid sea component')
  const norm=Math.hypot(...heading),dx=heading[0]/norm,dz=heading[1]/norm,peak=tau/period
  // Integral over angle is frequency independent and absorbed by the
  // final variance normalisation. The angular density is cos^(2s)(θ/2).
  return (w,ux,uz)=>{
    const sigma=w<peak?.07:.09,r=Math.exp(-.5*((w-peak)/(sigma*peak))**2)
    return w**-5*Math.exp(-1.25*(peak/w)**4)*gamma**r*
      Math.max(0,.5+.5*(ux*dx+uz*dz))**spread
  }
}

/** Three disjoint radial bands in rad/m. The amplitude table is in
 * Fourier series convention, so a complex inverse sum has no 1/N².
 * Each travelling coefficient contributes its wave and conjugate. */
export function createOceanSpectrum({n=256,seed=6138,lengths=[264,31,5.75],depth=68,
    swell={},wind={},flow=[.12,.025],chop=1.36}={}){
  if(!Number.isInteger(n)||n<8||n>256||(n&(n-1))||!Number.isInteger(seed)||!finite(depth)||depth<=.05||
    !finite(chop)||chop<0||chop>3||lengths?.length!==3||!lengths.every((v,i)=>v>0&&finite(v)&&(!i||v<lengths[i-1]))||
    flow?.length!==2||!flow.every(finite))throw RangeError('Invalid spectral grid')
  lengths=Array.from(lengths);flow=Array.from(flow)
  const defs=[{...defaults[0],...swell},{...defaults[1],...wind}]
  const densities=defs.map(component),area=n*n
  const modes=new Float64Array(3*area*8),energy=[0,0],bands=[]
  const index=[]
  let low=0
  for(let b=0;b<3;b++){
    const length=lengths[b],dk=tau/length,high=.84*dk*n*.5
    const band={length,low,high,dk,cell:length/n,count:0,variance:0,slope2:0}
    bands.push(band)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const kx=dk*(i<n/2?i:i-n),kz=dk*(j<n/2?j:j-n)
      const k=Math.hypot(kx,kz)
      if(!k||k<low||k>=high)continue
      const u=kx/k,v=kz/k,w=oceanFrequency(k,depth),f=Math.tanh(k*depth)
      // S(ω) dω dθ = S(ω) (dω/dk)/k dkx dkz. Use physical
      // cell area, not equal per-texel power across the three periods.
      const jac=g*(f+k*depth*(1-f*f))/(2*w*k)*dk*dk
      const cell=b*area+n*j+i,p=cell*8
      // The integer wave vector owns its random pair. Changing the FFT
      // budget must not reroll the long waves that carry a large vessel.
      const bin=(i<n/2?i:i-n)+512*(j<n/2?j:j-n)+b*262144
      for(let l=0;l<2;l++){
        const a=Math.sqrt(-.5*Math.log(Math.max(1e-14,hash01(bin,seed,l*2)))*densities[l](w,u,v)*jac)
        const phi=hash01(bin,seed,l*2+1)*tau
        modes[p+l*2]=a*Math.cos(phi);modes[p+l*2+1]=a*Math.sin(phi)
        energy[l]+=2*a*a
      }
      modes[p+4]=w+flow[0]*kx+flow[1]*kz
      modes[p+5]=u;modes[p+6]=v;modes[p+7]=k
      band.count++
      index.push(cell)
    }
    low=high
  }
  const scales=energy.map((e,i)=>e>0?defs[i].height/(4*Math.sqrt(e)):0)
  const powers=new Float64Array(area*3)
  let variance=0,slope2=0
  for(const id of index){
    const p=id*8,b=bands[Math.floor(id/area)]
    for(let j=0;j<4;j++)modes[p+j]*=scales[j>>1]
    const power=2*((modes[p]+modes[p+2])**2+(modes[p+1]+modes[p+3])**2)
    // Keep both fields in the rank even if their initial phases cancel.
    // A gain change may reveal an otherwise hidden harmonic.
    powers[id]=2*(modes[p]**2+modes[p+1]**2+modes[p+2]**2+modes[p+3]**2)
    b.variance+=power;b.slope2+=power*modes[p+7]**2
    variance+=power;slope2+=power*modes[p+7]**2
  }
  // Strongest modes first for a bounded, synchronous buoyancy path.
  // Never block a frame on a CPU copy of the ocean textures.
  const sorted=Uint32Array.from(index).sort((a,b)=>powers[b]-powers[a])
  const compression=Math.min(chop,.41/Math.sqrt(Math.max(1e-14,slope2)))
  const stats={variance,slope2,significantHeight:4*Math.sqrt(variance),compression,bands}
  // Variance and the skipped tail are quadratic forms in swell/wind
  // amplitude. Keep the cross term when a host animates either gain.
  const powerCache=new Map()
  function rmsError(count,wind=1,swell=1){
    if(!Number.isInteger(count)||count<0||!finite(wind)||!finite(swell))throw RangeError('Invalid spectral budget')
    if(count>=sorted.length)return 0
    let tail=powerCache.get(count)
    if(!tail){
      let a=0,b=0,c=0
      for(let j=count;j<sorted.length;j++){
        const p=8*sorted[j]
        a+=2*(modes[p]**2+modes[p+1]**2)
        b+=2*(modes[p+2]**2+modes[p+3]**2)
        c+=4*(modes[p]*modes[p+2]+modes[p+1]*modes[p+3])
      }
      if(powerCache.size>=16)powerCache.clear()
      tail={a,b,c};powerCache.set(count,tail)
    }
    return Math.sqrt(Math.max(0,tail.a*swell*swell+tail.b*wind*wind+tail.c*swell*wind))
  }
  function encode(epoch=0,out=new Float32Array(modes.length)){
    if(!finite(epoch)||out.length!==modes.length)throw RangeError('Invalid ocean epoch')
    for(let p=0;p<modes.length;p+=8){
      const theta=modes[p+4]*epoch,c=Math.cos(theta),s=Math.sin(theta)
      out[p]=modes[p]*c+modes[p+1]*s;out[p+1]=modes[p+1]*c-modes[p]*s
      out[p+2]=modes[p+2]*c+modes[p+3]*s;out[p+3]=modes[p+3]*c-modes[p+2]*s
      out[p+4]=modes[p+4];out[p+5]=modes[p+5];out[p+6]=modes[p+6];out[p+7]=modes[p+7]
    }
    return out
  }
  function displacement(x,z,t,out={},count=sorted.length,windGain=1,swellGain=1){
    let h=0,dx=0,dz=0,hx=0,hz=0,xx=0,zz=0,xz=0,vx=0,vy=0,vz=0
    const end=Math.min(sorted.length,count)
    for(let j=0;j<end;j++){
      const p=sorted[j]*8,u=modes[p+5],v=modes[p+6],k=modes[p+7]
      const a=modes[p]*swellGain+modes[p+2]*windGain,b=modes[p+1]*swellGain+modes[p+3]*windGain
      const theta=k*(x*u+z*v)-modes[p+4]*t,s=Math.sin(theta),c=Math.cos(theta)
      const re=2*(a*c-b*s),im=2*(a*s+b*c)
      const D=-im*compression,dd=-re*k*compression
      const w=modes[p+4]-k*(flow[0]*u+flow[1]*v)
      h+=re;dx+=D*u;dz+=D*v;hx-=im*k*u;hz-=im*k*v
      xx+=dd*u*u;zz+=dd*v*v;xz+=dd*u*v
      vx+=w*re*u*compression;vy+=w*im;vz+=w*re*v*compression
    }
    const nx=hz*xz-hx*(1+zz),ny=(1+xx)*(1+zz)-xz*xz,nz=hx*xz-hz*(1+xx)
    const length=Math.hypot(nx,ny,nz)||1
    out.dx=dx;out.dz=dz;out.height=h;out.hx=hx;out.hz=hz;out.xx=xx;out.zz=zz;out.xz=xz
    out.jacobian=ny;out.nx=nx/length;out.ny=ny/length;out.nz=nz/length
    out.vx=vx+flow[0];out.vy=vy;out.vz=vz+flow[1]
    return out
  }
  function sample(x,z,t,out={},count=768,windGain=1,swellGain=1){
    if(![x,z,t,windGain,swellGain].every(finite)||!Number.isInteger(count)||count<=0)throw RangeError('Invalid sea sample')
    let sx=x,sz=z,bx=x,bz=z,best=Infinity
    // Invert the horizontal map. Keep the closest iterate even at a
    // breaking crest where a single-valued inverse need not exist.
    for(let j=0;j<9;j++){
      displacement(sx,sz,t,out,count,windGain,swellGain)
      const a=sx-x+out.dx,b=sz-z+out.dz,d=out.jacobian
      const error=a*a+b*b
      if(error>=best){
        sx=(sx+bx)*.5;sz=(sz+bz)*.5
        continue
      }
      bx=sx;bz=sz;best=error
      if(error<1e-10||j===8)break
      const dx=d>.09?((1+out.zz)*a-out.xz*b)/d:a
      const dz=d>.09?((1+out.xx)*b-out.xz*a)/d:b
      const step=Math.min(1,Math.sqrt(6.25*error/(dx*dx+dz*dz+1e-18)))
      sx-=dx*step;sz-=dz*step
    }
    if(bx!==sx||bz!==sz)displacement(bx,bz,t,out,count,windGain,swellGain)
    out.labelX=bx;out.labelZ=bz;out.y=out.height;out.residual=Math.sqrt(best)
    return out
  }
  return {n,modes,flow,lengths,depth,encode,displacement,sample,rmsError,stats}
}

// Inverse reference for conventional (unscaled) frequency-domain DFTs.
// Ocean coefficients are already divided by N², including on the GPU.
export function inverseOceanGrid(re,im,n){
  if(re.length!==n*n||im.length!==n*n)throw RangeError('Grid dimensions')
  createFFT(n).grid(re,im)
  const scale=1/(n*n)
  for(let i=0;i<re.length;i++){re[i]*=scale;im[i]*=scale}
  return re
}
export function oceanConjugate(index,n){
  return (n-(index%n))%n+n*((n-Math.floor(index/n))%n)
}
export function oceanPhase(modes,p,q,t,wind,swell,out){
  const u=modes[p]*swell+modes[p+2]*wind,v=modes[p+1]*swell+modes[p+3]*wind
  const w=modes[q]*swell+modes[q+2]*wind,z=modes[q+1]*swell+modes[q+3]*wind
  const a=modes[p+4]*t,b=modes[q+4]*t
  const c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),f=Math.sin(b)
  out[0]=u*c+v*s+w*d+z*f
  out[1]=v*c-u*s-z*d+w*f
}

// Periodic advection in the label plane (metres). Store coverage-weighted
// age, so averaging the mip chain preserves both area and mean age.
function fetch(history,n,layer,x,z){
  const i=Math.floor(x),j=Math.floor(z),fx=x-i,fz=z-j,mask=n-1
  const l=i&mask,r=(i+1)&mask,a=(j&mask)*n,b=((j+1)&mask)*n
  return (history[layer+a+l]*(1-fx)+history[layer+a+r]*fx)*(1-fz)+
    (history[layer+b+l]*(1-fx)+history[layer+b+r]*fx)*fz
}

/** Moments to pass on the way from one clock value to another for whole foam. */
export function foamRunup(from,to,step=.1){
  const gap=to-from
  if(gap>=0&&gap<=.26)return []
  // A short stall is bridged with few steps, or it would cause the next one.
  const span=gap>0&&gap<3.2?gap:3.2,n=Math.ceil(span/(gap>0&&gap<=1?.25:step)-1e-6)
  return Array.from({length:gap>0&&gap<3.2?n-1:n},(_,i)=>to-span+span/n*(gap>0&&gap<3.2?i+1:i))
}
export function createOceanReference(spectrum){
  const {n,flow,bands=spectrum.stats.bands,modes}=spectrum
  const size=n*n,fft=createFFT(n),grid=new Float32Array(size*36)
  const [a,b,c,d,e,f,g,h]=Array.from({length:8},()=>new Float64Array(size))
  // Every phase serves its mode and the conjugate one.
  const zr=new Float64Array(size),zi=new Float64Array(size),twin=Uint16Array.from({length:size},(_,i)=>oceanConjugate(i,n))
  let prev=new Float32Array(size*6),next=prev.slice(),last,version=0,wind=1,swell=1
  function update(seconds,windGain=1,swellGain=1){
    if(![seconds,windGain,swellGain].every(finite)||windGain<0||swellGain<0)throw RangeError('Invalid ocean clock or energy')
    if(seconds===last&&wind===windGain&&swell===swellGain)return grid
    const dt=seconds-last,carry=dt>0&&dt<=.26
    const chop=spectrum.stats.compression
    wind=windGain;swell=swellGain
    for(let band=0;band<3;band++){
      const origin=band*size,life=[2.5,1.42,.64][band],fade=carry?Math.exp(-dt/life):0
      const step=carry?dt/bands[band].cell:0
      for(let i=0,p=8*origin;i<size;i++,p+=8){
        const u=modes[p]*swell+modes[p+2]*wind,v=modes[p+1]*swell+modes[p+3]*wind
        if(u===0&&v===0){zr[i]=zi[i]=0;continue}
        const at=modes[p+4]*seconds,c=Math.cos(at),s=Math.sin(at)
        zr[i]=u*c+v*s;zi[i]=v*c-u*s
      }
      for(let i=0;i<size;i++){
        const p=8*(origin+i),q=twin[i],u=modes[p+5],v=modes[p+6],k=modes[p+7],x=zr[i]+zr[q],y=zi[i]-zi[q]
        // Four complex grids carry eight real fields. Each constituent
        // is Hermitian. Their packing does not require either to be zero.
        a[i]=-chop*(y*u+x*v);b[i]=chop*(x*u-y*v)
        c[i]=x*(1-k*u);d[i]=y*(1-k*u)
        e[i]=-k*(v-chop*u*u)*y;f[i]=k*(v-chop*u*u)*x
        g[i]=-chop*k*v*(v*x-u*y);h[i]=-chop*k*v*(v*y+u*x)
      }
      fft.grid(a,b);fft.grid(c,d);fft.grid(e,f);fft.grid(g,h)
      for(let i=0;i<size;i++){
        const j=origin+i,p=j*4,l=p+size*12,m=l+size*12
        grid[p]=a[i];grid[p+1]=c[i];grid[p+2]=b[i];grid[p+3]=h[i]
        grid[l]=d[i];grid[l+1]=e[i];grid[l+2]=f[i];grid[l+3]=g[i]
        const J=(1+f[i])*(1+g[i])-h[i]*h[i]
        const birth=ramp(.21,.47,1-J)*ramp(-.02,.16,c[i]*[1,3,12][band])
        const x=i%n-step*(flow[0]+.084),z=Math.floor(i/n)-step*(flow[1]-.041)
        const old=carry?fade*fetch(prev,n,origin,x,z):0
        const age=old>birth&&old>.0004?fade*fetch(prev,n,size*3+origin,x,z)+dt*old:0
        const foam=Math.max(birth,old)
        grid[m]=next[j]=foam;grid[m+1]=next[size*3+j]=age
        grid[m+2]=d[i]*d[i]+e[i]*e[i];grid[m+3]=J
      }
    }
    const before=prev;prev=next;next=before
    last=seconds;version++
    return grid
  }
  return {grid,update,get version(){return version},get time(){return last}}
}
