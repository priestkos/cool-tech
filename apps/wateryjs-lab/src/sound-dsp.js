// This module also runs directly on the audio thread. No imports, timers,
// sample files or allocations in the render loop. All clocks count samples.
export const waterProcessor='wateryjs-water-v1';

function random(seed){
  let state=seed|0||0x6bb4891d;
  return ()=>{
    state^=state<<13;state^=state>>>17;state^=state<<5;
    return (state>>>0)/4294967296;
  };
}

// Settle exactly, including after a long mute. Recursive tails can otherwise
// leave subnormal values running in the worklet after a minute of silence.
function follow(value,target,k){
  return Math.abs(value-target)<1e-14?target:value+k*(target-value);
}

// Differences of lowpasses retain phase across adjacent bands. Compensate
// their noise powers so a different device rate doesn't change the mix.
function makeShore(rate){
  const pole=f=>1-Math.exp(-2*Math.PI*f/rate);
  const scale=(a,b)=>Math.sqrt(3/(a/(2-a)+b/(2-b)-2*a*b/(a+b-a*b)));
  const a=pole(36),b=pole(184),c=pole(740),d=pole(2380),e=pole(7140);
  const low=scale(a,b),body=scale(b,c),wash=scale(c,d),air=scale(d,e);
  const shelter=pole(1870),canopy=pole(8690);
  let x=0,y=0,z=0,u=0,v=0,under=0,above=0;
  return (input,bass,mid,spray,foam)=>{
    x+=a*(input-x);y+=b*(input-y);z+=c*(input-z);
    u+=d*(input-u);v+=e*(input-v);
    under+=shelter*((y-x)*low*bass+(z-y)*body*mid-under);
    above+=canopy*(under+(u-z)*wash*spray+(v-u)*air*foam-above);
    return above;
  };
}

