// Elektrokimyasal pil (galvanik hücre) hesap çekirdeği (25 °C, etkinlik katsayısı = 1 kabulü).
// Nernst denklemi, Faraday yasası, iç/dış direnç akımı ve Gibbs serbest enerjisi.

export const T_STANDART = 298.15; // K (25 °C)
export const R_GAZ = 8.314462618; // J / (mol·K)
export const FARADAY = 96485.33212; // C / mol
export const KAP_HACIM_L = 1.0; // L (her kap 1 L)
export const VARSAYILAN_CUBUK_G = 250.0; // g (1 M 1 L çözeltide iyonun tükenmesine yetecek başlangıç kütlesi)

export type MetalId = 'Mg' | 'Zn' | 'Fe' | 'Ni' | 'Pb' | 'Cu' | 'Ag';

export interface MetalBilgi {
  readonly id: MetalId;
  readonly ad: string;
  readonly iyonAd: string;
  /** Standart indirgenme gerilimi E° (V, 25 °C, CRC) */
  readonly e0: number;
  /** Yarı tepkimedeki elektron sayısı n (M^{n+} + n e⁻ → M) */
  readonly n: number;
  /** Atom kütlesi (g/mol, IUPAC) */
  readonly molKutle: number;
  /** Gerçek çözelti rengi (renksiz iyonlarda null) */
  readonly iyonRenk: readonly [number, number, number] | null;
  /** Metal çubuk görünüm rengi */
  readonly cubukRenk: string;
  /** Suyla doğrudan tepkimeye girer mi (yalnız uyarı için) */
  readonly suTepkimesi?: boolean;
}

/** 7 metal, standart indirgenme gerilimine göre aşağıdan yukarı sıralı. */
export const METALLER: readonly MetalBilgi[] = [
  {
    id: 'Mg',
    ad: 'Magnezyum',
    iyonAd: 'Mg²⁺',
    e0: -2.372,
    n: 2,
    molKutle: 24.305,
    iyonRenk: null,
    cubukRenk: '#cfd5dc',
    suTepkimesi: true,
  },
  {
    id: 'Zn',
    ad: 'Çinko',
    iyonAd: 'Zn²⁺',
    e0: -0.7618,
    n: 2,
    molKutle: 65.38,
    iyonRenk: null,
    cubukRenk: '#9aa5b1',
  },
  {
    id: 'Fe',
    ad: 'Demir',
    iyonAd: 'Fe²⁺',
    e0: -0.447,
    n: 2,
    molKutle: 55.845,
    iyonRenk: [130, 195, 145], // soluk yeşil
    cubukRenk: '#7e8690',
  },
  {
    id: 'Ni',
    ad: 'Nikel',
    iyonAd: 'Ni²⁺',
    e0: -0.257,
    n: 2,
    molKutle: 58.6934,
    iyonRenk: [54, 178, 108], // yeşil
    cubukRenk: '#b7b9b2',
  },
  {
    id: 'Pb',
    ad: 'Kurşun',
    iyonAd: 'Pb²⁺',
    e0: -0.1262,
    n: 2,
    molKutle: 207.2,
    iyonRenk: null,
    cubukRenk: '#69727d',
  },
  {
    id: 'Cu',
    ad: 'Bakır',
    iyonAd: 'Cu²⁺',
    e0: 0.3419,
    n: 2,
    molKutle: 63.546,
    iyonRenk: [36, 138, 224], // mavi
    cubukRenk: '#c97748',
  },
  {
    id: 'Ag',
    ad: 'Gümüş',
    iyonAd: 'Ag⁺',
    e0: 0.7996,
    n: 1,
    molKutle: 107.8682,
    iyonRenk: null,
    cubukRenk: '#dfe4ea',
  },
];

const METAL_HARITA = new Map<MetalId, MetalBilgi>(METALLER.map((m) => [m.id, m]));

export function metalBilgi(id: MetalId): MetalBilgi {
  const m = METAL_HARITA.get(id);
  if (!m) throw new Error(`Bilinmeyen metal: ${id}`);
  return m;
}

/** İki pozitif tamsayının en küçük ortak katı (ortak elektron sayısı z). */
export function ekok(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  const carp = x * y;
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x > 0 ? carp / x : 1;
}

/** Yarı hücre indirgenme gerilimi: E = E° + (RT / (nF)) ln([M^{n+}]) (25 °C). */
export function yariHucreGerilimi(metal: MetalId, derisimM: number, T = T_STANDART): number {
  const m = metalBilgi(metal);
  const c = Math.max(1e-300, derisimM);
  return m.e0 + ((R_GAZ * T) / (m.n * FARADAY)) * Math.log(c);
}

