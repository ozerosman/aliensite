// Karmaşık düzlem aracının arayüzü. Hesap karmasikDuzlem.ts'te (saf); burada DOM ve çizim.
//
// Çizim isteğe bağlı (iste → bir sonraki kare). Renkli alan pahalı (~100 ms): etkileşim sırasında
// kaba (3 pikselde bir) boyanır, 150 ms durunca ince boyanır; sıfırlar, kutuplar ve dal kesikleri de
// ince geçişte hesaplanır.
import katex from 'katex';
import { renkler, Eksen, YAZI_HUD, type Renkler } from '../sim/grafik';
import { kabuk } from './kabuk';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudKutusu, hudYaz } from '../gorsel/hud';
import { notlariYardimaAl } from './ortak';
import { Duzlem, gorYaz, gorOku, type Tutamak } from './duzlem2b';
import { latexYaz } from '../mat/index';
import {
  k,
  topla,
  cikar,
  carp,
  bol,
  eslenik,
  ters,
  mutlak,
  arg,
  exp,
  kuvvet,
  kTurev,
  kMetin,
  kTex,
  type K,
} from '../mat/karmasik';
import {
  kFonksiyonDerle,
  goruntu,
  sekilYollari,
  cizimYolu,
  sinirKutusu,
  goruntuKutusu,
  alanBoya,
  sifirlarKutuplar,
  dalKesikleri,
  kOrnekBul,
  KORNEKLER,
  ISLEMLER,
  type KDerli,
  type KF,
  type KMod,
  type Islem,
  type Izgara,
  type Aile,
  type Nokta,
  type Parametreler,
  type KOrnek,
} from './karmasikDuzlem';

interface Ayar {
  ornek: string;
  mod: KMod;
  f?: string;
  alan?: boolean;
}

