// SAHNE: Yüksek mertebe enine modlar (v0.16.3 · Araç 4). Kip "hermite": TEM_lm = Hermite-Gauss, şiddet ∝ [H_l(√2x/w) H_m(√2y/w) e^(−(x²+y²)/w²)]².
// Kip "laguerre": halka biçimli Laguerre-Gauss (p, l), şiddet ∝ (2r²/w²)^|l| [L_p^|l|(2r²/w²)]² e^(−2r²/w²). Harita: demetin kesiti, parlaklık = şiddet.
import { kabukKur, type SahneKodu } from './kabuk';
import { yazi, dikdortgen, rozet } from './cizim';
import { hgSiddet, lgSiddet } from './fizik';

const N = 200;
const onbellek = new Map<string, HTMLCanvasElement>();
function onbellekli(anahtar: string, uret: () => HTMLCanvasElement) {
  let c = onbellek.get(anahtar);
  if (!c) {
    if (onbellek.size > 200) onbellek.clear();
    c = uret();
    onbellek.set(anahtar, c);
  }
  return c;
}
function rgbOf(hex: string, yedek: [number, number, number]): [number, number, number] {
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return yedek;
}
function harita(f: (x: number, y: number) => number, olc: number, renk: [number, number, number], zemin: [number, number, number], n: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const im = g.createImageData(n, n);
  const v = new Float32Array(n * n);
  let mx = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const val = f(((i + 0.5) / n * 2 - 1) * olc, ((j + 0.5) / n * 2 - 1) * olc);
    v[j * n + i] = val;
    if (val > mx) mx = val;
  }
  for (let q = 0; q < n * n; q++) {
    const t = Math.sqrt(v[q] / (mx || 1));
    for (let ch = 0; ch < 3; ch++) im.data[q * 4 + ch] = zemin[ch] + (renk[ch] - zemin[ch]) * t;
    im.data[q * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Mod', nokta: 'sonuc', satirlar: [{ ad: 'ad', id: 'ad', sonuc: true }, { ad: 'karanlık çizgi / halka sayısı', id: 'dugum' }] },
    { baslik: 'Frekansı belirleyen', nokta: 'gradyan', satirlar: [{ ad: 'l + m + 1 (Gouy çarpanı)', id: 'lm' }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('l', 2); k.ayarla('m', 1); k.ayarla('p', 1); k.ayarla('az', 2);
    k.saatMetin('');
  },
  girdi(k) {
    if (k.kip === 'hermite') {
      const l = k.deger('l'), m = k.deger('m');
      k.formul(`E_{lm} \\propto \\parca{H}{sonuc}{H_l\\!\\left(\\dfrac{\\sqrt{2}\\,x}{w}\\right) H_m\\!\\left(\\dfrac{\\sqrt{2}\\,y}{w}\\right)} e^{-(x^2+y^2)/w^2}\\; e^{\\,i(\\parca{lm}{gradyan}{l+m+1})\\,\\eta(z)}`);
      k.hud({ ad: `TEM${l}${m}`, dugum: `${l} dikey + ${m} yatay`, lm: l + m + 1 });
    } else {
      const p = k.deger('p'), l = k.deger('az');
      k.formul(`I_{pl} \\propto \\parca{H}{sonuc}{\\left(\\dfrac{2r^2}{w^2}\\right)^{|l|} \\left[L_p^{|l|}\\!\\left(\\dfrac{2r^2}{w^2}\\right)\\right]^2} e^{-2r^2/w^2}`);
      k.hud({ ad: `LG(p=${p}, l=${l})`, dugum: `${p} halka` + (l ? `, merkezde karanlık` : ''), lm: 2 * p + Math.abs(l) + 1 });
    }
  },
  ilerle() {},
  ciz({ x, W, H, C, R }, k) {
    const ana: [number, number, number] = rgbOf(C.gradyan, [255, 190, 80]);
    const zem: [number, number, number] = [6, 9, 16];
    const olc = 3.2;
    const L = k.kip === 'hermite' ? k.deger('l') : k.deger('p');
    const M = k.kip === 'hermite' ? k.deger('m') : k.deger('az');
    const f = (a: number, b: number) => (k.kip === 'hermite' ? (xx: number, yy: number) => hgSiddet(a, b, xx, yy, 1) : (xx: number, yy: number) => lgSiddet(a, b, Math.hypot(xx, yy), 1));
    const boy = Math.min(H - 60, W * 0.42);
    const bx = 40, by = 30;
    x.imageSmoothingEnabled = true;
    const olcA = (olc * (k.kip === 'hermite' ? 1 + 0.35 * (L + M) : 1 + 0.45 * L + 0.3 * Math.abs(M))) / 2;
    x.drawImage(onbellekli(`${k.kip}|${L}|${M}|${N}|${ana}`, () => harita(f(L, M), olcA, ana, zem, N)), bx, by, boy, boy);
    dikdortgen(x, bx, by, boy, boy, { kenar: R.cizgi, yaricap: 2, kenarOpak: 0.7 });
    yazi(x, 'demet kesiti (x, y); her desen kendi tepesine göre', bx, by + boy + 14, R.soluk, { boyut: 10 });
    // galeri
    const gx0 = bx + boy + 40, gw = Math.min((W - gx0 - 20) / 4 - 4, (H - by - 16) / 4 - 4, 96);
    const mmax = k.kip === 'hermite' ? 3 : 3;
    yazi(x, k.kip === 'hermite' ? 'TEM_lm galerisi' : 'LG(p, l) galerisi', gx0, by - 12, R.soluk, { boyut: 10 });
    for (let a = 0; a <= mmax; a++) for (let b = 0; b <= mmax; b++) {
      const ax = gx0 + b * (gw + 4), ay = by + a * (gw + 4);
      const olcT = k.kip === 'hermite' ? 1 + 0.35 * (a + b) : 1 + 0.45 * a + 0.3 * b;
      x.drawImage(onbellekli(`${k.kip}|${a}|${b}|56|${ana}`, () => harita(f(a, b), (olc * olcT) / 2, ana, zem, 56)), ax, ay, gw, gw);
      const sec = a === L && b === M;
      dikdortgen(x, ax, ay, gw, gw, { kenar: sec ? C.sonuc : R.cizgi, kalin: sec ? 2.2 : 1, yaricap: 2, kenarOpak: sec ? 1 : 0.5 });
      yazi(x, k.kip === 'hermite' ? `${a}${b}` : `${a},${b}`, ax + 4, ay + 9, R.soluk, { boyut: 9 });
    }
    rozet(x, k.kip === 'hermite' ? `TEM${L}${M}` : `LG p=${L}, l=${M}`, bx + 8, by + 16, C.sonuc, R.zemin, { boyut: 10 });
  },
  bicim(ad, v) {
    return String(v);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