export interface PilDurum {
  solMetal: MetalId;
  sagMetal: MetalId;
  /** Sol kap iyon derişimi (mol/L = M) */
  solDerisim: number;
  /** Sağ kap iyon derişimi (mol/L = M) */
  sagDerisim: number;
  /** Sol ve sağ elektrot çubuk kütleleri (g) */
  solKutleG: number;
  sagKutleG: number;
  solBasKutleG: number;
  sagBasKutleG: number;
  /** Dış yük direnci R (Ω) ve pil iç direnci r (Ω) */
  disDirenc: number;
  icDirenc: number;
  /** Tuz köprüsü takılı mı */
  kopruTakili: boolean;
  /** Toplam geçen süre (s) ve toplam taşınan yük (C) */
  zamanS: number;
  toplamYukC: number;
  /** Sıcaklık (K) */
  sicaklikK: number;
}

export interface PilOlcum {
  /** Açık devre gerilimi E (V, her zaman ≥ 0) */
  gerilimV: number;
  /** Standart pil gerilimi E° = E°_katot − E°_anot (V) */
  e0V: number;
  /** Yük altındaki uç gerilimi V_uc = I · R (V) */
  ucGerilimV: number;
  /** Devre akımı I = E / (R + r) (A; köprü yoksa 0) */
  akimA: number;
  /** Hangi taraf katot (elektron alan / kalınlaşan), hangisi anot (elektron veren / eriyen) */
  katot: 'sol' | 'sag';
  anot: 'sol' | 'sag';
  /** Ortak elektron sayısı z = ekok(n_sol, n_sag) */
  z: number;
  /** Gibbs serbest enerjisi ΔG = −z F E (kJ/mol) */
  deltaGKj: number;
  /** Standart ΔG° = −z F E° (kJ/mol) */
  deltaG0Kj: number;
  /** Sol ve sağ yarı hücre gerilimleri (V) */
  eSolV: number;
  eSagV: number;
}

export interface PilAyar {
  solMetal?: MetalId;
  sagMetal?: MetalId;
  solDerisim?: number;
  sagDerisim?: number;
  solKutleG?: number;
  sagKutleG?: number;
  disDirenc?: number;
  icDirenc?: number;
  kopruTakili?: boolean;
  sicaklikK?: number;
}

export function pilKur(ayar: PilAyar = {}): PilDurum {
  const solKutleG = ayar.solKutleG ?? VARSAYILAN_CUBUK_G;
  const sagKutleG = ayar.sagKutleG ?? VARSAYILAN_CUBUK_G;
  return {
    solMetal: ayar.solMetal ?? 'Zn',
    sagMetal: ayar.sagMetal ?? 'Cu',
    solDerisim: Math.max(1e-12, ayar.solDerisim ?? 1.0),
    sagDerisim: Math.max(1e-12, ayar.sagDerisim ?? 1.0),
    solKutleG,
    sagKutleG,
    solBasKutleG: solKutleG,
    sagBasKutleG: sagKutleG,
    disDirenc: Math.max(0.05, ayar.disDirenc ?? 10.0),
    icDirenc: Math.max(0.01, ayar.icDirenc ?? 0.5),
    kopruTakili: ayar.kopruTakili ?? true,
    zamanS: 0,
    toplamYukC: 0,
    sicaklikK: ayar.sicaklikK ?? T_STANDART,
  };
}

/** Anlık Nernst gerilimi, anot/katot yönü, akım ve ΔG hesabı. */
export function pilOlc(d: PilDurum): PilOlcum {
  const mSol = metalBilgi(d.solMetal);
  const mSag = metalBilgi(d.sagMetal);
  const eSolV = yariHucreGerilimi(d.solMetal, d.solDerisim, d.sicaklikK);
  const eSagV = yariHucreGerilimi(d.sagMetal, d.sagDerisim, d.sicaklikK);

  const katot: 'sol' | 'sag' = eSagV >= eSolV ? 'sag' : 'sol';
  const anot: 'sol' | 'sag' = katot === 'sag' ? 'sol' : 'sag';
  const mKat = katot === 'sag' ? mSag : mSol;
  const mAno = anot === 'sag' ? mSag : mSol;

  const gerilimV = Math.max(0, Math.abs(eSagV - eSolV));
  const e0V = mKat.e0 - mAno.e0;
  const z = ekok(mSol.n, mSag.n);

  const anotKutle = anot === 'sol' ? d.solKutleG : d.sagKutleG;
  const katotDerisim = katot === 'sol' ? d.solDerisim : d.sagDerisim;
  const aktif = d.kopruTakili && gerilimV > 1e-12 && anotKutle > 1e-12 && katotDerisim > 1e-300;
  const akimA = aktif ? gerilimV / (d.disDirenc + d.icDirenc) : 0;
  const ucGerilimV = akimA * d.disDirenc;

  const deltaGKj = -(z * FARADAY * gerilimV) / 1000;
  const deltaG0Kj = -(z * FARADAY * e0V) / 1000;

  return {
    gerilimV,
    e0V,
    ucGerilimV,
    akimA,
    katot,
    anot,
    z,
    deltaGKj,
    deltaG0Kj,
    eSolV,
    eSagV,
  };
}

