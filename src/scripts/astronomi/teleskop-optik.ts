// TELESKOP OPTİĞİ (v0.32.0). DOM'suz, birim mm. Optik eksen +x, yukarı +z.
//
// Üç parça:
//  1. 3B ışın izleyici: küre, düzlem, paraboloid ve ideal ince mercek yüzeyleri; her mercek yüzeyinde tam Snell,
//     kırma indisi dalga boyuna bağlı (`kirici`, optik.ts'in tablosu). optik.ts değişmedi, yalnız oradan okunuyor;
//     çünkü orada dışbükey ayna ve eğimli düzlem yok.
//  2. Aletler (NexStar 127 SLT, mercekli, Newton): yüzey listesi, açıklık, engelleme, odak uzaklığı.
//  3. Göz merceği ve çözünürlük hesapları: büyütme, görüş alanı, çıkış gözbebeği, Dawes/Rayleigh, Airy deseni.
//
// KAYNAKLI değerler (NexStar 127 SLT): açıklık 127 mm, odak 1500 mm, f/12, göz mercekleri 25 mm (60×) ve 9 mm (167×),
// Celestron ürün sayfası; 0,91″ Dawes, 1,1″ Rayleigh, 0,83° görüş alanı: B&H, Fisher Sci; ikincil ayna 38 mm: Astroshop.
// TAHMİNİ değerler (yayımlanmamış, `tahmini` listesinde): tüp boyu, düzeltme merceğinin ve aynaların eğrilik yarıçapları,
// kalınlık. Bunlar, 1500 mm odağı ve 127 mm açıklığı veren, küresel yüzeyli bir Maksutov-Cassegrain tasarımının sonucudur
// (R1, R2, Rp için tarama; spot yarıçapı Airy diskinin altında kalır). Gerçek alet farklı yarıçaplar kullanıyor olabilir.
import { kirici } from '../optik/optik.ts';

