Shader "Mazat/PS2"
{
    Properties
    {
        _MainTex ("Base", 2D) = "white" {}
        _Color ("Tint", Color) = (1,1,1,1)
        _Cutoff ("Cutoff", Float) = 0.37
        _Kind ("Facet weight, surface group, power", Vector) = (.97,0,1,0)
        _Sun ("Studio direction", Vector) = (-.72,.91,.68,0)
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="AlphaTest" "RenderType"="TransparentCutout" }
        Pass
        {
            Cull Off
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.5
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            TEXTURE2D(_MainTex);
            SAMPLER(sampler_MainTex);
            CBUFFER_START(UnityPerMaterial)
                float4 _Color, _Sun, _Kind;
                float _Cutoff;
            CBUFFER_END
            struct Varyings
            {
                float4 clipPos : SV_POSITION;
                float3 viewPos : TEXCOORD0;
                float3 viewN : TEXCOORD1;
                float2 uv : TEXCOORD2;
                float3 ao : COLOR;
            };
            Varyings vert(float4 p : POSITION, float3 normal : NORMAL, float2 uv : TEXCOORD0, float4 color : COLOR)
            {
                Varyings o;
                o.clipPos = TransformObjectToHClip(p.xyz);
                o.viewPos = TransformWorldToView(TransformObjectToWorld(p.xyz));
                o.viewN = TransformWorldToViewDir(TransformObjectToWorldNormal(normal));
                o.uv = uv;
                o.ao = color.rgb;
                return o;
            }
            float3 paint(float3 softN, float3 pos, float3 sun, float3 albedo, float3 kind, float2 st)
            {
                #include "ps2.hlsl"
            }
            float4 frag(Varyings i) : SV_Target
            {
                float4 c = SAMPLE_TEXTURE2D(_MainTex,sampler_MainTex,i.uv)*_Color;
                clip(c.a-_Cutoff);
                return float4(paint(i.viewN, i.viewPos, _Sun.xyz, c.rgb*i.ao, _Kind.xyz, float2(i.uv.x,1-i.uv.y)),1);
            }
            ENDHLSL
        }
    }
}
