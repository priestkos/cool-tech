// Profile atlas for distant conifers. Needles follow secondary branches.
import * as T from 'three'
export function conifers(){
 const c=document.createElement('canvas'),c2=c.getContext('2d')
 c.width=2048;c.height=1024
 let seed=437
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function line(x,y,b,h,w,shade){
  c2.strokeStyle='rgb('+shade+','+shade+','+shade+')'
  c2.lineWidth=w;c2.beginPath();c2.moveTo(x,y);c2.lineTo(b,h);c2.stroke()
 }
 for(let k=0;k<8;k++){
  c2.save();c2.translate(k*256,0);c2.beginPath();c2.rect(4,4,248,1016);c2.clip()
  c2.translate(128,0);c2.scale(.82,1)
  const lean=(rnd()-.5)*18,fullness=.7+.38*rnd(),drop=120+rnd()*90
  const trunk=y=>lean*(1-y/1024)+1.55*Math.cos(y*.012)
  for(let y=22;y<1018;y+=4)line(trunk(y),y,trunk(y+5),y+5,1+y*.009,66)
  for(let n=0;n<228;n++){
   const y=935-(n+rnd())*4
   if(y>780+k%3*66&&rnd()>.22)continue
   const x=trunk(y),direction=(n%2?1:-1)
   const span=(.23+.72*rnd())*128*direction*fullness*Math.pow(y/944,.59)*(1+.12*Math.sin(y*.048))
   const rise=(.24+.86*rnd())*drop*Math.pow(y/980,.72)-14
   const a=65+Math.round(rnd()*87)+Math.round((1-y/980)*24)
   let px=x,py=y
   const density=12+Math.floor(Math.abs(span)*.18)
   for(let j=0;j<=density;j++){
    const t=j/density,q=x+span*t,v=y+rise*t*(1.55-.61*t)-Math.pow(t,6)*17
    line(px,py,q,v,Math.max(.5,2.1-1.6*t),a)
    px=q;py=v
    for(let b=0;b<3;b++){
     const length=(9+rnd()*29)*(1.12-.49*t)*Math.min(1,.17+y*.004)
     const dx=(rnd()-.21)*direction*length,dy=(rnd()*1.7-.64)*length
     const f=Math.min(250,a+Math.round(78*rnd()*t))
     line(q,v,q+dx,v+dy,1.3+rnd()*2.5,f)
     for(let l=0;l<5;l++){
      const ex=q+dx*l*.22,ey=v+dy*l*.22
      line(ex,ey,ex+dx*.22+(rnd()-.55)*12,ey+dy*.19-rnd()*9,1.1+rnd()*1.8,f)
     }
    }
   }
  }
  c2.restore()
 }
 const tex=new T.CanvasTexture(c)
 tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=4
 return tex
}
