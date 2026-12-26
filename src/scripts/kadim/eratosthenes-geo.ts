// ERATOSTHENES (v0.49.0, Kadim Dünya: Mısır). Saf hesap katmanı; DOM'a dokunmaz, testli (tests/eratosthenes.test.ts).
// Güneş: uruk-geo.ts'teki model (Laskar eğikliği, yörünge öğeleri) — şimdiki zamanın Meeus modeli değil.
// Yerküre: R = 6371 km'lik küre. Kırılma yok; Güneş geometrik merkezden ölçülür, çapı ayrıca hesaba girer.
// Düz model: Güneş, düz zemin üzerinde h yükseklikte, her gün kutup çevresinde bir çember çizer (en yalın "yakın Güneş" modeli).

import { cagKur, egiklik, gunesDurumu, gunesUfuk, boylamGunu, yuzyil, type Cag } from './uruk-geo.ts';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export const R_YERKURE = 6371;
export const GUNES_YARICAP = 0.2665; // derece (ortalama görünür yarıçap)

export interface Sehir {
  id: string;
  ad: string;
  enlem: number;
  boylam: number;
  /** Eratosthenes zamanında bilinen/ulaşılan bir yer mi (üçüncü şehir listesinde gruplama). */
  yakin: boolean;
}

// Koordinatlar: şehir merkezleri / bilinen kalıntı konumları (Wikipedia). Syene = bugünkü Asvan.
export const SEHIRLER: Sehir[] = [
  { id: 'syene', ad: 'Syene (Asvan)', enlem: 24.0889, boylam: 32.8998, yakin: true },
  { id: 'iskenderiye', ad: 'İskenderiye', enlem: 31.2001, boylam: 29.9187, yakin: true },
  { id: 'meroe', ad: 'Meroë', enlem: 16.938, boylam: 33.749, yakin: true },
  { id: 'rodos', ad: 'Rodos', enlem: 36.4349, boylam: 28.2176, yakin: true },
  { id: 'bizans', ad: 'Bizans (İstanbul)', enlem: 41.0082, boylam: 28.9784, yakin: true },
  { id: 'ankara', ad: 'Ankara', enlem: 39.9334, boylam: 32.8597, yakin: true },
  { id: 'tromso', ad: 'Tromsø', enlem: 69.6492, boylam: 18.9553, yakin: false },
  { id: 'kaptown', ad: 'Cape Town', enlem: -33.9249, boylam: 18.4241, yakin: false },
];

export const sehir = (id: string): Sehir => {
  const s = SEHIRLER.find((x) => x.id === id);
  if (!s) throw new Error(`Bilinmeyen şehir: ${id}`);
  return s;
};

/** Yıl: MÖ n için −n (uruk-geo'nun kullandığı numaralama). Arayüzde "MÖ 240" yazılır. */
export const yilMO = (n: number) => -n;

export const cagMO = (n: number): Cag => cagKur(yilMO(n));

/** Yaz gündönümü: ekinoksun kaç gün sonrası. */
export const yazGunu = (cag: Cag) => boylamGunu(cag, 90);

/** Yerel ortalama güneş saati (0–24) → aynı evrensel an için başka bir boylamdaki yerel saat. */
export const yerelSaat = (syeneSaati: number, boylam: number, syeneBoylam = sehir('syene').boylam) => syeneSaati + (boylam - syeneBoylam) / 15;

/** Güneşin gerçek geçiş (öğle) anı: yerel ortalama saat cinsinden. */
export const ogleSaati = (cag: Cag, d: number) => 12 - gunesDurumu(cag, d).zamanDenklemi / 15;

export interface Golge {
  /** Güneş yüksekliği, derece. */
  yuk: number;
  yon: number;
  /** Zenit uzaklığı, derece. */
  zenit: number;
  /** 1 birim boyunda çubuğun gölge boyu (Güneş ufuktaysa Infinity, altındaysa null). */
  boy: number | null;
}

export function golge(cag: Cag, d: number, yerelOrtSaat: number, enlem: number): Golge {
  const u = gunesUfuk(cag, d, yerelOrtSaat, enlem);
  const zenit = 90 - u.yuk;
  const boy = u.yuk <= 0 ? null : 1 / Math.tan(u.yuk * RAD);
  return { yuk: u.yuk, yon: u.yon, zenit, boy };
}

/** Öğle anında (meridyen geçişi) zenit uzaklığı: |enlem − sapma|. */
export function ogleZenit(cag: Cag, d: number, enlem: number): number {
  return Math.abs(enlem - gunesDurumu(cag, d).sapma);
}

