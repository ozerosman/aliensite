// EVREN GEZGİNİ · Yıldızlar ve Samanyolu katmanı (v0.33). gezgin.ts'in kayan merkezini ve birim uzaklık kuralını kullanır:
// konumlar çift duyarlıkta AB (Güneş merkezli ekliptik) tutulur; her karede odak çıkarılıp 1/uzaklık ile çarpılır, sonra float32'ye iner.
//
// İKİ SINIF NESNE, ELE ALINIŞLARI FARKLI:
//   ÖLÇÜLEN  yıldızlar (gokyuzu.json + yakin.json), kümeler ve bulutsular (nesneler.json). Düz çizgi, parlak, adı normal.
//   MODEL    kollar, çubuk, disk, çıkıntı (galaksi.ts). Kesikli çizgi, soluk, etiketi "· model", istenirse gizlenir.
// Ölçek aralıkları (Güneş'ten kamera uzaklığı): gerçek yıldızlar 2 000 → 20 000 AB arasında gökyüzü küresinin yerini alır;
// galaksi modeli 150 pc → 2,5 kpc arasında belirir; Güneş Sistemi 150 → 1 500 AB arasında söner.
import * as THREE from 'three';
import { sicaklikRengi } from '../kuran/astro';
import { TAKIMLAR } from '../../data/astronomi/takimyildizlar';
import type { V3 } from './yorunge';
import { PC_AB, KOLLAR, CUBUK, GUNES_MUTLAK_KADIR, MERKEZ, yildizEkliptik, galaktikEkliptik, kolNoktalari, kolYaricapi, kolTam, olculenKolMu, galaktosentrik, DISK, azimutKartezyen, modelNoktalari, mutlakKadir, gorunurKadir, sicaklikBV } from './galaksi';

const DER = Math.PI / 180;
const sm = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Ekliptik (x, y, z) → sahne (x, z, −y) */
const sahneV = (v: V3, F: V3, k: number): [number, number, number] => [(v[0] - F[0]) * k, (v[2] - F[2]) * k, -(v[1] - F[1]) * k];

export type Olcu = 'olculen' | 'model';
export interface Secilebilir {
  id: string; ad: string; tur: string; olcu: Olcu;
  /** Güneş merkezli ekliptik, AB */
  yer: V3;
  pc: number; dpc: number | null;
  /** fiziksel yarıçap, AB */
  yaricap: number;
  /** en yakın bakış uzaklığı, AB */
  min: number;
  bilgi: string; kaynak: string; yas?: string;
  yildiz?: { idx: number; M: number; m: number; K: number; takim: string; takimAd: string; varsayilan: boolean };
  yonOku?: boolean;
  /** ölçümün ötesine uzatılmış model parçası: kanıtı yok, çizimin süreklilik varsayımı */
  varsayim?: boolean;
  /** v0.35: galaksi, galaksi grubu ya da cüce galaksi kartı */
  galaksi?: GalaksiKart;
}
export interface GalaksiKart {
  tur: string; turOlcu: 'olculen' | 'model';
  /** bugünkü eş-hareketli uzaklık, Mpc */
  uzakMpc: number; uzakKaynak: string;
  yaricapKpc: number | null; boyKaynak: string;
  z: number | null; zNot: string;
  /** ışık yola çıkalı geçen süre, milyar yıl */
  geriBakisGyr: number;
  bugunMpc: number;
  /** ışık yola çıktığında galaksinin bize uzaklığı, Mpc */
  yayilmaMpc?: number;
  ozel: [string, string][];
  nexstar: { kolay: 0 | 1 | 2 | 3 | null; V: number | null; kaynak: 'OpenNGC' | 'tahmin'; baglanti: string | null; not: string };
}
export interface CizGirdi {
  F: V3; k: number; uzaklik: number; kam: THREE.PerspectiveCamera;
  icten: boolean; dis: Secilebilir | null; pikselBasi: number; en: number; boyu: number;
  /** 0..1: Samanyolu modelinin çarpanı; uzaklaşınca galaksi çizimi (gezgin-evren.ts) devralır */
  mwK?: number;
}
interface Veri {
  takim: string[]; yildiz: number[]; ad: Record<string, [string, string]>; cizgi: Record<string, number[][]>;
}
interface YakinVeri { yildiz: number[]; ad: Record<string, string> }
interface NesneSatir { id: string; ad: string; tur: string; ra: number; dec: number; pc: number; dpc: number; yas: string; r: number; kaynak: string; bilgi: string }
interface Etiket { dinamik?: () => string; varsayim?: boolean; el: HTMLButtonElement; n: () => Secilebilir; yer: () => V3; oncelik: number; model: boolean; ad: string; kosul: () => boolean; star?: number }

const ESKI_NOKTA_V = `attribute float boy; attribute vec3 color; varying vec3 vR; uniform float dpr;
  void main(){ vR = color; gl_PointSize = boy * dpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Yıldız: sert çekirdek + parlak olanlara (boy ≥ 3 piksel) yumuşak parlama. Parlama çekirdeğin dışında, nokta alanı büyür.
const YILDIZ_V = `attribute float boy; attribute vec3 color; attribute float vurgu; varying vec3 vR; varying float vH; varying float vA; uniform float dpr; uniform float gD; uniform float gS; uniform float dim;
  void main(){ vR = color; vH = smoothstep(3.0, 9.0, boy);
    // vurgu 0: seçili takımyıldızında değil (seçim varken kısılır); 1: seçili (uzaklıkta sönmez)
    vA = mix(gD * mix(1.0, 0.3, dim), gS, vurgu);
    gl_PointSize = boy * dpr * (1.0 + 3.2 * vH) * mix(mix(1.0, 0.9, dim), 1.0, vurgu);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Yıldız: sert çekirdek + parlak olanlara (boy ≥ 3 piksel) yumuşak parlama. Parlama çekirdeğin dışında, nokta alanı büyür.
const YILDIZ_F = `varying vec3 vR; varying float vH; varying float vA;
  void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float c = 1.0 / (1.0 + 3.2 * vH);
    float cekirdek = 0.85 * smoothstep(c, c * 0.12, d);
    float parlama = vH * 0.95 * pow(max(0.0, 1.0 - d), 2.2);
    float a = (cekirdek + parlama) * vA; if (a < 0.02) discard; gl_FragColor = vec4(mix(vR, vec3(1.0), 0.35 * vH * (1.0 - d)), a); }`;
const NESNE_F = `varying vec3 vR; uniform float guc;
  void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float ring = smoothstep(0.76, 0.86, d) * smoothstep(1.0, 0.92, d); float disc = smoothstep(1.0, 0.0, d) * 0.16; float a = (ring * 0.9 + disc) * guc; if (a < 0.01) discard; gl_FragColor = vec4(vR, a); }`;
const MODEL_V = `attribute float boy; attribute vec3 color; varying vec3 vR; uniform float dpr;
  void main(){ vR = color; gl_PointSize = boy * dpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MODEL_F = `varying vec3 vR; uniform float guc;
  void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = 0.2 * smoothstep(1.0, 0.0, d) * guc; if (a < 0.004) discard; gl_FragColor = vec4(vR, a); }`;
// Toz: normal karışım, ışığı koyultur
const TOZ_F = `varying vec3 vR; uniform float guc;
  void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = 0.085 * smoothstep(1.0, 0.0, d) * guc; if (a < 0.004) discard; gl_FragColor = vec4(vR, a); }`;
// Yaygın ışık: diskin düzlemindeki dörtgen, merkezde sıcak, dışa doğru mavi (parlama; bir yıldız dağılımı değil)
const ISIK_V = `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ISIK_F = `varying vec2 vU; uniform float guc;
  void main(){ float r = length(vU - 0.5) * 2.0; float R = r * ${DISK.kenar}.0;
    vec3 sicak = vec3(1.0, 0.74, 0.42), mavi = vec3(0.42, 0.58, 1.0);
    float k = smoothstep(1500.0, 7500.0, R);
    vec3 col = mix(sicak, mavi, k);
    float I = (0.34 * exp(-R / 1800.0) + 0.14 * exp(-R / 4600.0)) * smoothstep(1.0, 0.82, r);
    gl_FragColor = vec4(col, I * guc); }`;
