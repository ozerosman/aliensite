// 2B anlatı görselleri için ortak çizim yardımcısı (v0.14). Tuval + dünya→ekran dönüşümü +
// yumuşak geçiş. Renkler hep sözlükten (sozlukRenkleri) ve paletten (renkler) gelir; hiçbir renk
// koda gömülü değil. Görsel kendi çizimini `ciz(d)` ile verir; durum değişince d.iste() çağırır.
import { renkler, type Renkler } from '../scripts/sim/grafik';
import { sozlukRenkleri, type SozlukAdi } from '../scripts/gorsel/renkler';
import { gecisAyari } from '../scripts/sahne3b/gecis';

export type Sozluk = Record<SozlukAdi, string>;
export type Matris2 = [[number, number], [number, number]];

export interface Duzlem {
  kap: HTMLElement;
  x: CanvasRenderingContext2D;
  W: number;
  H: number;
  /** Dünya birimi başına piksel. */
  k: number;
  C: Sozluk;
  R: Renkler;
  /** Dünya → ekran. */
  px(wx: number): number;
  py(wy: number): number;
  iste(): void;
  /** sure saniyede f(0→1) çağırır. Yeni geçiş eskisini keser. */
  gecis(sure: number, f: (u: number) => void): void;
  yokEt(): void;
}

export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const yumusak = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const kis = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * gorunum: [xmin, xmax, ymin, ymax] dünya aralığı; sığacak en büyük ölçekle ortalanır.
 * ciz: her karede çağrılır (durum değişince iste() ile).
 */
export function duzlemKur(kap: HTMLElement, gorunum: [number, number, number, number], ciz: (d: Duzlem) => void): Duzlem {
  kap.querySelector('.tr-yukleniyor')?.remove();
  const cv = document.createElement('canvas');
  Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
  kap.appendChild(cv);
  const x = cv.getContext('2d')!;
  let bekliyor = false;
  let iptal: (() => void) | null = null;
  let canli = true;
  // Sinema: 9:16 kayıtta görüntü yavaşça yaklaşır (uzayli:sinema olayı; donus 2B'de yok sayılır).
  let zum = 1;
  let sinemaYakin = 0;
  let sinemaKare = 0;
  const sinemaDinle = (e: Event) => {
    const t = (e as CustomEvent<{ yakin: number } | null>).detail;
    sinemaYakin = t?.yakin ?? 0;
    if (!t) zum = 1;
    sinemaKare = performance.now();
    d.iste();
  };
  kap.addEventListener('uzayli:sinema', sinemaDinle);

  const d: Duzlem = {
    kap,
    x,
    W: 0,
    H: 0,
    k: 1,
    C: sozlukRenkleri(kap),
    R: renkler(),
    px: (wx) => d.W / 2 + (wx - (gorunum[0] + gorunum[1]) / 2) * d.k,
    py: (wy) => d.H / 2 - (wy - (gorunum[2] + gorunum[3]) / 2) * d.k,
    iste() {
      if (bekliyor || !canli) return;
      bekliyor = true;
      requestAnimationFrame(() => {
        bekliyor = false;
        if (!canli) return;
        const simdi = performance.now();
        if (sinemaYakin) zum = Math.max(0.7, Math.min(1.35, zum * (1 + sinemaYakin * Math.min(0.1, (simdi - sinemaKare) / 1000))));
        sinemaKare = simdi;
        boyutla();
        d.C = sozlukRenkleri(kap);
        d.R = renkler();
        x.clearRect(0, 0, d.W, d.H);
        ciz(d);
        if (sinemaYakin) d.iste();
      });
    },
    gecis(sure, f) {
      iptal?.();
      let dur = false;
      iptal = () => (dur = true);
      const t0 = performance.now();
      const adim = () => {
        if (dur || !canli) return;
        const u = kis((performance.now() - t0) / (sure * 1000 * gecisAyari.carpan), 0, 1);
        f(yumusak(u));
        if (u < 1) requestAnimationFrame(adim);
      };
      adim();
    },
    yokEt() {
      kap.removeEventListener('uzayli:sinema', sinemaDinle);
      canli = false;
      iptal?.();
      ro.disconnect();
      cv.remove();
    },
  };

  function boyutla() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = kap.clientWidth || 320;
    const h = kap.clientHeight || 320;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    d.W = w;
    d.H = h;
    d.k = Math.min(w / (gorunum[1] - gorunum[0]), h / (gorunum[3] - gorunum[2])) * zum;
  }
  const ro = new ResizeObserver(() => d.iste());
  ro.observe(kap);
  boyutla();
  d.iste();
  return d;
}

/** Bir durum nesnesinin sayılarını B'ye doğru geçişle götürür (gecisli değilse hemen). */
export function durumGit<T extends Record<string, number>>(d: Duzlem, S: T, B: T, gecisli: boolean, sure = 1.1) {
  if (!gecisli) {
    Object.assign(S, B);
    d.iste();
    return;
  }
  const bas = { ...S };
  d.gecis(sure, (u) => {
    for (const a of Object.keys(B)) (S as Record<string, number>)[a] = lerp(bas[a], B[a], u);
    d.iste();
  });
}

// ---------- Çizim parçaları ----------

