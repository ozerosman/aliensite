// SAHNE: Seviye diyagramı ve nüfus terslemesi (v0.16.2 · Araç 3, Silfvast 9). Atomlar seviyeler arasında rastgele atlıyor
// (olasılık = hız × dt); oklar hızı kalınlıkla gösteriyor, yanda nüfus çubukları ve tersleme göstergesi. Çubuklardaki çizgi
// hız denklemlerinin kararlı hâli (fizik.ts: kararliHal). Zaman γ_ul = 1 biriminde, birimsiz.
import { kabukKur, type SahneKodu, type Kabuk } from './kabuk';
import { motorKur, motorIlerle, motorCiz, motorKararli, type Motor, type EtiketliGecis } from './motor';
import { sistemKur, yakutEsik, dortEsik, type SistemTuru, type Sistem, type SistemPar } from './fizik';
import { trSayi } from './bicim';
import { rozet } from './cizim';

export const ENERJI: Record<SistemTuru, number[]> = { iki: [0.06, 0.94], yakut: [0.06, 0.56, 0.94], gaz: [0.06, 0.5, 0.94], dort: [0.06, 0.24, 0.62, 0.94] };
export const ADLAR: Record<SistemTuru, string[]> = { iki: ['l', 'u'], yakut: ['l', 'u', 'i'], gaz: ['0', 'l', 'u'], dort: ['0', 'l', 'u', 'i'] };
export const ETIK: Record<SistemTuru, EtiketliGecis[]> = {
  iki: [{ id: 'w', ad: 'W', tur: 'pompa' }, { id: 'w', ad: 'W + γ_ul' }],
  yakut: [{ id: 'g', ad: 'Γ_li', tur: 'pompa' }, { id: 'giu', ad: 'γ_iu' }, { id: 'gil', ad: 'γ_il' }, { id: 'gul', ad: 'γ_ul', tur: 'lazer' }],
  gaz: [{ id: 'g', ad: 'Γ_0u', tur: 'pompa' }, { id: 'gul', ad: 'γ_ul', tur: 'lazer' }, { id: 'gu0', ad: 'γ_u0' }, { id: 'gl0', ad: 'γ_l0' }],
  dort: [{ id: 'g', ad: 'Γ_0i', tur: 'pompa' }, { id: 'giu', ad: 'γ_iu' }, { id: 'gul', ad: 'γ_ul', tur: 'lazer' }, { id: 'gl0', ad: 'γ_l0' }, { id: 'g0l', ad: 'γ_0l' }],
};

const S = { m: null as unknown as Motor, s: null as unknown as Sistem, tur: 'iki' as SistemTuru };

const par = (k: Kabuk): SistemPar => {
  const t = k.kip as SistemTuru;
  return { pompa: k.deger('pompa'), oran: t === 'yakut' ? k.deger('gil') : t === 'gaz' ? k.deger('gl0') : t === 'dort' ? k.deger('ek') : 0 };
};

