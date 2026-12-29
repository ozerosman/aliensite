// SERBEST SAHNE (anlatımın son adımı): üç boyutlu akan uzay, ufuk ve tıklanan yerden çıkan ışık. Başka bir şey yok.
// Hesap akan-uzay.ts. Kimse tıklamadıysa sırayla dışarıdan, kıyıdan ve içeriden örnek ışık çıkıyor.
import * as THREE from 'three';
import { donguKur } from '../sim/dongu';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { ISIN, cakisKur, halka, type Cakis } from './akan-uzay';

const HIZ = 1.7, DIS = 26, TOZ = 9000, OMUR = 20;
const RENK = `vec3 renk(float f){ float s=clamp(log2(max(f,.02)),-4.,1.); vec3 a=mix(vec3(1.,.22,.08),vec3(1.,.62,.25),smoothstep(-3.2,-1.4,s)); a=mix(a,vec3(1.,.95,.82),smoothstep(-1.4,-.35,s)); return mix(a,vec3(.62,.82,1.),smoothstep(-.2,.7,s)); }
`;
const KABUK_V = `uniform vec3 uH[${ISIN + 1}]; uniform vec2 uE; attribute vec2 k; varying vec3 vP, vN; varying float vF, vR;
void main(){ int i=int(k.x+.5); vec3 h=uH[i], a=uH[max(i-1,0)], b=uH[min(i+1,${ISIN})]; vec3 X=vec3(uE.x,0.,uE.y), D=vec3(-uE.y,0.,uE.x)*cos(k.y)+vec3(0.,1.,0.)*sin(k.y), p=X*h.x+D*h.y; vec2 t=b.xy-a.xy; vN=normalMatrix*(i==0||i==${ISIN}?X:X*t.y-D*t.x);
 float ay=max(length(h.xy-a.xy),length(h.xy-b.xy)); vR=length(h.xy)*(1.-smoothstep(1.9,3.,ay)); /* deliği dolanıp dağılan ışınların arası boş */ vF=h.z; vec4 q=modelViewMatrix*vec4(p,1.); vP=q.xyz; gl_Position=projectionMatrix*q; }`;

