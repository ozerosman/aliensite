// SAHNE: Foton ömrü ve gevşeme salınımları (v0.16.1 · Araç 2). Boyutsuz hız denklemleri: s = t / τ_u, K = τ_u / t_c, r = P / P_th,
//   dm/ds = r − m (1 + n),   dn/ds = K (m − 1) n,    m = M_u / M_u(eşik),  n = foton sayısı (ölçekli).
// Kararlı hâl m = 1, n = r − 1. Küçük salınımda ω_ro = √[(r − 1) K] / τ_u ve sönüm γ_ro = r / (2 τ_u); τ_u ≫ t_c (K ≫ 1) şartıyla.
import { kabukKur, type SahneKodu } from './kabuk';
import { dikdortgen, yazi, cizgi, daire, rozet, kis } from './cizim';
import { gevsemeAdim } from './fizik';
import { trSayi, zamanYaz, bilimsel } from './bicim';

const S = { s: 0, m: 0, n: 1e-3, iz: [] as { s: number; m: number; n: number }[] };
const SIF = 1e-3;

const tauU = (o: { tauU?: number; A?: number }) => o.tauU ?? (o.A ? 1 / o.A : 1e-6);

function bastan() {
  S.s = 0;
  S.m = 0;
  S.n = SIF;
  S.iz = [];
}

