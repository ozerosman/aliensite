// EVREN GEZGİNİ · Galaksiler ve evrenin sınırı (v0.35). gezgin-yildiz.ts gibi gezgin.ts'in kayan merkezini kullanır:
// konumlar çift duyarlıkta tutulur, her kare odak çıkarılıp 1/uzaklık ile çarpılır. Yeni sahne YOK; aynı kamera Samanyolu'ndan evrenin ufkuna uzanır.
//
// ÜÇ SINIF, ELE ALINIŞLARI FARKLI (kartta ve etiketlerde ayrı yazılır):
//   ÖLÇÜLEN  konum (RA, Dek), kırmızıya kayma, K kadiri, eksen oranı, grup üyeliği (2MRS, Lambert 2020); Yerel Grup cüceleri (LVDB, CC0).
//   MODEL    büyük galaksilerin çizimi (şekil, kollar, toz), kozmik ağ (Zel'dovich), ufuk ve CMB kabuğu, Samanyolu'nun dışarıdan görünüşü.
//   VARSAYIM düzlük, Planck 2018 parametreleri, uzaklığı yalnız kırmızıya kaymadan çıkan galaksilerin Hubble akışına uyduğu.
// Fotoğraf yok: galaksiler ölçülen parametrelerinden çizilir.
import * as THREE from 'three';
import { diskHaritasi, PC_AB, yildizEkliptik, galaktikEkliptik, MERKEZ, DISK } from './galaksi';
import type { V3 } from './yorunge';
import type { Secilebilir, CizGirdi, GalaksiKart } from './gezgin-yildiz';
import {
  PLANCK, Z_CMB, esHareketliUzaklik, geriBakis, zUzaklıktan, uzaklikHizdan, evrenUfku, ufukA, olcekCarpani, zamanA, evrenYasi, zHizdan, yayilmaUzakligi, hubbleUzunlugu, H0_SH0ES_NOT,
} from './kozmoloji';
import { aletBul } from './teleskop-optik';
import { sinirKadir, bortle, yuzeyParlakligi, type DerinSatir } from './teleskop-gece';

const DER = Math.PI / 180;
const MPC_AB = 1e6 * PC_AB;
const sm = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sahneV = (v: V3, F: V3, k: number): [number, number, number] => [(v[0] - F[0]) * k, (v[2] - F[2]) * k, -(v[1] - F[1]) * k];
const tr = (x: number, b = 3) => String(+x.toPrecision(b)).replace('.', ',').replace('-', '−');
const BU_GECE = '/astronomi/teleskop/bu-gece/';

// ---------- Veri türleri ----------
interface EvrenJson {
  n: number; gruplar: [number, number, number, number, number, number, number, string][]; adlar: Record<string, string>;
  olculen: Record<string, [number, number]>; olculen_kod: Record<string, string>; istatistik: { toplam: number; olculen_uzaklik: number; grup_uyesi: number };
  kaynaklar: string[]; adres: string;
}
interface YerelJson { satirlar: [string, string, number, number, number, number | null, number | null, number | null, number | null, string, string][] }
interface AgJson { L: number; n: number; yontem: string }

/** Elle girilen büyük galaksiler. Konum ve uzaklık kaynaklı; yönelim ve boy RC3'ten ve makalelerden HATIRLANARAK girildi, yaklaşık. */
interface BuyukSpec {
  id: string; ad: string; tur: string; ra: number; dec: number; kpc: number; dkpc: number; kaynakD: string; R: number; incl: number; pa: number; yakin: 1 | -1;
  narm: number; pitch: number; bulge: number; disk: number; yass: number; bar?: number; seed?: number; renk: [number, number, number][]; n: number; bilgi: string;
}
const BUYUK: BuyukSpec[] = [
  { id: 'g-m31', ad: 'Andromeda (M31)', tur: 'sarmal galaksi', ra: 10.6847, dec: 41.2690, kpc: 785, dkpc: 25, kaynakD: 'McConnachie ve ark. 2005 (kırmızı dev kolu ucu)', R: 21.7, incl: 77, pa: 38, yakin: 1, narm: 2, pitch: 9 * DER, bulge: 1.3, disk: 0.8, yass: 1, bar: 0.25, seed: 1.3,
    renk: [[1, 0.8, 0.5], [0.62, 0.78, 1], [0.95, 0.88, 0.7]], n: 36000, bilgi: 'Yerel Grup\'un en büyük galaksisi. Samanyolu\'na saniyede yüzlerce kilometreyle yaklaşıyor; yaklaşık 4–5 milyar yıl sonra ikisi birleşmeye başlayacak.' },
  { id: 'g-m33', ad: 'Üçgen Galaksisi (M33)', tur: 'sarmal galaksi', ra: 23.4621, dec: 30.6602, kpc: 809, dkpc: 24, kaynakD: 'McConnachie ve ark. 2005 (kırmızı dev kolu ucu)', R: 8.3, incl: 56, pa: 23, yakin: 1, narm: 2, pitch: 22 * DER, bulge: 0.15, disk: 0.9, yass: 1, bar: 0, seed: 4.1,
    renk: [[1, 0.85, 0.6], [0.55, 0.78, 1], [0.8, 0.88, 1]], n: 14000, bilgi: 'Yerel Grup\'un üçüncü büyük galaksisi; çubuğu ve çıkıntısı yok, genç mavi yıldız bölgeleri dolu.' },
  { id: 'g-lmc', ad: 'Büyük Macellan Bulutu', tur: 'cüce düzensiz galaksi (çubuklu)', ra: 78.76, dec: -69.19, kpc: 49.59, dkpc: 0.5, kaynakD: 'Local Volume Database (Pace 2025)', R: 4.7, incl: 34, pa: 139, yakin: 1, narm: 1, pitch: 25 * DER, bulge: 0.1, disk: 0.8, yass: 1, bar: 0.7, seed: 2.2,
    renk: [[1, 0.85, 0.6], [0.6, 0.8, 1], [0.85, 0.9, 1]], n: 9000, bilgi: 'Samanyolu\'nun en büyük uydusu. Samanyolu\'nun çekimiyle biçimi bozulmuş; tek belirgin kolu var.' },
  { id: 'g-smc', ad: 'Küçük Macellan Bulutu', tur: 'cüce düzensiz galaksi', ra: 16.25, dec: -72.42, kpc: 62.09, dkpc: 0.6, kaynakD: 'Local Volume Database (Pace 2025)', R: 2.9, incl: 0, pa: 45, yakin: 1, narm: 0, pitch: 0.3, bulge: 0.1, disk: 0.9, yass: 0.55, bar: 0.2, seed: 6.4,
    renk: [[1, 0.9, 0.7], [0.7, 0.85, 1], [0.9, 0.93, 1]], n: 5000, bilgi: 'Büyük Macellan Bulutu ile birlikte Samanyolu\'nun çevresinde dolanıyor; ikisinin arasında hidrojenden bir köprü uzanıyor.' },
];
const R_MW = DISK.kenar / 1000; // kpc

// ---------- Yardımcılar ----------
function aralik<T>(a: T[], f: (x: T, i: number) => number) { let m = Infinity; a.forEach((x, i) => { m = Math.min(m, f(x, i)); }); return m; }
void aralik;

/** Galaksinin kendi eksenleri (ekliptik): m ana eksen, w küçük eksen, n disk normali. */
function eksenler(ra: number, dec: number, pa: number, incl: number, yakin: 1 | -1): { m: THREE.Vector3; w: THREE.Vector3; n: THREE.Vector3 } {
  const r = new THREE.Vector3(...yildizEkliptik(ra, dec, 1)).normalize();
  const kutup = new THREE.Vector3(...yildizEkliptik(0, 90, 1));
  const dogu = new THREE.Vector3().crossVectors(kutup, r).normalize();
  const kuzey = new THREE.Vector3().crossVectors(r, dogu).normalize();
  const m = kuzey.clone().multiplyScalar(Math.cos(pa * DER)).addScaledVector(dogu, Math.sin(pa * DER)).normalize();
  const p = new THREE.Vector3().crossVectors(r, m).normalize();
  const n = r.clone().multiplyScalar(-Math.cos(incl * DER)).addScaledVector(p, yakin * Math.sin(incl * DER)).normalize();
  const w = new THREE.Vector3().crossVectors(n, m).normalize();
  return { m, w, n };
}
const ekliptikSahne = (v: THREE.Vector3) => new THREE.Vector3(v.x, v.z, -v.y);

