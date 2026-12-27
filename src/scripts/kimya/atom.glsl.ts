// ATOMLAR VE TABLO. Tek geçiş: uzakta her göz bir atomun kabuk kesiti (radyal olasılık), yakında seçili atomun orbitali (hacim yürüyüşü). Uzunluk a0.
export const KOSE = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;
export const ATOM = `#version 300 es
precision highp float; uniform vec2 uRes,uMer,uSec; uniform float uK,uAra,uHac,uBoy,uRmax,uOnem,uKes,uKom; uniform int uL,uM; uniform mat3 uDon; uniform sampler2D uKab,uYer,uRad; uniform vec2 uUst; out vec4 cikti;
const vec3 CS=vec3(1.,.70,.30),CP=vec3(.28,.86,.86),CD=vec3(1.,.40,.50),CF=vec3(.68,.56,1.);
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// Gerçek küresel harmonikler, en büyük değeri 1 olacak biçimde
float aci(vec3 n){ float x=n.x,y=n.z,z=n.y; if(uL==0) return 1.; if(uL==1) return uM==0?z:uM==1?x:y;
  if(uL==2) return uM==0?.5*(3.*z*z-1.):uM==1?2.*x*z:uM==2?2.*y*z:uM==3?x*x-y*y:2.*x*y;
  return uM==0?.5*z*(5.*z*z-3.):uM==1?.7264*x*(5.*z*z-1.):uM==2?.7264*y*(5.*z*z-1.):uM==3?2.598*z*(x*x-y*y):uM==4?5.196*x*y*z:uM==5?x*(x*x-3.*y*y):y*(3.*x*x-y*y); }
float psi(vec3 p){ float r=length(p); return texture(uRad,vec2(r,.5)).r*aci(p/max(r,1e-5)); } // p, birim küre içinde
float par(float s){ float r=s*s; return min(1.,pow(r,.30))*smoothstep(.0015,.02,r); } // sönük loblar da görünsün diye sıkıştırılmış
vec4 hacim(vec2 q){ // q: atom merkezinden, uBoy biriminde; göz uzakta (hafif perspektif)
  vec3 o=vec3(0.,0.,5.),d=normalize(vec3(q,-5.)); float b=dot(o,d),D=b*b-dot(o,o)+1.; if(D<=0.) return vec4(0.); D=sqrt(D); float t=-b-D,dt=2.*D/72.; t+=dt*h1(gl_FragCoord.xy); vec3 C=vec3(0.); float G=1.; vec3 isk=normalize(vec3(-.55,.75,.6)); mat3 T=transpose(uDon);
  for(int i=0;i<72;i++){ vec3 w=o+d*t; vec3 p=T*w; t+=dt; if(uKes>.5&&w.x>0.&&w.z>0.) continue; float s=psi(p),v=par(s); if(v<.004) continue; float g=par(psi(T*(w+isk*.045))); float g2=par(psi(T*(w+isk*.14))); float is=clamp(.52+(v-g)*2.6+(v-g2)*.7,.12,1.7); vec3 c=s>0.?mix(vec3(.72,.10,.02),vec3(1.,.62,.20),v*v):mix(vec3(.01,.12,.36),vec3(.10,.72,.86),v*v); float a=1.-exp(-v*v*dt*26.); C+=G*a*(c*is*1.2+vec3(1.,.95,.85)*pow(max(0.,is-1.),2.)*.55); G*=1.-a; if(G<.01) break; }
  return vec4(C,1.-G); }
void main(){ vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y),w=uMer+(px-uRes*.5)*uK; vec3 C=mix(vec3(.0012,.0032,.0045),vec3(.0042,.0125,.0155),1.-smoothstep(0.,1.1,length((px-uRes*.5)/uRes.y))); 
  vec2 g=w/uAra; vec2 i; float f=0.; i.x=floor(g.x+.5); if(g.y>6.75){ i.y=floor(g.y)+.5; f=1.; } else i.y=floor(g.y+.5);
  float sat=f>.5?i.y-.5:i.y; float z=0.; if(i.x>=0.&&i.x<18.&&sat>=0.&&sat<9.&&(f<.5?sat<7.:i.y>7.)) z=texelFetch(uYer,ivec2(int(i.x),int(sat)),0).r*255.;
  if(z>.5){ vec2 q=w-i*uAra; float r=length(q); bool sec=distance(i,uSec)<.01; vec4 P=texture(uKab,vec2(sqrt(r/uRmax),(z-.5)/118.)); float top=P.x+P.y+P.z+P.w; vec3 ren=(CS*P.x+CP*P.y+CD*P.z+CF*P.w)/max(top,1e-4); float pr=.185*log(1.+7.*top); vec3 c=pow(ren,vec3(1.7))*pow(pr,1.7)*1.25+vec3(1.)*pow(max(0.,pr-.55),2.)*.5; float son=1.-smoothstep(.40,.5,max(abs(q.x),abs(q.y))/uAra); c*=son*.95; float don=mix(1.,.38,uOnem*(1.-uHac)*(distance(i,uUst)<.01||sec?0.:1.)); if(sec) c*=1.-uHac; else c*=mix(don,uKom,uHac); C+=c;
    vec2 e=abs(q)/uAra; float kb=max(e.x,e.y),ke=uK/uAra; float cz=smoothstep(ke*1.6,0.,abs(kb-.47)); if(distance(i,uUst)<.01) C+=vec3(.75,.95,.95)*cz*.8*(1.-uHac); else C+=vec3(.35,.55,.58)*cz*.16*(1.-uHac);
  }
  if(uHac>.003){ vec2 q=w-uSec*uAra; if(length(q)<uBoy*1.1){ vec4 H=hacim(vec2(q.x,-q.y)/uBoy); C=mix(C,C*(1.-H.a)+H.rgb,uHac); } }
  C=C/(1.+.22*C); C=pow(C,vec3(1./2.2)); C+=(h1(gl_FragCoord.xy)-.5)/255.; cikti=vec4(C,1.); }`;