/** İki nokta arasındaki büyük daire uzaklığı, km. */
export function buyukDaire(a: { enlem: number; boylam: number }, b: { enlem: number; boylam: number }): number {
  const f1 = a.enlem * RAD;
  const f2 = b.enlem * RAD;
  const dl = (b.boylam - a.boylam) * RAD;
  const c = Math.sin(f1) * Math.sin(f2) + Math.cos(f1) * Math.cos(f2) * Math.cos(dl);
  return R_YERKURE * Math.acos(Math.max(-1, Math.min(1, c)));
}

/** Aynı meridyen üzerindeki uzaklık (yalnız enlem farkı), km. */
export const meridyenUzakligi = (enlem1: number, enlem2: number) => R_YERKURE * Math.abs(enlem1 - enlem2) * RAD;

/** Çevre: C = 360° / θ · s. */
export const cevre = (aciDerece: number, uzaklikKm: number) => (360 / aciDerece) * uzaklikKm;

/** Stadyon uzunlukları (m). Kaynak ve tartışma sayfada: 157,5 Mısır (Hultsch), 185 Attika. */
export const STADYON = { misir: 157.5, attika: 185 } as const;
export const stadyonKm = (adet: number, metre: number) => (adet * metre) / 1000;

/** Eratosthenes'in aktarılan sayıları: 5000 stadyon ve 1/50 daire (7,2°) → 250 000 stadyon. */
export const ERATOSTHENES = { mesafeStadyon: 5000, aciDerece: 7.2, cevreStadyon: 250_000 } as const;

/** Gerçek meridyen çevresi (km); karşılaştırma için sabit (WGS84 meridyen çevresi). */
export const GERCEK_MERIDYEN_CEVRESI = 40007.86;

export interface Tahmin {
  km157: number;
  km185: number;
  hata157: number;
  hata185: number;
}
export function eratosthenesSonucu(): Tahmin {
  const km157 = stadyonKm(ERATOSTHENES.cevreStadyon, STADYON.misir);
  const km185 = stadyonKm(ERATOSTHENES.cevreStadyon, STADYON.attika);
  return {
    km157,
    km185,
    hata157: (km157 / GERCEK_MERIDYEN_CEVRESI - 1) * 100,
    hata185: (km185 / GERCEK_MERIDYEN_CEVRESI - 1) * 100,
  };
}

export interface HataKalemi {
  id: 'stadyon' | 'boylam' | 'donence' | 'cap';
  ad: string;
  /** Sonuca etkisi, yüzde (işaretli). Çap için ± değer (genlik). */
  yuzde: number;
  /** Çap gibi iki yönlü kalemler için true. */
  ikiYonlu: boolean;
  aciklama: string;
}

/**
 * Hata bütçesi: her kalem, öbürleri kusursuz varsayılıp tek başına sonuca ne katar.
 * Referans: gerçek enlem farkı (meridyen yayı) ve meridyen uzaklığı → çevre = 2πR.
 */
export function hataButcesi(cag: Cag, yazD: number): HataKalemi[] {
  const sy = sehir('syene');
  const al = sehir('iskenderiye');
  const dFi = al.enlem - sy.enlem;
  const mer = meridyenUzakligi(sy.enlem, al.enlem);
  const ideal = cevre(dFi, mer);
  const zAl = ogleZenit(cag, yazD, al.enlem);
  const donence = (cevre(zAl, mer) / ideal - 1) * 100;
  const boylam = (cevre(dFi, buyukDaire(sy, al)) / ideal - 1) * 100;
  const cap = (cevre(dFi - GUNES_YARICAP, mer) / ideal - 1) * 100;
  const stadyon = (STADYON.attika / STADYON.misir - 1) * 100;
  return [
    { id: 'stadyon', ad: 'Stadyonun uzunluğu', yuzde: stadyon, ikiYonlu: false, aciklama: `157,5 m ile 185 m arasındaki fark: aynı 5000 stadyon ${stadyonKm(5000, 157.5).toFixed(0)} ya da ${stadyonKm(5000, 185).toFixed(0)} km eder.` },
    { id: 'boylam', ad: 'Şehirler aynı boylamda değil', yuzde: boylam, ikiYonlu: false, aciklama: 'Kuş uçuşu uzaklık meridyen boyunca uzaklıktan uzun; çevre bu oranda büyük çıkar.' },
    { id: 'donence', ad: 'Syene tam dönencede değil', yuzde: donence, ikiYonlu: false, aciklama: "Syene'de gölge sıfır varsayılırsa açı olarak İskenderiye'nin zenit uzaklığı alınır; bu, gerçek enlem farkından büyüktür." },
    { id: 'cap', ad: 'Güneş bir nokta değil', yuzde: Math.abs(cap), ikiYonlu: true, aciklama: 'Güneş diskinin yarıçapı kadar (0,27°) okuma payı: gölgenin kenarını mı ortasını mı ölçtüğüne bağlı.' },
  ];
}

