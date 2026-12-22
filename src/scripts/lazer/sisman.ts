// SAHNE: Şişman-kısa ve sıska-uzun ortam (v0.16 · Araç 1). Kendiliğinden salınan ışık her yöne gider; yalnız ortamın
// ekseni boyunca giden ışınlar yeterli yolu (g·ℓ ≈ 12) kazançla geçer. e^x = 16 (L_sat/d_a)², x = g·L_sat.
// Ortam ölçeksiz çizilir; ışınlar tohumlu rastgeledir. Gerçek sayılar HUD'da.
import { kabukKur, type SahneKodu } from './kabuk';
import { rastgele, dikdortgen, cizgi, yazi, isima, rozet, rgba } from './cizim';
import { doyumUssu, iraksama } from './fizik';
import { aciYaz, bilimsel, trSayi, uzunlukYaz } from './bicim';

const S = { t: 0, hiz: 0 };
const IS = 160;

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Geometri', nokta: 'kisit', satirlar: [{ ad: 'L_sat / d_a', id: 'r' }, { ad: 'x = ln(16 r²)', id: 'x', sonuc: true }, { ad: 'e^x', id: 'ex' }] },
    { baslik: 'Seçili lazer', nokta: 'sonuc', satirlar: [{ ad: 'g_eşik', id: 'g' }, { ad: 'L_sat = x / g', id: 'l' }, { ad: 'çap d_a', id: 'd' }] },
    { baslik: 'Demet', nokta: 'secili', satirlar: [{ ad: 'ıraksama', id: 'ir', sonuc: true }] },
  ],
  dongu: () => 6,
  onAyar(k) {
    k.ayarla('oran', 100);
    S.t = 0;
  },
  girdi(k) {
    const r = k.deger('oran');
    const x = doyumUssu(r);
    const g = k.on.amp.gth;
    const l = x / g;
    k.formul(`e^{\\parca{x}{sonuc}{x}} = 16\\left(\\dfrac{\\parca{lsat}{kisit}{L_{sat}}}{\\parca{da}{kisit}{d_a}}\\right)^{2}, \\qquad \\parca{x}{sonuc}{x} = \\parca{g}{sonuc}{g}\\,\\parca{lsat}{kisit}{L_{sat}}`);
    k.hud({ r: trSayi(r, 3), x: trSayi(x, 3), ex: bilimsel(Math.exp(x)), g: `${trSayi(g, 3)} m⁻¹`, l: uzunlukYaz(l), d: uzunlukYaz(l / r), ir: aciYaz(iraksama(r)) });
  },
  ilerle(dt, k) {
    S.t += dt;
    k.saat(S.t * 1e-9);
  },
  ciz({ x, W, H, C, R }, k) {
    const r = k.deger('oran');
    const bx = 52;
    const bw = W - 2 * bx - 80;
    const cy = H * 0.5;
    const maks = H * 0.5;
    const bh = Math.max(7, maks * Math.pow(1 / r, 0.42));
    const by = cy - bh / 2;
    const vur = k.vurgu;
    dikdortgen(x, bx, by, bw, bh, { dolgu: C.kisit, dolguOpak: 0.1, kenar: C.kisit, yaricap: Math.min(8, bh / 3), kalin: vur === 'lsat' || vur === 'da' ? 2.4 : 1.4 });
    yazi(x, 'KAZANÇ ORTAMI (ÖLÇEKSİZ)', bx, by - 14, R.soluk, { boyut: 10 });
    // ışınlar: tohumlu rastgele noktalar ve açılar; eksene yakın giden ışınlar uca ulaşır
    const rng = rastgele(99);
    const tanSinir = 1 / r; // uca ulaşma sınırı ≈ d_a / L_sat
    let uca = 0;
    for (let i = 0; i < IS; i++) {
      const u = rng();
      const v = rng() - 0.5;
      const aci = (rng() - 0.5) * 2 * 1.35; // rad
      const px = bx + u * bw;
      const py = cy + v * bh * 0.9;
      const dx = Math.cos(aci);
      const dy = Math.sin(aci);
      // kutunun içinde ilerle: yan duvara mı uca mı çarpar
      const tUc = dx > 1e-6 ? (bx + bw - px) / dx : 1e9;
      const tYan = dy > 1e-6 ? (by + bh - py) / dy : dy < -1e-6 ? (by - py) / dy : 1e9;
      const ucaGider = tUc < tYan;
      const t = Math.min(tUc, tYan);
      // gerçek ayrım: ışının "uzun yolu" doyumu sağlayacak kadar eksene yakın mı (şematik: açı < 3·d_a/L_sat)
      const eksende = ucaGider && Math.abs(Math.tan(aci)) < 3 * tanSinir;
      if (eksende) uca++;
      const renk = eksende ? C.secili : R.soluk;
      cizgi(x, px, py, px + dx * t, py + dy * t, renk, { opak: eksende ? 0.9 : 0.22, kalin: eksende ? 1.6 : 1 });
    }
    // çıkan demet
    const ir = iraksama(r);
    const bx2 = bx + bw;
    const uz = 78;
    const ac = Math.min(ir, 0.9);
    isima(x, bx2, cy, 30, C.secili, 0.2);
    x.fillStyle = rgba(C.secili, 0.18);
    x.beginPath();
    x.moveTo(bx2, cy - Math.min(bh / 2, 5));
    x.lineTo(bx2 + uz, cy - Math.tan(ac) * uz - 3);
    x.lineTo(bx2 + uz, cy + Math.tan(ac) * uz + 3);
    x.lineTo(bx2, cy + Math.min(bh / 2, 5));
    x.closePath();
    x.fill();
    yazi(x, 'demet', bx2 + uz / 2, cy + Math.tan(ac) * uz + 20, C.secili, { boyut: 10, hiza: 'center' });
    // ölçü okları
    cizgi(x, bx, by + bh + 18, bx + bw, by + bh + 18, R.soluk, { opak: 0.6 });
    yazi(x, 'L_sat', bx + bw / 2, by + bh + 32, C.kisit, { boyut: 11, hiza: 'center' });
    cizgi(x, bx - 12, by, bx - 12, by + bh, R.soluk, { opak: 0.6 });
    yazi(x, 'd_a', bx - 16, cy, C.kisit, { boyut: 11, hiza: 'right' });
    rozet(x, `L_sat / d_a = ${trSayi(r, 3)}`, W - 8, 16, C.kisit, R.zemin, { hiza: 'right' });
    yazi(x, `eksene yakın ışın: ${uca} / ${IS}`, bx, H - 14, R.soluk, { boyut: 10 });
  },
  bicim: (_ad, v) => trSayi(v, 3),
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