const hex = (c: string, a: number) => {
  // #rrggbb → rgba (a: 0..1). Paletten başka biçim gelirse olduğu gibi bırakır.
  if (/^#[0-9a-f]{6}$/i.test(c)) {
    const n = parseInt(c.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${kis(a, 0, 1)})`;
  }
  return c;
};
export const renkA = hex;

/** Matrisle bükülmüş kafes: M'nin sütunları taban vektörleri; [-n, n] aralığı. */
export function kafesCiz(d: Duzlem, M: Matris2, { n = 8, renk = d.R.soluk, opak = 0.22, kalin = 1 } = {}) {
  const { x } = d;
  x.lineWidth = kalin;
  x.strokeStyle = hex(renk, opak);
  x.beginPath();
  for (let i = -n; i <= n; i++) {
    // x = i doğrusu ve y = i doğrusu, M ile
    for (const yatay of [false, true]) {
      const p = (t: number) => (yatay ? [t, i] : [i, t]);
      const [a0, b0] = p(-n);
      const [a1, b1] = p(n);
      x.moveTo(d.px(M[0][0] * a0 + M[0][1] * b0), d.py(M[1][0] * a0 + M[1][1] * b0));
      x.lineTo(d.px(M[0][0] * a1 + M[0][1] * b1), d.py(M[1][0] * a1 + M[1][1] * b1));
    }
  }
  x.stroke();
}

export function eksenCiz(d: Duzlem, gorunum: [number, number, number, number], opak = 0.5) {
  const { x } = d;
  x.strokeStyle = hex(d.R.soluk, opak);
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(d.px(gorunum[0]), d.py(0));
  x.lineTo(d.px(gorunum[1]), d.py(0));
  x.moveTo(d.px(0), d.py(gorunum[2]));
  x.lineTo(d.px(0), d.py(gorunum[3]));
  x.stroke();
}

export function okCiz(d: Duzlem, ax: number, ay: number, bx: number, by: number, renk: string, { kalin = 2.6, opak = 1, kesikli = false } = {}) {
  const { x } = d;
  const [sx, sy, ex, ey] = [d.px(ax), d.py(ay), d.px(bx), d.py(by)];
  const bo = Math.hypot(ex - sx, ey - sy);
  if (bo < 1.5) return;
  const u = [(ex - sx) / bo, (ey - sy) / bo];
  const ucB = Math.min(11 + kalin * 1.2, bo * 0.5);
  x.strokeStyle = hex(renk, opak);
  x.fillStyle = hex(renk, opak);
  x.lineWidth = kalin;
  x.lineCap = 'round';
  x.setLineDash(kesikli ? [6, 5] : []);
  x.beginPath();
  x.moveTo(sx, sy);
  x.lineTo(ex - u[0] * ucB * 0.7, ey - u[1] * ucB * 0.7);
  x.stroke();
  x.setLineDash([]);
  if (kesikli) return;
  x.beginPath();
  x.moveTo(ex, ey);
  x.lineTo(ex - u[0] * ucB + -u[1] * ucB * 0.38, ey - u[1] * ucB + u[0] * ucB * 0.38);
  x.lineTo(ex - u[0] * ucB - -u[1] * ucB * 0.38, ey - u[1] * ucB - u[0] * ucB * 0.38);
  x.closePath();
  x.fill();
}

export function cizgiCiz(d: Duzlem, ax: number, ay: number, bx: number, by: number, renk: string, { kalin = 1.4, opak = 1, kesikli = false } = {}) {
  const { x } = d;
  x.strokeStyle = hex(renk, opak);
  x.lineWidth = kalin;
  x.setLineDash(kesikli ? [5, 5] : []);
  x.beginPath();
  x.moveTo(d.px(ax), d.py(ay));
  x.lineTo(d.px(bx), d.py(by));
  x.stroke();
  x.setLineDash([]);
}

export function cokgenCiz(d: Duzlem, pts: [number, number][], renk: string, { dolgu = 0.2, kenar = 0.9, kalin = 1.6 } = {}) {
  const { x } = d;
  x.beginPath();
  pts.forEach(([a, b], i) => (i ? x.lineTo(d.px(a), d.py(b)) : x.moveTo(d.px(a), d.py(b))));
  x.closePath();
  x.fillStyle = hex(renk, dolgu);
  x.fill();
  x.strokeStyle = hex(renk, kenar);
  x.lineWidth = kalin;
  x.stroke();
}

export function noktaCiz(d: Duzlem, wx: number, wy: number, renk: string, r = 5, halka = false) {
  const { x } = d;
  x.beginPath();
  x.arc(d.px(wx), d.py(wy), r, 0, Math.PI * 2);
  if (halka) {
    x.strokeStyle = renk;
    x.lineWidth = 1.8;
    x.stroke();
  } else {
    x.fillStyle = renk;
    x.fill();
  }
}

export function yaziCiz(d: Duzlem, metin: string, sx: number, sy: number, renk: string, { boyut = 14, hiza = 'left' as CanvasTextAlign, opak = 1, mono = true } = {}) {
  const { x } = d;
  x.font = `${boyut}px ${mono ? '"JetBrains Mono Variable", ui-monospace, monospace' : 'inherit'}`;
  x.textAlign = hiza;
  x.textBaseline = 'middle';
  x.fillStyle = hex(renk, opak);
  x.fillText(metin, sx, sy);
}

/** Dünya noktasının yanına etiket (ekranda biraz kaydırılmış). */
export function etiketCiz(d: Duzlem, metin: string, wx: number, wy: number, renk: string, { dx = 10, dy = -10, boyut = 15, opak = 1 } = {}) {
  yaziCiz(d, metin, d.px(wx) + dx, d.py(wy) + dy, renk, { boyut, opak });
}

/** Sayıyı kısa yaz: tam sayıysa tam, değilse en çok 2 basamak. Eksi işareti gerçek eksi. */
export const say = (v: number) => {
  const r = Math.round(v * 100) / 100;
  return (Object.is(r, -0) ? 0 : r).toString().replace('-', '−');
};