// ——— Düz Dünya + yakın Güneş ———

export interface DuzModel {
  /** Güneşin zemin üzerindeki yüksekliği, km. */
  h: number;
}

/** İki şehrin öğle zenit uzaklıklarından ve aralarındaki meridyen uzaklığından düz modelin Güneş yüksekliği. Aynı yanda olmaları gerekir (z1 > z2). */
export function duzGuneYuksekligi(z1: number, z2: number, uzaklikKm: number): number {
  return uzaklikKm / (Math.tan(z1 * RAD) - Math.tan(z2 * RAD));
}

/** Düz modelde, Güneş'in altındaki noktadan x km uzaktaki yerin öğle zenit uzaklığı. */
export const duzZenit = (xKm: number, h: number) => Math.atan(Math.abs(xKm) / h) * DEG;

export interface UcuncuSehir {
  sehir: Sehir;
  kure: number;
  duz: number;
  fark: number;
  /** Fark, Güneş çapı ve okuma payı içinde mi (ayırt edilemez)? */
  ayirtEdilemez: boolean;
}

/** Yaz gündönümü öğlesinde, iki şehirden kurulan düz modelin üçüncü şehir için tahmini ile küreninki. okumaPayi: derece (çubuk ve gölge ölçümünün toplam belirsizliği). */
export function ucuncuSehir(cag: Cag, yazD: number, id: string, okumaPayi: number): UcuncuSehir {
  const sy = sehir('syene');
  const al = sehir('iskenderiye');
  const s = sehir(id);
  const z1 = ogleZenit(cag, yazD, al.enlem);
  const z2 = ogleZenit(cag, yazD, sy.enlem);
  const h = duzGuneYuksekligi(z1, z2, meridyenUzakligi(sy.enlem, al.enlem));
  // Güneşin altındaki nokta: gerçek enlemi sapma kadar (dönence). Orada zenit 0 olan yer sapmanın enlemindedir.
  const altNokta = gunesDurumu(cag, yazD).sapma;
  const x = meridyenUzakligi(altNokta, s.enlem);
  const kure = ogleZenit(cag, yazD, s.enlem);
  const duz = duzZenit(x, h);
  const fark = Math.abs(kure - duz);
  return { sehir: s, kure, duz, fark, ayirtEdilemez: fark < 2 * GUNES_YARICAP + okumaPayi };
}

// ——— Günü akıt: iki modelde Güneş'in gün boyu hareketi ———

export interface GunNoktasi {
  yuk: number;
  yon: number;
  /** Görünen çap, derece. */
  cap: number;
}

/** Küre: gerçek Güneş; görünen çap sabit (0,53°; yörünge dış merkezliği %3 civarı, burada yok sayıldı). */
export function kureGunesi(cag: Cag, d: number, yerelSaatOrt: number, enlem: number): GunNoktasi {
  const u = gunesUfuk(cag, d, yerelSaatOrt, enlem);
  return { yuk: u.yuk, yon: u.yon, cap: GUNES_YARICAP * 2 };
}

/**
 * Düz model: Güneş h yükseklikte, kutup çevresinde r = R·(90° − sapma) yarıçaplı çemberde döner; gözlemci kutuptan p = R·(90° − enlem) uzakta.
 * Saat açısı H (derece, öğle = 0, öğleden sonra +). Görünen çap, öğledeki çapa (0,53°) göre eğik uzaklıkla ters orantılı.
 */
export function duzGunesi(h: number, sapma: number, enlem: number, H: number): GunNoktasi {
  const r = R_YERKURE * (90 - sapma) * RAD;
  const p = R_YERKURE * (90 - enlem) * RAD;
  const E = -r * Math.sin(H * RAD);
  const N = p - r * Math.cos(H * RAD);
  const d = Math.hypot(E, N);
  const yuk = Math.atan2(h, d) * DEG;
  let yon = Math.atan2(E, N) * DEG;
  yon = ((yon % 360) + 360) % 360;
  const egik = Math.hypot(h, d);
  const dNoon = Math.abs(p - r);
  const egikNoon = Math.hypot(h, dNoon);
  return { yuk, yon, cap: GUNES_YARICAP * 2 * (egikNoon / egik) };
}

