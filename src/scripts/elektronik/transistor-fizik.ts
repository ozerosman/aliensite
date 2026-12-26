// TRANSİSTÖR AİLESİNİN HESABI (v0.53.0). Saf sayı işi: Three.js ve DOM yok, testler doğrudan bunu çağırır (tests/transistor.test.ts).
// Dört parça: 2N3904 (NPN), 2N3906 (PNP), 2N7000 (N kanal MOSFET), BS250P (P kanal MOSFET).
// Her hesap BÜYÜKLÜK cinsinden yapılır: PNP ve P kanalda gerilim ve akım işaretleri tersine döner, ama denklemler aynıdır.
// İşaret yalnız ekrana yazarken (isaretli) eklenir. SI birimi: volt, amper, ohm, °C.
import { birimYaz, ondalik } from './direnc-fizik.ts';

export { birimYaz, ondalik };

/** kT/q, 300 K'de */
export const VT = 0.025852;
export const AMBIYANS = 25;

// ================================================================ BJT: Ebers–Moll + Early + yüksek akımda β düşüşü
export interface BjtParca {
  id: string;
  ad: string;
  kutup: 'npn' | 'pnp';
  /** Doyma akımı (A). VBE(10 mA) = 0,70 V olacak biçimde `isHesapla` ile bulunur. */
  Is: number;
  /** Küçük akımda ileri β */
  betaF: number;
  /** Ters β (kolektör ve emiteri değiş tokuş edince kazanç); doyma gerilimini belirler */
  betaR: number;
  /** β'nın düşmeye başladığı akım (diz noktası, A) */
  IKF: number;
  /** Early gerilimi (V) */
  VA: number;
  /** Datasheet sınırları */
  VCEO: number;
  ICmax: number;
  Pd: number;
  /** °C/W, kılıftan havaya */
  Rth: number;
}

/** Bir akımdaki VBE'den doyma akımı: IS = IC / e^(VBE/VT). */
export const isHesapla = (vbe: number, ic: number) => ic / Math.exp(vbe / VT);

const yapBjt = (a: Omit<BjtParca, 'Is'>): BjtParca => ({ ...a, Is: isHesapla(0.7, 0.01) });
/** 2N3904 (onsemi): hFE 100–300 @ 10 mA, VCE = 1 V; IC 200 mA; VCEO 40 V; PD 625 mW; RθJA 200 °C/W. IS, βR, IKF, VA temsili. */
export const N3904: BjtParca = yapBjt({ id: 'bjt-npn', ad: '2N3904', kutup: 'npn', betaF: 220, betaR: 5, IKF: 0.07, VA: 100, VCEO: 40, ICmax: 0.2, Pd: 0.625, Rth: 200 });
/** 2N3906 (onsemi): 2N3904'ün PNP eşi; VCE(sat) en çok 0,25 V (10 mA) ve 0,4 V (50 mA). */
export const N3906: BjtParca = yapBjt({ id: 'bjt-pnp', ad: '2N3906', kutup: 'pnp', betaF: 200, betaR: 4, IKF: 0.06, VA: 80, VCEO: 40, ICmax: 0.2, Pd: 0.625, Rth: 200 });

export interface BjtNokta {
  /** Baz–emiter ve baz–kolektör gerilimleri (büyüklük) */
  vbe: number;
  vbc: number;
  ib: number;
  ic: number;
  vce: number;
}

/** Verilen baz-emiter geriliminde iki jonksiyon akımı: [baz akımı, kolektör akımı]. */
function bjtAkimlari(p: BjtParca, vbe: number, vce: number): [number, number] {
  const eF = Math.exp(Math.min(vbe / VT, 80)) - 1;
  const eR = Math.exp(Math.min((vbe - vce) / VT, 80)) - 1;
  const icF = p.Is * eF, icR = p.Is * eR;
  const ib = (icF > 0 ? (icF / p.betaF) * (1 + icF / p.IKF) : icF / p.betaF) + icR / p.betaR;
  const early = vce > 0 ? 1 + vce / p.VA : 1;
  const ic = (icF - icR) * early - icR / p.betaR;
  return [ib, ic];
}

/** Verilen baz akımı ve VCE'de VBE'yi bulur (baz akımı VBE'de tekdüze artar → ikiye bölme). */
export function bjtDenge(p: BjtParca, ib: number, vce: number): BjtNokta {
  let a = -1, b = 1.1;
  for (let i = 0; i < 70; i++) {
    const m = (a + b) / 2;
    if (bjtAkimlari(p, m, vce)[0] < ib) a = m; else b = m;
  }
  const vbe = (a + b) / 2;
  const [ibGercek, ic] = bjtAkimlari(p, vbe, vce);
  return { vbe, vbc: vbe - vce, ib: ibGercek, ic, vce };
}

