// SAHNE: Boyuna modlar ve kazanç eğrisi (v0.16.3 · Araç 4). Kovuk yalnız ν_q = q c/(2ηd) frekanslarına izin veriyor (tarak);
// kazanç eğrisi g_th'yi aştığı yerde dişler lazer yapıyor. Gauss kazanç eğrisi şematik (Doppler genişlemiş gaz için uygun).
import { kabukKur, type SahneKodu } from './kabuk';
import { cizgi, yazi, dikdortgen, rozet } from './cizim';
import { fsr, kazancGauss, kazancAraligi, C as C_IS } from './fizik';
import { trSayi } from './bicim';

const GHz = (v: number) => `${trSayi(v / 1e9, 3)} GHz`;
const hz = (v: number) => (v >= 1e9 ? GHz(v) : `${trSayi(v / 1e6, 3)} MHz`);

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Kovuk', nokta: 'gradyan', satirlar: [{ ad: 'mod aralığı c / 2ηd', id: 'fsr' }, { ad: 'kovuk uzunluğu d', id: 'd' }] },
    { baslik: 'Kazanç', nokta: 'secili', satirlar: [{ ad: 'bant genişliği Δν', id: 'dnu' }, { ad: 'g₀ / g_th', id: 'r' }, { ad: 'g_th üstü aralık', id: 'aralik' }] },
    { baslik: 'Modlar', nokta: 'sonuc', satirlar: [{ ad: 'lazer yapan mod sayısı', id: 'sayi', sonuc: true }, { ad: 'tek modlu mu', id: 'tek' }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('d', 0.3);
    k.ayarla('dnu', 1.5e9);
    k.ayarla('r', 3);
    k.ayarla('ince', 0);
    k.saatMetin('');
  },
  girdi(k) {
    const d = k.deger('d'), dnu = k.deger('dnu'), r = k.deger('r');
    const A = fsr(1, d + k.deger('ince') * 1e-6);
    const aralik = kazancAraligi(dnu, r);
    const n = modlar(k).filter((m) => m.lazer).length;
    k.formul(`\\parca{fsr}{gradyan}{\\Delta\\nu_{sep}} = \\dfrac{c}{2\\eta d}, \\qquad \\text{lazer yapan mod sayısı} \\approx \\dfrac{\\parca{dnu}{secili}{\\Delta\\nu}\\sqrt{\\ln(g_0/g_{th})/\\ln 2}}{\\Delta\\nu_{sep}}`);
    k.hud({ fsr: hz(A), d: `${trSayi(d * 100, 3)} cm`, dnu: hz(dnu), r: trSayi(r, 3), aralik: hz(aralik), sayi: n, tek: n === 1 ? 'evet' : n === 0 ? 'lazer yok' : 'hayır' });
  },
  ilerle() {},
  ciz({ x, W, H, C, R }, k) {
    const d = k.deger('d'), dnu = k.deger('dnu'), r = k.deger('r');
    const A = fsr(1, d + k.deger('ince') * 1e-6);
    const sol = 40, sag = W - 30, ust = 40, alt = H - 56;
    const span = Math.max(3 * dnu, 8 * A);
    const gx = (v: number) => (sol + sag) / 2 + (v / span) * (sag - sol);
    dikdortgen(x, sol, ust, sag - sol, alt - ust, { kenar: R.cizgi, yaricap: 4, kenarOpak: 0.6 });
    const gth = 1 / r; // g₀ = 1 (birim) ; g_th = 1/r
    const gy = (g: number) => alt - g * (alt - ust) * 0.9;
    // eşik çizgisi
    cizgi(x, sol, gy(gth), sag, gy(gth), C.kisit, { kalin: 1.4, kesikli: true });
    yazi(x, 'g_th', sag - 4, gy(gth) - 8, C.kisit, { boyut: 10, hiza: 'right' });
    // kazanç eğrisi
    x.beginPath();
    for (let i = 0; i <= 300; i++) {
      const v = -span / 2 + (span * i) / 300;
      const yy = gy(kazancGauss(v, 0, dnu, 1));
      i ? x.lineTo(gx(v), yy) : x.moveTo(gx(v), yy);
    }
    x.strokeStyle = C.secili;
    x.lineWidth = 2.2;
    x.stroke();
    yazi(x, 'kazanç eğrisi g(ν)', gx(-span / 2) + 8, ust + 14, C.secili, { boyut: 10 });
    // tarak
    for (const m of modlar(k)) {
      const px = gx(m.f);
      if (px < sol || px > sag) continue;
      cizgi(x, px, alt, px, m.lazer ? gy(kazancGauss(m.f, 0, dnu, 1)) : alt - 26, m.lazer ? C.sonuc : R.soluk, { kalin: m.lazer ? 2.6 : 1.2, opak: m.lazer ? 1 : 0.6 });
    }
    // FSR oku ve Δν
    const m0 = modlar(k).find((m) => m.f >= 0) ?? { f: 0 };
    cizgi(x, gx(m0.f), alt + 18, gx(m0.f + A), alt + 18, C.gradyan, { kalin: 1.6 });
    yazi(x, `c / 2ηd = ${hz(A)}`, gx(m0.f + A / 2), alt + 32, C.gradyan, { boyut: 10, hiza: 'center' });
    cizgi(x, gx(-dnu / 2), gy(0.5), gx(dnu / 2), gy(0.5), C.secili, { kalin: 1.6 });
    yazi(x, `Δν = ${hz(dnu)} (yarı yükseklikte)`, gx(0), gy(0.5) - 8, C.secili, { boyut: 10, hiza: 'center' });
    rozet(x, `${modlar(k).filter((m) => m.lazer).length} mod lazer yapıyor`, sag - 8, ust + 14, C.sonuc, R.zemin, { hiza: 'right' });
  },
  bicim(ad, v) {
    return ad === 'ince' ? `${trSayi(v, 3)} µm` : ad === 'd' ? `${trSayi(v * 100, 3)} cm` : ad === 'dnu' ? hz(v) : trSayi(v, 3);
  },
};

const LAMBDA0 = 632.8e-9; // kazanç eğrisinin tepesi: He-Ne çizgisi (şematik seçim)
function modlar(k: { deger(a: string): number }) {
  const d = k.deger('d') + k.deger('ince') * 1e-6, dnu = k.deger('dnu'), r = k.deger('r');
  const A = fsr(1, d);
  const nu0 = C_IS / LAMBDA0;
  const span = Math.max(3 * dnu, 8 * A);
  const q0 = Math.round(nu0 / A);
  const out: { f: number; lazer: boolean }[] = [];
  for (let j = -Math.ceil(span / A / 2) - 1; j <= Math.ceil(span / A / 2) + 1; j++) {
    const f = (q0 + j) * A - nu0; // ν₀'a göre
    if (Math.abs(f) <= span / 2) out.push({ f, lazer: kazancGauss(f, 0, dnu, 1) > 1 / r });
  }
  return out;
}

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