const tex = (s: string, blok = false) => katex.renderToString(s, { throwOnError: false, displayMode: blok });
const html = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const sayi = (x: number, b = 4) => (Number.isFinite(x) ? String(+x.toPrecision(b)).replace('-', '−') : x > 0 ? '∞' : x < 0 ? '−∞' : '—');
const sayiTex = (x: number, b = 4) => sayi(x, b).replace('−', '-').replace('∞', '\\infty');
const derece = (r: number) => `${sayi((r * 180) / Math.PI, 4)}°`;
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ISLEM_Z2 = new Set<Islem>(['toplam', 'fark', 'carpim', 'bolum']);
const SEKIL_HARF = { birim: 'b', kare: 'k', kucuk: 'c' } as const;
const KATMAN_HARF = { isaret: 'i', kesik: 'k', halka: 'h' } as const;
type Sekil = keyof typeof SEKIL_HARF;
type Katman = keyof typeof KATMAN_HARF;

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const kab = kabuk(kok);
  const ayar = JSON.parse(kok.dataset.ayar!) as Ayar;
  const ornekSec = kok.closest('[data-arac]')?.querySelector<HTMLSelectElement>('[data-ornek]') ?? null;
  const imlecEl = $('[data-imlec]');
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const D = {
    mod: ayar.mod,
    islem: 'carpim' as Islem,
    z1: k(1.2, 0.7),
    z2: k(0.6, 1.1),
    n: 5,
    t: 0.8,
    f: 'z^2',
    p: {} as Parametreler,
    gorunum: 'iki' as 'iki' | 'alan',
    izgara: 'kartezyen' as Izgara | null,
    sekil: { birim: true, kare: false, kucuk: false } as Record<Sekil, boolean>,
    cizim: [] as K[],
    kalem: false,
    katman: { isaret: true, kesik: true, halka: true } as Record<Katman, boolean>,
  };

  const sol = new Duzlem($<HTMLCanvasElement>('[data-tuval="sol"]'), { cx: 0, cy: 0, s: 0.01 });
  const sag = new Duzlem($<HTMLCanvasElement>('[data-tuval="sag"]'), { cx: 0, cy: 0, s: 0.01 });
  // Tuvalin boyu bilinmeden istenen görünüm: ilk çizimde uygulanır
  let solKutu: [number, number, number, number] | null = [-2.6, 2.6, -2.2, 2.2];
  let sagOtomatik = true;

  let derli: KDerli | null = null;
  let f: KF | null = null;
  let R: Renkler;
  let renk: Record<string, string> = {};

  // ------------------------------------------------------------------------------- Örnek ve adres
  function ornekYukle(o: KOrnek) {
    D.mod = o.mod;
    if (o.mod === 'sayilar') {
      D.islem = o.islem ?? 'carpim';
      if (o.z1) D.z1 = k(...o.z1);
      if (o.z2) D.z2 = k(...o.z2);
      if (o.n) D.n = o.n;
      solKutu = D.islem === 'euler' ? [-1.6, 1.6, -1.4, 1.4] : D.islem === 'kuvvet' ? [-2.2, 2.2, -2, 2] : [-2.6, 2.6, -2.2, 2.2];
    } else {
      D.f = o.f ?? 'z^2';
      Object.assign(D.p, o.parametreler ?? {});
      D.gorunum = o.alan ? 'alan' : 'iki';
      D.izgara = o.izgara ?? (o.alan ? null : 'kartezyen');
      D.sekil = { birim: !o.alan, kare: false, kucuk: false };
      D.cizim = [];
      solKutu = o.gor ?? (o.alan ? [-2.5, 2.5, -2.5, 2.5] : [-2, 2, -2, 2]);
      sagOtomatik = true;
    }
  }

  function adrestenOku(): boolean {
    const u = kab.oku();
    if (!u || !u.has('m')) return false;
    const m = u.get('m');
    if (m === 'sayilar' || m === 'donusum') D.mod = m;
    const kOku = (s: string | null) => {
      const a = (s ?? '').split(',').map(Number);
      return a.length === 2 && a.every(Number.isFinite) ? k(a[0], a[1]) : null;
    };
    const i = u.get('i') as Islem;
    if (ISLEMLER.some((x) => x.id === i)) D.islem = i;
    D.z1 = kOku(u.get('z1')) ?? D.z1;
    D.z2 = kOku(u.get('z2')) ?? D.z2;
    if (u.has('n')) D.n = kis(Math.round(+u.get('n')! || 5), 1, 12);
    if (u.has('t') && Number.isFinite(+u.get('t')!)) D.t = +u.get('t')!;
    if (u.has('f')) D.f = u.get('f')!;
    for (const [a, v] of u) if (a.startsWith('p.') && Number.isFinite(+v)) D.p[a.slice(2)] = +v;
    D.gorunum = u.get('g') === 'alan' ? 'alan' : 'iki';
    const iz = u.get('iz');
    if (iz) D.izgara = iz === 'k' ? 'kartezyen' : iz === 'p' ? 'kutupsal' : null;
    if (u.has('s')) for (const [a, h] of Object.entries(SEKIL_HARF)) D.sekil[a as Sekil] = u.get('s')!.includes(h);
    if (u.has('ky')) for (const [a, h] of Object.entries(KATMAN_HARF)) D.katman[a as Katman] = u.get('ky')!.includes(h);
    if (u.has('c'))
      D.cizim = u
        .get('c')!
        .split(';')
        .map((s) => kOku(s))
        .filter((z): z is K => !!z);
    const v1 = gorOku(u.get('v1'));
    const v2 = gorOku(u.get('v2'));
    if (v1) {
      sol.gor = v1;
      solKutu = null;
    }
    if (v2) {
      sag.gor = v2;
      sagOtomatik = false;
    }
    return true;
  }

  function adresYaz() {
    const q = new URLSearchParams();
    const kY = (z: K) => `${+z.re.toPrecision(4)},${+z.im.toPrecision(4)}`;
    q.set('m', D.mod);
    if (D.mod === 'sayilar') {
      q.set('i', D.islem);
      q.set('z1', kY(D.z1));
      if (ISLEM_Z2.has(D.islem)) q.set('z2', kY(D.z2));
      if (D.islem === 'kuvvet' || D.islem === 'kok') q.set('n', String(D.n));
      if (D.islem === 'euler') q.set('t', String(+D.t.toFixed(3)));
    } else {
      q.set('f', D.f);
      for (const p of derli?.parametreler ?? []) q.set('p.' + p, String(+(D.p[p] ?? 1).toPrecision(5)));
      if (D.gorunum === 'alan') {
        q.set('g', 'alan');
        q.set('ky', (Object.keys(KATMAN_HARF) as Katman[]).filter((a) => D.katman[a]).map((a) => KATMAN_HARF[a]).join('') || '-');
      } else {
        q.set('iz', D.izgara === 'kartezyen' ? 'k' : D.izgara === 'kutupsal' ? 'p' : '-');
        q.set('s', (Object.keys(SEKIL_HARF) as Sekil[]).filter((a) => D.sekil[a]).map((a) => SEKIL_HARF[a]).join('') || '-');
        if (D.cizim.length > 1) {
          // En fazla 80 nokta: adres çok uzamasın
          const adim = Math.max(1, Math.ceil(D.cizim.length / 80));
          const n = D.cizim.filter((_, j) => j % adim === 0 || j === D.cizim.length - 1);
          q.set('c', n.map(kY).join(';'));
        }
        if (!sagOtomatik && sag.w) q.set('v2', gorYaz(sag.gor));
      }
    }
    if (sol.w) q.set('v1', gorYaz(sol.gor));
    kab.yaz(q);
  }

  // ------------------------------------------------------------------------------- Derleme
  function derle() {
    const hataEl = $('[data-hata]');
    const on = $('[data-onizleme]');
    try {
      derli = kFonksiyonDerle(D.f);
      hataEl.hidden = true;
      on.innerHTML = tex(`w = ${derli.latex}`);
      for (const p of derli.parametreler) if (!(p in D.p)) D.p[p] = 1;
    } catch (e) {
      derli = null;
      hataEl.hidden = false;
      hataEl.textContent = (e as { goster?: () => string }).goster?.() ?? String(e);
      on.innerHTML = '';
    }
    parametreleriKur();
    bagla();
  }
  function bagla() {
    f = derli ? derli.bagla(D.p) : null;
    alanAnahtar = '';
    ince = null;
  }
  let paramAdlari = '';
  function parametreleriKur() {
    const yer = $('[data-parametreler]');
    const adlar = derli?.parametreler ?? [];
    if (adlar.join(',') === paramAdlari) return;
    paramAdlari = adlar.join(',');
    yer.innerHTML = adlar
      .map((p) => {
        const e = html(p);
        const v = D.p[p] ?? 1;
        return `<label class="kd-param"><span class="kd-pad">${tex(latexYaz({ tur: 'ad', ad: p, bas: 0, son: 0 }))}</span>
          <input type="range" data-pk="${e}" min="${Math.min(-3, v)}" max="${Math.max(3, v)}" step="0.01" value="${v}" aria-label="${e} parametresi" />
          <input type="number" data-ps="${e}" step="0.01" value="${+v.toPrecision(5)}" aria-label="${e} değeri" /></label>`;
      })
      .join('');
  }

  // ------------------------------------------------------------------------------- Renkli alan
  const ekran = document.createElement('canvas');
  const ekranCtx = ekran.getContext('2d')!;
  let alanAnahtar = '';
  let inceZaman = 0;
  /** İnce geçişte hesaplananlar: sıfırlar, kutuplar, kesikler (veri koordinatında) */
  let ince: { anahtar: string; sifirlar: Nokta[]; kutuplar: Nokta[]; kesik: number[] } | null = null;
  function alanAnahtari() {
    const b = sol.bolge;
    return [D.f, JSON.stringify(D.p), b.x0, b.x1, b.y0, b.y1, sol.w, sol.h, D.katman.halka].join('|');
  }
  function alanCiz() {
    if (!f) return;
    const anahtar = alanAnahtari();
    const W = Math.ceil(sol.w);
    const H = Math.ceil(sol.h);
    if (anahtar !== alanAnahtar) {
      // Kaba geçiş hemen, ince geçiş biraz sonra
      boya(3);
      alanAnahtar = anahtar;
      clearTimeout(inceZaman);
      inceZaman = window.setTimeout(() => {
        if (alanAnahtari() !== anahtar) return;
        boya(1);
        if (derli && f) {
          const b = sol.bolge;
          const r = derli.analitik ? sifirlarKutuplar(f, b, 56) : { sifirlar: [], kutuplar: [] };
          let kesik: number[] = [];
          try {
            kesik = dalKesikleri(derli.agac, D.p, b, 160);
          } catch {
            kesik = [];
          }
          ince = { anahtar, ...r, kesik };
        }
        iste(false);
      }, 150);
    }
    sol.ctx.save();
    sol.ctx.imageSmoothingEnabled = false;
    sol.ctx.drawImage(ekran, 0, 0, W, H, 0, 0, sol.w, sol.h);
    sol.ctx.restore();
    function boya(adim: number) {
      if (ekran.width !== W || ekran.height !== H) {
        ekran.width = W;
        ekran.height = H;
      }
      const img = ekranCtx.createImageData(W, H);
      alanBoya(f!, sol.bolge, W, H, img.data, adim, D.katman.halka);
      ekranCtx.putImageData(img, 0, 0);
    }
  }

  // ------------------------------------------------------------------------------- Çizim
  const AILE_RENK = (a: Aile) =>
    a === 'yatay' || a === 'cember' ? renk.y : a === 'dikey' || a === 'isin' ? renk.d : a === 'birim' ? renk.b : a === 'kare' ? renk.k : a === 'kucuk' ? R.metin : renk.c;
  let tutSol: Tutamak[] = [];
  let imlec: { duzlem: 'sol' | 'sag'; z: K; px: number; py: number } | null = null;

  function ciz() {
    const s = getComputedStyle(kok);
    R = renkler(kok);
    const v = (a: string, y: string) => s.getPropertyValue(a).trim() || y;
    const RS = sozlukRenkleri(kok);
    renk = { 1: v('--kd-1', RS.secili), 2: v('--kd-2', RS.rotasyonel), 3: v('--kd-3', RS.sonuc), 4: v('--kd-4', RS.y) };
    renk.y = renk[1];
    renk.d = renk[2];
    renk.b = renk[3];
    renk.k = renk[4];
    renk.c = R.metin;
    tutSol = [];
    if (!sol.hazirla()) return;
    if (solKutu) {
      sol.sigdir({ x0: solKutu[0], x1: solKutu[1], y0: solKutu[2], y1: solKutu[3] });
      solKutu = null;
    }
    if (D.mod === 'sayilar') sayilarCiz();
    else if (D.gorunum === 'alan') alanGorunumu();
    else ikiDuzlem();
    imlecYaz();
    paneller();
  }

  // ---- Sayılar
  function sayilarCiz() {
    sol.eksen(R);
    const O = k(0);
    const z1 = D.z1;
    const z2 = D.z2;
    const yazi = (z: K, m: string, r: string, dx = 8, dy = -8) => sol.etiket(m, sol.px(z.re) + dx, sol.py(z.im) + dy, r, R.zemin);
    const ok1 = () => {
      sol.ok(O, z1, renk[1]);
      yazi(z1, 'z₁', renk[1]);
      tutSol.push({ ad: 'z1', px: sol.px(z1.re), py: sol.py(z1.im) });
    };
    const ok2 = () => {
      sol.ok(O, z2, renk[2]);
      yazi(z2, 'z₂', renk[2]);
      tutSol.push({ ad: 'z2', px: sol.px(z2.re), py: sol.py(z2.im) });
    };
    const sonuc = (w: K, ad: string) => {
      sol.ok(O, w, renk[3], 2.6);
      yazi(w, ad, renk[3]);
    };
    const acilar = (rs: [number, number, string][]) => {
      // Açı yayları: farklı yarıçaplarda, 0'dan açıya
      rs.forEach(([a, rp, c]) => sol.yay(O, rp, 0, a, c, 2));
    };
    switch (D.islem) {
      case 'toplam': {
        const w = topla(z1, z2);
        sol.ok(z1, w, renk[2], 1.4, [5, 4], 0.7);
        sol.ok(z2, w, renk[1], 1.4, [5, 4], 0.7);
        ok1();
        ok2();
        sonuc(w, 'z₁ + z₂');
        break;
      }
      case 'fark': {
        const w = cikar(z1, z2);
        sol.ok(z2, z1, renk[3], 1.4, [5, 4], 0.7);
        sol.ok(w, z1, renk[2], 1.2, [2, 4], 0.5);
        ok1();
        ok2();
        sonuc(w, 'z₁ − z₂');
        break;
      }
      case 'carpim':
      case 'bolum': {
        sol.cember(O, 1, R.soluk, 1, [3, 4], 0.6);
        const w = D.islem === 'carpim' ? carp(z1, z2) : bol(z1, z2);
        const a1 = arg(z1);
        const a2 = arg(z2);
        const aw = D.islem === 'carpim' ? a1 + a2 : a1 - a2;
        acilar([
          [a1, 26, renk[1]],
          [a2, 38, renk[2]],
          [aw, 50, renk[3]],
        ]);
        ok1();
        ok2();
        sonuc(w, D.islem === 'carpim' ? 'z₁ · z₂' : 'z₁ / z₂');
        break;
      }
      case 'eslenik': {
        const w = eslenik(z1);
        sol.cizgiler([[z1.re, z1.im, w.re, w.im]], R.soluk, 1.2, 0.8, [4, 4]);
        ok1();
        sonuc(w, 'z̄₁');
        break;
      }
      case 'ters': {
        sol.cember(O, 1, R.soluk, 1, [3, 4], 0.7);
        const w = ters(z1);
        sol.ok(O, eslenik(z1), R.soluk, 1.2, [3, 4], 0.6);
        acilar([
          [arg(z1), 30, renk[1]],
          [-arg(z1), 42, renk[3]],
        ]);
        ok1();
        sonuc(w, '1/z₁');
        break;
      }
      case 'kuvvet': {
        sol.cember(O, 1, R.soluk, 1, [3, 4], 0.7);
        // Sürekli sarmal zᵗ = |z|ᵗ e^(itφ), t ∈ [0, n]
        const r = mutlak(z1);
        const a = arg(z1);
        const nokta: number[] = [];
        for (let j = 0; j <= 400; j++) {
          const t = (D.n * j) / 400;
          const m = r ** t;
          nokta.push(m * Math.cos(t * a), m * Math.sin(t * a));
        }
        sol.cizgiler([nokta], renk[3], 1.4, 0.75);
        for (let j = 0; j <= D.n; j++) {
          const w = kuvvet(z1, k(j));
          sol.nokta(w, j === D.n ? renk[3] : renk[1], j === D.n ? 5 : 3.5);
          if (j !== 1) yazi(w, j === 0 ? '1' : `z${ust(j)}`, j === D.n ? renk[3] : R.soluk, 7, 14);
        }
        ok1();
        break;
      }
      case 'kok': {
        const r = mutlak(z1) ** (1 / D.n);
        const a = arg(z1);
        sol.cember(O, r, R.soluk, 1, [3, 4], 0.7);
        const kokler = Array.from({ length: D.n }, (_, j) => k(r * Math.cos((a + 2 * Math.PI * j) / D.n), r * Math.sin((a + 2 * Math.PI * j) / D.n)));
        sol.cizgiler([[...kokler, kokler[0]].flatMap((z) => [z.re, z.im])], renk[3], 1.4, 0.8);
        kokler.forEach((w, j) => {
          sol.nokta(w, renk[3], j === 0 ? 5.5 : 4.5);
          yazi(w, `w${alt(j)}`, renk[3], 7, 14);
        });
        acilar([
          [a, 30, renk[1]],
          [a / D.n, 42, renk[3]],
        ]);
        ok1();
        break;
      }
      case 'euler': {
        sol.cember(O, 1, R.soluk, 1.2, [], 0.9);
        const w = exp(k(0, D.t));
        sol.cizgiler([[w.re, 0, w.re, w.im]], renk[2], 1.4, 0.9, [4, 4]);
        sol.cizgiler([[0, w.im, w.re, w.im]], renk[1], 1.4, 0.9, [4, 4]);
        sol.cizgiler([[0, 0, w.re, 0]], renk[1], 3, 0.9);
        sol.cizgiler([[0, 0, 0, w.im]], renk[2], 3, 0.9);
        sol.yay(O, 28, 0, D.t, renk[3], 2);
        sol.ok(O, w, renk[3], 2.6);
        sol.nokta(w, renk[3], 5.5);
        yazi(w, 'e^(iθ)', renk[3]);
        sol.etiket('cos θ', sol.px(w.re / 2), sol.py(0) + (w.im >= 0 ? 15 : -7), renk[1], R.zemin, 'center');
        sol.etiket('sin θ', sol.px(0) + (w.re >= 0 ? -8 : 8), sol.py(w.im / 2), renk[2], R.zemin, w.re >= 0 ? 'right' : 'left');
        tutSol.push({ ad: 'e', px: sol.px(w.re), py: sol.py(w.im) });
        eulerGrafigi();
        break;
      }
    }
  }
  const ust = (n: number) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
  const alt = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d]);

  function eulerGrafigi() {
    const c = $<HTMLCanvasElement>('[data-grafik="euler"]');
    const x = c.getContext('2d')!;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (!w) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = w * dpr;
    c.height = h * dpr;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const e = new Eksen({ x: [0, 2 * Math.PI], y: [-1.25, 1.25], bosluk: [8, 8, 20, 30] }).boyut(w, h);
    e.ciz(x, R, { xAd: 'θ' });
    e.egri(x, Math.cos, renk[1], { kalinlik: 2 });
    e.egri(x, Math.sin, renk[2], { kalinlik: 2 });
    const t = ((D.t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    x.save();
    x.strokeStyle = renk[3];
    x.setLineDash([4, 4]);
    x.beginPath();
    x.moveTo(e.px(t), e.ust);
    x.lineTo(e.px(t), e.alt);
    x.stroke();
    x.restore();
    for (const [fn, r] of [
      [Math.cos, renk[1]],
      [Math.sin, renk[2]],
    ] as const) {
      x.beginPath();
      x.arc(e.px(t), e.py(fn(t)), 4, 0, 2 * Math.PI);
      x.fillStyle = r;
      x.fill();
    }
    x.font = YAZI_HUD;
    x.fillStyle = renk[1];
    x.fillText('cos θ', e.sag - 86, e.ust + 10);
    x.fillStyle = renk[2];
    x.fillText('sin θ', e.sag - 40, e.ust + 10);
  }

  // ---- Dönüşüm: iki düzlem
  let sonParcalar: { aile: Aile; parcalar: number[][] }[] = [];
  function ikiDuzlem() {
    sol.eksen(R, ['x', 'y']);
    const b = sol.bolge;
    const yollar = sekilYollari({ izgara: D.izgara, birim: D.sekil.birim, kare: D.sekil.kare, kucuk: D.sekil.kucuk }, b);
    if (D.cizim.length > 1) yollar.push(cizimYolu(D.cizim));
    // Sol: şekillerin kendisi
    for (const y of yollar) {
      const n = 160;
      const p: number[] = [];
      for (let j = 0; j <= n; j++) {
        const z = y.yol(y.t0 + ((y.t1 - y.t0) * j) / n);
        p.push(z.re, z.im);
      }
      sol.cizgiler([p], AILE_RENK(y.aile), y.aile === 'kucuk' ? 1.2 : y.aile === 'yatay' || y.aile === 'dikey' || y.aile === 'cember' || y.aile === 'isin' ? 1.2 : 2.2, y.aile === 'kucuk' ? 0.9 : 0.85);
    }
    if (!sag.hazirla()) return;
    if (!f) {
      sag.eksen(R, ['u', 'v']);
      return;
    }
    // Sağ: görüntüler. Önce ölçek: otomatikse görüntülerin kutusuna sığdır (iki geçiş)
    const ornekle = (olcek: number) => yollar.map((y) => ({ aile: y.aile, parcalar: goruntu(f!, y.yol, y.t0, y.t1, olcek) }));
    if (sagOtomatik) {
      // Sol bölgenin görüntüsüne göre; sadece çizilmiş eğri varsa onun görüntüsüne göre
      const sadeceCizim = !D.izgara && !D.sekil.birim && !D.sekil.kare && !D.sekil.kucuk && D.cizim.length > 1;
      const kutu = sadeceCizim ? sinirKutusu(ornekle(200 / Math.max(b.x1 - b.x0, b.y1 - b.y0)).flatMap((x) => x.parcalar)) : goruntuKutusu(f, b);
      if (kutu) sag.sigdir(kutu);
    }
    sonParcalar = ornekle(1 / sag.gor.s);
    sag.eksen(R, ['u', 'v']);
    for (const { aile, parcalar } of sonParcalar)
      sag.cizgiler(parcalar, AILE_RENK(aile), aile === 'kucuk' ? 1.2 : aile === 'birim' || aile === 'kare' || aile === 'cizim' ? 2.2 : 1.2, aile === 'kucuk' ? 0.9 : 0.85);
  }

  // ---- Dönüşüm: renkli alan
  function alanGorunumu() {
    if (!f) {
      sol.eksen(R);
      return;
    }
    alanCiz();
    sol.eksen(R, ['Re', 'Im'], false);
    if (ince && ince.anahtar === alanAnahtar) {
      if (D.katman.kesik && ince.kesik.length) {
        const p: number[][] = [];
        for (let j = 0; j < ince.kesik.length; j += 4) p.push(ince.kesik.slice(j, j + 4));
        sol.cizgiler(p, R.metin, 2, 0.95, [6, 4]);
      }
      if (D.katman.isaret) {
        for (const s of ince.sifirlar) isaretCiz(s, 'sifir');
        for (const s of ince.kutuplar) isaretCiz(s, 'kutup');
      }
    }
  }
  function isaretCiz(n: Nokta, tur: 'sifir' | 'kutup') {
    const x = sol.px(n.z.re);
    const y = sol.py(n.z.im);
    const c = sol.ctx;
    c.save();
    c.lineWidth = 2;
    c.strokeStyle = tur === 'sifir' ? R.metin : R.zemin;
    c.fillStyle = tur === 'sifir' ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.7)';
    c.beginPath();
    if (tur === 'sifir') c.arc(x, y, 6, 0, 2 * Math.PI);
    else {
      c.moveTo(x - 6, y - 6);
      c.lineTo(x + 6, y + 6);
      c.moveTo(x + 6, y - 6);
      c.lineTo(x - 6, y + 6);
    }
    if (tur === 'sifir') c.fill();
    c.stroke();
    c.restore();
    if (n.mertebe > 1) sol.etiket(`×${n.mertebe}`, x + 8, y - 6, R.metin, R.zemin);
  }

  // ---- İmleç
  function imlecYaz() {
    imlecEl.hidden = true;
    if (!imlec) return;
    const satirlar: string[] = [];
    const z = imlec.z;
    if (D.mod === 'sayilar' || imlec.duzlem === 'sag') {
      satirlar.push(`${imlec.duzlem === 'sag' ? 'w' : 'z'} = ${kMetin(z)}`, `|·| = ${sayi(mutlak(z))}, arg = ${derece(arg(z))}`);
    } else if (f) {
      const w = f(z);
      satirlar.push(`z = ${kMetin(z)}`, `f(z) = ${kMetin(w)}`);
      if (D.gorunum === 'alan') satirlar.push(`|f| = ${sayi(mutlak(w))}, arg f = ${derece(arg(w))}`);
      else {
        // Sağda karşılık gelen nokta
        sol.nokta(z, R.metin, 4);
        if (sag.w) {
          sag.nokta(w, R.metin, 5);
          sag.nokta(w, R.zemin, 2);
        }
      }
    }
    if (!satirlar.length) return;
    imlecEl.textContent = '';
    for (const s of satirlar) {
      const d = document.createElement('div');
      d.textContent = s;
      imlecEl.appendChild(d);
    }
    imlecEl.hidden = false;
    const kutu = (imlec.duzlem === 'sol' ? sol : sag).tuval.getBoundingClientRect();
    const ana = $('[data-sahne]').getBoundingClientRect();
    let x = kutu.left - ana.left + imlec.px + 14;
    let y = kutu.top - ana.top + imlec.py + 14;
    if (x + imlecEl.offsetWidth > ana.width - 4) x -= imlecEl.offsetWidth + 28;
    if (y + imlecEl.offsetHeight > ana.height - 4) y -= imlecEl.offsetHeight + 28;
    imlecEl.style.left = `${Math.max(4, x)}px`;
    imlecEl.style.top = `${Math.max(4, y)}px`;
  }

  // ------------------------------------------------------------------------------- HUD (v0.14)
  // z₁, z₂ ve sonuç sahnenin içinde: a + bi ve kutupsal (r, θ). Dönüşümde imlecin altındaki z ve f(z).
  const hudYer = document.createElement('div');
  hudYer.className = 'hud-kutular tz-hud tz-hud-2b';
  const HUD_KUTULAR = ['a', 'b', 'c'].map((id, i) =>
    hudKutusu('', [{ ad: 'a + bi', id: `${id}k` }, { ad: 'r', id: `${id}r` }, { ad: 'θ', id: `${id}t` }], { nokta: `var(--kd-${i + 1})` }),
  );
  $('[data-sahne]').append(hudYer);
  const hudBaslik = (i: number, t: string) => (HUD_KUTULAR[i].querySelector('.hud-kutu-bas')!.textContent = t);
  function hudKutuYaz(i: number, baslik: string, z: K) {
    hudBaslik(i, baslik);
    const id = 'abc'[i];
    hudYaz(hudYer, { [`${id}k`]: kMetin(z), [`${id}r`]: sayi(mutlak(z)), [`${id}t`]: derece(arg(z)) });
  }
  function sayilarSonuc(): { ad: string; z: K } | null {
    const z1 = D.z1;
    const z2 = D.z2;
    switch (D.islem) {
      case 'toplam': return { ad: 'z₁ + z₂', z: topla(z1, z2) };
      case 'fark': return { ad: 'z₁ − z₂', z: cikar(z1, z2) };
      case 'carpim': return { ad: 'z₁ z₂', z: carp(z1, z2) };
      case 'bolum': return { ad: 'z₁ / z₂', z: bol(z1, z2) };
      case 'eslenik': return { ad: 'z̄₁', z: eslenik(z1) };
      case 'ters': return { ad: '1 / z₁', z: ters(z1) };
      case 'kuvvet': return { ad: `z₁${ust(D.n)}`, z: kuvvet(z1, k(D.n)) };
      case 'kok': {
        const r = mutlak(z1) ** (1 / D.n);
        return { ad: 'w₀', z: k(r * Math.cos(arg(z1) / D.n), r * Math.sin(arg(z1) / D.n)) };
      }
      case 'euler': return { ad: 'e^(iθ)', z: exp(k(0, D.t)) };
    }
    return null;
  }
  function hudGuncelle() {
    const goster: HTMLElement[] = [];
    if (D.mod === 'sayilar') {
      const sn = sayilarSonuc();
      if (D.islem !== 'euler') (hudKutuYaz(0, 'z₁', D.z1), goster.push(HUD_KUTULAR[0]));
      if (ISLEM_Z2.has(D.islem)) (hudKutuYaz(1, 'z₂', D.z2), goster.push(HUD_KUTULAR[1]));
      if (sn) (hudKutuYaz(2, sn.ad, sn.z), goster.push(HUD_KUTULAR[2]));
    } else if (D.gorunum === 'iki' && f && imlec?.duzlem === 'sol') {
      hudKutuYaz(0, 'z', imlec.z);
      hudKutuYaz(2, 'f(z)', f(imlec.z));
      goster.push(HUD_KUTULAR[0], HUD_KUTULAR[2]);
    }
    hudYer.replaceChildren(...goster);
  }

  // ------------------------------------------------------------------------------- Panel
  function yaz(el: Element, icerik: string) {
    icerik = notlariYardimaAl(icerik);
    const e = el as HTMLElement;
    if (e.dataset.son !== icerik) {
      e.dataset.son = icerik;
      e.innerHTML = icerik;
    }
  }
  const satir = (s: string) => `<div class="satir">${tex(s)}</div>`;
  const not = (s: string, sinif = 'not') => `<p class="${sinif}">${s}</p>`;
  const kutupsal = (z: K, ad: string) => `${ad} = ${kTex(z)} = ${sayiTex(mutlak(z))}\\,e^{i\\,${sayiTex(arg(z), 3)}}`;

  function paneller() {
    hudGuncelle();
    const el = $('[data-sonuc]');
    const baslik = $('[data-panel-baslik]');
    if (D.mod === 'sayilar') {
      baslik.textContent = 'DEĞERLER';
      yaz(el, sayilarPaneli());
    } else if (!derli || !f) {
      baslik.textContent = 'DÖNÜŞÜM';
      yaz(el, not('Önce bir fonksiyon yaz.', 'uyari'));
    } else if (D.gorunum === 'alan') {
      baslik.textContent = 'RENKLİ ALAN';
      yaz(el, alanPaneli());
    } else {
      baslik.textContent = 'DÖNÜŞÜM';
      yaz(el, donusumPaneli());
    }
  }

  function sayilarPaneli(): string {
    const z1 = D.z1;
    const z2 = D.z2;
    const a1 = arg(z1);
    const a2 = arg(z2);
    const r1 = mutlak(z1);
    const r2 = mutlak(z2);
    const s: string[] = [];
    if (D.islem !== 'euler') s.push(satir(kutupsal(z1, 'z_1')));
    if (ISLEM_Z2.has(D.islem)) s.push(satir(kutupsal(z2, 'z_2')));
    switch (D.islem) {
      case 'toplam':
        s.push(satir(`z_1 + z_2 = ${kTex(topla(z1, z2))}`), not('Gerçek kısımlar ve sanal kısımlar ayrı ayrı toplanır: oklar uç uca eklenir, paralelkenarın köşegeni.'));
        break;
      case 'fark':
        s.push(satir(`z_1 - z_2 = ${kTex(cikar(z1, z2))}`), not("Fark, z₂'nin ucundan z₁'in ucuna giden ok; başlangıca taşınınca z₁ − z₂. |z₁ − z₂| iki nokta arasındaki uzaklık."));
        break;
      case 'carpim': {
        const w = carp(z1, z2);
        s.push(
          satir(`z_1 z_2 = ${sayiTex(r1)}\\cdot${sayiTex(r2)}\\,e^{i(${sayiTex(a1, 3)} + ${sayiTex(a2, 3)})} = ${kTex(w)}`),
          not(`Boylar çarpılır (${sayi(r1)} × ${sayi(r2)} = ${sayi(r1 * r2)}), açılar toplanır (${derece(a1)} + ${derece(a2)} = ${derece(a1 + a2)}). i ile çarpmak 90° döndürmek demek.`),
        );
        break;
      }
      case 'bolum': {
        const w = bol(z1, z2);
        s.push(satir(`\\frac{z_1}{z_2} = \\frac{${sayiTex(r1)}}{${sayiTex(r2)}}\\,e^{i(${sayiTex(a1, 3)} - ${sayiTex(a2, 3)})} = ${kTex(w)}`), not('Boylar bölünür, açılar çıkarılır.'));
        break;
      }
      case 'eslenik':
        s.push(satir(`\\bar z_1 = ${kTex(eslenik(z1))}`), satir(`z_1 \\bar z_1 = |z_1|^2 = ${sayiTex(r1 * r1)}`), not('Gerçek eksene göre ayna: sanal kısmın işareti değişir, açı −arg z olur.'));
        break;
      case 'ters':
        s.push(satir(`\\frac{1}{z_1} = \\frac{\\bar z_1}{|z_1|^2} = ${kTex(ters(z1))}`), not(`Boy ters çevrilir (1/${sayi(r1)} = ${sayi(1 / r1)}), açının işareti değişir. Birim çemberin içi dışına, dışı içine gider.`));
        break;
      case 'kuvvet': {
        const w = kuvvet(z1, k(D.n));
        s.push(
          satir(`z_1^{${D.n}} = ${sayiTex(r1)}^{${D.n}}\\,e^{i\\,${D.n}\\cdot${sayiTex(a1, 3)}} = ${kTex(w)}`),
          not(
            r1 < 0.995
              ? `|z₁| = ${sayi(r1)} < 1: her kuvvette boy küçülüyor, sarmal içe, 0'a gidiyor.`
              : r1 > 1.005
                ? `|z₁| = ${sayi(r1)} > 1: her kuvvette boy büyüyor, sarmal dışa açılıyor.`
                : `|z₁| ≈ 1: noktalar birim çemberin üstünde dönüyor, her adımda ${derece(a1)}.`,
          ),
        );
        break;
      }
      case 'kok': {
        const r = r1 ** (1 / D.n);
        s.push(
          satir(`w_j = ${sayiTex(r)}\\,e^{i(${sayiTex(a1, 3)} + 2\\pi j)/${D.n}},\\quad j = 0, \\dots, ${D.n - 1}`),
          satir(`w_0 = ${kTex(k(r * Math.cos(a1 / D.n), r * Math.sin(a1 / D.n)))}`),
          not(`wⁿ = z₁ denkleminin ${D.n} çözümü var; hepsi ${sayi(r)} yarıçaplı çemberde, aralarında 360°/${D.n} = ${sayi(360 / D.n)}°: düzgün ${D.n}-gen.`),
        );
        break;
      }
      case 'euler': {
        const w = exp(k(0, D.t));
        s.push(
          satir(`e^{i\\theta} = \\cos\\theta + i\\sin\\theta`),
          satir(`\\theta = ${sayiTex(D.t, 4)} = ${sayi((D.t * 180) / Math.PI, 4)}^\\circ`),
          satir(`e^{i\\theta} = ${kTex(w)}`),
          not('Nokta birim çemberde döner; gerçek kısmı (yatay gölge) cos θ, sanal kısmı (dikey gölge) sin θ. θ = π\'de −1: e^(iπ) + 1 = 0.'),
        );
        break;
      }
    }
    return s.join('');
  }

  function donusumPaneli(): string {
    const s: string[] = [satir(`w = f(z) = ${derli!.latex}`)];
    if (derli!.analitik)
      s.push(not('f analitik: türevi f′(z) olan her yerde küçük şekiller sadece döner ve büyür, açılar korunur (konform). Küçük kareler katmanını aç.'));
    else s.push(not('f analitik değil (Re, Im, conj, abs ya da arg var): küçük kareler kare kalmıyor, açılar korunmuyor.', 'uyari'));
    if (imlec?.duzlem === 'sol' && f) {
      const z = imlec.z;
      const w = f(z);
      s.push(satir(`z = ${kTex(z)}`), satir(`f(z) = ${kTex(w)}`));
      if (derli!.analitik) {
        const d = kTurev(f, z);
        const m = mutlak(d);
        s.push(satir(`f'(z) \\approx ${kTex(d)}`));
        s.push(
          m < 1e-6
            ? not("f′(z) = 0: burada açılar korunmuyor, katlanıyor (z²'de orijin: iki doğru arasındaki açı iki katına çıkar).", 'uyari')
            : not(`Burada küçük bir şekil ${sayi(m, 3)} kat büyür ve ${derece(arg(d))} döner.`),
        );
      }
    } else s.push(not('İmleci sol düzlemde gezdir: f(z) sağda işaretlenir, burada türev yazılır.'));
    if (D.cizim.length > 1) s.push(not(`Çizdiğin eğri: ${D.cizim.length} nokta.`));
    return s.join('');
  }

  function alanPaneli(): string {
    const s: string[] = [satir(`w = f(z) = ${derli!.latex}`)];
    s.push(
      not(
        'Her z noktası f(z)\'nin değerine göre boyanıyor. <b>Renk</b> açı arg f: kırmızı 0, sarı 60°, yeşil 120°, camgöbeği 180°, mavi −120°, mor −60°. <b>Parlaklık</b> büyüklük |f|: karanlık küçük, aydınlık büyük.',
      ),
    );
    s.push(not('Sıfırda (○) bütün renkler bir noktada toplanır, renkler saat yönünün tersine dizilir; kutupta (×) da toplanır ama ters sırayla ve beyaza gider. Renk sırasını kaç kez dolaştığın mertebe.'));
    if (ince && ince.anahtar === alanAnahtar) {
      const liste = (a: Nokta[]) =>
        a.length
          ? `<ul>${a
              .slice(0, 8)
              .map((x) => `<li>${tex(kTex(x.z, 5))}${x.mertebe > 1 ? ` (${x.mertebe}. mertebe)` : ''}</li>`)
              .join('')}${a.length > 8 ? `<li>… ${a.length - 8} tane daha</li>` : ''}</ul>`
          : ' görünen bölgede yok.';
      if (derli!.analitik) {
        s.push(`<div class="not"><b>Sıfırlar:</b>${liste(ince.sifirlar)}</div>`);
        s.push(`<div class="not"><b>Kutuplar:</b>${liste(ince.kutuplar)}</div>`);
      } else s.push(not('f analitik değil; sıfır ve kutup aranmadı.', 'uyari'));
      if (ince.kesik.length) s.push(not('Kesikli beyaz çizgi dal kesiği: log, √ ya da kuvvetin esas dalı burada sıçrıyor, renk birden değişiyor. Kesiğin ucundaki nokta dal noktası.'));
    } else s.push(not('Hesaplanıyor…'));
    return s.join('');
  }

  // ------------------------------------------------------------------------------- Kontroller
  function kontrolleriYaz() {
    kok.dataset.mod = D.mod;
    kok.dataset.gorunum = D.gorunum;
    $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.modSec === D.mod)));
    $$<HTMLButtonElement>('[data-gorunum-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.gorunumSec === D.gorunum)));
    $$<HTMLButtonElement>('[data-islem]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.islem === D.islem)));
    $$<HTMLElement>('[data-islem-ic]').forEach((e) => (e.hidden = D.mod !== 'sayilar' || !e.dataset.islemIc!.split(' ').includes(D.islem)));
    $$<HTMLElement>('[data-gorunum-ic]').forEach((e) => (e.hidden = e.dataset.gorunumIc !== D.gorunum));
    const n = $<HTMLInputElement>('[data-girdi="n"]');
    n.min = D.islem === 'kok' ? '2' : '1';
    n.value = String(D.n);
    $('[data-cikti="n"]').textContent = String(D.n);
    const t = $<HTMLInputElement>('[data-girdi="t"]');
    if (document.activeElement !== t) t.value = String(((D.t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
    $('[data-cikti="t"]').textContent = `${sayi(D.t, 3)} rad`;
    const fk = $<HTMLInputElement>('[data-fkutu]');
    if (document.activeElement !== fk) fk.value = D.f;
    $$<HTMLButtonElement>('[data-izgara]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.izgara === D.izgara)));
    $$<HTMLButtonElement>('[data-sekil]').forEach((d) => d.setAttribute('aria-pressed', String(D.sekil[d.dataset.sekil as Sekil])));
    $$<HTMLButtonElement>('[data-katman]').forEach((d) => d.setAttribute('aria-pressed', String(D.katman[d.dataset.katman as Katman])));
    $('[data-is="ciz"]').setAttribute('aria-pressed', String(D.kalem));
    $('[data-is="sil"]').hidden = D.cizim.length < 2;
    for (const p of derli?.parametreler ?? []) {
      const r = kok.querySelector<HTMLInputElement>(`[data-pk="${CSS.escape(p)}"]`);
      const s = kok.querySelector<HTMLInputElement>(`[data-ps="${CSS.escape(p)}"]`);
      if (r && document.activeElement !== r) r.value = String(D.p[p]);
      if (s && document.activeElement !== s) s.value = String(+D.p[p].toPrecision(5));
    }
    $('[data-duzlem-ad="sol"]').textContent = D.mod === 'donusum' && D.gorunum === 'alan' ? 'z DÜZLEMİ · RENK = f(z)' : 'z DÜZLEMİ';
    $('[data-ipucu]').textContent =
      D.mod === 'sayilar'
        ? 'Okların uçlarını sürükle · Boş yeri sürükle: kaydır · Tekerlek ya da iki parmak: yakınlaştır'
        : D.gorunum === 'alan'
          ? 'Sürükle: kaydır · Tekerlek ya da iki parmak: yakınlaştır · İmleç: z ve f(z)'
          : 'İmleci soldaki düzlemde gezdir: f(z) sağda işaretlenir · "Eğri çiz" açıkken sol düzlemde sürükleyerek çiz · İki düzlem ayrı ayrı kaydırılır ve yakınlaşır';
  }

  // ------------------------------------------------------------------------------- Döngü
  let istendi = false;
  let oynuyor = false;
  let sonZaman = 0;
  function iste(adres = true) {
    if (adres) adresYaz();
    if (istendi) return;
    istendi = true;
    requestAnimationFrame((zaman) => {
      istendi = false;
      if (oynuyor) {
        D.t = (D.t + ((zaman - (sonZaman || zaman)) / 1000) * 0.7) % (2 * Math.PI);
        sonZaman = zaman;
      }
      kontrolleriYaz();
      ciz();
      if (oynuyor) iste(false);
    });
  }

  // ------------------------------------------------------------------------------- Olaylar
  const yapistir = (z: K, d: Duzlem): K => {
    const adim = 0.05 * 10 ** Math.round(Math.log10((d.gor.s * 200) / 2));
    const y = k(Math.round(z.re / adim) * adim, Math.round(z.im / adim) * adim);
    return Math.hypot(d.px(y.re) - d.px(z.re), d.py(y.im) - d.py(z.im)) < 6 ? k(+y.re.toPrecision(10), +y.im.toPrecision(10)) : z;
  };
  sol.etkilesim({
    tutamaklar: () => (D.mod === 'sayilar' ? tutSol : []),
    tasi(ad, z) {
      if (ad === 'z1') D.z1 = yapistir(z, sol);
      else if (ad === 'z2') D.z2 = yapistir(z, sol);
      else if (ad === 'e') {
        D.t = ((arg(z) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        oynuyor = false;
        $('[data-is="oynat"]').setAttribute('aria-pressed', 'false');
      }
      iste();
    },
    kalem: () => D.mod === 'donusum' && D.gorunum === 'iki' && D.kalem,
    ciz(z, tur) {
      if (tur === 'bas') D.cizim = [z];
      else {
        const son = D.cizim[D.cizim.length - 1];
        if (!son || Math.hypot(z.re - son.re, z.im - son.im) > 3 * sol.gor.s) if (D.cizim.length < 600) D.cizim.push(z);
      }
      if (tur === 'bitir') {
        if (D.cizim.length < 2) D.cizim = [];
        sagOtomatik = true;
      }
      iste(tur === 'bitir');
    },
    degisti() {
      // Sol düzlem kayınca sağ düzlem yerinde kalsın: görüntünün nasıl kaydığı görünsün
      if (D.mod === 'donusum' && D.gorunum === 'iki' && sag.w) sagOtomatik = false;
      iste();
    },
    imlec(z, px, py) {
      imlec = z ? { duzlem: 'sol', z, px, py } : null;
      iste(false);
    },
  });
  sag.etkilesim({
    tutamaklar: () => [],
    degisti() {
      sagOtomatik = false;
      iste();
    },
    imlec(z, px, py) {
      imlec = z ? { duzlem: 'sag', z, px, py } : null;
      iste(false);
    },
  });

  $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      const m = d.dataset.modSec as KMod;
      if (m === D.mod) return;
      D.mod = m;
      if (ornekSec) ornekSec.value = '';
      solKutu = m === 'sayilar' ? [-2.6, 2.6, -2.2, 2.2] : [-2, 2, -2, 2];
      sagOtomatik = true;
      iste();
    }),
  );
  $$<HTMLButtonElement>('[data-gorunum-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      D.gorunum = d.dataset.gorunumSec as 'iki' | 'alan';
      sagOtomatik = true;
      iste();
    }),
  );
  $$<HTMLButtonElement>('[data-islem]').forEach((d) =>
    d.addEventListener('click', () => {
      D.islem = d.dataset.islem as Islem;
      if (D.islem === 'kok' && D.n < 2) D.n = 2;
      if (ornekSec) ornekSec.value = '';
      iste();
    }),
  );
  $<HTMLInputElement>('[data-girdi="n"]').addEventListener('input', (e) => {
    D.n = +(e.target as HTMLInputElement).value;
    iste();
  });
  $<HTMLInputElement>('[data-girdi="t"]').addEventListener('input', (e) => {
    D.t = +(e.target as HTMLInputElement).value;
    oynuyor = false;
    $('[data-is="oynat"]').setAttribute('aria-pressed', 'false');
    iste();
  });
  $('[data-is="oynat"]').addEventListener('click', () => {
    oynuyor = !oynuyor && !azHareket;
    sonZaman = 0;
    $('[data-is="oynat"]').setAttribute('aria-pressed', String(oynuyor));
    iste();
  });
  $<HTMLInputElement>('[data-fkutu]').addEventListener('input', (e) => {
    D.f = (e.target as HTMLInputElement).value;
    if (ornekSec) ornekSec.value = '';
    sagOtomatik = true;
    derle();
    iste();
  });
  $('[data-parametreler]').addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    const p = t.dataset.pk ?? t.dataset.ps;
    if (!p || t.value === '' || !Number.isFinite(+t.value)) return;
    D.p[p] = +t.value;
    bagla();
    iste();
  });
  $$<HTMLButtonElement>('[data-izgara]').forEach((d) =>
    d.addEventListener('click', () => {
      D.izgara = D.izgara === d.dataset.izgara ? null : (d.dataset.izgara as Izgara);
      sagOtomatik = true;
      iste();
    }),
  );
  $$<HTMLButtonElement>('[data-sekil]').forEach((d) =>
    d.addEventListener('click', () => {
      const s = d.dataset.sekil as Sekil;
      D.sekil[s] = !D.sekil[s];
      sagOtomatik = true;
      iste();
    }),
  );
  $$<HTMLButtonElement>('[data-katman]').forEach((d) =>
    d.addEventListener('click', () => {
      const a = d.dataset.katman as Katman;
      D.katman[a] = !D.katman[a];
      iste();
    }),
  );
  $('[data-is="ciz"]').addEventListener('click', () => {
    D.kalem = !D.kalem;
    iste(false);
  });
  $('[data-is="sil"]').addEventListener('click', () => {
    D.cizim = [];
    sagOtomatik = true;
    iste();
  });
  $('[data-is="sigdir"]').addEventListener('click', () => {
    sagOtomatik = true;
    iste();
  });
  ornekSec?.addEventListener('change', () => {
    const o = kOrnekBul(ornekSec.value);
    if (!o) {
      D.mod = 'donusum';
      iste();
      $<HTMLInputElement>('[data-fkutu]').focus();
      return;
    }
    ornekYukle(o);
    derle();
    iste();
  });
  new ResizeObserver(() => iste(false)).observe($('[data-sahne]'));

  // ------------------------------------------------------------------------------- Başlangıç
  const o = kOrnekBul(ayar.ornek) ?? KORNEKLER[0];
  ornekYukle(o);
  if (ayar.f !== undefined) {
    D.mod = 'donusum';
    D.f = ayar.f;
    D.gorunum = ayar.alan ? 'alan' : 'iki';
    if (ayar.alan) D.izgara = null;
  }
  if (ayar.mod && o.mod !== ayar.mod) {
    D.mod = ayar.mod;
    // Sayılar örneği dönüşüm moduyla açılmak istenirse makul bir fonksiyon
    if (D.mod === 'donusum' && ayar.f === undefined) D.f = 'z^2';
  }
  const adresten = adrestenOku();
  if (adresten && ornekSec) {
    const es = KORNEKLER.find((x) =>
      x.mod === D.mod && D.mod === 'donusum' ? x.f === D.f && !!x.alan === (D.gorunum === 'alan') : x.mod === D.mod && x.islem === D.islem,
    );
    ornekSec.value = es?.id ?? '';
  }
  derle();
  kontrolleriYaz();
  iste(false);
  if (kab.tekBasina) setTimeout(adresYaz, 50);
}
