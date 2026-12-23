// SAHNE: Enine modların frekansları (v0.16.3 · Araç 4). ν = c/(2ηd) [q + (l+m+1) Δθ/π], Δθ = tan⁻¹(z₂/z₀) − tan⁻¹(z₁/z₀) = kovuk içi Gouy fazı farkı.
// Simetrik kovukta g = cos Δθ. Δθ küçükken (yakın düzlem) aynı q'nun enine modları dibe sıkışıyor; konfokalde (Δθ = π/2) l + m çift olanlar
// boyuna modlarla çakışıyor, tek olanlar tam arada duruyor.
import { kabukKur, type SahneKodu } from './kabuk';
import { cizgi, yazi, dikdortgen, rozet, karis } from './cizim';
import { trSayi } from './bicim';

function dejenere(r: number): string {
  for (let q = 1; q <= 6; q++) for (let p = 0; p <= q; p++) if (Math.abs(r - p / q) < 2e-3 && p > 0) return `Δθ/π = ${p}/${q}: her ${q} enine mod sırasında bir çakışma`;
  return 'dağınık (çakışma yok)';
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Kovuk', nokta: 'gradyan', satirlar: [{ ad: 'Gouy farkı Δθ', id: 'gouy' }, { ad: 'simetrik kovukta g = cos Δθ', id: 'g' }] },
    { baslik: 'Aralıklar (FSR biriminde)', nokta: 'sonuc', satirlar: [{ ad: 'komşu l + m arası', id: 'ara', sonuc: true }, { ad: 'çakışma', id: 'cak' }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('gouy', 0.5);
    k.ayarla('smax', 4);
    k.saatMetin('');
  },
  girdi(k) {
    const r = k.deger('gouy');
    k.formul(`\\nu_{q,l,m} = \\dfrac{c}{2\\eta d}\\left[\\, q + (\\parca{lm}{sonuc}{l+m}+1)\\,\\dfrac{\\parca{dt}{gradyan}{\\Delta\\theta}}{\\pi} \\right], \\qquad \\Delta\\theta = \\tan^{-1}\\dfrac{z_2}{z_0} - \\tan^{-1}\\dfrac{z_1}{z_0}`);
    k.hud({ gouy: `${trSayi(r, 3)} π`, g: trSayi(Math.abs(Math.cos(Math.PI * r)) < 1e-9 ? 0 : Math.cos(Math.PI * r), 3), ara: trSayi(r, 3), cak: dejenere(r) });
  },
  ilerle() {},
  ciz({ x, W, H, C, R }, k) {
    const r = k.deger('gouy'), smax = Math.round(k.deger('smax'));
    const sol = 70, sag = W - 30, yu = 44, yt = H - 56;
    const ABS = 3; // gösterilen aralık: 3 FSR
    const gx = (f: number) => sol + (f / ABS) * (sag - sol);
    const satir = (s: number) => yu + (s + 0.5) * ((yt - yu) / (smax + 1));
    const hh = Math.min(26, ((yt - yu) / (smax + 1)) * 0.6);
    dikdortgen(x, sol, yu - 10, sag - sol, yt - yu + 14, { kenar: R.cizgi, yaricap: 4, kenarOpak: 0.5 });
    // TEM00 ailesi: karşılaştırma çizgileri
    const f0 = ((r % 1) + 1) % 1;
    for (let q = 0; q <= ABS; q++) {
      const fx = q + f0;
      if (fx < 0 || fx > ABS) continue;
      cizgi(x, gx(fx), yu - 6, gx(fx), yt + 2, C.secili, { opak: 0.35, kesikli: true });
    }
    yazi(x, 'kesikli: TEM₀₀ frekansları (l + m = 0)', sol + 4, yu - 20, C.secili, { boyut: 10 });
    for (let s = 0; s <= smax; s++) {
      const y = satir(s), renk = karis(C.sonuc, C.gradyan, smax ? s / smax : 0);
      cizgi(x, sol, y, sag, y, R.cizgi, { opak: 0.25 });
      yazi(x, `l+m = ${s}`, sol - 8, y, renk, { boyut: 10, hiza: 'right' });
      for (let q = -Math.ceil((s + 1) * r) - 1; q <= ABS; q++) {
        const fr = q + (s + 1) * r;
        if (fr < 0 || fr > ABS) continue;
        cizgi(x, gx(fr), y - hh / 2, gx(fr), y + hh / 2, renk, { kalin: 3, opak: 0.95 });
      }
    }
    yazi(x, 'ν, birim c/2ηd', sag, yt + 50, R.soluk, { boyut: 10, hiza: 'right' });
    for (let q = 0; q <= ABS; q++) yazi(x, String(q), gx(q), yt + 22, R.soluk, { boyut: 10, hiza: 'center' });
    cizgi(x, gx(1 + f0), yt + 36, gx(1 + f0 + r), yt + 36, C.gradyan, { kalin: 1.6 });
    yazi(x, `komşu l+m aralığı: ${trSayi(r, 3)} FSR`, gx(1 + f0 + r / 2), yt + 50, C.gradyan, { boyut: 10, hiza: 'center' });
    rozet(x, dejenere(r), sag - 4, yu - 28, C.sonuc, R.zemin, { hiza: 'right', boyut: 10 });
  },
  dugme(ad, k) {
    const v = { yakinduzlem: 0.05, konfokal: 0.5, esmerkezli: 1 }[ad];
    if (v !== undefined) k.ayarla('gouy', v);
  },
  bicim(ad, v) {
    return ad === 'gouy' ? `${trSayi(v, 3)} π` : String(v);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
