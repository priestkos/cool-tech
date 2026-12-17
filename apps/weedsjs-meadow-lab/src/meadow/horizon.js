import * as T from 'three/webgpu'

// Broad bands of colour keep the sky behind the plants.
export function labBackdrop(){
  const c=document.createElement('canvas'),w=c.width=512,h=c.height=192
  const context=c.getContext('2d')
  const palettes={
    sunset:['#596977','#a99a95','#eed2ae','#c6ab94','#a49780','#908671'],
    noon:['#4777ac','#83bcdf','#cceaf6','#adcfdc','#a0beb9','#91ad9f'],
    cloud:['#677784','#97a8af','#cdd6d7','#adbab9','#94a6a4','#85968d']
  }
  let current
  return panorama(c,name=>{
    if(current===name)return false
    current=name
    const colors=palettes[name]
    const g=context.createLinearGradient(0,0,0,h)
    for(const [i,t] of [0,.29,.45,.53,.61,1].entries())g.addColorStop(t,colors[i])
    context.fillStyle=g
    context.fillRect(0,0,w,h)
    // Each band has a periodic silhouette and a soft, wide shoulder.
    for(let x=0;x<w;x++){
      const u=x*2*Math.PI/w
      const a=92+2.6*Math.sin(5*u+.5)+1.9*Math.sin(9*u-.4)
      const b=97+1.6*Math.cos(8*u+.3)-1.4*Math.cos(13*u+.8)
      for(const [y,color] of [[a,colors[3]],[b,colors[5]]]){
        const veil=context.createLinearGradient(0,y-3.8,0,y+7.6)
        veil.addColorStop(0,color+'00')
        veil.addColorStop(.375,color+'89')
        veil.addColorStop(1,color+'00')
        context.fillStyle=veil
        context.fillRect(x,y-4,1,13)
      }
    }
    if(name==='sunset'){
      const glow=context.createRadialGradient(266,81,0,266,81,54)
      glow.addColorStop(0,'#ffecbd9e')
      glow.addColorStop(1,'#ffd9a400')
      context.fillStyle=glow
      context.fillRect(0,0,w,h)
    }
  })
}

function panorama(c,paint){
  const {width:w,height:h}=c,scale=w/(2*Math.PI)
  const texture=new T.CanvasTexture(c)
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=T.RepeatWrapping
  const geo=new T.CylinderGeometry(56,56,56*h/scale,192,1,true)
  const uv=geo.attributes.uv
  for(let k=0;k<uv.count;k++)uv.setX(k,1-uv.getX(k))
  function createSky(style){
    const mat=new T.MeshBasicMaterial({map:texture,side:T.BackSide,depthWrite:false,fog:false,color:[0xffffff,0xffeffe,0xfff8ef][style]})
    const mesh=new T.Mesh(geo,mat)
    mesh.renderOrder=-10
    return mesh
  }
  createSky.paint=name=>{if(paint(name)!==false)texture.needsUpdate=true}
  return createSky
}
