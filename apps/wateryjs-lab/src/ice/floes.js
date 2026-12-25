// Pack ice as a plan: a gap-free, seeded cell partition, the leads cut into it
// and one solid per floe. Pure arrays, no renderer. Metres, y = 0 waterline.
import {mulberry32} from '../offshore/random.js'
import {packInside} from './pack-field.js'

const TAU=Math.PI*2
const clamp=(x,a,b)=>x<a?a:x>b?b:x
const mix=(a,b,t)=>a+(b-a)*t
export const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}

// Smooth value noise, about -1..1.
export function createNoise(seed){
  const random=mulberry32(seed),table=new Float32Array(4096)
  for(let i=0;i<4096;i++)table[i]=random()*2-1
  const at=(i,j)=>table[(i&63)<<6|j&63]
  return (x,z)=>{
    const i=Math.floor(x),j=Math.floor(z)
    let u=x-i,v=z-j
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v)
  }
}

// Keep the part of a convex polygon where n·p <= c.
function cut(poly,nx,nz,c){
  const out=[]
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length]
    const a=p[0]*nx+p[1]*nz-c,b=q[0]*nx+q[1]*nz-c
    if(a<=0)out.push(p)
    if(a<0&&b>0||a>0&&b<0){const t=a/(a-b);out.push([mix(p[0],q[0],t),mix(p[1],q[1],t)])}
  }
  return out
}
function area(poly){
  let a=0,x=0,z=0
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length],k=p[0]*q[1]-q[0]*p[1]
    a+=k;x+=(p[0]+q[0])*k;z+=(p[1]+q[1])*k
  }
  return {area:a/2,x:x/(3*a||1),z:z/(3*a||1)}
}

/** Fracture plan: coarse plates, each split again and again by straight cracks
 * from a few directions. Both sides of a crack share its line, width and
 * jaggedness, so neighbours fit like broken glass. */
