#version 300 es
precision highp float;
precision highp sampler3D;
precision highp sampler2D;

uniform sampler3D field, fine, probes, shape, sunVolume, sunBlur;
uniform sampler2D noiseMap, history, seaShadow;
#ifdef REFERENCE
uniform sampler2D traced, moments;
uniform int reference;
#endif
uniform bool customSun;
uniform float warmth;
uniform vec2 resolution, offset;
uniform vec3 origin, previousOrigin;
uniform mat3 camera, previousCamera;
uniform vec3 sun;
uniform float dusk, time, jitter, stepScale, reuse, split, oldSplit;
out vec4 frag;

const vec3 size = vec3(12288.,4096.,12288.);
const float extinction = .072;
const float horizon = 30000.;

float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){
    return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));
}
float noise(vec2 p){return textureLod(noiseMap,(p+.5)/256.,0.).r;}

// NETWORK

// Strands of thin ice above the cumulus layer, projected on a high sky dome.
float cirrus(vec3 rd){
    vec2 p = rd.xz/(.12+max(0.,rd.y));
    p.x*=1.-2.*dusk;
    p = mat2(.93,.37,-.37,.93)*p*vec2(1.48,4.8);
    float morning=dusk*(1.-warmth);
    if(morning>0.){
        p=mat2(.64,.77,-.77,.64)*p+vec2(1.32,.8);
        p+=morning*vec2(1.6,2.8)*noise(p*.38);
    }
    vec2 wind=vec2(time*.016,0.);
    p+=vec2(1.12,1.47)*noise(.68*p+wind)+.38*noise(1.43*p);
    float f = noise(p);
    p.x*=.62;
    f+=.47*noise(p*3.15+wind)+.26*noise(p*7.8)+.15*noise(p*16.)+.085*noise(p*32.);
    return smoothstep(1.038-.224*dusk*warmth,1.75-.212*dusk*warmth,f)*smoothstep(.012,.24,rd.y);
}
vec3 airLight(vec3 rd,float mu,vec3 air){
    float y=max(rd.y,0.);
    vec3 middle=mix(vec3(.217,.447,.742),vec3(.353,.465,.644),warmth);
    vec3 top=mix(vec3(.059,.194,.409),vec3(.159,.261,.414),warmth);
    vec3 blue=mix(middle,top,smoothstep(.06,.9,y));
    blue=mix(air,blue,1.-exp(-y*6.7));
    float haze=pow(max(mu,0.),6.);
    blue+=vec3(.051,.033,.024)*haze+vec3(.19,.122,.06)*dusk*warmth*pow(max(mu,0.),15.);
    // Rays looking down have progressively less bright horizon haze.
    vec3 lower=mix(vec3(.39,.557,.746),vec3(.469,.45,.455),warmth);
    return min(vec3(1.),mix(blue,lower,smoothstep(.0,.48,-rd.y)));
}
// A uniform molecular component plus an aerosol layer with a 1.75 km
// scale height. Integrate along the actual slanted ray to either surface.
vec3 aerial(vec3 color,vec3 light,float d,float slope){
    float dz=d*slope/1750.;
    float mean=exp(-origin.y/1750.)*(abs(dz)<.001?1.-.5*dz:(1.-exp(-dz))/dz);
    float trans=exp(-d*(.000033+.000075*mean));
    return sqrt(mix(light*light,color*color,trans));
}
vec3 sky(vec3 rd,float mu,vec3 blue){
    float haze=pow(max(mu,0.),6.);
    float wisps=cirrus(rd);
    blue=mix(blue,mix(vec3(.985,.973,.943),vec3(1.,.867,.755),warmth),wisps*(.57+.4*haze));
    float d2=max(0.,2.-2.*mu);
    vec3 halo=vec3(1.,.86,.65)*(.010/(.064+d2)+.000024/(.00065+d2))*smoothstep(.0,.092,rd.y);
    return min(vec3(.995,.965,.911),blue+halo)+vec3(2.2,1.96,1.64)*(1.-smoothstep(.000025,.000053,d2));
}
vec3 water(vec3 rd,float mu,vec3 air,float seaDist){
    vec2 p=origin.xz+rd.xz*seaDist;
    vec2 seaUV=p/size.xz;
    float shade=textureLod(seaShadow,seaUV,1.05).g;
    float penumbra=textureLod(seaShadow,seaUV,2.55).g;
    float light=mix(shade,penumbra,.45);

    vec2 wind=vec2(time*.44,time*.16);
    vec2 uv=p*vec2(.065,.20);
    // Short crests ride on a slower swell. Let the smallest ripples
    // converge on their average as their projection falls below a pixel.
    vec2 swell=vec2(noise(uv*.049+wind*.07),noise(uv*.11-wind*.13));
    uv+=swell*2.;
    float footprint=seaDist/(resolution.y*length(camera[2]));
    float ripples=noise(uv*.94+wind)*.62+noise(uv*2.5-wind*1.7)*.38;
    float n=.19*swell.x+.22*swell.y+.28*noise(uv*.37-wind*.46)
        +mix(ripples,.5,smoothstep(3.,16.,footprint))*.31;
    float slope=clamp(-rd.y,0.,1.);
    float fresnel=pow(1.-slope,5.);
    vec3 base=mix(vec3(.065,.235,.411),vec3(.264,.425,.614),fresnel);
    base=mix(base, vec3(.295,.4,.472),dusk*.65);
    base*=.675+.4*light+.61*(n-.5);
    base+=vec3(.012,.022,.057)*(1.-light)*(1.-warmth);
    // The sun's reflection spreads vertically on the projected wave field.
    float crossSun=dot(rd.xz,vec2(sun.z,-sun.x));
    if(dusk>0. && warmth<1.){
        // The low sun glints on a narrow band of wave crests. The cloud
        // shadow map cuts off this reflection as the camera moves left.
        float path=exp(-sq(crossSun)/(.006+.016*slope)-1.85*sq(slope-sun.y));
        float sparkle=smoothstep(.373,.698,n);
        float flux=light*path*(.179+1.89*sparkle);
        vec3 sunlit=vec3(1.47,.868,.316);
        base+=sunlit*flux;
        base+=vec3(.091,.105,.126)*smoothstep(.458,.68,n);
        return aerial(base,air,seaDist,rd.y);
    }
    vec3 refl=reflect(rd,vec3(0.,1.,0.));
    float glint=clamp(dot(refl,sun),0.,1.);
    float rough=exp(-max(0.,1.-glint)*47.);
    float across=exp(-sq(crossSun)/(.011+.042*slope));
    float lobe=across*exp(-sq(refl.y-sun.y)*3.3);
    float flecks=smoothstep(.56-.15*lobe,.79-.18*lobe,n);
    vec3 reflected=mix(vec3(.96,.953,.92),vec3(1.,.833,.59),warmth);
    base+=reflected*(.04*flecks+light*(flecks*(.091+1.08*lobe+.2*rough)+.095*rough+.073*lobe));
    return aerial(base,air,seaDist,rd.y);
}
float density(vec3 p){
    float d=textureLod(field,p/size,0.).r;
    if(d<.0001) return 0.;
    float r=textureLod(fine,p*(20./12288.),0.).r;
    return sat(1.4*d-.84*r);
}
float sunDepth(vec3 p,float seed){
    vec3 q=(p+sun*420.)/size;
    float tail=customSun ? textureLod(sunVolume,q.xzy,0.).r : textureLod(probes,q,0.).g;
    float tau=36.*tail*tail;
    // Five stratified taps. The shortest interval is nearest the scatterer.
    for(int i=0;i<5;i++){
        float lo=sq(float(i))*16.8,hi=sq(float(i+1))*16.8;
        float d=density(p+sun*mix(lo,hi,seed));
        // Pair each stratum with its opposite jitter for smoother penumbrae.
        if(stepScale<.75)d=.5*(d+density(p+sun*mix(lo,hi,1.-seed)));
        tau+=d*(hi-lo)*extinction;
        seed=fract(seed+.61803399);
    }
    return tau;
}
float hg(float mu, float g){
    float d=1.+g*g-2.*g*mu;
    return (1.-g*g)*inversesqrt(d)/d;
}
void main(){
    vec2 uv=gl_FragCoord.xy/resolution;
    float aspect=resolution.x/resolution.y;
    vec2 xy=(uv-.5+offset/resolution)*vec2(aspect,1.);
    vec3 rd=normalize(camera*vec3(xy,1.));
    float mu=clamp(dot(rd,sun),-1.,1.);
    float hg2=.9*hg(mu,.78)+.1*hg(mu,-.24);
    float angle=sqrt(.5*(1.-mu));
    float glow=pow(max(mu,0.),12.);
    // At dawn the lower sun uses its own shadow volume.
    float morning=dusk*(1.-warmth);
    float seaDist=origin.y/max(-rd.y,1e-6);
    vec3 air=mix(vec3(.742,.837,.916),vec3(.824,.79,.736),dusk)
            +vec3(.147,.099,.059)*glow;
    if(customSun) air=mix(air,vec3(.973,.809,.612),warmth);
    float slope=abs(rd.y)<1e-6?1e-6:rd.y;
    vec2 slab=(vec2(344.,4040.)-origin.y)/slope;
    float end=min(min(horizon,seaDist),max(slab.x,slab.y));
    float t=max(0.,min(slab.x,slab.y));
    float xi=fract(hash(gl_FragCoord.xy)+jitter);
    float lightSeed=fract(hash(gl_FragCoord.yx+27.)+fract(jitter*3.));
    float T=1., z=0.;
    vec3 sum=vec3(0.);
    vec3 sunColor=mix(vec3(1.,.831,.607),vec3(1.,.742,.487),dusk);
    vec3 diffuse=mix(vec3(1.05,.899,.717),vec3(1.04,.778,.58),dusk);
    vec3 skylight=mix(vec3(.8,.88,1.08),vec3(.935,.91,.936),dusk);
    if(customSun){
        sunColor*=mix(vec3(1.),vec3(1.42,.82,.36),warmth);
        diffuse*=mix(vec3(1.),vec3(1.44,.89,.44),warmth);
        skylight*=mix(vec3(1.),vec3(1.09,.995,.96),warmth);
    }
    if(morning>0.){
        sunColor*=vec3(1.45,1.05,.76);
        diffuse*=vec3(1.04,.96,.85);
    }
    vec3 ambient=mix(vec3(.0013,.006,.039),vec3(.026,.037,.058),dusk);
    vec3 scatteredSun=diffuse*.53;
    vec3 scatteredSky=skylight*.94;
    scatteredSky*=1.-.22*morning;
    scatteredSun*=mix(vec3(1.),vec3(.68,.74,.82),morning);
#ifdef REFERENCE
    // Reference mode 2 retains the live first bounce for an indirect-only test.
    if(reference==1 || reference==3)end=0.;
#endif
    for(int i=0;i<440;i++){
        if(t>=end || T<.003)break;
        vec3 start=origin+t*rd;
        vec4 a=textureLod(probes,start/size,0.);
        float distanceToCloud=(.625-a.x)*2048.;
        float stepSize=min(end-t,stepScale*clamp(8.+.0048*t,9.,94.));
        if(distanceToCloud>72.+min(52.,stepSize)){
            t+=distanceToCloud-72.;
            continue;
        }
        vec3 p=start+rd*(xi*stepSize);
        t+=stepSize;
        float rho=density(p);
        if(rho<=.0004) continue;
        float tau=sunDepth(p,lightSeed);
        float direct=hg2*exp(-tau);
        vec3 source=ambient+sunColor*direct*.48;
#ifdef NEURAL
#ifdef REFERENCE
        if(reference==0)
#endif
        if(uv.x>=split){
            a=textureLod(probes,p/size,0.);
            if(customSun) a.ba=textureLod(sunBlur,(p/size).xzy,0.).rg;
            vec4 f0=vec4(1./(1.+tau),a.b,a.a,sat((a.r-.59)*4.));
            vec4 f1=vec4(rho,p.y/size.y,angle,sun.y);
            vec4 shapeInfo=textureLod(shape,p/size,0.);
            vec3 slope=shapeInfo.xyz-.5;
            vec4 f2=vec4(dot(slope,sun),dot(slope,rd),slope.y,shapeInfo.w);
            vec2 bounce=indirect(f0,f1,f2);
            source+=scatteredSun*bounce.x+scatteredSky*bounce.y;
        }
#endif
        float opacity=1.-exp(-rho*stepSize*extinction);
        float w=T*opacity;
        sum+=source*w;
        z+=w*(t-.5*stepSize);
        T*=1.-opacity;
        lightSeed=fract(lightSeed+.382);
    }
#ifdef REFERENCE
    if(reference>0){
        ivec2 pixel=ivec2(gl_FragCoord.xy);
        vec4 full=texelFetch(traced,pixel,0);
        vec4 other=texelFetch(moments,pixel,0);
        vec2 indirectLight=reference==3?other.xy:full.xy;
        if(reference==2)indirectLight*=(1.-T)/max(.00001,full.w);
        else{
            sum=ambient*full.w+sunColor*.48*full.z;
            z=other.w;
            T=1.-full.w;
        }
        sum+=scatteredSun*indirectLight.x+scatteredSky*indirectLight.y;
    }
#endif
    float alpha=1.-T;
    float cloudDist=z/max(.0001,alpha);
    vec3 medium=airLight(rd,mu,air);
    vec3 background=medium;
    if(T>.003 || cloudDist>18000.)
        background=rd.y>=0.?sky(rd,mu,medium):water(rd,mu,medium,seaDist);
    vec3 clouds=sqrt(1.-exp(-1.48*sum/max(.0001,alpha)));
    float highlight=smoothstep(.49,.91,clouds.r);
    clouds+=mix(vec3(-.016,-.005,.019),vec3(.027,.022,.013),highlight)*(1.-dusk);
    clouds+=mix(vec3(-.01,-.005,.018),vec3(.026,.021,.018),highlight)*dusk;
    if(customSun)clouds+=vec3(.049,.009,-.055)*warmth*(.24+.76*highlight);
    // Use blue skylight near the bank and converge to the horizon airlight
    // at distance. This illumination is shared by both sides of the wipe.
    float nearSky = (1.-warmth)*(1.-smoothstep(2000.,13500.,cloudDist));
    vec3 skyFill = mix(vec3(.174,.441,.63),vec3(.047,.289,.771),smoothstep(-.08,.27,rd.y));
    skyFill=mix(skyFill,vec3(.475,.554,.654),morning);
    vec3 localAir = mix(medium,skyFill,nearSky);
    clouds=aerial(clouds,localAir,cloudDist,rd.y);
    clouds=mix(clouds,background,smoothstep(18000.,horizon,cloudDist));
    vec3 rgb=mix(clouds,min(background,vec3(2.)),T);
    rgb+=vec3(1.,.817,.612)*pow(max(0.,mu),65.)*(.053+dusk*.083)*mix(1.,T,morning);

    float sunSpot=1.-smoothstep(.000028,.000054,2.-2.*mu);
    if(morning>0.){
        rgb+=vec3(.29,.176,.061)*smoothstep(.67,1.04,clouds.r)*alpha;
        rgb-=vec3(.035,.018,.025)*alpha*(1.-highlight);
    }
    // Leave headroom for the halo. The sun disk and the bright crests
    // should still stand out from the sky after the bloom pass.
    vec3 peak=mix(vec3(.951,.899,.83),vec3(.997,.877,.726),morning);
    vec3 shoulder=mix(peak,vec3(.84,.789,.722)+.1*pow(max(0.,mu),128.),T);
    // Retain bright reflections when looking down through a gap in the clouds.
    if(morning>0. && rd.y<0.) shoulder+=T*vec3(.24,.23,.154);
    vec3 highlights=max(vec3(0.),rgb-shoulder);
    rgb+=dusk*(1.-sunSpot)*(.048*(1.-exp(-highlights/.048))-highlights);
    // Keep a separate bright-pass mask for light spreading across the
    // silhouette. History uses the same reprojection as the displayed color.
    float luminous=smoothstep(.81,1.13,dot(rgb,vec3(.32,.55,.13)));
    luminous+=smoothstep(1.8,7.,sum.r)*.55;
    luminous+=morning*2.38*alpha*smoothstep(.81,1.04,clouds.r);
    // Only unoccluded sky can contribute to the glare around the disk.
    luminous+=morning*T*pow(max(mu,0.),145.)*2.9;
    rgb=min(rgb,vec3(1.35));
    float depth=mix(min(seaDist,60000.),cloudDist,smoothstep(.025,.5,alpha));
    // Reproject the depth of the visible scattering lobe to the last camera.
    vec3 prev=transpose(previousCamera)*((origin-previousOrigin)+depth*rd);
    prev.xy*=dot(previousCamera[2],previousCamera[2]);
    vec2 last=.5+prev.xy/max(.1,prev.z)/vec2(aspect,1.)-offset/resolution;
    vec4 old=textureLod(history,last,0.);
    float weight=reuse;
    if(prev.z<=0. || any(lessThan(last,vec2(0.))) || any(greaterThan(last,vec2(1.))) ||
       (last.x>=oldSplit)!=(uv.x>=split)) weight=0.;
    float delta=length(old.rgb-rgb);
    weight*=1.-.72*smoothstep(.25,.59,delta);
    frag=mix(vec4(rgb,luminous),old,weight);
}