function pencere(r: number, K: number) {
  const w = Math.sqrt(Math.max(r - 1, 0.05) * K);
  const donem = (2 * Math.PI) / w;
  return Math.min(8 / r, 40 * donem, 12);
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Kovuk', nokta: 'kisit', satirlar: [{ ad: 'τ_u', id: 'tu' }, { ad: 't_c = τ_u / K', id: 'tc' }] },
    { baslik: 'Salınım', nokta: 'sonuc', satirlar: [{ ad: 'frekans f_ro', id: 'f', sonuc: true }, { ad: 'sönüm süresi 1/γ_ro', id: 'g' }] },
    { baslik: 'Koşul', nokta: 'gradyan', satirlar: [{ ad: 'K = τ_u / t_c', id: 'K' }, { ad: 'τ_u ≫ t_c', id: 'kos' }] },
  ],
  dongu(k) {
    return pencere(k.deger('r'), k.deger('K')) * tauU(k.on);
  },
  onAyar(k) {
    k.ayarla('r', 3);
    k.ayarla('K', 300);
    bastan();
  },
  girdi(k) {
    const r = k.deger('r');
    const K = k.deger('K');
    const tu = tauU(k.on);
    const w = Math.sqrt(Math.max(r - 1, 0) * K) / tu;
    k.formul(
      `\\dfrac{d\\varphi}{dt} = K_{ph}(M_u - M_l)\\varphi - \\dfrac{\\varphi}{\\parca{tc}{kisit}{t_c}}, \\quad \\dfrac{dM_u}{dt} = P_u - K_{ph} M_u \\varphi - \\dfrac{M_u}{\\parca{tu}{kisit}{\\tau_u}}, \\quad \\omega_{ro} \\approx \\sqrt{\\dfrac{P/P_{th} - 1}{\\tau_u\\, t_c}}`,
    );
    k.hud({
      tu: zamanYaz(tu) + (k.on.tauU || k.on.A ? '' : ' (varsayım)'),
      tc: zamanYaz(tu / K),
      f: w > 0 ? `${bilimsel(w / (2 * Math.PI))} Hz` : '—',
      g: zamanYaz((2 * tu) / r),
      K: trSayi(K, 3),
      kos: K >= 10 ? 'sağlanıyor' : 'bozuk: salınım yok',
    });
    bastan();
  },
  ilerle(dt, k) {
    const r = k.deger('r');
    const K = k.deger('K');
    const tu = tauU(k.on);
    const W = pencere(r, K);
    let hedef = S.s + dt / tu;
    const ds = 0.8 / (K * Math.max(r, 1));
    let adim = 0;
    while (S.s < hedef && adim < 20000) {
      const h = Math.min(ds, hedef - S.s);
      gevsemeAdim(S, r, K, h);
      S.s += h;
      adim++;
      if (adim % Math.max(1, Math.round(W / ds / 700)) === 0 || S.iz.length === 0) S.iz.push({ s: S.s, m: S.m, n: S.n });
    }
    if (adim >= 20000) S.s = hedef;
    k.saat(S.s * tu);
    if (S.s > W) bastan();
  },
  ciz({ x, W, H, C, R }, k) {
    const r = k.deger('r');
    const K = k.deger('K');
    const vur = k.vurgu;
    const Sm = pencere(r, K);
    const bx = 56;
    const bw = W - bx - 26;
    const ay = 36;
    const ah = H * 0.44;
    const nTep = Math.max(r - 1, 0.1) * 1;
    const nMax = Math.max(nTep * 1.2, ...S.iz.map((d) => d.n), 0.5);
    // üst: foton sayısı n(s)
    dikdortgen(x, bx, ay, bw, ah, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.6 });
    const X = (v: number) => bx + (v / Sm) * bw;
    const Yn = (v: number) => ay + ah - (kis(v, 0, nMax) / nMax) * ah;
    cizgi(x, bx, Yn(r - 1), bx + bw, Yn(r - 1), C.kisit, { kesikli: true, opak: 0.8 });
    yazi(x, 'kararlı hâl n = P/P_th − 1', bx + bw - 6, Yn(r - 1) - 9, C.kisit, { boyut: 10, hiza: 'right' });
    const iz = (f: (d: { s: number; m: number; n: number }) => number, renk: string, kalin: number) => {
      x.strokeStyle = renk;
      x.lineWidth = kalin;
      x.beginPath();
      S.iz.forEach((d, i) => (i ? x.lineTo(X(d.s), f(d)) : x.moveTo(X(d.s), f(d))));
      x.stroke();
    };
    iz((d) => Yn(d.n), vur === 'tc' ? C.sonuc : C.secili, 2);
    yazi(x, 'foton sayısı n (ışık)', bx + 8, ay + 12, C.secili, { boyut: 10 });
    // zarf e^{-γ s}: (r−1) civarında
    const gam = r / 2;
    x.strokeStyle = C.sonuc;
    x.globalAlpha = 0.5;
    x.setLineDash([4, 4]);
    x.beginPath();
    for (let i = 0; i <= 80; i++) {
      const s = (i / 80) * Sm;
      const yv = Yn(Math.min(nMax, r - 1 + (nMax - (r - 1)) * Math.exp(-gam * s)));
      i ? x.lineTo(X(s), yv) : x.moveTo(X(s), yv);
    }
    x.stroke();
    x.setLineDash([]);
    x.globalAlpha = 1;
    // alt: tersleme m(s)
    const by = ay + ah + 34;
    const bh = H - by - 34;
    dikdortgen(x, bx, by, bw, bh, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.6 });
    const mMax = Math.max(1.2, ...S.iz.map((d) => d.m)) * 1.05;
    const Ym = (v: number) => by + bh - (kis(v, 0, mMax) / mMax) * bh;
    cizgi(x, bx, Ym(1), bx + bw, Ym(1), C.kisit, { kesikli: true, opak: 0.8 });
    yazi(x, 'eşikteki tersleme', bx + bw - 6, Ym(1) - 9, C.kisit, { boyut: 10, hiza: 'right' });
    iz((d) => Ym(d.m), vur === 'tu' ? C.sonuc : C.gradyan, 2);
    yazi(x, 'üst düzey nüfusu M_u (tersleme)', bx + 8, by + 12, C.gradyan, { boyut: 10 });
    daire(x, X(S.s), Yn(S.n), 4.5, { dolgu: C.secili });
    daire(x, X(S.s), Ym(S.m), 4.5, { dolgu: C.gradyan });
    yazi(x, 'zaman  s = t / τ_u →', bx, by + bh + 14, R.soluk, { boyut: 10 });
    rozet(x, K >= 10 ? 'τ_u ≫ t_c: salınım var' : 'τ_u ≈ t_c: salınım yok', W - 8, 16, K >= 10 ? C.sonuc : C.gradyan, R.zemin, { hiza: 'right' });
  },
  bicim(ad, v) {
    return ad === 'r' ? `${trSayi(v, 3)}× eşik` : trSayi(v, 3);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