export function partition({seed,width,depth,x,z,size,edge,concentration}){
  const random=mulberry32(seed^0x1CE),noise=createNoise(seed^77)
  const left=x-width/2,right=x+width/2,back=z-depth/2,front=z+depth/2
  const slack=clamp((1-concentration)/.22,0,3.5),cracks=[]
  const crack=(nx,nz,c,mid,span,gap)=>{
    const open=1+1.5*Math.exp(-Math.max(0,packInside(mid[0],mid[1],edge))/16)
    const q={id:cracks.length,nx,nz,c,gap:gap*open,s:mid[1]*nx-mid[0]*nz,taper:(random()*2-1)*1.3/Math.max(span,1),a:[],b:[]}
    cracks.push(q);return q
  }
  const round=poly=>{let l=0;poly.forEach((p,i)=>{const q=poly[(i+1)%poly.length];l+=Math.hypot(p[0]-q[0],p[1]-q[1])});return 2*TAU*area(poly).area/(l*l)}
  // The seams between the coarse plates are the wide dark leads.
  const spacing=size*3.3,centres=[],plates=[]
  for(let i=left-spacing;i<right+spacing;i+=spacing)for(let j=back-spacing;j<front+spacing;j+=spacing)
    centres.push([i+spacing*random(),j+spacing*random()])
  const seams=new Map()
  centres.forEach((g,i)=>{
    let poly=[[left,back],[right,back],[right,front],[left,front]]
    const all=[]
    centres.forEach((o,j)=>{
      const l=Math.hypot(o[0]-g[0],o[1]-g[1])
      if(j===i||!l)return
      const nx=(o[0]-g[0])/l,nz=(o[1]-g[1])/l,c=(nx*(g[0]+o[0])+nz*(g[1]+o[1]))/2
      poly=cut(poly,nx,nz,c);all.push({j,nx,nz,c})
    })
    if(poly.length<3||area(poly).area<1e-6)return
    const sides=[]
    for(const q of all){
      if(poly.filter(p=>Math.abs(p[0]*q.nx+p[1]*q.nz-q.c)<1e-6).length<2)continue
      const a=Math.min(i,q.j),b=Math.max(i,q.j),k=a+':'+b,f=i===a?1:-1
      if(!seams.has(k)){
        const mid=[(g[0]+centres[q.j][0])/2,(g[1]+centres[q.j][1])/2],h=random()
        // A few stand far open, the others have almost closed again.
        seams.set(k,crack(f*q.nx,f*q.nz,f*q.c,mid,spacing,h<.5?slack*size*mix(.26,.52,random())+.3:slack*size*mix(.03,.10,random())+.2))
      }
      sides.push({crack:seams.get(k),sign:f})
    }
    plates.push({poly,sides})
  })
  const floes=[],turn=random()*TAU
  const split=({poly,sides},level)=>{
    const m=area(poly),e=Math.sqrt(m.area/Math.PI),inside=packInside(m.x,m.z,edge)
    // Swell has broken the ice small near open water; elsewhere crushed zones
    // lie next to whole plates.
    const most=size*mix(.34,1.05,ease(0,size*2.6,inside)),crushed=noise(m.x/size*.42+3,m.z/size*.42)
    const whole=e<size*.17||e<=most&&random()<.30-.75*crushed+.10*Math.min(level,3)
    const fresh=whole&&e>size*.42&&random()<.34
    if(!whole||fresh){
      let best=-1,line
      for(let n=0;n<8;n++){
        const a=turn+Math.floor(random()*3)*1.05+(random()-.5)*.34,nx=Math.cos(a),nz=Math.sin(a)
        const c=nx*m.x+nz*m.z+(random()-.5)*e*.85,A=cut(poly,nx,nz,c),B=cut(poly,-nx,-nz,-c)
        if(A.length<3||B.length<3)continue
        const q=Math.min(round(A),round(B))*(.6+.4*random())
        if(q>best){best=q;line={nx,nz,c,A,B}}
      }
      if(line){
        const {nx,nz,c}=line,h=random(),k=c-nx*m.x-nz*m.z
        const gap=fresh?.16+.02*e:h<.62?.18+slack*e*.018:.22+slack*e*mix(.05,.20,random())
        const q=crack(nx,nz,c,[m.x+nx*k,m.z+nz*k],e*2,gap)
        for(const [part,sign] of [[line.A,1],[line.B,-1]]){
          const child={poly:part,sides:[...sides,{crack:q,sign}]}
          if(fresh)leaf(child);else split(child,level+1)
        }
        return
      }
    }
    leaf({poly,sides})
  }
  const leaf=({poly:home,sides})=>{
    const touch=({crack:q})=>home.filter(p=>Math.abs(p[0]*q.nx+p[1]*q.nz-q.c)<1e-4)
    sides=sides.filter(q=>touch(q).length>1)
    const whole=area(home),e=Math.sqrt(whole.area/Math.PI),inside=packInside(whole.x,whole.z,edge),luck=random(),seed=random()
    if(inside<e*.6-1||inside<size*1.1&&luck<.26)return
    let poly=home
    for(const {crack:q,sign} of sides){
      const k=.5*q.gap*q.taper
      poly=cut(poly,sign*q.nx-k*q.nz,sign*q.nz+k*q.nx,sign*q.c-.5*q.gap+k*q.s)
    }
    if(poly.length<3)return
    const m=area(poly)
    if(m.area<(size*.09)**2)return
    for(const {crack:q,sign} of sides){
      const ends=touch({crack:q}).map(p=>p[1]*q.nx-p[0]*q.nz)
      q[sign>0?'a':'b'].push({i:floes.length,from:Math.min(...ends),to:Math.max(...ends)})
    }
    floes.push({poly,home,sides,x:m.x,z:m.z,area:m.area,cell:whole.area,seed})
  }
  for(const p of plates)split(p,0)
  // Seams that really touch, once per pair.
  const pairs=[]
  for(const q of cracks){
    for(const a of q.a)for(const b of q.b){
      const s=Math.max(a.from,b.from),t=Math.min(a.to,b.to)
      if(t-s<.25)continue
      const at=v=>[q.nx*q.c-q.nz*v,q.nz*q.c+q.nx*v]
      pairs.push({a:a.i,b:b.i,nx:q.nx,nz:q.nz,gap:q.gap*Math.min(1+q.taper*(s-q.s),1+q.taper*(t-q.s)),p:at(s),q:at(t),length:t-s})
    }
    delete q.a;delete q.b
  }
  return {floes,pairs,left,right,back,front}
}

