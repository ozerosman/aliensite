import { NOKTA } from './alan';
// Plazma halkaları sahnesinin gölgelendiricileri. Uzunluk: Güneş yarıçapı.
const BAS = `#version 300 es
precision highp float; precision highp sampler3D;
uniform vec3 uKam; uniform mat3 uB; uniform float uTan, uT; uniform vec2 uRes; uniform sampler3D uG;
`;
const KURE = `float kure(vec3 o, vec3 d){ float b=dot(o,d), c=dot(o,o)-1., q=b*b-c; return q<0. ? -1. : -b-sqrt(q); }
`;
export const EKRAN_V = `#version 300 es
in vec2 a; out vec2 p; void main(){ p=a; gl_Position=vec4(a,0.,1.); }`;
/** Yüzey: lifler yerel alanın yönünde uzuyor (LIC). uL: lekeler [yön, akı] */
export const EKRAN_F = BAS + `in vec2 p; out vec4 o; uniform vec4 uL[14]; uniform int uN; 
${KURE}
float lod;
float g1(vec3 q){ return textureLod(uG, q/32., 0.).r; }
float g2(vec3 q, float f){ return textureLod(uG, q*f/32., max(0., lod+log2(f))).r; }
float h3(vec3 q){ return fract(sin(dot(q,vec3(127.1,311.7,74.7)))*43758.5453); }
void main(){
  vec3 d=normalize(uB*vec3(p.x*uTan*uRes.x/uRes.y, p.y*uTan, -1.)); float t=kure(uKam,d), b=dot(uKam,d); vec3 c;
  float yan=length(uKam-b*d)-1.;
  if(t>0.){
    vec3 n=uKam+d*t; float mu=max(0.,-dot(n,d)); lod=log2(t*2.*uTan/uRes.y/sqrt(max(mu,.03)));
    vec3 B=vec3(0.); float plaj=0., golge=0.;
    for(int i=0;i<uN;i++){ vec3 r=n-uL[i].xyz*.95; float q=uL[i].w, r2=dot(r,r), y2=dot(n-uL[i].xyz,n-uL[i].xyz), R=.027*sqrt(abs(q));
      B+=q*r/(r2*sqrt(r2)); plaj+=abs(q)*exp(-y2/(.0042*abs(q))); golge=max(golge,exp(-pow(y2/(R*R),1.6))); }
    vec3 T=B-n*dot(B,n);
    // Sakin Güneş'in küçük ölçekli karışık alanı
    vec3 k=(textureLod(uG,n*.55+uT*.0006,0.).rgb-.5)*2.+(textureLod(uG,n*1.7,0.).gbr-.5)*1.2; k-=n*dot(k,n);
    vec3 y=normalize(T*.09+k*2.2+1e-5);
    float s=0., s2=0., wt=0.; vec3 su=n*(1.+uT*.00002);
    for(int j=-6;j<=6;j++){ float w=1.-abs(float(j))/7.; vec3 q=n+y*float(j)*.0017; s+=w*g2(q+uT*.0003,430.); s2+=w*g2(q.zxy-uT*.0004,170.); wt+=w; }
    s=s/wt; s2=s2/wt; float lif=smoothstep(.37,.66,s*.55+s2*.45);
    float ag=smoothstep(.42,.86,g1(n*34.+uT*.01)*.5+g1(n.yzx*83.)*.5);
    float tane=smoothstep(.30,.80,g2(n+uT*.0002,700.)*.55+g2(n.yzx-uT*.0001,300.)*.45);
    float I=.17+.27*lif+.26*tane+.62*ag*(.15+tane*.8+.4*lif)+.20*(g1(n*9.)-.3);
    I*=1.+1.7*min(plaj,1.4)*(.5+lif); I*=1.-.93*golge;
    I*=.66+.34/(mu+.25); // ince ve saydam gaz: kenara doğru daha uzun yol, daha parlak
    c=mix(vec3(.16,.36,.72),vec3(.84,.93,1.),smoothstep(.15,1.15,I))*I*1.05;
  } else {
    vec3 u=normalize(uKam-b*d); float pus=.55+.9*g1(u*30.+uT*.02);
    c=vec3(.42,.63,1.)*(.85*exp(-yan/.0055)+.20*pus*exp(-yan/.03)+.035*exp(-yan/.16));
    vec3 h=d*190., f=floor(h); float r=h3(f); if(r>.9975) { float m=length(fract(h)-.5); c+=vec3(.8,.9,1.)*smoothstep(.17,.0,m)*(r-.9975)*260.; }
  }
  c=1.-exp(-c*1.35); o=vec4(pow(c,vec3(.92)),1.);
}`;
/** Teller: her tel bir satır, noktalar uP dokusunda [x,y,z,s]; uZ dokusunda [uzunluk, parlaklık, ayrılan tel, tohum] */
export const TEL_V = BAS + `uniform highp sampler2D uP, uZ; uniform float uKal, uPar; out vec3 w; out float yan, s, L; flat out vec3 z;
const int N=${NOKTA};
vec4 izdusum(vec3 q){ vec3 v=(q-uKam)*uB; return vec4(v.x/(uTan*uRes.x/uRes.y), v.y/uTan, 0., -v.z); }
void main(){
  int i=gl_VertexID/2, sat=gl_InstanceID; yan=float(gl_VertexID%2)*2.-1.;
  vec4 P=texelFetch(uP,ivec2(i,sat),0), a=texelFetch(uP,ivec2(max(i-1,0),sat),0), b=texelFetch(uP,ivec2(min(i+1,N-1),sat),0), Z=texelFetch(uZ,ivec2(sat,0),0);
  w=P.xyz; s=P.w; L=Z.x; z=Z.yzw;
  vec4 c=izdusum(P.xyz), A=izdusum(a.xyz), C=izdusum(b.xyz); vec2 en=vec2(uRes.x/uRes.y,1.);
  vec2 y=(C.xy/max(C.w,.02)-A.xy/max(A.w,.02))*en; y=length(y)<1e-6?vec2(1.,0.):normalize(y);
  float px=uKal*max(1.15*uRes.y/900., .0011*uRes.y/(2.*uTan*max(c.w,.05)));
  c.xy+=vec2(-y.y,y.x)/en*yan*px*2./uRes.y*c.w; gl_Position=c.w<.03?vec4(2.,2.,2.,1.):c;
}`;
export const TEL_F = BAS + `in vec3 w; in float yan, s, L; flat in vec3 z; out vec4 o; uniform float uPar;
${KURE}
void main(){
  vec3 d=w-uKam; float m=length(d), t=kure(uKam,d/m); if(t>0. && t<m-.004) discard;
  float h=length(w)-1., yon=z.z>.5?1.:-1.;
  // Akan plazma: parlak öbekler tel boyunca ayaktan ayağa yürüyor
  float ak=texture(uG,vec3(s*1.1-yon*uT*.025,z.z*7.3,z.z*3.1)).r*.6+texture(uG,vec3(s*3.7-yon*uT*.085,z.z*11.7,.4)).r*.4;
  float I=z.x*(.5+1.35*smoothstep(.36,.76,ak));
  I*=.30+.85*exp(-h/.16); I*=1.-.75*exp(-h/.010);
  I*=smoothstep(1.5,.25,h)*smoothstep(.12,.55,m); // çok yükselen teller seyreliyor
  float ek=exp(-yan*yan*3.2); vec3 c=mix(vec3(.30,.52,1.),vec3(.86,.94,1.),clamp(I*1.1+z.y,0.,1.));
  o=vec4(c*(I+z.y*.8*smoothstep(1.6,.3,h)*smoothstep(.12,.55,m))*ek*uPar,1.);
}`;
/** Kenardaki iğneler (spikül): kısa gaz fışkırmaları, 5–10 dakikada çıkıp iniyor */
export const IGNE_V = BAS + `uniform vec3 uM; out float k, par; out vec3 w;
float h(float n){ return fract(sin(n)*43758.5453); }
void main(){
  float i=float(gl_InstanceID)*1.37+1., u=float(gl_VertexID/2), yn=float(gl_VertexID%2)*2.-1.; k=yn;
  vec3 e=normalize(cross(uM,vec3(.31,.87,.2))), f=cross(uM,e); float C=1.-.75*h(i), S=sqrt(1.-C*C), q=6.2831853*h(i+.31);
  vec3 n=uM*C+(e*cos(q)+f*sin(q))*S; float om=1.6+1.8*h(i+.7), ev=fract(uT/om+h(i+.9)), y=(.005+.013*pow(h(i+.5),2.))*sin(3.14159*ev);
  vec3 g=normalize(n+.38*(vec3(h(i+.11),h(i+.22),h(i+.33))-.5)); vec3 A=n*.9995, P=A+g*y*u; w=P;
  float kenar=abs(dot(n,normalize(uKam-n))); par=(1.-u*.85)*smoothstep(.20,.02,kenar)*sin(3.14159*ev);
  vec3 v=(P-uKam)*uB, v0=(A-uKam)*uB, v1=(A+g*.02-uKam)*uB; vec2 en=vec2(uRes.x/uRes.y,1.);
  vec4 c=vec4(v.x/(uTan*en.x),v.y/uTan,0.,-v.z); vec2 yy=normalize(v1.xy/-v1.z-v0.xy/-v0.z+1e-7);
  c.xy+=vec2(-yy.y,yy.x)/en*yn*(1.-.6*u)*1.5/900.*2.*c.w; gl_Position=c.w<.03||par<.01?vec4(2.,2.,2.,1.):c;
}`;
export const IGNE_F = BAS + `in float k, par; in vec3 w; out vec4 o; ${KURE}
void main(){ vec3 d=w-uKam; float m=length(d), t=kure(uKam,d/m); if(t>0.&&t<m-.002) discard; o=vec4(vec3(.62,.80,1.)*par*exp(-k*k*2.)*.5,1.); }`;
