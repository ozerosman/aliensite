// Seviye sistemlerinin ortak motoru (v0.16.2 · Araç 3). Atomlar bir seviyeden ötekine rastgele atlıyor: bir atomun bir
// geçişi yapma olasılığı hız × dt. Zaman γ_ul = 1 biriminde. Aynı motor "seviye" ve "bozan" sahnelerinde kullanılıyor.
// Kararlı hâl (kesin çözüm) fizik.ts'te `kararliHal` ile hesaplanır; atomların sayımı ona yaklaşır.
import { rastgele, rgba, yazi, cizgi, daire, dikdortgen, kis, type Cizim } from './cizim';
import { kararliHal, type Sistem } from './fizik';
import { trSayi } from './bicim';

export interface Atom {
  sev: number;
  /** Seviye çizgisi üzerindeki yeri (0…1) ve çizimdeki yükseklik (0…1, seviyeye doğru yumuşakça gider). */
  u: number;
  y: number;
}

export interface Motor {
  atomlar: Atom[];
  t: number;
  /** Ölçülen nüfus kesirleri (yumuşatılmış). */
  olculen: number[];
  rng: () => number;
}

export const ATOM_SAYISI = 150;

export function motorKur(sistem: Sistem, tohum = 7): Motor {
  const rng = rastgele(tohum);
  const alt = 0; // herkes en alt seviyede başlar (ısıl denge, pompa yok)
  const atomlar: Atom[] = Array.from({ length: ATOM_SAYISI }, () => ({ sev: alt, u: rng(), y: 0 }));
  return { atomlar, t: 0, olculen: sistem.ad.map((_, i) => (i === alt ? 1 : 0)), rng };
}

/** `dt` sim zamanı kadar ilerlet (alt adımlarla; en hızlı hız 100). */
export function motorIlerle(m: Motor, s: Sistem, dt: number, yer: (sev: number) => number) {
  const n = s.ad.length;
  const maks = Math.max(...s.gecis.map((g) => g.hiz), 1);
  const alt = Math.max(1, Math.ceil((dt * maks) / 0.05));
  const h = dt / alt;
  const cikanlar: { ye: number; hiz: number }[][] = Array.from({ length: n }, () => []);
  for (const g of s.gecis) cikanlar[g.den].push({ ye: g.ye, hiz: g.hiz });
  for (let k = 0; k < alt; k++) {
    for (const a of m.atomlar) {
      const c = cikanlar[a.sev];
      let r = m.rng();
      for (const g of c) {
        const p = g.hiz * h;
        if (r < p) {
          a.sev = g.ye;
          break;
        }
        r -= p;
      }
    }
  }
  m.t += dt;
  const say = new Array(n).fill(0);
  for (const a of m.atomlar) {
    say[a.sev]++;
    a.y += (yer(a.sev) - a.y) * (1 - Math.exp(-dt * 10));
  }
  const f = 1 - Math.exp(-dt / 0.8);
  for (let i = 0; i < n; i++) m.olculen[i] += (say[i] / m.atomlar.length - m.olculen[i]) * f;
}

export function motorKararli(s: Sistem): number[] {
  return kararliHal(s.ad.length, s.gecis);
}

export interface EtiketliGecis {
  id: string;
  ad: string;
  /** Kalın çizilecek mi (lazer geçişi, pompa)? */
  tur?: 'pompa' | 'lazer';
}

/**
 * Seviye diyagramı + nüfus çubukları + tersleme göstergesi.
 * `enerji[i]`: seviyenin yüksekliği (0…1). `etik[j]`: s.gecis[j]'nin kimliği ve adı.
 */
