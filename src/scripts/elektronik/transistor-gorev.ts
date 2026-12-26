// TRANSİSTÖR GÖREVİ (v0.53.0): "önce sen yap, sonra parça yapsın". Saf mantık, DOM yok, testli.
// Görev motoru: giriş sinyali, el kolunun çıkışa çevirisi, parçanın yanıtı (transistor-fizik.ts), tek sayılık sapma puanı.
// En alt kat: BjtTaban (emiter–baz tepesini aşan elektronlar, baz içinde rastgele yürüyüş, birleşme ve toplanma) olay olay sayılır.
import * as F from './transistor-fizik.ts';

export type Tur = 'bjt-npn' | 'bjt-pnp' | 'mosfet-n' | 'mosfet-p';
/** Bir deneme (s). */
export const SURE = 12;
/** El örnekleme hızı (Hz). */
export const ORNEK = 60;
export const KARE = SURE * ORNEK;

const TAU = 2 * Math.PI;
const rampa = (t: number) => Math.min(1, t / 1.5);

// ---------------------------------------------------------------- BJT görevi: fısıltıyı büyüt
export const BJT_DEVRE = { vcc: 12, rc: 470, ibQ: { npn: 60e-6, pnp: 60e-6 }, icMax: 25e-3 } as const;
/** Baz akımındaki küçük dalgalanma (A): yavaş, elle izlenebilir iki sinüsün toplamı. */
export const bjtDIb = (t: number) => 14e-6 * rampa(t) * (0.7 * Math.sin(TAU * 0.4 * t) + 0.3 * Math.sin(TAU * 0.95 * t + 0.8));

export interface GorevTanim {
  tur: Tur;
  /** Parça ve ekranda kullanılan ad */
  ad: string;
  /** Tek cümlelik görev */
  cumle: string;
  giris(t: number): number;
  girisAd: string;
  girisAralik: [number, number];
  girisYaz(v: number): string;
  /** Hedef (ideal) çıkış, elin yetişmeye çalıştığı çizgi: çizilmez, yalnız puanlanır; MOSFET'te hedef sabit ve çizilir. */
  hedef(t: number): number;
  hedefCiz: boolean;
  cikisAd: string;
  cikisAralik: [number, number];
  cikisYaz(v: number): string;
  /** Kolun konumu (0..1) → çıkış. t: zaman (MOSFET'te besleme değişir). */
  elYanit(u: number, t: number): number;
  /** Kolun başlangıç konumu */
  baslangic: number;
  /** Parçanın yanıtı. u: parçaya verilen ayar (BJT'de yok sayılır; MOSFET'te kapı gerilimi için 0..1). */
  parca(t: number, u: number): number;
  /** Yatay eksen altı: ikinci sinyal (MOSFET'te besleme) yoksa boş. */
  girisBirimKisa: string;
}

