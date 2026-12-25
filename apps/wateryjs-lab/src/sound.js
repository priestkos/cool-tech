import {waterDSP,waterProcessor} from './sound-dsp.js';

const defaults={current:.2,wind:.25,rain:0,gain:.7,pan:0,submerged:0};
const keys=Object.keys(defaults);
const worklets=new WeakMap();
const voice=kind=>{
  if(!['step','splash','break','jet','split','release'].includes(kind))throw RangeError('Unknown water sound')
  return kind
}

function bounded(value,key,min=0){
  if(!Number.isFinite(value))throw new RangeError('Expected finite '+key);
  return Math.min(1,Math.max(min,value));
}
function controls(options){
  const result={};
  for(const key of keys){
    if(options[key]!==undefined)result[key]=bounded(options[key],key,key==='pan'?-1:0);
  }
  return result;
}
function initial(options){
  const {seed=42}=options;
  if(!Number.isSafeInteger(seed))throw new RangeError('Expected an integer sound seed');
  return {seed:seed>>>0,...defaults,...controls(options)};
}

// Use a real module URL so hosts can serve the worklet with a same-origin
// CSP. The browser only needs to install one processor per AudioContext.
async function install(context,url){
  let pending=worklets.get(context);
  if(!pending){
    pending=context.audioWorklet.addModule(url??new URL('./sound-dsp.js',import.meta.url));
    worklets.set(context,pending);
    try{await pending}catch(error){worklets.delete(context);throw error}
  }else await pending;
}

export async function createWaterSound(context,options={}){
  if(!context?.audioWorklet||typeof AudioWorkletNode!=='function')
    throw new Error('Water sound requires AudioWorklet on HTTPS or localhost');
  if(context.state==='closed')throw new Error('Audio context is closed');
  const config=initial(options);
  await install(context,options.moduleURL);
  if(context.state==='closed')throw new Error('Audio context is closed');
  const node=new AudioWorkletNode(context,waterProcessor,{
    numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:config
  });
  let disposed=false;
  function detach(){
    node.disconnect();
    node.onprocessorerror=null;
    node.port.onmessage=null;
    node.port.close();
  }
  node.port.onmessage=({data})=>{if(data==='stopped')detach()};
  node.onprocessorerror=()=>{disposed=true;detach()};
  function stop(fade){
    if(disposed)return;
    disposed=true;
    node.port.postMessage({stop:true,fade});
    if(!fade)detach();
  }
  try{node.connect(options.destination??context.destination)}
  catch(error){stop(false);throw error}
  function set(options){
    if(disposed)return;
    const update=controls(options);
    if(keys.some(key=>key in update&&update[key]!==config[key])){
      Object.assign(config,update);
      node.port.postMessage({set:update});
    }
  }
  function disturb(strength=1,pan=0,kind){
    if(!disposed)node.port.postMessage({
      strength:bounded(strength,'strength'),pan:bounded(pan,'pan',-1),...(kind==null?{}:{kind:voice(kind)})
    });
  }
  return {set,disturb,dispose:()=>stop(context.state==='running')};
}

// Split only at event boundaries. A video edit can place an impact on the
// nearest sample even when that frame sits inside a worklet render block.
export function renderWaterSound(options={}){
  const {sampleRate=48000,duration=7,events=[]}=options;
  if(!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>384000)
    throw new RangeError('Expected an audio sample rate of 8000–384000 Hz');
  const frames=Math.round(sampleRate*duration);
  if(!Number.isFinite(duration)||!Number.isSafeInteger(frames)||frames<1||frames>0x7fffffff)
    throw new RangeError('Invalid sound duration');
  if(!Array.isArray(events))throw new TypeError('Expected an array of timed events');
  const engine=waterDSP(sampleRate,initial(options));
  const queue=events.map(event=>{
    const {time,disturb,kind='splash'}=event;
    if(!Number.isFinite(time)||time<0||Math.round(sampleRate*time)>frames)
      throw new RangeError('Expected event time inside sound duration');
    const set=controls(event);
    const pan=set.pan??0;
    if(disturb!==undefined)delete set.pan;
    return {frame:Math.round(sampleRate*time),set,pan,kind:voice(kind),
      strength:disturb===undefined?0:bounded(disturb,'disturb')};
  }).sort((a,b)=>a.frame-b.frame);
  const left=new Float32Array(frames),right=new Float32Array(frames);
  let start=0;
  for(const {frame,set,pan,strength,kind} of queue){
    engine.process(left,right,start,frame);
    start=frame;
    engine.set(set);
    engine.disturb(strength,pan,kind);
  }
  engine.process(left,right,start,frames);
  return [left,right];
}
