// YILDIZLAR VE SAMANYOLU (v0.33). Saf hesap: çizim yok. Sahne gezgin.ts ve gezgin-yildiz.ts'te.
//
// İki şey ayrı tutulur:
//   ÖLÇÜLEN: yıldızların ve kümelerin yönü ile uzaklığı (paralaks). Veri: gokyuzu.json, yakin.json, nesneler.json.
//   MODEL:   kollar, çubuk, disk ve çıkıntı. Hiç kimse galaksiyi dışarıdan görmedi; bunlar ölçümlere uydurulmuş modeller.
// Eksenler: Güneş merkezli galaktik Kartezyen (X → galaktik merkez, Y → dönme yönü, Z → kuzey galaktik kutup), parsek.
// Sahnenin kullandığı ekliptik eksenlere (x, y, z → sahne x, z, −y) `galaktikEkliptik` ile çevrilir.
import { EGIKLIK_J2000, type V3 } from './yorunge.ts';

const DER = Math.PI / 180;
/** 1 parsek kaç AB: 648000/π */
export const PC_AB = 648000 / Math.PI;
/** 1 parsek kaç ışık yılı */
export const PC_IY = 3.261563777;

// ---------- Birimler ve parlaklık ----------
export const pcAdan = (ab: number) => ab / PC_AB;
export const isikYili = (pc: number) => pc * PC_IY;
/** Paralaks (milisaniye) → uzaklık (pc) */
export const paralakstanPc = (mas: number) => 1000 / mas;
/** Görünür kadir ve uzaklıktan mutlak kadir: M = m − 5 log10(d / 10 pc) */
export const mutlakKadir = (m: number, pc: number) => m - 5 * Math.log10(pc / 10);
/** Mutlak kadir ve uzaklıktan görünür kadir */
export const gorunurKadir = (M: number, pc: number) => M + 5 * Math.log10(pc / 10);
export const GUNES_MUTLAK_KADIR = 4.83;
/** Işık yola çıktığında hangi yıldı? (yılı negatif = MÖ, yıl 0 yok: −1 = MÖ 1). `bugun` yıl olarak. */
export function yolaCikisYili(pc: number, bugun: number): number {
  const y = Math.round(bugun - isikYili(pc));
  return y <= 0 ? y - 1 : y;
}
// Yıllarda binlik ayracı yok (MÖ 9575); yalnız 5 haneyi aşan sayılar ayraçlı (MÖ 24.556)
const yilSayi = (y: number) => (y >= 10000 ? y.toLocaleString('tr-TR') : String(y));
export const yilYaz = (y: number) => (y < 0 ? `MÖ ${yilSayi(-y)}` : `MS ${yilSayi(y)}`);

/** B−V renk indeksi → yüzey sıcaklığı (K), Ballesteros 2012 */
export const sicaklikBV = (bv: number) => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));