function yeniden(k: Kabuk) {
  S.tur = k.kip as SistemTuru;
  S.s = sistemKur(S.tur, par(k));
  S.m = motorKur(S.s);
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Pompa', nokta: 'gradyan', satirlar: [{ ad: 'pompa hızı (γ_ul = 1)', id: 'g' }, { ad: 'tersleme eşiği', id: 'esik', sonuc: true }] },
    { baslik: 'Kararlı hâl', nokta: 'secili', satirlar: [{ ad: 'N_u / N', id: 'nu' }, { ad: 'N_l / N', id: 'nl' }] },
    { baslik: 'Tersleme', nokta: 'sonuc', satirlar: [{ ad: 'N_u / N_l (kararlı)', id: 'r', sonuc: true }, { ad: 'durum', id: 'durum' }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    const t = k.kip as SistemTuru;
    k.ayarla('pompa', { iki: 1, yakut: 3, gaz: 5, dort: 0.05 }[t]);
    k.ayarla('gil', 0.05);
    k.ayarla('gl0', 10);
    k.ayarla('ek', 8);
    yeniden(k);
  },
  girdi(k) {
    const t = k.kip as SistemTuru;
    S.tur = t;
    S.s = sistemKur(t, par(k));
    const p = par(k);
    const f = {
      iki: `\\dfrac{N_u}{N} = \\dfrac{\\parca{g}{gradyan}{W}}{2W + \\gamma_{ul}} < \\dfrac{1}{2} \\;\\Rightarrow\\; N_u < N_l, \\quad W \\to \\infty:\\; \\dfrac{N_l}{N} \\to \\dfrac{1}{2}`,
      yakut: `\\dfrac{N_u}{N_l} = \\dfrac{\\gamma_{iu}\\,\\parca{g}{gradyan}{\\Gamma_{li}}}{\\parca{gul}{sonuc}{\\gamma_{ul}}\\,(\\gamma_{iu} + \\parca{gil}{kisit}{\\gamma_{il}})} > 1 \\;\\Rightarrow\\; \\Gamma_{li} > \\gamma_{ul}\\left(1 + \\dfrac{\\gamma_{il}}{\\gamma_{iu}}\\right)`,
      gaz: `\\dfrac{N_u}{N_l} = \\dfrac{\\parca{gl0}{kisit}{\\gamma_{l0}}}{\\parca{gul}{sonuc}{\\gamma_{ul}}} \\;(\\Gamma_{0l} \\to 0) \\;\\Rightarrow\\; \\text{tersleme için } \\gamma_{l0} > \\gamma_{ul}`,
      dort: `\\dfrac{N_u}{N_l} = \\dfrac{\\gamma_{l0}\\,\\parca{g}{gradyan}{\\Gamma_{0i}}}{\\parca{gul}{sonuc}{\\gamma_{ul}}\\,(\\parca{g0l}{kisit}{\\gamma_{0l}} + \\Gamma_{0i})}, \\quad \\gamma_{0l} = \\gamma_{l0}\\,e^{-\\Delta E_{l0}/kT}`,
    }[t];
    k.formul(f);
    const x = motorKararli(S.s);
    const r = x[S.s.u] / Math.max(x[S.s.l], 1e-12);
    const esik = { iki: 'imkânsız', yakut: trSayi(yakutEsik(p.oran), 3), gaz: 'γ_l0 > γ_ul', dort: trSayi(dortEsik(p.oran), 3) }[t];
    k.hud({ g: trSayi(p.pompa, 3), esik, nu: trSayi(x[S.s.u], 3), nl: trSayi(x[S.s.l], 3), r: trSayi(r, 3), durum: r > 1 ? 'tersleme var' : 'tersleme yok' });
  },
  ilerle(dt, k) {
    motorIlerle(S.m, S.s, dt, (i) => ENERJI[S.tur][i]);
    k.saatMetin(`t = ${trSayi(S.m.t, 3)} / γ_ul`);
  },
  ciz(c, k) {
    // seviye sayısı kip değişince değişir: yeniden kurulana kadar çizme
    if (!S.s || S.s.ad.length !== ENERJI[S.tur].length || S.tur !== k.kip) return;
    motorCiz(c, S.m, S.s, ENERJI[S.tur], ETIK[S.tur], k.vurgu, ADLAR[S.tur]);
    const x = motorKararli(S.s);
    const r = x[S.s.u] / Math.max(x[S.s.l], 1e-12);
    rozet(c.x, r > 1 ? 'N_u > N_l: tersleme' : 'N_u < N_l: tersleme yok', c.W - 8, 16, r > 1 ? c.C.sonuc : c.R.soluk, c.R.zemin, { hiza: 'right' });
  },
  dugme(ad, k) {
    if (ad === 'bastan') yeniden(k);
  },
  bicim(ad, v) {
    return ad === 'ek' ? `${trSayi(v, 3)} kT` : trSayi(v, 3);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