// Broken outline of a floe round its centre. `round` turns it into the shape of
// old, thawed ice: corners worn, the long sides still straight.
function outline(f,count,noise,round){
  let p=f.poly.map(q=>[q[0]-f.x,q[1]-f.z])
  const size=Math.sqrt(f.area/Math.PI)
  for(let n=0;n<(round?2:1);n++){
    const next=[]
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(a[0]-b[0],a[1]-b[1])||1,k=Math.min(round?.2:.1,(round?1.5:.35)/l)
      next.push([mix(a[0],b[0],k),mix(a[1],b[1],k)],[mix(a[0],b[0],1-k),mix(a[1],b[1],1-k)])
    }
    p=next
  }
  // Which crack made a side, if any: the teeth along it belong to both floes.
  const sides=p.map((u,j)=>{
    const v=p[(j+1)%p.length],x=(u[0]+v[0])/2+f.x,z=(u[1]+v[1])/2+f.z
    return f.sides.find(({crack:q,sign})=>{
      const s=z*q.nx-x*q.nz,off=sign*(q.c-x*q.nx-z*q.nz)
      return Math.abs(off-.5*q.gap*(1+q.taper*(s-q.s)))<.004
    })
  })
  const tooth=(id,s)=>{const i=Math.floor(s),a=noise(i,id);return mix(a,noise(i+1,id),s-i)}
  const teeth=Math.min(.5,size*.07)
  // Rays at fixed angles: both shapes of one floe share their topology, and the
  // radius at an angle answers point queries.
  const out=new Float32Array(count)
  for(let i=0;i<count;i++){
    const a=i/count*TAU,cx=Math.cos(a),cz=Math.sin(a)
    let r=0,on=-1,end=0
    for(let j=0;j<p.length;j++){
      const u=p[j],v=p[(j+1)%p.length],ex=v[0]-u[0],ez=v[1]-u[1],det=cx*ez-cz*ex
      if(Math.abs(det)<1e-9)continue
      const t=(u[0]*ez-u[1]*ex)/det,s=(u[0]*cz-u[1]*cx)/det
      if(t>r&&s>=-1e-6&&s<=1+1e-6){r=t;on=j;end=Math.min(s,1-s)*Math.hypot(ex,ez)}
    }
    let d=-.04
    const side=sides[on]
    if(side){
      const q=side.crack,s=(cz*r+f.z)*q.nx-(cx*r+f.x)*q.nz,face=Math.max(.45,side.sign*(cx*q.nx+cz*q.nz))
      d+=side.sign*(tooth(q.id,s/3.4)*.7+tooth(q.id+31,s/1.3)*.3)*teeth*ease(0,1.2,end)/face
    }
    // Pieces broken out of the rim, rare and steep.
    const chip=noise(f.seed*71+cx*r/2.3,cz*r/2.3+f.seed*19)
    d-=Math.min(1,size/5)*ease(.42,.54,chip)*(round?.35:.75)
    out[i]=Math.max(.3*r,r*(round?.97:1)+d*(round?.7:1))
  }
  return out
}

/** One floe as a solid in two states, fresh and thawed, over the same indices.
 * Vertex attribute `ice`: thickness, whiteness, snow, wetness. */
