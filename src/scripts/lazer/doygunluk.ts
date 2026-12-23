// SAHNE: Kazanç doyumu (v0.16.1 · Araç 2). Pompa g₀'ı belirler; kovukta ışık büyüdükçe kazanç g = g₀/(1 + I/I_sat) düşer ve
// tam eşik değerinde kilitlenir (g_ss = g_th). Pompa artınca kazanç değil, kovuktaki şiddet artıyor: I_ss = (g₀/g_th − 1) I_sat.
// Zaman: dlnI/dt = (c/n)(g − g_th). Şiddet I_sat biriminde; başlangıç 10⁻⁶ (kendiliğinden salım tohumu).
import { kabukKur, type SahneKodu } from './kabuk';
import { dikdortgen, daire, yazi, cizgi, rozet, kis, us } from './cizim';
import { C as CIsik, doymusKazanc, kararliSiddet } from './fizik';
import { trSayi } from './bicim';

const TOHUM = 1e-6;
const S = { t: 0, lnI: Math.log(TOHUM), iz: [] as { t: number; g: number; I: number }[] };

const sureSonu = (k: { deger(a: string): number; on: { amp: { gth: number }; n: number } }) => {
  const r = k.deger('pompa');
  return 22 / ((CIsik / k.on.n) * k.on.amp.gth * Math.max(r - 1, 0.2));
};

