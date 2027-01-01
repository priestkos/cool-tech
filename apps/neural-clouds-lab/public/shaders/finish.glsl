#version 300 es
precision highp float;
uniform sampler2D frame;
uniform vec2 displaySize, sunCenter;
uniform float warmth;
out vec4 frag;
void main(){
    vec2 uv=gl_FragCoord.xy/displaySize;
    vec2 size=vec2(textureSize(frame,0));
    vec2 px=1./size;
    // Resolve the supersampled image before enhancing local contrast.
    float base=max(0.,log2(size.y/displaySize.y));
    vec3 rgb=textureLod(frame,uv,base).rgb;
    vec3 blurred=(textureLod(frame,uv+px,0.).rgb+textureLod(frame,uv-px,0.).rgb+
                  textureLod(frame,uv+px*vec2(1,-1),0.).rgb+textureLod(frame,uv+px*vec2(-1,1),0.).rgb)*.25;
    rgb+=.34*(rgb-blurred);
    float level=log2(size.y*.011);
    float bloom=textureLod(frame,uv,level).a*.44+textureLod(frame,uv,level+1.3).a*.34
        +textureLod(frame,uv,level+2.6).a*.22;
    float solar=smoothstep(1.028,1.148,rgb.r);
    rgb+=vec3(1.,.89,.73)*bloom*(.04+.095*warmth);
    // Read the actual amount of sun revealed by the moving silhouette.
    // The small mip averages the disc before spreading the glare onto the cloud.
    if(all(greaterThan(sunCenter,vec2(0.))) && all(lessThan(sunCenter,vec2(1.)))){
        vec2 p=(uv-sunCenter)*size/size.y;
        float disc=textureLod(frame,sunCenter,max(0.,level+.15)).g;
        float visible=smoothstep(.72,1.02,disc);
        rgb+=vec3(1.,.835,.665)*visible*(.225*exp(-dot(p,p)*28.)+.078);
        // Roll the glare off just below white, leaving the core visible.
        vec3 high=max(vec3(0.),rgb-vec3(.818,.768,.695));
        rgb+=(1.-solar)*(.15*(1.-exp(-high/.15))-high);
    }
    rgb*=1.016-.13*dot(uv-.5,uv-.5);
    float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    frag=vec4(rgb+(grain-.5)/255.,1.);
}
