// SAHNE: Işınımlı ve çarpışmalı bozunma, enerji aralığına göre (v0.16.2 · Araç 3). Notlardaki ölçeklemeler:
// ışınımlı A_ul ∝ ΔE² (ν²), çarpışma hız sabiti k_ul ∝ 1/ΔE. İkisinin kesiştiği nokta ΔE = 1 birim seçildi (şematik).
import { kabukKur, type SahneKodu } from './kabuk';
import { cizgi, yazi, daire, dikdortgen, rozet, kis, us } from './cizim';
import { isinimsalHiz, carpismaHizi } from './fizik';
import { trSayi } from './bicim';

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Bu aralıkta', nokta: 'gradyan', satirlar: [{ ad: 'ışınımlı (ΔE²)', id: 'a' }, { ad: 'çarpışmalı (1/ΔE)', id: 'k' }] },
    { baslik: 'Hangisi baskın', nokta: 'sonuc', satirlar: [{ ad: 'ışınımlı pay', id: 'pay', sonuc: true }, { ad: 'baskın', id: 'bask' }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('de', 1);
  },
  girdi(k) {
    const dE = k.deger('de');
    const a = isinimsalHiz(dE);
    const c = carpismaHizi(dE);
    k.formul(`\\parca{a}{gradyan}{A_{ul}} \\propto \\Delta E^{2}, \\qquad \\parca{k}{kisit}{k_{ul}} \\propto \\dfrac{1}{\\Delta E} \\;\\Rightarrow\\; \\dfrac{A_{ul}}{k_{ul}} \\propto \\Delta E^{3}`);
    k.hud({ a: trSayi(a, 3), k: trSayi(c, 3), pay: `%${trSayi((100 * a) / (a + c), 3)}`, bask: Math.abs(a - c) < 1e-6 * c ? 'eşit' : a > c ? 'ışınımlı' : 'çarpışmalı' });
    k.saatMetin('');
  },
  ilerle() {},
  ciz({ x, W, H, C, R }, k) {
    const dE = k.deger('de');
    const sol = 64, sag = W - 24, ust = 28, alt = H - 52;
    const gx = (v: number) => sol + ((Math.log10(v) + 1) / 2) * (sag - sol); // 0,1 … 10
    const gy = (v: number) => alt - ((Math.log10(v) + 2) / 4) * (alt - ust); // 0,01 … 100
    dikdortgen(x, sol, ust, sag - sol, alt - ust, { kenar: R.cizgi, yaricap: 4, kenarOpak: 0.6 });
    for (let e = -1; e <= 1; e++) {
      cizgi(x, gx(10 ** e), ust, gx(10 ** e), alt, R.cizgi, { opak: 0.3, kesikli: true });
      yazi(x, trSayi(10 ** e, 2), gx(10 ** e), alt + 14, R.soluk, { boyut: 10, hiza: 'center' });
    }
    for (let e = -2; e <= 2; e++) {
      cizgi(x, sol, gy(10 ** e), sag, gy(10 ** e), R.cizgi, { opak: 0.3, kesikli: true });
      yazi(x, us(e), sol - 8, gy(10 ** e), R.soluk, { boyut: 10, hiza: 'right' });
    }
    yazi(x, 'enerji aralığı ΔE (birim: eğrilerin kesiştiği değer)', (sol + sag) / 2, alt + 34, R.soluk, { boyut: 10, hiza: 'center' });
    yazi(x, 'bozunma hızı (aynı birim)', sol, ust - 12, R.soluk, { boyut: 10 });
    const egri = (f: (v: number) => number, renk: string, vurgu: boolean) => {
      x.beginPath();
      for (let i = 0; i <= 120; i++) {
        const v = 10 ** (-1 + (2 * i) / 120);
        const yy = kis(gy(f(v)), ust, alt);
        i ? x.lineTo(gx(v), yy) : x.moveTo(gx(v), yy);
      }
      x.strokeStyle = renk;
      x.lineWidth = vurgu ? 3.2 : 2;
      x.stroke();
    };
    egri(isinimsalHiz, C.gradyan, k.vurgu === 'a');
    egri(carpismaHizi, C.kisit, k.vurgu === 'k');
    yazi(x, 'ışınımlı ∝ ΔE²', gx(4), gy(isinimsalHiz(4)) + 16, C.gradyan, { boyut: 11 });
    yazi(x, 'çarpışmalı ∝ 1/ΔE', gx(3.4), gy(carpismaHizi(3.4)) - 14, C.kisit, { boyut: 11 });
    cizgi(x, gx(dE), ust, gx(dE), alt, R.metin, { kalin: 1.4, kesikli: true });
    daire(x, gx(dE), kis(gy(isinimsalHiz(dE)), ust, alt), 5, { dolgu: C.gradyan });
    daire(x, gx(dE), kis(gy(carpismaHizi(dE)), ust, alt), 5, { dolgu: C.kisit });
    rozet(x, Math.abs(isinimsalHiz(dE) - carpismaHizi(dE)) < 1e-6 ? 'bu aralıkta ikisi eşit' : isinimsalHiz(dE) > carpismaHizi(dE) ? 'bu aralıkta ışınımlı baskın' : 'bu aralıkta çarpışma baskın', sag - 8, ust + 18, C.sonuc, R.zemin, { hiza: 'right' });
  },
  bicim(ad, v) {
    return trSayi(v, 3);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
