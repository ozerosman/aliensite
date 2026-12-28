// Kübik kristal yapıları (sc, bcc, fcc, elmas, NaCl) ve X ışını toz kırınımı (Bragg yasası).
// Kabul: atomik saçılma çarpanı f sabit ve atom numarasıyla (Z) orantılıdır.

export type YapiId = 'sc' | 'bcc' | 'fcc' | 'elmas' | 'nacl';

/** Bakır Kα1 dalga boyu (Å) */
export const LAMBDA_CU = 1.5406;

export interface TabanAtomu {
  /** Birim hücre içi kesirli koordinatlar [0, 1) */
  x: number;
  y: number;
  z: number;
  /** Atom numarası (saçılma çarpanı kabulü f = Z) */
  zAtom: number;
  ad: string;
  /** Görsel renk grubu (0: birincil, 1: ikincil iyon) */
  tur: 0 | 1;
}

export interface YapiBilgi {
  id: YapiId;
  ad: string;
  ornekAd: string;
  /** Varsayılan örgü sabiti a (Å) */
  varsayilanA: number;
}

export const YAPILAR: readonly YapiBilgi[] = [
  { id: 'sc', ad: 'Basit kübik (sc)', ornekAd: 'Polonyum (sc)', varsayilanA: 3.35 },
  { id: 'bcc', ad: 'Hacim merkezli (bcc)', ornekAd: 'Demir (Fe, bcc)', varsayilanA: 2.8665 },
  { id: 'fcc', ad: 'Yüzey merkezli (fcc)', ornekAd: 'Bakır (Cu, fcc)', varsayilanA: 3.6149 },
  { id: 'elmas', ad: 'Elmas', ornekAd: 'Elmas (C)', varsayilanA: 3.567 },
  { id: 'nacl', ad: 'Kaya tuzu (NaCl)', ornekAd: 'NaCl', varsayilanA: 5.6402 },
];

export interface YapiCarpaniSonuc {
  re: number;
  im: number;
  mutlak: number;
}

export interface KirinimCizgisi {
  h: number;
  k: number;
  l: number;
  /** Aynı d aralığına düşen aileler (ör. "333 / 511") */
  etiket: string;
  d: number;
  ikiTheta: number;
  katSayisi: number;
  mutlakF: number;
  /** En güçlü çizgi 100 olacak şekilde ölçekli şiddet */
  siddet: number;
}

/** Seçilen kübik yapının birim hücre taban atomlarını döner. */
export function hucre(yapi: YapiId): TabanAtomu[] {
  if (yapi === 'sc') {
    return [{ x: 0, y: 0, z: 0, zAtom: 26, ad: 'M', tur: 0 }];
  }
  if (yapi === 'bcc') {
    return [
      { x: 0, y: 0, z: 0, zAtom: 26, ad: 'Fe', tur: 0 },
      { x: 0.5, y: 0.5, z: 0.5, zAtom: 26, ad: 'Fe', tur: 0 },
    ];
  }
  if (yapi === 'fcc') {
    return [
      { x: 0, y: 0, z: 0, zAtom: 29, ad: 'Cu', tur: 0 },
      { x: 0.5, y: 0.5, z: 0, zAtom: 29, ad: 'Cu', tur: 0 },
      { x: 0.5, y: 0, z: 0.5, zAtom: 29, ad: 'Cu', tur: 0 },
      { x: 0, y: 0.5, z: 0.5, zAtom: 29, ad: 'Cu', tur: 0 },
    ];
  }
  if (yapi === 'elmas') {
    const fcc: [number, number, number][] = [
      [0, 0, 0],
      [0.5, 0.5, 0],
      [0.5, 0, 0.5],
      [0, 0.5, 0.5],
    ];
    const liste: TabanAtomu[] = [];
    for (const [x, y, z] of fcc) {
      liste.push({ x, y, z, zAtom: 6, ad: 'C', tur: 0 });
      liste.push({ x: x + 0.25, y: y + 0.25, z: z + 0.25, zAtom: 6, ad: 'C', tur: 0 });
    }
    return liste;
  }
  // NaCl: Na⁺ (Z=11) fcc + Cl⁻ (Z=17) (0.5, 0, 0) kaydırılmış fcc
  const fcc: [number, number, number][] = [
    [0, 0, 0],
    [0.5, 0.5, 0],
    [0.5, 0, 0.5],
    [0, 0.5, 0.5],
  ];
  const liste: TabanAtomu[] = [];
  for (const [x, y, z] of fcc) {
    liste.push({ x, y, z, zAtom: 11, ad: 'Na', tur: 0 });
    liste.push({ x: (x + 0.5) % 1, y, z, zAtom: 17, ad: 'Cl', tur: 1 });
  }
  return liste;
}

/** En yakın komşu sayısı ve uzaklığı (örgü sabiti a cinsinden). */
export function komsu(yapi: YapiId): { sayi: number; uzaklik: number } {
  switch (yapi) {
    case 'sc':
      return { sayi: 6, uzaklik: 1 };
    case 'bcc':
      return { sayi: 8, uzaklik: Math.sqrt(3) / 2 };
    case 'fcc':
      return { sayi: 12, uzaklik: Math.SQRT2 / 2 };
    case 'elmas':
      return { sayi: 4, uzaklik: Math.sqrt(3) / 4 };
    case 'nacl':
      return { sayi: 6, uzaklik: 0.5 };
  }
}

/** Değen eş kürelerle doluluk oranı (birim hücre hacminin atom küreleriyle dolu payı). */
export function doluluk(yapi: YapiId): number {
  const atomSayisi = hucre(yapi).length;
  const r = komsu(yapi).uzaklik * 0.5;
  return atomSayisi * ((4 / 3) * Math.PI * r * r * r);
}

