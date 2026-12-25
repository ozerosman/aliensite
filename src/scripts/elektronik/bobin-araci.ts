// BOBİN ARACI (v0.34.1): doyma, akımı kesme, trafo. Biçim: components/elektronik/BobinAraci.astro. Hesap: bobin-fizik.ts.
// Sürekli hareket yok: yalnız bir değer değişince çizilir. Dinleyiciler öğelere bağlı, sayfa değişince onlarla gider.
import * as F from './bobin-fizik.ts';
import { birimYaz, ondalik } from './direnc-fizik.ts';
import { hudYaz } from '../gorsel/hud';

const NS = 'http://www.w3.org/2000/svg';
const svg = (ad: string, oz: Record<string, string | number>, metin?: string) => {
  const e = document.createElementNS(NS, ad);
  for (const [k, v] of Object.entries(oz)) e.setAttribute(k, String(v));
  if (metin !== undefined) e.textContent = metin;
  return e;
};
const PCT = (x: number) => `%${ondalik(x * 100, x < 0.1 ? 1 : 0)}`;

interface Seri { n: [number, number][]; renk: string; kesik?: boolean; kalin?: number; ad?: string }
interface Nokta { x: number; y: number; renk: string }
interface Panel {
  ox?: number; oy?: number; W: number; H: number; x: [number, number]; y: [number, number];
  xYaz: (v: number) => string; yYaz: (v: number) => string; xAd: string; baslik?: string;
  seriler: Seri[]; noktalar?: Nokta[]; yatay?: { y: number; ad: string }[]; dikey?: { x: number; ad: string }[];
}
/** Küçük bir çizgi grafiği: eksen, ızgara, seriler, noktalar */
function panelCiz(g: SVGGElement, p: Panel) {
  const ox = p.ox ?? 0, oy = p.oy ?? 0, sol = 58, alt = 30, ust = p.baslik ? 22 : 10, sag = 12;
  const X = (v: number) => ox + sol + ((v - p.x[0]) / (p.x[1] - p.x[0] || 1)) * (p.W - sol - sag);
  const Y = (v: number) => oy + p.H - alt - Math.min(1.5, Math.max(-0.5, (v - p.y[0]) / (p.y[1] - p.y[0] || 1))) * (p.H - alt - ust);
  for (const k of [0, 0.5, 1]) {
    const v = p.y[0] + (p.y[1] - p.y[0]) * k;
    g.append(svg('line', { x1: ox + sol, x2: ox + p.W - sag, y1: Y(v), y2: Y(v), class: 'ba-izgara' }), svg('text', { x: ox + sol - 5, y: Y(v) + 4, 'text-anchor': 'end' }, p.yYaz(v)));
  }
  g.append(svg('line', { x1: ox + sol, y1: oy + p.H - alt, x2: ox + p.W - sag, y2: oy + p.H - alt, stroke: '#7d8696' }), svg('line', { x1: ox + sol, y1: oy + ust, x2: ox + sol, y2: oy + p.H - alt, stroke: '#7d8696' }));
  for (const k of [0, 0.5, 1]) g.append(svg('text', { x: X(p.x[0] + (p.x[1] - p.x[0]) * k), y: oy + p.H - alt + 14, 'text-anchor': k === 0 ? 'start' : k === 1 ? 'end' : 'middle' }, p.xYaz(p.x[0] + (p.x[1] - p.x[0]) * k)));
  g.append(svg('text', { x: ox + p.W - sag, y: oy + p.H - 4, 'text-anchor': 'end' }, p.xAd));
  if (p.baslik) g.append(svg('text', { x: ox + sol, y: oy + 13, class: 'ba-m' }, p.baslik));
  for (const y of p.yatay ?? []) g.append(svg('line', { x1: ox + sol, x2: ox + p.W - sag, y1: Y(y.y), y2: Y(y.y), stroke: '#7d8696', 'stroke-dasharray': '2 4' }), svg('text', { x: ox + p.W - sag - 3, y: Y(y.y) - 4, 'text-anchor': 'end' }, y.ad));
  for (const d of p.dikey ?? []) g.append(svg('line', { x1: X(d.x), x2: X(d.x), y1: oy + ust, y2: oy + p.H - alt, stroke: 'var(--r-sinir)', 'stroke-dasharray': '3 4' }), svg('text', { x: X(d.x) - 4, y: oy + ust + 12, 'text-anchor': 'end' }, d.ad));
  for (const s of p.seriler) {
    const d = s.n.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('');
    g.append(svg('path', { d, stroke: s.renk, 'stroke-width': s.kalin ?? 2.4, ...(s.kesik ? { 'stroke-dasharray': '5 4' } : {}) }));
  }
  let ay = oy + ust + (p.baslik ? 16 : 6);
  for (const s of p.seriler) if (s.ad) { g.append(svg('text', { x: ox + p.W - sag - 4, y: ay, 'text-anchor': 'end', fill: s.renk }, s.ad)); ay += 13; }
  for (const n of p.noktalar ?? []) g.append(svg('circle', { cx: X(n.x), cy: Y(n.y), r: 5, fill: n.renk }));
}
const orn = (n: number, a: number, b: number, f: (x: number) => number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return [x, f(x)]; });

