// SAHNE: Pompalama gereksinimi (v0.16.2 · Araç 3, Tablo 10-2). Eşikte σ_ul N_u L ≈ x: aynasız x ≈ 12, iki aynalı x = ½ ln(1/R₁R₂).
// N_u = N_j Γ_ju τ_u olduğundan gereken pompa akısı N_j Γ_ju L = x / (σ_ul τ_u). Eşik pompa gücü P_th ∝ 1/(σ_ul τ_u).
import { kabukKur, type SahneKodu } from './kabuk';
import { cizgi, yazi, dikdortgen, rozet, kis, us } from './cizim';
import { KATI_HAL, AYNASIZ_X, aynaliX, pompaAkisi } from './fizik';
import { trSayi } from './bicim';

const YAG = KATI_HAL.findIndex((l) => l.ad === 'Nd:YAG');
const bilim = (v: number) => {
  const e = Math.floor(Math.log10(v));
  return `${trSayi(v / 10 ** e, 3)}×10${us(e).slice(2)}`;
};

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Seçilen lazer', nokta: 'gradyan', satirlar: [{ ad: 'σ_ul', id: 's' }, { ad: 'τ_u', id: 't' }, { ad: 'σ_ul τ_u', id: 'st' }] },
    { baslik: 'Gereken pompa', nokta: 'sonuc', satirlar: [{ ad: 'x (σ N_u L)', id: 'x' }, { ad: 'N_j Γ_ju L', id: 'ak', sonuc: true }, { ad: 'P_th / P_th(Nd:YAG)', id: 'gor', sonuc: true }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('lazer', YAG);
    k.ayarla('R', 0.9);
    k.saatMetin('');
  },
  girdi(k) {
    const l = KATI_HAL[Math.round(k.deger('lazer'))];
    const x = k.kip === 'aynali' ? aynaliX(k.deger('R'), 1) : AYNASIZ_X;
    const ref = KATI_HAL[YAG];
    k.formul(
      `\\parca{x}{kisit}{x} = \\sigma_{ul} N_u L, \\;\\; N_u = N_j \\Gamma_{ju} \\parca{t}{gradyan}{\\tau_u} \\;\\Rightarrow\\; \\parca{ak}{sonuc}{N_j \\Gamma_{ju} L} = \\dfrac{x}{\\parca{s}{gradyan}{\\sigma_{ul}}\\,\\tau_u}, \\qquad P_{th} \\propto \\dfrac{1}{\\sigma_{ul}\\tau_u}`,
    );
    k.hud({
      s: `${bilim(l.sigma)} m²`,
      t: `${trSayi(l.tauU * 1e6, 3)} µs`,
      st: `${bilim(l.sigma * l.tauU)} m² s`,
      x: trSayi(x, 3),
      ak: `${bilim(pompaAkisi(x, l.sigma, l.tauU))} m⁻² s⁻¹`,
      gor: trSayi((ref.sigma * ref.tauU) / (l.sigma * l.tauU), 3),
    });
    k.saatMetin('');
  },
  ilerle() {},
  ciz({ x, W, H, C, R }, k) {
    const sec = Math.round(k.deger('lazer'));
    const n = KATI_HAL.length;
    const sol = 120, sag = W - 30, ust = 40, alt = H - 46;
    const sat = (alt - ust) / n;
    const st = KATI_HAL.map((l) => l.sigma * l.tauU);
    const lo = Math.log10(Math.min(...st)) - 0.3, hi = Math.log10(Math.max(...st)) + 0.3;
    const gx = (v: number) => sol + ((Math.log10(v) - lo) / (hi - lo)) * (sag - sol);
    yazi(x, 'σ_ul τ_u  (m² s)  — büyük olan, düşük eşik', sol, ust - 18, R.soluk, { boyut: 10 });
    for (let e = Math.ceil(lo); e <= Math.floor(hi); e++) {
      cizgi(x, gx(10 ** e), ust, gx(10 ** e), alt, R.cizgi, { opak: 0.3, kesikli: true });
      yazi(x, us(e), gx(10 ** e), alt + 14, R.soluk, { boyut: 10, hiza: 'center' });
    }
    const ref = st[YAG];
    KATI_HAL.forEach((l, i) => {
      const y0 = ust + i * sat + sat * 0.18;
      const secili = i === sec;
      dikdortgen(x, sol, y0, gx(st[i]) - sol, sat * 0.64, { dolgu: secili ? C.sonuc : i === YAG ? C.gradyan : R.soluk, dolguOpak: secili ? 0.9 : 0.5, yaricap: 3 });
      yazi(x, l.ad, sol - 8, y0 + sat * 0.32, secili ? C.sonuc : R.metin, { boyut: 11, hiza: 'right' });
    });
    cizgi(x, gx(ref), ust, gx(ref), alt, C.gradyan, { kalin: 1.2, kesikli: true });
    yazi(x, 'Nd:YAG', gx(ref), ust - 4, C.gradyan, { boyut: 10, hiza: 'center' });
    rozet(x, k.kip === 'aynali' ? 'iki aynalı: x = (1/2) ln(1/R₁R₂)' : 'aynasız: x ≈ 12', sag - 4, alt - 14, C.kisit, R.zemin, { hiza: 'right', boyut: 10 });
  },
  bicim(ad, v) {
    return ad === 'lazer' ? KATI_HAL[Math.round(v)].ad : trSayi(v, 3);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