export type BjtBolge = 'kesim' | 'aktif' | 'doyma';
/** Kesim: emiter jonksiyonu iletmiyor. Doyma: kolektör jonksiyonu da ileri yönde (VBC > 0,4 V). Aradaki: aktif bölge. */
export const bjtBolge = (n: BjtNokta): BjtBolge => (n.vbe < 0.55 ? 'kesim' : n.vbc > 0.4 ? 'doyma' : 'aktif');

/** Yük doğrusu: IC = (Vcc − VCE) / Rc. Aygıt eğrisiyle kesişimi (çalışma noktası, Q) ikiye bölmeyle bulunur. */
export function bjtYuk(p: BjtParca, ib: number, vcc: number, rc: number): BjtNokta {
  let a = 0, b = vcc;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (bjtDenge(p, ib, m).ic < (vcc - m) / rc) a = m; else b = m;
  }
  return bjtDenge(p, ib, (a + b) / 2);
}

/** Çıkış eğrisi IC(VCE), sabit baz akımında. */
export const bjtCikis = (p: BjtParca, ib: number, vceMax: number, n = 80): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const v = (vceMax * i) / n; return [v, Math.max(0, bjtDenge(p, ib, v).ic)] as [number, number]; });

/** IC/IB oranı zorlanmış (örn. 10) iken doyma gerilimi: IC = ic olan VCE (datasheet: ≤ 0,2 V @ 10 mA / 1 mA). */
export function bjtVceSat(p: BjtParca, ic: number, ib: number): number {
  let a = 1e-4, b = 2;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (bjtDenge(p, ib, m).ic < ic) a = m; else b = m;
  }
  return (a + b) / 2;
}

/** DC kazanç IC/IB, VCE = 1 V (datasheet'in hFE tablosundaki koşul) */
export function bjtHfe(p: BjtParca, ic: number): number {
  let a = 1e-12, b = 1;
  for (let i = 0; i < 80; i++) {
    const m = Math.sqrt(a * b);
    if (bjtDenge(p, m, 1).ic < ic) a = m; else b = m;
  }
  const n = bjtDenge(p, Math.sqrt(a * b), 1);
  return n.ic / n.ib;
}

/** Eklem sıcaklığı: Tj = Tamb + Rth·P. Baz kolu da (IB·VBE) ısıya katılır. */
export const bjtGuc = (n: BjtNokta) => n.ic * n.vce + n.ib * n.vbe;
export const eklemSicakligi = (p: number, rth: number, ortam = AMBIYANS) => ortam + rth * p;

// ================================================================ Eklem (tükenme) bölgesi: W ∝ √(φ − V)
/** Basamak eklem: tükenme genişliği, φ = 0,75 V'ta bir birimdir; ileri gerilimde daralır, ters gerilimde genişler. */
export const PHI = 0.75;
export function tukenme(v: number): number {
  return Math.sqrt(Math.max(0.02, PHI - Math.min(v, 0.74)) / PHI);
}

// ================================================================ MOSFET: kare yasa + mobilite düşmesi + kanal boyu kısalması + zayıf evirme
export interface MosParca {
  id: string;
  ad: string;
  kutup: 'n' | 'p';
  /** Eşik gerilimi, büyüklük (V) */
  Vth: number;
  /** k0 = µ·Cox·W/L (A/V²) */
  k0: number;
  /** Mobilite düşmesi: k = k0 / (1 + θ·Vov) (1/V) */
  theta: number;
  /** Kanal boyu kısalması (1/V) */
  lambda: number;
  VDSS: number;
  IDmax: number;
  VGSmax: number;
  Pd: number;
  Rth: number;
  /** Zayıf evirme eğimi çarpanı n */
  n: number;
}

/** 2N7000 (onsemi): VGS(th) tipik 2,1 V, RDS(on) tipik 1,2 Ω @ 10 V / 500 mA, gFS tipik 320 mS @ ID = 200 mA. k0 ve θ bu üç noktaya uydurulmuştur. */
export const N7000: MosParca = { id: 'mosfet-n', ad: '2N7000', kutup: 'n', Vth: 2.1, k0: 0.4095, theta: 0.3648, lambda: 0.02, VDSS: 60, IDmax: 0.2, VGSmax: 20, Pd: 0.4, Rth: 312.5, n: 1.5 };
/** BS250P (Diodes Inc.): −VGS(th) −1…−3,5 V (tipik 2 V seçildi), RDS(on) tipik 9 Ω @ −10 V / −200 mA, PD 700 mW; RθJA = (150 − 25)/0,7 hesaplandı. */
export const BS250: MosParca = { id: 'mosfet-p', ad: 'BS250P', kutup: 'p', Vth: 2.0, k0: 1 / (9 * 8), theta: 0, lambda: 0.02, VDSS: 45, IDmax: 0.23, VGSmax: 20, Pd: 0.7, Rth: 125 / 0.7, n: 1.5 };

