// Broken old ice as a tile: tilted blocks and splinters stuck in each other,
// with a few long splits. Slope in R and G,
// height in B, openness in A. It repeats in both directions.
import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RGBAFormat,RepeatWrapping,UnsignedByteType} from 'three'
import {hash01} from '../offshore/random.js'
import {runSliced,runThrough} from './slices.js'

export const RELIEF=512
// Slope that fills the byte range, for a tile of unit width.
export const SLOPE=3
const sat=x=>x<0?0:x>1?1:x,mod=(a,n)=>(a%n+n)%n

// One size of piece: turned, tilted blocks stuck in each other. The highest
// wins, so a few big ones swallow many small ones and no two look alike.
function* breakUp(out,{nx,ny,gain,lean,steep,tall,salt,mask}){
  const N=RELIEF,cells=nx*ny,at=k=>Float32Array.from({length:cells},(_,i)=>hash01(salt,i,k))
  const jx=at(1),jy=at(2),off=at(3).map(v=>v*v),ax=at(4),ay=at(5),r=at(6).map(v=>.16+.36*v*v),turn=at(7),cut=at(8)
  const c=turn.map(v=>Math.cos(2*(v-.5))),s=turn.map(v=>Math.sin(2*(v-.5)))
  for(let y=0,o=0;y<N;y++){
    if(!(y&15))yield
    const v=y/N*ny,j=Math.floor(v)
    for(let x=0;x<N;x++,o++){
      const u=x/N*nx,i=Math.floor(u)
      let top=-.35
      for(let n=-1;n<=1;n++)for(let m=-1;m<=1;m++){
        const q=mod(j+n,ny)*nx+mod(i+m,nx),dx=u-i-m-.2-.6*jx[q],dy=v-j-n-.2-.6*jy[q]
        const a=dx*c[q]-dy*s[q],b=(dx*s[q]+dy*c[q])/tall,e=Math.abs(a+.45*(cut[q]-.5)*b)
        const d=Math.max(e,Math.abs(b),(.5+.12*ax[q])*(e+Math.abs(b)))-r[q]
        const h=off[q]+lean*((ax[q]-.5)*dx+(ay[q]-.3)*dy)-steep*Math.max(0,d)
        if(h>top)top=h
      }
      out[o]+=gain*(mask?mask[o]:1)*top
    }
  }
}
function* soft(n,seed){
  const N=RELIEF,out=new Float32Array(N*N)
  for(let y=0,o=0;y<N;y++){
    if(!(y&63))yield
    const v=y/N*n,j=Math.floor(v),f=v-j,w=f*f*(3-2*f)
    for(let x=0;x<N;x++){
      const u=x/N*n,i=Math.floor(u),g=u-i,s=g*g*(3-2*g),at=(p,q)=>hash01(seed,mod(p,n),mod(q,n))
      out[o++]=(at(i,j)*(1-s)+at(i+1,j)*s)*(1-w)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*w
    }
  }
  return out
}
// Two passes of a periodic box are close enough to a soft blur.
function blur(src,r){
  const N=RELIEF,w=2*r+1
  let a=src,b=new Float32Array(N*N)
  for(const [step,row] of [[1,N],[N,1],[1,N],[N,1]]){
    const out=new Float32Array(N*N)
    for(let q=0;q<N;q++){
      const base=q*row
      let sum=0
      for(let k=-r;k<=r;k++)sum+=a[base+mod(k,N)*step]
      for(let i=0;i<N;i++){
        out[base+i*step]=sum/w
        sum+=a[base+mod(i+r+1,N)*step]-a[base+mod(i-r,N)*step]
      }
    }
    a=b=out
  }
  return b
}
export function* reliefData(seed,splits=3){
  const N=RELIEF,h=new Float32Array(N*N),salt=(seed>>>0)%65521
  // Calm ice lies next to crushed ice.
  const torn=yield* soft(4,salt+5),crushed=torn.map(v=>.14+1.0*sat((v-.43)*3.4))
  yield* breakUp(h,{nx:3,ny:2,gain:.06,lean:1.1,steep:5,tall:1.05,salt:salt+11})
  yield* breakUp(h,{nx:8,ny:6,gain:.05,lean:2.1,steep:5,tall:1.25,salt:salt+23,mask:crushed})
  yield* breakUp(h,{nx:23,ny:17,gain:.019,lean:2.6,steep:5,tall:1.1,salt:salt+37,mask:crushed})
  // Long splits run down through everything, seldom and thin.
  for(let k=0;k<splits;k++){
    const x0=hash01(salt,k,71)*N,y0=hash01(salt,k,72)*N,long=N*(.25+.5*hash01(salt,k,73)),tilt=.3*(hash01(salt,k,74)-.5)
    for(let y=0,x=x0,way=tilt;y<long;y++){
      if(!(y%23))way=tilt+.5*(hash01(salt+k,y,75)-.5)
      x+=way
      const w=1.7*Math.min(1,y/60,(long-y)/60)
      for(let e=-4;e<=4;e++)h[mod(Math.round(y0-y),N)*N+mod(Math.floor(x)+e,N)]-=.035*sat(w-Math.abs(e-(x-Math.floor(x))))
    }
  }
  const near=blur(h,7);yield
  const far=blur(h,30);yield
  const data=new Uint8Array(N*N*4),byte=v=>Math.round(255*sat(v))
  for(let y=0,o=0;y<N;y++)for(let x=0;x<N;x++,o++){
    const dx=(h[y*N+(x+1&N-1)]-h[y*N+(x-1&N-1)])*N/2,dy=(h[(y+1&N-1)*N+x]-h[(y-1&N-1)*N+x])*N/2
    const l=Math.hypot(dx,dy),k=l>SLOPE*.98?SLOPE*.98/l:1
    data[4*o]=byte(.5+.5*dx*k/SLOPE);data[4*o+1]=byte(.5+.5*dy*k/SLOPE)
    data[4*o+2]=byte(.3+h[o]*5)
    data[4*o+3]=byte(.72+(h[o]-near[o])*20+(h[o]-far[o])*7)
  }
  return data
}
/** Tile of broken ice for the crag option of the ice material. */
export async function createRelief(seed=6138,{sliced=true,splits=3}={}){
  const data=sliced?await runSliced(reliefData(seed,splits)):runThrough(reliefData(seed,splits))
  const map=new DataTexture(data,RELIEF,RELIEF,RGBAFormat,UnsignedByteType)
  map.wrapS=map.wrapT=RepeatWrapping;map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true;map.name='Broken ice';map.needsUpdate=true
  return map
}
