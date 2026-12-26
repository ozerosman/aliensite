// GİZA ana sahnesi (v0.49.1, 3B): bir taşın yolculuğu. Taşı seçiyorum, nehirden ve rampadan geçirip yerine koyuyorum,
// temel atılmadan önce kuzeyi buluyorum, sonra tepeden bakıyorum. Tek sürekli sahne; her durakta bir iş ve tek cümle.
//
// Arazi: iki SRTM karosu (1 yay saniyesi), araclar/kadim/giza-arazi.py ile kesilmiş. SRTM yüzey modelidir: piramit yüksekliği veriden ALINMAZ
// (uç noktayı yakalayamıyor); yalnız çevredeki arazi kullanılır. Piramit boyutları giza-geo.ts'te, kaynağıyla.
// Güneş: uruk-geo.ts (yıl, gün, an). Hesaplar: giza-geo.ts (testli). Durum: giza-durum.ts.
// x doğu, y kuzey, z yukarı (metre); orijin Hufu'nun merkezi. Çizim isteğe bağlı: sahne ekranda değilken ya da sekme gizliyken durur.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';
import { gunesUfuk } from './uruk-geo.ts';
import { cagMO, yazGunu } from './eratosthenes-geo.ts';
import { tr, saatYazi } from './eratosthenes-durum.ts';
import {
  GIZA, PIRAMITLER, yerelMetre, terrarium, tasmaAlani, enYakinSu, suYolu, type Piramit,
  RAMPALAR, rampaSonuclari, tasHareketi, egimAcisi, tempo, BLOK_SAYISI, golgeUcu, dogruUydur, rastgele, normal, HUFU_SAPMA_DK, HIZ_YURUYUS, SURTUNME, type RampaTur,
} from './giza-geo.ts';
import { rampaYolu, yolNokta, platoUzunlugu, type Yol } from './giza-rampa.ts';
import { abone, ayarla, durum, oturumBaslat, type Tas } from './giza-durum.ts';

const q = <T extends Element>(kok: ParentNode, s: string) => kok.querySelector<T>(s)!;
const RAD = Math.PI / 180;
const yumusak = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Meta { sinir: number[]; genislik: number; yukseklik: number; pikselM: [number, number]; zemin: Record<string, number>; nilTohumu: [number, number]; }

// Yaklaşık yerler: metre doğruluğu iddia edilmez; sahnede "tamamlama" etiketiyle.
const TURA = { enlem: 29.94, boylam: 31.285 }; // Tura kireçtaşı ocakları, Nil'in doğu yakası
const OCAK_E = 60, OCAK_N = -330; // platonun kendi ocağı: Hufu'nun yaklaşık 330 m güneyi

const ADIM_CUMLE: Record<number, string> = {
  1: 'Bir taş seçiyorum: Tura\u2019dan gelen kaplama taşı ya da platonun kendi ocağından çekirdek taşı; yolları ayrılıyor.',
  2: 'Tura taşı nehirden gelir: suyun ne kadar yükseldiğini ben seçiyorum, liman platoya o kadar yaklaşıyor.',
  3: 'Taşın ağırlığı, rampanın eğimi ve sürtünme benim elimde; kaç kişi gerektiğini hesap söylüyor.',
  4: 'Yaklaşık 2,3 milyon taşı Hufu\u2019nun yıllarına bölünce kaç dakikada bir taş koymam gerektiğini hesaplıyorum.',
  5: 'Temel atılmadan önce kuzeyi buluyorum: ekinoks günü çubuğun gölge ucuna kazık çakıyorum.',
  6: 'Taş yerine oturdu; plato bitmiş hâliyle açılıyor, yürüyebilir ya da kuştan bakabilirim.',
};