export function floeSolid(f,{thickness,noise,wind,detail=1}){
  const size=Math.sqrt(f.area/Math.PI)
  const M=8*Math.round(clamp(TAU*size/.85*detail,16,detail>1?152:112)/8),spacing=clamp(size/10,.5,1.2)/detail
  const K=Math.max(2,Math.round((size-1.9)/spacing))
  // Young thin sheets lie next to old thick ones, some worn, some just broken.
  const age=f.seed*7.31%1,worn=f.seed*13.7%1
  const thick=thickness*mix(.48,1.5,age)*mix(.62,1,ease(1,6,size))
  const board=thick*mix(.15,.27,worn),draught=thick*mix(.95,.74,worn),rimHeight=mix(.08,.34,ease(1.5,9,size))*(.7+.6*f.seed)
  const rim=[0,.16,.45,.95,1.8],reach=size>2.6?rim:rim.map(v=>v*size/4)
  const states=[]
  let index
  for(const melt of [0,1]){
    const R=outline(f,M,noise,melt),last=reach[reach.length-1]
    // Notches belong to the rim: further in the rings follow a calmer outline,
    // or every chip would draw a crease to the centre.
    const calm=R.map((_,i)=>{let a=0;for(let k=-6;k<=6;k++)a+=R[(i+k+M)%M]*(7-Math.abs(k));return a/49})
    const inward=(i,q)=>Math.min(Math.max(.1,R[i%M]-last)*(1-.3*q),Math.max(.1,mix(R[i%M],calm[i%M],ease(0,.45,q))-last)*(1-q))
    const position=[],ice=[],group=[]
    const add=(x,y,z,a,b,c,d,g)=>{position.push(x,y,z);ice.push(a,b,c,d);group.push(g);return position.length/3-1}
    const faces=[]
    // The snow ends short of the broken rim, irregularly, and here and there
    // right above the worn wall.
    const fit=size>2.6?1:size/4,bench=Array.from(R,(r,i)=>{
      const a=i/M*TAU,x=Math.cos(a)*r+f.x,z=Math.sin(a)*r+f.z
      return clamp(.16+.75*noise(x/1.7+23,z/1.7)+.45*noise(x/.8,z/.8+37),.03,.95)*fit
    })
    const cliff=(size>2.6?mix(.13,.26,f.seed):.08)*(1-.55*melt)
    const set=(i,k)=>k===1?bench[i]:k===2?bench[i]+.05*fit:k===3?Math.max(reach[3],bench[i]+.3*fit):reach[k]
    const pondLevel=board*.62
    function top(x,z,d){
      const wx=x+f.x,wz=z+f.z,along=wx*wind[0]+wz*wind[1],across=wz*wind[0]-wx*wind[1]
      // Sastrugi: long tails along the wind with a steep side.
      const tail=noise(along/8+3,across/2.6+.35*noise(along/5,across/5)),drift=(tail>0?Math.sqrt(tail)*.8:tail*.5)+noise(along/3.4,across/1.15+7)*.30
      const swell=noise(wx/13+31,wz/13)*.10
      const lee=ease(.3,2.6,d)*(1-ease(2.6,7,d))
      const depth=ease(.0,1.3,d)
      const snow=depth*(.15+.40*Math.max(-.4,drift)+.12*lee+swell)*(size>2.6?1:.4)
      const ragged=.55+.75*noise(wx/1.3+5,wz/1.3)+.35*noise(wx/4.1,wz/4.1+11)
      const ridge=rimHeight*Math.exp(-(((d-.38)/.42)**2))*Math.max(.08,ragged)*(size>2.6?1:1.25)
      if(!melt)return {y:board+cliff+snow+ridge,snow:clamp(.7+.6*drift+.5*depth,.55,1),pond:0}
      // Thaw: the snow settles, hollows between the old drifts hold water.
      const bowl=noise(wx/7.5+19,wz/7.5+3)+.45*noise(wx/3.2,wz/3.2+41)
      // Meltwater runs from hollow to hollow and out over the rim.
      const bend=.5*noise(wx/4.3+60,wz/4.3),way=Math.abs(noise(wx/10+7+bend,wz/10+bend)),gully=1-ease(.05,.19,way)
      const out=ease(.1,.45,noise(wx/6+f.seed*50,wz/6))
      const pond=Math.max(ease(.04,.30,bowl)*ease(1.0,2.6,d+.9*noise(wx/1.9,wz/1.9)),gully*Math.max(out,ease(1.2,2.8,d)))*ease(3,5.5,size)
      return {y:board*(1.02-.95*pond)+cliff*(1-pond)+snow*.35*(1-pond)+ridge*.45*(1-pond)-.10*pond,snow:clamp(.62-.9*pond-.2*depth*Math.max(0,drift),0,1),pond}
    }
    // Old snowy ice breaks white and grey-blue; only a thin rim or a clear patch
    // lets the light through.
    const clearAt=(x,z,k)=>ease(.2,.65,noise((x+f.x)/3.1+51,(z+f.z)/3.1+k)+.42-.85*age)
    const dir=i=>{const a=(i%M)/M*TAU;return [Math.cos(a),Math.sin(a)]}
    // Upper face: narrow rings over the rim, even ones inside, a centre point.
    const rings=[]
    for(let k=0;k<reach.length+K-1;k++){
      const ring=[]
      // Towards the centre fewer rays carry the relief, or it pinches to a star.
      const mid=k<reach.length?1e3:size*(1-(k-reach.length+1)/K)
      let skip=1
      while(skip<8&&TAU*mid/M*skip<spacing*1.15)skip*=2
      for(let i=0;i<M;i++){
        const [cx,cz]=dir(i)
        const r=k<reach.length?Math.max(.1,R[i]-set(i,k)):inward(i,(k-reach.length+1)/K)
        const x=cx*r,z=cz*r,d=k<reach.length?R[i]-r:last+size*(k-reach.length+1)/K,t=top(x,z,d)
        // Bare ice in front of the snow.
        if(k<2){t.y=board*((k?1.06:.70)+.12*noise(x/.9+f.x,z/.9+f.z))*(1-.6*t.pond);t.snow=0}
        if(i%skip){
          const near=j=>{const [ux,uz]=dir(j),q=inward(j,(k-reach.length+1)/K);return top(ux*q,uz*q,last+size*(k-reach.length+1)/K)}
          const a=near(i-i%skip),b=near(i-i%skip+skip),u=i%skip/skip
          for(const n of ['y','snow','pond'])t[n]=mix(a[n],b[n],u)
        }
        const open=clearAt(x,z,0)
        ring.push(add(x,t.y,z,k<2?mix(1.4,.36,open):thick,k<2?mix(.7,.3,open):mix(.15,.55,melt),t.snow,melt*(.35+.65*t.pond),0))
      }
      rings.push(ring)
    }
    const c=top(0,0,size),centre=add(0,c.y,0,thick,.1,c.snow,melt*(.35+.65*c.pond),0)
    for(let k=1;k<rings.length;k++)for(let i=0;i<M;i++){
      const a=rings[k-1][i],b=rings[k-1][(i+1)%M],d=rings[k][i],e=rings[k][(i+1)%M]
      faces.push(a,d,b,b,d,e)
    }
    const inner=rings[rings.length-1]
    for(let i=0;i<M;i++)faces.push(inner[i],centre,inner[(i+1)%M])
    // Sides: a fresh break above water, a notch worn by the swash, a ledge
    // below it and a foot that runs in. Facets stay sharp.
    const ledge=(.12+.50*draught)*mix(.55,1.1,worn)*(size>2.6?1:.55)
    const side=[[null,0],[board*.5,-.05],[.05,-.06-.34*worn-.10*melt],[-.16,-.10],[-.40,ledge*.85],[-.52*draught-.1,ledge*.7],[-draught,-.22*size]]
    const levels=[]
    for(let k=0;k<side.length;k++)levels.push([])
    for(let i=0;i<M;i++)for(const e of [0,1]){
      const [cx,cz]=dir(i+e),r0=R[(i+e)%M],edge={y:rings[0][(i+e)%M]}
      side.forEach(([y,o],k)=>{
        const bite=k===0||k===side.length-1?0:noise((cx*r0+f.x)/1.1+k*3.7,(cz*r0+f.z)/1.1)*(k<4?.19:.12)
        const r=Math.max(.05,r0+o*(k===2?.5+.9*Math.abs(noise(cx*r0/1.6+f.x,cz*r0/1.6+k)):1)+bite)
        const clear=clearAt(cx*r0,cz*r0,k*.2)
        levels[k].push(add(cx*r,k===0?position[3*edge.y+1]:y+bite*.5,cz*r,k<3?mix(1.6,board*1.1+.1,clear):draught*(.35+.1*k),k<3?mix(.56,.24,clear):.2,k<2?.55*(1-clear):0,k<1?.1:k<3?.12+.4*clear:.8,k<4?2+i:3+M))
      })
    }
    for(let k=1;k<side.length;k++)for(let i=0;i<M;i++){
      const a=levels[k-1][2*i],b=levels[k-1][2*i+1],d=levels[k][2*i],e=levels[k][2*i+1]
      faces.push(a,b,d,b,e,d)
    }
    const keel=add(0,-draught*1.08,0,thick*1.4,.05,0,1,3+M),sole=levels[side.length-1]
    for(let i=0;i<M;i++)faces.push(sole[2*i],sole[2*i+1],keel)
    // Pond water lies level inside the floe and shows where the ice dips under
    // it, so its shore is a true contour.
    if(size>3.5){
      // Deeper water in the middle of a hollow, a pale shallow at its shore.
      const at=(x,z,d)=>{const y=top(x,z,d).y,deep=melt?Math.max(0,pondLevel-y):0;return add(x,melt?pondLevel:board*.2,z,.34+.9*deep,.07,0,1,1)}
      const water=[]
      for(const q of [0,.07,.16,.28,.42,.6,.8])water.push(Array.from({length:M},(_,i)=>{
        const [cx,cz]=dir(i),r=Math.max(.1,R[i]-.3)*(1-q)
        return at(cx*r,cz*r,R[i]-r)
      }))
      const mid=at(0,0,size)
      for(let k=1;k<water.length;k++)for(let i=0;i<M;i++){
        const a=water[k-1][i],b=water[k-1][(i+1)%M],d=water[k][i],e=water[k][(i+1)%M]
        faces.push(a,d,b,b,d,e)
      }
      for(let i=0;i<M;i++)faces.push(water.at(-1)[i],mid,water.at(-1)[(i+1)%M])
    }
    states.push({position:new Float32Array(position),ice:new Float32Array(ice),normal:smooth(position,faces,group),radius:R})
    index=faces
  }
  return {...f,size,thick,board,draught,segments:M,index:new Uint32Array(index),states,reach,rings:K}
}
// Normals shared inside a group and between vertices at one place.
function smooth(position,faces,group){
  const n=new Float32Array(position.length),shared=new Map(),slot=new Int32Array(position.length/3)
  for(let i=0;i<slot.length;i++){
    const k=group[i]+':'+Math.round(position[3*i]*500)+':'+Math.round(position[3*i+1]*500)+':'+Math.round(position[3*i+2]*500)
    if(!shared.has(k))shared.set(k,i)
    slot[i]=shared.get(k)
  }
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3
    const ux=position[b]-position[a],uy=position[b+1]-position[a+1],uz=position[b+2]-position[a+2]
    const vx=position[c]-position[a],vy=position[c+1]-position[a+1],vz=position[c+2]-position[a+2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
    for(const p of [a,b,c]){const s=slot[p/3]*3;n[s]+=x;n[s+1]+=y;n[s+2]+=z}
  }
  for(let i=0;i<slot.length;i++)if(slot[i]!==i)for(let j=0;j<3;j++)n[3*i+j]=n[3*slot[i]+j]
  for(let i=0;i<n.length;i+=3){
    const l=Math.hypot(n[i],n[i+1],n[i+2])||1
    n[i]/=l;n[i+1]/=l;n[i+2]/=l
  }
  return n
}

