// KONDANSATÖR ARACI (v0.34.0): kod okuma, RC zamanı, süzme ve ayırma. Biçim: components/elektronik/KondansatorAraci.astro.
// Sürekli hareket yok: yalnız bir değer değişince çizilir. Dinleyiciler öğelere bağlı, sayfa değişince onlarla gider.
import * as F from './kondansator-fizik.ts';
import { birimYaz, ondalik } from './direnc-fizik.ts';
import { hudYaz } from '../gorsel/hud';

const NS = 'http://www.w3.org/2000/svg';
const svg = (ad: string, oz: Record<string, string | number>, metin?: string) => {
  const e = document.createElementNS(NS, ad);
  for (const [k, v] of Object.entries(oz)) e.setAttribute(k, String(v));
  if (metin !== undefined) e.textContent = metin;
  return e;
};
/** "100n", "4,7µ", "220p", "1u" → farad */
export function kapasiteOku(s: string): number {
  const m = s.replace(/\s|F$/gi, '').replace(',', '.').match(/^(\d*\.?\d+)([pnuµm]?)$/i);
  if (!m) return NaN;
  const c = { p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, m: 1e-3, '': 1 }[m[2].toLowerCase() as 'p'] ?? 1;
  return Number(m[1]) * c;
}
const log = (min: number, max: number, v: number) => 10 ** (min + (max - min) * v);