/** Etkin aşırı sürüş: Vov = VGS − Vth, ama eşiğin altında üstel olarak sönen (zayıf evirme), 2nVT·ln(1 + e^(Vov/2nVT)). */
export function vovEtkin(p: MosParca, vgs: number): number {
  const s = 2 * p.n * VT;
  const x = (vgs - p.Vth) / s;
  return x > 30 ? vgs - p.Vth : s * Math.log1p(Math.exp(x));
}
const kEtkin = (p: MosParca, vov: number) => p.k0 / (1 + p.theta * vov);

/** Savak akımı ID(VGS, VDS), büyüklük cinsinden. Omik bölge: k(Vov·VDS − VDS²/2); doyma: (k/2)Vov²(1 + λ(VDS − Vov)). */
export function mosId(p: MosParca, vgs: number, vds: number): number {
  if (vds <= 0) return 0;
  const vov = vovEtkin(p, vgs), k = kEtkin(p, vov);
  if (vds < vov) return k * (vov * vds - (vds * vds) / 2);
  return (k / 2) * vov * vov * (1 + p.lambda * (vds - vov));
}

export type MosBolge = 'kesim' | 'omik' | 'doyma';
export const mosBolge = (p: MosParca, vgs: number, vds: number): MosBolge => (vgs < p.Vth - 0.05 ? 'kesim' : vds < vgs - p.Vth ? 'omik' : 'doyma');

export interface MosNokta { vgs: number; vds: number; id: number }
/** Yük doğrusu ile kesişim: ID = (Vcc − VDS)/Rd. */
export function mosYuk(p: MosParca, vgs: number, vcc: number, rd: number): MosNokta {
  let a = 0, b = vcc;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (mosId(p, vgs, m) < (vcc - m) / rd) a = m; else b = m;
  }
  const vds = (a + b) / 2;
  return { vgs, vds, id: mosId(p, vgs, vds) };
}
export const mosCikis = (p: MosParca, vgs: number, vdsMax: number, n = 80): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const v = (vdsMax * i) / n; return [v, mosId(p, vgs, v)] as [number, number]; });

/** Küçük VDS'te açık direnç: RDS(on) = 1/(k·Vov). Datasheet koşulunda (VGS = 10 V) karşılaştırılır. */
export const mosRdsOn = (p: MosParca, vgs: number) => { const v = vovEtkin(p, vgs); return 1 / (kEtkin(p, v) * v); };
/** Geçiş iletkenliği gm = dID/dVGS, doymada, sayısal türev */
export const mosGm = (p: MosParca, vgs: number, vds: number) => (mosId(p, vgs + 1e-4, vds) - mosId(p, vgs - 1e-4, vds)) / 2e-4;
export const mosGuc = (n: MosNokta) => n.id * n.vds;

/**
 * Kanalın boyuna kesiti: x = 0 kaynak, x = 1 savak. Kanal yük yoğunluğu ∝ Vov − V(x), V(x) kanal gerilimi.
 * Kare yasada ID·(x/L) = k·(Vov·V − V²/2) → V(x) = Vov − √(Vov² − 2(ID/k)(x/L)).
 * Doymada ID/k = Vov²/2, yani x = 1'de kanal yükü sıfır: "kanal sıkışması" (pinch-off).
 * Dönen değer 0..1: kaynak ucundaki yoğunluğa göre bağıl kalınlık.
 */
export function kanalKalinligi(p: MosParca, vgs: number, vds: number, x: number): number {
  const vov = vovEtkin(p, vgs);
  if (vov <= 1e-9) return 0;
  const idk = vds < vov ? vov * vds - (vds * vds) / 2 : (vov * vov) / 2;
  const ic = vov * vov - 2 * idk * x;
  return Math.sqrt(Math.max(0, ic)) / vov;
}

// ================================================================ İşaret ve yük doğrusu yardımcıları
/** PNP ve P kanalda bütün gerilim ve akımlar negatif okunur. */
export const isaretli = (deger: number, kutup: 'npn' | 'pnp' | 'n' | 'p') => (kutup === 'pnp' || kutup === 'p' ? -deger : deger);
export const voltYaz = (v: number) => `${ondalik(v, Math.abs(v) < 10 ? 2 : 1)} V`;
export const akimYaz = (i: number) => birimYaz(i, 'A');
export const wattYaz = (p: number) => birimYaz(p, 'W');