function bastan() {
  S.t = 0;
  S.lnI = Math.log(TOHUM);
  S.iz = [];
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Pompa ve eşik', nokta: 'gradyan', satirlar: [{ ad: 'g₀ / g_th', id: 'r' }, { ad: 'g_th', id: 'gth' }] },
    { baslik: 'Şimdi', nokta: 'sonuc', satirlar: [{ ad: 'g / g_th', id: 'g', sonuc: true }, { ad: 'I / I_sat', id: 'I' }] },
    { baslik: 'Kararlı hâl', nokta: 'secili', satirlar: [{ ad: 'g_ss / g_th', id: 'gss' }, { ad: 'I_ss / I_sat', id: 'iss', sonuc: true }] },
  ],
  dongu: (k) => sureSonu(k),
  onAyar() {
    bastan();
  },
  girdi(k) {
    const r = k.deger('pompa');
    k.formul(
      `\\parca{g}{sonuc}{g} = \\dfrac{\\parca{g0}{gradyan}{g_0}}{1 + I/I_{sat}}, \\qquad \\parca{g}{sonuc}{g_{ss}} = \\parca{gth}{kisit}{g_{th}} \\;\\Rightarrow\\; \\parca{iss}{secili}{I_{ss}} = \\left(\\dfrac{g_0}{g_{th}} - 1\\right) I_{sat}`,
    );
    k.hud({ r: trSayi(r, 3), gth: `${trSayi(k.on.amp.gth, 3)} m⁻¹`, gss: r > 1 ? '1' : trSayi(r, 3), iss: trSayi(kararliSiddet(r, 1, 1), 3) });
    bastan();
  },
  ilerle(dt, k) {
    const r = k.deger('pompa');
    const h = CIsik / k.on.n;
    const gth = k.on.amp.gth;
    S.t += dt;
    k.saat(S.t);
    // lnI'yı alt adımlarla ilerlet
    const n = 20;
    for (let i = 0; i < n; i++) {
      const I = Math.exp(S.lnI);
      S.lnI = Math.max(Math.log(TOHUM), S.lnI + h * gth * (doymusKazanc(r, I, 1) / 1 - 1) * (dt / n));
    }
    const I = Math.exp(S.lnI);
    const g = doymusKazanc(r, I, 1);
    S.iz.push({ t: S.t, g, I });
    if (S.iz.length > 1200) S.iz.shift();
    if (S.t > sureSonu(k)) bastan();
    k.hud({ g: trSayi(g, 3), I: I < 1e-2 ? I.toExponential(1).replace('e', '×10^') : trSayi(I, 3) });
  },
  ciz({ x, W, H, C, R }, k) {
    const r = k.deger('pompa');
    const vur = k.vurgu;
    const I = Math.exp(S.lnI);
    const g = doymusKazanc(r, I, 1);
    const rMaks = 6;
    // --- sol: pompa ve kazanç çubukları ---
    const ay = 26;
    const ah = H * 0.5 - 24;
    const bx = 26;
    const cubuk = (px: number, v: number, renk: string, ad: string, vurgulu: boolean) => {
      const yy = ay + ah - (v / rMaks) * ah;
      dikdortgen(x, px, ay, 46, ah, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.6 });
      dikdortgen(x, px, yy, 46, ay + ah - yy, { dolgu: renk, dolguOpak: vurgulu ? 0.95 : 0.75, yaricap: 6 });
      yazi(x, ad, px + 23, ay + ah + 12, renk, { boyut: 10, hiza: 'center' });
      yazi(x, trSayi(v, 3), px + 23, yy - 8, R.metin, { boyut: 10, hiza: 'center' });
    };
    cubuk(bx, r, C.gradyan, 'pompa g₀', vur === 'g0');
    cubuk(bx + 70, g, C.sonuc, 'kazanç g', vur === 'g');
    const yth = ay + ah - (1 / rMaks) * ah;
    cizgi(x, bx - 6, yth, bx + 130, yth, C.kisit, { kesikli: true, kalin: 1.5 });
    yazi(x, 'g_th', bx + 134, yth, C.kisit, { boyut: 10 });
    yazi(x, '(g_th birimiyle)', bx, ay - 12, R.soluk, { boyut: 10 });
    // --- orta: kovuktaki şiddet göstergesi ---
    const kx = bx + 190;
    const kw = W * 0.2;
    yazi(x, 'KOVUKTAKİ ŞİDDET', kx, ay - 12, R.soluk, { boyut: 10 });
    dikdortgen(x, kx, ay, kw, ah, { kenar: R.cizgi, yaricap: 8 });
    const lg = kis((Math.log10(Math.max(I, 1e-7)) + 6) / 7, 0, 1);
    dikdortgen(x, kx + 8, ay + ah - 8 - lg * (ah - 16), kw - 16, Math.max(2, lg * (ah - 16)), { dolgu: C.secili, dolguOpak: 0.45 + 0.4 * lg, yaricap: 4 });
    for (let e = -6; e <= 1; e += 1) {
      const yy = ay + ah - 8 - ((e + 6) / 7) * (ah - 16);
      cizgi(x, kx + kw - 6, yy, kx + kw, yy, R.cizgi);
      if (e % 2 === 0) yazi(x, us(e), kx + kw + 4, yy, R.soluk, { boyut: 9 });
    }
    cizgi(x, kx, ay + ah - 8 - (6 / 7) * (ah - 16), kx + kw, ay + ah - 8 - (6 / 7) * (ah - 16), C.sonuc, { kesikli: true });
    yazi(x, 'I_sat', kx + 6, ay + ah - 8 - (6 / 7) * (ah - 16) - 8, C.sonuc, { boyut: 10 });
    // --- sağ: pompa taraması (kararlı hâl) ---
    const px0 = kx + kw + 58;
    const pw = W - px0 - 24;
    yazi(x, 'KARARLI HÂL · pompa taraması', px0, ay - 12, R.soluk, { boyut: 10 });
    dikdortgen(x, px0, ay, pw, ah, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.6 });
    const X = (v: number) => px0 + (v / rMaks) * pw;
    const Y = (v: number) => ay + ah - (kis(v, 0, rMaks) / rMaks) * ah;
    cizgi(x, X(0), Y(0), X(1), Y(0), C.secili, { kalin: 2 });
    cizgi(x, X(1), Y(0), X(rMaks), Y(rMaks - 1), C.secili, { kalin: 2.4 });
    cizgi(x, X(0), Y(0), X(1), Y(1), C.sonuc, { kalin: 2.4 });
    cizgi(x, X(1), Y(1), X(rMaks), Y(1), C.sonuc, { kalin: 2.4 });
    yazi(x, 'g_ss (eşikte kilitli)', X(1.1), Y(1) - 9, C.sonuc, { boyut: 10 });
    yazi(x, 'I_ss', X(rMaks) - 6, Y(rMaks - 1) - 8, C.secili, { boyut: 10, hiza: 'right' });
    cizgi(x, X(r), ay, X(r), ay + ah, C.gradyan, { kesikli: true, opak: 0.7 });
    daire(x, X(r), Y(Math.min(r, 1)), 4.5, { dolgu: C.sonuc });
    daire(x, X(r), Y(Math.max(r - 1, 0)), 4.5, { dolgu: C.secili });
    yazi(x, 'g₀ / g_th →', X(rMaks), ay + ah + 12, R.soluk, { boyut: 10, hiza: 'right' });
    // --- alt: zaman izi ---
    const ty = ay + ah + 34;
    const th = H - ty - 20;
    const tw = W - 2 * bx;
    const T = sureSonu(k);
    dikdortgen(x, bx, ty, tw, th, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.6 });
    const TX = (t: number) => bx + (t / T) * tw;
    const gy = (v: number) => ty + th - (kis(v, 0, rMaks) / rMaks) * th;
    const iy = (v: number) => ty + th - kis((Math.log10(Math.max(v, 1e-7)) + 6) / 7, 0, 1) * th;
    cizgi(x, bx, gy(1), bx + tw, gy(1), C.kisit, { kesikli: true, opak: 0.7 });
    const iz = (f: (d: { g: number; I: number }) => number, renk: string) => {
      x.strokeStyle = renk;
      x.lineWidth = 2;
      x.beginPath();
      S.iz.forEach((d, i) => (i ? x.lineTo(TX(d.t), f(d)) : x.moveTo(TX(d.t), f(d))));
      x.stroke();
    };
    iz((d) => gy(d.g), C.sonuc);
    iz((d) => iy(d.I), C.secili);
    yazi(x, 'kazanç g (g_th birimiyle)', bx + 8, ty + 10, C.sonuc, { boyut: 10 });
    yazi(x, 'şiddet I / I_sat (log)', bx + 8, ty + 24, C.secili, { boyut: 10 });
    rozet(x, r > 1 ? 'eşiğin üstü: kazanç kilitli' : 'eşiğin altı: ışın yok', W - 8, 14, r > 1 ? C.sonuc : R.soluk, R.zemin, { hiza: 'right' });
  },
  bicim: (_a, v) => `${trSayi(v, 3)}× eşik`,
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
