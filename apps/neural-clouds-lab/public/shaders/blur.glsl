#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D filterSource;
uniform float slice, extent;
uniform int axis;
out vec2 visibility;

// Average light transmission, never depth. The nonlinear conversion is done
// before filtering so that a dark voxel cannot black out its whole neighborhood.
float tap(vec3 p){ return textureLod(filterSource,p,0.).g; }
void main(){
    vec3 p=vec3(gl_FragCoord.xy/extent,slice);
    const vec3 scale=1./vec3(12288.,12288.,4096.);
    if(axis<0){
        // Combine eight trilinear samples on the half-resolution output grid.
        // Reconstruction contributes part of the 89 m filter width.
        float cell=12288./extent;
        vec3 delta=scale*sqrt(max(0.,89.*89.-cell*cell*.21));
        float local=0.;
        for(int i=0;i<8;i++){
            vec3 corner=vec3(i&1,(i>>1)&1,(i>>2)&1)*2.-1.;
            local+=tap(p+corner*delta);
        }
        visibility=vec2(local*.125);
    }else{
        // Separable wide filter, approximately 390 m standard deviation
        // after the first pass. Preserve the fine channel through all axes.
        vec3 d=vec3(0.);
        d[axis]=scale[axis]*200.;
        vec2 center=textureLod(filterSource,p,0.).rg;
        float wide=.212*center.g
            +.184*(tap(p+d)+tap(p-d))
            +.121*(tap(p+2.*d)+tap(p-2.*d))
            +.062*(tap(p+3.*d)+tap(p-3.*d))
            +.027*(tap(p+4.*d)+tap(p-4.*d));
        visibility=vec2(center.r,wide);
    }
}
