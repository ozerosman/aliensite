// UZAYI BÜK gölgelendiricisi. Her piksel: bakış yönü → tablo (bukme.ts) → ışığın geldiği gerçek yön → gökyüzü ya da kürenin yüzeyi.
export const KOSE = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;
export const PIKSEL = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uRes; uniform float uTan,uT,uK,uRs,uR,uIzgara,uSolgun; uniform mat3 uKam; uniform vec3 uM[2]; uniform int uSay; uniform sampler2D uTab;
uniform vec4 uG[14]; uniform vec4 uH[14]; out vec4 cikti;
const float PI=3.14159265;
float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h3(vec3 p){ return vec3(h1(p),h1(p+17.3),h1(p+41.7)); }
float tab(int y,float s){ float x=clamp(s,0.,1.)*float(textureSize(uTab,0).x-1); int i=int(x),n=textureSize(uTab,0).x-1; return mix(texelFetch(uTab,ivec2(i,y),0).r,texelFetch(uTab,ivec2(min(i+1,n),y),0).r,x-float(i)); }
// Yıldızlar: hücre başına en çok bir tane. e: pikselin gökte kapladığı açı; büyüyünce parlaklık yayılır, titremez
vec3 yildiz(vec3 d,float ol,float es,float sg,float e){ vec3 p=d*ol,id=floor(p); float h=h1(id); if(h<es) return vec3(0.); vec3 k=h3(id+3.1)*.5+.25; float s=max(sg,.75*e*ol),u=length(fract(p)-k); float so=smoothstep(.5,.14,e*ol); if(so<=0.||s>.3) return vec3(0.); float pr=(h-es)/(1.-es); vec3 r=mix(vec3(.62,.76,1.),vec3(1.,.8,.58),h1(id+9.7)); return so*r*exp(-u*u/(2.*s*s))*(sg*sg)/(s*s)*(.35+3.2*pr*pr*pr); }
vec3 sonuk(vec3 d,float ol,float es,float e){ float so=smoothstep(.5,.14,e*ol); if(so<=0.) return vec3(0.); vec3 p=d*ol,id=floor(p); float h=h1(id+71.); if(h<es) return vec3(0.); vec3 q=fract(p)-(h3(id+5.)*.36+.32),ek=normalize(h3(id+11.)-.5); float al=dot(q,ek),s=.05+.07*h1(id+2.),b=max(s*(.25+.6*h1(id+8.)),.7*e*ol); s=max(s,.7*e*ol); float g=exp(-pow(al*al/(s*s)+dot(q-al*ek,q-al*ek)/(b*b),.62)*1.6); return so*mix(vec3(1.,.72,.46),vec3(.55,.72,1.),h1(id+4.))*g*(.1+.34*h1(id+6.))*smoothstep(.5,.3,max(abs(q.x),max(abs(q.y),abs(q.z)))); }
// Büyük galaksiler. uG: yön, boy (rad). uH: eğim (b/a), konum açısı, renk (0 altın, 1 mavi), sarmal
vec3 galaksi(vec3 d,int i,float e){ vec3 g=uG[i].xyz; float bo=uG[i].w,c=dot(d,g); if(c<cos(min(1.4,bo*5.5))) return vec3(0.); vec3 x=normalize(cross(vec3(0.,1.,0.),g)),y=cross(g,x); vec2 q=vec2(dot(d,x),dot(d,y))/bo; vec4 H=uH[i]; float a=H.y; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; q.y/=H.x; float r=length(q),f=atan(q.y,q.x);
  vec3 alt=vec3(1.,.74,.42),mav=vec3(.5,.7,1.); float ce=exp(-r*r*9.)*1.5+exp(-r*3.2)*.55; vec3 s=mix(alt,vec3(1.,.86,.64),H.z)*ce; float di=exp(-r*1.55)*.62; float ko=H.w>0.?pow(.5+.5*cos(2.*f-H.w*log(r+.07)*3.4),2.2):.5; float be=H.w>0.?.72+.28*sin(f*9.+r*17.)*sin(r*23.-f*4.):1.; s+=mix(alt*.8,mav,H.z*smoothstep(.12,.7,r))*di*mix(1.,.3+1.7*ko*be,smoothstep(.1,.45,r)*step(.01,H.w)); return s*smoothstep(5.2,2.6,r)*smoothstep(1.6,.2,e/bo); }