export function bobinAraciKur(kok: HTMLElement): void {
  const q = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  function kaydirici(id: string, yaz: (v: number) => string, ciz: () => void) {
    const el = q<HTMLInputElement>(`[data-g="${id}"]`), o = q(`[data-o="${id}"]`);
    const guncelle = () => { o.textContent = yaz(Number(el.value)); };
    el.addEventListener('input', () => { guncelle(); ciz(); });
    guncelle();
    return () => Number(el.value);
  }
  const R = { b: 'var(--r-rotasyonel)', i: 'var(--r-aki)', s: 'var(--r-sonuc)', x: 'var(--r-x)', z: 'var(--r-z)', sec: 'var(--r-secili)' };

  // ---------------------------------------------------------------- Doyma
  function doymaKur() {
    const CEK: Record<string, () => F.Cekirdek> = { hava: F.havaCekirdek, toroid: F.toroidCekirdek, smd: F.smdCekirdek, cubuk: () => F.cubukCekirdek(true), trafo: F.trafoCekirdek };
    let ad = 'toroid';
    const Iref = (c: F.Cekirdek) => (Number.isFinite(c.Isat) ? c.Isat : 2);
    const x = kaydirici('x', (v) => { const c = CEK[ad](); return birimYaz(v * Iref(c), 'A'); }, ciz);
    const Vg = kaydirici('v', (v) => birimYaz(10 ** v, 'V'), ciz);
    kok.querySelectorAll<HTMLButtonElement>('[data-cekirdek]').forEach((b) => b.addEventListener('click', () => {
      ad = b.dataset.cekirdek!;
      kok.querySelectorAll<HTMLButtonElement>('[data-cekirdek]').forEach((e) => e.setAttribute('aria-pressed', String(e === b)));
      q<HTMLInputElement>('[data-g="x"]').dispatchEvent(new Event('input'));
    }));
    function ciz() {
      const c = CEK[ad](), lin = !Number.isFinite(c.Isat), ir = Iref(c), xx = x(), i = xx * ir, V = 10 ** Vg();
      // B–H: yatay H/Hs (= i/Isat), düşey B/Bs. Hava çekirdekte düz çizgi (Bs yok): B/B(4 Isat_ref)
      const B = (u: number) => (lin ? u / 4 : Math.tanh(u)), Ld = (u: number) => (lin ? 1 : 1 / Math.cosh(u) ** 2), Lk = (u: number) => (u < 1e-9 ? 1 : lin ? 1 : Math.tanh(u) / u);
      const bh = q<SVGGElement>('[data-bh]'), li = q<SVGGElement>('[data-li]'), it = q<SVGGElement>('[data-it]');
      for (const g of [bh, li, it]) g.replaceChildren();
      const egim = lin ? 0.25 : 1 / Math.cosh(xx) ** 2, y0 = B(xx), tx0 = Math.max(0, xx - 0.9), tx1 = Math.min(4, xx + 0.9);
      panelCiz(bh, { W: 320, H: 250, x: [0, 4], y: [0, 1], xYaz: (v) => ondalik(v, 0), yYaz: (v) => ondalik(v, 1), xAd: lin ? 'H ∝ i (i / 2 A)' : 'H / Hs', baslik: lin ? 'B / B(en çok)' : 'B / Bs',
        seriler: [{ n: orn(80, 0, 4, (u) => Math.min(1.4, lin ? u / 4 : u)), renk: '#7d8696', kesik: true, kalin: 1.4 }, { n: orn(80, 0, 4, B), renk: R.b },
          { n: [[tx0, y0 + egim * (tx0 - xx)], [tx1, y0 + egim * (tx1 - xx)]], renk: R.sec, kalin: 2.2, ad: 'teğet: eğim ∝ L' }], noktalar: [{ x: xx, y: y0, renk: R.b }] });
      panelCiz(li, { W: 320, H: 250, x: [0, 4], y: [0, 1], xYaz: (v) => ondalik(v, 0), yYaz: (v) => ondalik(v, 1), xAd: lin ? 'i / 2 A' : 'i / Isat', baslik: 'L / L₀',
        seriler: [{ n: orn(80, 0, 4, Ld), renk: R.s, ad: 'dλ/di (V = L di/dt)' }, { n: orn(80, 0, 4, Lk), renk: R.s, kesik: true, kalin: 1.5, ad: 'λ / i' }], noktalar: [{ x: xx, y: Ld(xx), renk: R.s }] });
      const tsat = F.doymaSuresi(c, V), Tg = lin ? (c.L0 * ir * 1.4) / V : 1.4 * tsat, iGor = (t: number) => F.sabitGerilimAkim(c, V, t);
      panelCiz(it, { W: 640, H: 230, x: [0, Tg], y: [0, 4 * ir], xYaz: (v) => birimYaz(v, 's'), yYaz: (v) => birimYaz(v, 'A'), xAd: `zaman, sabit V = ${birimYaz(V, 'V')}`, baslik: 'akım i(t)',
        seriler: [{ n: orn(120, 0, Tg, (t) => (V * t) / c.L0), renk: '#7d8696', kesik: true, kalin: 1.4, ad: 'doymasaydı (V t / L₀)' }, { n: orn(160, 0, Tg * 0.9995, (t) => Math.min(iGor(t), 6 * ir)), renk: R.i, ad: 'çekirdek doyunca' }],
        dikey: lin ? [] : [{ x: tsat, ad: 'λ = λs' }], yatay: lin ? [] : [{ y: c.Isat, ad: 'Isat' }] });
      const E = F.enerji(c, i), Ed = 0.5 * c.L0 * i * i, L = F.Ld(c, i);
      hudYaz(kok, { i: birimYaz(i, 'A'), h: lin ? '—' : ondalik(xx, 2), b: lin ? '—' : ondalik(Math.tanh(xx), 2), l: F.henryYaz(L), oran: PCT(L / c.L0), e: birimYaz(E, 'J'), edog: birimYaz(Ed, 'J'), tsat: lin ? 'yok' : birimYaz(tsat, 's') });
      q('[data-sonuc]').textContent = lin
        ? 'Hava çekirdekte B, i ile düz orantılı; L hiç düşmüyor. Aynı gerilim akımı hep aynı hızla artırıyor.'
        : `Akım Isat'ın ${ondalik(xx, 1)} katında: B, Bs'nin ${PCT(Math.tanh(xx))}'ine geldi, L ise ilk değerinin ${PCT(L / c.L0)}'sine düştü. Teğetin eğimi ${PCT(egim)}'e indi: eğri düzleştikçe aynı akım artışı daha az akı ekliyor. Depolanan enerji doğrusal tahminin ${PCT(E / Math.max(Ed, 1e-30))}'i.`;
    }
    ciz();
  }

  // ---------------------------------------------------------------- Kesme
  function kesmeKur() {
    const Lg = kaydirici('l', (v) => F.henryYaz(10 ** v), ciz), Rg = kaydirici('r', (v) => birimYaz(10 ** v, 'Ω'), ciz), Cg = kaydirici('c', (v) => birimYaz(10 ** v, 'F'), ciz);
    function ciz() {
      const a: F.KesmeAyar = { L: 10 ** Lg(), R: 10 ** Rg(), Vs: 12, Cp: 10 ** Cg(), Vf: 0.7, Rd: 0.1 };
      const I0 = F.kararliAkim(a), T = F.kesmePeriyodu(a), tepe = F.kesmeTepesi(a), ds = F.diyotSonum(a);
      const k = F.kesmeKorumasiz(a, 1.5 * T, 400), d = F.kesmeDiyotlu(a, 1.3 * ds, 400), g = q<SVGGElement>('[data-cizim]');
      g.replaceChildren();
      const ortak = { W: 316, H: 205 };
      const vmax = Math.max(tepe * 1.05, 1), imax = I0 * 1.1;
      panelCiz(g, { ...ortak, x: [0, 1.5 * T], y: [Math.min(0, k.v.reduce((m, x) => Math.min(m, x), 0)) * 1.05, vmax], xYaz: (v) => birimYaz(v, 's'), yYaz: (v) => birimYaz(v, 'V'), xAd: 'zaman', baslik: 'Koruma yok: düğüm gerilimi',
        seriler: [{ n: k.t.map((t, j) => [t, k.v[j]] as [number, number]), renk: R.s }], yatay: [{ y: a.Vs, ad: 'Vs = 12 V' }], noktalar: [{ x: k.t[k.v.indexOf(k.tepe)], y: k.tepe, renk: R.s }] });
      panelCiz(g, { ...ortak, ox: 324, x: [0, 1.5 * T], y: [-imax, imax], xYaz: (v) => birimYaz(v, 's'), yYaz: (v) => birimYaz(v, 'A'), xAd: 'zaman', baslik: 'Koruma yok: bobin akımı',
        seriler: [{ n: k.t.map((t, j) => [t, k.i[j]] as [number, number]), renk: R.i }] });
      const dv = Math.max(a.Vs + a.Vf + a.Rd * I0, 1) * 1.15;
      panelCiz(g, { ...ortak, oy: 220, x: [0, 1.3 * ds], y: [0, dv], xYaz: (v) => birimYaz(v, 's'), yYaz: (v) => birimYaz(v, 'V'), xAd: 'zaman', baslik: 'Koruma diyotu: düğüm gerilimi',
        seriler: [{ n: d.t.map((t, j) => [t, d.v[j]] as [number, number]), renk: R.s }], yatay: [{ y: a.Vs, ad: 'Vs = 12 V' }] });
      panelCiz(g, { ...ortak, ox: 324, oy: 220, x: [0, 1.3 * ds], y: [-imax, imax], xYaz: (v) => birimYaz(v, 's'), yYaz: (v) => birimYaz(v, 'A'), xAd: 'zaman', baslik: 'Koruma diyotu: bobin akımı',
        seriler: [{ n: d.t.map((t, j) => [t, d.i[j]] as [number, number]), renk: R.i }] });
      hudYaz(kok, { i0: birimYaz(I0, 'A'), e0: birimYaz(0.5 * a.L * I0 * I0, 'J'), tepe: birimYaz(tepe, 'V'), dtepe: birimYaz(d.tepe, 'V'), kat: `${ondalik(tepe / d.tepe, 0)} kat`, dsure: birimYaz(ds, 's') });
      q('[data-sonuc]').textContent = `Akım ${birimYaz(I0, 'A')} iken anahtar açılınca bobin akımı sürdürmek ister: V = L·di/dt, akım birden değişemez, o yüzden gerilim akımı taşıyacak yolu kendi bulur. Yol yoksa Cp'yi şarj edip düğümü ${birimYaz(tepe, 'V')}'a çıkarır (gerçekte anahtar önce ark yapar ya da yarı iletken delinir). Diyot varsa akım diyottan döner, düğüm ${birimYaz(d.tepe, 'V')}'ta kalır ve enerji ${birimYaz(ds, 's')} içinde sargı direncinde ve diyotta ısıya dönüşür.`;
    }
    ciz();
  }

  // ---------------------------------------------------------------- Trafo
  function trafoKur() {
    const c = F.trafoCekirdek(), N1 = F.ORNEK.trafo.N1, f = F.ORNEK.trafo.f;
    const N2 = kaydirici('n2', (v) => `${v}`, ciz), Y = kaydirici('yuk', (v) => `${ondalik(v, 0)} Ω`, ciz), V1 = kaydirici('v1', (v) => `${ondalik(v, 0)} V`, ciz), Dc = kaydirici('dc', (v) => `%${v} Isat`, ciz);
    function ciz() {
      const p: F.TrafoAyar = { c, N1, N2: N2(), V1: V1(), f, Rload: Y(), Idc: (Dc() / 100) * c.Isat };
      const n = 400, T = 2 / f, g = q<SVGGElement>('[data-cizim]'), S = Array.from({ length: n + 1 }, (_, k) => F.trafoDurum(p, (T * k) / n));
      g.replaceChildren();
      const seri = (h: (d: F.TrafoDurum) => number) => S.map((d, k) => [(T * k) / n, h(d)] as [number, number]);
      let P1 = 0, P2 = 0, i1 = 0, i2 = 0, im = 0, bm = 0, v2 = 0;
      for (let k = 0; k < n; k++) { const d = S[k]; P1 += d.v1 * d.i1; P2 += d.v2 * d.i2; i1 = Math.max(i1, Math.abs(d.i1)); i2 = Math.max(i2, Math.abs(d.i2)); im = Math.max(im, Math.abs(d.im)); bm = Math.max(bm, Math.abs(d.b)); v2 = Math.max(v2, Math.abs(d.v2)); }
      const W = 640, H = 138, vm = Math.max(p.V1, v2) * 1.1, am = Math.max(i1, p.N2 / N1 * i2, im, 1e-6) * 1.1;
      panelCiz(g, { W, H, x: [0, T], y: [-vm, vm], xYaz: (v) => `${ondalik(v * 1000, 0)} ms`, yYaz: (v) => birimYaz(v, 'V'), xAd: 'iki şebeke periyodu', baslik: 'Gerilimler', seriler: [{ n: seri((d) => d.v1), renk: R.i, ad: 'v₁ (birincil)' }, { n: seri((d) => d.v2), renk: R.s, ad: 'v₂ = (N₂/N₁) v₁' }] });
      panelCiz(g, { W, H, oy: 141, x: [0, T], y: [-am, am], xYaz: (v) => `${ondalik(v * 1000, 0)} ms`, yYaz: (v) => birimYaz(v, 'A'), xAd: 'iki şebeke periyodu', baslik: 'Akımlar',
        seriler: [{ n: seri((d) => d.i1), renk: R.i, ad: 'i₁ = i_m + (N₂/N₁) i₂' }, { n: seri((d) => (p.N2 / N1) * d.i2), renk: R.s, kesik: true, ad: '(N₂/N₁) i₂' }, { n: seri((d) => d.im), renk: R.b, kesik: true, kalin: 1.6, ad: 'mıknatıslanma i_m' }] });
      panelCiz(g, { W, H, oy: 282, x: [0, T], y: [-1, 1], xYaz: (v) => `${ondalik(v * 1000, 0)} ms`, yYaz: (v) => ondalik(v, 1), xAd: 'iki şebeke periyodu', baslik: 'Ortak akı λ / λs (her iki sargıda aynı)',
        seriler: [{ n: seri((d) => d.lam / c.lamS), renk: R.b }], yatay: [{ y: 1, ad: 'doyma' }, { y: -1, ad: '' }] });
      const bs = F.trafoDoymaGerilimi(p);
      hudYaz(kok, { oran: `${N1} : ${p.N2}`, v2: birimYaz(v2, 'V'), i1: birimYaz(i1, 'A'), i2: birimYaz(i2, 'A'), p1: birimYaz(P1 / n, 'W'), p2: birimYaz(P2 / n, 'W'), bm: PCT(bm), im: birimYaz(im, 'A'), dsat: birimYaz(bs, 'V') });
      q('[data-sonuc]').textContent = bm > 0.8
        ? `Akı λs'in ${PCT(bm)}'ine çıkıyor: çekirdek doyuyor, mıknatıslanma akımı sivri darbelere dönüşüyor. Gerilim dalgası aynı kalsa da birincil akım artık sinüs değil.`
        : `Oran N₂/N₁ = ${ondalik(p.N2 / N1, 2)}: ikincil tepe gerilimi ${birimYaz(v2, 'V')}. Yük akımı ikincile ${birimYaz(i2, 'A')}, birincile (N₂/N₁) katı kadar yansıyor; iki yanda ortalama güç ${birimYaz(P2 / n, 'W')}, aynı.`;
    }
    ciz();
  }
  ({ doyma: doymaKur, kesme: kesmeKur, trafo: trafoKur })[kok.dataset.mod as 'doyma' | 'kesme' | 'trafo']();
}
