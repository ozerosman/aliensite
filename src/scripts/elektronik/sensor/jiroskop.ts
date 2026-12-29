// MEMS jiroskop hesabı: sürülen kütle hızı, Coriolis ivmesi, açı tümlemesi, kayma, rastgele yürüyüş ve tümleyici süzgeç.
// Saf SI birimleri (m, s, rad, rad/s, rad/√s, Hz, m/s²); DOM ve Three.js yok.

const RAD = Math.PI / 180;

export interface JiroskopDurum {
  /** Yalnızca jiroskop hızının toplanmasıyla elde edilen açı (rad). */
  aci: number;
  /** Jiroskop ve ivmeölçerin tümleyici süzgeçle birleştirilmiş açısı (rad). */
  suzulmusAci: number;
}

export interface JiroskopGirdi {
  /** Gerçek açısal hız (rad/s). */
  omega: number;
  /** İvmeölçerden kestirilen açı (rad). Verilmezse tümleyici süzgeç yalnız jiroskopla ilerler. */
  ivmeAcisi?: number;
  /** Sıfır kayması (rad/s). */
  kayma?: number;
  /** Açı rastgele yürüyüş katsayısı (rad/√s). */
  arw?: number;
  /** Tümleyici süzgeç zaman sabiti τ (s). */
  tau?: number;
  /** Dışarıdan verilen tekdüze [0, 1) rastgele sayı üreteci. */
  rng?: () => number;
}

export const JIROSKOP = {
  /** Sürülen kütlenin titreşim frekansı (Hz) — kabul. */
  fSurme: 20000,
  /** Sürülen kütlenin titreşim genliği (m) — kabul. */
  genlik: 10e-6,
  /** Tipik sıfır kayması: 0,5°/s (rad/s) — kabul. */
  sifirKaymasi: 0.5 * RAD,
  /** Tipik açı rastgele yürüyüşü: 0,01 °/√s (rad/√s) — kabul. */
  rastgeleYuruyus: 0.01 * RAD,
  /** Varsayılan tümleyici süzgeç zaman sabiti τ (s) — kabul. */
  tau: 1,
} as const;

/** Box-Muller ile standart normal N(0, 1) örnek; dışarıdan verilen tekdüze [0, 1) rng kullanır. */
function gauss(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Sürülen kütlenin tepe hızı v_tepe = 2π·f·A (m/s). */
export function tepeHizi(fSurme: number = JIROSKOP.fSurme, genlik: number = JIROSKOP.genlik): number {
  return 2 * Math.PI * fSurme * genlik;
}

/** Coriolis ivmesi a_c = 2·v·Ω (m/s²). */
export function coriolisIvmesi(omega: number, hiz = tepeHizi()): number {
  return 2 * hiz * omega;
}

/** Verilen sürede (s) açı rastgele yürüyüşünün kuramsal standart sapması σ = ARW·√t (rad). */
export function yuruyusSapmasi(sure: number, arw: number = JIROSKOP.rastgeleYuruyus): number {
  return arw * Math.sqrt(Math.max(0, sure));
}

/** Tümleyici süzgecin sabit dururken sıfır kayması yüzünden ulaştığı kalıcı hata = kayma·τ (rad). */
export function suzgecKaliciHata(kayma: number = JIROSKOP.sifirKaymasi, tau: number = JIROSKOP.tau): number {
  return kayma * tau;
}

/**
 * Birinci derece tümleyici süzgecin dt sonundaki kesin analitik adımı (rad).
 * Denklem: θ' = ω_ölç + (θ_ivme − θ) / τ. Sabit dururken kalıcı hata her dt için tam kayma·τ'dur.
 */
export function tumleyiciSuzgec(
  oncekiAci: number,
  omegaOlculen: number,
  ivmeAcisi: number,
  dt: number,
  tau: number = JIROSKOP.tau,
): number {
  if (!(dt > 0)) return oncekiAci;
  if (!(tau > 0)) return ivmeAcisi;
  const r = dt / tau;
  if (r < 1e-9) return oncekiAci + omegaOlculen * dt + (ivmeAcisi - oncekiAci) * r;
  const a = Math.exp(-r);
  return a * oncekiAci + (1 - a) * (ivmeAcisi + omegaOlculen * tau);
}

/** Jiroskop tümlemesi ve tümleyici süzgeci dt (s) kadar ilerletir. dt = 1/60 s için kararlı ve kesin. */
export function adim(durum: JiroskopDurum, girdi: JiroskopGirdi, dt: number): JiroskopDurum {
  if (!(dt > 0)) return { aci: durum.aci, suzulmusAci: durum.suzulmusAci };
  const kayma = girdi.kayma ?? 0;
  const arw = girdi.arw ?? 0;
  const dGurultu = arw > 0 && girdi.rng ? arw * Math.sqrt(dt) * gauss(girdi.rng) : 0;
  const dAci = (girdi.omega + kayma) * dt + dGurultu;
  const aci = durum.aci + dAci;

  if (girdi.ivmeAcisi === undefined) {
    return { aci, suzulmusAci: durum.suzulmusAci + dAci };
  }
  const tau = girdi.tau ?? JIROSKOP.tau;
  const omegaOlc = dAci / dt;
  const suzulmusAci = tumleyiciSuzgec(durum.suzulmusAci, omegaOlc, girdi.ivmeAcisi, dt, tau);
  return { aci, suzulmusAci };
}