// ---------- Galaksi çizimi: ölçeklenebilir düzlem + yıldız bulutu ----------
const GAL_V = `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GAL_F = `varying vec2 vP; uniform float guc, pitch, narm, bulge, disk, yass, bar, seed, ton, kucuk, poz, haritali; uniform sampler2D diskH; uniform vec3 cCek, cKol, cDisk;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.7); a *= 0.5; } return s; }
  void main(){
    vec2 p = vec2(vP.x, vP.y / max(yass, 0.05)); float r = length(p); if (r > 1.0) discard;
    float th = atan(p.y, p.x);
    float n1 = fbm(p * 5.0 + seed), n2 = fbm(p * 13.0 + seed * 1.7);
    float kenar = 1.0 - smoothstep(0.72, 1.0, r);
    float b = bulge * 0.55 * exp(-pow(r / 0.085, 0.85));
    float bx = p.x * cos(seed) + p.y * sin(seed), by = -p.x * sin(seed) + p.y * cos(seed);
    float cub = bar * exp(-(pow(bx / 0.20, 2.0) + pow(by / 0.055, 2.0)));
    float d = disk * exp(-r / 0.30);
    float ph = narm * (th - log(max(r, 0.04) / 0.10) / tan(pitch)) + 1.7 * (n1 - 0.5);
    float kol = narm > 0.5 ? pow(0.5 + 0.5 * cos(ph), 1.4) * (0.55 + 0.45 * n2) * smoothstep(0.05, 0.2, r) : 0.35 + 0.5 * n1;
    float toz = narm > 0.5 ? pow(0.5 + 0.5 * cos(ph + 0.85), 4.0) * smoothstep(0.07, 0.22, r) * exp(-r / 0.6) * (0.5 + 0.8 * n2) : 0.25 * smoothstep(0.35, 0.8, n2);
    float hiN = haritali > 0.5 ? vn(p * 95.0 + 7.0) * 0.55 + vn(p * 41.0) * 0.5 : vn(p * 34.0 + seed * 3.0);
    vec3 h3 = haritali > 0.5 ? texture2D(diskH, vP * 0.5 + 0.5 + (vec2(n1, n2) - 0.5) * 0.012).rgb : vec3(0.0);
    if (haritali > 0.5) { kol = h3.r * (0.6 + 0.8 * n2); toz = h3.g * (0.35 + 1.1 * n2) * smoothstep(0.05, 0.2, r); cub = bar * h3.b; }
    float hii = narm > 0.5 ? pow(smoothstep(0.62, 0.95, hiN), 2.0) * kol * d * smoothstep(0.12, 0.3, r) : 0.0;
    vec3 c = cCek * (b + 0.8 * cub) + cDisk * d * 0.42 * (0.8 + 0.4 * n1) + cKol * d * (0.28 + 1.05 * kol) * 0.9;
    c *= 1.0 - 0.65 * clamp(toz, 0.0, 1.0);
    c += vec3(1.0, 0.38, 0.62) * hii * ton * 5.0;
    c += vec3(0.45, 0.6, 1.0) * 0.02 * exp(-r / 0.7);
    c *= kenar;
    vec3 ort = cCek * 0.5 + cDisk * 0.35 + cKol * 0.25;
    vec3 leke = ort * exp(-r * r * 7.0) * (bulge * 0.6 + disk * 0.5) * 1.4;
    c = mix(c, leke, kucuk);
    c = vec3(1.0) - exp(-c * poz);
    gl_FragColor = vec4(c * guc, 1.0);
  }`;
const NOKTA_V = `attribute vec3 renk; varying vec3 vR; uniform float dpr, boy; void main(){ vR = renk; gl_PointSize = boy * dpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NOKTA_F = `varying vec3 vR; uniform float guc; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d) * 0.9 * guc; if (a < 0.01) discard; gl_FragColor = vec4(vR, a); }`;

interface Buyuk {
  spec: BuyukSpec; merkez: V3; // AB, ekliptik
  mesh: THREE.Mesh; pts: THREE.Points | null; q: THREE.Quaternion; Rab: number; obj: Secilebilir;
  eks: { m: THREE.Vector3; w: THREE.Vector3; n: THREE.Vector3 };
}

function gokNoktalari(s: BuyukSpec, ek: ReturnType<typeof eksenler>): THREE.Points {
  let tohum = 0x9e3779b9 ^ s.id.length * 7919; // tekrarlanabilir
  const rnd = () => { tohum = (tohum + 0x6d2b79f5) | 0; let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const N = Math.round(s.n / 7), P = new Float32Array(N * 3), C = new Float32Array(N * 3);
  const topB = s.bulge * 0.1 * 0.1 * 6, topD = s.disk * 0.27 * 0.27;
  const pBulge = 0.35 * topB / (topB + topD);
  for (let i = 0; i < N; i++) {
    let x: number, y: number, z: number, c: number[];
    if (rnd() < pBulge) { x = gauss() * 0.075; y = gauss() * 0.075 * s.yass; z = gauss() * 0.045; c = s.renk[0]; }
    else {
      let R = 2;
      while (R > 0.94) R = -0.27 * (Math.log(1 - rnd()) + Math.log(1 - rnd()));
      let th = rnd() * 2 * Math.PI;
      let arm = 0;
      if (s.narm > 0.5 && rnd() < 0.55) {
        const k = Math.floor(rnd() * s.narm);
        th = (2 * Math.PI * k) / s.narm + Math.log(Math.max(R, 0.03) / 0.12) / Math.tan(s.pitch) + gauss() * 0.22;
        arm = 1;
      }
      x = R * Math.cos(th); y = R * Math.sin(th) * s.yass; z = gauss() * 0.012;
      c = arm ? s.renk[1] : s.renk[2];
    }
    const g = 0.6 + 0.4 * Math.pow(rnd(), 3);
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    C[i * 3] = c[0] * g; C[i * 3 + 1] = c[1] * g; C[i * 3 + 2] = c[2] * g;
  }
  void ek;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('renk', new THREE.BufferAttribute(C, 3));
  const mal = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dpr: { value: 1 }, boy: { value: 2.4 }, guc: { value: 0 } }, vertexShader: NOKTA_V, fragmentShader: NOKTA_F });
  const pts = new THREE.Points(geo, mal);
  pts.frustumCulled = false;
  return pts;
}

// ---------- 2MRS / Yerel Grup / ağ noktaları ----------
const GAL_PTS_V = `attribute float par; attribute float cap; attribute float tip; attribute float ba; attribute float ang; attribute float uye; uniform float sec; varying float vA; varying float vT; varying float vBa; varying float vAng; varying float vPx;
  uniform float dpr, pb, olcek, guc, fiz, minpx, maxpx, harita;
  void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float z = max(-mv.z, 1e-12);
    // fiz=1: par = log10(L/L*); görünür parlaklık ∝ L/d², z sahne birimidir (k ile ölçekli): gerçek uzaklık d = z / olcek (Mpc). Harita bakışında hepsi okunur olsun diye sabit parlaklığa geçilir (yalnız görünürlük için).
    float fizik = clamp(0.8 + 0.4 * (par - 2.0 * log(z / olcek) / 2.302585), 0.5, 1.0);
    float harit = clamp(0.78 + 0.22 * par, 0.55, 1.0);
    float b = fiz > 0.5 ? mix(fizik, harit, harita) : par;
    float px = cap * olcek / z * pb; vPx = px; vT = tip; vBa = ba; vAng = ang;
    // Bir grup seçiliyken üyeleri öne çıkar, ardındaki ve önündeki galaksiler kısılır (yalnız görünürlük)
    float bizden = sec < 0.5 ? 1.0 : (abs(uye - sec) < 0.5 ? 1.0 : 0.16);
    gl_PointSize = clamp(px, minpx, maxpx) * dpr * (sec > 0.5 && bizden > 0.5 ? 1.7 : 1.0); vA = guc * b * bizden; gl_Position = projectionMatrix * mv; }`;
const GAL_PTS_F = `varying float vA; varying float vT; varying float vBa; varying float vAng; varying float vPx;
  void main(){
    vec2 c = (gl_PointCoord - 0.5) * 2.0; c.y = -c.y;
    float ca = cos(vAng), sa = sin(vAng); vec2 q = vec2(ca * c.x + sa * c.y, -sa * c.x + ca * c.y); q.y /= max(vBa, 0.35);
    float r = length(q); if (r > 1.0) discard;
    vec3 col;
    if (vT < 0.5) { float a = exp(-pow(r, 0.5) * 2.5); col = vec3(1.0, 0.80, 0.50) * a * 1.5; }
    else if (vT < 1.5) {
      float core = exp(-r * r * 38.0), disk = exp(-r * 3.0);
      if (vPx > 10.0) { float th = atan(q.y, q.x); float arm = 0.5 + 0.5 * cos(2.0 * (th - 3.2 * log(max(r, 0.04)))); disk *= mix(1.0, 0.4 + 0.9 * arm, smoothstep(10.0, 30.0, vPx)); }
      col = (vec3(1.0, 0.82, 0.55) * core * 1.1 + vec3(0.48, 0.70, 1.0) * disk * 0.95) * 1.5;
    } else { float a = exp(-r * r * 4.0) * 0.8; col = vec3(0.72, 0.82, 1.0) * a; }
    col *= 1.0 - smoothstep(0.82, 1.0, r);
    if (max(col.r, max(col.g, col.b)) * vA < 0.012) discard;
    gl_FragColor = vec4(col, vA);
  }`;