/** Upper side of the solid at a local point, between the modelled rings. */
export function floeTop(s,x,z,melt=0){
  const r=Math.hypot(x,z),a=(Math.atan2(z,x)/TAU+1)%1*s.segments,i=Math.floor(a)%s.segments,j=(i+1)%s.segments
  const pick=state=>{
    const p=state.position,rings=s.reach.length+s.rings-1,M=s.segments,centre=3*rings*M
    // The drawn triangles between two rays, from the rim inwards: at a snow
    // step anything less exact is off by its whole height.
    const inside=(a,b,c)=>{
      const ux=p[b]-p[a],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vz=p[c+2]-p[a+2],wx=x-p[a],wz=z-p[a+2],det=ux*vz-uz*vx
      if(Math.abs(det)<1e-12)return null
      const u=(wx*vz-wz*vx)/det,v=(ux*wz-uz*wx)/det
      return u<-1e-5||v<-1e-5||u+v>1+1e-5?null:p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1])
    }
    for(let k=1;k<=rings;k++){
      const a=3*((k-1)*M+i),b=3*((k-1)*M+j),d=3*(k*M+i),e=3*(k*M+j)
      const y=k===rings?inside(a,centre,b):inside(a,d,b)??inside(b,d,e)
      if(y!==null)return y
    }
    return null
  }
  const a0=pick(s.states[0]),a1=melt>0?pick(s.states[1]):a0
  if(a0===null||a1===null)return null
  return mix(a0,a1,melt)
}