export type V3 = [number, number, number];
const D2R = Math.PI / 180;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const ek = (a: V3, b: V3, k = 1): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const eks = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const boy = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const bir = (a: V3): V3 => { const l = boy(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const kat = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];

// ---------- Yüzeyler ----------
export type Geo =
  | { k: 'kure'; c: V3; R: number; a: V3; s: 1 | -1; r0?: number; r1: number } // ((q−c)·a)·s > 0 olan yarı; eksene uzaklık r0..r1
  | { k: 'duz'; p: V3; n: V3; r0?: number; r1: number; u?: V3; e?: number } // p merkezli disk; u ve e verilirse u yönünde e kat uzamış elips (45° eğik diyagonalin ışına bakan kesiti daire olsun diye e = √2)
  | { k: 'parab'; v: V3; a: V3; f: number; r0?: number; r1: number } // tepe v, +a yönüne açılır, odak v + f·a
  | { k: 'ince'; p: V3; a: V3; f: number; r1: number }; // ideal ince mercek (göz merceği)
export interface Yuzey {
  ad: string;
  geo: Geo;
  ne: 'kir' | 'yansit' | 'yut' | 'ince' | 'ekran';
  /** kir: cam adı (`CAMLAR` anahtarı); ışın havadaysa cama girer, camdaysa havaya çıkar */
  cam?: string;
  /** bu yönde giden ışın yutulur (ikincil aynanın cam tarafı) */
  yutan?: V3;
}
export interface Parca { a: V3; b: V3; s0: number; s1: number }
export interface Iz { parcalar: Parca[]; /** ekrana vardıysa */ ekran?: V3; nm: number; son: V3 }

const EPS = 1e-6;
interface Adayi { t: number; n: V3 }
function kes(g: Geo, o: V3, d: V3): Adayi[] {
  const r: Adayi[] = [];
  switch (g.k) {
    case 'kure': {
      const q = eks(o, g.c), b = dot(q, d), c = dot(q, q) - g.R * g.R, k = b * b - c;
      if (k < 0) return r;
      const s = Math.sqrt(k);
      for (const t of [-b - s, -b + s]) {
        if (t < EPS) continue;
        const p = ek(o, d, t), w = eks(p, g.c), h = dot(w, g.a);
        if (h * g.s <= 0) continue;
        const rr = boy(eks(w, kat(g.a, h)));
        if (rr > g.r1 || rr < (g.r0 ?? 0)) continue;
        r.push({ t, n: kat(w, 1 / g.R) });
      }
      return r;
    }
    case 'duz': {
      const pay = dot(d, g.n);
      if (Math.abs(pay) < 1e-12) return r;
      const t = dot(eks(g.p, o), g.n) / pay;
      if (t < EPS) return r;
      const w = eks(ek(o, d, t), g.p);
      // elips: u doğrultusundaki bileşen e'ye bölünür (yarı eksenler r1·e ve r1)
      const rr = g.u && g.e ? Math.hypot(dot(w, g.u) / g.e, boy(eks(w, kat(g.u, dot(w, g.u))))) : boy(w);
      if (rr > g.r1 || rr < (g.r0 ?? 0)) return r;
      r.push({ t, n: g.n });
      return r;
    }
    case 'ince': {
      const pay = dot(d, g.a);
      if (Math.abs(pay) < 1e-12) return r;
      const t = dot(eks(g.p, o), g.a) / pay;
      if (t < EPS) return r;
      if (boy(eks(ek(o, d, t), g.p)) > g.r1) return r;
      r.push({ t, n: g.a });
      return r;
    }
    case 'parab': {
      const q = eks(o, g.v), ao = dot(q, g.a), ad = dot(d, g.a), ro = eks(q, kat(g.a, ao)), rd = eks(d, kat(g.a, ad));
      const A = dot(rd, rd), B = 2 * dot(ro, rd) - 4 * g.f * ad, C = dot(ro, ro) - 4 * g.f * ao, k = B * B - 4 * A * C;
      const ts = A < 1e-14 ? (Math.abs(B) < 1e-14 ? [] : [-C / B]) : k < 0 ? [] : [(-B - Math.sqrt(k)) / (2 * A), (-B + Math.sqrt(k)) / (2 * A)];
      for (const t of ts) {
        if (t < EPS) continue;
        const w = eks(ek(o, d, t), g.v), h = dot(w, g.a), rv = eks(w, kat(g.a, h)), rr = boy(rv);
        if (h < -1e-9 || rr > g.r1 || rr < (g.r0 ?? 0)) continue;
        r.push({ t, n: bir(eks(kat(g.a, 4 * g.f), kat(rv, 2))) });
      }
      return r;
    }
  }
}

/** Bir ışını yüzeylerden geçirir. nm: dalga boyu (kırma indisi için). uzun: son parçadan sonra bu kadar mm daha uzanır. */
export function izle(o0: V3, d0: V3, nm: number, yuz: Yuzey[], uzun = 160, enCok = 24): Iz {
  const iz: Iz = { parcalar: [], nm, son: d0 };
  let o = o0, d = bir(d0), s = 0, n = 1;
  for (let adim = 0; adim < enCok; adim++) {
    let en: { t: number; n: V3; y: Yuzey } | null = null;
    for (const y of yuz) for (const a of kes(y.geo, o, d)) if (!en || a.t < en.t) en = { t: a.t, n: a.n, y };
    if (!en) { iz.parcalar.push({ a: o, b: ek(o, d, uzun), s0: s, s1: s + uzun * n }); iz.son = d; return iz; }
    const q = ek(o, d, en.t), s1 = s + en.t * n;
    iz.parcalar.push({ a: o, b: q, s0: s, s1 });
    let nn = en.n; if (dot(nn, d) > 0) nn = kat(nn, -1); // d'ye karşı bakan normal
    const y = en.y;
    if (y.yutan && dot(d, y.yutan) > 0) { iz.son = d; return iz; }
    s = s1; o = q;
    if (y.ne === 'yut') { iz.son = d; return iz; }
    if (y.ne === 'ekran') { iz.ekran = q; iz.son = d; return iz; }
    if (y.ne === 'yansit') { d = bir(eks(d, kat(nn, 2 * dot(d, nn)))); continue; }
    if (y.ne === 'ince') {
      const g = y.geo as Extract<Geo, { k: 'ince' }>, F = ek(g.p, d, g.f / dot(d, g.a)); // sonsuzdan gelen demet bu noktaya toplanır
      d = bir(eks(F, q)); continue;
    }
    // kırılma
    const nc = kirici(y.cam!, nm), n2 = n === 1 ? nc : 1, r = n / n2, c = -dot(d, nn), k = 1 - r * r * (1 - c * c);
    if (k < 0) { d = bir(eks(d, kat(nn, 2 * dot(d, nn)))); continue; } // tam yansıma
    d = bir(ek(kat(d, r), nn, r * c - Math.sqrt(k)));
    n = n2;
  }
  iz.son = d;
  return iz;
}

// ---------- Aletler ----------
export type Tur = 'mak' | 'mercekli' | 'newton' | 'durbun';
export interface Alet {
  id: string; ad: string; kisa: string; tur: Tur;
  /** açıklık, odak uzaklığı, ikincil ya da ikincil benzeri engelin çapı (mm) */
  D: number; F: number; engel: number;
  /** göz merceği odakları (mm) ve göz merceğinin görünür alanı (°) */
  gozler: number[]; gorunurAlan: number;
  /** dürbün gibi göz merceği değişmeyen aletlerde sabit büyütme */
  sabitM?: number;
  cam?: string;
  cumle: string;
  /** kaynaksız değerler */
  tahmini: string[];
  kaynak: string[];
  /** kesit çizimi için ölçüler */
  g: Record<string, number>;
}

// Maksutov-Cassegrain (NexStar 127 SLT). x: eksen, ön düzeltme merceğinin tepesi x = 0; birincil x = L.
const MAK = { L: 330, t: 10, R1: 316, R2: 340, Rp: 848.3, engelR: 19, delik: 14, dY: 85 };
// Mak-Cass: düzeltme merceği (meniskus, her iki yüzün merkezi gökyüzü tarafında) → küresel birincil → merceğin arka yüzündeki
// alüminyum nokta (ikincil) → birincilin deliği → 45° diyagonal → göz merceği.
function makYuzeyler(D: number, fe: number | null): Yuzey[] {
  const m = MAK, c1: V3 = [-m.R1, 0, 0], c2: V3 = [m.t - m.R2, 0, 0], cp: V3 = [m.L - m.Rp, 0, 0], a: V3 = [1, 0, 0];
  const xf = odakX('mak'), xd = xf - m.dY;
  const y: Yuzey[] = [
    { ad: 'Düzeltme merceği, ön yüz', geo: { k: 'kure', c: c1, R: m.R1, a, s: 1, r1: D / 2 + 3 }, ne: 'kir', cam: 'bk7' },
    { ad: 'İkincil ayna (alüminyum nokta)', geo: { k: 'kure', c: c2, R: m.R2, a, s: 1, r1: m.engelR }, ne: 'yansit', yutan: a },
    { ad: 'Düzeltme merceği, arka yüz', geo: { k: 'kure', c: c2, R: m.R2, a, s: 1, r0: m.engelR, r1: D / 2 + 3 }, ne: 'kir', cam: 'bk7' },
    { ad: 'Birincil ayna', geo: { k: 'kure', c: cp, R: m.Rp, a, s: 1, r0: m.delik, r1: D / 2 + 3 }, ne: 'yansit' },
    { ad: 'Diyagonal', geo: { k: 'duz', p: [xd, 0, 0], n: bir([-1, 0, 1]), r1: 14 }, ne: 'yansit', yutan: bir([-1, 0, 1]) },
  ];
  if (fe) y.push({ ad: 'Göz merceği (ideal ince mercek)', geo: { k: 'ince', p: [xd, 0, m.dY + fe], a: [0, 0, 1], f: fe, r1: 14 }, ne: 'ince' });
  return y;
}
// Mercekli: tek mercek (renk sapınç görünsün diye; gerçek aletlerde akromat çift mercek olur).
const KEP = { t: 9, R: 931, dY: 90 };
const kepMercek = (D: number): Yuzey[] => [
  { ad: 'Objektif, ön yüz', geo: { k: 'kure', c: [KEP.R, 0, 0], R: KEP.R, a: [1, 0, 0], s: -1, r1: D / 2 + 2 }, ne: 'kir', cam: 'bk7' },
  { ad: 'Objektif, arka yüz', geo: { k: 'kure', c: [KEP.t - KEP.R, 0, 0], R: KEP.R, a: [1, 0, 0], s: 1, r1: D / 2 + 2 }, ne: 'kir', cam: 'bk7' },
];
function kepYuzeyler(D: number, fe: number | null): Yuzey[] {
  const k = KEP, xf = odakX('mercekli'), xd = xf - k.dY;
  const y: Yuzey[] = [
    ...kepMercek(D),
    { ad: 'Diyagonal', geo: { k: 'duz', p: [xd, 0, 0], n: bir([-1, 0, 1]), r1: 16 }, ne: 'yansit', yutan: bir([-1, 0, 1]) },
  ];
  if (fe) y.push({ ad: 'Göz merceği (ideal ince mercek)', geo: { k: 'ince', p: [xd, 0, k.dY + fe], a: [0, 0, 1], f: fe, r1: 14 }, ne: 'ince' });
  return y;
}
// Newton: parabol birincil (tepe x = L, −x yönüne açılır), tüpün ön ucuna yakın 45° düz ayna, yandan odaklayıcı.
const NEW = { L: 700, f: 750, zf: 115, engelR: 19 };
function newYuzeyler(D: number, fe: number | null): Yuzey[] {
  const n = NEW, xd = n.L - n.f + n.zf;
  const y: Yuzey[] = [
    { ad: 'Birincil ayna (parabol)', geo: { k: 'parab', v: [n.L, 0, 0], a: [-1, 0, 0], f: n.f, r1: D / 2 }, ne: 'yansit' },
    // Kesiti 38 mm'lik engeli verecek elips: küçük yarı eksen engelR, büyük yarı eksen engelR·√2 (ışın doğrultusundan bakınca daire).
    // Arka yüzü yansıtmaz: ışın arkadan gelirse ayna tutucusunda yutulur (yoksa eksendeki ışın aşağı yansıyıp tüpten çıkıyordu).
    { ad: 'Düz ayna', geo: { k: 'duz', p: [xd, 0, 0], n: bir([1, 0, 1]), r1: n.engelR, u: bir([1, 0, -1]), e: Math.SQRT2 }, ne: 'yansit', yutan: bir([1, 0, 1]) },
  ];
  if (fe) y.push({ ad: 'Göz merceği (ideal ince mercek)', geo: { k: 'ince', p: [xd, 0, n.zf + fe], a: [0, 0, 1], f: fe, r1: 14 }, ne: 'ince' });
  return y;
}

export const ALETLER: Alet[] = [
  {
    id: 'nexstar127', ad: 'Celestron NexStar 127 SLT', kisa: 'NexStar 127 SLT', tur: 'mak',
    D: 127, F: 1500, engel: 38, gozler: [25, 9], gorunurAlan: 50,
    cumle: 'Maksutov-Cassegrain: ışık tüpün içinde üç kez gidip gelir, 1500 mm’lik odak kısa bir tüpe sığar.',
    kaynak: ['açıklık 127 mm, odak 1500 mm, f/12', 'göz mercekleri 25 mm (60×) ve 9 mm (167×)', 'ikincil ayna 38 mm (yalnız Astroshop)'],
    tahmini: ['tüp boyu', 'düzeltme merceğinin ve aynaların eğrilik yarıçapları', 'mercek kalınlığı', 'birincilin delik çapı'],
    g: { L: MAK.L, tup: 70, dY: MAK.dY },
  },
  {
    id: 'mercekli80', ad: 'Mercekli teleskop (90/900)', kisa: 'Mercekli 90/900', tur: 'mercekli',
    D: 90, F: 900, engel: 0, gozler: [25, 9], gorunurAlan: 50,
    cumle: 'Tek mercek ışığı topluyor ama renkleri ayrı noktalara: mavinin odağı kırmızıdan daha yakında.',
    kaynak: [], tahmini: ['bütün ölçüler: bu, derste gösterilen örnek bir kurulum, bir ürün değil'],
    g: { tup: 50, dY: KEP.dY, t: KEP.t },
  },
  {
    id: 'newton150', ad: 'Aynalı teleskop (Newton 150/750)', kisa: 'Newton 150/750', tur: 'newton',
    D: 150, F: 750, engel: 38, gozler: [25, 9], gorunurAlan: 50,
    cumle: 'Parabol ayna ışığı toplar, düz ayna yana çıkarır. Aynada renkler ayrılmaz.',
    kaynak: [], tahmini: ['bütün ölçüler: bu, derste gösterilen örnek bir kurulum, bir ürün değil'],
    g: { L: NEW.L, tup: 85, zf: NEW.zf },
  },
  {
    id: 'durbun10x50', ad: 'Dürbün 10×50', kisa: 'Dürbün 10×50', tur: 'durbun',
    D: 50, F: 500, engel: 0, gozler: [], sabitM: 10, gorunurAlan: 60,
    cumle: 'İki küçük refraktör yan yana: 50 mm’lik objektif, 10 kat büyütme, iki gözle bakış. Göz merceği değişmez.',
    kaynak: ['10× büyütme ve 50 mm açıklık ürün adından'], tahmini: ['görünür alan: 60° varsayıldı, gerçek alan ≈ 6° (modele göre 5–7° arası değişir)', 'odak uzaklığı (yalnız hesapta kullanılmaz)'],
    g: {},
  },
];
export const aletBul = (id: string) => ALETLER.find((a) => a.id === id) ?? ALETLER[0];

export function yuzeyler(a: Alet, fe: number | null): Yuzey[] {
  if (a.tur === 'durbun') throw new Error('dürbün için iç kesit yok');
  return a.tur === 'mak' ? makYuzeyler(a.D, fe) : a.tur === 'mercekli' ? kepYuzeyler(a.D, fe) : newYuzeyler(a.D, fe);
}

// ---------- Odak ----------
/** Diyagonal ve göz merceğinden önceki odak noktasının x'i. Mak için tasarım çözümünden (bf = 111,5 mm), Newton için tasarımdan; mercekli aşağıda izleyiciyle bulunur. */
function paraksiyalOdak(yz: Yuzey[], nm: number, h: number): number {
  const iz = izle([-10, h, 0], [1, 0, 0], nm, yz, 0), p = iz.parcalar[iz.parcalar.length - 1].a, d = iz.son;
  return p[0] - (p[1] / d[1]) * d[0];
}
const ODAK_X: Record<string, number> = { mak: MAK.L + 111.5, newton: NEW.L - NEW.f + NEW.zf };
let kepOdak = 0;
function odakX(t: string): number {
  if (t === 'mercekli') return kepOdak || (kepOdak = paraksiyalOdak(kepMercek(90), 546, 0.5));
  return ODAK_X[t];
}
/** Sistemin (yeşil ışıkta, paraksiyal) odak uzaklığı. Mak için engelin dışından bir ışınla (h > engel yarıçapı), diğerleri küçük yükseklikle. */
export function odakUzakligi(a: Alet, nm = 546): number {
  const yz = yuzeyler(a, null).filter((y) => y.ad !== 'Diyagonal' && y.ad !== 'Düz ayna');
  const h = a.tur === 'mak' ? MAK.engelR + 1 : 0.5;
  const iz = izle([-10, h, 0], [1, 0, 0], nm, yz, 0), d = iz.son;
  return Math.abs(h / (d[1] / d[0]));
}

/** Girişten (D açıklıklı) bir demet. aci: gökte eksenden sapma (°).
 *  duzlem 'xy': eksen düzlemi xy (test ve hesap için); 'xz': ışınlar diyagonalin ışığı çıkardığı xz düzleminde, yandan bakınca görünür. */
export function demet(a: Alet, aci: number, nm: number, fe: number | null, adet: 'yelpaze' | 'koni' | 'halka' = 'yelpaze', n = 11, duzlem: 'xy' | 'xz' = 'xy'): Iz[] {
  const yz = yuzeyler(a, fe), R = a.D / 2, c = Math.cos(aci * D2R), s = Math.sin(aci * D2R);
  const d: V3 = duzlem === 'xy' ? [c, s, 0] : [c, 0, s];
  const e1: V3 = duzlem === 'xy' ? [-s, c, 0] : [-s, 0, c], e2: V3 = duzlem === 'xy' ? [0, 0, 1] : [0, 1, 0];
  const bas = (u: number, v: number): V3 => ek(ek([-140, 0, 0], e1, u), e2, v);
  const o: V3[] = [];
  if (adet === 'yelpaze') for (let i = 0; i < n; i++) o.push(bas(-R * 0.98 + (1.96 * R * i) / (n - 1), 0));
  if (adet === 'koni') for (const f of [0, 60, 120]) for (let i = 0; i < n; i++) { const h = -R * 0.98 + (1.96 * R * i) / (n - 1); o.push(bas(h * Math.cos(f * D2R), h * Math.sin(f * D2R))); }
  if (adet === 'halka') for (let h = 0; h <= 6; h++) for (let k = 0; k < Math.max(1, 6 * h); k++) { const t = (k / Math.max(1, 6 * h)) * 2 * Math.PI, r = (h / 6) * R; o.push(bas(r * Math.cos(t), r * Math.sin(t))); }
  return o.map((q) => izle(q, d, nm, yz, 170));
}

const xDiyagonal = (a: Alet) => (a.tur === 'newton' ? NEW.L - NEW.f + NEW.zf : odakX(a.tur) - a.g.dY);
const zOdak = (a: Alet) => (a.tur === 'newton' ? NEW.zf : a.g.dY);
/** Odak düzlemindeki geometrik leke. Üç alette de diyagonaldan sonra ışık +z'ye gider; ekran z = odak + kayma düzlemi. Noktalar ağırlık merkezine göre (mm). */
export function leke(a: Alet, aci: number, nm: number, kayma = 0): { rms: number; noktalar: [number, number][]; pay: number } {
  const ekran: Yuzey = { ad: 'ekran', geo: { k: 'duz', p: [xDiyagonal(a), 0, zOdak(a) + kayma], n: [0, 0, -1], r1: 80 }, ne: 'ekran' };
  const yz = [...yuzeyler(a, null), ekran], R = a.D / 2, d: V3 = [Math.cos(aci * D2R), Math.sin(aci * D2R), 0], e1: V3 = [-d[1], d[0], 0], pts: [number, number][] = [];
  for (let h = 1; h <= 18; h++) for (let k = 0; k < 6 * h; k++) {
    const t = (k / (6 * h)) * 2 * Math.PI, r = (h / 18) * R * 0.999;
    const iz = izle(ek(ek([-140, 0, 0], e1, r * Math.cos(t)), [0, 0, 1], r * Math.sin(t)), d, nm, yz, 0);
    if (iz.ekran) pts.push([iz.ekran[0], iz.ekran[1]]);
  }
  const pay = pts.length / (3 * 18 * 19); // 18 halka, h. halkada 6h nokta: toplam 6·(18·19/2) = 1026 örnek
  if (pts.length < 8) return { rms: NaN, noktalar: [], pay };
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const rms = Math.sqrt(pts.reduce((s, p) => s + (p[0] - cx) ** 2 + (p[1] - cy) ** 2, 0) / pts.length);
  return { rms, noktalar: pts.map((p) => [p[0] - cx, p[1] - cy]), pay };
}
/** Odak düzleminin ±10 mm'sinde rms'i en küçük yapan kayma. Her dalga boyunun odağı ayrı olduğu için nm ile birlikte. */
export function enIyiOdak(a: Alet, nm: number, aci = 0): { kayma: number; rms: number } {
  let en = { kayma: 0, rms: Infinity };
  for (let k = -12; k <= 12; k += 0.5) { const r = leke(a, aci, nm, k).rms; if (r < en.rms) en = { kayma: k, rms: r }; }
  return en;
}

// ---------- Göz merceği ve çözünürlük ----------
export const buyutme = (a: Pick<Alet, 'F' | 'sabitM'>, fe: number, barlow = 1) => a.sabitM ?? (a.F * barlow) / fe;
/** Gerçek görüş alanı (°) = görünür alan / büyütme. Üreticilerin kullandığı tanım (Celestron 25 mm: 50°/60 = 0,83°); göz merceklerinde açı sıkışması olduğundan tan'lı biçim gerçeği daha iyi vermez. */
export const gercekAlan = (A: number, M: number) => A / M;
export const cikisGozbebegi = (D: number, M: number) => D / M;
export const dawes = (D: number) => 116 / D; // yay saniyesi
export const rayleigh = (D: number) => 138 / D; // 1,22·λ/D, λ = 550 nm
export const enDusukFaydali = (D: number, gozbebegi = 7) => D / gozbebegi;
export const enYuksekFaydali = (D: number) => 2 * D;
/** Çıplak göze göre genişlemiş cisimlerin yüzey parlaklığı (en çok 1): çıkış gözbebeği göz bebeğinden büyükse fazlası boşa gider. */
export const yuzeyParlakligi = (D: number, M: number, gozbebegi = 7) => Math.min(1, (D / M / gozbebegi) ** 2);
/** Işık toplama: gözbebeğine göre toplam alan, engel çıkarılmış. */
export const isikToplama = (D: number, engel: number, gozbebegi = 7) => (D * D - engel * engel) / (gozbebegi * gozbebegi);
/** Işık toplamadan gelen kazanç (kadir). */
export const kadirKazanci = (D: number, engel: number, gozbebegi = 7) => 2.5 * Math.log10(isikToplama(D, engel, gozbebegi));

// Bessel J1 (Abramowitz–Stegun 9.4.4 ve 9.4.6)
export function J1(x: number): number {
  const ax = Math.abs(x);
  if (ax < 8) {
    const y = x * x;
    const a = x * (72362614232.0 + y * (-7895059235.0 + y * (242396853.1 + y * (-2972611.439 + y * (15704.4826 + y * -30.16036606)))));
    const b = 144725228442.0 + y * (2300535178.0 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y))));
    return a / b;
  }
  const z = 8 / ax, y = z * z, xx = ax - 2.356194491;
  const p = 1 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * -0.240337019e-6)));
  const q = 0.04687499995 + y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  const r = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * p - z * Math.sin(xx) * q);
  return x < 0 ? -r : r;
}
/** Halka açıklıklı (engelli) bir teleskobun nokta kaynak deseni, odak düzleminde ν = π·D·θ/λ için göreli şiddet (tepe = 1). eps: engel çapı / açıklık. */
export function airy(nu: number, eps = 0): number {
  if (Math.abs(nu) < 1e-9) return 1;
  const f = (2 * J1(nu)) / nu - (eps > 0 ? eps * eps * ((2 * J1(eps * nu)) / (eps * nu)) : 0);
  return (f / (1 - eps * eps)) ** 2;
}
/** Açısal uzaklık θ (yay saniyesi) için ν = π·D·θ/λ (D mm, λ nm). */
export const nuDan = (thetaArcsec: number, D_mm: number, lambdaNm = 550) => (Math.PI * D_mm * ((thetaArcsec * D2R) / 3600) * 1e6) / lambdaNm;
/** Airy halkasının ilk karanlık yarıçapı (yay saniyesi), engelsiz açıklık: 1,22·λ/D. */
export const airyYaricap = (D_mm: number, lambdaNm = 550) => ((1.2197 * lambdaNm * 1e-6) / D_mm / D2R) * 3600;
/** Desenin enerjisinin ilk karanlık halkanın içine düşen payı (sayısal). Engelsiz açıklıkta ≈ 0,838; engel büyüdükçe azalır. */
export function merkezPayi(eps: number): number {
  let ilk = 3.83;
  for (let nu = 3.0; nu < 5; nu += 0.001) if (airy(nu, eps) < airy(nu + 0.001, eps)) { ilk = nu; break; }
  let toplam = 0, icerde = 0;
  for (let nu = 0.005; nu < 600; nu += 0.01) { const e = airy(nu, eps) * nu; toplam += e; if (nu < ilk) icerde += e; }
  return icerde / toplam;
}