/** Faraday yasası: verilen yük Q (C) ile eriyen/biriken metal kütlesi (g). */
export function faradayKutleG(metal: MetalId, yukC: number): number {
  const m = metalBilgi(metal);
  return (yukC / (m.n * FARADAY)) * m.molKutle;
}

/**
 * Pili dt saniye çalıştırır (Faraday: n = I·dt / (n_i·F), her kap 1 L).
 * Tükenmeye yaklaşırken kendi içinde alt adımlara bölerek derişimin sıfıra düşmesini ve E → 0 sınırını korur.
 */
export function pilAdim(d: PilDurum, dtS: number): PilOlcum {
  if (!d.kopruTakili || dtS <= 0) {
    return pilOlc(d);
  }

  let kalan = dtS;
  let altSayac = 0;

  while (kalan > 1e-12 && altSayac < 512) {
    altSayac++;
    const o = pilOlc(d);
    if (o.akimA <= 1e-15 || o.gerilimV <= 1e-8) {
      d.zamanS += kalan;
      break;
    }

    const mKat = metalBilgi(o.katot === 'sol' ? d.solMetal : d.sagMetal);
    const mAno = metalBilgi(o.anot === 'sol' ? d.solMetal : d.sagMetal);
    const cKat = o.katot === 'sol' ? d.solDerisim : d.sagDerisim;
    const cAno = o.anot === 'sol' ? d.solDerisim : d.sagDerisim;
    const kAno = o.anot === 'sol' ? d.solKutleG : d.sagKutleG;
    const eAno = o.anot === 'sol' ? o.eSolV : o.eSagV;

    // Tam Nernst dengesinde katot derişimi (E = 0 sınırı; kutup ters dönmez)
    let cKatDenge: number;
    if (d.solMetal === d.sagMetal) {
      cKatDenge = 0.5 * (cKat + cAno);
    } else {
      const us = ((mKat.n * FARADAY) / (R_GAZ * d.sicaklikK)) * (eAno - mKat.e0);
      cKatDenge = us < -690 ? 1e-300 : Math.exp(us);
    }

    const cKalan = Math.max(0, cKat - cKatDenge);
    if (cKalan <= 1e-300) {
      d.zamanS += kalan;
      break;
    }

    // Dengeye doğru en çok kalan derişimin yarısını tüket; son kuyrukta doğrudan dengeye otur
    const frac = cKalan < 1e-12 && cKalan < cKat * 1e-6 ? 1.0 : 0.5;
    const maxYukKat = cKalan * frac * KAP_HACIM_L * mKat.n * FARADAY;
    const maxYukAno = (kAno / mAno.molKutle) * mAno.n * FARADAY;

    const tamYuk = o.akimA * kalan;
    const izinYuk = Math.min(tamYuk, maxYukKat, maxYukAno);
    const adimDt = tamYuk > 0 ? kalan * (izinYuk / tamYuk) : kalan;

    const dYuk = izinYuk;
    const dnKat = dYuk / (mKat.n * FARADAY);
    const dnAno = dYuk / (mAno.n * FARADAY);

    if (o.katot === 'sol') {
      d.solDerisim = Math.max(cKatDenge, d.solDerisim - dnKat / KAP_HACIM_L);
      d.solKutleG += dnKat * mKat.molKutle;
      d.sagDerisim += dnAno / KAP_HACIM_L;
      d.sagKutleG = Math.max(0, d.sagKutleG - dnAno * mAno.molKutle);
    } else {
      d.sagDerisim = Math.max(cKatDenge, d.sagDerisim - dnKat / KAP_HACIM_L);
      d.sagKutleG += dnKat * mKat.molKutle;
      d.solDerisim += dnAno / KAP_HACIM_L;
      d.solKutleG = Math.max(0, d.solKutleG - dnAno * mAno.molKutle);
    }

    d.zamanS += adimDt;
    d.toplamYukC += dYuk;
    kalan -= adimDt;

    const yeniAnotKutle = o.anot === 'sol' ? d.solKutleG : d.sagKutleG;
    if (yeniAnotKutle <= 1e-12) {
      d.zamanS += kalan;
      break;
    }
  }

  return pilOlc(d);
}
