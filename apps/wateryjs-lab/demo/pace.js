// Frame cap that only ever waits whole display refreshes. A cap in milliseconds
// alternates between two and three refreshes at 144 Hz, which reads as stutter.
// Feed it the time of every animation frame; it answers whether to draw.
export function createPacer(fps=60) {
  const gaps=[]
  let before=null, drawn=null, refresh=1000/fps, every=1
  function due(now) {
    const gap=before==null?0:now-before
    before=now
    // Pauses and hidden tabs say nothing about the display.
    if(gap>.5&&gap<100){
      gaps.push(gap)
      if(gaps.length>21)gaps.shift()
      // The median ignores single late or early callbacks.
      refresh=[...gaps].sort((a,b)=>a-b)[gaps.length>>1]
      // Take the closer of the two neighbouring rates. At 144 Hz 72 and 48
      // tie: prefer the smoother one, whatever the error of the estimate.
      const low=Math.max(1,Math.floor(1000/fps/refresh+.1))
      const rate=1000/refresh
      every=rate/low-fps<=1.3*(fps-rate/(low+1))?low:low+1
    }
    // By time, not by count: a late frame is not followed by a wait.
    if(drawn!=null&&now-drawn<(every-.5)*refresh)return false
    drawn=now
    return true
  }
  return {due,reset(){before=drawn=null},get every(){return every}}
}