// Çıkıntı (bulge) parlaması: kameraya dönük dörtgen
const CIKINTI_F = `varying vec2 vU; uniform float guc;
  void main(){ float r = length(vU - 0.5) * 2.0; float I = 0.42 * exp(-r * r * 9.0) + 0.16 * exp(-r * 4.5);
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.5), I * smoothstep(1.0, 0.7, r) * guc); }`;

const TUR_RENK: Record<string, string> = {
  'açık küme': '#7fe3ff', 'küresel küme': '#ffd37f', bulutsu: '#ff86b4', 'süpernova kalıntısı': '#b79bff', 'gezegenimsi bulutsu': '#86ffd0',
  'karanlık bulut': '#9aa6bd', 'kara delik': '#ffffff', 'uydu galaksi': '#a6ff9a',
};
const MODEL_RENK = [new THREE.Color('#8fa8ff'), new THREE.Color('#a8dcff'), new THREE.Color('#ffd08a'), new THREE.Color('#ffb25c')];

export interface YildizKatman {
  hazir: Promise<void>;
  nesneler: Secilebilir[];
  gunes: Secilebilir;
  merkez: Secilebilir;
  ciz(g: CizGirdi): { gok: number; gunes: number; pozlama: number };
  sec(x: number, y: number): Secilebilir | null;
  bul(id: string): Secilebilir | null;
  ayarla(o: { cizgiler?: boolean; model?: boolean; takim?: string }): void;
  /** Seçili takımyıldızı: Güneş'ten ve kameradan görünen açıklık, şekil değişimi (%), çizgilerin gerçek uzunluğu */
  sekil(): { ad: string; gunesAcisi: number; kameraAcisi: number; bozulma: number; enKisa: number; enUzun: number; uzakMin: number; uzakMax: number; bakisAcisi: number } | null;
  /** Seçili takımyıldızının yıldızlarının ortalama yeri (AB, ekliptik) */
  takimMerkezi(): V3 | null;
  /** Seçili takımyıldızının kısaltması; seçim yoksa boş */
  secili(): string;
  /** Bir yıldızın takımyıldızı çizgilerine göre ek bilgisi */
  takimOzeti(n: Secilebilir): string;
  sayac(): { olculen: number; nesne: number };
  yonYildizaDogru(F: V3): { yukseklik: number; azimut: number };
  temizle(): void;
}

