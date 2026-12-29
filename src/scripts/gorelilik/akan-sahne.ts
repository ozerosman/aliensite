// AKAN UZAY sahnesi: içeri akan uzay, sen, arkadaşın ve yolladığın ışık küreleri. "zaman" 0→1: küreler halkaya
// iner, yukarı doğru zaman ekseni açılır, halkalar ışık konilerine dönüşür. Hesap akan-uzay.ts, senin gözün inis-goz.ts.
import * as THREE from 'three';
import { donguKur } from '../sim/dongu';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { GUNES_TG_SN, M87_GUNES_KUTLESI } from './inis';
import { ARKADAS, CAKISLAR, DT, ISIN, RA, TAU_SON, TAU_UFUK, T_SON, akis, cakisKur, gorulen, halka, rTau, ulasma, type Cakis } from './akan-uzay';
import { gozKur } from './inis-goz';

const GUN = (GUNES_TG_SN * M87_GUNES_KUTLESI) / 86400, gun = (t: number) => `${(t * GUN).toFixed(1).replace('.', ',')} gün`;
const HIZ = 1.5, DIS = 30, TOZ = 13000, KY = 3, SIMDI = 4.5; // KY: geride kalan konilerin, SIMDI: önündeki koninin boyu (M)
const ORTAK = `uniform float uZ, uT; float yuk(float t){ return uZ*(t-uT); } // zaman ile uzaklık aynı ölçekte: ışık uzakta 45 derece
vec3 renk(float f){ float s=clamp(log2(max(f,.02)),-4.,1.); vec3 a=mix(vec3(1.,.13,.05),vec3(1.,.62,.25),smoothstep(-3.2,-1.4,s)); a=mix(a,vec3(1.,.95,.82),smoothstep(-1.4,-.35,s)); return mix(a,vec3(.55,.78,1.),smoothstep(-.2,.7,s)); }
`;
const KABUK_V = `${ORTAK} uniform vec3 uH[${ISIN + 1}]; uniform vec2 uE; attribute vec2 k; varying vec3 vP; varying float vF, vR;
void main(){ int i=int(k.x+.5); vec3 h=uH[i], a=uH[max(i-1,0)], b=uH[min(i+1,${ISIN})]; vec3 p=vec3(uE.x,0.,uE.y)*h.x+(vec3(-uE.y,0.,uE.x)*cos(k.y)+vec3(0.,1.-uZ,0.)*sin(k.y))*h.y; vR=length(h.xy); float ay=max(length(h.xy-a.xy),length(h.xy-b.xy)); vR*=1.-smoothstep(1.9,3.,ay); /* deliği dolanıp dağılan ışınların arası boş */ vF=h.z; vec4 q=modelViewMatrix*vec4(p,1.); vP=q.xyz; gl_Position=projectionMatrix*q; gl_PointSize=7.; }`;