// ---------- Koordinatlar ----------
// Ekvatoral J2000 → galaktik dönüşüm matrisi (Hipparcos kataloğu, ESA SP-1200). Galaktik = A · ekvatoral.
const A = [
  [-0.0548755604162154, -0.873437090234885, -0.4838350155487132],
  [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
  [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669],
];
/** Ekvatoral birim vektör (J2000) */
export function ekvVektor(ra: number, dec: number): V3 {
  const [a, d] = [ra * DER, dec * DER];
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
}
/** Ekvatoral → ekliptik (J2000), aynı yönde */
export function ekvdenEkliptik(v: V3): V3 {
  const [c, s] = [Math.cos(EGIKLIK_J2000), Math.sin(EGIKLIK_J2000)];
  return [v[0], c * v[1] + s * v[2], -s * v[1] + c * v[2]];
}
/** Gökyüzündeki bir yıldızın Güneş merkezli ekliptik konumu (parsek) */
export function yildizEkliptik(ra: number, dec: number, pc: number): V3 {
  const u = ekvdenEkliptik(ekvVektor(ra, dec));
  return [u[0] * pc, u[1] * pc, u[2] * pc];
}
/** Galaktik (l, b, d) → Güneş merkezli galaktik Kartezyen */
export function galaktikKartezyen(l: number, b: number, d: number): V3 {
  const [L, B] = [l * DER, b * DER];
  return [d * Math.cos(B) * Math.cos(L), d * Math.cos(B) * Math.sin(L), d * Math.sin(B)];
}
/** Güneş merkezli galaktik Kartezyen → ekvatoral (A ortonormal; ters = devrik) */
export function galaktikEkvatoral(v: V3): V3 {
  return [0, 1, 2].map((j) => A[0][j] * v[0] + A[1][j] * v[1] + A[2][j] * v[2]) as V3;
}
/** Güneş merkezli galaktik Kartezyen → ekliptik (sahnenin kullandığı eksenler) */
export const galaktikEkliptik = (v: V3): V3 => ekvdenEkliptik(galaktikEkvatoral(v));
/** Ekvatoral yön (derece) → galaktik boylam ve enlem (derece) */
export function galaktikYon(ra: number, dec: number): { l: number; b: number } {
  const u = ekvVektor(ra, dec);
  const g = A.map((s) => s[0] * u[0] + s[1] * u[1] + s[2] * u[2]);
  return { l: (Math.atan2(g[1], g[0]) / DER + 360) % 360, b: Math.asin(g[2]) / DER };
}

// ---------- Galaksi modeli ----------
/** Güneş–merkez uzaklığı: Reid ve ark. 2019, 8,15 ± 0,15 kpc. GRAVITY 2021'in Sgr A* ölçümü (8,275 ± 0,034) hata payı içinde uyuşur. */
export const R0 = 8150;
/** Güneş diskin ortasından yaklaşık 5,5 pc yukarıda (Reid ve ark. 2019: 5,5 ± 5,8 pc); disk düzlemi Z = −5,5 pc */
export const GUNES_YUKSEKLIK = 5.5;
/** Merkezin Güneş merkezli galaktik Kartezyen konumu */
export const MERKEZ: V3 = [R0, 0, -GUNES_YUKSEKLIK];

/** Reid ve ark. 2019 Tablo 2: log-periyodik sarmal ln(R/R_kink) = −(β − β_kink) tan ψ; β = galaktik merkezden Güneş yönüne göre
 *  azimut (dönme yönünde artar), ψ < β_kink için `psiIc`, > için `psiDis`. `ciz`: çizdiğimiz β aralığı. İçinde ölçülen maser aralığı da
 *  var, ama bütün kollar model sayılır: aralığın dışı ve içi tek çizgi, çünkü sarmal bir uyum, ölçümün kendisi değil. */
export interface Kol {
  id: string; ad: string; ciz: [number, number]; olcuAraligi: [number, number];
  bKink: number; rKink: number; psiIc: number; psiDis: number; genislik: number; renk: string;
}
export const KOLLAR: Kol[] = [
  { id: 'norma', ad: 'Norma kolu', ciz: [-41, 54], olcuAraligi: [5, 54], bKink: 18, rKink: 4460, psiIc: -1.0, psiDis: 19.5, genislik: 140, renk: '#ff8f6b' },
  { id: 'sct-cen', ad: 'Kalkan–Erboğa kolu', ciz: [-44, 104], olcuAraligi: [0, 104], bKink: 23, rKink: 4910, psiIc: 14.1, psiDis: 12.1, genislik: 230, renk: '#f2b544' },
  { id: 'sgr-car', ad: 'Yay–Karina kolu', ciz: [-25, 97], olcuAraligi: [2, 97], bKink: 24, rKink: 6040, psiIc: 17.1, psiDis: 1.0, genislik: 270, renk: '#ff6fa8' },
  { id: 'yerel', ad: 'Orion Kolu (Yerel kol)', ciz: [-8, 34], olcuAraligi: [-8, 34], bKink: 9, rKink: 8260, psiIc: 11.4, psiDis: 11.4, genislik: 310, renk: '#7fe3ff' },
  { id: 'perseus', ad: 'Kahraman kolu (Perseus)', ciz: [-23, 115], olcuAraligi: [-23, 115], bKink: 40, rKink: 8870, psiIc: 10.3, psiDis: 8.7, genislik: 350, renk: '#a98bff' },
];
/** Kolun β (derece) azimutundaki galaktosentrik yarıçapı, pc */
export function kolYaricapi(k: Kol, beta: number): number {
  const psi = (beta < k.bKink ? k.psiIc : k.psiDis) * DER;
  return k.rKink * Math.exp(-(beta - k.bKink) * DER * Math.tan(psi));
}
/** (R, β) → Güneş merkezli galaktik Kartezyen (düzlemde, Z = disk düzlemi). β = 0 Güneş yönü; β artınca dönme yönünde (Y artar). */
export function azimutKartezyen(R: number, beta: number): V3 {
  const b = beta * DER;
  return [MERKEZ[0] - R * Math.cos(b), R * Math.sin(b), -GUNES_YUKSEKLIK];
}
/** Güneş merkezli galaktik Kartezyen → galaktosentrik (R, β derece) */
export function galaktosentrik(v: V3): { R: number; beta: number } {
  const [x, y] = [R0 - v[0], v[1]];
  return { R: Math.hypot(x, y), beta: Math.atan2(y, x) / DER };
}
export function kolNoktalari(k: Kol, n: number, aralik: [number, number] = k.ciz): V3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const b = aralik[0] + ((aralik[1] - aralik[0]) * i) / n;
    return azimutKartezyen(kolYaricapi(k, b), b);
  });
}

