// GÖBEKLİTEPE, "BİR DİKİLİTAŞ DİK": tek bir arazide beş iş. Kes, çek, kaldır, ışıkla bul, zamanı bırak.
// Eksenler: x doğu, y kuzey, z yukarı (metre). Taş ocaktan (batı) halkaya (0,0) doğru, ayağı önde gelir.
// Çizim yalnız bir şey değişince yapılır; ekran dışında ve gizli sekmede durur.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';
import { rastgele } from './gokyuzu';
import { TAS, YUVA, KANAL, KISI_N, zeminler, cekmeKuvveti, kisiGerek, kaldirmaKuvveti, kanalHacmi, tIcinde, kabartmaGolgesi, olayBul, dolgu, yilYazi, YIL_BAS, YIL_SON } from './gobekli-is';
import { yuzler, yukseklikHaritasi, type Yuz } from './gobekli-kabartma';

const RAD = Math.PI / 180;
const tr = (n: number, k = 0) => n.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k });
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const yum = (a: number, b: number, x: number) => { const t = kis((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const kar = (a: number, b: number, t: number) => a + (b - a) * t;

const OCAK_X = -76; // taşın ayak ucu, ocakta
const UCURUM = -9; // uçurumun kenarı (y)
const YER = { kenar: UCURUM + TAS.bas / 2, orta: 2.2 };
type Yer = keyof typeof YER;
const YAMA = { x0: -84.5, x1: -73.5, y0: -11, y1: 5.5, a: 0.075 };
const D_R = 7, CEVRE = 11;

/**
 * Kaya ve toprak dokusu: gürültü bir kez hesaplanıp 64³'lük, kenarları birbirine uyan bir dokuya yazılır; ekran kartı her pikselde yalnız okur.
 * R: üç katlı gürültü, G: tek katlı. Birim başına bir hücre, 8 birimde bir tekrar.
 */
function gurultuDokusu(): THREE.Data3DTexture {
  const N = 64, v = new Uint8Array(N * N * N * 2), r = rastgele(12), kat = [8, 16, 32].map((h) => ({ h, t: Float32Array.from({ length: h ** 3 }, () => r()) })), ag = [0.55, 0.29, 0.16];
  const oku = ({ h, t }: { h: number; t: Float32Array }, x: number, y: number, z: number) => {
    const k = h / N, X = x * k, Y = y * k, Z = z * k, i = X | 0, j = Y | 0, l = Z | 0, y3 = (a: number) => a * a * (3 - 2 * a), f = y3(X - i), g = y3(Y - j), e = y3(Z - l), i2 = (i + 1) % h, j2 = ((j + 1) % h) * h, l2 = ((l + 1) % h) * h * h, j1 = j * h, l1 = l * h * h;
    const a = t[i + j1 + l1] * (1 - f) + t[i2 + j1 + l1] * f, b = t[i + j2 + l1] * (1 - f) + t[i2 + j2 + l1] * f, c = t[i + j1 + l2] * (1 - f) + t[i2 + j1 + l2] * f, d = t[i + j2 + l2] * (1 - f) + t[i2 + j2 + l2] * f;
    return (a * (1 - g) + b * g) * (1 - e) + (c * (1 - g) + d * g) * e;
  };
  for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = oku(kat[0], x, y, z); v[n++] = 255 * (ag[0] * a + ag[1] * oku(kat[1], x, y, z) + ag[2] * oku(kat[2], x, y, z)); v[n++] = 255 * a; }
  const d = new THREE.Data3DTexture(v, N, N, N); d.format = THREE.RGFormat; d.minFilter = d.magFilter = THREE.LinearFilter; d.wrapS = d.wrapT = d.wrapR = THREE.RepeatWrapping; d.unpackAlignment = 1; d.needsUpdate = true; return d;
}
let gDoku: THREE.Data3DTexture | null = null;
const GURULTU = `
uniform highp sampler3D gT;
float g3(vec3 x){return texture(gT,x*.125).g;}
float fb(vec3 p){return texture(gT,p*.125).r;}`;

function dokulu(m: THREE.MeshStandardMaterial, govde: string, yerel = false) {
  m.onBeforeCompile = (s) => {
    s.uniforms.gT = { value: (gDoku ??= gurultuDokusu()) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vD;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvD=${yerel ? 'position' : `(modelMatrix*${'instanceMatrix_'}vec4(position,1.)).xyz`};`.replace('instanceMatrix_', ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vD;${GURULTU}`).replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 p=vD;${govde}}`);
  };
  return m;
}
const KIREC = 'float n=fb(p*1.3),k=fb(p*7.);diffuseColor.rgb*=.74+.34*n+.16*k;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.,.93,.8),smoothstep(.3,.8,fb(p*.6+9.)));diffuseColor.rgb*=1.-.16*smoothstep(.6,.9,g3(p*31.));';

export function gobekliIsKur(kok: HTMLElement) {
  const q = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const qa = <T extends HTMLElement = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const kap = q('[data-sahne]');
  const yazi = (s: string, m: string) => { const e = q(s); if (e.textContent !== m) e.textContent = m; };

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; // gölge yalnız bir şey kıpırdayınca yeniden çizilir
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
  kap.prepend(renderer.domElement);
  const sahne = new THREE.Scene(); sahne.fog = new THREE.Fog(0xd9d6c4, 90, 420);
  const kamera = new THREE.PerspectiveCamera(42, 1, 0.1, 900); kamera.up.set(0, 0, 1);
  const kontrol = new OrbitControls(kamera, renderer.domElement);
  Object.assign(kontrol, { enableDamping: true, dampingFactor: 0.12, enablePan: false, minDistance: 2.5, maxDistance: 70, maxPolarAngle: 1.52, enableZoom: false });

  // ---- Gök ve ışık ----
  const gokU = { ust: { value: new THREE.Color('#6d9cc4') }, alt: { value: new THREE.Color('#e6dfc8') }, g: { value: new THREE.Vector3() }, isi: { value: 1 } };
  const gok = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: gokU, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform vec3 ust,alt,g;uniform float isi;void main(){vec3 d=normalize(v);float h=clamp(d.z,0.,1.);vec3 c=mix(alt,ust,pow(h,.5));float m=max(0.,dot(d,normalize(g)));c+=isi*vec3(1.,.8,.5)*(.25*pow(m,8.)+.9*smoothstep(.9994,.9998,m));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }));
  gok.frustumCulled = false; sahne.add(gok);
  const yarim = new THREE.HemisphereLight(0xcfe0f2, 0x8d7a55, 1.25); yarim.position.set(0, 0, 1); sahne.add(yarim);
  const gunes = new THREE.DirectionalLight(0xffe9c4, 3.1); gunes.castShadow = true; gunes.shadow.mapSize.set(1536, 1536); gunes.shadow.bias = -0.0006; gunes.shadow.normalBias = 0.03; sahne.add(gunes, gunes.target);
  const gYon = new THREE.Vector3();
  function gunesKoy(yon: number, yuk: number) { gYon.set(Math.sin(yon * RAD) * Math.cos(yuk * RAD), Math.cos(yon * RAD) * Math.cos(yuk * RAD), Math.sin(yuk * RAD)); gokU.g.value.copy(gYon); }
  function golgeOdak(h: THREE.Vector3, r: number) { gunes.target.position.copy(h); gunes.position.copy(h).addScaledVector(gYon, 90); const c = gunes.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 10; c.far = 190; c.updateProjectionMatrix(); }

  // ---- Arazi ----
  const rnd = rastgele(95);
  const tepe = (x: number, y: number) => { const r = Math.hypot(x + 30, y); return yum(95, 330, r) * (16 + 15 * Math.sin(x * 0.013 + 1) * Math.cos(y * 0.011) + 7 * Math.sin(x * 0.031 + y * 0.022)) - 5 * yum(60, 130, r); };
  const ucurum = (x: number, y: number) => -3.2 * yum(UCURUM + 0.02, UCURUM - 0.45, y) * yum(-56, -66, x) - 1.4 * yum(UCURUM - 1, UCURUM - 14, y) * yum(-50, -66, x);
  const dalga = (x: number, y: number) => 0.16 * Math.sin(x * 0.21 + y * 0.13) * Math.sin(y * 0.24 - 1) * yum(4, 14, Math.abs(y + 1)) * yum(9, 16, Math.hypot(x, y));
  const zem = (x: number, y: number) => tepe(x, y) + ucurum(x, y) + dalga(x, y);
  const yamada = (x: number, y: number, p = 0) => x > YAMA.x0 + p && x < YAMA.x1 - p && y > YAMA.y0 + p && y < YAMA.y1 - p;
  function araziGeo() {
    // İçeride 60 cm aralık, dışarı doğru büyüyen adımlar
    const eksen = (a: number, b: number, son: number) => { const o: number[] = []; for (let x = a; x <= b; x += 0.6) o.push(x); for (let x = b, d = 0.8; x < son; d *= 1.17) o.push((x += d)); for (let x = a, d = 0.8; x > -son; d *= 1.17) o.unshift((x -= d)); return o; };
    const ex = eksen(-92, 16, 400), ey = eksen(-20, 14, 380), nx = ex.length - 1, ny = ey.length - 1, k: number[] = [], ix: number[] = [], X = (i: number) => ex[i], Y = (j: number) => ey[j];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = X(i), y = Y(j); k.push(x, y, zem(x, y) - (yamada(x, y, 0.7) ? 5 : 0)); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1; ix.push(a, b, c, b, c + 1, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  // Bozkır: açık kaya, kuru ot, toprak yol. Ocak çevresi ve halka tabanı çıplak kireçtaşı.
  const ZEMINRENK = `vec2 y=p.xy;float n=fb(vec3(y*.12,1.)),k=fb(vec3(y*1.1,3.)),i=fb(vec3(y*6.,5.));
    vec3 kaya=vec3(.62,.54,.4)*(.5+.45*k+.45*i),ot=mix(vec3(.47,.43,.21),vec3(.34,.38,.17),smoothstep(.35,.62,n))*(.62+.45*k+.35*i),top=vec3(.55,.42,.27)*(.7+.35*k+.2*i);
    float ocak=smoothstep(17.,7.,length((y-vec2(-78.,-3.))*vec2(.8,1.))+6.*(k-.45)),yol=smoothstep(4.6,1.6,abs(y.y-(y.x<-58.?-2.:0.))+3.*(k-.4))*smoothstep(-80.,-70.,y.x)*smoothstep(3.,-3.,y.x),halka=smoothstep(8.6,7.9,length(y)+.8*(k-.45));
    vec3 c=mix(ot,kaya,smoothstep(.56,.68,fb(vec3(y*.35,8.))));c=mix(c,top,yol*.75);c=mix(c,kaya,max(ocak,halka));diffuseColor.rgb=c;`;
  const zeminMal = dokulu(new THREE.MeshStandardMaterial({ roughness: 1 }), ZEMINRENK);
  const arazi = new THREE.Mesh(araziGeo(), zeminMal); arazi.receiveShadow = true; sahne.add(arazi);

  const dH = Array.from({ length: 4096 }, () => rnd() - 0.5);
  /** İki boyutlu yumuşak gürültü, -0,5 ile 0,5 arası. */
  const dg = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = yum(0, 1, x - i), g = yum(0, 1, y - j), v = (a: number, b: number) => dH[(((a * 73) ^ (b * 179)) >>> 0) & 4095]; return kar(kar(v(i, j), v(i + 1, j), f), kar(v(i, j + 1), v(i + 1, j + 1), f), g); };
  // Ocak yaması: 6 cm aralıklı yükseklik alanı; kazıldıkça iner.
  const nx = Math.round((YAMA.x1 - YAMA.x0) / YAMA.a), ny = Math.round((YAMA.y1 - YAMA.y0) / YAMA.a);
  const yamaZ0 = new Float32Array((nx + 1) * (ny + 1)), kazi = new Float32Array(yamaZ0.length);
  const yamaGeo = new THREE.BufferGeometry();
  {
    const k = new Float32Array(yamaZ0.length * 3), ix: number[] = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = j * (nx + 1) + i, x = YAMA.x0 + i * YAMA.a, y = YAMA.y0 + j * YAMA.a; const kn = Math.min(x - YAMA.x0, YAMA.x1 - x, y - YAMA.y0, YAMA.y1 - y); const puruz = (0.03 * dg(x * 1.7, y * 1.7) + 0.014 * dg(x * 5, y * 5)) * yum(0, 1, kn); yamaZ0[a] = zem(x, y) + puruz + 0.015 * yum(0, 0.6, kn); k.set([x, y, yamaZ0[a]], a * 3); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; ix.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
    yamaGeo.setAttribute('position', new THREE.BufferAttribute(k, 3)); yamaGeo.setIndex(ix); yamaGeo.computeVertexNormals();
  }
  const yama = new THREE.Mesh(yamaGeo, dokulu(new THREE.MeshStandardMaterial({ roughness: 1 }), ZEMINRENK + 'float dr=smoothstep(-.03,-.2,p.z)*step(-9.01,p.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.81,.69)*(.7+.4*i),dr*.85);'));
  yama.castShadow = yama.receiveShadow = true; sahne.add(yama);
  /** Dünya (x,y) → taşın kendi (boy, en) koordinatı. */
  const tasUv = (x: number, y: number, yer: Yer): [number, number] => [OCAK_X - x, y - YER[yer]];
  function yamaYaz(bosluk: Yer | null) {
    const k = yamaGeo.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = j * (nx + 1) + i; let d = kazi[a]; if (bosluk) { const [u, v] = tasUv(YAMA.x0 + i * YAMA.a, YAMA.y0 + j * YAMA.a, bosluk); if (tIcinde(u, v, 0.01)) d = KANAL.derin + 0.03; } k.setZ(a, yamaZ0[a] > -0.2 ? yamaZ0[a] - d : yamaZ0[a]); }
    k.needsUpdate = true; yamaGeo.computeVertexNormals();
  }

  // Ot: yelpaze yapraklar, yol, ocak ve halka dışında
  {
    const y = new THREE.BufferGeometry(); const p: number[] = [];
    for (let i = 0; i < 5; i++) { const a = i * 1.3, e = 0.05 + 0.07 * rnd(), [cx, cy] = [Math.cos(a), Math.sin(a)]; p.push(-0.018 * cy, 0.018 * cx, 0, 0.018 * cy, -0.018 * cx, 0, cx * e * 1.6, cy * e * 1.6, 0.2 + 0.16 * rnd()); }
    y.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); y.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    const otMal = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }); // yaprağın iki yüzü de göğe bakıyormuş gibi aydınlanır
    otMal.onBeforeCompile = (h) => { h.fragmentShader = h.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    const N = 13000, m = new THREE.InstancedMesh(y, otMal, N), o = new THREE.Object3D(), r = new THREE.Color(); let n = 0;
    for (let d = 0; d < N * 5 && n < N; d++) {
      const x = -95 + 125 * rnd(), yy = -38 + 72 * rnd(); if (Math.hypot(x, yy) < 9.5 || Math.hypot((x + 78) * 0.8, yy + 3) < 13 || (Math.abs(yy) < 3.4 && x > -80 && x < 2)) continue;
      if (Math.sin(x * 0.35 + 2 * Math.sin(yy * 0.2)) * Math.sin(yy * 0.4) < -0.25 + 0.5 * (rnd() - 0.5)) continue;
      o.position.set(x, yy, zem(x, yy) - 0.02); o.rotation.z = rnd() * 6.3; o.scale.setScalar(0.5 + 0.8 * rnd()); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n++, r.setHSL(0.125 + 0.07 * rnd(), 0.4, 0.27 + 0.16 * rnd()));
    }
    m.count = n; m.receiveShadow = true; m.frustumCulled = false; sahne.add(m);
  }

  // ---- Taş ----
  const tasMal = () => dokulu(new THREE.MeshStandardMaterial({ color: 0xd8c9a6, roughness: 0.95 }), KIREC, true);
  function tGeo(o: { boy: number; govde: number; bas: number; basYuk: number; kalin: number }) {
    const b = o.boy - o.basYuk, s = new THREE.Shape(), r = 0.05;
    // (y, z) düzleminde T; x boyunca kalınlık
    s.moveTo(-o.govde / 2, 0); s.lineTo(o.govde / 2, 0); s.lineTo(o.govde / 2, b); s.lineTo(o.bas / 2, b + 0.06); s.lineTo(o.bas / 2, o.boy - r); s.lineTo(o.bas / 2 - r, o.boy); s.lineTo(-o.bas / 2 + r, o.boy); s.lineTo(-o.bas / 2, o.boy - r); s.lineTo(-o.bas / 2, b + 0.06); s.lineTo(-o.govde / 2, b); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: o.kalin - 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, bevelOffset: -0.025, steps: 1 });
    // şekil x→y, şekil y→z, derinlik→x
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0.025, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)); g.computeVertexNormals(); return g;
  }
  const tas = new THREE.Group(); const tasGovde = new THREE.Mesh(tGeo(TAS), tasMal()); tasGovde.castShadow = tasGovde.receiveShadow = true; tas.add(tasGovde); sahne.add(tas);
  // Kızak: iki kütük ve çapraz bağlar (varsayım)
  const ahsap = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 1 });
  const kizak = new THREE.Group(); { const u = new THREE.CylinderGeometry(0.11, 0.13, 6, 10).rotateZ(Math.PI / 2), c = new THREE.CylinderGeometry(0.07, 0.07, 1.7, 8); for (const y of [-0.42, 0.42]) { const m = new THREE.Mesh(u, ahsap); m.position.set(-2.8, y, 0.12); m.castShadow = true; kizak.add(m); } for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(c, ahsap); m.position.set(-0.4 - i * 1.15, 0, 0.27); m.castShadow = true; kizak.add(m); } } sahne.add(kizak);
  /** Taşı koyar: ayak kenarı (x, y, z), yerle açısı (derece), sapma (radyan). */
  function tasKoy(x: number, y: number, z: number, aci: number, sapma = 0) { tas.position.set(x, y, z); tas.rotation.set(0, 0, 0); tas.rotateZ(sapma); tas.rotateY(-(90 - aci) * RAD); tas.updateMatrixWorld(); }

  // ---- Kabartmalar ----
  const kabU: { yon: { value: THREE.Vector3 }; gercek: { value: number } }[] = [];
  const KAB_H = 0.015; // kabartma yüksekliği (m), varsayım
  function kabartmaYuz(y: Yuz, px: number): THREE.Mesh {
    const h = yukseklikHaritasi(y, px); const t = new THREE.CanvasTexture(h); t.anisotropy = 8;
    const u = { yon: { value: new THREE.Vector3(0, 0, 1) }, gercek: { value: 0 } }; kabU.push(u);
    const m = new THREE.MeshStandardMaterial({ color: 0xd8c9a6, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    // Işık yönü yüzün kendi eksenlerinde: x sağ, y yukarı, z dışarı. Gölge, yükseklik haritasında ışığa doğru yürünerek bulunur.
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { gT: { value: (gDoku ??= gurultuDokusu()) }, hrt: { value: t }, boyut: { value: new THREE.Vector2(y.en, y.boy) }, yon: u.yon, gercek: u.gercek });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vK;varying vec3 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=uv;vD=vec3(position.xy,.5);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vK;varying vec3 vD;uniform sampler2D hrt;uniform vec2 boyut;uniform vec3 yon;uniform float gercek;${GURULTU}
        float yk(vec2 m){return ${KAB_H.toFixed(3)}*texture2D(hrt,m/boyut).r+.0022*fb(vec3(m*9.,2.))+.001*g3(vec3(m*40.,4.));}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 p=vD;${KIREC}}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec2 m=vK*boyut;float e=.006;float h0=yk(m);vec3 n=normalize(vec3(h0-yk(m+vec2(e,0.)),h0-yk(m+vec2(0.,e)),e));
          vec3 L=normalize(yon);float gl=1.;
          if(L.z>.01){vec2 a=L.xy/L.z;for(int i=1;i<=28;i++){float hz=.02*float(i)/28.;float f=yk(m+a*hz)-(h0+hz);gl=min(gl,1.-smoothstep(0.,.003,f));}}
          float d=max(0.,dot(n,L)),duz=max(.02,L.z);reflectedLight.directDiffuse*=mix(1.,gl*d/duz,gercek); }`);
    };
    const g = new THREE.PlaneGeometry(y.en, y.boy); const ag = new THREE.Mesh(g, m); ag.userData.yuz = y; ag.receiveShadow = true; return ag;
  }
  // 18'in batı yüzü (yerel x=0, dışarısı -x; bakanın sağı güney) ve dar güney yüzü (y = -en/2)
  const yuzB = kabartmaYuz(yuzler.bati, 5); yuzB.rotation.set(Math.PI / 2, -Math.PI / 2, 0, 'XYZ'); yuzB.position.set(-0.004, 0, TAS.boy / 2);
  const yuzO = kabartmaYuz(yuzler.on, 8); yuzO.rotation.set(Math.PI / 2, 0, 0); yuzO.position.set(TAS.kalin / 2, -TAS.govde / 2 - 0.004, TAS.boy / 2);
  // Batı yüzü düzlemi T'nin dışına taşar: gövdenin iki yanını kırp
  const kirp = (ag: THREE.Mesh, en: number, boy: number, govde: number, basYuk: number) => { const g = ag.geometry as THREE.PlaneGeometry; const s = new THREE.Shape(); const b = boy / 2, t = b - basYuk; s.moveTo(-govde / 2, -b); s.lineTo(govde / 2, -b); s.lineTo(govde / 2, t); s.lineTo(en / 2, t + 0.06); s.lineTo(en / 2, b); s.lineTo(-en / 2, b); s.lineTo(-en / 2, t + 0.06); s.lineTo(-govde / 2, t); s.closePath(); const y = new THREE.ShapeGeometry(s); const p = y.attributes.position, uv = y.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / en + 0.5, p.getY(i) / boy + 0.5); g.dispose(); ag.geometry = y; };
  kirp(yuzB, 2.18, 5.48, 1.21, 1.2); tas.add(yuzB, yuzO);
  const T43 = { boy: 3.4, govde: 0.9, bas: 1.6, basYuk: 0.8, kalin: 0.42 };
  const tas43 = new THREE.Group(); { const m = new THREE.Mesh(tGeo(T43), tasMal()); m.castShadow = m.receiveShadow = true; const y = kabartmaYuz(yuzler.akbaba, 6); y.rotation.set(Math.PI / 2, -Math.PI / 2, 0); y.position.set(-0.004, 0, 1.7); kirp(y, 1.58, 3.38, 0.86, 0.8); tas43.add(m, y); tas43.position.set(-5.3, 4.6, 0); tas43.rotation.z = -40 * RAD; } sahne.add(tas43);
  const yuzAg: Record<Yuz['id'], THREE.Mesh> = { bati: yuzB, on: yuzO, akbaba: tas43.children[1] as THREE.Mesh };

  // ---- Halka: taban, yuva, duvar, çevre taşları, ikinci orta taş ----
  const kaide = new THREE.Group(); { const m = dokulu(new THREE.MeshStandardMaterial({ color: 0xc4b48f, roughness: 0.95 }), KIREC); const k = (x: number, y: number, a: number, b: number) => { const g = new THREE.Mesh(new THREE.BoxGeometry(a, b, YUVA), m); g.position.set(x, y, YUVA / 2 + 0.03); g.castShadow = g.receiveShadow = true; kaide.add(g); }; for (const cx of [0.25, -3.35]) { k(cx - 0.47, 0, 0.4, 2.1); k(cx + 0.47, 0, 0.4, 2.1); k(cx, 0.85, 0.54, 0.4); k(cx, -0.85, 0.54, 0.4); } } sahne.add(kaide);
  const halka = new THREE.Group(); sahne.add(halka);
  {
    const g = tGeo({ boy: 3.5, govde: 0.85, bas: 1.45, basYuk: 0.8, kalin: 0.4 });
    for (let i = 0; i < CEVRE; i++) { const a = (i + 0.5) * 2 * Math.PI / CEVRE; const m = new THREE.Mesh(g, tasMal()); m.position.set(D_R * Math.cos(a), D_R * Math.sin(a), 0); m.rotation.z = a + Math.PI / 2; m.castShadow = m.receiveShadow = true; m.userData.sira = i; halka.add(m); }
    const p = new THREE.Mesh(tGeo(TAS), tasMal()); p.position.set(-3.6, 0, 0.03); p.castShadow = p.receiveShadow = true; p.userData.sira = -1; halka.add(p);
    // Duvar: yığma taş. Kuzey-doğuda bir geçit bırakılır.
    const tk = new THREE.IcosahedronGeometry(0.5, 1); { const p = tk.attributes.position; for (let i = 0; i < p.count; i++) { const b = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.sign(v) * Math.pow(Math.abs(v) * 2, 0.45) * 0.42); p.setXYZ(i, b[0], b[1], b[2]); } tk.computeVertexNormals(); }
    const N = 1500, w = new THREE.InstancedMesh(tk, dokulu(new THREE.MeshStandardMaterial({ color: 0xc9b98f, roughness: 1 }), 'diffuseColor.rgb*=.8+.4*fb(p*5.);', true), N), o = new THREE.Object3D(), r = new THREE.Color(); let n = 0;
    for (let k = 0; k < 9; k++) for (let i = 0; i < 82; i++) for (const s of [0, 1]) { const a = (i + 0.5 * (k % 2) + 0.2 * rnd()) * 2 * Math.PI / 82; if (n >= N) continue; const R = D_R + 0.25 + 0.36 * s; o.position.set(R * Math.cos(a), R * Math.sin(a), 0.1 + k * 0.2); o.rotation.set((rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.12, a + (rnd() - 0.5) * 0.16); o.scale.set(0.45 + 0.1 * rnd(), 0.5 + 0.28 * rnd(), 0.2 + 0.05 * rnd()); o.updateMatrix(); w.setMatrixAt(n, o.matrix); w.setColorAt(n++, r.setHSL(0.1, 0.1 + 0.1 * rnd(), 0.6 + 0.25 * rnd())); }
    w.count = n; w.castShadow = w.receiveShadow = true; w.userData.sira = -2; halka.add(w);
  }

  // ---- Taş altına yığılan dolgu ----
  const YIGIN = 420, yigin = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), dokulu(new THREE.MeshStandardMaterial({ color: 0xbfae88, roughness: 1 }), 'diffuseColor.rgb*=.75+.5*fb(p*4.);', true), YIGIN); yigin.castShadow = yigin.receiveShadow = true; yigin.frustumCulled = false; sahne.add(yigin);
  const yRast = Array.from({ length: YIGIN }, () => [rnd(), rnd(), rnd(), rnd(), rnd()]);
  function yiginYaz(aci: number) {
    // Yatan taşın altındaki kama: taşın alt yüzüne kadar dolu
    const o = new THREE.Object3D(); let n = 0; const s = Math.sin(aci * RAD), c = Math.cos(aci * RAD);
    if (aci > 0.5) for (const [a, b, d, e, f] of yRast) { const u = 1.1 + 4.1 * Math.sqrt(a), x = -u * c, ust = u * s - 0.12; if (ust < 0.08) continue; const z = ust * Math.pow(d, 0.55); const w = 0.75 + (ust - z) * 0.7; const b2 = 0.24 + 0.24 * e; o.position.set(x + (f - 0.5) * 0.5 - (ust - z) * 0.25 * f, (b * 2 - 1) * w, Math.max(0.08, z - b2 * 0.3)); o.rotation.set(a * 9, b * 9, d * 9); o.scale.set(b2 * 1.3, b2 * 1.1, b2 * 0.8); o.updateMatrix(); yigin.setMatrixAt(n++, o.matrix); }
    yigin.count = n; yigin.instanceMatrix.needsUpdate = true;
  }

  // ---- İnsanlar ----
  const KISI = 210; const parca: { m: THREE.InstancedMesh; k: string }[] = [];
  {
    const ten = new THREE.MeshStandardMaterial({ roughness: 0.85 }), deri = new THREE.MeshStandardMaterial({ roughness: 1 });
    const kap1 = (r: number, l: number, ust = false) => new THREE.CapsuleGeometry(r, l, 4, 9).rotateX(Math.PI / 2).translate(0, 0, ust ? 0 : -l / 2);
    const ek = (k: string, g: THREE.BufferGeometry, mal: THREE.Material) => { const m = new THREE.InstancedMesh(g, mal, KISI); m.castShadow = true; m.frustumCulled = false; m.count = 0; sahne.add(m); parca.push({ m, k }); };
    const gv = new THREE.CylinderGeometry(0.19, 0.145, 0.5, 12).rotateX(Math.PI / 2).scale(0.68, 1, 1).translate(0, 0, 0.27);
    ek('govde', gv, ten); ek('omuz', new THREE.SphereGeometry(0.19, 12, 8).scale(0.66, 1.05, 0.5).translate(0, 0, 0.5), ten);
    ek('etek', new THREE.CylinderGeometry(0.16, 0.215, 0.42, 12).rotateX(Math.PI / 2).scale(0.82, 1, 1).translate(0, 0, -0.13), deri);
    ek('bas', new THREE.SphereGeometry(0.105, 14, 10).scale(1, 0.86, 1.18).translate(0.015, 0, 0.72), ten); ek('sac', new THREE.SphereGeometry(0.115, 12, 8).scale(1, 0.92, 1.02).translate(-0.028, 0, 0.765), deri);
    for (const y of ['L', 'R']) { ek('bacak' + y, kap1(0.066, 0.36), ten); ek('baldir' + y, kap1(0.05, 0.38), ten); ek('kol' + y, kap1(0.046, 0.25), ten); ek('onkol' + y, kap1(0.038, 0.25), ten); }
    const r = new THREE.Color(); for (const { m, k } of parca) for (let i = 0; i < KISI; i++) { const a = Math.sin(i * 12.9 + 1) * 0.5 + 0.5, b = Math.sin(i * 7.7) * 0.5 + 0.5; m.setColorAt(i, k === 'sac' ? r.setHSL(0.07, 0.3, 0.07 + 0.05 * a) : k === 'etek' ? r.setHSL(0.07 + 0.03 * b, 0.35, 0.22 + 0.2 * a) : r.setHSL(0.062, 0.42, 0.3 + 0.13 * a)); }
  }
  type Poz = { x: number; y: number; yon: number; egim: number; adim: number; kol: number; dirsek?: number; comel?: number };
  let kisiler: Poz[] = [];
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mC = new THREE.Matrix4(), eu = new THREE.Euler();
  const don = (x: number, y: number, z: number, ry: number) => mC.makeRotationFromEuler(eu.set(0, ry, 0)).setPosition(x, y, z);
  function kisiYaz() {
    const P = Object.fromEntries(parca.map((p) => [p.k, p.m])) as Record<string, THREE.InstancedMesh>;
    kisiler.forEach((k, i) => {
      const c = k.comel ?? 0, bs = Math.sin(k.adim), boy = 0.94 + 0.1 * (Math.sin(i * 5.3) * 0.5 + 0.5), kalca = kar(0.86, 0.42, c) - 0.02 * Math.abs(bs);
      mA.makeRotationFromEuler(eu.set(0, 0, k.yon)).setPosition(k.x, k.y, zemUst(k.x, k.y)); mA.multiply(mB.makeScale(boy, boy, boy));
      const kal = mA.clone().multiply(don(0, 0, kalca, k.egim));
      for (const a of ['govde', 'omuz', 'etek', 'bas', 'sac']) P[a].setMatrixAt(i, a === 'etek' && c ? kal.clone().multiply(mB.makeScale(1, 1, 0.45)) : kal);
      for (const [y, s] of [['L', 1], ['R', -1]] as const) {
        const sal = bs * s, uy = kar(-0.42 * sal, -1.75, c), diz = kar(0.12 + 0.5 * Math.max(0, -sal), 2.2, c);
        const b = mA.clone().multiply(don(0, 0.085 * s, kalca, uy + (1 - c) * k.egim * 0.55)); P['bacak' + y].setMatrixAt(i, b);
        P['baldir' + y].setMatrixAt(i, b.clone().multiply(don(0, 0, -0.4, diz)));
        const kl = kal.clone().multiply(don(0, 0.215 * s, 0.5, -k.kol - (s > 0 ? 0.12 : 0))); P['kol' + y].setMatrixAt(i, kl);
        P['onkol' + y].setMatrixAt(i, kl.clone().multiply(don(0, 0, -0.28, -(k.dirsek ?? 0.35))));
      }
    });
    for (const { m } of parca) { m.count = kisiler.length; m.instanceMatrix.needsUpdate = true; }
  }
  const zemUst = (x: number, y: number) => (zem(x, y));

  // ---- Halatlar ----
  const halatMal = new THREE.MeshStandardMaterial({ color: 0x8a6b3f, roughness: 1 }), halatlar = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6).rotateX(Math.PI / 2), halatMal); m.castShadow = true; m.visible = false; sahne.add(m); return m; });
  const halat = (i: number, a: THREE.Vector3, b: THREE.Vector3) => { const m = halatlar[i]; m.visible = true; m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.z = a.distanceTo(b); m.up.set(0, 0, 1); m.lookAt(b); };

  // ---- Höyük: zamanla dolan toprak ----
  const hoyukGeo = new THREE.BufferGeometry(); const HN = 90, HR = 26;
  { const k: number[] = [], ix: number[] = []; for (let j = 0; j <= HN; j++) for (let i = 0; i <= HN; i++) k.push((i / HN * 2 - 1) * HR, (j / HN * 2 - 1) * HR, 0); for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const a = j * (HN + 1) + i; ix.push(a, a + 1, a + HN + 1, a + 1, a + HN + 2, a + HN + 1); } hoyukGeo.setAttribute('position', new THREE.Float32BufferAttribute(k, 3)); hoyukGeo.setIndex(ix); }
  const hoyukU = { ot: { value: 0 } };
  const hoyukMal = new THREE.MeshStandardMaterial({ roughness: 1 }); dokulu(hoyukMal, 'float k=fb(p*1.4),i=fb(p*7.);vec3 m=vec3(.66,.56,.4)*(.6+.4*k+.4*i),o=mix(vec3(.47,.43,.21),vec3(.35,.38,.17),smoothstep(.35,.62,fb(p*.3)))*(.6+.45*k+.35*i);diffuseColor.rgb=mix(m,o,ot*smoothstep(.2,.5,k+.25*ot));');
  { const eski = hoyukMal.onBeforeCompile; hoyukMal.onBeforeCompile = (s, r) => { eski(s, r); s.uniforms.ot = hoyukU.ot; s.fragmentShader = s.fragmentShader.replace('varying vec3 vD;', 'varying vec3 vD;uniform float ot;'); }; }
  const hoyuk = new THREE.Mesh(hoyukGeo, hoyukMal); hoyuk.castShadow = hoyuk.receiveShadow = true; sahne.add(hoyuk);
  function hoyukYaz(yil: number) {
    const d = dolgu(yil), p = hoyukGeo.attributes.position as THREE.BufferAttribute, kazida = yil >= 1995; hoyuk.visible = yil > -9200;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), pr = 0.22 * Math.sin(x * 0.9 + 1.7 * Math.sin(y * 0.6)) * Math.sin(y * 0.8), dis = 6.3 * (1 - yum(8, HR - 1, r));
      const tam = dis + pr * yum(HR, 12, r);
      let z: number;
      if (kazida) { const ic = yum(D_R + 0.2, D_R + 2.6, r); z = kar(kar(-0.3, tam, d), tam, ic); }
      else z = Math.min(tam, kar(-0.5, 6.6, d) + pr + 0.5 * yum(3, 9, r) * d);
      p.setZ(i, z + zem(x, y) * 0.6 * yum(12, HR, r) - 0.12 * yum(HR - 3, HR, r) - (z < 0.02 ? 0.3 : 0));
    }
    p.needsUpdate = true; hoyukGeo.computeVertexNormals(); hoyukU.ot.value = kazida ? 0.75 : yum(-8300, -7600, yil);
  }

  // ---- Durum ----
  let is = 1, yer: Yer | null = null, vurulan = 0, kaziBitti = false, kisi = 60, zm = 1, yol = 0, cekiyor = false, hizG = 0, aci = 0, tasAlti = 0, kalkiyor = false, dikildi = false, yuz: Yuz['id'] = 'bati', isikAci = 0, isikYuk = 0, yil = YIL_BAS, oynuyor = false, bitenIs = 0;
  const bulunan = new Set<string>();
  const toplamHacim = { kenar: kanalHacmi(true), orta: kanalHacmi(false) };

  // Taslak çizgiler: iki aday yer
  const taslak: Record<Yer, THREE.Line> = {} as never;
  for (const y of ['kenar', 'orta'] as Yer[]) {
    const b = TAS.boy - TAS.basYuk, n: [number, number][] = [[0, -TAS.govde / 2], [0, TAS.govde / 2], [b, TAS.govde / 2], [b, TAS.bas / 2], [TAS.boy, TAS.bas / 2], [TAS.boy, -TAS.bas / 2], [b, -TAS.bas / 2], [b, -TAS.govde / 2], [0, -TAS.govde / 2]];
    const g = new THREE.Shape(n.map(([u, v]) => new THREE.Vector2(OCAK_X - u, YER[y] + v))), dis: number[] = [];
    n.forEach(([u, v]) => dis.push(OCAK_X - u, YER[y] + v, 0.045)); const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dis, 3)), new THREE.LineBasicMaterial({ color: 0x3a1d10 }));
    const yz = new THREE.Mesh(new THREE.ShapeGeometry(g), new THREE.MeshBasicMaterial({ color: 0xb4532a, transparent: true, opacity: 0.32, depthWrite: false })); yz.position.z = 0.05; yz.userData.yer = y; l.add(yz); taslak[y] = l; sahne.add(l);
  }

  // ---- Kamera ----
  let kt: { t: number; s: number; p0: THREE.Vector3; h0: THREE.Vector3; p1: THREE.Vector3; h1: THREE.Vector3 } | null = null;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  function kameraGit(p: THREE.Vector3, h: THREE.Vector3, s = 1.8) { if (!animAcik()) { kamera.position.copy(p); kontrol.target.copy(h); kt = null; } else kt = { t: 0, s, p0: kamera.position.clone(), h0: kontrol.target.clone(), p1: p, h1: h }; iste(); }
  const gorus: Record<number, () => [THREE.Vector3, THREE.Vector3]> = {
    1: () => (yer ? [V(OCAK_X - 2.7, YER[yer] - 6.4, 6.2), V(OCAK_X - 2.75, YER[yer] + 0.2, 0)] : [V(OCAK_X + 3.5, -20, 11.5), V(OCAK_X - 2.6, -3.4, 0)]),
    2: () => { const [x, y] = tasYol(yol); return [V(x + 4, y - 17, 6.5), V(x + 7, y, 0.6)]; },
    3: () => [V(2, -15.5, 4.6), V(1.6, 0, 2.2)],
    4: () => (yuz === 'bati' ? [V(-8.7, 1.5, 2.6), V(0, 1.4, 2.45)] : yuz === 'on' ? [V(-0.75, -5.4, 2.1), V(-0.75, 0, 1.9)] : (() => { const n = V(-Math.cos(-40 * RAD), -Math.sin(-40 * RAD), 0); const m = V(-5.3 + n.y * 0.95, 4.6 - n.x * 0.95, 1.5); return [m.clone().addScaledVector(n, 5.6), m]; })()),
    5: () => [V(-15, -21, 12.5), V(0, 0, 1.6)],
  };
  const tasYol = (s: number): [number, number, number] => { const y0 = Math.max(-4.4, YER[yer ?? 'kenar']), x = kar(OCAK_X, 0, s), y = y0 * (1 - yum(0.02, 0.42, s)), x2 = kar(OCAK_X, 0, Math.min(1, s + 0.01)), y2 = y0 * (1 - yum(0.02, 0.42, Math.min(1, s + 0.01))); return [x, y, s >= 1 ? 0 : Math.atan2(y2 - y, x2 - x)]; };

  // ---- Ekipler ----
  const sira = (i: number) => ({ halat: i % 4, yan: Math.floor(i / 4) % 2 ? 1 : -1, geri: Math.floor(i / 8) });
  function ekipCek(faz: number, asilma: number) {
    const [x, y, sp] = tasYol(yol), c = Math.cos(sp), s = Math.sin(sp); kisiler = [];
    const uz = 3.2 + Math.ceil(kisi / 8) * 1.05;
    for (let i = 0; i < kisi; i++) { const k = sira(i), hy = (k.halat - 1.5) * 1.5, d = 3.2 + k.geri * 1.05 + (k.yan > 0 ? 0.35 : 0), yy = hy + k.yan * 0.27; let wx = x + c * d - s * yy, wy = y + s * d + c * yy; if (d > 6 && yol < 0.35) wy = kar(wy, wy * 0.85, 0.5); kisiler.push({ x: wx, y: wy, yon: sp, egim: 0.18 + 0.4 * asilma, adim: cekiyor ? faz + i * 1.7 : i % 2 ? 0.6 : -0.6, kol: -0.75, dirsek: 0.5 }); }
    for (let j = 0; j < 4; j++) { const hy = (j - 1.5) * 1.5, by = (j - 1.5) * 0.3; halat(j, V(x + 0.1 * c - s * by, y + 0.1 * s + c * by, 0.42), V(x + c * uz - s * hy, y + s * uz + c * hy, 0.95)); if (kisi < 4 * (j ? 1 : 0)) halatlar[j].visible = false; }
  }
  function ekipKaldir(faz: number, asilma: number) {
    kisiler = []; const bas = tas.localToWorld(V(TAS.kalin, 0, TAS.boy - 0.25)), x0 = 11;
    for (let i = 0; i < kisi; i++) { const k = sira(i), hy = (k.halat - 1.5) * 1.5; kisiler.push({ x: x0 + k.geri * 1.05 + (k.yan > 0 ? 0.35 : 0), y: hy + k.yan * 0.27, yon: 0, egim: 0.1 + 0.42 * asilma, adim: kalkiyor ? faz + i * 1.7 : i % 2 ? 0.6 : -0.6, kol: -0.75, dirsek: 0.5 }); }
    const uz = x0 + Math.ceil(kisi / 8) * 1.05;
    for (let j = 0; j < 4; j++) halat(j, V(bas.x, (j - 1.5) * 0.45, bas.z), V(uz, (j - 1.5) * 1.5, 1.0));
    if (!dikildi) for (let i = 0; i < 6; i++) kisiler.push({ x: -5.2 - 0.6 * (i % 3), y: (i < 3 ? -1 : 1) * (2 + 0.35 * (i % 3)), yon: (i < 3 ? 1 : -1) * 1.35, egim: 0.35, adim: 0.4, kol: 0.7, dirsek: 0.6 });
  }

  // ---- Panel ----
  const gorevler: Record<number, [string, () => string]> = {
    1: ['Taşı kayadan ayır', () => (!yer ? 'Zemin baştan sona kireçtaşı. Dikilitaşı nereden keseceğini seç: kayanın kenarından mı, ortasından mı?' : kaziBitti ? 'Çevresi açıldı. Şimdi altından kaldırılıp kızağa alınacak.' : 'Elinde çakmaktaşı kazma var. Çizginin dışında farenle sürterek kanalı aç.')],
    2: ['Halkaya kadar çek', () => (yol >= 1 ? 'Taş yuvasının başında. Şimdi dikilecek.' : 'Kaç kişi asılsın? Altına ne koyduğun da en az kişi sayısı kadar önemli.')],
    3: ['Taşı dik', () => (dikildi ? `Dikildi. Yuva yalnız ${tr(YUVA * 100)} cm derin; 5,5 metrelik taş onun içinde duruyor.` : 'Yatan taşı halatla çekmek onu yalnız sürükler. Önce başının altını doldur, sonra as.')],
    4: ['Işıkla bul', () => 'Taşa karşıdan ışık vurunca bir şey görünmüyor. Basılı tutup sürükle, ışığı yana yatır; beliren şekle tıkla.'],
    5: ['Zamanı bırak', () => 'Halka tamam. Zamanı bırak ve üstünden neler geçtiğine bak.'],
  };
  function panel() {
    yazi('[data-baslik]', gorevler[is][0]); yazi('[data-gorev]', gorevler[is][1]());
    qa('[data-is]').forEach((b) => { const n = Number(b.dataset.is); b.setAttribute('aria-current', String(n === is)); b.classList.toggle('bitti', n <= bitenIs); });
    qa('[data-kont]').forEach((e) => { e.hidden = e.dataset.kont !== String(is); });
    q('[data-ileri]').hidden = !((is === 1 && kaziBitti) || (is === 2 && yol >= 1) || (is === 3 && dikildi) || (is === 4 && bulunan.size >= 3));
    yazi('[data-ileri]', is === 1 ? 'Kızağa al' : is === 2 ? 'Dikmeye geç' : is === 3 ? 'Yüzüne ışık tut' : 'Halkayı tamamla');
    let olc = '', durumY = '';
    if (is === 1) {
      const t = yer ? toplamHacim[yer] : 0; q('[data-ekip]').hidden = !yer || kaziBitti; q<HTMLButtonElement>('[data-ekip]').disabled = vurulan < 0.02; q('[data-yer-sec]').hidden = !!yer; q('[data-yer-degis]').hidden = !yer;
      olc = yer ? `Açılan kanal ${tr(vurulan, 2)} m³ / ${tr(t, 1)} m³` : `Kenarda ${tr(toplamHacim.kenar, 1)} m³, ortada ${tr(toplamHacim.orta, 1)} m³ kaya kırılacak`;
      durumY = !yer ? 'Kenarda bir yan zaten açık, üstelik taş tabakasının kalınlığı da görünüyor.' : vurulan < 0.02 || kazan ? '' : kaziBitti ? '' : `Senin payın yaklaşık ${tr(vurulan * 2300)} kg kırık taş. Gerisi ekibe kalsın.`;
    } else if (is === 2) {
      const F = cekmeKuvveti(zeminler[zm].mu), n = kisiGerek(F); olc = `Gereken ${tr(F / 1000)} kN, yani ${n} kişi · Ekibin ${tr(kisi * KISI_N / 1000)} kN`;
      durumY = yol >= 1 ? '' : kisi < n ? (cekiyor ? 'Halatlar gerildi, taş kıpırdamıyor.' : `${n - kisi} kişi daha gerekiyor, ya da daha kaygan bir zemin.`) : cekiyor ? `Yürüyor. Halkaya ${tr(76 * (1 - yol))} m var.` : 'Bu ekip taşı yürütür.';
    } else if (is === 3) {
      const F = kaldirmaKuvveti(aci * RAD), n = kisiGerek(F); olc = `Taş ${tr(aci)}° · Gereken ${dikildi ? 0 : n} kişi · Ekibin ${kisi}`;
      durumY = dikildi ? '' : kisi < n ? (kalkiyor ? 'Kalkmıyor.' : aci < 1 ? 'Halat neredeyse yere paralel: taşı döndüren kolu çok kısa.' : 'Biraz daha doldur ya da ekibi büyüt.') : kalkiyor ? 'Kalkıyor. Dikleştikçe yükü hafifliyor.' : 'Artık bu ekip onu kaldırabilir.';
      q<HTMLButtonElement>('[data-doldur]').disabled = dikildi || kalkiyor || aci >= 60; q<HTMLButtonElement>('[data-as]').disabled = dikildi;
      yazi('[data-as]', kalkiyor ? 'Bırak' : 'Halata asıl');
    } else if (is === 4) {
      const y = yuzler[yuz], g = gelis(); olc = `Işık taş yüzüyle ${tr(g)}° yapıyor · 1,5 cm’lik kabartmanın gölgesi ${tr(kabartmaGolgesi(KAB_H, g) * 100)} cm`;
      durumY = g > 40 ? 'Işık karşıdan geliyor, taş dümdüz görünüyor.' : y.figurler.every((f) => bulunan.has(f.id)) ? 'Bu yüzdeki her şeyi buldun.' : `Bu yüzde ${y.figurler.filter((f) => !bulunan.has(f.id)).length} şekil daha var.`;
      qa('[data-yuz]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.yuz === yuz)));
    } else {
      const o = olayBul(yil); olc = `${yilYazi(yil)} · ${o.ad}`; durumY = o.metin; yazi('[data-oyna]', oynuyor ? 'Durdur' : yil >= YIL_SON ? 'Baştan' : 'Zamanı bırak'); q<HTMLInputElement>('[data-yil]').value = String(yil);
    }
    yazi('[data-olcu]', olc); yazi('[data-durum]', durumY);
    yazi('[data-cek]', cekiyor ? 'Bırak' : 'Çek'); q<HTMLButtonElement>('[data-cek]').disabled = yol >= 1;
    qa('[data-zemin]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.zemin) === zm)));
    qa<HTMLInputElement>('[data-kisi]').forEach((e) => (e.value = String(kisi))); qa('[data-kisi-yaz]').forEach((e) => (e.textContent = `${kisi} kişi`));
  }

  // ---- Işık (iş 4) ----
  const gelis = () => Math.asin(kis(Math.cos(isikAci * RAD) * Math.cos(isikYuk * RAD), 0, 1)) / RAD;
  function isikKoy() {
    const L = V(Math.sin(isikAci * RAD) * Math.cos(isikYuk * RAD), Math.sin(isikYuk * RAD), Math.cos(isikAci * RAD) * Math.cos(isikYuk * RAD));
    kabU.forEach((u) => { u.yon.value.copy(L); u.gercek.value = 1; });
    const ag = yuzAg[yuz]; const d = L.clone().transformDirection(ag.matrixWorld); gYon.copy(d); gunes.color.set(0xffdca6); gunes.intensity = 5.2; yarim.intensity = 0.3;
    golgeOdak(ag.getWorldPosition(V(0, 0, 0)), 9); renderer.shadowMap.needsUpdate = true;
  }

  // ---- Sahneyi duruma göre kur ----
  function yerlestir() {
    renderer.shadowMap.needsUpdate = true;
    const acikhava = is !== 4;
    if (acikhava) { gunesKoy(is === 5 ? 215 : 205, is === 1 ? 32 : 36); gunes.color.set(0xffe9c4); gunes.intensity = 3.1; yarim.intensity = 1.25; gokU.ust.value.set('#6d9cc4'); gokU.alt.value.set('#e6dfc8'); gokU.isi.value = 1; (sahne.fog as THREE.Fog).color.set(0xd9d6c4); kabU.forEach((u) => (u.gercek.value = 0)); }
    else { gokU.ust.value.set('#10182b'); gokU.alt.value.set('#4a4038'); gokU.isi.value = 0; (sahne.fog as THREE.Fog).color.set(0x3a332d); }
    taslak.kenar.visible = is === 1 && !yer; taslak.orta.visible = is === 1 && !yer; if (yer && is === 1 && !kaziBitti) { taslak[yer].visible = true; (taslak[yer].children[0] as THREE.Mesh).visible = false; } else for (const y of ['kenar', 'orta'] as Yer[]) (taslak[y].children[0] as THREE.Mesh).visible = true;
    kaide.visible = !(is === 4 && yuz === 'akbaba'); kaide.children.forEach((k, i) => (k.visible = i < 4 ? i > 0 || is !== 3 || dikildi : is === 5)); halatlar.forEach((h) => (h.visible = false)); yuzB.visible = yuzO.visible = is >= 4;
    tas.visible = is > 1 && !(is === 4 && yuz === 'akbaba'); kizak.visible = is === 2; yigin.visible = is === 3; halka.visible = is === 5; tas43.visible = is === 4 && yuz === 'akbaba'; hoyuk.visible = false; kontrol.minDistance = is === 4 ? 2 : 4; kontrol.enabled = true;
    kisiler = [];
    if (is === 1) { golgeOdak(V(OCAK_X - 2.6, -3, 0), 13); if (yer) for (let i = 0; i < (kazan ? 9 : 0); i++) { const u = [0.4, 1.8, 3.2, 5, 6.2, 4.9, 3.1, 1.6, -0.9][i], v = [1.35, 1.35, 1.35, 1.85, 0.3, -1.85, -1.35, -1.35, 0][i]; if (yer === 'kenar' && v < -1) continue; kisiler.push({ x: OCAK_X - u, y: YER[yer] + v, yon: v > 1 ? -Math.PI / 2 : v < -1 ? Math.PI / 2 : u < 0 ? Math.PI : 0, egim: 0.55, adim: 0, comel: 1, kol: 0.5 + 0.35 * Math.sin(faz * 1.3 + i * 2), dirsek: 0.7 }); } }
    if (is === 2) { const [x, y, s] = tasYol(yol); tasKoy(x, y, 0.36, 0, s); kizak.position.set(x, y, 0.02); kizak.rotation.z = s; golgeOdak(V(x + 6, y, 0), 21); ekipCek(faz, cekiyor ? 1 : 0.25); }
    if (is === 3) { tasKoy(0, 0, 0.05, aci); yiginYaz(Math.min(aci, tasAlti)); golgeOdak(V(6, 0, 0), 20); ekipKaldir(faz, kalkiyor ? 1 : 0.2); }
    if (is >= 4) tasKoy(0, 0, 0.05, 90);
    if (is === 4) { sahne.updateMatrixWorld(true); isikKoy(); kisiler = yuz === 'akbaba' ? [] : [{ x: yuz === 'on' ? 1.7 : 0.35, y: yuz === 'on' ? -0.35 : 1.9, yon: yuz === 'on' ? -1.9 : 2.6, egim: 0, adim: 0.15, kol: 0.05, dirsek: 0.15 }]; }
    if (is === 5) {
      golgeOdak(V(0, 0, 1), 22); hoyukYaz(yil);
      const kalabalik = yil < -9000 ? 26 : yil < -8000 ? Math.round(26 * (1 - (yil + 9000) / 1000)) : 0;
      for (let i = 0; i < kalabalik; i++) { const a = i * 2.4, r = i % 3 ? 2.6 + 2.6 * ((i * 0.37) % 1) : 10 + 4 * ((i * 0.61) % 1); kisiler.push({ x: r * Math.cos(a), y: r * Math.sin(a), yon: a + Math.PI, egim: 0, adim: 0.2, kol: 0.1, dirsek: 0.2 }); }
    }
    kisiYaz();
    if (is === 5 && yil > -9200 && kisiler.length) hoyukUstuneKoy();
  }
  /** İnsanları yükselen dolgunun üstüne taşır (matrisin z'sini düzeltir). */
  function hoyukUstuneKoy() {
    const p = hoyukGeo.attributes.position as THREE.BufferAttribute;
    const z = (x: number, y: number) => { const i = kis(Math.round((x / HR + 1) / 2 * HN), 0, HN), j = kis(Math.round((y / HR + 1) / 2 * HN), 0, HN); return Math.max(0, p.getZ(j * (HN + 1) + i)); };
    const e = new THREE.Matrix4(); for (const { m } of parca) { for (let i = 0; i < kisiler.length; i++) { m.getMatrixAt(i, e); e.elements[14] += z(kisiler[i].x, kisiler[i].y); m.setMatrixAt(i, e); } }
  }

  // ---- Kazma ----
  let kazan = false, faz = 0, normalKirli = false;
  function vur(x: number, y: number, guc: number, r = 0.26) {
    if (!yer) return; const k = yamaGeo.attributes.position as THREE.BufferAttribute; let degisti = false; const c = Math.ceil(r / YAMA.a), ci = Math.round((x - YAMA.x0) / YAMA.a), cj = Math.round((y - YAMA.y0) / YAMA.a);
    for (let j = Math.max(1, cj - c); j <= Math.min(ny - 1, cj + c); j++) for (let i = Math.max(1, ci - c); i <= Math.min(nx - 1, ci + c); i++) {
      const wx = YAMA.x0 + i * YAMA.a, wy = YAMA.y0 + j * YAMA.a, d = Math.hypot(wx - x, wy - y); if (d > r) continue; const [u, v] = tasUv(wx, wy, yer); if (!tIcinde(u, v, KANAL.en) || tIcinde(u, v, 0.01) || wy < UCURUM - 0.02) continue;
      const a = j * (nx + 1) + i, yeni = Math.min(KANAL.derin, kazi[a] + guc * (1 - (d / r) ** 2) * (0.7 + 0.6 * Math.abs(Math.sin(i * 12.3 + j * 7.1)))); if (yeni === kazi[a]) continue; vurulan += (yeni - kazi[a]) * YAMA.a * YAMA.a; kazi[a] = yeni; k.setZ(a, yamaZ0[a] - yeni); degisti = true;
    }
    if (degisti) { k.needsUpdate = true; normalKirli = true; }
  }
  function kaziTumu(o: number) { if (!yer) return; vurulan = 0; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = j * (nx + 1) + i, wx = YAMA.x0 + i * YAMA.a, wy = YAMA.y0 + j * YAMA.a, [u, v] = tasUv(wx, wy, yer); if (!tIcinde(u, v, KANAL.en) || tIcinde(u, v, 0.01) || wy < UCURUM - 0.02) continue; const hed = KANAL.derin * kis(o * 1.35 - 0.35 * Math.abs(Math.sin(i * 0.31) * Math.sin(j * 0.27 + i * 0.05)), 0, 1); kazi[a] = Math.max(kazi[a], hed); vurulan += kazi[a] * YAMA.a * YAMA.a; } yamaYaz(null); }

  // ---- Fare ----
  const isin = new THREE.Raycaster(), fare = new THREE.Vector2(); let basili: 'kaz' | 'isik' | null = null, basX = 0, basY = 0, sonX = 0, sonY = 0, oynadi = false;
  const nereye = (e: PointerEvent) => { const r = renderer.domElement.getBoundingClientRect(); fare.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); isin.setFromCamera(fare, kamera); };
  const kanalda = (p: THREE.Vector3) => { if (!yer) return false; const [u, v] = tasUv(p.x, p.y, yer); return tIcinde(u, v, KANAL.en + 0.35); };
  const el = renderer.domElement; el.style.touchAction = 'pan-y';
  function bas(e: PointerEvent) {
    if (e.button) return; nereye(e); basX = e.clientX; basY = e.clientY; sonX = basX; sonY = basY; oynadi = false;
    if (is === 1 && yer && !kaziBitti && !kazan) { const h = isin.intersectObject(yama)[0]; if (h && kanalda(h.point)) { basili = 'kaz'; kontrol.enabled = false; el.setPointerCapture(e.pointerId); vur(h.point.x, h.point.y, 0.12); panel(); iste(); } }
    else if (is === 4) { basili = 'isik'; kontrol.enabled = false; el.setPointerCapture(e.pointerId); }
  }
  function oynat(e: PointerEvent) {
    if (Math.hypot(e.clientX - basX, e.clientY - basY) > 4) oynadi = true; nereye(e);
    if (basili === 'kaz') { const h = isin.intersectObject(yama)[0]; if (h) vur(h.point.x, h.point.y, 0.09); if (yer && vurulan > toplamHacim[yer] * 0.97) kaziBitir(); panel(); iste(); }
    else if (is === 4) { if (basili === 'isik') { isikAci = kis(isikAci + (e.clientX - sonX) * 0.3, -87, 87); isikYuk = kis(isikYuk - (e.clientY - sonY) * 0.25, -20, 70); sonX = e.clientX; sonY = e.clientY; isikKoy(); panel(); iste(); } else el.style.cursor = gelis() < 45 && figurBul() ? 'pointer' : 'grab'; }
    else if (is === 1 && !yer) { const h = isin.intersectObjects([taslak.kenar.children[0], taslak.orta.children[0]])[0]; el.style.cursor = h ? 'pointer' : 'grab'; for (const y of ['kenar', 'orta'] as Yer[]) ((taslak[y].children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = h?.object.userData.yer === y ? 0.6 : 0.32; iste(); }
    else if (is === 1 && !kaziBitti) { const h = isin.intersectObject(yama)[0]; el.style.cursor = h && kanalda(h.point) ? 'crosshair' : 'grab'; } else el.style.cursor = 'grab';
  }
  function birak(e: PointerEvent) {
    if (basili) { basili = null; kontrol.enabled = true; } if (oynadi) return; nereye(e);
    if (is === 1 && !yer) { const h = isin.intersectObjects([taslak.kenar.children[0], taslak.orta.children[0]])[0]; if (h) yerSec(h.object.userData.yer); }
    else if (is === 4) { const f = figurBul(); if (f && gelis() < 45) { bulunan.add(f.id); etiketGoster(f); panel(); } }
  }
  function figurBul() { const h = isin.intersectObject(yuzAg[yuz])[0]; if (!h?.uv) return null; const x = h.uv.x, y = 1 - h.uv.y; return yuzler[yuz].figurler.find(({ kutu: [a, b, c, d] }) => x >= a && x <= a + c && y >= b && y <= b + d) ?? null; }
  function etiketGoster(f: { ad: string; metin: string }) { const e = q('[data-bulgu]'); e.hidden = false; yazi('[data-bulgu-ad]', f.ad); yazi('[data-bulgu-metin]', f.metin); }
  el.addEventListener('pointerdown', bas); el.addEventListener('pointermove', oynat); el.addEventListener('pointerup', birak);
  const teker = (e: WheelEvent) => { if (!e.ctrlKey && document.fullscreenElement !== q('[data-tamkap]')) return; e.preventDefault(); const d = kamera.position.clone().sub(kontrol.target); d.setLength(kis(d.length() * Math.exp(e.deltaY * 0.0012), kontrol.minDistance, kontrol.maxDistance)); kamera.position.copy(kontrol.target).add(d); iste(); };
  kap.addEventListener('wheel', teker, { passive: false });

  // ---- İşler ----
  function yerSec(y: Yer) { yer = y; kazi.fill(0); vurulan = 0; kaziBitti = false; yamaYaz(null); isGit(1, false); }
  function kaziBitir() { kaziBitti = true; kazan = false; basili = null; kontrol.enabled = true; kaziTumu(1); bitenIs = Math.max(bitenIs, 1); yerlestir(); panel(); iste(); }
  function isGit(n: number, sifir = true) {
    is = n; cekiyor = kalkiyor = kazan = oynuyor = false; hizG = 0; q('[data-bulgu]').hidden = true;
    if (n > 1 && !yer) yer = 'kenar'; if (n > 1) { kaziTumu(1); yamaYaz(yer); }
    if (n === 1 && sifir) { yer = null; kazi.fill(0); vurulan = 0; kaziBitti = false; yamaYaz(null); }
    if (n === 2 && sifir) yol = 0; if (n === 3 && sifir) { aci = tasAlti = 0; dikildi = false; } if (n === 4) { isikAci = isikYuk = 0; } if (n === 5 && sifir) yil = YIL_BAS;
    yerlestir(); panel(); kameraGit(...gorus[n]());
  }
  qa('[data-is]').forEach((b) => b.addEventListener('click', () => isGit(Number(b.dataset.is))));
  q('[data-ileri]').addEventListener('click', () => isGit(is + 1));
  qa('[data-yer]').forEach((b) => b.addEventListener('click', () => yerSec(b.dataset.yer as Yer))); q('[data-yer-degis]').addEventListener('click', () => isGit(1));
  q('[data-ekip]').addEventListener('click', () => { if (!animAcik()) return kaziBitir(); kazan = true; ekipO = 0; iste(); });
  q('[data-cek]').addEventListener('click', () => { cekiyor = !cekiyor; hizG = 0; yerlestir(); panel(); iste(); });
  qa('[data-zemin]').forEach((b) => b.addEventListener('click', () => { zm = Number(b.dataset.zemin); panel(); iste(); }));
  qa<HTMLInputElement>('[data-kisi]').forEach((e) => e.addEventListener('input', () => { kisi = Number(e.value); yerlestir(); panel(); iste(); }));
  q('[data-doldur]').addEventListener('click', () => { hedefAci = Math.min(60, tasAlti + 5); if (!animAcik()) { aci = tasAlti = hedefAci; yerlestir(); panel(); } iste(); });
  q('[data-as]').addEventListener('click', () => { kalkiyor = !kalkiyor; yerlestir(); panel(); iste(); });
  qa('[data-yuz]').forEach((b) => b.addEventListener('click', () => { yuz = b.dataset.yuz as Yuz['id']; q('[data-bulgu]').hidden = true; isikAci = isikYuk = 0; yerlestir(); panel(); kameraGit(...gorus[4]()); }));
  q('[data-oyna]').addEventListener('click', () => { if (yil >= YIL_SON) yil = YIL_BAS; oynuyor = !oynuyor; panel(); iste(); });
  q<HTMLInputElement>('[data-yil]').addEventListener('input', (e) => { yil = Number((e.target as HTMLInputElement).value); oynuyor = false; yerlestir(); panel(); iste(); });
  let kaziAdim = -1, ekipO = 0, hedefAci = 0;

  // ---- Döngü ----
  let kareId = 0, son = 0, gorunur = true, denetim = false, yavas = 0.016, oran = renderer.getPixelRatio(); // yavaş ekran kartında çözünürlük kendiliğinden düşer
  function iste() { if (!kareId && gorunur && !document.hidden) { son = performance.now(); kareId = requestAnimationFrame(kare); } }
  function ilerle(dt: number): boolean {
    let s = false, y = false;
    if (kt) { kt.t = Math.min(1, kt.t + dt / kt.s); const e = yum(0, 1, kt.t); kamera.position.lerpVectors(kt.p0, kt.p1, e); kontrol.target.lerpVectors(kt.h0, kt.h1, e); if (kt.t >= 1) kt = null; s = true; }
    if (is === 1 && kazan) { faz += dt * 9; ekipO += dt / 6; if (Math.floor(ekipO * 70) !== kaziAdim) { kaziAdim = Math.floor(ekipO * 70); kaziTumu(ekipO); } y = s = true; if (ekipO >= 1) { kaziBitir(); y = false; } }
    if (is === 2 && cekiyor) {
      const oran = (kisi * KISI_N) / cekmeKuvveti(zeminler[zm].mu); s = y = true;
      if (oran >= 1) { hizG = Math.min(hizG + dt * 2.5, kis(3 + 5 * (oran - 1), 3, 9)); const o = yol, x0 = tasYol(yol)[0], y0 = tasYol(yol)[1]; yol = Math.min(1, yol + (hizG * dt) / 76); faz += dt * hizG * 1.9; const [x1, y1] = tasYol(yol); if (o !== yol && !kt) { const d = V(x1 - x0, y1 - y0, 0); kamera.position.add(d); kontrol.target.add(d); } if (yol >= 1) { cekiyor = false; bitenIs = Math.max(bitenIs, 2); } }
      else { hizG = 0; if (faz === 0) faz = 0.6; }
    }
    if (is === 3) {
      if (!kalkiyor && tasAlti < hedefAci && !dikildi) { tasAlti = Math.min(hedefAci, tasAlti + dt * 9); aci = Math.max(aci, tasAlti); s = y = true; }
      if (kalkiyor && !dikildi) { const F = kaldirmaKuvveti(aci * RAD), oran = F > 0 ? (kisi * KISI_N) / F : 9; s = y = true; if (oran >= 1) { aci = Math.min(90, aci + dt * kis(5 * (oran - 0.8), 3, 12) * (aci > 84 ? 0.5 : 1)); faz += dt * 5; } else if (aci > tasAlti) aci = Math.max(tasAlti, aci - dt * 10); if (aci >= 90) { dikildi = true; kalkiyor = false; bitenIs = Math.max(bitenIs, 3); } }
      else if (!kalkiyor && !dikildi && aci > tasAlti) { aci = Math.max(tasAlti, aci - dt * 14); s = y = true; }
    }
    if (is === 5 && oynuyor) { yil = Math.min(YIL_SON, yil + dt * (yil < -7900 ? 260 : yil >= 1990 ? 5 : 620)); y = s = true; if (yil >= YIL_SON) { oynuyor = false; bitenIs = 5; } }
    if (y) { yerlestir(); panel(); }
    return s;
  }
  function kare(t: number) { kareId = 0; if (normalKirli) { yamaGeo.computeVertexNormals(); normalKirli = false; renderer.shadowMap.needsUpdate = true; } const dt = Math.min(0.1, (t - son) / 1000); son = t; const s = ilerle(dt); const h = kontrol.update(); renderer.render(sahne, kamera); if (s) { yavas = kar(yavas, dt, 0.06); if (yavas > 0.022 && oran > 0.75) { oran = Math.max(0.75, oran - 0.25); yavas = 0.016; renderer.setPixelRatio(oran); boyutla(); } } if ((s || h) && !denetim && gorunur && !document.hidden) kareId = requestAnimationFrame(kare); }
  kontrol.addEventListener('change', iste); kontrol.addEventListener('start', () => { kt = null; });
  function boyutla() { const w = kap.clientWidth, h = kap.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); el.style.width = el.style.height = '100%'; kamera.aspect = w / h; kamera.updateProjectionMatrix(); iste(); }
  // Sahne ekranı kaplarken arkadaki gökyüzü çizilmesin
  const onSahne = (a: boolean) => { const d = document.documentElement; if (('onSahne' in d.dataset) === a) return; if (a) d.dataset.onSahne = ''; else delete d.dataset.onSahne; window.dispatchEvent(new Event('uzayli:on-sahne')); };
  const ro = new ResizeObserver(boyutla); ro.observe(kap); const io = new IntersectionObserver(([e]) => { gorunur = e.isIntersecting; if (gorunur) iste(); onSahne(e.intersectionRatio > 0.5); }, { threshold: [0, 0.5] }); io.observe(kap);
  const gizli = () => iste(); document.addEventListener('visibilitychange', gizli);
  const tam = q<HTMLButtonElement>('[data-tam]'), tamKap = q('[data-tamkap]'); tam.hidden = !document.fullscreenEnabled;
  tam.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else tamKap.requestFullscreen(); }); const tamD = () => { const a = document.fullscreenElement === tamKap; tam.textContent = a ? 'Küçült' : 'Tam ekran'; tam.setAttribute('aria-pressed', String(a)); }; document.addEventListener('fullscreenchange', tamD);

  { const [p, h] = gorus[1](); kamera.position.copy(p); kontrol.target.copy(h); }
  boyutla(); yerlestir(); panel();
  ayrilirkenYap(() => {
    cancelAnimationFrame(kareId); gorunur = false; ro.disconnect(); io.disconnect(); onSahne(false); document.removeEventListener('visibilitychange', gizli); document.removeEventListener('fullscreenchange', tamD); kap.removeEventListener('wheel', teker); kontrol.dispose();
    sahne.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose()); }); gDoku?.dispose(); gDoku = null; renderer.dispose(); el.remove();
  });
  // Denetim için: çizmeden zamanı ilerletir (yavaş makinede ekran görüntüsü kolaylığı).
  (kok as HTMLElement & { __gi?: unknown }).__gi = { atla: (sn: number) => { denetim = true; for (let i = 0; i < sn * 30; i++) ilerle(1 / 30); yerlestir(); panel(); iste(); } };
}