export async function giza3bKur(kok: HTMLElement) {
  oturumBaslat();
  const kap = q<HTMLElement>(kok, '[data-gz-sahne]');
  const etiketKap = q<HTMLElement>(kok, '[data-gz-etiketler]');
  const yukleYazi = q<HTMLElement>(kok, '[data-gz-yukle]');
  const css = getComputedStyle(kok);
  const renk = (n: string, y: string) => css.getPropertyValue(n).trim() || y;
  const C = { vurgu: renk('--vurgu', '#2e7a3c'), vurgu2: renk('--vurgu-2', '#9a5b2a'), sicak: renk('--sicak', '#c07a1c'), metin: renk('--metin', '#1e2618') };
  let olu = false;

  // ——— Arazi verisi ———
  const taban = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL?.replace(/\/$/, '') ?? '';
  const meta: Meta = await (await fetch(`${taban}/kadim/giza/meta.json`)).json();
  const blob = await (await fetch(`${taban}/kadim/giza/arazi.png`)).blob();
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  if (olu) return;
  const GW = meta.genislik, GH = meta.yukseklik;
  const [MX, MY] = meta.pikselM;
  const cv = document.createElement('canvas'); cv.width = GW; cv.height = GH;
  const cx2 = cv.getContext('2d', { willReadFrequently: true })!;
  cx2.drawImage(bmp, 0, 0);
  const rgba = cx2.getImageData(0, 0, GW, GH).data;
  const Hf = new Float32Array(GW * GH);
  for (let i = 0; i < GW * GH; i++) Hf[i] = terrarium(rgba[4 * i], rgba[4 * i + 1], rgba[4 * i + 2]);
  // ağ: 2×2 blok ortalaması
  const S = 2, gw = GW / S, gh = GH / S;
  const Hd = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    let t = 0; for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) t += Hf[(j * S + b) * GW + i * S + a];
    Hd[j * gw + i] = t / (S * S);
  }
  const [D0, K0, D1, K1] = meta.sinir;
  const px0 = ((GIZA.hufu.boylam - D0) / (D1 - D0)) * GW; // Hufu'nun piksel konumu
  const py0 = ((K1 - GIZA.hufu.enlem) / (K1 - K0)) * GH;
  // piksel ↔ yerel metre
  const gx = (E: number) => (px0 + E / MX) / S - 0.5; // ağ koordinatı (hücre merkezi = tamsayı)
  const gy = (N: number) => (py0 - N / MY) / S - 0.5;
  const mE = (i: number) => (i * S + 0.5 - px0) * MX;
  const mN = (j: number) => (py0 - (j * S + 0.5)) * MY;
  const yukseklik = (E: number, N: number) => {
    const x = Math.max(0, Math.min(gw - 1.001, gx(E))), y = Math.max(0, Math.min(gh - 1.001, gy(N)));
    const i = x | 0, j = y | 0, fx = x - i, fy = y - j;
    const a = Hd[j * gw + i], b = Hd[j * gw + i + 1], c = Hd[(j + 1) * gw + i], d = Hd[(j + 1) * gw + i + 1];
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
  };
  const yer = (e: { enlem: number; boylam: number }) => yerelMetre(e.enlem, e.boylam);
  const pHafre = yer(GIZA.hafre), pMen = yer(GIZA.menkaure), pSfenks = yer(GIZA.sfenks), pTura = yer(TURA);

  // ——— Çizici, sahne, kamera ———
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'e3-tuval';
  kap.prepend(renderer.domElement);
  const sahne = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(40, 2, 2, 90000);
  kamera.up.set(0, 0, 1);
  const kontrol = new OrbitControls(kamera, renderer.domElement);
  kontrol.enableDamping = true; kontrol.dampingFactor = 0.12; kontrol.enablePan = false;
  kontrol.maxPolarAngle = Math.PI / 2 - 0.02; kontrol.minDistance = 8; kontrol.maxDistance = 60000;
  let gorunur = false, bekliyor = 0;
  const iste = () => { if (!bekliyor) bekliyor = requestAnimationFrame(kare); };

  // ——— Işık ———
  const gunes = new THREE.DirectionalLight(0xfff1d6, 3.0);
  gunes.castShadow = true;
  gunes.shadow.mapSize.set(4096, 4096);
  gunes.shadow.bias = -0.0002; gunes.shadow.normalBias = 0.4;
  sahne.add(gunes, gunes.target);
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x9a8760, 0.7);
  hemi.position.set(0, 0, 1);
  sahne.add(hemi);
  const golgeKutu = (r: number) => { const k = gunes.shadow.camera; k.left = -r; k.right = r; k.top = r; k.bottom = -r; k.near = 1; k.far = 8000; k.updateProjectionMatrix(); };
  golgeKutu(520);
  gunes.target.position.set(0, 0, 60);

  // ——— Arazi ağı ———
  const nV = gw * gh;
  const pos = new Float32Array(nV * 3), suA = new Float32Array(nV);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const v = j * gw + i; pos[3 * v] = mE(i); pos[3 * v + 1] = mN(j); pos[3 * v + 2] = Hd[v]; }
  const idx = new Uint32Array((gw - 1) * (gh - 1) * 6);
  { let k = 0; for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) { const a = j * gw + i, b = a + 1, c = a + gw, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; } }
  const arazi = new THREE.BufferGeometry();
  arazi.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  arazi.setAttribute('su', new THREE.BufferAttribute(suA, 1));
  arazi.setIndex(new THREE.BufferAttribute(idx, 1));
  arazi.computeVertexNormals();
  const araziMal = new THREE.MeshStandardMaterial({ color: '#d6bd88', roughness: 1 });
  araziMal.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float su;\nvarying float vSu;\nvarying vec3 vDunya;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSu = su;\nvDunya = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSu;\nvarying vec3 vDunya;\nfloat tane(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
  { float kd = length(fwidth(vDunya)); float t = 0.0, a = 0.5, f = 0.08; for (int i = 0; i < 6; i++) { vec3 q = vDunya * f, c = floor(q), u = fract(q); u = u * u * (3.0 - 2.0 * u);
      float n = mix(mix(mix(tane(c), tane(c + vec3(1,0,0)), u.x), mix(tane(c + vec3(0,1,0)), tane(c + vec3(1,1,0)), u.x), u.y), mix(mix(tane(c + vec3(0,0,1)), tane(c + vec3(1,0,1)), u.x), mix(tane(c + vec3(0,1,1)), tane(c + vec3(1,1,1)), u.x), u.y), u.z);
      t += a * (n - 0.5) * smoothstep(0.9, 0.25, kd * f); a *= 0.72; f *= 2.4; }
    vec3 kum = vec3(0.84, 0.74, 0.53); vec3 ova = vec3(0.50, 0.55, 0.34); vec3 su = vec3(0.24, 0.50, 0.62);
    vec3 zemin = mix(ova, kum, smoothstep(24.0, 40.0, vDunya.z));
    diffuseColor.rgb = mix(zemin * (1.0 + 0.34 * t), su, smoothstep(0.35, 0.65, vSu)); }`);
  };
  araziMal.customProgramCacheKey = () => 'giza-arazi';
  const araziMesh = new THREE.Mesh(arazi, araziMal);
  araziMesh.receiveShadow = true;
  araziMesh.frustumCulled = false;
  sahne.add(araziMesh);

  // ——— Taşkın ———
  let tasma = { isaret: new Uint8Array(nV), say: 0 };
  const tohum: [number, number] = [Math.round(meta.nilTohumu[0] / S), Math.round(meta.nilTohumu[1] / S)];
  function taskinHesapla(seviye: number) {
    tasma = tasmaAlani(Hd, gw, gh, tohum, seviye);
    for (let v = 0; v < nV; v++) {
      const s = tasma.isaret[v];
      suA[v] = s;
      pos[3 * v + 2] = s ? seviye : Hd[v];
    }
    (arazi.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (arazi.attributes.su as THREE.BufferAttribute).needsUpdate = true;
    arazi.computeVertexNormals();
  }

  // ——— Piramitler ———
  const tasRengi = { kaplama: '#efe7cf', bugun: '#cdb98b' };
  const pirGrup = new THREE.Group(); sahne.add(pirGrup);
  const zHufu = meta.zemin.hufu, zHafre = meta.zemin.hafre, zMen = meta.zemin.menkaure;
  function duzPiramit(b1: number, b2: number, h: number, z: number, e: number, n: number, renkHex: string, donus = 0) {
    const g = new THREE.BufferGeometry();
    const a = b1 / 2, b = b2 / 2;
    const P = [[-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0], [0, 0, h]];
    const f = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]];
    const v: number[] = [];
    for (const t of f) for (const k of t) v.push(...P[k]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: renkHex, roughness: 0.85, flatShading: true }));
    m.position.set(e, n, z); m.rotation.z = donus * RAD;
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function basamakliHufu() {
    const p = PIRAMITLER.hufu, tan = Math.tan(p.egim * RAD), H = p.bugun!;
    const kat = 210, ch = H / kat;
    const g = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: tasRengi.bugun, roughness: 0.95 }), kat);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < kat; i++) {
      const zc = (i + 0.5) * ch, w = p.taban - (2 * zc) / tan + (ch / tan) * 0.0;
      m4.compose(new THREE.Vector3(0, 0, zc), new THREE.Quaternion(), new THREE.Vector3(w, w, ch * 0.985));
      g.setMatrixAt(i, m4);
    }
    g.instanceMatrix.needsUpdate = true;
    g.castShadow = true; g.receiveShadow = true;
    const o = new THREE.Group(); o.add(g);
    o.position.set(0, 0, zHufu); o.rotation.z = 0.06 * RAD;
    return o;
  }
  function piramitlariKur() {
    pirGrup.clear();
    const p = PIRAMITLER;
    pirGrup.add(durum().kaplama ? duzPiramit(p.hufu.taban, p.hufu.taban, p.hufu.yukseklik, zHufu, 0, 0, tasRengi.kaplama, 0.06) : basamakliHufu());
    pirGrup.add(duzPiramit(p.hafre.taban, p.hafre.taban, p.hafre.yukseklik, zHafre, pHafre.e, pHafre.k, tasRengi.kaplama));
    pirGrup.add(duzPiramit(p.menkaure.taban, p.menkaure.tabanIki!, p.menkaure.yukseklik, zMen, pMen.e, pMen.k, tasRengi.kaplama));
  }

  // ——— Taş, işaretler, güzergâh ———
  const iz = (hex: string) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; g.fillStyle = hex; g.beginPath(); g.arc(32, 32, 22, 0, 6.3); g.fill(); g.strokeStyle = '#1b2116'; g.lineWidth = 5; g.stroke(); const t = new THREE.CanvasTexture(c); return new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true }); };
  const isaret = (hex: string, boy = 0.018) => { const s = new THREE.Sprite(iz(hex)); s.scale.set(boy, boy, 1); s.renderOrder = 10; return s; };
  const mTura = isaret('#e8e0c0'), mOcak = isaret('#c9a24b'), mLiman = isaret('#3f8fb0'), mTas = isaret(C.sicak, 0.024);
  mTura.position.set(pTura.e, pTura.k, yukseklik(pTura.e, pTura.k) + 15);
  mOcak.position.set(OCAK_E, OCAK_N, yukseklik(OCAK_E, OCAK_N) + 8);
  sahne.add(mTura, mOcak, mLiman, mTas);
  const tasGeo = new THREE.BoxGeometry(1, 1, 1);
  const tasMal = new THREE.MeshStandardMaterial({ color: '#e9e2cb', roughness: 0.9 });
  const tasKutu = new THREE.Mesh(tasGeo, tasMal); tasKutu.castShadow = true; sahne.add(tasKutu);
  const tekne = new THREE.Mesh(new THREE.BoxGeometry(16, 4.5, 1.4), new THREE.MeshStandardMaterial({ color: '#7a5a38', roughness: 0.9 })); tekne.castShadow = true; sahne.add(tekne);
  const matLine = new LineMaterial({ color: new THREE.Color(C.sicak).getHex(), linewidth: 3, dashed: false, worldUnits: false });
  const matSuLine = new LineMaterial({ color: 0x3f8fb0, linewidth: 4, worldUnits: false });
  const lineMats: LineMaterial[] = [matLine, matSuLine];
  let cizgiler: Line2[] = [];
  interface Parca { nokta: THREE.Vector3[]; tur: 'kara' | 'su'; uzun: number }
  let rota: Parca[] = [];
  let rotaBilgi = { karaA: 0, su: 0, karaC: 0, bagli: true, liman: null as THREE.Vector3 | null, limanUzak: 0 };

  function karaParca(a: THREE.Vector2, b: THREE.Vector2, yuk = 0.6): Parca {
    const uz = a.distanceTo(b), n = Math.max(2, Math.round(uz / 120));
    const nk: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, e = lerp(a.x, b.x, t), nn = lerp(a.y, b.y, t); nk.push(new THREE.Vector3(e, nn, Math.max(yukseklik(e, nn), 0) + yuk)); }
    return { nokta: nk, tur: 'kara', uzun: uz };
  }
  function rotaKur() {
    const D = durum();
    const hufu = new THREE.Vector2(0, 0);
    const ayak = (from: THREE.Vector2) => { const d = from.clone().sub(hufu); const L = d.length() || 1; return hufu.clone().addScaledVector(d, 135 / L); };
    rota = [];
    let liman: THREE.Vector3 | null = null;
    if (D.tas === 'cekirdek') {
      const oc = new THREE.Vector2(OCAK_E, OCAK_N);
      rota.push(karaParca(oc, ayak(oc)));
      rotaBilgi = { karaA: 0, su: 0, karaC: rota[0].uzun, bagli: true, liman: null, limanUzak: 0 };
    } else {
      const hpx: [number, number] = [gx(0), gy(0)];
      const hn = enYakinSu(tasma.isaret, gw, gh, hpx, MX * S, MY * S, 1);
      const tpx: [number, number] = [gx(pTura.e), gy(pTura.k)];
      const tn = enYakinSu(tasma.isaret, gw, gh, tpx, MX * S, MY * S, 1);
      if (hn.x < 0 || tn.x < 0) {
        rotaBilgi = { karaA: 0, su: 0, karaC: 0, bagli: false, liman: null, limanUzak: Infinity };
        rota.push(karaParca(new THREE.Vector2(pTura.e, pTura.k), ayak(new THREE.Vector2(pTura.e, pTura.k))));
      } else {
        const yol = suYolu(tasma.isaret, gw, gh, [tn.x, tn.y], [hn.x, hn.y], MX * S, MY * S);
        const le = mE(hn.x), ln = mN(hn.y);
        liman = new THREE.Vector3(le, ln, durum().seviye + 0.8);
        const kA = karaParca(new THREE.Vector2(pTura.e, pTura.k), new THREE.Vector2(mE(tn.x), mN(tn.y)));
        const kC = karaParca(new THREE.Vector2(le, ln), ayak(new THREE.Vector2(le, ln)));
        rota.push(kA);
        let suUz = 0;
        if (yol) {
          // her ~6. hücreyi al, yumuşat
          const nk: THREE.Vector3[] = [];
          for (let i = 0; i < yol.yol.length; i += 5) { const v = yol.yol[i]; nk.push(new THREE.Vector3(mE(v % gw), mN((v / gw) | 0), durum().seviye + 0.8)); }
          nk.push(liman.clone());
          rota.push({ nokta: nk, tur: 'su', uzun: yol.uzunluk });
          suUz = yol.uzunluk;
        }
        rota.push(kC);
        rotaBilgi = { karaA: kA.uzun, su: suUz, karaC: kC.uzun, bagli: !!yol, liman, limanUzak: hn.uzaklik };
      }
    }
    cizgiler.forEach((l) => { sahne.remove(l); l.geometry.dispose(); });
    cizgiler = rota.map((p) => {
      const g = new LineGeometry(); g.setPositions(p.nokta.flatMap((v) => [v.x, v.y, v.z + 3]));
      const l = new Line2(g, p.tur === 'su' ? matSuLine : matLine); l.renderOrder = 5; (l.material as LineMaterial).depthTest = false; sahne.add(l); return l;
    });
    if (liman) { mLiman.position.copy(liman).setZ(liman.z + 10); mLiman.visible = true; } else mLiman.visible = false;
  }
  const toplamUzun = () => rota.reduce((a, p) => a + p.uzun, 0);
  function rotadaNokta(s: number): { p: THREE.Vector3; tur: 'kara' | 'su'; yon: THREE.Vector3 } {
    let kalan = s;
    for (let r = 0; r < rota.length; r++) {
      const P = rota[r];
      // parçanın kendi nokta uzunlukları
      const seg: number[] = []; let tot = 0;
      for (let i = 1; i < P.nokta.length; i++) { const d = P.nokta[i].distanceTo(P.nokta[i - 1]); seg.push(d); tot += d; }
      const olc = P.uzun / (tot || 1);
      if (kalan <= P.uzun || r === rota.length - 1) {
        let ac = Math.min(kalan, P.uzun) / olc;
        for (let i = 0; i < seg.length; i++) {
          if (ac <= seg[i] || i === seg.length - 1) {
            const t = seg[i] ? Math.min(1, ac / seg[i]) : 0;
            const p = P.nokta[i].clone().lerp(P.nokta[i + 1], t);
            return { p, tur: P.tur, yon: P.nokta[i + 1].clone().sub(P.nokta[i]).normalize() };
          }
          ac -= seg[i];
        }
      }
      kalan -= P.uzun;
    }
    return { p: new THREE.Vector3(), tur: 'kara', yon: new THREE.Vector3(1, 0, 0) };
  }

  // ——— DOM etiketleri ———
  interface Et { el: HTMLElement; konum: () => THREE.Vector3 | null; goster: () => boolean }
  const etiketler: Et[] = [];
  function etiket(metin: string, sinif: string, konum: () => THREE.Vector3 | null, goster: () => boolean = () => true) {
    const el = document.createElement('div'); el.className = `e3-et ${sinif}`; el.innerHTML = metin; etiketKap.appendChild(el);
    etiketler.push({ el, konum, goster });
  }
  etiket('Hufu <i>(Khufu)</i>', 'sicak', () => new THREE.Vector3(0, 0, zHufu + (kamera.position.distanceTo(kontrol.target) > 6000 ? 400 : 165)));
  const yakin = (m: number) => () => kamera.position.distanceTo(kontrol.target) < m;
  etiket('Hafre', 'soluk', () => new THREE.Vector3(pHafre.e, pHafre.k, zHafre + 155), yakin(5000));
  etiket('Menkaure', 'soluk', () => new THREE.Vector3(pMen.e, pMen.k, zMen + 75), yakin(5000));
  etiket('Sfenks <i>(yaklaşık yer)</i>', 'soluk kucuk', () => new THREE.Vector3(pSfenks.e, pSfenks.k, yukseklik(pSfenks.e, pSfenks.k) + 25), yakin(2500));
  etiket('Tura ocağı <i>(yaklaşık yer)</i>', 'al', () => mTura.position, () => durum().adim <= 3 && durum().tas === 'tura');
  etiket('Plato ocağı <i>(yaklaşık yer)</i>', 'sy', () => mOcak.position, () => durum().adim <= 3 && (durum().tas === 'cekirdek' || yakin(6000)()));
  etiket('Liman <i>(bu seviyede)</i>', 'al', () => (rotaBilgi.liman ? mLiman.position : null), () => durum().tas === 'tura' && durum().adim <= 3);
  const vp = new THREE.Vector3();
  function etiketleriYerlestir() {
    const w = kap.clientWidth, h = kap.clientHeight;
    for (const e of etiketler) {
      const k = e.konum();
      if (!k || !e.goster() || A.yuru || (durum().adim === 5 && !e.el.classList.contains('kz'))) { e.el.style.display = 'none'; continue; }
      vp.copy(k).project(kamera);
      if (vp.z > 1 || vp.z < -1 || Math.abs(vp.x) > 1.05 || Math.abs(vp.y) > 1.05) { e.el.style.display = 'none'; continue; }
      e.el.style.display = '';
      e.el.style.transform = `translate(${((vp.x + 1) / 2) * w}px, ${((1 - vp.y) / 2) * h}px) translate(-50%, -135%)`;
    }
  }

  // ——— Güneş ve gece ———
  function gunesGuncelle() {
    const D = durum();
    const u = gunesUfuk(cagMO(D.yil), D.gun, D.saat, GIZA.hufu.enlem);
    const alt = u.yuk * RAD, az = u.yon * RAD;
    const yon = new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt));
    const t = gunes.target.position;
    gunes.position.copy(t).addScaledVector(yon, 3000);
    gunes.intensity = 3.0 * yumusak((u.yuk + 2) / 12);
    hemi.intensity = 0.14 + 0.56 * yumusak((u.yuk + 6) / 20);
    kap.style.setProperty('--gece', String(1 - yumusak((u.yuk + 8) / 16)));
    q<HTMLElement>(kok, '[data-gz-an]').textContent = `Güneş: yükseklik ${tr(u.yuk)}°, yön ${tr(u.yon, 0)}° (kuzeyden)`;
  }

  // ——— Kamera durakları ———
  const A = { adim: 1, tw: 0, takip: false, anim: 0, animSure: 14, oynuyor: false, yuru: false };
  function kameraHedefi(adim: number, tas: Tas) {
    const orta = new THREE.Vector3();
    let mesafe = 0, polar = 1.05, azim = -2.1;
    if (adim === 1) {
      if (tas === 'tura') { orta.set(pTura.e * 0.52, pTura.k * 0.52, 30); mesafe = 15500; polar = 1.12; azim = -2.5; }
      else { orta.set(25, -130, 55); mesafe = 1500; polar = 1.1; azim = -2.2; }
    } else if (adim === 2) {
      if (tas === 'tura') { orta.set(pTura.e * 0.52, pTura.k * 0.52, 30); mesafe = 15500; polar = 1.12; azim = -2.5; } else { orta.set(25, -130, 55); mesafe = 1200; }
    } else if (adim === 3) {
      const r = durum().rampa;
      if (r === 'duz' || r === 'hatnub') { orta.set(durum().rampa === 'duz' ? 700 : 350, 0, zHufu + 30); mesafe = durum().rampa === 'duz' ? 2300 : 1200; polar = 1.15; azim = -1.2; }
      else { orta.set(0, 0, zHufu + 55); mesafe = 650; polar = 1.2; azim = -1.2; }
    }
    else if (adim === 4) { orta.set(0, 0, zHufu + 55); mesafe = 650; polar = 1.3; azim = -2.2; }
    else if (adim === 5) { orta.set(0, 0, zHufu + 1.5); mesafe = 55; polar = 1.12; azim = -1.9; }
    else { orta.set(0, 0, zHufu + 55); mesafe = 1400; polar = 1.2; azim = -2.2; }
    return { orta, mesafe, polar, azim };
  }
  function kameraGit(adim: number, anlik = false) {
    const D = durum();
    const h = kameraHedefi(adim, D.tas);
    const hedefPoz = new THREE.Vector3(Math.sin(h.polar) * Math.cos(h.azim), Math.sin(h.polar) * Math.sin(h.azim), Math.cos(h.polar)).multiplyScalar(h.mesafe).add(h.orta);
    const t0 = kontrol.target.clone(), p0 = kamera.position.clone();
    cancelAnimationFrame(A.tw);
    const bit = () => { kontrol.target.copy(h.orta); kamera.position.copy(hedefPoz); kontrol.update(); iste(); };
    if (anlik || !animAcik()) { bit(); return; }
    const baslangic = performance.now();
    const adimF = (now: number) => {
      const p = Math.min(1, (now - baslangic) / 1400), e = yumusak(p);
      kontrol.target.lerpVectors(t0, h.orta, e);
      kamera.position.lerpVectors(p0, hedefPoz, e);
      kontrol.update(); iste();
      if (p < 1) A.tw = requestAnimationFrame(adimF);
    };
    A.tw = requestAnimationFrame(adimF);
  }

  // ——— Taş ve yola çıkış ———
  function tasBoyut() { const k = Math.cbrt(durum().kutle / 2600); return k; }
  let konumS = 0;
  function tasiYerlestir() {
    if (durum().adim === 3) { rampaTasiYerlestir(); return; }
    const T = toplamUzun();
    if (!T) return;
    const r = rotadaNokta(Math.min(konumS, T));
    mTas.position.copy(r.p);
    const k = tasBoyut();
    tasKutu.scale.set(1.15 * k, 1.15 * k, 0.9 * k);
    tasKutu.position.copy(r.p).setZ(r.p.z + (r.tur === 'su' ? 1.6 : 0.6) + 0.45 * k);
    tasKutu.rotation.z = Math.atan2(r.yon.y, r.yon.x);
    tasMal.color.set(durum().tas === 'tura' ? '#f2ecd6' : '#cdb98b');
    tekne.visible = r.tur === 'su';
    tekne.position.copy(r.p).setZ(r.p.z + 0.2); tekne.rotation.z = Math.atan2(r.yon.y, r.yon.x);
    if (A.takip) {
      const d = r.p.clone().sub(kontrol.target);
      kontrol.target.add(d.multiplyScalar(0.12)); kamera.position.add(d.multiplyScalar(0));
    }
  }
  function yolaCik() {
    if (!toplamUzun()) return;
    const sure = animAcik() ? A.animSure : 0.01;
    if (konumS >= toplamUzun() - 1) konumS = 0;
    A.oynuyor = true; A.takip = durum().adim === 2;
    const s0 = konumS, T = toplamUzun(), t0 = performance.now(), kalanSure = (1 - s0 / T) * sure * 1000;
    cancelAnimationFrame(A.anim);
    const f = (now: number) => {
      const p = Math.min(1, (now - t0) / Math.max(1, kalanSure));
      konumS = lerp(s0, T, p);
      if (A.takip) {
        const r = rotadaNokta(konumS);
        const hedef = r.p.clone();
        const d = kamera.position.clone().sub(kontrol.target);
        kontrol.target.lerp(hedef, 0.2);
        kamera.position.copy(kontrol.target).add(d);
        kontrol.update();
      }
      tasiYerlestir(); durumYazisi(); iste();
      if (p < 1 && A.oynuyor && !olu) A.anim = requestAnimationFrame(f); else { A.oynuyor = false; A.takip = false; durumYazisi(); iste(); }
    };
    A.anim = requestAnimationFrame(f);
  }
  function durustur() { A.oynuyor = false; cancelAnimationFrame(A.anim); }

  // ——— Yazılar ———
  const km = (m: number) => `${tr(m / 1000, m < 10000 ? 2 : 1)} km`;
  function durumYazisi() {
    const D = durum();
    const bilgi = q<HTMLElement>(kok, '[data-gz-yol-bilgi]');
    const b = rotaBilgi;
    if (D.tas === 'cekirdek') {
      bilgi.innerHTML = `Plato ocağından Hufu'nun dibine kara yolu: <b>${tr(b.karaC, 0)} m</b>. Nehir yok.`;
    } else if (!b.bagli) {
      bilgi.innerHTML = `Bu seviyede Tura'ya yakın yerde nehre bağlı su yok: yol tamamen karadan, <b>${km(rota[0]?.uzun ?? 0)}</b> (tekne yok).`;
    } else {
      bilgi.innerHTML = `Tura ocağından Nil kıyısına kara <b>${km(b.karaA)}</b> · su yolu <b>${km(b.su)}</b> · limandan Hufu'nun dibine kara <b>${tr(b.karaC, 0)} m</b> · liman Hufu'ya <b>${km(b.limanUzak)}</b>.`;
    }
    const T = toplamUzun();
    const r = T ? rotadaNokta(konumS) : null;
    const yer = !r ? '' : r.tur === 'su' ? 'Taş teknede, suda.' : konumS > T - (rota[rota.length - 1]?.uzun ?? 0) - 1 && D.tas === 'tura' ? 'Taş limandan platoya çekiliyor.' : D.tas === 'tura' ? 'Taş ocaktan kıyıya çekiliyor.' : 'Taş ocaktan çekiliyor.';
    q<HTMLElement>(kok, '[data-gz-tas-yer]').textContent = konumS > 0.5 ? yer : '';
    q<HTMLElement>(kok, '[data-gz-seviye-yazi]').textContent = `${tr(D.seviye, 1)} m`;
  }

  // ——— Durak 3: rampa ———
  const nHarita: Record<RampaTur, number> = { duz: 10, dolanan: 10, ic: 10, hatnub: 5 };
  const PH = PIRAMITLER.hufu;
  const rampaGrup = new THREE.Group(); rampaGrup.visible = false; sahne.add(rampaGrup);
  const matRampa = new LineMaterial({ color: 0x9a5b2a, linewidth: 3, worldUnits: false });
  const matIc = new LineMaterial({ color: 0xa23b4a, linewidth: 3, worldUnits: false, dashed: true, dashSize: 8, gapSize: 6 });
  lineMats.push(matRampa, matIc);
  const rampaMal = new THREE.MeshStandardMaterial({ color: '#c8b07a', roughness: 1, side: THREE.DoubleSide });
  let rampaYol: Yol | null = null;
  let sonuclar = rampaSonuclari({ kutle: 2500, mu: SURTUNME.islak, kisiGucu: 300, H: PH.yukseklik, w: 10, alfaDeg: PH.egim, taban: PH.taban, n: nHarita });
  const cek = { s: 0, raf: 0, oynuyor: false, hareket: 'duruyor' as 'yukari' | 'duruyor' | 'kayiyor', t0: 0 };
  const rampaSonucu = () => sonuclar.find((x) => x.tur === durum().rampa)!;
  const kisiSayisiNe = () => (durum().kisi > 0 ? durum().kisi : rampaSonucu().kisi);

  function rampaHesapla() {
    const D = durum();
    sonuclar = rampaSonuclari({ kutle: D.kutle, mu: SURTUNME[D.yuzey], kisiGucu: D.kisiGucu, H: PH.yukseklik, w: D.genislik, alfaDeg: PH.egim, taban: PH.taban, n: nHarita });
  }
  function rampaKur() {
    const D = durum();
    rampaGrup.children.slice().forEach((c) => { rampaGrup.remove(c); (c as THREE.Mesh).geometry?.dispose?.(); });
    rampaYol = rampaYolu({ tur: D.rampa, H: PH.yukseklik, taban: PH.taban, alfaDeg: PH.egim, n: nHarita[D.rampa], w: D.genislik, yon: 0 });
    const y = rampaYol, w = D.genislik;
    const cizgi = new LineGeometry(); cizgi.setPositions(y.nokta.flatMap((p) => [p[0], p[1], zHufu + p[2] + 0.6]));
    const L = new Line2(cizgi, D.rampa === 'ic' ? matIc : matRampa); L.renderOrder = 6; (L.material as LineMaterial).depthTest = false;
    if (D.rampa === 'ic') L.computeLineDistances();
    rampaGrup.add(L);
    if (D.rampa !== 'ic') {
      // şerit: üst yüz ve dış duvar (arazi ya da piramit tabanına kadar inen)
      const v: number[] = [], ix: number[] = [];
      const n = y.nokta.length;
      for (let i = 0; i < n; i++) {
        const a = y.nokta[Math.max(0, i - 1)], b = y.nokta[Math.min(n - 1, i + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const nx = -ty, ny = tx; // sola dik
        const p = y.nokta[i];
        for (const k of [-0.5, 0.5]) {
          const e = p[0] + nx * w * k, nn = p[1] + ny * w * k, zt = zHufu + p[2];
          v.push(e, nn, zt);
          const alt = Math.max(Math.min(yukseklik(e, nn), zt) - 1, zHufu - 80);
          v.push(e, nn, alt);
        }
      }
      // her dilimde 4 köşe: (sol üst, sol alt, sağ üst, sağ alt)
      for (let i = 0; i < n - 1; i++) {
        const o = i * 4, q2 = o + 4;
        ix.push(o, q2, o + 2, o + 2, q2, q2 + 2); // üst yüz
        ix.push(o, o + 1, q2, o + 1, q2 + 1, q2); // sol duvar
        ix.push(o + 2, q2 + 2, o + 3, o + 3, q2 + 2, q2 + 3); // sağ duvar
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
      const m = new THREE.Mesh(g, rampaMal); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      rampaGrup.add(m);
    }
    piramitOpaklik();
  }
  function piramitOpaklik() {
    const sey = durum().adim === 3 && durum().rampa === 'ic';
    pirGrup.children[0]?.traverse((o) => {
      const m = o as THREE.Mesh; const mat = m.material as THREE.MeshStandardMaterial | undefined;
      if (mat && 'opacity' in mat) { mat.transparent = sey; mat.opacity = sey ? 0.28 : 1; mat.depthWrite = !sey; mat.needsUpdate = true; }
    });
  }
  function tablo() {
    const D = durum();
    const et = (r: typeof RAMPALAR[number]) => `<i class="gz-etik ${r.etiket}">${r.etiket}</i>`;
    const platoE = platoUzunlugu((e, n) => yukseklik(e, n), zHufu, PH.taban, 0, 10, 10);
    const satir = sonuclar.map((r) => {
      const sec = RAMPALAR.find((x) => x.id === r.tur)!;
      const yat = r.n * PH.yukseklik;
      const sigar = (r.tur === 'duz' || r.tur === 'hatnub') ? (yat <= platoE ? '' : ' kotu') : '';
      return `<tr data-rampa="${r.tur}" data-secili="${D.rampa === r.tur}"><td>${sec.ad} ${et(sec)}</td><td>1:${tr(r.n, r.n % 1 ? 1 : 0)}</td><td>${tr(r.uzunluk, 0)} m</td><td>${tr(r.kuvvet / 1000, 1)} kN</td><td><b>${tr(r.kisi, 0)}</b> kişi</td><td>${r.tur === 'ic' ? 'dışarıdan yok' : tr(r.hacim / 1000, 0) + ' bin m³'}</td><td class="${sigar.trim()}">${r.tur === 'ic' ? '—' : '%' + tr(r.oran * 100, r.oran < 0.1 ? 1 : 0)}</td></tr>`;
    }).join('');
    q<HTMLElement>(kok, '[data-gz-tablo]').innerHTML = `<thead><tr><th>Seçenek (aynı taş)</th><th>Eğim</th><th>Yol</th><th>Çekme</th><th>Gereken</th><th>Rampa hacmi</th><th>Hufu'nun hacmi</th></tr></thead><tbody>${satir}</tbody>`;
    const r = rampaSonucu();
    const yat = r.n * PH.yukseklik;
    const th = egimAcisi(r.n);
    const mu = SURTUNME[D.yuzey];
    q<HTMLElement>(kok, '[data-gz-sigma]').innerHTML = (r.tur === 'duz' || r.tur === 'hatnub')
      ? `Doğu yönünde plato Hufu'nun yüzünden yalnız ≈${tr(platoE, 0)} m uzanıyor (bugünkü arazi verisine göre); bu rampanın yatay uzunluğu ${tr(yat, 0)} m. ${yat > platoE ? 'Rampanın taban kısmı platonun dışında, yamacın aşağısında kalıyor; orada dolgunun yüksekliği daha da artar ve hacim burada yazandan büyük olur.' : 'Rampa platonun içine sığıyor.'}`
      : r.tur === 'dolanan' ? 'Dolanan rampa yapının yüzüne yaslandığı için platoda yer sorunu yok; hacmi benim geometrik ilk yaklaşımımdır, köşe dönüşlerini ve üstteki daralmayı hesaba katmadım.' : 'İç rampa tamamen yapının içinde; eğimini bilmiyorum, 1:10 aldım. Bu bir spekülasyon.';
    q<HTMLElement>(kok, '[data-gz-kutle-yazi]').textContent = `${tr(D.kutle / 1000, 1)} ton`;
    q<HTMLElement>(kok, '[data-gz-kisigucu-yazi]').textContent = `${tr(D.kisiGucu, 0)} N`;
    q<HTMLElement>(kok, '[data-gz-egim-yazi]').textContent = `${tr(nHarita[D.rampa], nHarita[D.rampa] % 1 ? 1 : 0)} (${tr(Math.atan(1 / nHarita[D.rampa]) / RAD, 1)}°)`;
    q<HTMLElement>(kok, '[data-gz-genislik-yazi]').textContent = `${D.genislik} m`;
    q<HTMLElement>(kok, '[data-gz-kisi-yazi]').textContent = `${kisiSayisiNe()} kişi`;
    const kisiK = q<HTMLInputElement>(kok, '[data-gz-kisi]'); kisiK.disabled = D.kisi === 0; if (D.kisi === 0) kisiK.value = String(Math.min(600, r.kisi));
    void th; void mu;
  }
  function cekBilgi(metin: string) { q<HTMLElement>(kok, '[data-gz-cek-bilgi]').innerHTML = metin; }
  function rampaTasiYerlestir() {
    if (!rampaYol) return;
    const r = yolNokta(rampaYol, cek.s);
    const k = tasBoyut();
    tasKutu.scale.set(1.8 * k, 1.8 * k, 1.1 * k);
    tasKutu.position.set(r.p[0], r.p[1], zHufu + r.p[2] + 0.55 * k);
    tasKutu.rotation.z = Math.atan2(r.t[1], r.t[0]);
    tasMal.color.set(durum().tas === 'tura' ? '#f2ecd6' : '#cdb98b');
    tekne.visible = false;
    mTas.position.copy(tasKutu.position).setZ(tasKutu.position.z + 6);
  }
  function cekDurdur() { cek.oynuyor = false; cancelAnimationFrame(cek.raf); }
  function cekBasla() {
    if (!rampaYol) return;
    cekDurdur();
    if (cek.s >= rampaYol.uzunluk - 0.5 || cek.s <= 0) cek.s = 0;
    cek.oynuyor = true; cek.t0 = performance.now();
    const hizli = animAcik();
    const hiz = rampaYol.uzunluk / (hizli ? 14 : 0.01); // m/s (gösterim hızı: çekme tam yetince 14 sn'de tepe)
    let onceki = performance.now(), durgun = 0;
    const f = (now: number) => {
      if (olu || !cek.oynuyor) return;
      const dt = Math.min(0.1, (now - onceki) / 1000); onceki = now;
      const t = yolNokta(rampaYol!, cek.s).t;
      const th = Math.asin(Math.max(-1, Math.min(1, t[2])));
      const D = durum();
      const hrk = tasHareketi(D.kutle, th, SURTUNME[D.yuzey], kisiSayisiNe() * D.kisiGucu);
      cek.hareket = hrk.durum;
      if (hrk.durum === 'yukari') { cek.s += hiz * dt; durgun = 0; }
      else if (hrk.durum === 'kayiyor') { cek.s -= hiz * dt * 1.4; durgun = 0; }
      else durgun += dt;
      rampaTasiYerlestir(); iste();
      if (cek.s >= rampaYol!.uzunluk) { cek.s = rampaYol!.uzunluk; cek.oynuyor = false; cekBilgi(`Taş tepeye çıktı: ${kisiSayisiNe()} kişi, ${rampaYol!.uzunluk > 0 ? tr(rampaYol!.uzunluk, 0) : ''} m yol.`); rampaTasiYerlestir(); iste(); return; }
      if (cek.s <= 0 && hrk.durum === 'kayiyor') { cek.s = 0; cek.oynuyor = false; cekBilgi('Taş kaydı, en aşağıya indi: eğim sürtünme açısını aştı ve çekme yetmedi.'); rampaTasiYerlestir(); iste(); return; }
      if (hrk.durum === 'duruyor' && durgun > 1.2) { cek.oynuyor = false; const gerek = rampaSonucu().kisi; cekBilgi(`Taş yerinden oynamıyor: ${kisiSayisiNe()} kişi yetmiyor, bu eğimde en az <b>${gerek}</b> kişi gerekiyor.`); return; }
      if (hrk.durum === 'kayiyor') cekBilgi('Taş geri kayıyor: sürtünme onu tutamıyor ve çekme yetmiyor.');
      cek.raf = requestAnimationFrame(f);
    };
    cek.raf = requestAnimationFrame(f);
  }
  function rampaDegisti(kur = false) {
    rampaHesapla(); tablo();
    if (kur) rampaKur();
    cekDurdur(); cek.s = 0; rampaTasiYerlestir(); cekBilgi(''); iste();
  }
  q<HTMLElement>(kok, '[data-gz-tablo]').addEventListener('click', (ev) => {
    const tr2 = (ev.target as HTMLElement).closest<HTMLElement>('tr[data-rampa]'); if (!tr2) return;
    ayarla({ rampa: tr2.dataset.rampa as RampaTur });
    q<HTMLInputElement>(kok, '[data-gz-egim]').value = String(nHarita[durum().rampa]);
    rampaDegisti(true); kameraGit(3);
  });
  const baglaKay = (s: string, f: (v: number) => void) => q<HTMLInputElement>(kok, s).addEventListener('input', (e) => { f(+(e.target as HTMLInputElement).value); });
  baglaKay('[data-gz-kutle]', (v) => { ayarla({ kutle: v }); rampaDegisti(); });
  baglaKay('[data-gz-kisigucu]', (v) => { ayarla({ kisiGucu: v }); rampaDegisti(); });
  baglaKay('[data-gz-egim]', (v) => { nHarita[durum().rampa] = v; rampaDegisti(true); });
  baglaKay('[data-gz-genislik]', (v) => { ayarla({ genislik: v }); rampaDegisti(true); });
  baglaKay('[data-gz-kisi]', (v) => { ayarla({ kisi: v }); tablo(); });
  q<HTMLSelectElement>(kok, '[data-gz-yuzey]').addEventListener('change', (e) => { ayarla({ yuzey: (e.target as HTMLSelectElement).value as 'islak' | 'kuru' }); rampaDegisti(); });
  q<HTMLInputElement>(kok, '[data-gz-kisi-oto]').addEventListener('change', (e) => {
    const oto = (e.target as HTMLInputElement).checked;
    ayarla({ kisi: oto ? 0 : Math.max(1, rampaSonucu().kisi - 1) });
    const kk = q<HTMLInputElement>(kok, '[data-gz-kisi]'); if (!oto) kk.value = String(durum().kisi);
    tablo();
  });
  q(kok, '[data-gz-cek]').addEventListener('click', cekBasla);
  q(kok, '[data-gz-cek-basa]').addEventListener('click', () => { cekDurdur(); cek.s = 0; rampaTasiYerlestir(); cekBilgi(''); iste(); });

  // ——— Durak 4: tempo ve büyüme ———
  function ilerlemeUygula() {
    const p = durum().adim === 4 ? Math.max(0.001, durum().ilerleme) : 1;
    const s2 = Math.cbrt(p);
    pirGrup.children[0]?.scale.setScalar(s2);
    iste();
  }
  function tempoYaz() {
    const D = durum();
    const t = tempo(BLOK_SAYISI, D.uretimYil, D.gunlukSaat);
    const r = rampaSonucu();
    const tirmanisDk = (rampaYol ? rampaYol.uzunluk : r.uzunluk) / HIZ_YURUYUS / 60;
    const eszamanli = tirmanisDk / t.dkBasina;
    const s2 = Math.cbrt(Math.max(0.001, D.ilerleme));
    q<HTMLElement>(kok, '[data-gz-uretim-yazi]').textContent = `${D.uretimYil} yıl`;
    q<HTMLElement>(kok, '[data-gz-gunluk-yazi]').textContent = `${D.gunlukSaat} saat`;
    q<HTMLElement>(kok, '[data-gz-ilerleme-yazi]').textContent = `hacmin %${tr(D.ilerleme * 100, 0)}'i · yükseklik ${tr(PH.yukseklik * s2, 0)} m · ${tr(D.ilerleme * D.uretimYil, 1)}. yıl`;
    q<HTMLElement>(kok, '[data-gz-tempo]').innerHTML = `${tr(BLOK_SAYISI / 1e6, 1)} milyon taş / ${D.uretimYil} yıl: günde ≈<b>${tr(t.gunlukBlok, 0)}</b> taş, saatte ≈<b>${tr(t.saatlikBlok, 0)}</b>, yani her <b>${tr(t.dkBasina, 1)} dakikada bir</b> taş yerine oturmalı (günde ${D.gunlukSaat} saat, yılda 365 gün sayarak; tatil ve kötü hava dahil değil, bu yüzden gerçek tempo bundan hızlı olmalı). ${r.tur === 'ic' ? '' : `Seçili rampada (${RAMPALAR.find((x) => x.id === r.tur)!.ad.toLowerCase()}) bir taşın tepeye çıkışı ${tr(HIZ_YURUYUS, 1)} m/s yürüyüş hızıyla (temsilî) ≈${tr(tirmanisDk, 0)} dakika; bu tempoyu tutmak için rampada aynı anda ≈<b>${tr(eszamanli, 0)}</b> taşın hareket hâlinde olması gerekir.`}`;
  }
  baglaKay('[data-gz-uretim]', (v) => { ayarla({ uretimYil: v }); tempoYaz(); });
  baglaKay('[data-gz-gunluk]', (v) => { ayarla({ gunlukSaat: v }); tempoYaz(); });
  baglaKay('[data-gz-ilerleme]', (v) => { ayarla({ ilerleme: v }); tempoYaz(); ilerlemeUygula(); });

  // ——— Durak 5: kuzeyi bul ———
  const DIREK_H = 5; // m, temsilî
  const kzGrup = new THREE.Group(); kzGrup.visible = false; sahne.add(kzGrup);
  const levha = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: '#d9c590', roughness: 1 }));
  levha.position.set(0, 0, zHufu + 0.05); levha.receiveShadow = true; kzGrup.add(levha);
  const direk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, DIREK_H, 12), new THREE.MeshStandardMaterial({ color: '#5a4630', roughness: 0.9 }));
  direk.rotation.x = Math.PI / 2; direk.position.set(0, 0, zHufu + DIREK_H / 2); direk.castShadow = true; kzGrup.add(direk);
  const kazikGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.7, 10); kazikGeo.rotateX(Math.PI / 2);
  const kazikMal = new THREE.MeshStandardMaterial({ color: '#b3402f', roughness: 0.8 });
  const kazikGrup = new THREE.Group(); kzGrup.add(kazikGrup);
  const matGunYol = new LineMaterial({ color: 0x3f8fb0, linewidth: 2, worldUnits: false });
  const matUydur = new LineMaterial({ color: 0x2e7a3c, linewidth: 3, worldUnits: false });
  const matGercek = new LineMaterial({ color: 0x888888, linewidth: 2, worldUnits: false, dashed: true, dashSize: 1.2, gapSize: 0.8 });
  lineMats.push(matGunYol, matUydur, matGercek);
  const mUc = isaret('#3f8fb0', 0.016); mUc.visible = false; kzGrup.add(mUc);
  let gunYolu: Line2 | null = null, uydurCizgi: Line2 | null = null, gercekKuzey: Line2 | null = null;
  const kzRastgele = rastgele(20260);
  const ucuHesapla = (saat: number) => golgeUcu(cagMO(durum().yil), durum().gun, saat, GIZA.hufu.enlem, DIREK_H);
  function kzCiz() {
    const D = durum();
    [gunYolu, uydurCizgi, gercekKuzey].forEach((l) => { if (l) { kzGrup.remove(l); l.geometry.dispose(); } });
    gunYolu = uydurCizgi = gercekKuzey = null;
    // gölge ucunun gün boyu yolu
    const pts: number[] = [];
    for (let h = 0; h <= 24; h += 0.1) { const u = ucuHesapla(h); if (u && Math.hypot(u.e, u.k) < 38) pts.push(u.e, u.k, zHufu + 0.25); }
    if (pts.length >= 6) { const g = new LineGeometry(); g.setPositions(pts); gunYolu = new Line2(g, matGunYol); gunYolu.renderOrder = 6; matGunYol.depthTest = false; kzGrup.add(gunYolu); }
    // gerçek kuzey (kesikli)
    { const g = new LineGeometry(); g.setPositions([0, -25, zHufu + 0.25, 0, 25, zHufu + 0.25]); gercekKuzey = new Line2(g, matGercek); gercekKuzey.computeLineDistances(); gercekKuzey.renderOrder = 6; matGercek.depthTest = false; kzGrup.add(gercekKuzey); }
    // kazıklar
    kazikGrup.children.slice().forEach((c) => kazikGrup.remove(c));
    for (const k of D.kazik) { const m = new THREE.Mesh(kazikGeo, kazikMal); m.position.set(k.e, k.k, zHufu + 0.35); m.castShadow = true; kazikGrup.add(m); }
    // uydurulan doğrunun dikmesi (kuzey çizgisi)
    const fit = dogruUydur(D.kazik);
    if (fit) {
      const mE2 = D.kazik.reduce((a, b) => a + b.e, 0) / D.kazik.length, mK2 = D.kazik.reduce((a, b) => a + b.k, 0) / D.kazik.length;
      const th = Math.atan(fit.egim); // doğu doğrusunun açısı
      const kx = -Math.sin(th), ky = Math.cos(th); // dikme (kuzey) yönü
      const g = new LineGeometry(); g.setPositions([mE2 - kx * 25, mK2 - ky * 25, zHufu + 0.3, mE2 + kx * 25, mK2 + ky * 25, zHufu + 0.3]);
      uydurCizgi = new Line2(g, matUydur); uydurCizgi.renderOrder = 7; matUydur.depthTest = false; kzGrup.add(uydurCizgi);
    }
    kzYaz(); iste();
  }
  function kzGuncelleUc() {
    const u = ucuHesapla(durum().saat);
    if (u && Math.hypot(u.e, u.k) < 60) { mUc.visible = true; mUc.position.set(u.e, u.k, zHufu + 0.6); } else mUc.visible = false;
  }
  function kzYaz() {
    const D = durum();
    q<HTMLElement>(kok, '[data-gz-hata-yazi]').textContent = `${tr(D.hataCm, 1)} cm`;
    const fit = dogruUydur(D.kazik);
    const kutu = q<HTMLElement>(kok, '[data-gz-kuzey]');
    const Hmetre = PH.taban * Math.tan((HUFU_SAPMA_DK / 60) * RAD);
    if (!fit) { kutu.innerHTML = `Direk ${DIREK_H} m (temsilî). Mavi çizgi gölge ucunun gün boyu çizdiği yol; ${D.kazikGun === 'ekinoks' ? 'ekinoksta düz bir doğu–batı çizgisi' : 'gündönümünde eğri bir yay'}. Kazıkları gölge ucuna çak, çizgiyi ben çekeyim. Karşılaştırma için Hufu'nun kenarları gerçek kuzeyden ≈${tr(HUFU_SAPMA_DK, 1)}′ sapar (230 m'de ≈${tr(Hmetre * 100, 0)} cm).`; return; }
    const ad = Math.abs(fit.sapmaDk);
    const kenar = PH.taban * Math.tan((ad / 60) * RAD);
    kutu.innerHTML = `${D.kazik.length} kazık. Çizgim doğu–batıdan <b>${tr(ad, 1)}′</b> saptı (230 m'lik kenarda ≈${tr(kenar * 100, 0)} cm); kazıkların çizgiden dağılması ≈${tr(fit.artik * 100, 1)} cm. Hufu'nun kenarları ≈<b>${tr(HUFU_SAPMA_DK, 1)}′</b> sapar (≈${tr(Hmetre * 100, 0)} cm). ${ad <= HUFU_SAPMA_DK * 1.5 ? 'Bu denemede Hufu\u2019nun sapmasına yakın bir sonuç çıktı.' : 'Bu denemede Hufu\u2019nun doğruluğunu tutturamadım.'} Aynı elle yeniden dene: sonuç kazık sayısına ve elin hatasına göre değişiyor.`;
  }
  function kazikEkle(saat: number) {
    const u = ucuHesapla(saat);
    if (!u) return false;
    const h = durum().hataCm / 100;
    ayarla({ kazik: [...durum().kazik, { e: u.e + normal(kzRastgele) * h, k: u.k + normal(kzRastgele) * h }] });
    return true;
  }
  function kzGun(g: 'ekinoks' | 'gundonumu') {
    const gun = g === 'ekinoks' ? 0 : Math.round(yazGunu(cagMO(durum().yil)));
    ayarla({ kazikGun: g, gun, kazik: [] });
    gunK.value = String(Math.round(gun)); // üst çubuk (365'e kadar)
    kok.querySelectorAll<HTMLButtonElement>('[data-gz-kgun]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.gzKgun === g)));
    kzCiz(); kzGuncelleUc();
  }
  kok.querySelectorAll<HTMLButtonElement>('[data-gz-kgun]').forEach((b) => b.addEventListener('click', () => kzGun(b.dataset.gzKgun as 'ekinoks' | 'gundonumu')));
  baglaKay('[data-gz-hata]', (v) => { ayarla({ hataCm: v }); kzYaz(); });
  q(kok, '[data-gz-kazik]').addEventListener('click', () => { if (kazikEkle(durum().saat)) kzCiz(); else q<HTMLElement>(kok, '[data-gz-kuzey]').textContent = 'Güneş ufka çok yakın; gölge ucu belirsiz. An kaydırıcısını gündüze getir.'; });
  q(kok, '[data-gz-kazik-gun]').addEventListener('click', () => {
    let ilk = -1, son = -1;
    for (let h = 0; h <= 24; h += 0.05) { const u = gunesUfuk(cagMO(durum().yil), durum().gun, h, GIZA.hufu.enlem); if (u.yuk > 10) { if (ilk < 0) ilk = h; son = h; } }
    if (ilk < 0) return;
    ayarla({ kazik: [] });
    for (let i = 0; i < 7; i++) kazikEkle(ilk + ((son - ilk) * i) / 6);
    kzCiz();
  });
  q(kok, '[data-gz-kazik-sil]').addEventListener('click', () => { ayarla({ kazik: [] }); kzCiz(); });
  etiket('Direk <i>(temsilî, 5 m)</i>', 'sicak kz', () => new THREE.Vector3(0, 0, zHufu + DIREK_H + 1), () => durum().adim === 5);
  etiket('Gerçek kuzey', 'soluk kucuk kz', () => new THREE.Vector3(0, 25, zHufu + 1), () => durum().adim === 5);

  // ——— Durak 6: tepeden bak, yürü ———
  const Y = { yaw: 0.3, pitch: 0, e: 260, n: -330, tuslar: new Set<string>(), raf: 0 };
  const yuruKutu = q<HTMLElement>(kok, '[data-gz-yuru]');
  function yuruKamera() {
    const cp = Math.cos(Y.pitch);
    const z = Math.max(yukseklik(Y.e, Y.n), 0) + 1.7;
    kamera.position.set(Y.e, Y.n, z);
    const dir = new THREE.Vector3(Math.sin(Y.yaw) * cp, Math.cos(Y.yaw) * cp, Math.sin(Y.pitch));
    kamera.lookAt(kamera.position.clone().add(dir));
    kontrol.target.copy(kamera.position).addScaledVector(dir, 10);
  }
  function piramitIci(e: number, n: number) {
    const P = [{ e: 0, n: 0, b: PH.taban }, { e: pHafre.e, n: pHafre.k, b: PIRAMITLER.hafre.taban }, { e: pMen.e, n: pMen.k, b: PIRAMITLER.menkaure.taban }];
    return P.some((p) => Math.abs(e - p.e) < p.b / 2 + 2 && Math.abs(n - p.n) < p.b / 2 + 2);
  }
  function yuruDongu() {
    cancelAnimationFrame(Y.raf);
    let onceki = performance.now();
    const f = (now: number) => {
      if (olu || !A.yuru) return;
      const dt = Math.min(0.08, (now - onceki) / 1000); onceki = now;
      const T = Y.tuslar;
      const ileri = (T.has('ileri') ? 1 : 0) - (T.has('geri') ? 1 : 0), yan = (T.has('sag') ? 1 : 0) - (T.has('sol') ? 1 : 0);
      if (ileri || yan) {
        const v = 14 * dt;
        const dx = (Math.sin(Y.yaw) * ileri + Math.cos(Y.yaw) * yan) * v, dy = (Math.cos(Y.yaw) * ileri - Math.sin(Y.yaw) * yan) * v;
        if (!piramitIci(Y.e + dx, Y.n)) Y.e += dx;
        if (!piramitIci(Y.e, Y.n + dy)) Y.n += dy;
        yuruKamera(); iste();
      }
      if (T.size) Y.raf = requestAnimationFrame(f);
    };
    Y.raf = requestAnimationFrame(f);
  }
  const tusHarita: Record<string, string> = { ArrowUp: 'ileri', w: 'ileri', W: 'ileri', ArrowDown: 'geri', s: 'geri', S: 'geri', ArrowLeft: 'sol', a: 'sol', A: 'sol', ArrowRight: 'sag', d: 'sag', D: 'sag' };
  const tusAsagi = (e: KeyboardEvent) => { if (!A.yuru || !gorunur) return; const k = tusHarita[e.key]; if (!k) return; e.preventDefault(); if (!Y.tuslar.has(k)) { Y.tuslar.add(k); yuruDongu(); } };
  const tusYukari = (e: KeyboardEvent) => { const k = tusHarita[e.key]; if (k) Y.tuslar.delete(k); };
  document.addEventListener('keydown', tusAsagi); document.addEventListener('keyup', tusYukari);
  yuruKutu.querySelectorAll<HTMLButtonElement>('[data-gz-yon]').forEach((b) => {
    const k = b.dataset.gzYon!;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); Y.tuslar.add(k); yuruDongu(); });
    const birak = () => { Y.tuslar.delete(k); };
    b.addEventListener('pointerup', birak); b.addEventListener('pointercancel', birak); b.addEventListener('lostpointercapture', birak);
  });
  let surukle: { x: number; y: number } | null = null;
  const tuval = renderer.domElement;
  const pDown = (e: PointerEvent) => { if (A.yuru) { surukle = { x: e.clientX, y: e.clientY }; tuval.setPointerCapture(e.pointerId); } };
  const pMove = (e: PointerEvent) => { if (!A.yuru || !surukle) return; Y.yaw += (e.clientX - surukle.x) * 0.005; Y.pitch = Math.max(-1.2, Math.min(1.2, Y.pitch - (e.clientY - surukle.y) * 0.005)); surukle = { x: e.clientX, y: e.clientY }; yuruKamera(); iste(); };
  const pUp = () => { surukle = null; };
  tuval.addEventListener('pointerdown', pDown); tuval.addEventListener('pointermove', pMove); tuval.addEventListener('pointerup', pUp); tuval.addEventListener('pointercancel', pUp);
  function geziModu(m: 'kus' | 'yuru') {
    ayarla({ gezi: m });
    kok.querySelectorAll<HTMLButtonElement>('[data-gz-gezi]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.gzGezi === m)));
    yuruKutu.hidden = m !== 'yuru';
    q<HTMLElement>(kok, '[data-gz-gezi-not]').textContent = m === 'yuru' ? 'Sürükleyerek bak; yürümek için okları, WASD tuşlarını ya da düğmeleri kullan. Göz yüksekliği 1,7 m.' : 'Sürükle: döndür, tekerlek: yaklaş.';
    if (m === 'yuru') {
      A.yuru = true; kontrol.enabled = false; cancelAnimationFrame(A.tw);
      Y.yaw = Math.atan2(-Y.e, -Y.n); Y.pitch = 0.12;
      yuruKamera(); iste();
    } else {
      A.yuru = false; kontrol.enabled = true; Y.tuslar.clear();
      kameraGit(6);
    }
  }
  kok.querySelectorAll<HTMLButtonElement>('[data-gz-gezi]').forEach((b) => b.addEventListener('click', () => geziModu(b.dataset.gzGezi as 'kus' | 'yuru')));

  // ——— Durak değişimi ———
  const dugmeler = [...kok.querySelectorAll<HTMLButtonElement>('[data-gz-adim]')];
  const paneller = [...kok.querySelectorAll<HTMLElement>('[data-gz-panel]')];
  const cumle = q<HTMLElement>(kok, '[data-gz-cumle]');
  function yuruyusuBitir() {
    if (!A.yuru) return;
    A.yuru = false; kontrol.enabled = true; Y.tuslar.clear(); cancelAnimationFrame(Y.raf);
    ayarla({ gezi: 'kus' });
    kok.querySelectorAll<HTMLButtonElement>('[data-gz-gezi]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.gzGezi === 'kus')));
    yuruKutu.hidden = true;
  }
  function adimGit(n: number, anlik = false) {
    const onceki = durum().adim;
    durustur(); cekDurdur(); yuruyusuBitir();
    ayarla({ adim: n });
    dugmeler.forEach((b) => { b.setAttribute('aria-pressed', String(+b.dataset.gzAdim! === n)); });
    paneller.forEach((p) => { p.hidden = +p.dataset.gzPanel! !== n; });
    cumle.textContent = n === 2 && durum().tas === 'cekirdek' ? 'Çekirdek taşı nehre hiç girmiyor; Merer\u2019in günlüğü Tura taşını anlatır. Nehir için Tura taşını seç.' : ADIM_CUMLE[n];
    // sahne öğelerinin durağa göre görünürlüğü
    const yol = n <= 2;
    cizgiler.forEach((l) => { l.visible = yol; });
    mTura.visible = yol && durum().tas === 'tura'; mOcak.visible = yol; mLiman.visible = yol && !!rotaBilgi.liman && durum().tas === 'tura';
    mTas.visible = n <= 3; tasKutu.visible = n <= 3; if (n > 3) tekne.visible = false;
    rampaGrup.visible = n === 3;
    kzGrup.visible = n === 5; pirGrup.visible = n !== 5;
    if (onceki === 5 && n !== 5) { ayarla({ gun: 0 }); gunK.value = '0'; q<HTMLElement>(kok, '[data-gz-gun-yazi]').textContent = '+0 gün'; }
    if (n === 3) { rampaHesapla(); rampaKur(); cek.s = 0; tablo(); rampaTasiYerlestir(); cekBilgi(''); }
    else if (n <= 2) { tasiYerlestir(); }
    if (n === 4) { rampaHesapla(); if (!rampaYol) rampaKur(); tablo(); tempoYaz(); }
    ilerlemeUygula(); piramitOpaklik();
    if (n === 5) { const g = durum().kazikGun; ayarla({ gun: g === 'ekinoks' ? 0 : Math.round(yazGunu(cagMO(durum().yil))) }); gunK.value = String(Math.round(durum().gun)); kzCiz(); kzGuncelleUc(); }
    golgeKutu(n === 5 ? 60 : 520);
    gunes.target.position.set(0, 0, n === 5 ? zHufu : 60);
    gunesGuncelle();
    if (n === 6) { geziModu('kus'); }
    kameraGit(n, anlik);
    durumYazisi(); iste();
  }
  dugmeler.forEach((b) => b.addEventListener('click', () => { if (!b.disabled) adimGit(+b.dataset.gzAdim!); }));
  kok.querySelectorAll<HTMLButtonElement>('[data-gz-tas]').forEach((b) => b.addEventListener('click', () => {
    const t = b.dataset.gzTas as Tas;
    durustur(); konumS = 0;
    ayarla({ tas: t });
  }));
  q(kok, '[data-gz-yola]').addEventListener('click', yolaCik);
  q(kok, '[data-gz-yola2]').addEventListener('click', yolaCik);
  q(kok, '[data-gz-basa]').addEventListener('click', () => { durustur(); konumS = 0; tasiYerlestir(); durumYazisi(); iste(); });

  // denetimler
  const yilK = q<HTMLInputElement>(kok, '[data-gz-yil]');
  const gunK = q<HTMLInputElement>(kok, '[data-gz-gun]');
  const saatK = q<HTMLInputElement>(kok, '[data-gz-saat]');
  const seviyeK = q<HTMLInputElement>(kok, '[data-gz-seviye]');
  const kapliK = q<HTMLInputElement>(kok, '[data-gz-kapli]');
  yilK.value = String(durum().yil); gunK.value = String(durum().gun); saatK.value = String(durum().saat); seviyeK.value = String(durum().seviye); kapliK.checked = durum().kaplama;
  yilK.addEventListener('input', () => { const v = parseInt(yilK.value, 10); if (v >= 1 && v <= 6000) ayarla({ yil: v }); });
  gunK.addEventListener('input', () => ayarla({ gun: +gunK.value }));
  saatK.addEventListener('input', () => ayarla({ saat: +saatK.value }));
  seviyeK.addEventListener('input', () => ayarla({ seviye: +seviyeK.value }));
  kapliK.addEventListener('change', () => ayarla({ kaplama: kapliK.checked }));
  let seviyeBeklet = 0;
  const cik = abone((p) => {
    if (p.yil !== undefined || p.gun !== undefined || p.saat !== undefined) {
      gunesGuncelle();
      q<HTMLElement>(kok, '[data-gz-gun-yazi]').textContent = `+${Math.round(durum().gun)} gün`;
      q<HTMLElement>(kok, '[data-gz-saat-yazi]').textContent = saatYazi(durum().saat);
    }
    if (p.seviye !== undefined) {
      cancelAnimationFrame(seviyeBeklet);
      seviyeBeklet = requestAnimationFrame(() => { taskinHesapla(durum().seviye); rotaKur(); konumS = Math.min(konumS, toplamUzun()); tasiYerlestir(); durumYazisi(); iste(); });
    }
    if (p.tas !== undefined) {
      seciliYaz(); rotaKur(); tasiYerlestir();
      if (durum().adim <= 2) { adimGit(durum().adim); }
      durumYazisi();
    }
    if (p.kaplama !== undefined) piramitlariKur();
    iste();
  });
  function seciliYaz() { kok.querySelectorAll<HTMLElement>('[data-gz-tas]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.gzTas === durum().tas))); }

  // tam ekran
  const tamBtn = q<HTMLButtonElement>(kok, '[data-gz-tam]');
  const tamDegisti = () => { tamBtn.setAttribute('aria-pressed', String(document.fullscreenElement === kok)); setTimeout(boyutla, 50); };
  if (!document.fullscreenEnabled) tamBtn.hidden = true;
  tamBtn.addEventListener('click', () => { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen?.({ navigationUI: 'hide' }); });
  document.addEventListener('fullscreenchange', tamDegisti);

  // ——— Çizim ———
  function boyutla() {
    const w = kap.clientWidth, h = kap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    kamera.aspect = w / h; kamera.updateProjectionMatrix();
    lineMats.forEach((m) => m.resolution.set(w, h));
    iste();
  }
  function kare() {
    bekliyor = 0;
    if (!gorunur || document.hidden || olu) return;
    if (!A.yuru) kontrol.update();
    const d = kamera.position.distanceTo(kontrol.target);
    kamera.near = A.yuru ? 0.5 : Math.max(1, d * 0.003); kamera.far = Math.max(A.yuru ? 30000 : 8000, d * 12); kamera.updateProjectionMatrix();
    kamera.updateMatrixWorld();
    renderer.render(sahne, kamera);
    etiketleriYerlestir();
  }
  const izleyici = new ResizeObserver(boyutla); izleyici.observe(kap);
  const gozlem = new IntersectionObserver((g) => { gorunur = g[g.length - 1].isIntersecting; if (gorunur) iste(); }); gozlem.observe(kap);
  const gorunurluk = () => { if (!document.hidden) iste(); };
  document.addEventListener('visibilitychange', gorunurluk);
  kontrol.addEventListener('change', iste);

  // ——— Kurulum ———
  taskinHesapla(durum().seviye);
  piramitlariKur();
  rotaKur();
  seciliYaz();
  q<HTMLElement>(kok, '[data-gz-gun-yazi]').textContent = `+${durum().gun} gün`;
  q<HTMLElement>(kok, '[data-gz-saat-yazi]').textContent = saatYazi(durum().saat);
  yukleYazi.hidden = true;
  adimGit(1, true);
  tasiYerlestir();
  boyutla();

  ayrilirkenYap(() => {
    olu = true;
    cancelAnimationFrame(bekliyor); cancelAnimationFrame(A.tw); cancelAnimationFrame(A.anim); cancelAnimationFrame(seviyeBeklet); cekDurdur(); cancelAnimationFrame(Y.raf);
    document.removeEventListener('keydown', tusAsagi); document.removeEventListener('keyup', tusYukari);
    cik(); izleyici.disconnect(); gozlem.disconnect();
    document.removeEventListener('visibilitychange', gorunurluk);
    document.removeEventListener('fullscreenchange', tamDegisti);
    if (document.fullscreenElement === kok) void document.exitFullscreen();
    kontrol.dispose();
    sahne.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose?.();
    });
    lineMats.forEach((m) => m.dispose());
    renderer.dispose(); renderer.domElement.remove(); etiketKap.innerHTML = '';
  });

  (kok as HTMLElement & { __gz?: unknown }).__gz = {
    A, Y, adimGit, iste, yolaCik, cekBasla, kzGun, kazikEkle, kzCiz, geziModu, ilerlemeUygula, rampaSonucu, rotaBilgi: () => rotaBilgi, kamera, kontrol,
    ciz: () => { gorunur = true; kontrol.update(); kamera.updateMatrixWorld(); renderer.render(sahne, kamera); etiketleriYerlestir(); },
    konum: (s: number) => { konumS = s; tasiYerlestir(); durumYazisi(); },
    toplam: toplamUzun,
  };
  void C; void (null as unknown as Piramit);
}