/** Çubuk: Wegg, Gerhard ve Portail 2015 — yarı uzunluk 5,0 ± 0,2 kpc, Güneş–merkez doğrusuyla açısı 28–33° (30° alındı), ince bileşenin yüksekliği ~180 pc.
 *  Yakın uç pozitif boylamda (l ≈ +27°). */
export const CUBUK = { yariUzunluk: 5000, aci: 30, yariEn: 1100, yukseklik: 180 };
/** Disk: üstel yarıçap ölçeği ~2,6 kpc, ince disk yüksekliği ~300 pc (Bland-Hawthorn ve Gerhard 2016, yaklaşık), yıldız diski ~15 kpc'te kesilir (çizim için). */
export const DISK = { olcek: 2600, yukseklik: 300, kenar: 15000 };

/** Küçük, tekrarlanabilir rastgele sayı üreteci (mulberry32) */
export function tohum(t: number): () => number {
  return () => {
    t |= 0; t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const laplace = (r: () => number, s: number) => -s * Math.log(1 - r()) * (r() < 0.5 ? -1 : 1);

/** Kolun tam çizim aralığı: ölçüm aralığının iki yanı sarmal açısıyla uzatılır. İçe doğru (β artar) çubuğun ucuna ~2,8 kpc'e ya da 300°'ye
 *  kadar, dışa doğru (β azalır) 70° kadar. Ölçülen aralığın (`ciz`) dışı VARSAYIM: Güneş'in öbür yanını kimse bu açıyla ölçmedi. */
export function kolTam(k: Kol): [number, number] {
  let b1 = k.ciz[1];
  while (b1 < 300 && kolYaricapi(k, b1 + 2) > 2800) b1 += 2;
  return [k.ciz[0] - 70, b1];
}
/** Kolun bir β'sı ölçülen aralıkta mı, yoksa uzatma (varsayım) mı */
export const olculenKolMu = (k: Kol, beta: number) => beta >= k.ciz[0] && beta <= k.ciz[1];

export type Bilesen = 'disk' | 'kol' | 'cubuk' | 'cikinti' | 'uzakKol' | 'hii' | 'toz';
/** `tur` kodları: 0 disk, 1 kol (ölçüm aralığı), 2 çubuk, 3 çıkıntı, 4 kol uzantısı (varsayım), 5 genç yıldız bulutsusu (pembe), 6 toz şeridi */
/** Modelden n temsili nokta. Her nokta bir yıldız DEĞİL; yoğunluğu temsil eder. Konum: Güneş merkezli galaktik Kartezyen (pc). */
export function modelNoktalari(n: number, tohumu = 33): { yer: Float32Array; tur: Uint8Array } {
  const r = tohum(tohumu);
  const yer = new Float32Array(n * 3);
  const tur = new Uint8Array(n);
  // kümülatif paylar: disk, ölçülen kol, kol uzantısı, çubuk, çıkıntı, pembe bulutsu, toz
  const E = [0.36, 0.58, 0.70, 0.80, 0.87, 0.89, 1.0];
  const aralikK = KOLLAR.map(kolTam);
  const uzunluk = aralikK.map(([x, y]) => y - x);
  const toplam = uzunluk.reduce((a, b) => a + b, 0);
  const cb = CUBUK.aci * DER;
  const koldanB = () => {
    let s = r() * toplam, a = 0;
    while (a < KOLLAR.length - 1 && s > uzunluk[a]) s -= uzunluk[a++];
    return { k: KOLLAR[a], b: aralikK[a][0] + s };
  };
  for (let i = 0; i < n; i++) {
    const u = r();
    let v: V3;
    if (u < E[0]) {
      // 2B üstel dağılım: yoğunluk ∝ exp(−R/h), R pdf ∝ R exp(−R/h) = Gamma(2, h)
      let R = 0;
      do R = -DISK.olcek * (Math.log(1 - r()) + Math.log(1 - r())); while (R > DISK.kenar);
      v = azimutKartezyen(R, r() * 360);
      v[2] += laplace(r, DISK.yukseklik);
      tur[i] = 0;
    } else if (u < E[2]) {
      // ölçülen aralıktaki kol noktaları ile uzantı noktaları ayrı payla örneklenir
      const olculenIste = u < E[1];
      let k: Kol, b: number, tries = 0;
      do { ({ k, b } = koldanB()); tries++; } while (olculenKolMu(k, b) !== olculenIste && tries < 40);
      const Rk = kolYaricapi(k, b) + gauss(r) * (k.genislik / 2);
      v = azimutKartezyen(Math.max(500, Rk), b);
      v[2] += laplace(r, 150);
      tur[i] = olculenKolMu(k, b) ? 1 : 4;
    } else if (u < E[3]) {
      // çubuk: ana eksen boyunca ~düzgün, enine ince; yakın uç pozitif boylamda (azimut +açı yönünde Y artar)
      const x = (r() * 2 - 1) * CUBUK.yariUzunluk, y = gauss(r) * CUBUK.yariEn * 0.5;
      const gx = -(x * Math.cos(cb) - y * Math.sin(cb)), gy = x * Math.sin(cb) + y * Math.cos(cb);
      v = [MERKEZ[0] + gx, gy, MERKEZ[2] + laplace(r, CUBUK.yukseklik)];
      tur[i] = 2;
    } else if (u < E[4]) {
      v = [MERKEZ[0] + gauss(r) * 450, gauss(r) * 450, MERKEZ[2] + gauss(r) * 320];
      tur[i] = 3;
    } else if (u < E[5]) {
      // genç yıldız bölgeleri: kolun ekseni boyunca, dar
      const { k, b } = koldanB();
      v = azimutKartezyen(Math.max(500, kolYaricapi(k, b) + gauss(r) * (k.genislik / 5)), b);
      v[2] += gauss(r) * 60;
      tur[i] = 5;
    } else {
      // toz şeridi: kolun iç (merkeze bakan) kenarında, ışığı emer
      const { k, b } = koldanB();
      v = azimutKartezyen(Math.max(500, kolYaricapi(k, b) - k.genislik * 0.32 + gauss(r) * (k.genislik / 10)), b);
      v[2] += gauss(r) * 40;
      tur[i] = 6;
    }
    yer[i * 3] = v[0]; yer[i * 3 + 1] = v[1]; yer[i * 3 + 2] = v[2];
  }
  return { yer, tur };
}

// ---------- Takımyıldızı çizgisi uzunluğu ----------
/** İki yıldız arasındaki gerçek uzaklık (pc) */
/**
 * Diskin üstten haritası (v0.35): R kol, G toz (kolun iç kenarı), B çubuk; 0–255. x = Güneş'ten merkeze, y = galaktik dönme yönü,
 * merkez ortada, kenar DISK.kenar. Kollar KOLLAR'daki eğrilerin aynısı: etiketler ve Güneş'in yeri diskle tutar.
 * Genişlik Reid ve ark. 2019: 336 + 36·(R − 8,15) pc; görünen ışık için iki katı. Ölçülmemiş uzantı biraz sönük.
 */
export function diskHaritasi(n = 512): Uint8Array {
  const ham = [new Float32Array(n * n), new Float32Array(n * n), new Float32Array(n * n)];
  const hucre = (2 * DISK.kenar) / n;
  const damga = (kat: Float32Array, x: number, y: number, s: number, g: number) => {
    const cx = (x + DISK.kenar) / hucre, cy = (y + DISK.kenar) / hucre, w = Math.ceil((3 * s) / hucre);
    for (let j = Math.max(0, Math.floor(cy - w)); j <= Math.min(n - 1, cy + w); j++) for (let i = Math.max(0, Math.floor(cx - w)); i <= Math.min(n - 1, cx + w); i++) {
      const v = g * Math.exp(-(((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2) * hucre * hucre) / (2 * s * s));
      if (v > kat[j * n + i]) kat[j * n + i] = v;
    }
  };
  for (const k of KOLLAR) {
    const ar = kolTam(k), nok = kolNoktalari(k, 420, ar);
    nok.forEach((p, i) => {
      const b = ar[0] + ((ar[1] - ar[0]) * i) / (nok.length - 1);
      const x = p[0] - R0, y = p[1], R = Math.hypot(x, y);
      if (R > DISK.kenar) return;
      const s = Math.max(180, 336 + 0.036 * (R - R0)), uc = Math.min(1, i / 40, (nok.length - 1 - i) / 40);
      const g = (olculenKolMu(k, b) ? 1 : 0.72) * (0.15 + 0.85 * uc);
      damga(ham[0], x, y, 2 * s, g);
      const ic = (R - 1.5 * s) / R;
      damga(ham[1], x * ic, y * ic, 0.55 * s, g);
    });
  }
  const a = (CUBUK.aci * Math.PI) / 180;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * hucre - DISK.kenar, y = (j + 0.5) * hucre - DISK.kenar;
    const u = -x * Math.cos(a) + y * Math.sin(a), v = x * Math.sin(a) + y * Math.cos(a);
    ham[2][j * n + i] = Math.exp(-(((u / (0.62 * CUBUK.yariUzunluk)) ** 2) ** 1.4) - (v / CUBUK.yariEn) ** 2);
  }
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.round(255 * Math.min(1, ham[k][i])); d[i * 4 + 3] = 255; }
  return d;
}

export const aralik = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