export function motorCiz(
  { x, W, H, C, R }: Cizim,
  m: Motor, s: Sistem, enerji: number[], etik: EtiketliGecis[], vurgu: string | null, seviyeAdlari: string[],
) {
  const n = s.ad.length;
  const solW = W * 0.6;
  const ust = 34;
  const alt = H - 44;
  const yS = (i: number) => ust + (1 - enerji[i]) * (alt - ust);
  const lx0 = 40;
  const lx1 = solW - 40;
  // seviye çizgileri
  const renkSev = (i: number) => (i === s.u ? C.gradyan : i === s.l ? C.secili : R.soluk);
  for (let i = 0; i < n; i++) {
    cizgi(x, lx0, yS(i), lx1, yS(i), renkSev(i), { kalin: 2, opak: 0.8 });
    yazi(x, seviyeAdlari[i], lx0 - 8, yS(i), renkSev(i), { boyut: 11, hiza: 'right' });
  }
  // geçiş okları: hız ∝ kalınlık (log)
  const ok = (j: number, sira: number, say: number) => {
    const g = s.gecis[j];
    const e = etik[j];
    if (!e) return;
    const px = lx0 + (lx1 - lx0) * (0.12 + 0.76 * ((sira + 0.5) / Math.max(1, say)));
    const y0 = yS(g.den);
    const y1 = yS(g.ye);
    const kal = 0.8 + 1.5 * kis(Math.log10(Math.max(g.hiz, 1e-3)) + 3, 0, 5) * (vurgu === e.id ? 1.4 : 1);
    const renk = e.tur === 'pompa' ? C.gradyan : e.tur === 'lazer' ? C.sonuc : R.metin;
    cizgi(x, px, y0, px, y1, renk, { kalin: kal, opak: vurgu === e.id ? 1 : 0.75 });
    x.fillStyle = rgba(renk, 0.9);
    x.beginPath();
    const d = y1 > y0 ? 1 : -1;
    x.moveTo(px, y1);
    x.lineTo(px - 4, y1 - d * 8);
    x.lineTo(px + 4, y1 - d * 8);
    x.closePath();
    x.fill();
    yazi(x, e.ad, px + 7, (y0 + y1) / 2, renk, { boyut: 10 });
  };
  const toplam = s.gecis.length;
  s.gecis.forEach((_, j) => ok(j, j, toplam));
  // atomlar
  for (const a of m.atomlar) {
    const px = lx0 + 8 + a.u * (lx1 - lx0 - 16);
    const py = ust + (1 - a.y) * (alt - ust) - 5 + (a.u * 7 % 5);
    daire(x, px, py, 3.2, { dolgu: renkSev(a.sev), dolguOpak: 0.9 });
  }
  // nüfus çubukları
  const kx = solW + 30;
  const kw = (W - kx - 30) / n;
  const kh = (alt - ust) * 0.62;
  const ky = ust + 10;
  const kararli = motorKararli(s);
  yazi(x, 'NÜFUS (N_i / N)', kx, ust - 8, R.soluk, { boyut: 10 });
  for (let i = 0; i < n; i++) {
    const bx0 = kx + i * kw + 4;
    const bw = kw - 12;
    dikdortgen(x, bx0, ky, bw, kh, { kenar: R.cizgi, yaricap: 4, kenarOpak: 0.6 });
    const v = kis(m.olculen[i], 0, 1);
    dikdortgen(x, bx0, ky + kh - v * kh, bw, v * kh, { dolgu: renkSev(i), dolguOpak: 0.7, yaricap: 3 });
    const ky1 = ky + kh - kis(kararli[i], 0, 1) * kh;
    cizgi(x, bx0 - 3, ky1, bx0 + bw + 3, ky1, R.metin, { kalin: 1.6 });
    yazi(x, seviyeAdlari[i], bx0 + bw / 2, ky + kh + 12, renkSev(i), { boyut: 10, hiza: 'center' });
  }
  yazi(x, '— kararlı hâl', kx + kw * n - 4, ky - 2, R.metin, { boyut: 9, hiza: 'right' });
  // tersleme göstergesi: log10(N_u / N_l) ∈ [−3, 3]
  const gy = ky + kh + 52;
  const gx0 = kx;
  const gw = kw * n - 8;
  yazi(x, 'N_u / N_l  (tersleme çizgisi = 1)', gx0, gy - 14, R.soluk, { boyut: 10 });
  dikdortgen(x, gx0, gy, gw, 16, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.6 });
  const L = (v: number) => gx0 + ((kis(Math.log10(Math.max(v, 1e-4)), -3, 3) + 3) / 6) * gw;
  x.fillStyle = rgba(C.sonuc, 0.14);
  x.fillRect(L(1), gy + 1, gx0 + gw - L(1) - 1, 14);
  cizgi(x, L(1), gy - 3, L(1), gy + 19, C.sonuc, { kalin: 1.6 });
  const oranOlc = m.olculen[s.u] / Math.max(m.olculen[s.l], 1e-6);
  const oranKar = kararli[s.u] / Math.max(kararli[s.l], 1e-12);
  cizgi(x, L(oranKar), gy - 3, L(oranKar), gy + 19, R.metin, { kalin: 1.6 });
  daire(x, L(oranOlc), gy + 8, 5, { dolgu: oranOlc > 1 ? C.sonuc : C.gradyan });
  yazi(x, 'tersleme yok', gx0 + 4, gy + 32, R.soluk, { boyut: 10 });
  yazi(x, 'tersleme var', gx0 + gw - 4, gy + 32, C.sonuc, { boyut: 10, hiza: 'right' });
  yazi(x, trSayi(oranKar, 3), L(oranKar), gy + 46, R.metin, { boyut: 10, hiza: 'center' });
}