export function yildizKatmaniKur(a: {
  sahne: THREE.Scene; etiketKap: HTMLElement; veriYolu: string; dpr: number; secildi: (n: Secilebilir) => void; kirli: () => void; yilBugun: () => number;
}): YildizKatman {
  const { sahne, etiketKap } = a;
  const kok = new THREE.Group();
  kok.renderOrder = -5;
  sahne.add(kok);
  const dinleyiciler: (() => void)[] = [];

  // ---------- Durum ----------
  let cizgilerAcik = true, modelAcik = true, seciliTakim = '';
  // Takımyıldızı vurgusu: seçim varken öbür yıldızlar kısılır, seçili olanlar uzaklıkta da izlenir (gerçek parlaklık değil, yalnız vurgu)
  let Vur = new Float32Array(0), VurHedef = new Uint8Array(0), secListe: number[] = [], dimDeger = 0, sonZaman = 0;
  const azHareket = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let n = 0;
  let P = new Float64Array(0), Mut = new Float32Array(0), BV = new Float32Array(0), Gm = new Float32Array(0), Renk = new Float32Array(0), Varsayilan = new Uint8Array(0), TakimNo = new Uint8Array(0), OzelAd = new Uint8Array(0);
  const Ad: string[] = [];
  let takimlar: string[] = [];
  let yildizPts: THREE.Points | null = null, yildizGeo: THREE.BufferGeometry | null = null;
  let nesnePts: THREE.Points | null = null, nesneGeo: THREE.BufferGeometry | null = null;
  const nesneler: Secilebilir[] = [];
  let cizgiParcalari: number[][] = []; // takım kısaltması bazında ayrı tutulur
  let cizgiTakim: string[] = [];
  const cizgiMal = new THREE.LineBasicMaterial({ color: 0x5fc7ff, transparent: true, opacity: 0.0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const seciliMal = new THREE.LineBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const belirsizMal = new THREE.LineBasicMaterial({ color: 0xc78a5a, transparent: true, opacity: 0.0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  let cizgi: THREE.LineSegments | null = null, cizgiSec: THREE.LineSegments | null = null, cizgiBel: THREE.LineSegments | null = null;
  let segA: Int32Array = new Int32Array(0), segB: Int32Array = new Int32Array(0), segKat: Uint8Array = new Uint8Array(0);
  const yildizN = new Map<number, Secilebilir>();
  let gunes!: Secilebilir, merkez!: Secilebilir;
  const modeller: Secilebilir[] = [];
  const etiketler: Etiket[] = [];
  let galaksi: THREE.Group | null = null;
  const galaksiMalz: THREE.ShaderMaterial[] = [];
  let cikintiMesh: THREE.Mesh | null = null;
  const galaksiCizgi: THREE.Line[] = [];
  let sonG: CizGirdi | null = null;
  let sonC: V3 = [0, 0, 0];
  let sonYildizAlfa = 0;
  const gecici = new THREE.Vector3();

  // ---------- Veri ----------
  const hazir = (async () => {
    try {
      const [v, y, o] = await Promise.all([
        fetch(`${a.veriYolu}gokyuzu.json`).then((r) => r.json() as Promise<Veri>),
        fetch(`${a.veriYolu}yakin.json`).then((r) => r.json() as Promise<YakinVeri>),
        fetch(`${a.veriYolu}nesneler.json`).then((r) => r.json() as Promise<NesneSatir[]>),
      ]);
      kur(v, y, o);
    } catch {
      /* ağ yoksa katman boş kalır; Güneş Sistemi çalışmaya devam eder */
    }
  })();

  function kur(v: Veri, y: YakinVeri, o: NesneSatir[]) {
    takimlar = v.takim;
    const n1 = v.yildiz.length / 6, n2 = y.yildiz.length / 5;
    n = n1 + n2 + 1; // son yıldız: Güneş
    P = new Float64Array(n * 3); Mut = new Float32Array(n); BV = new Float32Array(n); Gm = new Float32Array(n); OzelAd = new Uint8Array(n); Renk = new Float32Array(n * 3); Varsayilan = new Uint8Array(n); TakimNo = new Uint8Array(n).fill(255);
    Vur = new Float32Array(n); VurHedef = new Uint8Array(n);
    const ekle = (i: number, ra: number, dec: number, m: number, bv: number, pc: number, varsay: boolean) => {
      const p = yildizEkliptik(ra, dec, pc);
      P[i * 3] = p[0] * PC_AB; P[i * 3 + 1] = p[1] * PC_AB; P[i * 3 + 2] = p[2] * PC_AB;
      Mut[i] = mutlakKadir(m, pc);
      BV[i] = bv; Gm[i] = m;
      const c = sicaklikRengi(sicaklikBV(bv));
      for (let j = 0; j < 3; j++) Renk[i * 3 + j] = c[j] / 255;
      Varsayilan[i] = varsay ? 1 : 0;
    };
    for (let i = 0; i < n1; i++) {
      const [ra, dec, m, bv, pc10, t] = v.yildiz.slice(i * 6, i * 6 + 6);
      const pc = pc10 > 0 ? pc10 / 10 : 150; // uzaklığı bilinmeyen: 150 pc varsayıldı, işaretli
      ekle(i, ra / 1000, dec / 1000, m / 100, bv / 100, pc, pc10 <= 0);
      TakimNo[i] = t;
      const e = v.ad[String(i)];
      Ad[i] = e && e[0] ? e[0] : e && e[1] ? `${e[1]} ${v.takim[t] ?? ''}`.trim() : '';
      OzelAd[i] = e && e[0] ? 1 : 0;
    }
    for (let j = 0; j < n2; j++) {
      const i = n1 + j;
      const [ra, dec, m, bv, pc1000] = y.yildiz.slice(j * 5, j * 5 + 5);
      ekle(i, ra / 1000, dec / 1000, m / 100, bv / 100, pc1000 / 1000, false);
      Ad[i] = y.ad[String(j)] ?? '';
      OzelAd[i] = Ad[i] && !/^(Gl|GJ|HIP|HD|LHS|LP)\b/.test(Ad[i]) ? 1 : 0;
    }
    // Güneş: 5772 K, M = 4,83
    const gi = n - 1;
    Mut[gi] = GUNES_MUTLAK_KADIR; BV[gi] = 0.65; Gm[gi] = -26.74;
    const gc = sicaklikRengi(5772);
    for (let j = 0; j < 3; j++) Renk[gi * 3 + j] = gc[j] / 255;
    Ad[gi] = 'Güneş';

    // Gerçek yıldız noktaları
    yildizGeo = new THREE.BufferGeometry();
    yildizGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    yildizGeo.setAttribute('color', new THREE.BufferAttribute(Renk, 3));
    yildizGeo.setAttribute('boy', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    yildizGeo.setAttribute('vurgu', new THREE.BufferAttribute(Vur, 1).setUsage(THREE.DynamicDrawUsage));
    yildizPts = new THREE.Points(yildizGeo, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dpr: { value: a.dpr }, gD: { value: 0 }, gS: { value: 0 }, dim: { value: 0 } }, vertexShader: YILDIZ_V, fragmentShader: YILDIZ_F }));
    yildizPts.frustumCulled = false;
    yildizPts.renderOrder = -6;
    yildizPts.visible = false;
    kok.add(yildizPts);

    // Takımyıldızı çizgileri: uçları yıldız indeksi
    const A: number[] = [], B: number[] = [];
    cizgiTakim = [];
    for (const [kisa, parcalar] of Object.entries(v.cizgi)) {
      for (const pl of parcalar) for (let i = 0; i + 1 < pl.length; i++) { A.push(pl[i]); B.push(pl[i + 1]); cizgiTakim.push(kisa); }
    }
    segA = Int32Array.from(A); segB = Int32Array.from(B); segKat = new Uint8Array(A.length);
    cizgiParcalari = [];
    segmentleriAyir();

    // Kümeler ve bulutsular
    o.forEach((r) => {
      const yer = r.id === 'sgra' ? (galaktikEkliptik(MERKEZ).map((x) => x * PC_AB) as V3) : (yildizEkliptik(r.ra, r.dec, r.pc).map((x) => x * PC_AB) as V3);
      nesneler.push({ id: r.id, ad: r.ad, tur: r.tur, olcu: 'olculen', yer, pc: r.pc, dpc: r.dpc, yaricap: r.r * PC_AB, min: Math.max(r.r * PC_AB * 0.9, r.id === 'sgra' ? 5e8 : 5e3), bilgi: r.bilgi, kaynak: r.kaynak, yas: r.yas });
    });
    // Andromeda artık gerçek bir galaksi: gezgin-evren.ts (v0.35).
    const m = nesneler.length;
    nesneGeo = new THREE.BufferGeometry();
    nesneGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const nc = new Float32Array(m * 3);
    nesneler.forEach((s, i) => {
      const c = new THREE.Color(s.yonOku ? '#cfd9ee' : (TUR_RENK[s.tur] ?? '#cfd9ee'));
      nc[i * 3] = c.r; nc[i * 3 + 1] = c.g; nc[i * 3 + 2] = c.b;
    });
    merkez = nesneler.find((x) => x.id === 'sgra')!;
    nesneGeo.setAttribute('color', new THREE.BufferAttribute(nc, 3));
    nesneGeo.setAttribute('boy', new THREE.BufferAttribute(new Float32Array(m), 1).setUsage(THREE.DynamicDrawUsage));
    nesnePts = new THREE.Points(nesneGeo, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dpr: { value: a.dpr }, guc: { value: 0 } }, vertexShader: ESKI_NOKTA_V, fragmentShader: NESNE_F }));
    nesnePts.frustumCulled = false;
    nesnePts.renderOrder = -5;
    nesnePts.visible = false;
    kok.add(nesnePts);

    gunes = yildizSec(gi)!;
    gunes.ad = 'Güneş'; gunes.tur = 'yıldız (G2V)'; gunes.bilgi = 'Buradasın. Güneş de sıradan bir yıldız: ilk bakışta bir yıldızdan kalan tek farkı sana çok yakın olması.';
    modelKur(); // etiketleri bu çağrı da hazırlar
    etiketleriKur();
    a.kirli();
  }

  function takimAdi(i: number) { const k = takimlar[TakimNo[i]]; return k ? (TAKIMLAR[k]?.[0] ?? k) : ''; }
  function yildizSec(i: number): Secilebilir | null {
    if (i < 0 || i >= n) return null;
    let s = yildizN.get(i);
    if (s) return s;
    const yer: V3 = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    const pc = Math.hypot(...yer) / PC_AB;
    const M = Mut[i];
    const kisa = takimlar[TakimNo[i]] ?? '';
    s = {
      id: `yildiz-${i}`, ad: Ad[i] || (kisa ? `Adsız yıldız (${takimAdi(i)})` : 'Adsız yıldız'), tur: 'yıldız', olcu: 'olculen', yer, pc, dpc: null, yaricap: 0, min: 60,
      bilgi: '', kaynak: i < 5071 ? 'HYG v4.1 (Hipparcos paralaksı, Yale ve Gliese), CC BY-SA 4.0' : 'HYG v4.1 (Gliese ve Hipparcos), 10 pc içi, CC BY-SA 4.0',
      yildiz: { idx: i, M, m: Gm[i], K: Math.round(sicaklikBV(BV[i])), takim: kisa, takimAd: takimAdi(i), varsayilan: Varsayilan[i] === 1 },
    };
    yildizN.set(i, s);
    return s;
  }

  // ---------- Takımyıldızı çizgileri ----------
  function segmentleriAyir() {
    if (!yildizPts) return;
    const normal: number[] = [], secili: number[] = [], belirsiz: number[] = [];
    for (let s = 0; s < segA.length; s++) {
      const bel = Varsayilan[segA[s]] === 1 || Varsayilan[segB[s]] === 1;
      const kat = bel ? 2 : cizgiTakim[s] === seciliTakim ? 1 : 0;
      segKat[s] = kat;
      (kat === 0 ? normal : kat === 1 ? secili : belirsiz).push(s);
    }
    const yap = (liste: number[], mal: THREE.LineBasicMaterial, eski: THREE.LineSegments | null) => {
      if (eski) { kok.remove(eski); eski.geometry.dispose(); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(liste.length * 6), 3).setUsage(THREE.DynamicDrawUsage));
      g.userData.seg = Int32Array.from(liste);
      const l = new THREE.LineSegments(g, mal);
      l.frustumCulled = false; l.renderOrder = -4; l.visible = false;
      kok.add(l);
      return l;
    };
    secListe = seciliTakim ? takimYildizlari(seciliTakim) : [];
    VurHedef.fill(0); for (const i of secListe) VurHedef[i] = 1;
    cizgi = yap(normal, cizgiMal, cizgi); cizgiSec = yap(secili, seciliMal, cizgiSec); cizgiBel = yap(belirsiz, belirsizMal, cizgiBel);
  }

  // ---------- Galaksi modeli (tembel: ilk gerektiğinde) ----------
  const tohumUret = (t: number) => () => { t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  const sahnePc = (v: V3): [number, number, number] => { const e = galaktikEkliptik(v); return [e[0], e[2], -e[1]]; };
  function modelKur() {
    // Modelin seçilebilir parçaları: kollar, çubuk. Konumları etiket yeri.
    for (const k of KOLLAR) {
      const b = k.ciz[0] + (k.ciz[1] - k.ciz[0]) * 0.55;
      const yer = galaktikEkliptik(azimutKartezyen(kolYaricapi(k, b), b)).map((x) => x * PC_AB) as V3;
      modeller.push({ id: `kol-${k.id}`, ad: k.ad, tur: 'sarmal kol', olcu: 'model', yer, pc: Math.hypot(...yer) / PC_AB, dpc: null, yaricap: 0, min: 5e8,
        bilgi: `Kolun şekli, yüksek kütleli genç yıldız bölgelerinin maser paralakslarına uydurulmuş bir sarmal (sarmal yükselme açısı ${k.psiIc}° ve ${k.psiDis}°, genişlik ~${k.genislik} pc). Ölçülen yalnız bu bölgelerin kendisi; aralarındaki ve ötesindeki kol çizgisi bir uyum, gözlem değil.${k.id === 'yerel' ? ' Güneş bu kolun içinde, iç kenarına yakın. "Orion Kolu" ya da "Orion mahmuzu" da denir.' : ''}`,
        kaynak: 'Reid ve ark. 2019, ApJ 885, 131, Tablo 2' });
    }
    for (const k of KOLLAR) {
      const [t0, t1] = kolTam(k);
      const b = t1 > k.ciz[1] + 20 ? (k.ciz[1] + t1) / 2 : (t0 + k.ciz[0]) / 2;
      const yer = galaktikEkliptik(azimutKartezyen(kolYaricapi(k, b), b)).map((x) => x * PC_AB) as V3;
      modeller.push({ id: `kolx-${k.id}`, ad: `${k.ad}, uzak yarı`, tur: 'sarmal kol uzantısı', olcu: 'model', varsayim: true, yer, pc: Math.hypot(...yer) / PC_AB, dpc: null, yaricap: 0, min: 5e8,
        bilgi: `Bu parça ölçülmedi. Kolun ölçülen kısmı Güneş'e yakın; öbür tarafı, aynı sarmal açısıyla (${k.psiIc}° ve ${k.psiDis}°) uzatılarak çizildi ve sönük tutuldu. Gerçek galakside kol orada başka bir açıyla gidiyor, bölünüyor ya da bitiyor olabilir; bunu bilmiyoruz.`,
        kaynak: 'Reid ve ark. 2019 (ölçülen kısım); uzantı bu sitenin süreklilik varsayımı' });
    }
    const uc = galaktikEkliptik([MERKEZ[0] - CUBUK.yariUzunluk * Math.cos(CUBUK.aci * DER), CUBUK.yariUzunluk * Math.sin(CUBUK.aci * DER), MERKEZ[2]]).map((x) => x * PC_AB) as V3;
    modeller.push({ id: 'cubuk', ad: 'Çubuk', tur: 'galaktik çubuk', olcu: 'model', yer: uc, pc: Math.hypot(...uc) / PC_AB, dpc: null, yaricap: 0, min: 5e8,
      bilgi: 'Galaksinin merkezinde, yıldızlardan oluşan uzun bir çubuk. Yarı uzunluğu yaklaşık 5 kpc, Güneş–merkez doğrusuyla 28–33° yapıyor; çizilen 30°. Ölçüm kızılötesi kırmızı küme devlerinin sayımına dayanıyor; ama bu, çubuğun parlak kenarını gösteren bir model, her yıldızın yeri değil.',
      kaynak: 'Wegg, Gerhard ve Portail 2015, MNRAS 450, 4050' });
    nesneler.push(...modeller);
  }
  const BASLIK_RENK: Record<number, [number, number, number]> = {
    1: [0.62, 0.78, 1.0], 4: [0.34, 0.43, 0.6], 2: [1.0, 0.78, 0.45], 3: [1.0, 0.72, 0.38], 5: [1.0, 0.42, 0.68],
  };
  const BASLIK_BOY: Record<number, number> = { 0: 1.8, 1: 2.4, 4: 2.2, 2: 2.4, 3: 3.0, 5: 5.5 };
  function galaksiKur() {
    if (galaksi) return;
    const N = 140000;
    const { yer, tur } = modelNoktalari(N);
    const rastgele = tohumUret(91);
    const pos: number[] = [], col: number[] = [], boy: number[] = [], tozPos: number[] = [];
    for (let i = 0; i < N; i++) {
      const v: V3 = [yer[i * 3], yer[i * 3 + 1], yer[i * 3 + 2]];
      const s2 = sahnePc(v);
      const t = tur[i];
      if (t === 6) { tozPos.push(s2[0], s2[1], s2[2]); continue; }
      let c = BASLIK_RENK[t];
      if (t === 0) {
        // disk: merkezde sıcak, dışarıda mavimsi
        const { R } = galaktosentrik(v);
        const m = Math.min(1, Math.max(0, (R - 1500) / 6500));
        c = [1.0 - 0.38 * m, 0.8 + 0.0 * m, 0.52 + 0.48 * m].map((x) => x * 0.55) as [number, number, number];
      }
      const j = 0.7 + 0.6 * rastgele();
      pos.push(s2[0], s2[1], s2[2]);
      col.push(c![0] * j * (t === 5 ? 1.5 : 1), c![1] * j * (t === 5 ? 1.5 : 1), c![2] * j * (t === 5 ? 1.5 : 1));
      boy.push(BASLIK_BOY[t] * (0.75 + 0.5 * rastgele()));
    }
    galaksi = new THREE.Group();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('boy', new THREE.Float32BufferAttribute(boy, 1));
    const yap = (vs: string, fs: string, karisim: THREE.Blending, ekstra: Record<string, { value: number }> = {}) => {
      const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: karisim, uniforms: { dpr: { value: a.dpr }, guc: { value: 0 }, ...ekstra }, vertexShader: vs, fragmentShader: fs });
      galaksiMalz.push(m);
      return m;
    };
    const nokta = new THREE.Points(g, yap(MODEL_V, MODEL_F, THREE.AdditiveBlending));
    nokta.frustumCulled = false;
    nokta.renderOrder = -7;
    // toz şeritleri
    const gt = new THREE.BufferGeometry();
    gt.setAttribute('position', new THREE.Float32BufferAttribute(tozPos, 3));
    gt.setAttribute('color', new THREE.Float32BufferAttribute(tozPos.map(() => 0.08), 3));
    gt.setAttribute('boy', new THREE.Float32BufferAttribute(Array.from({ length: tozPos.length / 3 }, () => 7), 1));
    const toz = new THREE.Points(gt, yap(MODEL_V, TOZ_F, THREE.NormalBlending));
    toz.frustumCulled = false;
    toz.renderOrder = -6;
    // yaygın ışık: diskin düzleminde dörtgen (köşeleri sahnePc ile galaktik düzleme oturtulur)
    const K = DISK.kenar;
    const kose = ([[-K, -K], [K, -K], [K, K], [-K, K]] as [number, number][]).map(([x, y]) => sahnePc([MERKEZ[0] + x, MERKEZ[1] + y, MERKEZ[2]]));
    const gi = new THREE.BufferGeometry();
    gi.setAttribute('position', new THREE.Float32BufferAttribute(kose.flat(), 3));
    gi.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    gi.setIndex([0, 1, 2, 0, 2, 3]);
    const isik = new THREE.Mesh(gi, yap(ISIK_V, ISIK_F, THREE.AdditiveBlending));
    isik.frustumCulled = false;
    isik.renderOrder = -8;
    // çıkıntı parlaması: kameraya dönük dörtgen, yarıçapı ~3 kpc
    const gc = new THREE.PlaneGeometry(6000, 6000);
    cikintiMesh = new THREE.Mesh(gc, yap(ISIK_V, CIKINTI_F, THREE.AdditiveBlending));
    cikintiMesh.position.set(...sahnePc(MERKEZ));
    cikintiMesh.frustumCulled = false;
    cikintiMesh.renderOrder = -7;
    galaksi.add(isik, nokta, toz, cikintiMesh);
    const cizgiYap = (pts: V3[], renk: string, taban: number, dash = 300, gap = 220) => {
      const arr = new Float32Array(pts.length * 3);
      pts.forEach((p, i) => { const s3 = sahnePc(p); arr.set(s3, i * 3); });
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const l = new THREE.Line(gg, new THREE.LineDashedMaterial({ color: renk, dashSize: dash, gapSize: gap, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      l.computeLineDistances();
      l.frustumCulled = false;
      l.userData.taban = taban;
      galaksi!.add(l);
      galaksiCizgi.push(l);
    };
    for (const k of KOLLAR) {
      const [t0, t1] = kolTam(k);
      cizgiYap(kolNoktalari(k, 240, k.ciz), k.renk, 0.7);
      // uzantılar (varsayım): daha sönük ve daha seyrek kesikli
      if (t0 < k.ciz[0]) cizgiYap(kolNoktalari(k, 40, [t0, k.ciz[0]]), k.renk, 0.3, 160, 380);
      if (t1 > k.ciz[1]) cizgiYap(kolNoktalari(k, 240, [k.ciz[1], t1]), k.renk, 0.3, 160, 380);
    }
    // çubuğun ana ekseni ve çevresi: yarı uzunluk 5 kpc, yarı en 1,1 kpc
    const cb = CUBUK.aci * DER, elips: V3[] = [];
    for (let i = 0; i <= 96; i++) {
      const t = (i / 96) * 2 * Math.PI, x = CUBUK.yariUzunluk * Math.cos(t), y = CUBUK.yariEn * Math.sin(t);
      elips.push([MERKEZ[0] - (x * Math.cos(cb) - y * Math.sin(cb)), x * Math.sin(cb) + y * Math.cos(cb), MERKEZ[2]]);
    }
    cizgiYap(elips, '#ffcf8a', 0.7, 220, 160);
    galaksi.visible = false;
    kok.add(galaksi);
  }

  // ---------- Etiketler ----------
  function etiketYap(ad: string, renk: string, model: boolean, varsayim = false): HTMLButtonElement {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'eg-etiket' + (model ? ' model' : '');
    el.style.setProperty('--c', renk);
    el.innerHTML = '<i></i><span></span>';
    el.querySelector('span')!.textContent = varsayim ? `${ad} · varsayım` : model ? `${ad} · model` : ad;
    el.hidden = true;
    etiketKap.append(el);
    return el;
  }
  function etiketleriKur() {
    const ekle = (e: Omit<Etiket, 'el'> & { renk: string }) => {
      const el = etiketYap(e.ad, e.renk, e.model, e.varsayim);
      const t = { ...e, el } as Etiket;
      el.addEventListener('click', () => a.secildi(e.n()));
      etiketler.push(t);
    };
    ekle({ ad: 'Güneş', renk: '#ffd9a0', model: false, oncelik: -2, n: () => gunes, yer: () => [0, 0, 0], kosul: () => sonYildizAlfa > 0.3 });
    for (const s of nesneler) {
      if (s.olcu === 'model') ekle({ ad: s.ad, varsayim: !!s.varsayim, renk: s.id === 'cubuk' ? '#ffcf8a' : (KOLLAR.find((k) => s.id.replace('kolx-', 'kol-') === `kol-${k.id}`)?.renk ?? '#a8dcff'), model: true, oncelik: 3, n: () => s, yer: () => s.yer, kosul: () => modelAcik && sonG !== null && sonG.uzaklik / PC_AB > 700 });
      else ekle({ ad: s.ad, renk: s.yonOku ? '#cfd9ee' : (TUR_RENK[s.tur] ?? '#cfd9ee'), model: false, oncelik: s.yonOku ? 2 : s.tur === 'kara delik' || s.tur === 'uydu galaksi' ? 0 : 1.5, n: () => s, yer: () => s.yer, kosul: () => sonYildizAlfa > 0.3 && sonG !== null && (sonG.uzaklik / PC_AB < 5000 || s.yonOku === true || s.tur === 'kara delik' || s.tur === 'uydu galaksi') });
    }
    // Seçili takımyıldızının adı: uzaklaşınca şekil bir noktaya iner, etiket izlemeyi sürdürür
    ekle({ ad: '', renk: '#ffd98a', model: false, oncelik: -3, n: () => takimNesnesi(), yer: () => takimMerkezi() ?? [0, 0, 0], kosul: () => seciliTakim !== '' && sonYildizAlfa > 0.3 && takimMerkezi() !== null, dinamik: () => (TAKIMLAR[seciliTakim]?.[0] ?? seciliTakim) });
    // İsimli parlak yıldızlar: Dünya'dan en parlak 40 ad + 10 pc içindeki adlı yıldızlar
    const parlak: number[] = [];
    for (let i = 0; i < 5071; i++) if (OzelAd[i]) parlak.push(i);
    parlak.sort((x, y) => Gm[x] - Gm[y]);
    parlak.length = Math.min(parlak.length, 40);
    const yakinAd: number[] = [];
    for (let i = 5071; i < n - 1; i++) if (OzelAd[i]) yakinAd.push(i);
    for (const i of [...parlak, ...yakinAd]) {
      ekle({ ad: Ad[i], renk: '#cfd9ee', model: false, oncelik: 1, star: i, n: () => yildizSec(i)!, yer: () => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], kosul: () => sonYildizAlfa > 0.3 && yildizBoyu(i) >= 4.2 && sonG !== null && sonG.uzaklik / PC_AB < 3000 });
    }
  }
  const yildizBoyu = (i: number) => (yildizGeo ? (yildizGeo.getAttribute('boy') as THREE.BufferAttribute).getX(i) : 0);

  // ---------- Her kare ----------
  function ciz(g: CizGirdi): { gok: number; gunes: number; pozlama: number } {
    sonG = g;
    const dis = g.dis !== null || g.icten;
    const gercek = dis ? 1 : sm(g.uzaklik, 2e3, 2e4);
    const gunesF = dis ? 0 : 1 - sm(g.uzaklik, 150, 1500);
    sonYildizAlfa = gercek;
    const uzPc = g.uzaklik / PC_AB;
    // Kameranın gerçek yeri (AB, ekliptik)
    const kp = g.kam.position;
    const C: V3 = g.icten ? [g.F[0], g.F[1], g.F[2]] : [g.F[0] + g.uzaklik * kp.x, g.F[1] - g.uzaklik * kp.z, g.F[2] + g.uzaklik * kp.y];
    sonC = C;
    if (!yildizPts || !yildizGeo) return { gok: 1 - gercek, gunes: gunesF, pozlama: 0 };
    // Pozlama yalnız yakın çevrede yıldızları görünür tutar; uzakta yapay parlaklık verilmez: tek tek yıldızlar sönüp galaksinin ışığına karışır
    const pozlama = g.icten ? 0 : Math.min(5, 2.2 * Math.log10(Math.max(1, uzPc)));
    // Galaksi ölçeğinde yakın yıldızlar tek pikselde yığılır; yavaşça sönerler (ölçülen veri 1 kpc içinde)
    const uzakSon = 1 - sm(uzPc, 1500, 12000);
    const gorun = gercek > 0.004;
    yildizPts.visible = gorun && uzakSon > 0.004;
    const yu = (yildizPts.material as THREE.ShaderMaterial).uniforms;
    yu.gD.value = gercek * uzakSon; yu.gS.value = gercek;
    // vurgu geçişi: ~0,45 sn'de yumuşak; azaltılmış harekette anında
    const simdi = performance.now(), dt = Math.min(0.1, Math.max(0, (simdi - sonZaman) / 1000)); sonZaman = simdi;
    const adim = azHareket ? 1 : 1 - Math.exp(-dt / 0.15);
    const dimHedef = seciliTakim ? 1 : 0;
    dimDeger += (dimHedef - dimDeger) * adim; if (Math.abs(dimHedef - dimDeger) < 0.003) dimDeger = dimHedef;
    yu.dim.value = dimDeger;
    let suruyor = dimDeger !== dimHedef;
    for (let i = 0; i < n; i++) {
      const h = VurHedef[i], v = Vur[i];
      if (v !== h) { const y = v + (h - v) * adim; Vur[i] = Math.abs(h - y) < 0.003 ? h : y; suruyor = true; }
    }
    if (suruyor) { (yildizGeo.getAttribute('vurgu') as THREE.BufferAttribute).needsUpdate = true; a.kirli(); }
    const pos = (yildizGeo.getAttribute('position') as THREE.BufferAttribute), boyA = (yildizGeo.getAttribute('boy') as THREE.BufferAttribute);
    const secIdx = g.dis?.yildiz?.idx ?? -1;
    // Seçili takımyıldızının en parlak yıldızı en az ~5 px görünsün diye ortak bir kadir ofseti: yıldızlar arası parlaklık FARKI korunur (Rigel > Betelgeuse > …)
    let ofset = 0;
    if (secListe.length) {
      let mMin = 99;
      for (const i of secListe) { const d = Math.hypot(P[i * 3] - C[0], P[i * 3 + 1] - C[1], P[i * 3 + 2] - C[2]) / PC_AB; mMin = Math.min(mMin, Mut[i] + 5 * Math.log10(Math.max(d, 1e-7) / 10) - pozlama); }
      ofset = Math.min(14, Math.max(0, mMin + 0.533));
    }
    if (gorun && (uzakSon > 0.004 || secListe.length)) { // galaksi ölçeğinde yıldızlar sönük: boşuna hesaplama
      const pa = pos.array as Float32Array, ba = boyA.array as Float32Array;
      const [F0, F1, F2] = g.F, k = g.k;
      for (let i = 0; i < n; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        pa[i * 3] = (x - F0) * k; pa[i * 3 + 1] = (z - F2) * k; pa[i * 3 + 2] = -(y - F1) * k;
        const d = Math.hypot(x - C[0], y - C[1], z - C[2]) / PC_AB;
        const meff = Mut[i] + 5 * Math.log10(Math.max(d, 1e-7) / 10) - pozlama - ofset * Vur[i];
        const raw = 4.6 - 0.75 * meff;
        ba[i] = raw < 0.6 ? 0 : Math.min(10, Math.max(1.1, raw)) + (i === secIdx ? 5 : 0);
      }
      pos.needsUpdate = true; boyA.needsUpdate = true;
    }
    // çizgiler
    const cizgiAlfa = (cizgilerAcik ? 1 : 0) * (dis ? 1 : sm(g.uzaklik, 1e3, 3e4));
    // Seçili takımyıldızı dışındakiler uzaklaştıkça sönük kalır: yüzlerce parsekte hepsi birden dikenli bir karmaşa olur
    const digerSon = 1 - 0.93 * sm(uzPc, 60, 400);
    for (const [l, mal, ust] of [[cizgi, cizgiMal, 0.34 * digerSon], [cizgiSec, seciliMal, 0.85], [cizgiBel, belirsizMal, 0.22 * digerSon]] as const) {
      if (!l) continue;
      mal.opacity = cizgiAlfa * ust * gercek * (mal === seciliMal ? 1 : uzakSon);
      l.visible = cizgiAlfa > 0.004 && gorun && (uzakSon > 0.004 || mal === seciliMal);
      if (!l.visible) continue;
      const seg = l.geometry.userData.seg as Int32Array;
      const pa = l.geometry.getAttribute('position') as THREE.BufferAttribute;
      const ya = (yildizGeo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
      const arr = pa.array as Float32Array;
      for (let s = 0; s < seg.length; s++) {
        const A = segA[seg[s]] * 3, B = segB[seg[s]] * 3;
        arr[s * 6] = ya[A]; arr[s * 6 + 1] = ya[A + 1]; arr[s * 6 + 2] = ya[A + 2];
        arr[s * 6 + 3] = ya[B]; arr[s * 6 + 4] = ya[B + 1]; arr[s * 6 + 5] = ya[B + 2];
      }
      pa.needsUpdate = true;
    }
    // kümeler ve bulutsular
    if (nesnePts && nesneGeo) {
      nesnePts.visible = gercek > 0.004 && (g.icten || uzPc < 6e6);
      (nesnePts.material as THREE.ShaderMaterial).uniforms.guc.value = gercek;
      if (nesnePts.visible) {
        const pa = nesneGeo.getAttribute('position') as THREE.BufferAttribute, ba = nesneGeo.getAttribute('boy') as THREE.BufferAttribute;
        const kamS = g.icten ? new THREE.Vector3(0, 0, 0) : kp;
        nesneler.forEach((s, i) => {
          if (i >= pa.count) return;
          const [x, y, z] = sahneV(s.yer, g.F, g.k);
          pa.setXYZ(i, x, y, z);
          const z0 = Math.max(1e-9, Math.hypot(x - kamS.x, y - kamS.y, z - kamS.z));
          const px = s.yonOku ? 0 : (2 * s.yaricap * g.k / z0) * g.pikselBasi;
          ba.setX(i, s.yonOku ? 0 : Math.min(180, Math.max(s.id === 'sgra' ? 9 : 9, px)) + (g.dis === s ? 6 : 0));
        });
        pa.needsUpdate = true; ba.needsUpdate = true;
      }
    }
    // galaksi modeli
    const modelF = modelAcik && !g.icten ? sm(uzPc, 150, 2500) * (g.mwK ?? 1) : 0;
    if (modelF > 0.004) galaksiKur();
    if (galaksi) {
      galaksi.visible = modelF > 0.004;
      if (galaksi.visible) {
        galaksi.scale.setScalar(PC_AB * g.k);
        galaksi.position.set(-g.F[0] * g.k, -g.F[2] * g.k, g.F[1] * g.k);
        for (const m of galaksiMalz) m.uniforms.guc.value = modelF;
        for (const l of galaksiCizgi) (l.material as THREE.LineDashedMaterial).opacity = (l.userData.taban as number) * modelF;
        cikintiMesh?.quaternion.copy(g.kam.quaternion);
      }
    }
    // etiketler (kendi yerleşimi: yalnız aday olanlar)
    etiketle(g, C);
    return { gok: 1 - gercek, gunes: gunesF, pozlama };
  }

  const kutular: [number, number, number, number][] = [];
  function etiketle(g: CizGirdi, C: V3) {
    const adaylar: { e: Etiket; x: number; y: number }[] = [];
    kutular.length = 0;
    g.kam.updateMatrixWorld();
    for (const e of etiketler) {
      if (!e.kosul()) { e.el.hidden = true; continue; }
      const [x, y, z] = sahneV(e.yer(), g.F, g.k);
      const v = gecici.set(x, y, z).applyMatrix4(g.kam.matrixWorldInverse);
      if (-v.z <= 0) { e.el.hidden = true; continue; }
      const p = v.applyMatrix4(g.kam.projectionMatrix);
      const px = ((p.x + 1) / 2) * g.en, py = ((1 - p.y) / 2) * g.boyu;
      if (px < -20 || px > g.en + 20 || py < -20 || py > g.boyu + 20) { e.el.hidden = true; continue; }
      adaylar.push({ e, x: px, y: py });
    }
    void C;
    adaylar.sort((p, q) => (p.e.n() === g.dis ? -9 : p.e.oncelik) - (q.e.n() === g.dis ? -9 : q.e.oncelik));
    for (const { e, x, y } of adaylar) {
      const w = (e.el.textContent || e.ad).length * 7.4 + 16;
      const [bx, by] = [x + 9, y - 12];
      const carp = kutular.some(([a1, b1, c1, d1]) => bx < c1 + 6 && bx + w > a1 - 6 && by < d1 + 4 && by + 22 > b1 - 4) || bx + w > g.en || by < 0;
      if (!carp || e.n() === g.dis) kutular.push([bx, by, bx + w, by + 22]);
      e.el.hidden = carp && e.n() !== g.dis;
      if (e.dinamik) { const t = e.el.querySelector('span')!, ad = e.dinamik(); if (t.textContent !== ad) t.textContent = ad; }
      e.el.classList.toggle('secili', e.n() === g.dis);
      e.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      e.el.style.setProperty('--kay', '9px');
      e.el.style.setProperty('--nokta', e.model ? '0' : '1');
    }
  }

  // ---------- Seçme ----------
  function sec(px: number, py: number): Secilebilir | null {
    const g = sonG;
    if (!g || !yildizGeo) return null;
    g.kam.updateMatrixWorld();
    let en: Secilebilir | null = null, enD = 15;
    const dene = (s: Secilebilir, yer: V3, bias: number) => {
      const [x, y, z] = sahneV(yer, g.F, g.k);
      const v = gecici.set(x, y, z).applyMatrix4(g.kam.matrixWorldInverse);
      if (-v.z <= 0) return;
      const p = v.applyMatrix4(g.kam.projectionMatrix);
      const d = Math.hypot(((p.x + 1) / 2) * g.en - px, ((1 - p.y) / 2) * g.boyu - py) - bias;
      if (d < enD) { enD = d; en = s; }
    };
    if (sonYildizAlfa > 0.3) {
      for (const s of nesneler) {
        if (s.olcu === 'model' && (!modelAcik || g.uzaklik / PC_AB < 700)) continue;
        dene(s, s.yer, s.yonOku ? 0 : 7);
      }
      const ba = (yildizGeo.getAttribute('boy') as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < n; i++) {
        if (ba[i] < 2.4) continue;
        const idx = i;
        const yer: V3 = [P[idx * 3], P[idx * 3 + 1], P[idx * 3 + 2]];
        // yalnız yakın adaylar için nesne üret
        const [x, y, z] = sahneV(yer, g.F, g.k);
        const v = gecici.set(x, y, z).applyMatrix4(g.kam.matrixWorldInverse);
        if (-v.z <= 0) continue;
        const p = v.applyMatrix4(g.kam.projectionMatrix);
        const d = Math.hypot(((p.x + 1) / 2) * g.en - px, ((1 - p.y) / 2) * g.boyu - py) - Math.min(ba[i], 12) * 0.4;
        if (d < enD) { enD = d; en = yildizSec(idx); }
      }
    }
    return en;
  }

  // ---------- Takımyıldızı bilgisi ----------
  function takimYildizlari(kisa: string): number[] {
    const s = new Set<number>();
    for (let i = 0; i < segA.length; i++) if (cizgiTakim[i] === kisa) { s.add(segA[i]); s.add(segB[i]); }
    return [...s];
  }
  const aciArasi = (u: V3, v: V3) => Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v))))) / DER;
  function takimMerkezi(): V3 | null {
    const l = takimYildizlari(seciliTakim);
    if (!l.length) return null;
    const m: V3 = [0, 0, 0];
    for (const i of l) { m[0] += P[i * 3]; m[1] += P[i * 3 + 1]; m[2] += P[i * 3 + 2]; }
    return [m[0] / l.length, m[1] / l.length, m[2] / l.length];
  }
  function sekil() {
    if (!n || !segA.length) return null;
    const idx: number[] = [];
    for (let i = 0; i < segA.length; i++) if (cizgiTakim[i] === seciliTakim) idx.push(i);
    if (!idx.length) return null;
    const yer = (i: number): V3 => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    const C = sonC;
    const goreli = (i: number): V3 => { const p = yer(i); return [p[0] - C[0], p[1] - C[1], p[2] - C[2]]; };
    const thS: number[] = [], thC: number[] = [];
    for (const s of idx) { thS.push(aciArasi(yer(segA[s]), yer(segB[s]))); thC.push(aciArasi(goreli(segA[s]), goreli(segB[s]))); }
    const ort = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length;
    const mS = ort(thS), mC = ort(thC);
    const bozulma = (ort(thS.map((t, i) => Math.abs(thC[i] / (mC || 1) - t / (mS || 1)))) / 1) * 100;
    const yildizlar = takimYildizlari(seciliTakim);
    const uz = yildizlar.map((i) => Math.hypot(...yer(i)) / PC_AB);
    let enKisa = Infinity, enUzun = 0;
    for (const s of idx) { const d = Math.hypot(...yer(segA[s]).map((x, j) => x - yer(segB[s])[j])) / PC_AB * 3.26156; enKisa = Math.min(enKisa, d); enUzun = Math.max(enUzun, d); }
    // Bakış açısı: takımyıldızının merkezinde, Güneş'e giden yön ile kameraya giden yön arasındaki açı (Güneş'ten bakınca 0°)
    const G = takimMerkezi()!;
    const bakisAcisi = aciArasi([-G[0], -G[1], -G[2]], [C[0] - G[0], C[1] - G[1], C[2] - G[2]]);
    return { bakisAcisi, ad: TAKIMLAR[seciliTakim]?.[0] ?? seciliTakim, gunesAcisi: Math.max(...thS.map((_, i) => thS[i])) , kameraAcisi: Math.max(...thC), bozulma, enKisa, enUzun, uzakMin: Math.min(...uz) * 3.26156, uzakMax: Math.max(...uz) * 3.26156 };
  }
  function takimNesnesi(): Secilebilir {
    const G = takimMerkezi() ?? [0, 0, 0];
    const pc = Math.hypot(...G) / PC_AB;
    return { id: 'takim-merkez', ad: `${TAKIMLAR[seciliTakim]?.[0] ?? seciliTakim} takımyıldızının ortası`, tur: 'takımyıldızı merkezi', olcu: 'olculen', yer: G, pc, dpc: null, yaricap: 0, min: 1e6,
      bilgi: 'Takımyıldızının çizgilerindeki yıldızların ortalama yeri.', kaynak: 'HYG v4.1 paralaksları (gokyuzu.json ve yakin.json)' };
  }
  function takimOzeti(s: Secilebilir): string {
    const y = s.yildiz;
    if (!y || !y.takim) return '';
    const liste = takimYildizlari(y.takim);
    if (!liste.length) return `${y.takimAd} takımyıldızında; bu yıldız çizgilerde yok.`;
    const uz = liste.map((i) => Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) / PC_AB * 3.26156);
    return `${y.takimAd} çizgisindeki yıldızlar Güneş’ten ${Math.round(Math.min(...uz)).toLocaleString('tr-TR')} ile ${Math.round(Math.max(...uz)).toLocaleString('tr-TR')} ışık yılı arasında: şekil yalnız buradan, Güneş'ten bakınca böyle görünüyor.`;
  }

  return {
    hazir, nesneler, get gunes() { return gunes; }, get merkez() { return merkez; },
    ciz, sec,
    bul: (id) => nesneler.find((s) => s.id === id) ?? (id === 'gunes' ? gunes : null),
    ayarla(o) {
      if (o.cizgiler !== undefined) cizgilerAcik = o.cizgiler;
      if (o.model !== undefined) modelAcik = o.model;
      if (o.takim !== undefined && o.takim !== seciliTakim) { seciliTakim = o.takim; segmentleriAyir(); }
      a.kirli();
    },
    sekil, takimOzeti, takimMerkezi, secili: () => seciliTakim,
    sayac: () => ({ olculen: n, nesne: nesneler.filter((s) => s.olcu === 'olculen' && !s.yonOku).length }),
    yonYildizaDogru(F) {
      const l = Math.hypot(...F) || 1;
      const sx = -F[0] / l, sy = -F[2] / l;
      return { yukseklik: Math.asin(sy), azimut: Math.atan2(F[1] / l, sx) };
    },
    temizle() {
      for (const f of dinleyiciler) f();
      for (const e of etiketler) e.el.remove();
      kok.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const x of [m.material].flat()) if (x) x.dispose();
      });
      sahne.remove(kok);
    },
  };
}