export function kur(kok: HTMLElement): boolean {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!, etik = kok.querySelector<HTMLElement>('[data-etiket]')!, ufk = kok.querySelector<HTMLElement>('[data-ufuk]')!; let R: THREE.WebGLRenderer;
  try { R = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return false; }
  R.setClearColor(0, 0); const S = new THREE.Scene(), kam = new THREE.PerspectiveCamera(36, 1, 0.1, 300), uT = { value: 0 }, cop: { dispose(): void }[] = [];
  const mal = (v: string, f: string, u: Record<string, THREE.IUniform> = {}, o: THREE.ShaderMaterialParameters = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: { uT, ...u }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o }); cop.push(m); return m; };
  const ekle = <T extends THREE.Object3D>(o: T, sira: number) => { o.renderOrder = sira; o.frustumCulled = false; S.add(o); return o; }, geo = (g: THREE.BufferGeometry) => { cop.push(g); return g; };

  // Akan uzay: durgun başlayıp düşen noktalar. r^1.5 her birinde aynı hızla azalıyor. on: gözle delik arasında kalanlar soluk
  { let t = 11; const rs = () => (t = (t * 16807) % 2147483647) / 2147483647, a = new Float32Array(TOZ * 10);
    for (let i = 0; i < TOZ; i++) { const z = rs() * 2 - 1, f = rs() * 6.2832, s = Math.sqrt(1 - z * z), q = rs(); for (const u of [0, 1]) a.set([s * Math.cos(f), z, s * Math.sin(f), q, u], (i * 2 + u) * 5); }
    const g = geo(new THREE.BufferGeometry()), b = new THREE.InterleavedBuffer(a, 5); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('q', new THREE.InterleavedBufferAttribute(b, 2, 3));
    ekle(new THREE.LineSegments(g, mal(`uniform float uT; attribute vec2 q; varying vec4 c;
void main(){ float Q=${(DIS ** 1.5).toFixed(3)}, a=mod(q.x*Q-uT*2.12132,Q)+q.y*2.12132*.9, r=pow(a,.66667), b=sqrt(2./max(r,.05)); vec3 p=position*r;
 vec3 k=mix(vec3(.20,.36,.72),vec3(.72,.86,1.),smoothstep(.3,.95,b)); k=mix(k,vec3(1.,.45,.18),smoothstep(.97,1.06,b)); vec4 v=modelViewMatrix*vec4(p,1.); float on=smoothstep(3.2,6.,length(cross(v.xyz,normalize((modelViewMatrix*vec4(0.,0.,0.,1.)).xyz))));
 float s=(1.-q.y)*smoothstep(${DIS}.,${DIS - 8}.,r)*smoothstep(.15,.9,r)*(.35+.5*smoothstep(.3,1.,b))*(r<2.?.5:mix(.45,1.,on)); c=vec4(k*s,1.); gl_Position=projectionMatrix*v; }`, 'varying vec4 c; void main(){ gl_FragColor=c; }')), 1); }

  // Ufuk: içi görünsün diye saydam koyu küre
  ekle(new THREE.Mesh(geo(new THREE.SphereGeometry(2, 96, 64)), mal('varying vec3 n, e; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-q.xyz; gl_Position=projectionMatrix*q; }', 'varying vec3 n, e; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(e))),2.6); gl_FragColor=vec4(vec3(1.,.55,.24)*f*1.3,.80*(1.-f)+f); }', {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.FrontSide })), 2);

  // Işık küreleri
  const kg = geo(new THREE.BufferGeometry()); { const M = 96, v: number[] = [], ix: number[] = []; for (let i = 0; i <= ISIN; i++) for (let j = 0; j <= M; j++) v.push(i, (j / M) * 2 * Math.PI); for (let i = 0; i < ISIN; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; ix.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); } kg.setAttribute('k', new THREE.Float32BufferAttribute(v, 2)); kg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((v.length / 2) * 3), 3)); kg.setIndex(ix); }
  interface Isik { c: Cakis; h: Float32Array; o: THREE.Mesh; uA: { value: number }; kendi: boolean }
  const isiklar: Isik[] = [];
  const sil = (q: Isik) => { S.remove(q.o); const m = q.o.material as THREE.Material; m.dispose(); cop.splice(cop.indexOf(m), 1); isiklar.splice(isiklar.indexOf(q), 1); };
  function isikCikar(r: number, yon: [number, number], kendi: boolean) {
    const c = cakisKur(T, r, yon, T + OMUR), h = new Float32Array((ISIN + 1) * 3), uA = { value: 1 };
    const o = ekle(new THREE.Mesh(kg, mal(KABUK_V, RENK + 'varying vec3 vP, vN; varying float vF, vR; uniform float uA; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vP))),2.4); gl_FragColor=vec4(renk(vF)*(f*.95+.05)*uA*smoothstep(.12,.5,vR)*smoothstep(24.,13.,vR),1.); }', { uH: { value: h }, uE: { value: new THREE.Vector2(...yon) }, uA })), 3);
    isiklar.push({ c, h, o, uA, kendi });
  }

  let T = 0, az = 0.35, yk = 0.34, uz = 1, W = 1, H = 1, ciz = true, olcek = 1, dokundu = false, sonraki = 1, ornek = 0;
  const v3 = new THREE.Vector3(), ORNEK: [number, number][] = [[8, 0.3], [2.35, 0.1], [1.7, 0.2]];
  const koy = (e: HTMLElement, x: number, y: number, z: number) => { v3.set(x, y, z).project(kam); e.style.transform = `translate(${(((v3.x + 1) / 2) * W).toFixed(1)}px, ${(((1 - v3.y) / 2) * H).toFixed(1)}px)`; };
  const cumle = (r: number) => r > 2.6 ? 'dışarıdan: akıntı onu çekiyor ama kaçıyor' : r > 2.08 ? 'ufkun kıyısından: çoğu düşüyor, zar zor kurtulan var' : r > 1.95 ? 'tam ufuktan: dış ucu yerinde kalıyor' : 'ufkun içinden: hiçbir yanı çıkamıyor';

  // Boşluğu sürükle: dön. Tıkla: ışık çıkar. Tekerlek: yaklaş
  let son: [number, number] | null = null, yol = 0; const isin = new THREE.Raycaster(), duz = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  tuval.addEventListener('pointerdown', (e) => { if (e.button) return; son = [e.clientX, e.clientY]; yol = 0; tuval.setPointerCapture(e.pointerId); tuval.focus({ preventScroll: true }); });
  tuval.addEventListener('pointermove', (e) => { if (!son) return; const dx = e.clientX - son[0], dy = e.clientY - son[1]; son = [e.clientX, e.clientY]; yol += Math.hypot(dx, dy); if (yol < 5) return; az -= dx * 0.005; yk = Math.min(1.45, Math.max(0.06, yk + dy * 0.004)); ciz = true; });
  tuval.addEventListener('pointerup', (e) => { if (son && yol < 5) { const b = tuval.getBoundingClientRect(); isin.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / W) * 2 - 1, 1 - ((e.clientY - b.top) / H) * 2), kam); const p = isin.ray.intersectPlane(duz, v3); if (p) { const a = Math.hypot(p.x, p.z) || 1; if (a < 18) { dokundu = true; [...isiklar].forEach(sil); isikCikar(Math.max(0.9, a), [p.x / a, p.z / a], true); if (!animAcik()) T += 3; ciz = true; } } } son = null; });
  tuval.addEventListener('pointercancel', () => (son = null));
  tuval.addEventListener('wheel', (e) => { e.preventDefault(); uz = Math.min(1.8, Math.max(0.35, uz * Math.exp(e.deltaY * (e.deltaMode ? 0.03 : 0.001)))); ciz = true; }, { passive: false });
  tuval.addEventListener('keydown', (e) => { const a = ({ ArrowLeft: [0.08, 0], ArrowRight: [-0.08, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] } as Record<string, number[]>)[e.key]; if (a) { az += a[0]; yk = Math.min(1.45, Math.max(0.06, yk + a[1])); } else if (e.key === '+' || e.key === '-') uz = Math.min(1.8, Math.max(0.35, uz * (e.key === '+' ? 0.9 : 1.1))); else return; e.preventDefault(); ciz = true; });

  function boyut() { W = tuval.clientWidth || 1; H = tuval.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * olcek); R.setSize(W, H, false); kam.aspect = W / H; ciz = true; }
  const ro = new ResizeObserver(boyut); ro.observe(tuval); let top = 0, say = 0;
  function kare(dt: number) {
    if (animAcik() && dt > 0) { T += dt * HIZ; ciz = true; top += dt; if (++say === 40) { if (top / 40 > 0.027 && olcek > 0.55) { olcek *= 0.82; boyut(); } top = say = 0; } if (!dokundu && T > sonraki) { const [r, a] = ORNEK[ornek++ % 3]; [...isiklar].forEach(sil); isikCikar(r, [Math.cos(a), Math.sin(a)], false); sonraki = T + 11; } }
    if (!ciz || tuval.clientWidth === 0) return; ciz = false; uT.value = T;
    for (const q of [...isiklar]) { const yas = T - q.c.T0; if (yas > OMUR - 0.5) { sil(q); continue; } halka(q.c, T, q.h); q.uA.value = Math.min(1, 0.4 + yas) * (1 - THREE.MathUtils.smoothstep(yas, 9, OMUR - 1)); }
    const d = 27 * uz * Math.max(1, 1.3 / kam.aspect); kam.position.set(d * Math.cos(yk) * Math.sin(az), d * Math.sin(yk), d * Math.cos(yk) * Math.cos(az)); kam.lookAt(0, 0, 0); kam.updateProjectionMatrix(); kam.updateMatrixWorld(); R.render(S, kam);
    koy(ufk, 0, 0, 0); ufk.style.marginTop = `${((2.25 / d / Math.tan((18 * Math.PI) / 180)) * H) / 2}px`; const q = isiklar.at(-1); etik.hidden = !q; if (q) { const s = cumle(q.c.r0); if (etik.textContent !== s) etik.textContent = s; }
  }
  boyut(); if (!animAcik()) { isikCikar(8, [0.95, 0.3], false); T = 4; } kare(0);
  const dongu = donguKur({ eleman: tuval, adim: (dt) => kare(dt), otomatik: true }); ayarDegisince(() => { ciz = true; dongu.baslat(); });
  ayrilirkenYap(() => { ro.disconnect(); cop.forEach((c) => c.dispose()); R.dispose(); R.forceContextLoss(); });
  Object.assign(kok, { __au: () => ({ T, dokundu, olcek, isik: isiklar.map((q) => +q.c.r0.toFixed(2)), etiket: etik.textContent }) });
  return true;
}
