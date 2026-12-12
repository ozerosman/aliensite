// Kütüphane kaydının kontrol aracı: parametreler → formül değeri, sayısal integral, grafik.
// Hesap kutuphane.ts'te (saf); burada sadece arayüz ve 2B çizim var (Three.js yok).
import katex from 'katex';
import { tuvalHazirla, renkler, Eksen } from '../sim/grafik';
import { kontrolDerle, type KVeri, type Kontrol } from './kutuphane';

const tex = (s: string) => katex.renderToString(s, { throwOnError: false });
function sayi(x: number, b = 10): string {
  if (!Number.isFinite(x)) return '\\text{—}';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e6 || a < 1e-4) {
    const [m, e] = x.toExponential(b - 1).split('e');
    return `${m.replace(/\.?0+$/, '')}\\times 10^{${+e}}`;
  }
  const s = x.toPrecision(b);
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}

export function kur(kok: HTMLElement, veri: KVeri) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s);
  const sonucEl = $('[data-sonuc]')!;
  const tuval = $<HTMLCanvasElement>('[data-grafik]')!;
  const varyantSec = $<HTMLSelectElement>('[data-varyant]');
  const formuller = kok.nextElementSibling;
  const p: Record<string, number> = Object.fromEntries(veri.parametreler.map((x) => [x.ad, x.deger]));
  let kontrol: Kontrol | null = null;
  let varyant = 0;

  function derle() {
    const r = kontrolDerle(veri, varyant);
    kontrol = r.kontrol ?? null;
    if (!kontrol) sonucEl.innerHTML = `<pre class="uyari">${r.hatalar.join('\n')}</pre>`;
    formuller?.querySelectorAll<HTMLElement>('[data-formul]').forEach((f) => (f.hidden = +f.dataset.formul! !== varyant));
  }

  function hesapla() {
    if (!kontrol) return;
    const s = kontrol.hesapla(p);
    const fark = s.sayisal - s.formul;
    const goreli = Math.abs(fark) / Math.max(Math.abs(s.formul), 1e-300);
    const satir = (x: string) => `<div class="satir">${tex(x)}</div>`;
    const tutuyor = Math.abs(fark) <= 1e-7 * Math.max(1, Math.abs(s.formul));
    sonucEl.innerHTML =
      satir(`\\text{formül: } ${sayi(s.formul)}`) +
      satir(`\\text{sayısal integral: } ${sayi(s.sayisal)}`) +
      satir(`\\text{fark: } ${sayi(fark, 3)}${s.formul !== 0 ? `\\quad(${sayi(goreli, 2)}\\text{ oranında})` : ''}`) +
      (tutuyor
        ? `<span class="tutuyor">Formül ve sayısal integral tutuyor.</span>`
        : `<span class="uyari">Fark beklenenden büyük: sayısal integral bu parametrede zorlanıyor olabilir.</span>`);
    ciz(s.alt, s.ust);
  }

  function ciz(a: number, b: number) {
    const x = tuval.getContext('2d');
    if (!x || !tuval.clientWidth || !kontrol) return;
    const [w, h] = tuvalHazirla(tuval, x);
    const R = renkler(kok);
    const [x0, x1] = kontrol.cizimAraligi(p);
    const N = 400;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = x0 + ((x1 - x0) * i) / N;
      const y = kontrol.f(t, p);
      xs.push(t);
      ys.push(Number.isFinite(y) ? y : NaN);
    }
    const iyi = ys.filter(Number.isFinite);
    let lo = Math.min(0, ...iyi);
    let hi = Math.max(0, ...iyi);
    // Çok büyük uç değerler grafiği ezmesin: üst %2'yi kırp
    const sirali = [...iyi].sort((u, v) => u - v);
    if (sirali.length > 20) {
      hi = Math.max(0, sirali[Math.floor(sirali.length * 0.985)] * 1.1);
      lo = Math.min(0, sirali[Math.floor(sirali.length * 0.015)] * 1.1);
    }
    if (hi - lo < 1e-12) hi = lo + 1;
    const e = new Eksen({ x: [x0, x1], y: [lo, hi + (hi - lo) * 0.08], bosluk: [12, 10, 22, 40] }).boyut(w, h);
    e.ciz(x, R, { xAd: kontrol.degisken });
    const ia = Math.max(Math.min(a, b), x0);
    const ib = Math.min(Math.max(a, b), x1);
    const yk = (y: number) => e.py(Math.max(lo, Math.min(hi + (hi - lo) * 0.08, y)));
    // Boyalı alan: pozitif kısım vurgu, negatif kısım sıcak
    for (const [isaret, renk] of [
      [1, R.vurgu],
      [-1, R.sicak],
    ] as const) {
      x.beginPath();
      x.moveTo(e.px(ia), e.py(0));
      for (let i = 0; i <= N; i++) {
        const t = xs[i];
        if (t < ia || t > ib) continue;
        const y = Number.isFinite(ys[i]) ? ys[i] : 0;
        x.lineTo(e.px(t), yk(isaret > 0 ? Math.max(0, y) : Math.min(0, y)));
      }
      x.lineTo(e.px(ib), e.py(0));
      x.closePath();
      x.fillStyle = renk;
      x.globalAlpha = 0.28;
      x.fill();
    }
    x.globalAlpha = 1;
    x.strokeStyle = R.vurgu;
    x.lineWidth = 1.8;
    x.beginPath();
    let basla = true;
    xs.forEach((t, i) => {
      if (!Number.isFinite(ys[i])) {
        basla = true;
        return;
      }
      if (basla) x.moveTo(e.px(t), yk(ys[i]));
      else x.lineTo(e.px(t), yk(ys[i]));
      basla = false;
    });
    x.stroke();
    x.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    x.fillStyle = R.soluk;
    x.textAlign = 'left';
    const notlar = [!Number.isFinite(a) ? '← −∞\'a uzanıyor' : '', !Number.isFinite(b) ? '+∞\'a uzanıyor →' : ''].filter(Boolean).join('   ');
    if (notlar) x.fillText(notlar, e.sol + 4, 11);
  }

  // Kaydırıcı ve sayı kutusu birbirini izler
  for (const par of veri.parametreler) {
    const kay = $<HTMLInputElement>(`[data-param="${par.ad}"]`)!;
    const kutu = $<HTMLInputElement>(`[data-param-sayi="${par.ad}"]`)!;
    kay.addEventListener('input', () => {
      p[par.ad] = +kay.value;
      kutu.value = String(+(+kay.value).toFixed(4));
      hesapla();
    });
    kutu.addEventListener('input', () => {
      const v = +kutu.value;
      if (kutu.value === '' || !Number.isFinite(v)) return;
      p[par.ad] = v;
      kay.value = String(v);
      hesapla();
    });
  }
  varyantSec?.addEventListener('change', () => {
    varyant = +varyantSec.value;
    derle();
    hesapla();
  });
  new ResizeObserver(() => hesapla()).observe(tuval);
  derle();
  hesapla();
}