/** Düz modelde bir günde Güneşin en alçak yüksekliği ve görünen çapın en küçük/en büyük oranı. */
export function duzGunOzeti(h: number, sapma: number, enlem: number) {
  let minYuk = 90;
  let minCap = Infinity;
  let maxCap = 0;
  for (let H = -180; H <= 180; H += 0.5) {
    const g = duzGunesi(h, sapma, enlem, H);
    if (g.yuk < minYuk) minYuk = g.yuk;
    if (g.cap < minCap) minCap = g.cap;
    if (g.cap > maxCap) maxCap = g.cap;
  }
  return { minYuk, minCap, maxCap, oran: maxCap / minCap };
}

// ——— Kuyu penceresi ———

export interface KuyuSonucu {
  /** Kuyunun dibinin ortası Güneşten (disk dahil) ışık alıyor mu? zenit uzaklığı ve eşik. */
  esik: number;
  /** Işık alan gün sayısı (öğle anında), yıl içinde. */
  gun: number;
  /** Işık alan günlerin gündönümüne göre aralığı [−, +] (gün). */
  aralik: [number, number] | null;
}

/** genislik, derinlik: aynı birimde. Dibin ortasının aydınlanma koşulu: Güneş merkezinin zenit uzaklığı z, tan z ≤ (genislik/2)/derinlik, diskin yarıçapı kadar pay eklenir. */
export function kuyuPenceresi(cag: Cag, enlem: number, genislik: number, derinlik: number): KuyuSonucu {
  const esik = Math.atan(genislik / 2 / derinlik) * DEG + GUNES_YARICAP;
  const yaz = yazGunu(cag);
  let ilk = Infinity;
  let son = -Infinity;
  let say = 0;
  const adim = 0.1;
  for (let d = yaz - 183; d <= yaz + 183; d += adim) {
    if (ogleZenit(cag, d, enlem) <= esik) {
      say += adim;
      const g = d - yaz;
      if (g < ilk) ilk = g;
      if (g > son) son = g;
    }
  }
  return { esik, gun: say, aralik: say > 0 ? [ilk, son] : null };
}

/** Işığın kuyu dibinde düştüğü yatay kayma (Güneşin zenit uzaklığı z, derinlik D): D·tan z. */
export const kuyuKayma = (zenit: number, derinlik: number) => derinlik * Math.tan(zenit * RAD);

// ——— Syene dönencenin neresinde? ———

/** Dönencenin enlemi = eğiklik. Syene'nin kuzeyinde (+) ya da güneyinde (−) kaç derece. */
export const syeneDonenceFarki = (yil: number) => sehir('syene').enlem - egiklik(yuzyil(yil));

/** Eğikliğin Syene'nin enlemine eşit olduğu yıl (negatif = MÖ), [alt, ust] aralığında; yoksa null. */
export function syeneDonencedeYil(alt = -6000, ust = 0): number | null {
  const f = (y: number) => syeneDonenceFarki(y);
  if (f(alt) * f(ust) > 0) return null;
  let a = alt;
  let b = ust;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (f(a) * f(m) <= 0) b = m;
    else a = m;
  }
  return (a + b) / 2;
}

// ——— Kendin ölç ———

export interface OlcumGirdisi {
  /** Her şehir için çubuk boyu ve öğle gölgesi (aynı birim). */
  cubuk1: number;
  golge1: number;
  cubuk2: number;
  golge2: number;
  /** Şehirler arası uzaklık, km. */
  uzaklik: number;
}
export interface OlcumSonucu {
  aci1: number;
  aci2: number;
  fark: number;
  cevre: number;
  hata: number;
}
export function kendinOlc(g: OlcumGirdisi): OlcumSonucu | null {
  if (![g.cubuk1, g.golge1, g.cubuk2, g.golge2, g.uzaklik].every((x) => Number.isFinite(x)) || g.cubuk1 <= 0 || g.cubuk2 <= 0 || g.golge1 < 0 || g.golge2 < 0 || g.uzaklik <= 0) return null;
  const aci1 = Math.atan(g.golge1 / g.cubuk1) * DEG;
  const aci2 = Math.atan(g.golge2 / g.cubuk2) * DEG;
  const fark = Math.abs(aci1 - aci2);
  if (fark < 0.05) return null;
  const c = cevre(fark, g.uzaklik);
  return { aci1, aci2, fark, cevre: c, hata: (c / GERCEK_MERIDYEN_CEVRESI - 1) * 100 };
}

/** Modelden hesaplanan (ölçülmemiş) çubuk/gölge: verilen çubuk boyu için öğle gölgesi. Güneş ufkun altındaysa null. */
export function hesaplananGolge(cag: Cag, d: number, enlem: number, cubuk: number): number | null {
  const z = ogleZenit(cag, d, enlem);
  if (z >= 89.5) return null;
  return cubuk * Math.tan(z * RAD);
}