vec3 gok(vec3 d,float e,vec3 fx,vec3 fy){ /* çözülemeyecek kadar sıkışan yıldızların yerine ortalama ışıkları */ vec3 c=vec3(.0035,.0045,.009)+vec3(.0035,.0035,.004)*smoothstep(.0012,.007,e); c+=yildiz(d,58.,.8,.034,e)*1.5+yildiz(d,130.,.83,.05,e)*.7+sonuk(d,30.,.62,e)+sonuk(d,64.,.55,e)*.7; for(int i=0;i<14;i++) c+=galaksi(d,i,e);
  if(uIzgara>0.){ vec2 a=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))*180./PI/4.; float ro=max(.002,d.x*d.x+d.z*d.z); vec2 w=vec2(length(vec2(-d.z*fx.x+d.x*fx.z,-d.z*fy.x+d.x*fy.z))/ro,length(vec2(fx.y,fy.y))/sqrt(ro))*180./PI/4.+1e-5; vec2 u=abs(fract(a-.5)-.5)/(w*1.1); float l=1.-min(min(u.x,u.y),1.); c=mix(c,vec3(.3,.62,.95),l*.62*uIzgara*smoothstep(.45,.1,max(w.x,w.y))); } return c; }
vec3 kara(float T){ float t=T/100.; vec3 c; c.r=t<66.?1.:1.293*pow(t-60.,-.1332); c.g=t<66.?.39*log(max(t,1.))-.6318:1.13*pow(t-60.,-.0755); c.b=t>=66.?1.:t<19.?0.:.5432*log(t-10.)-1.1963; return pow(clamp(c,0.,1.),vec3(2.2)); }
vec3 yuzey(vec3 p,vec3 m){ float g=sqrt(max(0.,1.-uRs/uR)),a=uT*.22; vec3 q=vec3(p.x*cos(a)+p.z*sin(a),p.y,p.z*cos(a)-p.x*sin(a)); q.yz=mat2(.94,.34,-.34,.94)*q.yz; float en=asin(clamp(q.y,-1.,1.))*180./PI/30.,bo=atan(q.z,q.x)*180./PI/30.; float ck=min(abs(fract(en-.5)-.5),abs(fract(bo-.5)-.5)*max(.05,cos(en*PI/6.))); float T=9000.*g; float le=smoothstep(.62,.95,dot(q,normalize(vec3(.4,.78,.5))))+smoothstep(.7,.96,dot(q,normalize(vec3(-.5,-.7,-.4)))); vec3 c=kara(T*(1.+.25*le))*(.3+.62*le)*g*g*g*g*1.7; return c*mix(.5,1.,smoothstep(.012,.035,ck)); }
// Bir kütlenin bükmesi. tip: 0 kaçtı, 1 küre, 2 ufuk
vec3 buk(vec3 d,vec3 m,out int tip){ float c=dot(d,m); vec3 n=d-c*m; float sn=length(n),th=atan(sn,c); n=sn>1e-7?n/sn:vec3(0.,1.,0.); tip=0;
  if(th>uK){ float b=tab(0,sqrt((th-uK)/(PI-uK))); return cos(b)*m+sin(b)*n; }
  if(uR<=0.){ tip=2; return vec3(0.); } tip=1; float f=tab(1,1.-sqrt(max(0.,1.-th/uK))); return -cos(f)*m+sin(f)*n; }
void main(){ vec2 q=(gl_FragCoord.xy*2.-uRes)/uRes.y*uTan; vec3 d=normalize(uKam*vec3(q,-1.)); int t0,t1; vec3 s=buk(d,uM[0],t0),c; float px=2.*uTan/uRes.y;
  if(uSay>1){ vec3 s1=buk(d,uM[1],t1); if(t0==0&&t1==0) s=normalize(s+s1-d); else if(t0==0){ t0=t1; s=s1; } }
  vec3 fx=dFdx(s),fy=dFdy(s); float e=t0==0?clamp(max(length(fx),length(fy)),px*.02,.5):px;
  if(t0==2) c=vec3(0.); else if(t0==1) c=yuzey(s,uM[0])*uSolgun; else { c=gok(s,e,fx,fy); for(int i=0;i<uSay;i++) c*=smoothstep(-.3,1.3,(acos(clamp(dot(d,uM[i]),-1.,1.))-uK)/px); }
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(h1(vec3(gl_FragCoord.xy,uT))-.5)/255.; cikti=vec4(c,1.); }`;