export function kur(kok: HTMLElement): boolean {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const tuval = $<HTMLCanvasElement>('[data-tuval]'); let R: THREE.WebGLRenderer;
  try { R = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' }); } catch { return false; }
  R.setClearColor(0x03050b); const S = new THREE.Scene(), kam = new THREE.PerspectiveCamera(36, 1, 0.1, 300);
  const ort = { uZ: { value: 0 }, uT: { value: 0 } }, cop: { dispose(): void }[] = [];
  const mal = (v: string, f: string, u: Record<string, THREE.IUniform> = {}, o: THREE.ShaderMaterialParameters = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: ORTAK + f, uniforms: { ...ort, ...u }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o }); cop.push(m); return m; };
  const ekle = <T extends THREE.Object3D>(o: T, sira: number) => { o.renderOrder = sira; o.frustumCulled = false; S.add(o); return o; };
  const geo = (g: THREE.BufferGeometry) => { cop.push(g); return g; };

  // ——— Akan uzay: durgun başlayıp düşen noktalar. r^1.5 her birinde aynı hızla azalıyor
  { let t = 11; const rs = () => (t = (t * 16807) % 2147483647) / 2147483647, a = new Float32Array(TOZ * 10);
    for (let i = 0; i < TOZ; i++) { const z = rs() * 2 - 1, f = rs() * 6.2832, s = Math.sqrt(1 - z * z), q = rs(); for (const u of [0, 1]) a.set([s * Math.cos(f), z, s * Math.sin(f), q, u], (i * 2 + u) * 5); }
    const g = geo(new THREE.BufferGeometry()), b = new THREE.InterleavedBuffer(a, 5); g.setAttribute('d', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('q', new THREE.InterleavedBufferAttribute(b, 2, 3)); g.setDrawRange(0, TOZ * 2);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0));
    ekle(new THREE.LineSegments(g, mal(`${ORTAK} attribute vec3 d; attribute vec2 q; varying vec4 c;
void main(){ float Q=${(DIS ** 1.5).toFixed(3)}, a=mod(q.x*Q-uT*2.12132,Q)+q.y*2.12132*1.1, r=pow(a,.66667), b=sqrt(2./max(r,.05)); vec3 p=d; p.y*=1.-uZ; p=p*r;
 vec3 k=mix(vec3(.16,.30,.62),vec3(.62,.80,1.),smoothstep(.27,.95,b)); k=mix(k,vec3(1.,.42,.16),smoothstep(.97,1.06,b)); float s=(1.-q.y)*smoothstep(${DIS}.,${DIS - 6}.,r)*smoothstep(.1,.5,r)*(.28+.9*smoothstep(.3,1.,b))*(1.-.72*uZ); c=vec4(k*s,1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, 'varying vec4 c; void main(){ gl_FragColor=c; }')), 1); }

  // ——— Ufuk: küre, zamanla birlikte silindir. İçi görünsün diye saydam
  const UF = 'varying vec3 n, e; uniform float uA; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(e))),2.2); gl_FragColor=vec4(vec3(1.,.55,.22)*f*1.15,.62*(1.-f)+f)*uA; }';
  const UV = 'varying vec3 n, e; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-q.xyz; gl_Position=projectionMatrix*q; }';
  const kA = { value: 1 }, sA = { value: 0 }, sec: THREE.ShaderMaterialParameters = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.FrontSide };
  const kure = ekle(new THREE.Mesh(geo(new THREE.SphereGeometry(2, 64, 48)), mal(UV, UF, { uA: kA }, sec)), 2);
  const boru = ekle(new THREE.Mesh(geo(new THREE.CylinderGeometry(2, 2, 90, 72, 1, true)), mal(UV, UF, { uA: sA }, sec)), 2);
  const merkez = ekle(new THREE.Mesh(geo(new THREE.SphereGeometry(0.09, 12, 8)), new THREE.MeshBasicMaterial({ color: 0xff7a45, depthTest: false })), 6); cop.push(merkez.material);

  // ——— Dünya çizgileri (zaman ekseninde) ve düşüş yolu
  const cizgi = (n: number, f: (t: number) => [number, number], t0: number, t1: number, r: string, a: number) => { const v = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const t = t0 + ((t1 - t0) * i) / (n - 1), [x, z] = f(t); v.set([x, t, z], i * 3); } const g = geo(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    return ekle(new THREE.Line(g, mal(`${ORTAK} varying float g; void main(){ g=position.y; vec3 p=position; p.y=yuk(p.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, `varying float g; void main(){ gl_FragColor=vec4(${r}*(g<=uT?${a.toFixed(2)}:${(a * 0.22).toFixed(3)}),1.); }`)), 4); };
  cizgi(300, (t) => [rTau(t), 0], 0, TAU_SON - 0.001, 'vec3(.56,.82,1.)', 0.95); cizgi(2, () => [RA, 0], 0, T_SON, 'vec3(1.,.79,.53)', 0.9); cizgi(2, () => [0, 0], 0, T_SON, 'vec3(1.,.42,.2)', 0.9);

  // ——— Işık küreleri, halkaları ve konileri
  const kg = geo(new THREE.BufferGeometry()); { const M = 96, v: number[] = [], ix: number[] = []; for (let i = 0; i <= ISIN; i++) for (let j = 0; j <= M; j++) v.push(i, (j / M) * 2 * Math.PI); for (let i = 0; i < ISIN; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; ix.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); } kg.setAttribute('k', new THREE.Float32BufferAttribute(v, 2)); kg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((v.length / 2) * 3), 3)); kg.setIndex(ix); }
  const hg = geo(new THREE.BufferGeometry()); { const v: number[] = []; for (let i = 0; i <= ISIN; i++) v.push(i, 0); for (let i = ISIN - 1; i > 0; i--) v.push(i, Math.PI); hg.setAttribute('k', new THREE.Float32BufferAttribute(v, 2)); hg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((v.length / 2) * 3), 3)); }
  const ng = geo(new THREE.BufferGeometry()); ng.setAttribute('k', new THREE.Float32BufferAttribute([0, 0], 2)); ng.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  /** Bir çakışın ilk "boy" süresinde süpürdüğü yüzey: ışık konisi. hep: şu andan sonrası da görünür */
  function koniGeo(c: Cakis, boy: number) {
    const A = Math.min(c.n - 1, Math.round(boy / DT)), sat = A + 1, N = ISIN * 2, v = new Float32Array(sat * (N + 1) * 4), ix: number[] = [], [ex, ez] = c.yon;
    for (let s = 0; s < sat; s++) for (let i = 0; i <= N; i++) { const q = i <= ISIN ? i : N - i, j = (s * (ISIN + 1) + q) * 3, x = c.veri[j], y = c.veri[j + 1] * (i <= ISIN ? 1 : -1), a = s * (N + 1) + i; v.set([ex * x - ez * y, ez * x + ex * y, c.T0 + s * DT, c.veri[j + 2]], a * 4); if (s && i) { const b = a - N - 1; ix.push(a, a - 1, b, a - 1, b - 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('v', new THREE.BufferAttribute(v, 4)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((v.length / 4) * 3), 3)); g.setIndex(ix); return g;
  }
  function koniKur(c: Cakis, boy: number, par: number, hep: boolean) {
    return ekle(new THREE.Mesh(geo(koniGeo(c, boy)), mal(`${ORTAK} attribute vec4 v; varying vec3 vP; varying float t, f, r; void main(){ t=v.z; f=v.w; r=length(v.xy); vec4 q=modelViewMatrix*vec4(v.x,yuk(t),v.y,1.); vP=q.xyz; gl_Position=projectionMatrix*q; }`, `varying vec3 vP; varying float t, f, r; uniform float uA, uT0; void main(){ ${hep ? '' : 'if(t>uT) discard;'} if(uZ<.02) discard; vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); float k=pow(1.-abs(dot(n,normalize(vP))),1.5), y=t-uT0, c=${hep ? '1.+.9*smoothstep(.07,.0,abs(fract(y+.5)-.5))' : '1.'}; vec3 q=${hep ? 'mix(vec3(.56,.82,1.),renk(f),.35)' : 'renk(f)'}; gl_FragColor=vec4(q*(.14+.55*k)*c*uA*uZ*uZ*smoothstep(${boy.toFixed(1)},${(boy * 0.55).toFixed(2)},y)*smoothstep(.1,.35,r),1.); }`, { uA: { value: par }, uT0: { value: c.T0 } })), 4);
  }
  const simdi = koniKur(cakisKur(0, rTau(0), [1, 0], SIMDI), SIMDI, 1.15, true); let simdiT = 0;
  interface Isik { c: Cakis; h: Float32Array; o: THREE.Object3D[]; uA: { value: number }; koni: THREE.Mesh; kendi: boolean }
  const isiklar: Isik[] = [];
  function isikEkle(c: Cakis, kendi: boolean) {
    const h = new Float32Array((ISIN + 1) * 3), uA = { value: 1 }, u = { uH: { value: h }, uE: { value: new THREE.Vector2(...c.yon) }, uA };
    const o = [
      ekle(new THREE.Mesh(kg, mal(KABUK_V, 'varying vec3 vP; varying float vF, vR; uniform float uA; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); float f=pow(1.-abs(dot(n,normalize(vP))),2.6); gl_FragColor=vec4(renk(vF)*(f*.42+.022)*uA*(1.-.93*uZ)*smoothstep(.12,.5,vR)*smoothstep(27.,17.,vR),1.); }', u)), 3),
      ekle(new THREE.LineLoop(hg, mal(KABUK_V, 'varying float vF, vR; uniform float uA; void main(){ gl_FragColor=vec4(renk(vF)*uA*.85*smoothstep(.12,.4,vR)*smoothstep(29.,18.,vR),1.); }', u)), 5),
      ekle(new THREE.Points(ng, mal(KABUK_V.replace(/float ay=.*?;/, 'float ay=0.;'), 'varying float vF, vR; uniform float uA; void main(){ float d=length(gl_PointCoord-.5)*2.; if(vR>22.||vR<.12) discard; gl_FragColor=vec4(renk(vF)*exp(-d*d*3.)*1.6*min(1.,uA*1.6),1.); }', u)), 6),
    ];
    const koni = koniKur(c, KY, kendi ? 0.9 : 0.42, false);
    isiklar.push({ c, h, o, uA, koni, kendi });
  }
  for (const t of CAKISLAR) isikEkle(cakisKur(t, rTau(t)), false);
  const kendiSil = () => { for (let i = isiklar.length - 1; i >= 0; i--) if (isiklar[i].kendi) { const q = isiklar[i]; S.remove(...q.o, q.koni); isiklar.splice(i, 1); } };

  // ——— Durum
  let T = 0, zaman = 0, zamanH = 0, oynuyor = false, agir = false, az = 0.42, yk = 0.3, uz = 1, W = 1, H = 1, ciz = true, buyuk = false, gYaw = 0, gPitch = 0, elle = false, olcek = 1;
  const goz = gozKur($<HTMLCanvasElement>('[data-goz]')), gozK = $('[data-goz-kutu]'), sen = $('[data-sen]'), ark = $('[data-ark]'), cumle = $('[data-cumle]'), oyn = $('[data-oynat]'), cub = $('[data-cubuk]'), imlec = $('[data-imlec]'), ufY = $('[data-ufuk]'), zmD = $('[data-zaman]');
  const yy = (t: number) => zaman * (t - T), dizY = (t: number) => `${(t / T_SON) * 100}%`;
  kok.querySelectorAll<HTMLElement>('[data-an]').forEach((e) => { const t = e.dataset.an === 'ufuk' ? TAU_UFUK : TAU_SON; e.style.left = dizY(t); e.addEventListener('click', () => { oynat(false); git(t + (e.dataset.an === 'ufuk' ? 0 : -0.25)); }); });
  kok.querySelectorAll<HTMLElement>('[data-varis]').forEach((e, i) => { const t = CAKISLAR[i] + ulasma(rTau(CAKISLAR[i])); if (t < T_SON) e.style.left = dizY(t); else e.remove(); });

  function yuzCiz(c: HTMLCanvasElement, t: number, renk: string, sol = 1) {
    const w = 46, o = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d')!; if (c.width !== w * o) c.width = c.height = w * o; x.setTransform(o, 0, 0, o, 0, 0); x.clearRect(0, 0, w, w); x.globalAlpha = sol; x.fillStyle = 'rgba(2,5,12,.82)'; x.strokeStyle = renk; x.lineCap = 'round'; x.lineWidth = 1.7; x.beginPath(); x.arc(23, 23, 21, 0, 7); x.fill(); x.stroke();
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; x.beginPath(); x.moveTo(23 + Math.sin(a) * (i % 3 ? 18.5 : 16), 23 - Math.cos(a) * (i % 3 ? 18.5 : 16)); x.lineTo(23 + Math.sin(a) * 20, 23 - Math.cos(a) * 20); x.stroke(); }
    for (const [p, l, q] of [[12, 16, 1.8], [144, 10, 3]]) { const a = (t / p) * 2 * Math.PI; x.lineWidth = q; x.beginPath(); x.moveTo(23, 23); x.lineTo(23 + Math.sin(a) * l, 23 - Math.cos(a) * l); x.stroke(); }
  }
  const v3 = new THREE.Vector3(), ekran = (x: number, y: number, z: number): [number, number] => { v3.set(x, y, z).project(kam); return [((v3.x + 1) / 2) * W, ((1 - v3.y) / 2) * H]; };
  const koy = (e: HTMLElement, p: [number, number]) => { e.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`; };
  const metin = (e: HTMLElement, s: string) => { if (e.dataset.s !== s) { e.dataset.s = s; e.innerHTML = s; } };
  function yaz() {
    const r = Math.max(0.05, rTau(T)), bitti = T >= TAU_SON - 0.05, g = gorulen(T);
    const pS = ekran(r, yy(Math.min(T, TAU_SON)), 0), pA = ekran(RA, yy(T), 0); koy(sen, pS); ark.toggleAttribute('data-asagi', Math.abs(pA[0] - pS[0]) < 560 && Math.abs(pA[1] - pS[1]) < 60); sen.toggleAttribute('data-bitti', bitti); yuzCiz($<HTMLCanvasElement>('[data-sen-saat]'), Math.min(T, TAU_SON), '#8fd0ff');
    metin($('[data-sen-yaz]'), bitti ? `<b>${gun(TAU_SON)}</b> burada bittin` : `<b>${gun(T)}</b> akıntı ışık hızının %${Math.round(akis(r) * 100)} kadarı`);
    koy(ark, pA); yuzCiz($<HTMLCanvasElement>('[data-ark-saat]'), T * ARKADAS, '#ffc987'); const gc = $<HTMLCanvasElement>('[data-gor-saat]'), f = g === null ? 0 : (1 - akis(rTau(g))) / ARKADAS; gc.hidden = g === null;
    if (g !== null) yuzCiz(gc, g, f > 0.45 ? '#ffb066' : f > 0.2 ? '#ff6a35' : '#d2321a', 0.3 + 0.7 * Math.min(1, f / 0.45)); metin($('[data-ark-yaz]'), `<b>${gun(T * ARKADAS)}</b>${g === null ? ' ilk ışığını bekliyor' : ` senin saatini <b class="k">${gun(g)}</b> görüyor`}`);
    ark.toggleAttribute('data-cakti', CAKISLAR.some((t) => { const d = T - t - ulasma(rTau(t)); return d >= 0 && d < 0.7; }));
    koy(ufY, ekran(0, -2.2 * (1 - zaman) - 0.5, 0));
    metin(cumle, zaman > 0.5
      ? (T < 12 ? 'Yukarısı <b>gelecek</b>. Üstündeki koni, ışığın sınırı: ne yaparsan yap onun içinde kalıyorsun.' : T < TAU_UFUK - 0.3 ? 'İndikçe koni merkeze doğru <b>devriliyor</b>. Dışarı çıkan yollar azalıyor.' : T < TAU_UFUK + 0.12 ? 'Ufuk: koninin dış kenarı <b>dimdik</b>. Işık bile en fazla olduğu yerde kalabiliyor.' : T < TAU_SON ? 'Koninin <b>tamamı</b> merkeze bakıyor. Merkez artık yanında bir yer değil, önündeki zaman.' : 'Senin çizgin merkezde bitti. Arkadaşınınki yukarı devam ediyor, ışığın ona hâlâ varıyor.')
      : T < 8 ? 'Çizgiler, kendini boşluğa bırakmış noktalar. <b>Uzay onlarla birlikte içeri akıyor.</b>' : T < 19 ? 'Işık her yöne aynı hızla gidiyor ama akıntı onu içeri <b>sürüklüyor</b>. Yolladığın küreler ona aralıklı varıyor.' : T < TAU_UFUK - 0.25 ? 'Akış ışığa yetişiyor. Dışa giden kenar neredeyse <b>yerinde yüzüyor</b>.' : T < TAU_UFUK + 0.4 ? 'Ufuk: akış tam ışık hızında. Dışa yolladığın ışık <b>olduğu yerde kalıyor</b>.' : T < TAU_SON ? 'Akış ışıktan hızlı. Bu ışığın <b>her yanı</b> merkeze gidiyor.' : T < 48 ? 'Sen bittin, ama ufkun hemen dışında yolladığın ışık hâlâ akıntıya karşı yüzüyor.' : 'Arkadaşın seni hâlâ ufkun dışında görüyor. Saatin onda hiç <b>8,7 güne</b> gelmeyecek.');
    imlec.style.left = dizY(T); cub.setAttribute('aria-valuenow', T.toFixed(1)); cub.setAttribute('aria-valuetext', `Senin saatin ${gun(Math.min(T, TAU_SON))}`);
    gozK.hidden = bitti || !goz; if (goz && !bitti) { const el = goz && $('[data-goz]'), o = buyuk ? Math.min(devicePixelRatio || 1, 1.5) * olcek : 1.5, yw = elle ? gYaw : Math.PI * THREE.MathUtils.smoothstep(3.4 - r, 0, 1); goz.ciz(Math.max(0.22, r), T, yw, gPitch, Math.round(el.clientWidth * o), Math.round(el.clientHeight * o)); metin($('[data-goz-yaz]'), yw > 1.6 ? 'senin gözün, arkana bakıyor' : 'senin gözün'); }
  }
  function git(t: number) { T = Math.min(T_SON, Math.max(0, t)); if (T >= T_SON) oynat(false); ciz = true; }
  function oynat(v: boolean) { oynuyor = v && animAcik(); oyn.textContent = oynuyor ? 'Durdur' : T >= T_SON ? 'Baştan' : 'Oynat'; ciz = true; }
  const oynatBas = () => { if (T >= T_SON) { T = 0; kendiSil(); } oynat(!oynuyor); };
  oyn.addEventListener('click', oynatBas); $('[data-agir]').addEventListener('click', (e) => { agir = !agir; (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(agir)); });
  zmD.addEventListener('click', () => { zamanH = zamanH ? 0 : 1; if (!animAcik()) zaman = zamanH; zmD.textContent = zamanH ? 'Uzaya dön' : 'Zamanı yukarı aç'; ciz = true; });
  const gozAc = (v: boolean) => { buyuk = v; elle = false; gYaw = gPitch = 0; kok.toggleAttribute('data-goz-buyuk', v); $('[data-goz-kapat]').hidden = !v; ciz = true; };
  $('[data-goz-kapat]').addEventListener('click', () => gozAc(false));
  { let s: [number, number] | null = null, yol = 0; const c = $('[data-goz]');
    c.addEventListener('pointerdown', (e) => { s = [e.clientX, e.clientY]; yol = 0; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => { if (!s) return; const dx = e.clientX - s[0], dy = e.clientY - s[1]; s = [e.clientX, e.clientY]; yol += Math.hypot(dx, dy); if (yol < 4) return; if (!elle) { elle = true; gYaw = rTau(T) < 2 ? Math.PI : 0; } const k = 1.35 / c.clientHeight; gYaw -= dx * k; gPitch = Math.max(-1.3, Math.min(1.3, gPitch + dy * k)); ciz = true; });
    c.addEventListener('pointerup', () => { if (s && yol < 4 && !buyuk) gozAc(true); s = null; }); c.addEventListener('keydown', (e) => { if (e.key === 'Enter') gozAc(!buyuk); }); }

  // Boşluğu sürükle: dön. Tıkla: oradan ışık yolla. Tekerlek: yaklaş
  let son: [number, number] | null = null, yol = 0; const isin = new THREE.Raycaster(), duz = new THREE.Plane();
  tuval.addEventListener('pointerdown', (e) => { if (e.button) return; son = [e.clientX, e.clientY]; yol = 0; tuval.setPointerCapture(e.pointerId); tuval.focus({ preventScroll: true }); });
  tuval.addEventListener('pointermove', (e) => { if (!son) return; const dx = e.clientX - son[0], dy = e.clientY - son[1]; son = [e.clientX, e.clientY]; yol += Math.hypot(dx, dy); if (yol < 5) return; az -= dx * 0.005; yk = Math.min(1.45, Math.max(0.03, yk + dy * 0.004)); ciz = true; });
  tuval.addEventListener('pointerup', (e) => {
    if (son && yol < 5) { const b = tuval.getBoundingClientRect(); isin.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / W) * 2 - 1, 1 - ((e.clientY - b.top) / H) * 2), kam); duz.set(new THREE.Vector3(0, 1, 0), -yy(T)); const p = isin.ray.intersectPlane(duz, v3); if (p) { const a = Math.hypot(p.x, p.z) || 1, r = Math.max(0.9, a); if (r < 25 && T < T_SON - 1) { const k = isiklar.filter((q) => q.kendi); if (k.length > 5) { S.remove(...k[0].o, k[0].koni); isiklar.splice(isiklar.indexOf(k[0]), 1); } isikEkle(cakisKur(T, r, [p.x / a, p.z / a], Math.min(T_SON, T + 32)), true); $('[data-ipucu]').classList.add('git'); if (!oynuyor) oynat(true); ciz = true; } } }
    son = null; });
  tuval.addEventListener('pointercancel', () => (son = null));
  tuval.addEventListener('wheel', (e) => { e.preventDefault(); uz = Math.min(1.9, Math.max(0.22, uz * Math.exp(e.deltaY * (e.deltaMode ? 0.03 : 0.001)))); ciz = true; }, { passive: false });
  tuval.addEventListener('keydown', (e) => { const a = ({ ArrowLeft: [0.08, 0], ArrowRight: [-0.08, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] } as Record<string, number[]>)[e.key]; if (a) { e.preventDefault(); az += a[0]; yk = Math.min(1.45, Math.max(0.03, yk + a[1])); ciz = true; } else if (e.key === '+' || e.key === '-') { uz = Math.min(1.9, Math.max(0.22, uz * (e.key === '+' ? 0.9 : 1.1))); ciz = true; } });
  let tut = false, devam = false; const cubTan = (e: PointerEvent) => { const b = cub.getBoundingClientRect(); git(((e.clientX - b.left) / b.width) * T_SON); };
  cub.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('[data-an]')) return; e.preventDefault(); tut = true; devam = oynuyor; oynat(false); cub.setPointerCapture(e.pointerId); cub.focus({ preventScroll: true }); cubTan(e); });
  cub.addEventListener('pointermove', (e) => tut && cubTan(e)); for (const t of ['pointerup', 'pointercancel']) cub.addEventListener(t, () => { if (tut && devam) oynat(true); tut = false; });
  cub.addEventListener('keydown', (e) => { const k = { ArrowLeft: -0.25, ArrowRight: 0.25, PageDown: -3, PageUp: 3 }[e.key]; if (k) { e.preventDefault(); git(T + k); } });
  kok.addEventListener('keydown', (e) => { if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); oynatBas(); } if (e.key === 'Escape' && buyuk) gozAc(false); });

  function boyut() { W = tuval.clientWidth || 1; H = tuval.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * olcek); R.setSize(W, H, false); kam.aspect = W / H; ciz = true; }
  const ro = new ResizeObserver(boyut); ro.observe(tuval); let top = 0, say = 0;
  function kare(dt: number) {
    if (zaman !== zamanH) { zaman += Math.sign(zamanH - zaman) * Math.min(Math.abs(zamanH - zaman), animAcik() ? dt / 1.6 : 1); ciz = true; }
    if (oynuyor && dt > 0) { git(T + dt * HIZ * (agir ? 0.3 : 1)); top += dt; if (++say === 40) { if (top / 40 > 0.027 && olcek > 0.55) { olcek *= 0.82; boyut(); } top = say = 0; } }
    if (!ciz) return; ciz = false; const z = zaman * zaman * (3 - 2 * zaman); ort.uZ.value = z; ort.uT.value = T; const eski = zaman; zaman = z;
    for (const q of isiklar) { const v = halka(q.c, T, q.h), yas = T - q.c.T0; for (const o of q.o) o.visible = v; q.koni.visible = v && z > 0.01 && yas > 1.2; q.uA.value = (q.kendi ? 1.5 : 1) * Math.min(1, 0.35 + yas) * Math.max(0.28, 1 - yas / 34); }
    simdi.visible = z > 0.01 && T < TAU_SON - 0.1; if (simdi.visible && simdiT !== T) { simdiT = T; simdi.geometry.dispose(); simdi.geometry = koniGeo(cakisKur(T, rTau(T), [1, 0], T + SIMDI), SIMDI); (simdi.material as THREE.ShaderMaterial).uniforms.uT0.value = T; }
    kA.value = 1 - z; sA.value = z; kure.visible = z < 0.99; boru.visible = z > 0.01;
    const ya = z * (1 - THREE.MathUtils.smoothstep(rTau(T), 2, 8)) * (1 - THREE.MathUtils.smoothstep(T, TAU_SON - 0.2, TAU_SON + 3));
    const d = THREE.MathUtils.lerp(30, 33, z) * (1 - 0.5 * ya) * uz * Math.max(1, 1.55 / kam.aspect), hx = (THREE.MathUtils.lerp(8.5, 9, z) - 6 * ya) * Math.min(1, uz), hy = (THREE.MathUtils.lerp(-1.2, -1.6, z) + 1.4 * ya) * Math.min(1, uz), e = THREE.MathUtils.lerp(yk, yk * 0.75, z);
    kam.position.set(hx + d * Math.cos(e) * Math.sin(az), hy + d * Math.sin(e), d * Math.cos(e) * Math.cos(az)); kam.lookAt(hx, hy, 0); kam.updateProjectionMatrix(); kam.updateMatrixWorld(); R.render(S, kam); yaz(); zaman = eski;
  }
  boyut(); kare(0); oynat(true);
  const dongu = donguKur({ eleman: tuval, adim: (dt) => kare(dt), otomatik: true });
  ayarDegisince(() => { if (!animAcik()) oynat(false); ciz = true; dongu.baslat(); });
  ayrilirkenYap(() => { ro.disconnect(); goz?.birak(); simdi.geometry.dispose(); cop.forEach((c) => c.dispose()); R.dispose(); R.forceContextLoss(); });
  Object.assign(kok, { __au: () => ({ T, zaman, oynuyor, olcek, isik: isiklar.length, kendi: isiklar.filter((q) => q.kendi).map((q) => +q.c.r0.toFixed(2)), buyuk, az, yk, uz }) });
  return true;
}
