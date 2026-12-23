// SAHNE: Fabry-Perot ve Airy fonksiyonu (v0.16.3 · Araç 4, Silfvast 11). İki ayna arasında gidip gelen ışınların toplamı:
// n-inci geçen ışının genliği (r₁r₂)ⁿ, fazı nδ. Üstte fazör zinciri (toplam vektörün uzunluğu geçirgenliği belirliyor),
// altta T(δ). Farklı aynalar için T = T_max / (1 + F sin²(δ/2)), F = 4√(R₁R₂)/(1−√(R₁R₂))².
import { kabukKur, type SahneKodu } from './kabuk';
import { cizgi, yazi, daire, dikdortgen, rozet } from './cizim';
import { fpGecirgen, fpTepe, incelik, incelikKatsayisi, fpYariGenislik, fsr } from './fizik';
import { trSayi } from './bicim';

const hz = (v: number) => (v >= 1e9 ? `${trSayi(v / 1e9, 3)} GHz` : v >= 1e6 ? `${trSayi(v / 1e6, 3)} MHz` : `${trSayi(v / 1e3, 3)} kHz`);

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Geçirgenlik', nokta: 'sonuc', satirlar: [{ ad: 'T_max', id: 'tmax' }, { ad: 'T_min', id: 'tmin' }, { ad: 'T (şimdi)', id: 't', sonuc: true }] },
    { baslik: 'İncelik', nokta: 'secili', satirlar: [{ ad: 'incelik katsayısı F', id: 'F' }, { ad: 'incelik 𝓕', id: 'fin', sonuc: true }, { ad: 'FSR / FWHM', id: 'oran' }] },
    { baslik: 'Frekansta (η = 1)', nokta: 'gradyan', satirlar: [{ ad: 'FSR = c / 2d', id: 'fsr' }, { ad: 'FWHM = FSR / 𝓕', id: 'fwhm', sonuc: true }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('r1', 0.9);
    k.ayarla('r2', 0.9);
    k.ayarla('faz', 0.25);
    k.ayarla('d', 0.1);
  },
  girdi(k) {
    const R1 = k.deger('r1'), R2 = k.deger('r2'), d = k.deger('d');
    const F = incelikKatsayisi(R1, R2), fi = incelik(R1, R2);
    const fwhmFaz = 2 * fpYariGenislik(R1, R2);
    const A = fsr(1, d);
    k.formul(
      `T = \\dfrac{\\parca{tm}{sonuc}{T_{max}}}{1 + \\parca{F}{kisit}{F}\\,\\sin^{2}(\\delta/2)}, \\quad \\parca{fin}{secili}{\\mathcal{F}} = \\dfrac{\\pi\\,(R_1R_2)^{1/4}}{1 - \\sqrt{R_1R_2}} = \\dfrac{\\mathrm{FSR}}{\\mathrm{FWHM}}, \\quad \\delta = 2kd`,
    );
    k.hud({
      tmax: trSayi(fpTepe(R1, R2), 3), tmin: trSayi(fpTepe(R1, R2) / (1 + F), 3), t: trSayi(fpGecirgen(R1, R2, 2 * Math.PI * k.deger('faz')), 3),
      F: trSayi(F, 3), fin: trSayi(fi, 3), oran: trSayi((2 * Math.PI) / fwhmFaz, 3),
      fsr: hz(A), fwhm: hz(A / fi),
    });
    k.saatMetin(`δ = ${trSayi(2 * k.deger('faz'), 3)} π`);
  },
  ilerle(dt, k) {
    k.ayarla('faz', (k.deger('faz') + dt * 0.05) % 2);
    kod.girdi(k);
  },
  ciz({ x, W, H, C, R }, k) {
    const R1 = k.deger('r1'), R2 = k.deger('r2');
    const delta = 2 * Math.PI * k.deger('faz');
    const s = Math.sqrt(R1 * R2);
    const ust = H * 0.40;
    // ── üst sol: aynalar ve çıkan ışınlar
    const my1 = 70, my2 = W * 0.30, yc = ust * 0.5;
    const plaka = (px: number, Ri: number, renk: string) => dikdortgen(x, px - 4, yc - 44, 8, 88, { dolgu: renk, dolguOpak: 0.25 + 0.6 * Ri, kenar: renk, yaricap: 2 });
    plaka(my1, R1, C.gradyan);
    plaka(my2, R2, C.secili);
    yazi(x, `R₁ = ${trSayi(R1, 3)}`, my1, yc - 56, C.gradyan, { boyut: 10, hiza: 'center' });
    yazi(x, `R₂ = ${trSayi(R2, 3)}`, my2, yc - 56, C.secili, { boyut: 10, hiza: 'center' });
    cizgi(x, 14, yc + 6, my1, yc + 6, R.metin, { kalin: 1.5 });
    for (let n = 0; n < 6; n++) {
      const a = s ** n * 0.9 + 0.05;
      const yy = yc + 6 - n * 4;
      cizgi(x, my1, yc + 6 - n * 0, my2, yy - 0, C.sonuc, { opak: a * 0.5 });
      cizgi(x, my2, yy, my2 + 70, yy - 6 - n * 5, C.sonuc, { kalin: 1.6 * a + 0.4, opak: a });
    }
    yazi(x, 'çıkan ışınlar: genlik (r₁r₂)ⁿ, faz nδ', my2 + 8, yc + 54, R.soluk, { boyut: 10 });
    // ── üst sağ: fazör zinciri
    const bx = W * 0.58, bw = Math.min(ust - 30, W * 0.34), cy = ust * 0.5;
    const olc = (bw * 0.45) / (1 / (1 - s));
    dikdortgen(x, bx - bw / 2 - 20, cy - bw / 2, bw + 40, bw, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.5 });
    daire(x, bx, cy, olc / (1 - s), { kenar: R.cizgi, kenarOpak: 0.4 });
    let px = bx - bw * 0.2, py = cy;
    const px0 = px, py0 = py;
    for (let n = 0; n < 40; n++) {
      const a = s ** n * (n === 0 ? 1 : 1);
      const nx = px + olc * a * Math.cos(n * delta), ny = py - olc * a * Math.sin(n * delta);
      cizgi(x, px, py, nx, ny, C.sonuc, { kalin: 1.2, opak: 0.4 + 0.5 * a });
      px = nx; py = ny;
    }
    cizgi(x, px0, py0, px, py, C.gradyan, { kalin: 2.4 });
    daire(x, px, py, 4, { dolgu: C.gradyan });
    yazi(x, 'fazörlerin toplamı: uzunluk² ∝ T', bx, cy + bw / 2 + 12, R.soluk, { boyut: 10, hiza: 'center' });
    // ── alt: T(δ), 0 … 4π
    const sol = 58, sag = W - 24, ky = ust + 22, ay = H - 40;
    const gx = (d: number) => sol + (d / (4 * Math.PI)) * (sag - sol);
    const gy = (t: number) => ay - t * (ay - ky);
    dikdortgen(x, sol, ky, sag - sol, ay - ky, { kenar: R.cizgi, yaricap: 4, kenarOpak: 0.6 });
    for (let t = 0; t <= 1; t += 0.25) {
      cizgi(x, sol, gy(t), sag, gy(t), R.cizgi, { opak: 0.25, kesikli: true });
      yazi(x, trSayi(t, 2), sol - 8, gy(t), R.soluk, { boyut: 10, hiza: 'right' });
    }
    for (let m = 0; m <= 4; m++) yazi(x, `${m}π`, gx(m * Math.PI), ay + 14, R.soluk, { boyut: 10, hiza: 'center' });
    yazi(x, 'tur başına faz farkı δ', (sol + sag) / 2, ay + 30, R.soluk, { boyut: 10, hiza: 'center' });
    x.beginPath();
    for (let i = 0; i <= 900; i++) {
      const d = (i / 900) * 4 * Math.PI;
      const yy = gy(fpGecirgen(R1, R2, d));
      i ? x.lineTo(gx(d), yy) : x.moveTo(gx(d), yy);
    }
    x.strokeStyle = C.sonuc;
    x.lineWidth = 2.2;
    x.stroke();
    // FSR ve FWHM okları
    const Tm = fpTepe(R1, R2);
    const dh = fpYariGenislik(R1, R2);
    const yh = gy(Tm / 2);
    cizgi(x, gx(2 * Math.PI) - 2, gy(0.06), gx(4 * Math.PI) - 2, gy(0.06), C.gradyan, { kalin: 1.2 });
    yazi(x, 'FSR: δ = 2π', gx(3 * Math.PI), gy(0.06) - 10, C.gradyan, { boyut: 10, hiza: 'center' });
    cizgi(x, gx(2 * Math.PI - dh), yh, gx(2 * Math.PI + dh), yh, C.kisit, { kalin: 2 });
    yazi(x, 'FWHM', gx(2 * Math.PI + dh) + 6, yh - 8, C.kisit, { boyut: 10 });
    cizgi(x, sol, yh, sag, yh, C.kisit, { opak: 0.25, kesikli: true });
    // şimdiki nokta
    const dn = delta;
    cizgi(x, gx(dn), ky, gx(dn), ay, R.metin, { opak: 0.5, kesikli: true });
    daire(x, gx(dn), gy(fpGecirgen(R1, R2, dn)), 5, { dolgu: C.gradyan });
    rozet(x, `𝓕 = ${trSayi(incelik(R1, R2), 3)}`, sag - 6, ky + 14, C.secili, R.zemin, { hiza: 'right' });
  },
  bicim(ad, v) {
    return ad === 'd' ? `${trSayi(v * 1000, 3)} mm` : ad === 'faz' ? `${trSayi(v * 2, 3)} π` : trSayi(v, 4);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