/** Loose pieces. Each one hangs between the two nearest floes and keeps its
 * share of the gap, so it moves with them and never overlaps them. */
export function looseIce({floes,left,right,back,front},{seed,count,radius,edge,beyond,spread=.94}){
  const random=mulberry32(seed),out=[],cell=radius[1]*2,bins=new Map()
  const K=48,key=(a,b)=>a*8192+b
  const border=(f,px,pz)=>{
    const dx=px-f.x,dz=pz-f.z,d=Math.hypot(dx,dz)||1e-6
    return {d:d-support(f,dx/d,dz/d),x:dx/d,z:dz/d}
  }
  const reach=floes.map(f=>Math.max(...f.poly.map(p=>Math.hypot(p[0]-f.x,p[1]-f.z))))
  // Which floes can matter in a 12 m square.
  const wide=12,near=new Map()
  const around=(px,pz)=>{
    const i=Math.floor(px/wide),j=Math.floor(pz/wide),k=key(i+2048,j+2048)
    if(!near.has(k))near.set(k,floes.map((_,n)=>n).filter(n=>Math.hypot(floes[n].x-(i+.5)*wide,floes[n].z-(j+.5)*wide)<reach[n]+14+wide*.71))
    return near.get(k)
  }
  for(let tries=0;tries<count*K&&out.length<count;tries++){
    const px=left+(right-left)*random(),pz=back+(front-back)*random(),deep=packInside(px,pz,edge)
    if(deep<-beyond*random()**2)continue
    let a=null,b=null,hit=false
    for(const i of around(px,pz)){
      const f=floes[i],dx=px-f.x,dz=pz-f.z
      if(dx*dx+dz*dz>(reach[i]+14)**2)continue
      const q=border(f,px,pz);q.i=i
      if(q.d<radius[0]){hit=true;break}
      if(!a||q.d<a.d){b=a;a=q}else if(!b||q.d<b.d)b=q
    }
    if(hit||!a)continue
    let r=mix(radius[0],radius[1],random()**2.2)
    r=Math.min(r,a.d*.97)
    if(r<radius[0])continue
    const i=Math.floor(px/cell),j=Math.floor(pz/cell)
    let free=true
    for(let u=-1;u<2&&free;u++)for(let v=-1;v<2&&free;v++)for(const o of bins.get(key(i+u+2048,j+v+2048))??[])
      if((o.x-px)**2+(o.z-pz)**2<((o.r+r)*spread)**2){free=false;break}
    if(!free)continue
    const p={x:px,z:pz,r,a:a.i,b:b?b.i:-1,share:b?b.d/(a.d+b.d):.6,deep,seed:random(),kind:random(),gap:b?a.d+b.d:99}
    out.push(p)
    const k=key(i+2048,j+2048);bins.has(k)?bins.get(k).push(p):bins.set(k,[p])
  }
  return out
}
// Distance from the centre to the border along a direction, convex polygon.
function support(f,cx,cz){
  let r=0
  for(let j=0;j<f.poly.length;j++){
    const u=f.poly[j],v=f.poly[(j+1)%f.poly.length],ux=u[0]-f.x,uz=u[1]-f.z,ex=v[0]-u[0],ez=v[1]-u[1],det=cx*ez-cz*ex
    if(Math.abs(det)<1e-9)continue
    const t=(ux*ez-uz*ex)/det,s=(ux*cz-uz*cx)/det
    if(t>0&&s>=-1e-6&&s<=1+1e-6)r=Math.max(r,t)
  }
  return r
}
