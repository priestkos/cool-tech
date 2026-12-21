// Shared body for Unity URP and the Unreal Studio custom material.
// Input vectors use the portrait camera basis (right, up, toward camera).
float3 sn = normalize(softN);
if (sn.z < 0) sn = -sn;
float3 fn = normalize(cross(ddx(pos), ddy(pos)));
if (fn.z < 0) fn = -fn;
float3 N = normalize(lerp(sn, fn, .86 * kind.x));
float3 L = normalize(sun);
float dp = dot(N,L);
float key = smoothstep(-.52,.99,dp);
float rim = smoothstep(.25,.89,dot(N,normalize(float3(.85,.51,-.52))));
float lift = saturate(dot(N,normalize(float3(.3,-1,.22))));
float spec = saturate(dot(N,normalize(L+float3(0,0,1))));
float3 dark = float3(.235,.218,.344), bright = float3(1.35,1.19,1.18);
float3 edge = float3(.29,.48,1.);
float fres = 1.-saturate(N.z);
float3 result = albedo*lerp(dark,bright,key);
if (kind.y < .5) {
    result += float3(.043,.037,.05)*pow(spec,21.) + edge*(.19*rim+.012*fres);
    result += lift*.012*float3(1.,.32,.34);
} else if (kind.y < 1.5) {
    result += float3(.08,.047,.031)*pow(spec,25.) + lift*lift*float3(.03,.015,.032);
    result += albedo*float3(.18,.052,.035)*exp(-9.*(dp+.08)*(dp+.08)) + edge*rim*.36;
} else if (kind.y < 2.5) {
    float ridge = abs(N.y-.48+.13*N.x+.052*sin(74.*st.x)+.034*cos(124.*st.y));
    float band = 1.-smoothstep(.02,.29,ridge);
    float strand = step(.61,frac(st.x*4.+.06*sin(st.y*10.)));
    float gloss = .72+.23*saturate(1.-abs(2.*st.x-1.))+.055*strand;
    result = albedo*lerp(dark,bright,.86*key)*gloss;
    result += float3(.071,.056,.11)*(.08+band*band*(.25+.35*key+.14*strand))*(.5+spec);
    result += edge*(.27*rim+.032*fres*fres);
} else if (kind.y < 3.5) {
    result = albedo*float3(.99,.91,.96)*lerp(.8,1.,key);
} else if (kind.y < 4.5) {
    float2 q = float2(frac(st.x*2.)-.5,st.y-.497)*float2(2.8,3.7);
    result = albedo*lerp(.49,1.42,smoothstep(-.55,.83,q.y));
    result *= 1.-.62*smoothstep(.69,.97,length(q));
    result *= .32+.68*smoothstep(.28,.41,length(q*float2(1.34,.94)));
    result += float3(.96,.96,.98)*(1.-smoothstep(.105,.18,length(q-float2(-.28,-.08))));
    result += float3(.26,.17,.09)*(1.-smoothstep(.05,.09,length(q-float2(.26,.46))));
} else {
    result = albedo*(.4+key*1.25)+pow(spec,8.)*float3(.89,.68,.38)+rim*float3(.84,.59,.34);
}
result += float3(.012,.017,.022)*(1.-key)*(1.-key);
return lerp(result,float3(.003,.005,.012),.05)*(.32+.68*kind.z);