const AG_V = `varying float vA; uniform float dpr, guc, r0, r1, r2, r3; void main(){ float r = length(position); vA = guc * smoothstep(r0, r1, r) * (1.0 - smoothstep(r2, r3, r)); gl_PointSize = 1.9 * dpr; gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const AG_F = `varying float vA; uniform vec3 renk; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.1, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(renk, a); }`;
const KABUK_V = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const KABUK_F = `varying vec3 vN; varying vec3 vV; uniform vec3 renk; uniform float guc, kat; void main(){ float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6); gl_FragColor = vec4(renk, guc * kat * (0.012 + 0.55 * rim)); }`;

export interface EvrenDurum { t: number; a: number; yas: number; z0: number; ufukGpc: number; cmbGpc: number | null; ayakta: string; parmak: boolean; bagli: string; dusen: number; cizilen: number; atilan: number }

export interface EvrenKatman {
  hazir: Promise<void>;
  nesneler: Secilebilir[];
  ciz(g: CizGirdi): void;
  /** Ekran noktasına en yakın galaksi (14 px içinde) */
  sec(x: number, y: number): Secilebilir | null;
  bul(id: string): Secilebilir | null;
  ayarla(o: { tGyr?: number; parmak?: boolean; ag?: boolean; ufuk?: boolean; bant?: boolean }): void;
  durum(): EvrenDurum;
  /** Samanyolu modelinin ve yıldız katmanının sönmesi için 0..1 çarpan (uzaktan galaksi çizimi devralır) */
  mwKatsayi(uzPc: number): number;
  temizle(): void;
}

export function evrenKatmaniKur(a: { sahne: THREE.Scene; etiketKap: HTMLElement; veriYolu: string; dpr: number; secildi: (n: Secilebilir) => void; kirli: () => void; yilBugun: () => number }): EvrenKatman {
  const { sahne, etiketKap } = a;
  const kok = new THREE.Group(); kok.renderOrder = -4; sahne.add(kok);
  const hepsi: { dispose(): void }[] = [];
  const kayit = <T extends { dispose(): void }>(x: T): T => { hepsi.push(x); return x; };

  // ---------- Durum ----------
  let tGyr = evrenYasi(); let olcekA = 1; let parmak = false; let agAcik = true, ufukAcik = true, bantAcik = true;
  let N = 0;
  let cz = new Int32Array(0), raA = new Uint16Array(0), decA = new Int16Array(0), Kk = new Int16Array(0), rr = new Int16Array(0), grA = new Uint16Array(0), drA = new Uint16Array(0), baA = new Uint8Array(0);
  let X = new Float64Array(0), Cc = new Float64Array(0), Dm = new Float64Array(0); // Mpc, Güneş merkezli ekliptik
  let durumD = new Uint8Array(0); // 0 çizilmez, 1 ölçülen uzaklık, 2 grup uzaklığı, 3 yalnız kırmızıya kayma
  let cizilen = 0, atilan = 0, dusen = 0;
  let ev: EvrenJson | null = null; let yg: YerelJson | null = null; let ag: AgJson | null = null; let agBuf: Float32Array | null = null; let derin: DerinSatir[] = [];
  const grupBul = new Map<number, number>(); let grupMerkez: Float64Array = new Float64Array(0);
  let agYapi: THREE.Points | null = null, galPts: THREE.Points | null = null, galGeo: THREE.BufferGeometry | null = null, cuceNok: THREE.Points | null = null;
  let grupHalkalari: THREE.LineLoop[] = [];
  let kabukUfuk: THREE.Mesh | null = null, kabukCmb: THREE.Mesh | null = null, halkalar: THREE.LineLoop[] = [], bantCizgi: THREE.LineLoop[] = [];
  const buyukler: Buyuk[] = []; let ozel: Buyuk | null = null;
  const nesneler: Secilebilir[] = [];
  let ref: V3 = [0, 0, 0]; // ayakta duran galaksinin bağlı sisteminin merkezi, Mpc
  let refAd = 'Samanyolu'; let refId = 'mw'; let kirliKonum = true; let sonG: CizGirdi | null = null;
  const cuceler: { ad: string; key: string; yer: V3; kpc: number; MV: number | null; rh: number | null }[] = [];
  const etiketler: { el: HTMLButtonElement; yer: () => V3; kosul: () => boolean; n: () => Secilebilir; id: string | null; oncelik: number }[] = [];
  const gecici = new THREE.Vector3();
  const dTab = new Float64Array(601); // cz 0..30000 km/s, adım 50
  for (let i = 0; i <= 600; i++) dTab[i] = uzaklikHizdan(i * 50);
  const dHiz = (v: number) => { const x = Math.max(0, Math.min(599.999, v / 50)), i = Math.floor(x); return dTab[i] + (dTab[i + 1] - dTab[i]) * (x - i); };
  const NEX = aletBul('nexstar127');

  // ---------- Veri ----------
  const hazir = (async () => {
    try {
      const [j, y, g, ab, bb, dj] = await Promise.all([
        fetch(`${a.veriYolu}evren.json`).then((r) => r.json() as Promise<EvrenJson>),
        fetch(`${a.veriYolu}yerel-grup.json`).then((r) => r.json() as Promise<YerelJson>),
        fetch(`${a.veriYolu}kozmik-ag.json`).then((r) => r.json() as Promise<AgJson>),
        fetch(`${a.veriYolu}galaksiler.bin`).then((r) => r.arrayBuffer()),
        fetch(`${a.veriYolu}kozmik-ag.bin`).then((r) => r.arrayBuffer()),
        fetch(`${a.veriYolu}derin.json`).then((r) => r.json() as Promise<DerinSatir[]>),
      ]);
      ev = j; yg = y; ag = g; agBuf = new Float32Array(bb); derin = dj;
      kur(ab);
    } catch { /* ağ yoksa katman boş kalır */ }
  })();

  function kur(ab: ArrayBuffer) {
    N = ev!.n;
    let o = 0;
    const al = <T extends ArrayBufferView>(C: new (b: ArrayBuffer, off: number, len: number) => T, bayt: number) => { const x = new C(ab, o, N); o += N * bayt; return x; };
    cz = al(Int32Array, 4); raA = al(Uint16Array, 2); decA = al(Int16Array, 2); Kk = al(Int16Array, 2); rr = al(Int16Array, 2); grA = al(Uint16Array, 2); drA = al(Uint16Array, 2); baA = al(Uint8Array, 1);
    ev!.gruplar.forEach((g, i) => grupBul.set(g[0], i));
    grupMerkez = new Float64Array(ev!.gruplar.length * 3);
    ev!.gruplar.forEach((g, i) => { const D = dHiz(g[3]); const p = yildizEkliptik(g[1], g[2], D); grupMerkez.set(p, i * 3); });
    X = new Float64Array(N * 3); Cc = new Float64Array(N * 3); Dm = new Float64Array(N); durumD = new Uint8Array(N);
    const buyukIdx = new Set<number>([0, 5]); // M31, M33 (galaksiler.bin sırası): çizimleri ayrı
    void buyukIdx;
    uzakliklariKur();
    yerelGrupKur(); buyukleriKur(); bulutlariKur(); halkalariKur(); kabuklariKur(); etiketleriKur();
    a.kirli();
  }

  /** Her galaksinin Mpc cinsinden konumu: ölçülmüş uzaklık > grup uzaklığı (parmak kapalıyken) > kırmızıya kayma. */
  function uzakliklariKur() {
    cizilen = 0; atilan = 0; dusen = 0;
    for (let i = 0; i < N; i++) {
      const ra = raA[i] / 100, dec = decA[i] / 100;
      let D = 0, d = 0;
      const olc = ev!.olculen[String(i)];
      const gi = grA[i] ? grupBul.get(grA[i]) : undefined;
      if (olc) { D = olc[0] / 1000; d = 1; }
      else if (gi !== undefined && !parmak) { D = dHiz(ev!.gruplar[gi][3]); d = 2; }
      else if (gi !== undefined && parmak) { D = dHiz(cz[i]); d = 3; }
      else if (cz[i] >= 1500) { D = dHiz(cz[i]); d = 3; }
      if (d === 0) { dusen++; durumD[i] = 0; continue; }
      if (cz[i] > 30000 && d === 3) { atilan++; durumD[i] = 0; continue; } // çok hızlı aykırı satırlar haritayı ölçeklemesin
      Dm[i] = D; durumD[i] = d; cizilen++;
      // Küme içindeki derinlik ölçülmedi: hepsi grubun uzaklığında dursa küme yandan bakınca levha gibi görünür.
      // Yaklaşık küresel dağılım için R200/2 genişliğinde, tohumlu bir sapma (MODEL); karttaki uzaklık grubunki kalır.
      let sap = 0;
      if (d === 2 && gi !== undefined && ev!.gruplar[gi][4] >= 5) {
        const u = Math.max(1e-6, hash01(i * 7 + 3)), v = hash01(i * 11 + 5), r2 = ev!.gruplar[gi][6];
        sap = Math.max(-r2, Math.min(r2, 0.5 * r2 * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)));
      }
      const p = yildizEkliptik(ra, dec, D + sap);
      X.set(p, i * 3);
      // bağlı sistem merkezi: Lambert grubu (≥ 5 üye) → grup merkezi; Yerel Grup (< 1,6 Mpc) → Güneş; yoksa kendisi
      const g = gi !== undefined && ev!.gruplar[gi][4] >= 5 ? gi : undefined;
      if (D < 1.6) Cc.set([0, 0, 0], i * 3);
      else if (g !== undefined) Cc.set([grupMerkez[g * 3], grupMerkez[g * 3 + 1], grupMerkez[g * 3 + 2]], i * 3);
      else Cc.set(p, i * 3);
    }
    kirliKonum = true;
  }

  function yerelGrupKur() {
    for (const s of yg!.satirlar) {
      const [key, ad, ra, dec, kpc, MV, rh] = s;
      if (key === 'lmc' || key === 'smc') continue;
      const p = yildizEkliptik(ra, dec, kpc * 1000);
      cuceler.push({ ad, key, yer: [p[0] * PC_AB, p[1] * PC_AB, p[2] * PC_AB], kpc, MV, rh });
    }
    const n = cuceler.length, P = new Float32Array(n * 3), par = new Float32Array(n), cap = new Float32Array(n), tip2 = new Float32Array(n).fill(2), ba2 = new Float32Array(n).fill(1), ang2 = new Float32Array(n);
    cuceler.forEach((c, i) => {
      const e = sahneYerel(c.yer); P[i * 3] = e[0]; P[i * 3 + 1] = e[1]; P[i * 3 + 2] = e[2];
      par[i] = 0.35 + 0.4 * Math.max(0, Math.min(1, c.MV === null ? 0.3 : (-c.MV - 6) / 12));
      cap[i] = (c.rh !== null ? Math.max(0.05, (2 * c.kpc * Math.tan((c.rh / 60) * DER) * 1000) / 1000) : 0.2) / 1000; // Mpc: yarı ışık çapı (kpc → Mpc)
    });
    const geo = kayit(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('par', new THREE.BufferAttribute(par, 1)); geo.setAttribute('cap', new THREE.BufferAttribute(cap, 1));
    geo.setAttribute('tip', new THREE.BufferAttribute(tip2, 1)); geo.setAttribute('ba', new THREE.BufferAttribute(ba2, 1)); geo.setAttribute('ang', new THREE.BufferAttribute(ang2, 1));
    cuceNok = new THREE.Points(geo, kayit(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dpr: { value: a.dpr }, pb: { value: 1 }, olcek: { value: 1 }, guc: { value: 0 }, fiz: { value: 0 }, minpx: { value: 7 }, maxpx: { value: 40 }, harita: { value: 0 }, sec: { value: 0 } }, vertexShader: GAL_PTS_V, fragmentShader: GAL_PTS_F })));
    cuceNok.frustumCulled = false; cuceNok.renderOrder = -4; kok.add(cuceNok);
    cuceler.forEach((c, i) => {
      if (c.kpc > 450 || (c.MV !== null && c.MV > -12) ) return; // etiketli: yalnız parlak olanlar
      void i;
    });
  }
  /** Ekliptik AB → ekliptik Mpc (yerel çerçeve Güneş merkezli) → sahne ekseni (x, z, −y) */
  const sahneYerel = (v: V3): [number, number, number] => [v[0] / MPC_AB, v[2] / MPC_AB, -v[1] / MPC_AB];

  function buyukleriKur() {
    for (const s of BUYUK) {
      const merkez = yildizEkliptik(s.ra, s.dec, s.kpc * 1000).map((x) => x * PC_AB) as V3;
      const ek = eksenler(s.ra, s.dec, s.pa, s.incl, s.yakin);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ekliptikSahne(ek.m), ekliptikSahne(ek.w), ekliptikSahne(ek.n)));
      const mal = kayit(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { haritali: { value: 0 }, diskH: { value: null }, bar: { value: s.bar ?? 0 }, seed: { value: s.seed ?? 1 }, ton: { value: 0.5 }, kucuk: { value: 0 }, poz: { value: 1.25 }, guc: { value: 0 }, pitch: { value: s.pitch }, narm: { value: s.narm }, bulge: { value: s.bulge }, disk: { value: s.disk }, yass: { value: s.yass }, cCek: { value: new THREE.Color(...s.renk[0]) }, cKol: { value: new THREE.Color(...s.renk[1]) }, cDisk: { value: new THREE.Color(...s.renk[2]) } },
        vertexShader: GAL_V, fragmentShader: GAL_F }));
      const mesh = new THREE.Mesh(kayit(new THREE.PlaneGeometry(2, 2)), mal);
      mesh.frustumCulled = false; mesh.renderOrder = -4; mesh.visible = false; kok.add(mesh);
      const pts = gokNoktalari(s, ek); pts.visible = false; pts.renderOrder = -4; (pts.material as THREE.ShaderMaterial).uniforms.dpr.value = a.dpr; kok.add(pts); kayit(pts.geometry); kayit(pts.material as THREE.Material);
      const Rab = s.R * 1000 * PC_AB;
      const obj: Secilebilir = {
        id: s.id, ad: s.ad, tur: s.tur, olcu: 'olculen', yer: merkez, pc: s.kpc * 1000, dpc: s.dkpc * 1000, yaricap: Rab, min: Rab * 0.02,
        bilgi: s.bilgi, kaynak: `konum ve uzaklık: ${s.kaynakD}; boy ve yönelim yaklaşık (RC3 ve makalelerden, bu oturumda yeniden doğrulanmadı); çizim bir modeldir`,
        galaksi: kartYap(s, merkez),
      };
      buyukler.push({ spec: s, merkez, mesh, pts, q, Rab, obj, eks: ek });
      nesneler.push(obj);
    }
  }

  function kartYap(s: BuyukSpec, _m: V3): GalaksiKart {
    const D = s.kpc / 1000;
    const k: GalaksiKart = {
      tur: s.tur, turOlcu: 'olculen', uzakMpc: D, uzakKaynak: `ölçülen · ${s.kaynakD}`, yaricapKpc: s.R, boyKaynak: 'D25 yarıçapı, yaklaşık (RC3\'ten hatırlanarak)',
      z: null, zNot: 'kırmızıya kayma bu uzaklıkta anlamlı değil: galaksinin kendi hareketi baskın', geriBakisGyr: (D * 1e6 * 3.2615638) / 1e9, bugunMpc: D, yayilmaMpc: D,
      ozel: [], nexstar: nexstarKart(s.ra, s.dec, null, D, s.R),
    };
    if (s.id === 'g-m31') {
      k.ozel = [
        ['Güneş\'e göre hız', '−301 ± 1 km/s (görüş doğrultusunda, yaklaşan) · van der Marel ve Guhathakurta 2008'],
        ['Samanyolu merkezine göre hız', 'radyal −109,3 ± 4,4 km/s (yaklaşan), teğetsel 17,0 km/s · van der Marel ve ark. 2012, ApJ 753, 8'],
        ['Neden iki sayı?', 'Güneş Samanyolu\'nun içinde yaklaşık 220 km/s ile Andromeda\'ya doğru da gidiyor; Güneş\'e göre hızdan bu payı çıkarınca galaksilerin birbirine yaklaşma hızı çıkar.'],
      ];
    }
    return k;
  }

  /** NexStar 127 SLT ile görünürlük: karanlık gökte (Bortle 4), yüzey parlaklığı ölçütüyle; ayrıntılı gece hesabı "Bu gece" sayfasında. */
  function nexstarKart(ra: number, dec: number, K: number | null, Dmpc: number, Rkpc: number | null): GalaksiKart['nexstar'] {
    let satir: DerinSatir | null = null, dm = 0.03;
    const cd = Math.cos(dec * DER);
    for (const s of derin) { if (s[1] !== 'G' && s[1] !== 'GPair' && s[1] !== 'GTrpl') continue; const d = Math.hypot((s[2] - ra) * cd, s[3] - dec); if (d < dm) { dm = d; satir = s; } }
    const mlim = sinirKadir(NEX, 4), sky = bortle(4).sqm;
    let V: number | null = null, sb: number | null = null, maj = 1, kaynak: 'OpenNGC' | 'tahmin' = 'tahmin';
    if (satir && satir[4] != null) { V = satir[4]; sb = yuzeyParlakligi(satir); maj = satir[6] ?? 1; kaynak = 'OpenNGC'; }
    else if (K !== null) { V = K + 3; maj = Math.max(0.3, (2 * Math.atan((Rkpc ?? 10) / (Dmpc * 1000)) / DER) * 60 * 0.4); sb = V + 2.5 * Math.log10((Math.PI / 4) * maj * maj * 3600); }
    if (V === null) return { kolay: null, V: null, kaynak: 'tahmin', baglanti: null, not: 'parlaklık bilinmiyor' };
    const nokta = maj <= 3, fark = mlim - V;
    let k = 0;
    if (nokta && fark >= 1) k = fark >= 4 ? 3 : fark >= 2.5 ? 2 : 1;
    else if (sb != null) { const c = sky - sb; k = c >= -1.5 ? 3 : c >= -2.6 ? 2 : c >= -3.6 ? 1 : 0; if (k === 0 && fark >= 6) k = 1; }
    else k = fark >= 4 ? 3 : fark >= 2.5 ? 2 : fark >= 1 ? 1 : 0;
    const link = satir && k > 0 ? `${BU_GECE}?alet=nexstar127&hedef=${encodeURIComponent(satir[0])}` : null;
    return { kolay: k as 0 | 1 | 2 | 3, V, kaynak, baglanti: link, not: kaynak === 'tahmin' ? 'V kadiri K bandından tahmin (V ≈ K + 3); güvenilmez' : '' };
  }

  // ---------- Bulutlar: 2MRS, kozmik ağ ----------
  const hash01 = (n: number) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  /** MODEL: 2MRS bu galaksilerin biçim türünü içermiyor. Tür, morfoloji–yoğunluk ilişkisinden tahmin edilir: zengin gruplarda eliptik oranı yüksek, alanda sarmal baskın. 0 = eliptik, 1 = sarmal. */
  function tipTahmin(i: number): number {
    const gi = grA[i] ? grupBul.get(grA[i]) : undefined; const nm = gi !== undefined ? ev!.gruplar[gi][4] : 1;
    const pE = 0.18 + 0.5 * Math.min(1, Math.max(0, (nm - 6) / 54));
    return hash01(i * 7 + 3) < pE ? 0 : 1;
  }
  function bulutlariKur() {
    const geo = kayit(new THREE.BufferGeometry());
    const par = new Float32Array(N), cap = new Float32Array(N), tipA = new Float32Array(N), baF = new Float32Array(N), angF = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      tipA[i] = tipTahmin(i); baF[i] = Math.max(0.35, baA[i] / 100 || 0.8); angF[i] = hash01(i * 3 + 1) * Math.PI;
      const K = Kk[i] / 100, D = Math.max(Dm[i], 1e-3);
      const MK = K - 5 * Math.log10((D * 1e6) / 10);
      par[i] = -0.4 * (MK + 23.4); // log10(L_K / L*), L* için M_K ≈ −23,4 (yaklaşık)
      cap[i] = Math.max(0.01, (2 * D * Math.tan((Math.pow(10, rr[i] / 100) * 0.5) * DER / 3600)) * 0.8); // Mpc: K=20 eş-parlaklık çapının ~0,8'i
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('par', new THREE.BufferAttribute(par, 1)); geo.setAttribute('cap', new THREE.BufferAttribute(cap, 1));
    geo.setAttribute('tip', new THREE.BufferAttribute(tipA, 1)); geo.setAttribute('ba', new THREE.BufferAttribute(baF, 1)); geo.setAttribute('ang', new THREE.BufferAttribute(angF, 1));
    const uyeA = new Float32Array(N); for (let i = 0; i < N; i++) { const gi = grA[i] ? grupBul.get(grA[i]) : undefined; uyeA[i] = gi === undefined ? 0 : gi + 1; }
    geo.setAttribute('uye', new THREE.BufferAttribute(uyeA, 1));
    galGeo = geo;
    galPts = new THREE.Points(geo, kayit(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dpr: { value: a.dpr }, pb: { value: 1 }, olcek: { value: 1 }, guc: { value: 0 }, fiz: { value: 1 }, minpx: { value: 3.6 }, maxpx: { value: 96 }, harita: { value: 0 }, sec: { value: 0 } }, vertexShader: GAL_PTS_V, fragmentShader: GAL_PTS_F })));
    galPts.frustumCulled = false; galPts.renderOrder = -4; kok.add(galPts);
    // kozmik ağ: 800 Mpc'lik periyodik kutu, 3×3×3 döşeme
    const n1 = ag!.n, T = 27, P = new Float32Array(n1 * T * 3);
    let o = 0;
    for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) for (let iz = -1; iz <= 1; iz++) for (let i = 0; i < n1; i++) {
      const x = agBuf![i * 3] + ix * ag!.L, y = agBuf![i * 3 + 1] + iy * ag!.L, z = agBuf![i * 3 + 2] + iz * ag!.L;
      P[o++] = x; P[o++] = z; P[o++] = -y;
    }
    const g2 = kayit(new THREE.BufferGeometry()); g2.setAttribute('position', new THREE.BufferAttribute(P, 3));
    agYapi = new THREE.Points(g2, kayit(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dpr: { value: a.dpr }, guc: { value: 0 }, r0: { value: 110 }, r1: { value: 300 }, r2: { value: 900 }, r3: { value: 1250 }, renk: { value: new THREE.Color('#9d8bff') } }, vertexShader: AG_V, fragmentShader: AG_F })));
    agYapi.frustumCulled = false; agYapi.renderOrder = -4; kok.add(agYapi);
  }

  function halkaYap(yaricap: number, e1: THREE.Vector3, e2: THREE.Vector3, renk: string, kesikli: boolean): THREE.LineLoop {
    const n = 180, P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const t = (i / n) * 2 * Math.PI; const v = e1.clone().multiplyScalar(Math.cos(t)).addScaledVector(e2, Math.sin(t)).multiplyScalar(yaricap); const s = ekliptikSahne(v); P.set([s.x, s.y, s.z], i * 3); }
    const g = kayit(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const m = kayit(kesikli ? new THREE.LineDashedMaterial({ color: renk, transparent: true, opacity: 0, depthTest: false, depthWrite: false, dashSize: yaricap / 90, gapSize: yaricap / 120, blending: THREE.AdditiveBlending })
      : new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    const l = new THREE.LineLoop(g, m); l.computeLineDistances(); l.frustumCulled = false; l.renderOrder = -4; kok.add(l);
    return l;
  }
  /** Ölçüm sınırı halkaları (300 Mpc) ve Samanyolu'nun gizlediği bant (galaktik enlem ±5° ve ±8°). */
  function halkalariKur() {
    const ex = new THREE.Vector3(1, 0, 0), ey = new THREE.Vector3(0, 1, 0), ez = new THREE.Vector3(0, 0, 1);
    for (const [u, v] of [[ex, ey], [ey, ez], [ez, ex]]) { const h = halkaYap(300, u, v, '#ffd9a8', true); h.userData.taban = 0.3; halkalar.push(h); }
    for (const [u, v] of [[ex, ey], [ey, ez], [ez, ex]]) grupHalkalari.push(halkaYap(1, u, v, '#9fd0ff', true));
    for (const b of [-8, -5, 5, 8]) {
      const n = 240, P = new Float32Array(n * 3), cb = Math.cos(b * DER), sb = Math.sin(b * DER);
      for (let i = 0; i < n; i++) { const l = (i / n) * 2 * Math.PI; const v = galaktikEkliptik([cb * Math.cos(l), cb * Math.sin(l), sb]); P[i * 3] = v[0] * 280; P[i * 3 + 1] = v[2] * 280; P[i * 3 + 2] = -v[1] * 280; }
      const g = kayit(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      const m = kayit(new THREE.LineDashedMaterial({ color: '#ff9d7a', transparent: true, opacity: 0, depthTest: false, depthWrite: false, dashSize: 4, gapSize: 4, blending: THREE.AdditiveBlending }));
      const l = new THREE.LineLoop(g, m); l.computeLineDistances(); l.frustumCulled = false; l.renderOrder = -4; l.userData.taban = Math.abs(b) === 5 ? 0.55 : 0.28; kok.add(l); bantCizgi.push(l);
    }
  }
  function kabuklariKur() {
    const g = kayit(new THREE.SphereGeometry(1, 96, 64));
    const yap = (renk: string) => new THREE.Mesh(g, kayit(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { renk: { value: new THREE.Color(renk) }, guc: { value: 0 }, kat: { value: 1 } }, vertexShader: KABUK_V, fragmentShader: KABUK_F })));
    kabukUfuk = yap('#8fd0ff'); kabukCmb = yap('#ff9a4d');
    for (const k of [kabukUfuk, kabukCmb]) { k.frustumCulled = false; k.renderOrder = -4; k.visible = false; kok.add(k); }
  }

  // ---------- Konum yenileme (ayakta durulan galaksi, genişleme, parmak) ----------
  /** Genişleme: bağlı sistemler sabit, aralarındaki uzaklıklar a ile ölçeklenir. Konum = ref + a·(C − ref) + (X − C). */
  function konumYenile() {
    if (!galGeo) return;
    const pa = galGeo.getAttribute('position') as THREE.BufferAttribute, arr = pa.array as Float32Array, R = olcekA;
    for (let i = 0; i < N; i++) {
      if (!durumD[i]) { arr[i * 3] = arr[i * 3 + 1] = arr[i * 3 + 2] = 1e9; continue; }
      const i3 = i * 3;
      const x = ref[0] + R * (Cc[i3] - ref[0]) + (X[i3] - Cc[i3]) - ref[0];
      const y = ref[1] + R * (Cc[i3 + 1] - ref[1]) + (X[i3 + 1] - Cc[i3 + 1]) - ref[1];
      const z = ref[2] + R * (Cc[i3 + 2] - ref[2]) + (X[i3 + 2] - Cc[i3 + 2]) - ref[2];
      arr[i3] = x; arr[i3 + 1] = z; arr[i3 + 2] = -y;
    }
    pa.needsUpdate = true;
    kirliKonum = false;
  }

  // ---------- Seçilebilir nesneler ----------
  const adAl = (i: number) => ev!.adlar[String(i)] ?? '';
  function galaksiNesnesi(i: number): Secilebilir {
    const ra = raA[i] / 100, dec = decA[i] / 100, D = Dm[i], d = durumD[i], K = Kk[i] / 100;
    const p = yildizEkliptik(ra, dec, D * 1e6);
    const yer: V3 = [p[0] * PC_AB, p[1] * PC_AB, p[2] * PC_AB];
    const rArc = Math.pow(10, rr[i] / 100);
    const Rkpc = D * 1000 * Math.tan((rArc * DER) / 3600);
    const gi = grA[i] ? grupBul.get(grA[i]) : undefined;
    const grup = gi !== undefined ? ev!.gruplar[gi] : null;
    const bilinenAd = adAl(i);
    const ad = bilinenAd || `2MRS galaksisi (${tr(ra, 5)}°, ${dec >= 0 ? '+' : '−'}${tr(Math.abs(dec), 4)}°)`;
    const olcK = ev!.olculen[String(i)];
    const zKos = D > 30 ? zUzaklıktan(D) : null;
    const ozel: [string, string][] = [];
    ozel.push(['Biçim türü', 'MODEL: 2MRS galaksinin türünü vermiyor. Çizimdeki tür, zengin gruplarda eliptiklerin, alanda sarmalların çoğunlukta olduğu istatistikten tahmin edildi; bu galaksi için ölçülmedi.']);
    ozel.push(['Parlaklık', `K kadiri ${tr(K, 3)} (kızılötesi, ölçülen); eksen oranı b/a = ${tr(baA[i] / 100, 2)}`]);
    ozel.push(['Hız (CMB çatısında)', `${tr(cz[i], 4)} km/s (ölçülen, Güneş'in CMB'ye göre hareketi ilk dereceden çıkarıldı)`]);
    if (grup) ozel.push(['Grup', `${grup[7] || 'Lambert 2020 grubu #' + grup[0]} · ${grup[4]} üye · hız dağılımı ${grup[5]} km/s${parmak ? ' · ŞU AN: uzaklık kırmızıya kaymadan, bu yüzden küme boyuna uzuyor (Tanrı\'nın parmakları)' : ' · uzaklık grubun ortak değerinden'}`]);
    if (d === 3 && D < 30) ozel.push(['Dikkat', 'Uzaklık yalnız kırmızıya kaymadan çıktı; bu uzaklıkta galaksinin kendi hızı (yüzlerce km/s) uzaklığı onlarca yüzde bozar.']);
    const z = zKos ?? zHizdan(cz[i]);
    const yayil = D > 30 ? yayilmaUzakligi(z) : D;
    const kart: GalaksiKart = {
      tur: `galaksi · biçim türü TAHMİN: ${tipTahmin(i) === 0 ? 'eliptik (sarımsı çizildi)' : 'sarmal (mavi çizildi)'}`, turOlcu: 'olculen', uzakMpc: D,
      uzakKaynak: d === 1 ? `ölçülen · ${ev!.olculen_kod[String(olcK[1])]}` : d === 2 ? 'grup uzaklığı (grubun hızından, Hubble akışı varsayımı)' : 'YALNIZ kırmızıya kaymadan (Hubble akışı varsayımı, Planck 2018)',
      yaricapKpc: Rkpc, boyKaynak: 'K = 20 mag/arcsec² eş-parlaklık yarıçapı (2MRS r_iso); görünür kenardan büyüktür',
      z, zNot: D > 30 ? 'kozmolojik kırmızıya kayma, uzaklıktan hesaplandı' : 'küçük z: galaksinin kendi hareketi kırmızıya kaymayı bozar',
      geriBakisGyr: D > 30 ? geriBakis(z) : (D * 1e6 * 3.2615638) / 1e9, bugunMpc: D, yayilmaMpc: yayil, ozel,
      nexstar: nexstarKart(ra, dec, K, D, Rkpc),
    };
    const Rab = Math.max(Rkpc, 1) * 1000 * PC_AB;
    return {
      id: `gal-${i}`, ad, tur: 'galaksi', olcu: 'olculen', yer, pc: D * 1e6, dpc: d === 1 ? olcK[0] * 20 : D * 1e6 * 0.1, yaricap: Rab, min: Rab * 0.05,
      bilgi: bilinenAd ? `${bilinenAd}: 2MRS kataloğundaki parlak bir galaksi.` : 'İsimsiz bir 2MRS galaksisi. Adlar telif ve boyut nedeniyle bu sayfaya taşınmadı; yeri ve ölçülen parametreleri kartta.',
      kaynak: 'Huchra ve ark. 2012; Macri ve ark. 2019 (2MRS) · Lambert ve ark. 2020 (grup) · çizim: model', galaksi: kart,
    };
  }
  function grupNesnesi(gi: number): Secilebilir {
    const g = ev!.gruplar[gi];
    const D = dHiz(g[3]);
    const p = yildizEkliptik(g[1], g[2], D * 1e6);
    const Rab = g[6] * MPC_AB;
    const z = zUzaklıktan(D);
    const kart: GalaksiKart = {
      tur: g[4] >= 20 ? 'galaksi kümesi' : 'galaksi grubu', turOlcu: 'olculen', uzakMpc: D, uzakKaynak: 'grubun CMB çatısındaki ortalama hızından (Hubble akışı varsayımı)',
      yaricapKpc: g[6] * 1000, boyKaynak: 'R200: Lambert 2020, virialleşmiş bölgenin yarıçapı (hız dağılımından türetilmiş, ÖLÇÜLEN değil)', z: D > 30 ? z : null, zNot: D > 30 ? '' : 'küçük z: grubun kendi hareketi baskın',
      geriBakisGyr: D > 30 ? geriBakis(z) : (D * 1e6 * 3.2615638) / 1e9, bugunMpc: D, yayilmaMpc: D > 30 ? yayilmaUzakligi(z) : D,
      ozel: [['Üye sayısı', `${g[4]} galaksi (2MRS'te görünenler)`], ['Hız dağılımı', `${g[5]} km/s`], ['Genişleme', 'Bağlı sistem: çekimle bir arada, evren genişlerken küme kendisi genişlemiyor.']],
      nexstar: { kolay: null, V: null, kaynak: 'tahmin', baglanti: null, not: 'küme bütün olarak görülmez; üyeleri tek tek parlak olanlar' },
    };
    return { id: `grp-${g[0]}`, ad: g[7] ? g[7].toLowerCase().replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase('tr')).replace(/ cluster$/i, ' Kümesi').replace(/ group$/i, ' Grubu') : `Galaksi grubu #${g[0]}`, tur: kart.tur, olcu: 'olculen', yer: [p[0] * PC_AB, p[1] * PC_AB, p[2] * PC_AB], pc: D * 1e6, dpc: null, yaricap: Rab, min: Rab * 0.05,
      bilgi: `${g[4]} üyeli ${kart.tur}. Üyelerin gökteki yeri ölçülen; küme içindeki önü arkası ölçülmedi, küresel dağılıma göre model.`, kaynak: 'Lambert ve ark. 2020 (MNRAS 497, 1906), 2MRS grup kataloğu', galaksi: kart };
  }
  function cuceNesnesi(c: (typeof cuceler)[number]): Secilebilir {
    const Rab = Math.max(0.2, (c.rh !== null ? (c.kpc * Math.tan((c.rh / 60) * DER)) : 0.3)) * 1000 * PC_AB;
    const kart: GalaksiKart = { tur: 'cüce galaksi', turOlcu: 'olculen', uzakMpc: c.kpc / 1000, uzakKaynak: 'ölçülen · Local Volume Database (Pace 2025, CC0); kaynak makale ayrıntıda', yaricapKpc: Rab / (1000 * PC_AB), boyKaynak: 'yarı ışık yarıçapı (LVDB)',
      z: null, zNot: 'kırmızıya kayma bu uzaklıkta anlamlı değil', geriBakisGyr: (c.kpc * 1000 * 3.2615638) / 1e9, bugunMpc: c.kpc / 1000, ozel: c.MV !== null ? [['Mutlak kadir', `M_V = ${tr(c.MV, 3)}`]] : [],
      nexstar: { kolay: null, V: null, kaynak: 'tahmin', baglanti: null, not: 'cüce galaksiler yüzey parlaklığı çok düşük olduğundan bu aletle görülmez' } };
    return { id: `cuce-${c.key}`, ad: c.ad, tur: 'cüce galaksi', olcu: 'olculen', yer: c.yer, pc: c.kpc * 1000, dpc: null, yaricap: Rab, min: Rab * 0.1, bilgi: 'Yerel Grup\'un ya da çevresinin küçük bir galaksisi.', kaynak: 'Local Volume Database (Pace 2025, CC0)', galaksi: kart };
  }
  function secimleBul(id: string): Secilebilir | null {
    if (id.startsWith('gal-')) { const i = Number(id.slice(4)); return durumD[i] ? galaksiNesnesi(i) : null; }
    if (id.startsWith('grp-')) { const gi = grupBul.get(Number(id.slice(4))); return gi === undefined ? null : grupNesnesi(gi); }
    if (id.startsWith('cuce-')) { const c = cuceler.find((x) => `cuce-${x.key}` === id); return c ? cuceNesnesi(c) : null; }
    if (id === 'yerel-grup') return yerelGrupNesnesi();
    return buyukler.find((b) => b.spec.id === id)?.obj ?? null;
  }

  // ---------- Etiketler ----------
  function etiketYap(ad: string, renk: string, model: boolean): HTMLButtonElement {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'eg-etiket' + (model ? ' model' : ''); el.style.setProperty('--c', renk); el.innerHTML = '<i></i><span></span>';
    el.querySelector('span')!.textContent = ad; el.hidden = true; etiketKap.append(el); return el;
  }
  function etiketleriKur() {
    const ekle = (ad: string, renk: string, model: boolean, n: () => Secilebilir, yer: () => V3, kosul: () => boolean, oncelik: number, id: string | null) => {
      const el = etiketYap(ad, renk, model); if (id) el.addEventListener('click', () => a.secildi(n())); else el.style.cursor = 'default'; etiketler.push({ el, yer, kosul, n, id, oncelik });
    };
    const guzel = (t: string) => t.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase('tr')).replace(/ cluster$/i, ' Kümesi').replace(/ group$/i, ' Grubu');
    for (const b of buyukler) ekle(b.spec.ad, '#cfe3ff', false, () => b.obj, () => b.merkez, () => galGuc() > 0.05 && sonG !== null && sonG.uzaklik / PC_AB < (b.spec.id === 'g-m31' || b.spec.id === 'g-m33' ? 1.2e7 : 6e5), 0, b.spec.id);
    const sil = (R: () => number, c: () => V3): V3 => { const m = sonG!.kam.matrixWorld.elements; const sx = m[0], sy = m[1], sz = m[2]; const r = R() * MPC_AB, cc = c(); return [cc[0] * MPC_AB + r * sx, cc[1] * MPC_AB - r * sz, cc[2] * MPC_AB + r * sy]; };
    const merkezMpc = (): V3 => ayaktaYeriMpc(sonG!);
    ekle('Gözlenebilir evrenin ufku · model', '#8fd0ff', true, () => buyukler[0].obj, () => sil(() => sonUfuk.Rh, merkezMpc), () => ufukAcik && sonG !== null && !sonG.icten && sonG.uzaklik / PC_AB > 3e9 && kabukUfuk?.visible === true, 5, null);
    ekle('CMB yüzeyi (z ≈ 1090) · model', '#ff9a4d', true, () => buyukler[0].obj, () => sil(() => sonUfuk.Rc ?? 0, merkezMpc), () => ufukAcik && sonG !== null && !sonG.icten && sonG.uzaklik / PC_AB > 3e9 && kabukCmb?.visible === true, 5, null);
    ekle('Samanyolu', '#a8dcff', true, () => mwNesne(), () => mwMerkezAb(), () => sonG !== null && !sonG.icten && sonG.dis?.pc !== 8150 && sonG.uzaklik / PC_AB > 4e4 && sonG.uzaklik / PC_AB < 1.2e7, 0, 'mw');
    ev!.gruplar.filter((g) => g[7] && g[4] >= 12).forEach((g, j) => {
      const gi = grupBul.get(g[0])!;
      ekle(guzel(g[7]), '#ffd9a8', false, () => grupNesnesi(gi), () => { const o = grupMerkez; const k = gi * 3; return [o[k] * MPC_AB, o[k + 1] * MPC_AB, o[k + 2] * MPC_AB]; }, () => agGuc() > 0.15, 2 + j * 0.01, `grp-${g[0]}`);
    });
    ekle('Yerel Grup', '#bfe0ff', false, () => yerelGrupNesnesi(), () => yerelOrta(), () => galGuc() > 0.05 && sonG !== null && sonG.uzaklik / PC_AB > 2.5e6 && sonG.uzaklik / PC_AB < 6e8, 1, 'yerel-grup');
  }
  const yerelOrta = (): V3 => { const m = mwMerkezAb(), a31 = buyukler[0].merkez; return [(m[0] + a31[0]) / 2, (m[1] + a31[1]) / 2, (m[2] + a31[2]) / 2]; };
  function yerelGrupNesnesi(): Secilebilir {
    return { id: 'yerel-grup', ad: 'Yerel Grup', tur: 'grup', olcu: 'olculen', yer: yerelOrta(), pc: 3.9e5, dpc: null, yaricap: 1.5e6 * PC_AB, min: 1e5 * PC_AB,
      bilgi: 'Samanyolu, Andromeda ve Üçgen Galaksisi çevresinde yaklaşık yüz galaksilik, çekimle bağlı bir topluluk. Bu görünümde üç büyük galaksi gerçek yerinde, gerçek boyunda çizilir; küçük yumuşak lekeler cüce galaksilerdir. Grup evren genişlerken genişlemez.',
      kaynak: 'konumlar: McConnachie ve ark. 2005; cüceler: Local Volume Database (Pace 2025, CC0); büyük galaksilerin çizimi model' };
  }
  const mwMerkezAb = (): V3 => { const v = galaktikEkliptik(MERKEZ); return [v[0] * PC_AB, v[1] * PC_AB, v[2] * PC_AB]; };
  function mwNesne(): Secilebilir { const m = mwMerkezAb(); return { id: 'mw', ad: 'Samanyolu', tur: 'sarmal galaksi (çubuklu)', olcu: 'model', yer: m, pc: 8150, dpc: 150, yaricap: R_MW * 1000 * PC_AB, min: 1e8, bilgi: 'Bulunduğumuz galaksi. Dışarıdan hiç kimse görmedi; bu çizim yıldızların konumlarından ve hız ölçümlerinden kurulmuş bir model.', kaynak: 'galaksi.ts (Reid ve ark. 2019 kolları); çizim: model' }; }

  // ---------- Her kare ----------
  let sonPb = 1; let mwK = 1; let agG = 0, galG = 0;
  void mwK;
  const galGuc = () => galG, agGuc = () => agG;
  const ayakta = () => refId;
  function ayaktaBul(g: CizGirdi) {
    let id = 'mw'; let r: V3 = [0, 0, 0]; let ad = 'Samanyolu';
    const d = g.dis;
    if (d && !g.icten) {
      if (d.id === 'yerel-grup' || d.id === 'g-m31' || d.id === 'g-m33' || d.id === 'g-lmc' || d.id === 'g-smc' || d.id.startsWith('cuce-')) { id = 'lg'; ad = d.ad; }
      else if (d.id.startsWith('gal-')) { const i = Number(d.id.slice(4)); if (durumD[i]) { id = d.id; ad = d.ad; r = [Cc[i * 3], Cc[i * 3 + 1], Cc[i * 3 + 2]]; if (Dm[i] < 1.6) { id = 'lg'; r = [0, 0, 0]; } } }
      else if (d.id.startsWith('grp-')) { const gi = grupBul.get(Number(d.id.slice(4))); if (gi !== undefined) { id = d.id; ad = d.ad; r = [grupMerkez[gi * 3], grupMerkez[gi * 3 + 1], grupMerkez[gi * 3 + 2]]; } }
    }
    if (id !== refId || r[0] !== ref[0] || r[1] !== ref[1] || r[2] !== ref[2]) { refId = id; refAd = ad; ref = r; kirliKonum = true; }
  }
  /** Ayakta durulan galaksinin konumu (Mpc, Güneş merkezli): ufuk ve CMB bunun çevresinde */
  function ayaktaYeriMpc(g: CizGirdi): V3 {
    const d = g.dis;
    if (d && !g.icten && (d.id.startsWith('gal-') || d.id.startsWith('grp-'))) return [d.yer[0] / MPC_AB, d.yer[1] / MPC_AB, d.yer[2] / MPC_AB];
    return [0, 0, 0];
  }

  function ciz(g: CizGirdi) {
    sonG = g; sonPb = g.pikselBasi;
    if (!galPts) return;
    const uzPc = g.uzaklik / PC_AB;
    const gizli = g.icten;
    ayaktaBul(g);
    const uzak = refId === 'mw' ? uzPc : Math.max(uzPc, 4e6);
    galG = gizli ? 0 : sm(uzak, 1.5e5, 3e6) * (1 - sm(uzak, 8e8, 6e9));
    agG = gizli ? 0 : sm(uzak, 5e6, 6e7) * (1 - sm(uzak, 3e9, 3e10));
    mwK = refId !== 'mw' ? 0.1 : 1 - 0.72 * sm(uzPc, 3e3, 1.4e4) - 0.18 * sm(uzPc, 3e4, 3e5); // noktalar disk belirdikçe serpintiye iner
    if (kirliKonum || olcekDeg) { konumYenile(); olcekDeg = false; }
    const k = g.k;
    const kp = g.kam.position;
    const sOlcek = k * MPC_AB;
    // yerel çerçeve Güneş merkezli değil, ref merkezli: konum = ref·MPC_AB
    const refAb: V3 = [ref[0] * MPC_AB, ref[1] * MPC_AB, ref[2] * MPC_AB];
    const [rx, ry, rz] = sahneV(refAb, g.F, k);
    for (const o of [galPts, agYapi]) if (o) { o.position.set(rx, ry, rz); o.scale.setScalar(sOlcek * (o === agYapi ? olcekA : 1)); }
    const yerelde = refId === 'mw' || refId.startsWith('g-') || refId.startsWith('c-') || Math.hypot(ref[0], ref[1], ref[2]) < 1.5; // Yerel Grup'un içindeyken uzak galaksiler arka planda kalsın
    const mu = galPts.material as THREE.ShaderMaterial;
    mu.uniforms.pb.value = g.pikselBasi; mu.uniforms.olcek.value = sOlcek; mu.uniforms.guc.value = galG * 0.95 * (yerelde ? 0.1 + 0.9 * sm(uzPc, 2.5e6, 1.4e7) : 1); mu.uniforms.sec.value = refId.startsWith('grp-') && uzPc < 4e7 ? (grupBul.get(parseInt(refId.slice(4), 10)) ?? -1) + 1 : 0; mu.uniforms.harita.value = sm(uzPc / 1e6, 12, 70); mu.uniforms.minpx.value = 10 - 5 * mu.uniforms.harita.value; galPts.visible = galG > 0.004;
    // Yerel Grup cüceleri: Güneş merkezli sabit çerçeve (yerel konum, genişlemeden etkilenmez: bağlı sistem)
    if (cuceNok) {
      const [cx, cy, cz2] = sahneV([0, 0, 0], g.F, k);
      cuceNok.position.set(cx, cy, cz2); cuceNok.scale.setScalar(sOlcek);
      const cm = cuceNok.material as THREE.ShaderMaterial; cm.uniforms.pb.value = g.pikselBasi; cm.uniforms.olcek.value = sOlcek; cm.uniforms.guc.value = gizli ? 0 : sm(uzPc, 2e4, 3e5) * (1 - sm(uzPc, 2e6, 2e7)); cuceNok.visible = !gizli && cm.uniforms.guc.value > 0.004;
    }
    if (agYapi) {
      const au = agYapi.material as THREE.ShaderMaterial; au.uniforms.guc.value = agAcik ? agG * 0.55 : 0; au.uniforms.dpr.value = a.dpr; agYapi.visible = agAcik && agG > 0.004;
    }
    // halkalar ve bant: Güneş merkezli
    const [hx, hy, hz] = sahneV([0, 0, 0], g.F, k);
    for (const h of halkalar) { h.position.set(hx, hy, hz); h.scale.setScalar(sOlcek * olcekA); (h.material as THREE.LineBasicMaterial).opacity = (agAcik ? 1 : 0) * agG * (h.userData.taban as number); h.visible = agAcik && agG > 0.01; }
    for (const h of bantCizgi) { h.position.set(hx, hy, hz); h.scale.setScalar(sOlcek * olcekA); (h.material as THREE.LineDashedMaterial).opacity = (bantAcik ? 1 : 0) * agG * (h.userData.taban as number); h.visible = bantAcik && agG > 0.01; }
    // ayakta durulan grubun R200 küresi (türetilmiş: hız dağılımından), üç büyük çember
    const ggi = refId.startsWith('grp-') ? grupBul.get(parseInt(refId.slice(4), 10)) : undefined;
    for (const h of grupHalkalari) {
      if (ggi === undefined || gizli) { h.visible = false; continue; }
      const gr = ev!.gruplar[ggi], R200 = gr[6];
      const mrk: V3 = [(ref[0] + olcekA * (grupMerkez[ggi * 3] - ref[0])) * MPC_AB, (ref[1] + olcekA * (grupMerkez[ggi * 3 + 1] - ref[1])) * MPC_AB, (ref[2] + olcekA * (grupMerkez[ggi * 3 + 2] - ref[2])) * MPC_AB];
      const [qx, qy, qz] = sahneV(mrk, g.F, k);
      h.position.set(qx, qy, qz); h.scale.setScalar(R200 * sOlcek); (h.material as THREE.LineDashedMaterial).opacity = 0.5 * galG; h.visible = galG > 0.01;
    }
    // büyük galaksiler: sürekli, yumuşak disk (gölgelendirici); noktalar yalnız üstüne serpilen parlak yıldızlar
    const cam = new THREE.Vector3().copy(kp);
    const MIN_PX = 20;
    const spriteAyar = (mesh: THREE.Mesh, x: number, y: number, z: number, R: number, dist: number, yogun: number, q: THREE.Quaternion): number => {
      const px = (2 * R / Math.max(dist, 1e-12)) * g.pikselBasi;
      const f = Math.min(1, px / MIN_PX); // küçükken yumuşak bir leke: ne piksel ne de sert kenar görünsün
      const u = (mesh.material as THREE.ShaderMaterial).uniforms;
      u.kucuk.value = 1 - sm(px, 10, 52);
      u.guc.value = Math.min(1, yogun) * (f < 1 ? 0.22 + 0.78 * f : 1) * (0.25 + 0.75 * sm(px, 0.6, 7)) * 0.95;
      mesh.visible = u.guc.value > 0.004; mesh.position.set(x, y, z); mesh.quaternion.copy(q); mesh.scale.setScalar(f < 1 ? R / Math.max(f, 1e-3) : R);
      return px;
    };
    const yakinLG = 1 - sm(uzPc, 6e6, 4e7);
    for (const b of buyukler) {
      const [x, y, z] = sahneV(b.merkez, g.F, k);
      const dist = Math.hypot(x - (gizli ? 0 : cam.x), y - (gizli ? 0 : cam.y), z - (gizli ? 0 : cam.z));
      const R = b.Rab * k;
      const pxDia = (2 * R / Math.max(dist, 1e-12)) * g.pikselBasi;
      const goster = !gizli && uzPc > 3e3;
      const buyukGuc = goster ? (b.spec.id === 'g-m31' || b.spec.id === 'g-m33' ? 1 : sm(uzPc, 2e4, 2e5)) * yakinLG : 0;
      spriteAyar(b.mesh, x, y, z, R, dist, buyukGuc * (1 - sm(pxDia, 2200, 6000)), b.q);
      if (b.pts) {
        const pg = buyukGuc * sm(pxDia, 80, 300);
        b.pts.visible = pg > 0.004; b.pts.position.set(x, y, z); b.pts.quaternion.copy(b.q); b.pts.scale.setScalar(R);
        (b.pts.material as THREE.ShaderMaterial).uniforms.guc.value = pg;
      }
      b.obj.yer = b.merkez;
    }
    // Samanyolu dışarıdan: aynı gölgelendirici; model noktalar yalnız serpinti olarak kalır
    if (mwSprite) {
      const m = mwMerkezAb(); const [x, y, z] = sahneV(m, g.F, k);
      const dist = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
      const R = R_MW * 1000 * PC_AB * k;
      const pxDia = (2 * R / Math.max(dist, 1e-12)) * g.pikselBasi;
      const f = (gizli ? 0 : 1) * (refId !== 'mw' ? 1 : sm(uzPc, 3e3, 1.4e4)) * yakinLG * (1 - sm(pxDia, 2200, 6000));
      spriteAyar(mwSprite, x, y, z, R, dist, f, mwQ);
    }
    // ufuk ve CMB kabuğu, ayakta duran galaksinin çevresinde; fiziksel yarıçap a(t) ile
    const merk = ayaktaYeriMpc(g);
    const au = olcekA;
    if (ufukOn.a !== au) ufukOn = { a: au, u: ufukA(au), c: ufukA(1 / (1 + Z_CMB)) }; // integral yalnız evrenin yaşı değişince
    const Rh = au * ufukOn.u, Rc = au * (ufukOn.u - ufukOn.c);
    const cmbVar = au > 1 / (1 + Z_CMB);
    const kg = !gizli && ufukAcik ? sm(uzPc, 3e7, 6e8) : 0;
    const [ux, uy, uz] = sahneV([merk[0] * MPC_AB, merk[1] * MPC_AB, merk[2] * MPC_AB], g.F, k);
    // Işın küreyi iki kez, aynı açıyla deler: dışarıdan yalnız ön yüzü iki kat parlak çizmek yarı iş, aynı görüntü. İçerideyken arka yüz
    for (const [kb, r] of [[kabukUfuk, Rh], [kabukCmb, Rc]] as const) if (kb) { const m = kb.material as THREE.ShaderMaterial, dista = Math.hypot(ux - cam.x, uy - cam.y, uz - cam.z) > r * sOlcek * 1.002; m.side = dista ? THREE.FrontSide : THREE.BackSide; m.uniforms.kat.value = dista ? 2 : 1; }
    if (kabukUfuk) { kabukUfuk.visible = kg > 0.004; kabukUfuk.position.set(ux, uy, uz); kabukUfuk.scale.setScalar(Rh * sOlcek); (kabukUfuk.material as THREE.ShaderMaterial).uniforms.guc.value = kg; }
    if (kabukCmb) { kabukCmb.visible = kg > 0.004 && cmbVar; kabukCmb.position.set(ux, uy, uz); kabukCmb.scale.setScalar(Math.max(Rc, 1e-3) * sOlcek); (kabukCmb.material as THREE.ShaderMaterial).uniforms.guc.value = kg * 0.9; }
    sonUfuk = { Rh, Rc: cmbVar ? Rc : null };
    etiketle(g);
  }
  let sonUfuk: { Rh: number; Rc: number | null } = { Rh: evrenUfku(), Rc: null };
  let olcekDeg = false;
  let ufukOn = { a: -1, u: 0, c: 0 };
  let mwSprite: THREE.Mesh | null = null; let mwQ = new THREE.Quaternion();

  // Samanyolu'nun dışarıdan görünüşü (model): aynı kabuk, 4 kol
  function mwKur() {
    const m = mwMerkezAb(); void m;
    const e1 = new THREE.Vector3(...galaktikEkliptik([1, 0, 0])).normalize(), e3 = new THREE.Vector3(...galaktikEkliptik([0, 0, 1])).normalize(), e2 = new THREE.Vector3().crossVectors(e3, e1).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ekliptikSahne(e1), ekliptikSahne(e2), ekliptikSahne(e3)));
    const diskDoku = kayit(new THREE.DataTexture(diskHaritasi(512), 512, 512, THREE.RGBAFormat));
    diskDoku.magFilter = THREE.LinearFilter; diskDoku.minFilter = THREE.LinearMipmapLinearFilter; diskDoku.generateMipmaps = true; diskDoku.needsUpdate = true;
    const mal = kayit(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { haritali: { value: 1 }, diskH: { value: diskDoku }, bar: { value: 0.75 }, seed: { value: 0.55 }, ton: { value: 0.5 }, kucuk: { value: 0 }, poz: { value: 1.25 }, guc: { value: 0 }, pitch: { value: 12 * DER }, narm: { value: 4 }, bulge: { value: 1.2 }, disk: { value: 0.8 }, yass: { value: 1 }, cCek: { value: new THREE.Color(1, 0.82, 0.55) }, cKol: { value: new THREE.Color(0.6, 0.78, 1) }, cDisk: { value: new THREE.Color(0.95, 0.88, 0.72) } }, vertexShader: GAL_V, fragmentShader: GAL_F }));
    mwQ = q; mwSprite = new THREE.Mesh(kayit(new THREE.PlaneGeometry(2, 2)), mal); mwSprite.quaternion.copy(q); mwSprite.frustumCulled = false; mwSprite.renderOrder = -4; mwSprite.visible = false; kok.add(mwSprite);
  }
  void hazir.then(() => { if (N) mwKur(); });

  // ---------- Etiket yerleşimi ----------
  function etiketle(g: CizGirdi) {
    const kutular: [number, number, number, number][] = [];
    g.kam.updateMatrixWorld();
    const ad: { e: (typeof etiketler)[number]; x: number; y: number }[] = [];
    for (const e of etiketler) {
      if (!e.kosul()) { e.el.hidden = true; continue; }
      const [x, y, z] = sahneV(e.yer(), g.F, g.k);
      const v = gecici.set(x, y, z).applyMatrix4(g.kam.matrixWorldInverse);
      if (-v.z <= 0) { e.el.hidden = true; continue; }
      const p = v.applyMatrix4(g.kam.projectionMatrix);
      const px = ((p.x + 1) / 2) * g.en, py = ((1 - p.y) / 2) * g.boyu;
      if (px < -20 || px > g.en + 20 || py < -20 || py > g.boyu + 20) { e.el.hidden = true; continue; }
      ad.push({ e, x: px, y: py });
    }
    // Seçili mi diye kimliğe bakılır: n() kartın bütün hesabını (kırmızıya kayma integrali dahil) yapar, her karede çağrılmaz
    const secili = g.dis?.id ?? '';
    const sira = (e: (typeof etiketler)[number]) => (e.id === secili ? -9 : e.oncelik);
    ad.sort((p, q) => sira(p.e) - sira(q.e));
    for (const { e, x, y } of ad) {
      const w = (e.el.textContent || '').length * 7.4 + 16; const [bx, by] = [x + 9, y - 12];
      const carp = kutular.some(([a1, b1, c1, d1]) => bx < c1 + 6 && bx + w > a1 - 6 && by < d1 + 4 && by + 22 > b1 - 4) || bx + w > g.en || by < 0;
      if (!carp) kutular.push([bx, by, bx + w, by + 22]);
      e.el.hidden = carp && e.id !== secili;
      e.el.classList.toggle('secili', e.id === secili);
      e.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.el.style.setProperty('--kay', '9px');
    }
  }

  // ---------- Tıklama ----------
  function sec(px: number, py: number): Secilebilir | null {
    const g = sonG; if (!g || !galPts || g.icten) return null;
    g.kam.updateMatrixWorld();
    let en: { d: number; f: () => Secilebilir | null } | null = null;
    const dene = (d: number, f: () => Secilebilir | null) => { if (!en || d < en.d) en = { d, f }; };
    const proj = (x: number, y: number, z: number): [number, number, number] | null => {
      const v = gecici.set(x, y, z).applyMatrix4(g.kam.matrixWorldInverse); if (-v.z <= 0) return null;
      const p = v.applyMatrix4(g.kam.projectionMatrix); return [((p.x + 1) / 2) * g.en, ((1 - p.y) / 2) * g.boyu, -v.z];
    };
    for (const b of buyukler) {
      if (!b.mesh.visible && !(b.pts?.visible)) continue;
      const [x, y, z] = sahneV(b.merkez, g.F, g.k); const p = proj(x, y, z); if (!p) continue;
      const r = Math.max(14, ((b.Rab * g.k) / p[2]) * g.pikselBasi * 0.8);
      const d = Math.hypot(p[0] - px, p[1] - py); if (d < r) dene(d / r * 14 - 3, () => b.obj);
    }
    if (galG > 0.2 && galPts) {
      const arr = (galGeo!.getAttribute('position') as THREE.BufferAttribute).array as Float32Array, s = galPts.scale.x, pos = galPts.position;
      const par = (galGeo!.getAttribute('par') as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < N; i++) {
        if (!durumD[i]) continue;
        const p = proj(arr[i * 3] * s + pos.x, arr[i * 3 + 1] * s + pos.y, arr[i * 3 + 2] * s + pos.z); if (!p) continue;
        const d = Math.hypot(p[0] - px, p[1] - py); if (d < 14) dene(d - par[i] * 4, () => galaksiNesnesi(i));
      }
    }
    if (cuceNok?.visible) {
      const s = cuceNok.scale.x, pos = cuceNok.position;
      cuceler.forEach((c) => { const [x, y, z] = sahneYerel(c.yer); const p = proj(x * s + pos.x, y * s + pos.y, z * s + pos.z); if (!p) return; const d = Math.hypot(p[0] - px, p[1] - py); if (d < 12) dene(d - 1, () => cuceNesnesi(c)); });
    }
    return en ? (en as { f: () => Secilebilir | null }).f() : null;
  }

  function ayarla(o: { tGyr?: number; parmak?: boolean; ag?: boolean; ufuk?: boolean; bant?: boolean }) {
    if (o.tGyr !== undefined) { tGyr = o.tGyr; olcekA = olcekCarpani(tGyr); olcekDeg = true; }
    if (o.parmak !== undefined && o.parmak !== parmak) { parmak = o.parmak; if (N) uzakliklariKur(); }
    if (o.ag !== undefined) agAcik = o.ag;
    if (o.ufuk !== undefined) ufukAcik = o.ufuk;
    if (o.bant !== undefined) bantAcik = o.bant;
    a.kirli();
  }
  function durum(): EvrenDurum {
    const z0 = 1 / olcekA - 1;
    return { t: tGyr, a: olcekA, yas: tGyr, z0, ufukGpc: sonUfuk.Rh / 1000, cmbGpc: sonUfuk.Rc === null ? null : sonUfuk.Rc / 1000, ayakta: refAd, parmak, bagli: 'Yerel Grup ve kümeler genişlemez', dusen, cizilen, atilan };
  }
  void zamanA; void hubbleUzunlugu; void H0_SH0ES_NOT; void esHareketliUzaklik; void PLANCK; void sonPb; void evrenYasi;

  return {
    hazir, nesneler, ciz, sec, ayarla, durum,
    bul: (id) => (N ? secimleBul(id) : null),
    // Disk dörtgeni (mwSprite) belirince nokta modeli bütünüyle söner. Yoksa 140 bin nokta, galaksi tek piksele inse de üst üste çizilir (kasmanın nedeni buydu)
    mwKatsayi: (uzPc) => { const son = mwSprite ? 0 : 0.06; return refId !== 'mw' ? son : 1 - (1 - son) * sm(uzPc, 1.5e4, 1.2e5); },
    temizle() { for (const e of etiketler) e.el.remove(); sahne.remove(kok); for (const h of hepsi) h.dispose(); },
  };
}