const mA = (v: number) => `${(v * 1e3).toFixed(v * 1e3 < 10 ? 1 : 0).replace('.', ',')} mA`;
const mV = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v * 1e3).toFixed(1).replace('.', ',')} mV`;

function bjtGorev(npn: boolean): GorevTanim {
  const p = npn ? F.N3904 : F.N3906;
  const { vcc, rc, icMax } = BJT_DEVRE;
  const ibQ = BJT_DEVRE.ibQ.npn;
  const q = F.bjtYuk(p, ibQ, vcc, rc);
  // Girişte gösterilen: baz gerilimindeki değişim ΔVb (mV). NPN'de VBE artınca Vb yukarı; PNP'de baz emiterden aşağı çekilince akım artar → Vb aşağı.
  const girisV = (t: number) => {
    const vbe = F.bjtDenge(p, Math.max(1e-9, ibQ + bjtDIb(t)), q.vce).vbe - q.vbe;
    return npn ? vbe : -vbe;
  };
  const beta = (q.ic / q.ib) * 1; // çalışma noktasındaki büyük-sinyal oranı
  // Küçük sinyal kazancı: IC değişimi / IB değişimi (Q'da sayısal türev)
  const d = 1e-6;
  const betaK = (F.bjtYuk(p, ibQ + d, vcc, rc).ic - F.bjtYuk(p, ibQ - d, vcc, rc).ic) / (2 * d);
  void beta;
  return {
    tur: npn ? 'bjt-npn' : 'bjt-pnp',
    ad: npn ? 'NPN transistör (2N3904)' : 'PNP transistör (2N3906)',
    cumle: npn
      ? 'Üstteki küçük dalgalanmayı, sağdaki büyük vanayı sürükleyerek aşağıdaki akıma büyüt.'
      : 'Üstteki küçük dalgalanmayı büyüt, ama bu kez ters: baz aşağı inince akım artıyor.',
    giris: girisV,
    girisAd: npn ? 'Baz gerilimi (sinyal)' : 'Baz gerilimi (sinyal; aşağı = daha çok akım)',
    girisAralik: [-0.012, 0.012],
    girisYaz: mV,
    hedef: (t) => q.ic + betaK * bjtDIb(t),
    hedefCiz: false,
    cikisAd: 'Yükten geçen akım',
    cikisAralik: [0, icMax],
    cikisYaz: mA,
    elYanit: (u) => u * icMax,
    baslangic: q.ic / icMax,
    parca: (t) => F.bjtYuk(p, Math.max(0, ibQ + bjtDIb(t)), vcc, rc).ic,
    girisBirimKisa: 'mV',
  };
}

// ---------------------------------------------------------------- MOSFET görevi: besleme sallanırken akımı tut
export const MOS_DEVRE = {
  n: { rm: 100, hedef: 0.03, rhMax: 500 },
  p: { rm: 100, hedef: 0.05, rhMax: 300 },
} as const;
/** Besleme gerilimi (V): 8 ile 14 arasında yavaş gidip gelir. */
export const mosVcc = (t: number) => 11 + 2.2 * Math.sin(TAU * 0.35 * t) + 0.8 * Math.sin(TAU * 0.8 * t + 1.1);

function mosGorev(n: boolean): GorevTanim {
  const p = n ? F.N7000 : F.BS250;
  const c = n ? MOS_DEVRE.n : MOS_DEVRE.p;
  const cikisMax = n ? 0.06 : 0.09;
  return {
    tur: n ? 'mosfet-n' : 'mosfet-p',
    ad: n ? 'N kanal MOSFET (2N7000)' : 'P kanal MOSFET (BS250P)',
    cumle: n
      ? 'Besleme sallanırken motor akımını çizgide tut; elinde yalnız ayarlı bir direnç var.'
      : 'Motor artı hatta bağlı; besleme sallanırken akımı çizgide tut. Elinde ayarlı bir direnç var.',
    giris: mosVcc,
    girisAd: 'Besleme gerilimi',
    girisAralik: [6, 16],
    girisYaz: (v) => `${v.toFixed(1).replace('.', ',')} V`,
    hedef: () => c.hedef,
    hedefCiz: true,
    cikisAd: 'Motordan geçen akım',
    cikisAralik: [0, cikisMax],
    cikisYaz: mA,
    elYanit: (u, t) => mosVcc(t) / (c.rm + u * c.rhMax),
    baslangic: 0.3,
    parca: (t, u) => F.mosYuk(p, mosVgs(n, u), mosVcc(t), c.rm).id,
    girisBirimKisa: 'V',
  };
}
/** Kapıya yaklaştırılan yükün (0..1) kapı gerilimi büyüklüğüne çevirisi (V): 0 … 10 V. */
export const mosVgs = (_n: boolean, u: number) => 10 * Math.max(0, Math.min(1, u));

export const GOREVLER: Record<Tur, GorevTanim> = {
  'bjt-npn': bjtGorev(true),
  'bjt-pnp': bjtGorev(false),
  'mosfet-n': mosGorev(true),
  'mosfet-p': mosGorev(false),
};

// ---------------------------------------------------------------- Puan
/** Tek sayı: hata RMS'i / hedefin değişen (AC) kısmının RMS'i, yüzde. Hedef sabitse (MOSFET) hedefin kendisine göre. */
export function sapma(olculen: ArrayLike<number>, hedef: ArrayLike<number>, bas = 0): number {
  const n = Math.min(olculen.length, hedef.length);
  let e2 = 0, m = 0, k = 0;
  for (let i = bas; i < n; i++) { m += hedef[i]; k++; }
  if (!k) return NaN;
  m /= k;
  let a2 = 0;
  for (let i = bas; i < n; i++) { e2 += (olculen[i] - hedef[i]) ** 2; a2 += (hedef[i] - m) ** 2; }
  const ac = Math.sqrt(a2 / k), hata = Math.sqrt(e2 / k);
  // Hedef sabitse: hata, hedefin kendisine bölünür.
  return (100 * hata) / (ac > 1e-9 * Math.max(1, Math.abs(m)) ? ac : Math.max(Math.abs(m), 1e-12));
}

/** Parçanın yanıt dizisi. u: MOSFET'te kapı ayarı. */
export function parcaIzi(g: GorevTanim, u = 0): Float32Array {
  const a = new Float32Array(KARE);
  for (let i = 0; i < KARE; i++) a[i] = g.parca(i / ORNEK, u);
  return a;
}
export function hedefIzi(g: GorevTanim): Float32Array {
  const a = new Float32Array(KARE);
  for (let i = 0; i < KARE; i++) a[i] = g.hedef(i / ORNEK);
  return a;
}

// ================================================================ En alt kat: BJT'de olay sayımı
/** Küçük bir tohumlu rastgele sayı üretici (Mulberry32). */
export function tohum(t: number) {
  return () => { t = (t + 0x6d2b79f5) | 0; let a = Math.imul(t ^ (t >>> 15), 1 | t); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
}

/** Birleşme sönümü: bir adımda birleşme olasılığı h. Baz genişliği 10 adım ve β ≈ 220 olacak biçimde: h = (1/221)/10². */
export const BAZ_ADIM = 10;
export const BIRLESME_H = 1 / (1 + F.N3904.betaF) / (BAZ_ADIM * BAZ_ADIM);
/** Emiter–baz jonksiyonundaki yerleşik gerilim (V): tepenin yüksekliği = φ − VBE. */
export const PHI0 = 0.75;
/** Adaylar: her karede emiterden bazın önüne gelen elektron sayısı. */
export const ADAY = 200;

export interface BazOlayi { sonuc: 'kolektor' | 'baz'; adim: number }

export class BjtTaban {
  /** Baz–emiter gerilimi (V) */
  vbe = 0.64;
  /** Baz genişliği çarpanı (1 = gerçek orana göre) */
  genislik = 1;
  nAday = 0;
  nEnj = 0;
  nKol = 0;
  nBaz = 0;
  private r: () => number;
  constructor(tohumSayi = 7) { this.r = tohum(tohumSayi); }

  get tepe() { return PHI0 - this.vbe; }
  /** Bir adayın tepeyi aşma olasılığı: enerjisi E olan elektronların oranı e^(−E/kT) (Boltzmann kuyruğu). */
  get gecisOlasiligi() { return Math.min(1, Math.exp(-this.tepe / F.VT)); }
  get w() { return Math.max(2, Math.round(BAZ_ADIM * this.genislik)); }
  sifirla() { this.nAday = this.nEnj = this.nKol = this.nBaz = 0; }

  /** Bir adayın enerjisi (eV, tepe tabanından): üstel dağılım. */
  adayEnerjisi(): number { return -F.VT * Math.log(1 - this.r()); }

  /** Bir adım: x ± 1, sola yansır (emiter tepesi geri iter), sağda kolektöre düşer, her adımda h olasılıkla delikle birleşir. */
  adim(x: number): { x: number; son?: BazOlayi['sonuc'] } {
    x += this.r() < 0.5 ? -1 : 1;
    if (x < 0) x = 0;
    if (x >= this.w) return { x, son: 'kolektor' };
    if (this.r() < BIRLESME_H) return { x, son: 'baz' };
    return { x };
  }
  /** Bir elektronu sonuna kadar yürütür (görünmeyen sayım). */
  yuru(): BazOlayi {
    let x = 1, s = 0;
    for (;;) {
      s++;
      const a = this.adim(x);
      if (a.son) return { sonuc: a.son, adim: s };
      x = a.x;
    }
  }
  kaydet(s: BazOlayi['sonuc']) { this.nEnj++; if (s === 'kolektor') this.nKol++; else this.nBaz++; }

  /** Bir kare için aday sayısı kadar enerji örnekler ve tepeyi aşan sayıyı verir (≤ 200 aday tek tek, fazlası iki terimli dağılımdan). */
  gec(adaySayi: number): number {
    this.nAday += adaySayi;
    const p = this.gecisOlasiligi;
    if (adaySayi <= 400) {
      let k = 0;
      for (let i = 0; i < adaySayi; i++) if (this.r() < p) k++;
      return k;
    }
    // Çok aday: ortalama ve sapma ile yaklaşık iki terimli örnekleme (Poisson/Normal).
    const mu = adaySayi * p, sd = Math.sqrt(mu * (1 - p));
    let z = 0;
    for (let i = 0; i < 12; i++) z += this.r();
    z -= 6;
    return Math.max(0, Math.round(mu + sd * z));
  }
  /** Görünmeyen elektronları da sayar: n kare × ADAY aday, hepsi sonuna kadar yürütülür. Üst sınır: karede 4000 yürüyüş. */
  hizli(kare: number): number {
    let top = 0;
    const k = this.gec(kare * ADAY);
    const n = Math.min(k, 4000);
    for (let i = 0; i < n; i++) this.kaydet(this.yuru().sonuc);
    top += n;
    return top;
  }
  /** β = toplanan / birleşen; birleşen yoksa NaN. */
  get beta() { return this.nBaz ? this.nKol / this.nBaz : NaN; }
  /** β için Poisson belirsizliği (bağıl): 1/√(birleşen) */
  get betaHata() { return this.nBaz ? 1 / Math.sqrt(this.nBaz) : NaN; }
}

/** Eğri noktalarından log10(oran) – VBE doğrusunun eğimi: gerilim başına dekad → mV/dekad. */
export function mvDekad(nok: [number, number][]): number {
  const p = nok.filter(([, y]) => y > 0);
  if (p.length < 3) return NaN;
  const n = p.length;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const [x, y] of p) { const ly = Math.log10(y); sx += x; sy += ly; sxx += x * x; sxy += x * ly; }
  const m = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  return m > 0 ? 1000 / m : NaN;
}

// ================================================================ MOSFET taban katı: kapı yükü, kanal elektronları, savağa varış sayımı
/**
 * Kanalın 750 nm'lik bütün boyu, 13,3 nm derinlikte bir dilim (alan 1·10⁻¹⁴ m²). Oksit kalınlığı 20 nm seçildi:
 * datasheet vermiyor; VGS(maks) = 20 V ile birlikte 1 GV/m oksit alanına denk geliyor, SiO₂ için makul (≈ 10 MV/cm).
 * Taşıyıcı hareketliliği (n: 0,04; p: 0,015 m²/Vs) kanal genişliğini k0 = µ·Cox·W/L'den çıkarmak için.
 */
export const MOS = { tox: 20e-9, epsOx: 3.453e-11, L: 0.75e-6, d: 13.3e-9, q: 1.602e-19, yavas: 1e10 } as const;
export const mosCox = () => MOS.epsOx / MOS.tox;
export const mosAlan = () => MOS.L * MOS.d;
/** Kapıya 1 V verince dilimdeki yük sayısı. */
export const MOS_E_PER_V = () => (mosCox() * mosAlan()) / MOS.q;
export const mosGenislik = (p: F.MosParca) => (p.k0 * MOS.L) / ((p.kutup === 'n' ? 0.04 : 0.015) * mosCox());

export class MosTaban {
  vgs = 5;
  vds = 5;
  varan = 0;
  /** Gerçek (yavaşlatılmamış) süre, s */
  sure = 0;
  /** Elektronların kanalda ortalama yer değiştirmesi, 0..1 (görüntü için) */
  faz = 0;
  p: F.MosParca;
  private r: () => number;
  constructor(p: F.MosParca, tohumSayi = 11) { this.p = p; this.r = tohum(tohumSayi); }
  /** Kapıdaki yük sayısı (bütün kapı yükü) */
  get nG() { return Math.round(MOS_E_PER_V() * this.vgs); }
  /** Kanal kalınlığının boy boyunca ortalaması (0..1): sıkışmada savak ucu boşalır */
  get ortKal() {
    let s = 0;
    for (let i = 0; i < 40; i++) s += F.kanalKalinligi(this.p, this.vgs, this.vds, (i + 0.5) / 40);
    return s / 40;
  }
  get nE() { return Math.round(MOS_E_PER_V() * F.vovEtkin(this.p, this.vgs) * this.ortKal); }
  /** Kapı yükünün kanalı beslemeyen kısmı: tükenme tabakasında açığa çıkan sabit iyonlar */
  get nIyon() { return Math.max(0, this.nG - this.nE); }
  /** Eşiğe kadar bütün kapı yükünün gittiği iyon sayısı (görüntüde tükenme derinliği için) */
  get nEsik() { return Math.round(MOS_E_PER_V() * this.p.Vth); }
  /** Dilimden saniyede geçen taşıyıcı sayısı (gerçek zamanda): I·d/(W·q) */
  get oran() { return (F.mosId(this.p, this.vgs, this.vds) * MOS.d) / (mosGenislik(this.p) * MOS.q); }
  private poisson(m: number): number {
    if (m <= 0) return 0;
    if (m > 40) { // büyük ortalamada normal yaklaşıklık
      const u1 = Math.max(1e-12, this.r()), u2 = this.r();
      return Math.max(0, Math.round(m + Math.sqrt(m) * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)));
    }
    const L = Math.exp(-m);
    let k = 0, p = 1;
    do { k++; p *= this.r(); } while (p > L);
    return k - 1;
  }
  /** Bir ekran karesi: yavaşlatılmış dt süresi boyunca olaylar. Döndürülen: bu karede savağa varan sayısı */
  adim(dt: number): number {
    const gercek = dt / MOS.yavas;
    const n = this.poisson(this.oran * gercek);
    this.varan += n; this.sure += gercek;
    const ne = Math.max(1, this.nE);
    this.faz = (this.faz + n / ne) % 1;
    return n;
  }
  /** Gerçek süre boyunca hızlı say (süpürme için) */
  hizli(gercekSure: number) {
    const n = this.poisson(this.oran * gercekSure);
    this.varan += n; this.sure += gercekSure;
  }
  /** Sayımdan çıkarılan akım, A */
  get akimSayim() { return this.sure > 0 ? (this.varan * MOS.q * mosGenislik(this.p)) / (MOS.d * this.sure) : NaN; }
  sifirla() { this.varan = 0; this.sure = 0; }
}

/** Eksen üstü için yuvarlak bir üst sınır (1, 2, 2,5, 5 × 10ⁿ). */
export function guzelUst(v: number): number {
  if (!(v > 0)) return 1;
  const e = Math.floor(Math.log10(v)), f = v / 10 ** e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * 10 ** e;
}