/** Kübik kristalde (hkl) düzlemleri arası uzaklık d (Å). */
export function duzlemAraligi(a: number, h: number, k: number, l: number): number {
  const s = h * h + k * k + l * l;
  if (s <= 0 || a <= 0) return Infinity;
  return a / Math.sqrt(s);
}

/** Bragg yasasından 2θ açısı (derece). λ > 2d ise kırınım olmaz (null). */
export function braggIkiTheta(d: number, lambda = LAMBDA_CU): number | null {
  if (d <= 0 || lambda <= 0) return null;
  const sinT = lambda / (2 * d);
  if (sinT >= 1) return null;
  return ((2 * Math.asin(sinT)) * 180) / Math.PI;
}

/** Yapı çarpanı F(hkl) = ∑ f_j exp(2πi (h x_j + k y_j + l z_j)), f_j = Z_j kabulüyle. */
export function yapiCarpani(yapi: YapiId, h: number, k: number, l: number): YapiCarpaniSonuc {
  const atomlar = hucre(yapi);
  let re = 0;
  let im = 0;
  for (let i = 0; i < atomlar.length; i++) {
    const at = atomlar[i];
    const aci = 2 * Math.PI * (h * at.x + k * at.y + l * at.z);
    re += at.zAtom * Math.cos(aci);
    im += at.zAtom * Math.sin(aci);
  }
  return { re, im, mutlak: Math.hypot(re, im) };
}

/** Kübik simetride {hkl} ailesinin eşdeğer düzlem sayısı (kat sayısı, h ≥ k ≥ l ≥ 0). */
export function katSayisi(h: number, k: number, l: number): number {
  const sifirDegil = (h > 0 ? 1 : 0) + (k > 0 ? 1 : 0) + (l > 0 ? 1 : 0);
  const isaret = 1 << sifirDegil;
  let perm: number;
  if (h === k && k === l) perm = 1;
  else if (h === k || k === l || h === l) perm = 3;
  else perm = 6;
  return perm * isaret;
}

/** Lorentz-kutuplanma çarpanı: (1 + cos² 2θ) / (sin² θ cos θ). */
export function lorentzKutuplanma(ikiThetaDerece: number): number {
  const ikiT = (ikiThetaDerece * Math.PI) / 180;
  const t = ikiT * 0.5;
  const sinT = Math.sin(t);
  const cosT = Math.cos(t);
  const cos2T = Math.cos(ikiT);
  const payda = sinT * sinT * cosT;
  return payda > 1e-12 ? (1 + cos2T * cos2T) / payda : 0;
}

/**
 * Verilen yapı ve örgü sabiti a (Å) için 2θ ∈ [minIkiTheta, maxIkiTheta] toz kırınım deseni.
 * En güçlü çizgi 100'e ölçeklenir.
 */
export function tozDeseni(
  yapi: YapiId,
  a: number,
  lambda = LAMBDA_CU,
  minIkiTheta = 10,
  maxIkiTheta = 100,
): KirinimCizgisi[] {
  if (a <= 0 || lambda <= 0) return [];
  const sinMaks = Math.sin(((Math.min(179, maxIkiTheta) * 0.5) * Math.PI) / 180);
  const sMaks = Math.floor(((2 * a * sinMaks) / lambda) ** 2);
  const hMaks = Math.floor(Math.sqrt(Math.max(0, sMaks)));

  // Aynı s = h²+k²+l² değerine düşen aileleri tek 2θ çizgisinde topla
  const gruplar = new Map<
    number,
    { h: number; k: number; l: number; etiketler: string[]; d: number; ikiTheta: number; kat: number; ham: number; mutlakF: number }
  >();

  for (let h = 0; h <= hMaks; h++) {
    for (let k = 0; k <= h; k++) {
      for (let l = 0; l <= k; l++) {
        const s = h * h + k * k + l * l;
        if (s === 0 || s > sMaks) continue;
        const d = a / Math.sqrt(s);
        const ikiT = braggIkiTheta(d, lambda);
        if (ikiT === null || ikiT < minIkiTheta || ikiT > maxIkiTheta) continue;

        const F = yapiCarpani(yapi, h, k, l);
        if (F.mutlak < 1e-9) continue;

        const kat = katSayisi(h, k, l);
        const ham = kat * F.mutlak * F.mutlak * lorentzKutuplanma(ikiT);
        const ad = `${h}${k}${l}`;
        const varOlan = gruplar.get(s);
        if (varOlan) {
          varOlan.ham += ham;
          varOlan.kat += kat;
          varOlan.etiketler.push(ad);
          if (F.mutlak > varOlan.mutlakF) varOlan.mutlakF = F.mutlak;
        } else {
          gruplar.set(s, { h, k, l, etiketler: [ad], d, ikiTheta: ikiT, kat, ham, mutlakF: F.mutlak });
        }
      }
    }
  }

  const liste = [...gruplar.values()].sort((a1, a2) => a1.ikiTheta - a2.ikiTheta);
  let enBuyuk = 0;
  for (let i = 0; i < liste.length; i++) {
    if (liste[i].ham > enBuyuk) enBuyuk = liste[i].ham;
  }

  return liste.map((g) => ({
    h: g.h,
    k: g.k,
    l: g.l,
    etiket: g.etiketler.join('/'),
    d: g.d,
    ikiTheta: g.ikiTheta,
    katSayisi: g.kat,
    mutlakF: g.mutlakF,
    siddet: enBuyuk > 0 ? (g.ham / enBuyuk) * 100 : 0,
  }));
}
