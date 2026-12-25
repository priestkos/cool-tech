// Long builds are generators. Each stretch between two yields is a few
// milliseconds of work. Run one at once, or in slices that leave room for the
// frames of a running picture. Nobody watches a hidden page, and its timers
// are slow, so there the work runs through.
export function runThrough(work){
  for(;;){const step=work.next();if(step.done)return step.value}
}
export async function runSliced(work){
  // A browser adds about four milliseconds to every pause. Steps share one.
  let since=performance.now()
  for(;;){
    const step=work.next()
    if(step.done)return step.value
    if(globalThis.document?.hidden||performance.now()-since<7)continue
    await new Promise(next=>setTimeout(next))
    since=performance.now()
  }
}