export function waterDSP(rate,initial){
  // Keep the ambience, spray and user events on independent sequences.
  const noise=random(initial.seed^0x4071f58b);
  const shore=random(initial.seed^0x52632fc3);
  const hit=random(initial.seed^0x71fd493a);
  const leftBank=makeShore(rate),rightBank=makeShore(rate);
  const tick=1/rate,decay=seconds=>Math.exp(-tick/seconds);
  const drift=1-decay(.15),fade=1-decay(.009),track=1-decay(.038);
  const swell=1-decay(.49),lapRise=1-decay(.12),lapTail=decay(.6);
  const burstRise=1-decay(.003),burstTail=decay(.102),sputterTail=decay(.022);
  const breakRise=1-decay(.029),breakTail=decay(.39);
  const target={submerged:0,...initial};
  const cutoff=1-Math.exp(-2*Math.PI*475/rate);
  let wet=target.submerged,underL=0,underR=0,deepL=0,deepR=0;
  let {current,wind,rain,pan}=target,gain=0;
  let lapL=0,lapR=0,crestL=0,crestR=0,burstL=0,burstR=0;
  let splashL=0,splashR=0,sputterL=0,sputterR=0;
  let releaseL=0,releaseR=0,rollerL=0,rollerR=0;
  let nextLap=.24+shore()*.41,nextBubble=shore(),nextDrop=shore();
  let nextGust=.35,gust=1,pull=1;
  const voices=Array.from({length:64},()=>({
    wait:0,amp:0,attack:0,release:0,rise:0,x:0,y:0,k:0,limit:0,bend:0,l:0,r:0
  }));
  let active=0;

  // Entrained bubbles ring briefly and sharpen as they rise. Sweep a
  // damped resonator, using the difference of two decays for a soft attack.
  function bubble(frequency,duration,glide,volume,position,delay=0,impact=false){
    // Keep room for a nearby splash even during heavy rain.
    if(active>=(impact?voices.length:48))return;
    const b=voices[active++],angle=2*Math.PI*Math.min(frequency*tick,.32);
    b.wait=Math.round(rate*delay);
    b.attack=b.amp=1;b.rise=decay(duration*.074);b.release=decay(duration);
    b.x=Math.sin(angle);b.y=0;b.k=2*Math.cos(angle);
    b.limit=2*Math.cos(angle*(1+glide));b.bend=1-decay(duration*.62);
    b.l=volume*Math.sqrt(1-position);b.r=volume*Math.sqrt(1+position);
  }

  function disturb(strength,position,kind='splash'){
    if(strength<=0)return;
    if(kind==='split'||kind==='release'){
      // Dispersive, descending ice modes. The fast crack precedes the
      // slower plate flex and the quiet sequence of falling fragments.
      const snap=kind==='split',key=.91+.18*hit(),q=key*(snap?1384:203);
      bubble(q,snap?.013:.137,-.49,.42*strength,position,0,true);
      bubble(q*1.72,snap?.008:.044,-.22,.19*strength,position,.002,true);
      bubble(q*.48,.029,-.38,.26*strength,position,.037,true);
      if(snap)return;
      for(let j=0;j<9;j++){
        bubble(155+hit()*970,.021+hit()*.047,-.21,.103*strength,
          .74*position+.26*(hit()*2-1),.065+.27*hit(),true);
      }
      strength*=.57;
    }
    if(kind==='break'||kind==='jet'){
      const energy=strength*(kind==='break'?1.24:.56);
      releaseL=Math.min(1.7,releaseL+energy*Math.sqrt(1-position));
      releaseR=Math.min(1.7,releaseR+energy*Math.sqrt(1+position));
      bubble(82+40*hit(),.067,.14,.17*energy,position,.011,true);
      strength*=.43;
    }else if(kind==='step'){
      bubble(111+74*hit(),.037,-.23,.26*strength,position,.006,true);
      strength*=.68;
    }
    // The displaced mass gives a low thump. Small fragments of the sheet
    // fall back at different times, with the brightest droplets arriving last.
    const f=235+570*(1-strength)+110*hit();
    bubble(f,.029,.44,.28*strength,position,0,true);
    burstL=Math.min(1.5,burstL+Math.sqrt(1-position)*strength);
    burstR=Math.min(1.5,burstR+Math.sqrt(1+position)*strength);
    for(let i=0;i<4+strength*9;i++){
      const t=hit()**2,side=.84*position+.16*(2*hit()-1);
      bubble(450+hit()*1000+1700*t,.008+.021*hit(),.08+hit()*.3,
        strength*(.045+.125*hit())*(1-.38*t),side,.014+t*(.21+.34*strength),true);
    }
  }

  function process(left,right,start=0,end=left.length){
    for(let i=start;i<end;i++){
      current=follow(current,target.current,drift);
      rain=follow(rain,target.rain,drift);
      wind=follow(wind,target.wind,drift);
      pan=follow(pan,target.pan,track);
      gain=follow(gain,target.gain,fade);

      // Lapping comes in irregular, lateral surges. Faster reaches produce
      // overlapping clusters of bubbles instead of raising a static hiss.
      nextGust-=tick;
      if(nextGust<=0){
        nextGust+=.81+2.32*shore();
        pull=.47+1.06*shore();
      }
      gust+=swell*(pull-gust);
      const breeze=wind*gust;
      nextLap-=tick*(.37+.68*breeze+.35*current);
      if(nextLap<=0){
        nextLap+=.56+.86*shore();
        const side=shore()*1.42-.71,force=(.4+shore())*(.33+.67*breeze+.29*current);
        crestL+=force*(1-side);crestR+=force*(1+side);
        bubble(320+680*shore(),.022,.24,.062*force,side,.05);
      }
      crestL*=lapTail;crestR*=lapTail;
      lapL+=(crestL-lapL)*lapRise;lapR+=(crestR-lapR)*lapRise;
      nextBubble-=tick*(2+current*118+9*(lapL+lapR));
      if(nextBubble<=0){
        nextBubble-=Math.log(shore());
        const side=shore()*1.92-.96,size=shore(),pressure=.57+.43*shore();
        bubble(350+2200*size*size,.009+.019*(1-size),.064+.23*shore(),
          pressure*(.044+.069*current)*(1-.32*size),side);
        sputterL+=pressure*(1-side);sputterR+=pressure*(1+side);
      }
      nextDrop-=tick*rain*155;
      if(nextDrop<=0){
        nextDrop-=Math.log(shore());
        const side=1.98*shore()-.99,force=.14+shore()**3;
        bubble(1150+3650*shore(),.005+.011*shore(),.15+.18*shore(),.127*force,side);
        sputterL+=2.1*force*(1-side);sputterR+=2.1*force*(1+side);
      }
      sputterL*=sputterTail;sputterR*=sputterTail;
      if(burstL+burstR>1e-9){
        burstL*=burstTail;burstR*=burstTail;
        splashL+=burstRise*(burstL-splashL);splashR+=burstRise*(burstR-splashR);
      }else splashL=splashR=0;
      if(releaseL+releaseR>1e-8){
        releaseL*=breakTail;releaseR*=breakTail;
        rollerL+=breakRise*(releaseL-rollerL);rollerR+=breakRise*(releaseR-rollerR);
      }else rollerL=rollerR=0;
      const low=.009+.054*breeze+.014*current+.005*rain;
      const mid=.006+.009*breeze+.038*current+.017*rain;
      const wash=.002+.002*breeze+.022*current+.031*rain;
      const air=.0008+.001*breeze+.007*current+.018*rain;
      const shared=1.2*noise()-.6;
      let l=leftBank(1.6*noise()-.8+shared,
        low+.023*lapL+.077*splashL+.14*rollerL,mid+.019*lapL+.107*splashL+.104*rollerL,
        wash+.013*lapL+.087*splashL+.0034*sputterL+.063*rollerL,air+.006*lapL+.034*splashL+.0028*sputterL+.014*rollerL);
      let r=rightBank(1.6*noise()-.8+shared,
        low+.023*lapR+.077*splashR+.14*rollerR,mid+.019*lapR+.107*splashR+.104*rollerR,
        wash+.013*lapR+.087*splashR+.0034*sputterR+.063*rollerR,air+.006*lapR+.034*splashR+.0028*sputterR+.014*rollerR);

      for(let j=active-1;j>=0;j--){
        const b=voices[j];
        if(b.wait>0){b.wait--;continue}
        const value=(b.amp-b.attack)*b.x;
        l+=b.l*value;r+=b.r*value;
        const x=b.k*b.x-b.y;
        b.y=b.x;b.x=x;b.k+=b.bend*(b.limit-b.k);
        b.amp*=b.release;b.attack*=b.rise;
        if(b.amp<.0005){voices[j]=voices[--active];voices[active]=b}
      }
      // Keep the submerged path warm on both sides of the interface.
      // Filtering precedes master pan and fade, leaving the dry mix exact.
      wet=follow(wet,target.submerged,track);
      underL+=cutoff*(l-underL);underR+=cutoff*(r-underR);
      deepL+=cutoff*(underL-deepL);deepR+=cutoff*(underR-deepR);
      l+=wet*(deepL*.89-l);
      r+=wet*(deepR*.89-r);
      l*=1.24*gain*Math.sqrt(1-pan);r*=1.24*gain*Math.sqrt(1+pan);
      left[i]=l/Math.sqrt(1+l*l);right[i]=r/Math.sqrt(1+r*r);
    }
  }
  return {process,disturb,set:change=>Object.assign(target,change)};
}

if(typeof registerProcessor==='function'&&typeof AudioWorkletProcessor==='function'){
  registerProcessor(waterProcessor,class extends AudioWorkletProcessor{
    constructor({processorOptions}){
      super();
      this.engine=waterDSP(sampleRate,processorOptions);
      this.remaining=Infinity;
      this.port.onmessage=({data})=>{
        if(data.stop){
          this.engine.set({gain:0});
          this.remaining=data.fade?Math.ceil(.08*sampleRate):0;
        }else if(data.set)this.engine.set(data.set);
        else this.engine.disturb(data.strength,data.pan,data.kind);
      };
    }
    process(inputs,outputs){
      const [left,right]=outputs[0];
      this.engine.process(left,right);
      this.remaining-=left.length;
      if(this.remaining>0)return true;
      this.port.postMessage('stopped');
      return false;
    }
  });
}