export function kondansatorAraciKur(kok: HTMLElement): void {
  const q = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;

  /** Kaydırıcı → sayı, yazı, her değişimde çiz */
  function kaydirici(id: string, yaz: (v: number) => string, ciz: () => void) {
    const el = q<HTMLInputElement>(`[data-g="${id}"]`), o = q(`[data-o="${id}"]`);
    const guncelle = () => { o.textContent = yaz(Number(el.value)); };
    el.addEventListener('input', () => { guncelle(); ciz(); });
    guncelle();
    return () => Number(el.value);
  }
  const eksenler = (g: SVGGElement, w: number, h: number, sol: number, alt: number, ust: number, sag: number) => {
    g.append(svg('line', { x1: sol, y1: h - alt, x2: w - sag, y2: h - alt, stroke: '#7d8696' }), svg('line', { x1: sol, y1: ust, x2: sol, y2: h - alt, stroke: '#7d8696' }));
  };

  function kodKur() {
    const kod = q<HTMLInputElement>('[data-kod]'), deger = q<HTMLInputElement>('[data-deger]');
    function oku(kaynak?: HTMLInputElement) {
      const s = kod.value.trim(), k = F.kodOku(s);
      q('[data-kod-yazi]').textContent = s.replace(/^[0-2][A-Z]/i, '').replace(/[BCDFGJKMZ]$/i, '') || '—';
      q('[data-kod-alt]').textContent = k ? `${s.match(/^[0-2][A-Z]/i)?.[0] ?? ''}  ${s.match(/[BCDFGJKMZ]$/i)?.[0] ?? ''}`.trim() : '';
      if (!k) {
        q('[data-sonuc]').textContent = s ? 'Bu kodu okuyamadım.' : '';
        q('[data-not]').textContent = 'Üç basamak (104), 4n7, R47 ya da 2A104J gibi yaz.';
        hudYaz(kok, { c: '—', v: '—', t: '—' });
        return;
      }
      const anlat = F.kodAnlat(s);
      q('[data-sonuc]').textContent = anlat ?? `${F.kapasiteYaz(k.C)}`;
      q('[data-not]').textContent = k.not ?? '';
      hudYaz(kok, { c: F.kapasiteYaz(k.C), v: k.gerilim ? `${ondalik(k.gerilim, k.gerilim % 1 ? 1 : 0)} V` : '—', t: k.tolerans ?? '—' });
      if (kaynak !== deger) deger.value = F.kapasiteYaz(k.C).replace(/ F$/, '').replace(/ (.)F$/, '$1');
    }
    kod.addEventListener('input', () => oku(kod));
    deger.addEventListener('input', () => {
      const C = kapasiteOku(deger.value), y = Number.isFinite(C) ? F.kodYaz(C) : null;
      if (y) { kod.value = y; oku(deger); } else q('[data-sonuc]').textContent = 'Bu değere üç basamaklı kod yazamadım.';
    });
    kok.querySelectorAll<HTMLButtonElement>('[data-ornek]').forEach((b) => b.addEventListener('click', () => { kod.value = b.dataset.ornek!; oku(); }));
    oku();
  }

  function rcKur() {
    const W = 640, H = 280, sol = 56, alt = 34, ust = 16, sag = 16;
    const R = kaydirici('r', (v) => birimYaz(10 ** v, 'Ω'), ciz), C = kaydirici('c', (v) => F.kapasiteYaz(10 ** v), ciz), V = kaydirici('v', (v) => `${ondalik(v, 1)} V`, ciz);
    function ciz() {
      const r = 10 ** R(), c = 10 ** C(), v0 = V(), T = r * c, g = q<SVGGElement>('[data-cizim]');
      const X = (t: number) => sol + ((W - sol - sag) * t) / (6 * T), Y = (v: number) => ust + (H - alt - ust) * (1 - v / v0);
      g.replaceChildren();
      for (const k of [0, 0.25, 0.5, 0.75, 1]) g.append(svg('line', { x1: sol, x2: W - sag, y1: Y(v0 * k), y2: Y(v0 * k), class: 'ka-izgara' }));
      eksenler(g, W, H, sol, alt, ust, sag);
      const yol = (f: (t: number) => number) => Array.from({ length: 121 }, (_, i) => { const t = (6 * T * i) / 120; return `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(f(t)).toFixed(1)}`; }).join('');
      g.append(svg('path', { d: yol((t) => F.dolma(v0, t, T)), stroke: 'var(--r-x)', 'stroke-width': 3 }), svg('path', { d: yol((t) => F.bosalma(v0, t, T)), stroke: 'var(--r-z)', 'stroke-width': 3, 'stroke-dasharray': '6 5' }));
      for (const n of [1, 2, 3, 4, 5]) {
        g.append(svg('line', { x1: X(n * T), x2: X(n * T), y1: H - alt, y2: H - alt + 6, stroke: '#7d8696' }), svg('text', { x: X(n * T), y: H - 14, 'text-anchor': 'middle' }, `${n}τ`));
      }
      g.append(svg('circle', { cx: X(T), cy: Y(F.dolma(v0, T, T)), r: 5, fill: 'var(--r-x)' }), svg('text', { x: X(T) + 10, y: Y(F.dolma(v0, T, T)) + 16, class: 'ka-m' }, 'dolarken %63'));
      g.append(svg('text', { x: sol + 6, y: ust + 14, class: 'ka-m' }, `${ondalik(v0, 1)} V`), svg('text', { x: W - sag, y: H + 8, 'text-anchor': 'end' }, `zaman (τ = ${birimYaz(T, 's')})`));
      g.append(svg('text', { x: W - sag - 4, y: Y(v0) + 16, 'text-anchor': 'end', fill: 'var(--r-x)' }, 'dolma'), svg('text', { x: W - sag - 4, y: Y(0) - 8, 'text-anchor': 'end', fill: 'var(--r-z)' }, 'boşalma'));
      hudYaz(kok, { tau: birimYaz(T, 's'), t63: birimYaz(T, 's'), t95: birimYaz(3 * T, 's'), t99: birimYaz(5 * T, 's'), i0: birimYaz(v0 / r, 'A') });
      q('[data-sonuc]').textContent = `${birimYaz(r, 'Ω')} ile ${F.kapasiteYaz(c)}: τ = RC = ${birimYaz(T, 's')}. Bir τ sonunda gerilim kaynağın %63'üne ulaşıyor, beş τ sonunda %99'una.`;
    }
    ciz();
  }

  function suzmeKur() {
    const W = 640, H = 260, sol = 56, alt = 34, ust = 16, sag = 16;
    let tam = true;
    const I = kaydirici('i', (v) => birimYaz(10 ** v, 'A'), ciz), C = kaydirici('c', (v) => F.kapasiteYaz(10 ** v), ciz), f = kaydirici('f', (v) => `${v} Hz`, ciz);
    kok.querySelectorAll<HTMLButtonElement>('[data-tur]').forEach((b) => b.addEventListener('click', () => { tam = b.dataset.tur === 'tam'; kok.querySelectorAll<HTMLButtonElement>('[data-tur]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); ciz(); }));
    function ciz() {
      const i = 10 ** I(), c = 10 ** C(), fs = f(), fd = tam ? 2 * fs : fs, Vp = 12, dv = F.suzmeDalgasi(i, fs, c, tam), g = q<SVGGElement>('[data-cizim]');
      const Td = 1 / fd, gor = Math.min(dv, Vp * 0.9), Vmin = Vp - gor, yuzde = Math.min(100, (dv / Vp) * 100);
      const X = (t: number) => sol + ((W - sol - sag) * t) / (4 * Td), Ymax = Vp * 1.06, Y = (v: number) => ust + (H - alt - ust) * (1 - v / Ymax);
      g.replaceChildren();
      eksenler(g, W, H, sol, alt, ust, sag);
      // dogrultulmuş tepe: |sin|, süzülmüş: tepeden dogrusal düşüş (akım sabit), sonraki tepede yeniden doluyor
      const dog = Array.from({ length: 401 }, (_, k) => { const t = (4 * Td * k) / 400, ph = (t * fd) % 1; return [t, tam || ph < 0.5 ? Vp * Math.abs(Math.sin(Math.PI * ph * (tam ? 1 : 2))) : 0] as const; });
      g.append(svg('path', { d: dog.map(([t, v], k) => `${k ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), stroke: '#7d8696', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }));
      const pts: string[] = [], tepe = tam ? 0.5 : 0.25, tc = 0.08;
      for (let k = 0; k <= 400; k++) {
        const t = (4 * Td * k) / 400, ph = (t / Td) % 1, faz = (ph - (tepe - tc) + 1) % 1;
        const v = faz < tc ? Vmin + gor * (faz / tc) : Vp - gor * ((faz - tc) / (1 - tc));
        pts.push(`${k ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(Math.max(0, v)).toFixed(1)}`);
      }
      g.append(svg('path', { d: pts.join(''), stroke: 'var(--r-gradyan)', 'stroke-width': 3 }));
      g.append(svg('line', { x1: sol, x2: W - sag, y1: Y(Vp), y2: Y(Vp), class: 'ka-izgara' }), svg('text', { x: sol + 6, y: Y(Vp) - 6, class: 'ka-m' }, `tepe ${Vp} V`));
      g.append(svg('text', { x: W - sag, y: H - 14, 'text-anchor': 'end' }, 'zaman (dört dalga dönemi)'), svg('text', { x: W - sag - 4, y: Y(Vmin) + 16, 'text-anchor': 'end', fill: 'var(--r-gradyan)' }, `ΔV ≈ ${birimYaz(dv, 'V')}`));
      hudYaz(kok, { dv: birimYaz(dv, 'V'), fd: `${fd} Hz`, yuzde: `%${ondalik(yuzde, yuzde < 10 ? 1 : 0)}` });
      q('[data-sonuc]').textContent = `${birimYaz(i, 'A')} çeken yük ${F.kapasiteYaz(c)} üzerinden beslenirken iki tepe arasında kondansatör boşalıyor: ΔV = I/(f·C) = ${birimYaz(dv, 'V')}.${dv > Vp ? ' Bu değer tepeden büyük, yani kondansatör bu yükü taşıyamaz.' : ''}`;
    }
    ciz();
  }

  function ayirmaKur() {
    const W = 640, H = 300, sol = 56, alt = 34, ust = 16, sag = 16, f0 = 1e3, f1 = 1e9;
    const C = kaydirici('c', (v) => F.kapasiteYaz(10 ** v), ciz), Uz = kaydirici('uz', (v) => `${ondalik(v, 1)} mm`, ciz), E = kaydirici('esr', (v) => birimYaz(10 ** v, 'Ω'), ciz);
    const dI = kaydirici('di', (v) => birimYaz(v, 'A'), ciz), dT = kaydirici('dt', (v) => `${ondalik(v, 1)} ns`, ciz);
    function ciz() {
      const c = 10 ** C(), esl = Uz() * F.IZ_ENDUKTANS_NH_MM * 1e-9, esr = 10 ** E(), g = q<SVGGElement>('[data-cizim]');
      const X = (f: number) => sol + ((W - sol - sag) * Math.log10(f / f0)) / Math.log10(f1 / f0), zlo = 1e-2, zhi = 1e3, Y = (z: number) => ust + (H - alt - ust) * (1 - Math.log10(z / zlo) / Math.log10(zhi / zlo));
      g.replaceChildren();
      for (const z of [0.01, 0.1, 1, 10, 100, 1000]) { g.append(svg('line', { x1: sol, x2: W - sag, y1: Y(z), y2: Y(z), class: 'ka-izgara' }), svg('text', { x: sol - 6, y: Y(z) + 4, 'text-anchor': 'end' }, birimYaz(z, 'Ω'))); }
      for (const f of [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9]) g.append(svg('text', { x: X(f), y: H - 14, 'text-anchor': 'middle' }, birimYaz(f, 'Hz')));
      eksenler(g, W, H, sol, alt, ust, sag);
      const yol = (z: (f: number) => number) => Array.from({ length: 161 }, (_, k) => { const f = f0 * (f1 / f0) ** (k / 160); return `${k ? 'L' : 'M'}${X(f).toFixed(1)} ${Y(Math.min(zhi, Math.max(zlo, z(f)))).toFixed(1)}`; }).join('');
      g.append(svg('path', { d: yol((f) => 1 / (2 * Math.PI * f * c)), stroke: '#7d8696', 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }), svg('path', { d: yol((f) => 2 * Math.PI * f * esl), stroke: '#7d8696', 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }));
      g.append(svg('path', { d: yol((f) => F.empedans(f, c, esr, esl)), stroke: 'var(--r-sonuc)', 'stroke-width': 3 }));
      const fo = F.ozRezonans(c, esl);
      g.append(svg('circle', { cx: X(fo), cy: Y(Math.max(esr, zlo)), r: 5, fill: 'var(--r-sonuc)' }), svg('text', { x: X(fo) + 8, y: Y(Math.max(esr, zlo)) - 8, class: 'ka-m' }, 'öz rezonans'));
      g.append(svg('text', { x: sol + 8, y: ust + 14 }, '1/ωC: kondansatör gibi'), svg('text', { x: W - sag - 4, y: ust + 14, 'text-anchor': 'end' }, 'ωL: bobin gibi'));
      const dv = F.hatDususu(esl, dI(), dT() * 1e-9);
      hudYaz(kok, { esl: birimYaz(esl, 'H'), oz: birimYaz(fo, 'Hz'), zmin: birimYaz(esr, 'Ω'), dv: birimYaz(dv, 'V') });
      q('[data-sonuc]').textContent = `Öz rezonansın altında parça kondansatör, üstünde bobin gibi davranıyor. ${ondalik(Uz(), 1)} mm bacak ve iz yaklaşık ${birimYaz(esl, 'H')} ekliyor; ${birimYaz(dI(), 'A')} akım ${ondalik(dT(), 1)} ns'de sıçrarsa besleme hattında ${birimYaz(dv, 'V')} düşüyor.`;
    }
    ciz();
  }
  ({ kod: kodKur, rc: rcKur, suzme: suzmeKur, ayirma: ayirmaKur })[kok.dataset.mod as 'kod' | 'rc' | 'suzme' | 'ayirma']();
}
