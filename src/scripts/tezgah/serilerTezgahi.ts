// Seriler aracının arayüzü. Hesap seriler.ts ve karmasikDuzlem.ts'te (saf); burada DOM ve çizim.
import katex from 'katex';
import { tuvalHazirla, renkler, Eksen, YAZI_HUD, type Renkler } from '../sim/grafik';
import { kabuk } from './kabuk';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudKutusu, hudYaz } from '../gorsel/hud';
import { notlariYardimaAl } from './ortak';
import { Duzlem, gorYaz, gorOku, type Tutamak } from './duzlem2b';
import { latexYaz, adlar } from '../mat/index';
import { k, mutlak, cikar, kTaylorKatsayilari, kTaylorDeger, kTex, kMetin, KSeriYok, type K, type KSeri } from '../mat/karmasik';
import { kFonksiyonDerle, tekilNoktalar, dalKesikleri, alanRengi, type KDerli, type KF, type Tekil, type Parametreler } from './karmasikDuzlem';
import { terimDerle, seriIncele, katsayidanYaricap, sOrnekBul, SORNEKLER, type TerimDerli, type SeriAnaliz, type SMod, type SOrnek, type KatsayiYaricap } from './seriler';

interface Ayar {
  ornek: string;
  mod: SMod;
  a?: string;
  f?: string;
}
type Arka = 'f' | 't' | 'hata';

const tex = (s: string, blok = false) => katex.renderToString(s, { throwOnError: false, displayMode: blok });
const html = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const sayi = (x: number, b = 6) => (Number.isFinite(x) ? String(+x.toPrecision(b)).replace('-', '−') : Number.isNaN(x) ? '—' : x > 0 ? '∞' : '−∞');
const sayiTex = (x: number, b = 6) => {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? '\\text{—}' : x > 0 ? '\\infty' : '-\\infty';
  const a = Math.abs(x);
  if (a !== 0 && (a >= 1e6 || a < 1e-4)) {
    const [m, e] = x.toExponential(b - 1).split('e');
    return `${+m}\\cdot 10^{${+e}}`;
  }
  return String(+x.toPrecision(b));
};
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ALT = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d]);

/** |f − Tₙ| için renk: 10⁻¹⁰ siyah → mavi → camgöbeği → turuncu → 10² beyaz */
function hataRengi(e: number): [number, number, number] {
  if (!Number.isFinite(e)) return [255, 255, 255];
  const t = kis((Math.log10(Math.max(e, 1e-300)) + 10) / 12, 0, 1);
  const D: [number, [number, number, number]][] = [
    [0, [4, 6, 18]],
    [0.4, [30, 60, 150]],
    [0.62, [40, 170, 190]],
    [0.8, [240, 150, 60]],
    [1, [255, 255, 255]],
  ];
  for (let i = 1; i < D.length; i++)
    if (t <= D[i][0]) {
      const [t0, a] = D[i - 1];
      const [t1, b] = D[i];
      const u = (t - t0) / (t1 - t0);
      return [0, 1, 2].map((j) => Math.round(a[j] + (b[j] - a[j]) * u)) as [number, number, number];
    }
  return [255, 255, 255];
}

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const kab = kabuk(kok);
  const ayar = JSON.parse(kok.dataset.ayar!) as Ayar;
  const ornekSec = kok.closest('[data-arac]')?.querySelector<HTMLSelectElement>('[data-ornek]') ?? null;
  const imlecEl = $('[data-imlec]');
  const tuvalS = $<HTMLCanvasElement>('[data-tuval="sayi"]');
  const ctxS = tuvalS.getContext('2d')!;
  const duz = new Duzlem($<HTMLCanvasElement>('[data-tuval="kuvvet"]'), { cx: 0, cy: 0, s: 0.01 });
  let kutu: [number, number, number, number] | null = [-2.4, 2.4, -2, 2];

  const D = {
    mod: ayar.mod,
    a: '1/n',
    b: '',
    n0: 1,
    N: 40,
    p: {} as Parametreler,
    f: '1/(1 + z^2)',
    n: 10,
    merkez: k(0),
    arka: 'f' as Arka,
  };
  let ornek: SOrnek | null = null;

  // ------------------------------------------------------------------------------- Örnek ve adres
  function ornekYukle(o: SOrnek) {
    ornek = o;
    D.mod = o.mod;
    Object.assign(D.p, o.parametreler ?? {});
    if (o.mod === 'sayi') {
      D.a = o.a ?? '';
      D.b = o.b ?? '';
      D.n0 = o.n0 ?? 1;
      D.N = o.N ?? 40;
    } else {
      D.f = o.f ?? 'exp(z)';
      D.merkez = k(...(o.merkez ?? [0, 0]));
      D.n = o.derece ?? 10;
      kutu = o.gor ?? [-2.4, 2.4, -2, 2];
    }
  }
  function adrestenOku(): boolean {
    const u = kab.oku();
    if (!u || !u.has('m')) return false;
    ornek = null;
    D.mod = u.get('m') === 'kuvvet' ? 'kuvvet' : 'sayi';
    for (const [a, v] of u) if (a.startsWith('p.') && Number.isFinite(+v)) D.p[a.slice(2)] = +v;
    if (D.mod === 'sayi') {
      D.a = u.get('a') ?? D.a;
      D.b = u.get('b') ?? '';
      if (u.has('n0')) D.n0 = kis(Math.round(+u.get('n0')! || 0), 0, 10);
      if (u.has('N')) D.N = kis(Math.round(+u.get('N')! || 40), 5, 200);
    } else {
      D.f = u.get('f') ?? D.f;
      if (u.has('n')) D.n = kis(Math.round(+u.get('n')! || 0), 0, 40);
      const a = (u.get('a') ?? '').split(',').map(Number);
      if (a.length === 2 && a.every(Number.isFinite)) D.merkez = k(a[0], a[1]);
      const ar = u.get('bg');
      if (ar === 'f' || ar === 't' || ar === 'hata') D.arka = ar;
      const v = gorOku(u.get('v'));
      if (v) {
        duz.gor = v;
        kutu = null;
      }
    }
    return true;
  }
  function adresYaz() {
    const q = new URLSearchParams();
    q.set('m', D.mod);
    const ps = D.mod === 'sayi' ? [...new Set([...(ta?.parametreler ?? []), ...(tb?.parametreler ?? [])])] : (derli?.parametreler ?? []);
    for (const p of ps) q.set('p.' + p, String(+(D.p[p] ?? 1).toPrecision(5)));
    if (D.mod === 'sayi') {
      q.set('a', D.a);
      if (D.b.trim()) q.set('b', D.b);
      q.set('n0', String(D.n0));
      q.set('N', String(D.N));
    } else {
      q.set('f', D.f);
      q.set('n', String(D.n));
      q.set('a', `${+D.merkez.re.toPrecision(5)},${+D.merkez.im.toPrecision(5)}`);
      if (D.arka !== 'f') q.set('bg', D.arka);
      if (duz.w) q.set('v', gorYaz(duz.gor));
    }
    kab.yaz(q);
  }

  // ------------------------------------------------------------------------------- Derleme ve hesap
  let ta: TerimDerli | null = null;
  let tb: TerimDerli | null = null;
  let derli: KDerli | null = null;
  let f: KF | null = null;
  let analizA: SeriAnaliz | null = null;
  let analizB: SeriAnaliz | null = null;
  let kats: KSeri = [];
  let katsHata = '';
  let yaricap: KatsayiYaricap | null = null;
  let tekiller: { anahtar: string; liste: Tekil[]; kesik: number[]; bolge: { x0: number; x1: number; y0: number; y1: number } } | null = null;

  function kutuHata(ad: string, e: unknown | null, latex = '') {
    const h = $(`[data-hata="${ad}"]`);
    h.hidden = !e;
    h.textContent = e ? ((e as { goster?: () => string }).goster?.() ?? String(e)) : '';
    $(`[data-onizleme="${ad}"]`).innerHTML = latex ? tex(latex) : '';
  }
  function derle() {
    if (D.mod === 'sayi') {
      try {
        ta = terimDerle(D.a);
        kutuHata('a', null, `a_n = ${ta.latex}`);
      } catch (e) {
        ta = null;
        kutuHata('a', e);
      }
      tb = null;
      if (D.b.trim())
        try {
          tb = terimDerle(D.b);
          kutuHata('b', null, `b_n = ${tb.latex}`);
        } catch (e) {
          kutuHata('b', e);
        }
      else kutuHata('b', null);
    } else {
      try {
        derli = kFonksiyonDerle(D.f);
        kutuHata('f', null, `f(z) = ${derli.latex}`);
      } catch (e) {
        derli = null;
        kutuHata('f', e);
      }
    }
    const ps = D.mod === 'sayi' ? [...new Set([...(ta?.parametreler ?? []), ...(tb?.parametreler ?? [])])] : (derli?.parametreler ?? []);
    for (const p of ps) if (!(p in D.p)) D.p[p] = 1;
    parametreleriKur(ps);
    hesapla();
  }
  function hesapla() {
    alanAnahtar = '';
    if (D.mod === 'sayi') {
      analizA = ta ? seriIncele(ta.bagla(D.p), D.n0, D.N) : null;
      analizB = tb ? seriIncele(tb.bagla(D.p), D.n0, D.N) : null;
      return;
    }
    f = derli ? derli.bagla(D.p) : null;
    tekiller = null;
    katsayilar();
  }
  function katsayilar() {
    kats = [];
    yaricap = null;
    katsHata = '';
    if (!derli) return;
    try {
      const deg = Object.fromEntries(Object.entries(D.p).map(([x, v]) => [x, k(v)]));
      const uzun = kTaylorKatsayilari(derli.agac, D.merkez, 120, deg);
      kats = uzun.slice(0, D.n + 1);
      if (uzun.every((c) => Number.isFinite(c.re) && Number.isFinite(c.im))) yaricap = katsayidanYaricap(uzun);
      else katsHata = 'Merkez bir tekil noktada (kutup ya da dal noktası): orada Taylor serisi yok. Merkezi kaydır.';
    } catch (e) {
      katsHata = e instanceof KSeriYok ? e.neden : String(e);
    }
    alanAnahtar = '';
  }
  /** Tekil noktalar görünen bölgenin biraz dışına kadar aranır; görünüm değişince ince geçişte yenilenir */
  function tekilleriHesapla() {
    if (!derli) return;
    const b = duz.bolge;
    const W = b.x1 - b.x0;
    const H = b.y1 - b.y0;
    const bolge = { x0: b.x0 - W * 0.3, x1: b.x1 + W * 0.3, y0: b.y0 - H * 0.3, y1: b.y1 + H * 0.3 };
    const anahtar = [D.f, JSON.stringify(D.p), bolge.x0, bolge.x1, bolge.y0, bolge.y1].join('|');
    if (tekiller?.anahtar === anahtar) return;
    let liste: Tekil[] = [];
    let kesik: number[] = [];
    try {
      liste = tekilNoktalar(derli.agac, D.p, bolge, 64);
      kesik = dalKesikleri(derli.agac, D.p, b, 140);
    } catch {
      /* hesaplanamadı: boş */
    }
    tekiller = { anahtar, liste, kesik, bolge };
  }
  const T = (z: K) => kTaylorDeger(kats, D.merkez, z);

  let paramAdlari = '';
  function parametreleriKur(adlar: string[]) {
    const yer = $('[data-parametreler]');
    if (adlar.join(',') === paramAdlari) return;
    paramAdlari = adlar.join(',');
    yer.innerHTML = adlar
      .map((p) => {
        const e = html(p);
        const v = D.p[p] ?? 1;
        return `<label class="sr-param"><span class="sr-pad">${tex(latexYaz({ tur: 'ad', ad: p, bas: 0, son: 0 }))}</span>
          <input type="range" data-pk="${e}" min="${Math.min(-3, v)}" max="${Math.max(3, v)}" step="0.01" value="${v}" aria-label="${e} parametresi" />
          <input type="number" data-ps="${e}" step="0.01" value="${+v.toPrecision(5)}" aria-label="${e} değeri" /></label>`;
      })
      .join('');
  }

  // ------------------------------------------------------------------------------- Çizim: sayı serileri
  let R: Renkler;
  let renk = { a: '', b: '', c: '' };
  let eksen = new Eksen({ x: [0, 1], y: [0, 1] });
  let fare: { px: number; py: number } | null = null;

  function sayiCiz() {
    const [w, h] = tuvalHazirla(tuvalS, ctxS);
    if (!w) return;
    const seriler = [analizA, analizB].filter((x): x is SeriAnaliz => !!x);
    const ys: number[] = [0];
    for (const s of seriler) {
      ys.push(...s.terimler, ...s.kismi);
      if (s.toplam !== undefined && Number.isFinite(s.toplam)) ys.push(s.toplam);
    }
    const sonlu = ys.filter(Number.isFinite);
    let y0 = Math.min(...sonlu);
    let y1 = Math.max(...sonlu);
    if (y1 - y0 < 1e-9) [y0, y1] = [y0 - 1, y1 + 1];
    const pay = (y1 - y0) * 0.08;
    eksen = new Eksen({ x: [D.n0 - 0.7, D.n0 + D.N - 0.3], y: [y0 - pay, y1 + pay], bosluk: [10, 12, 22, 46] }).boyut(w, h);
    eksen.ciz(ctxS, R, { xAd: 'n' });
    ctxS.save();
    ctxS.beginPath();
    ctxS.rect(eksen.sol, eksen.ust, eksen.sag - eksen.sol, eksen.alt - eksen.ust);
    ctxS.clip();
    const iki = seriler.length === 2;
    const genislik = Math.max(1, ((eksen.sag - eksen.sol) / D.N) * (iki ? 0.36 : 0.6));
    [analizA, analizB].forEach((s, j) => {
      if (!s) return;
      const r = j === 0 ? renk.a : renk.b;
      const kay = iki ? (j === 0 ? -0.5 : 0.5) * genislik : 0;
      // Alterne seride kısmi toplamlar iki yandan sıkışıyor: ardışık iki toplam arasını boya
      if (s.alterne && s.karar === 'yakinsak') {
        ctxS.save();
        ctxS.fillStyle = r;
        ctxS.globalAlpha = 0.12;
        ctxS.beginPath();
        const ust: [number, number][] = [];
        const alt: [number, number][] = [];
        for (let i = 0; i + 1 < s.kismi.length; i++) {
          const x = eksen.px(s.n0 + i + 0.5);
          ust.push([x, eksen.py(Math.max(s.kismi[i], s.kismi[i + 1]))]);
          alt.push([x, eksen.py(Math.min(s.kismi[i], s.kismi[i + 1]))]);
        }
        [...ust, ...alt.reverse()].forEach(([x, y], i) => (i ? ctxS.lineTo(x, y) : ctxS.moveTo(x, y)));
        ctxS.closePath();
        ctxS.fill();
        ctxS.restore();
      }
      // Terimler: çubuk
      ctxS.save();
      ctxS.fillStyle = r;
      ctxS.globalAlpha = 0.45;
      s.terimler.forEach((v, i) => {
        if (!Number.isFinite(v)) return;
        const x = eksen.px(s.n0 + i) + kay - genislik / 2;
        const ya = eksen.py(0);
        const yb = kis(eksen.py(v), -1e4, 1e4);
        ctxS.fillRect(x, Math.min(ya, yb), genislik, Math.max(1, Math.abs(yb - ya)));
      });
      ctxS.restore();
      // Kısmi toplamlar: çizgi + nokta
      ctxS.save();
      ctxS.strokeStyle = r;
      ctxS.lineWidth = 1.2;
      ctxS.globalAlpha = 0.6;
      ctxS.beginPath();
      s.kismi.forEach((v, i) => (i ? ctxS.lineTo(eksen.px(s.n0 + i), eksen.py(v)) : ctxS.moveTo(eksen.px(s.n0 + i), eksen.py(v))));
      ctxS.stroke();
      ctxS.globalAlpha = 1;
      ctxS.fillStyle = r;
      const rn = Math.max(1.6, Math.min(3.5, genislik * 0.5));
      s.kismi.forEach((v, i) => {
        ctxS.beginPath();
        ctxS.arc(eksen.px(s.n0 + i), eksen.py(v), rn, 0, 2 * Math.PI);
        ctxS.fill();
      });
      ctxS.restore();
      // Toplam (tahmin) ve bilinen
      const bilinen = j === 0 ? ornekBilinen('a') : ornekBilinen('b');
      const hedef = bilinen ? bilinen[1] : s.karar === 'yakinsak' ? s.toplam : undefined;
      if (hedef !== undefined && Number.isFinite(hedef)) {
        yatay(hedef, r, [6, 4]);
        etiket(`${bilinen ? bilinen[0].replace('\\pi', 'π').replace('\\ln ', 'ln ') + ' = ' : 'S ≈ '}${sayi(hedef, 6)}`, eksen.sag - 6, eksen.py(hedef) - 6, r, 'right');
      }
    });
    // İmleç
    if (fare && fare.px > eksen.sol && fare.px < eksen.sag) {
      const n = Math.round(eksen.veriX(fare.px));
      const i = n - D.n0;
      if (i >= 0 && i < D.N) {
        ctxS.save();
        ctxS.strokeStyle = R.soluk;
        ctxS.globalAlpha = 0.4;
        ctxS.setLineDash([2, 4]);
        ctxS.beginPath();
        ctxS.moveTo(Math.round(eksen.px(n)) + 0.5, eksen.ust);
        ctxS.lineTo(Math.round(eksen.px(n)) + 0.5, eksen.alt);
        ctxS.stroke();
        ctxS.restore();
        const satir = [`n = ${n}`];
        if (analizA) satir.push(`a${ALT(n)} = ${sayi(analizA.terimler[i], 6)}`, `S${ALT(n)} = ${sayi(analizA.kismi[i], 8)}`);
        if (analizB) satir.push(`b${ALT(n)} = ${sayi(analizB.terimler[i], 6)}`, `T${ALT(n)} = ${sayi(analizB.kismi[i], 8)}`);
        imlecGoster(satir, fare.px, fare.py);
      }
    }
    ctxS.restore();
    oranGrafigi();
  }
  function yatay(y: number, r: string, kesik: number[]) {
    ctxS.save();
    ctxS.strokeStyle = r;
    ctxS.setLineDash(kesik);
    ctxS.lineWidth = 1.2;
    ctxS.beginPath();
    ctxS.moveTo(eksen.sol, Math.round(eksen.py(y)) + 0.5);
    ctxS.lineTo(eksen.sag, Math.round(eksen.py(y)) + 0.5);
    ctxS.stroke();
    ctxS.restore();
  }
  function etiket(m: string, x: number, y: number, r: string, hiza: CanvasTextAlign = 'left', c = ctxS) {
    c.save();
    c.font = YAZI_HUD;
    c.textAlign = hiza;
    c.lineWidth = 3;
    c.strokeStyle = R.zemin;
    c.strokeText(m, x, y);
    c.fillStyle = r;
    c.fillText(m, x, y);
    c.restore();
  }
  function ornekBilinen(hangi: 'a' | 'b'): [string, number] | undefined {
    if (!ornek || ornek.mod !== 'sayi') return undefined;
    if (hangi === 'a' && ornek.a === D.a && !ornek.parametreler) return ornek.bilinen;
    if (hangi === 'b' && ornek.b === D.b) return ornek.bilinenB;
    return undefined;
  }
  function oranGrafigi() {
    const c = $<HTMLCanvasElement>('[data-grafik="oran"]');
    const x = c.getContext('2d')!;
    const [w, h] = tuvalHazirla(c, x);
    if (!w) return;
    const e = new Eksen({ x: [D.n0, D.n0 + D.N], y: [0, 2], bosluk: [8, 10, 20, 30] }).boyut(w, h);
    e.ciz(x, R, { xAd: 'n' });
    x.save();
    x.beginPath();
    x.rect(e.sol, e.ust, e.sag - e.sol, e.alt - e.ust);
    x.clip();
    x.strokeStyle = R.metin;
    x.globalAlpha = 0.6;
    x.setLineDash([4, 4]);
    x.beginPath();
    x.moveTo(e.sol, e.py(1));
    x.lineTo(e.sag, e.py(1));
    x.stroke();
    x.globalAlpha = 1;
    [analizA, analizB].forEach((s, j) => {
      if (!s) return;
      const cizgiler: [number[], number[]][] = [
        [s.oran, []],
        [s.kok, [3, 3]],
      ];
      for (const [dizi, kesik] of cizgiler) {
        x.strokeStyle = j === 0 ? renk.a : renk.b;
        x.lineWidth = 1.6;
        x.setLineDash(kesik);
        x.beginPath();
        let kalem = false;
        dizi.forEach((v, i) => {
          if (!Number.isFinite(v)) return void (kalem = false);
          const px = e.px(s.n0 + i);
          const py = kis(e.py(v), -50, h + 50);
          kalem ? x.lineTo(px, py) : x.moveTo(px, py);
          kalem = true;
        });
        x.stroke();
      }
    });
    x.restore();
    x.setLineDash([]);
    etiket('— |aₙ₊₁/aₙ|   ┄ |aₙ|^(1/n)', e.sol + 6, e.ust + 11, R.soluk, 'left', x);
  }

  // ------------------------------------------------------------------------------- Çizim: kuvvet serileri
  const ekran = document.createElement('canvas');
  const ekranCtx = ekran.getContext('2d')!;
  let alanAnahtar = '';
  let inceZaman = 0;
  let tutamaklar: Tutamak[] = [];
  let imlecZ: { z: K; px: number; py: number } | null = null;

  function boya(adim: number) {
    const W = Math.ceil(duz.w);
    const H = Math.ceil(duz.h);
    if (ekran.width !== W || ekran.height !== H) {
      ekran.width = W;
      ekran.height = H;
    }
    const img = ekranCtx.createImageData(W, H);
    const b = duz.bolge;
    const kullan = D.arka === 'f' || !kats.length ? 'f' : D.arka;
    for (let j = 0; j < H; j += adim) {
      const y = b.y1 - ((j + adim / 2) / H) * (b.y1 - b.y0);
      for (let i = 0; i < W; i += adim) {
        const x = b.x0 + ((i + adim / 2) / W) * (b.x1 - b.x0);
        const z = { re: x, im: y };
        const c = kullan === 'f' ? alanRengi(f!(z)) : kullan === 't' ? alanRengi(T(z)) : hataRengi(mutlak(cikar(f!(z), T(z))));
        for (let jj = j; jj < Math.min(H, j + adim); jj++)
          for (let ii = i; ii < Math.min(W, i + adim); ii++) {
            const o = (jj * W + ii) * 4;
            img.data[o] = c[0];
            img.data[o + 1] = c[1];
            img.data[o + 2] = c[2];
            img.data[o + 3] = 255;
          }
      }
    }
    ekranCtx.putImageData(img, 0, 0);
  }
  function kuvvetCiz() {
    tutamaklar = [];
    if (!duz.hazirla()) return;
    if (kutu) {
      duz.sigdir({ x0: kutu[0], x1: kutu[1], y0: kutu[2], y1: kutu[3] });
      kutu = null;
    }
    if (f) {
      const b = duz.bolge;
      const anahtar = [D.f, JSON.stringify(D.p), D.arka, D.n, D.merkez.re, D.merkez.im, b.x0, b.x1, b.y0, b.y1, duz.w, duz.h].join('|');
      if (anahtar !== alanAnahtar) {
        alanAnahtar = anahtar;
        boya(3);
        clearTimeout(inceZaman);
        inceZaman = window.setTimeout(() => {
          if (anahtar !== alanAnahtar) return;
          boya(1);
          tekilleriHesapla();
          iste(false);
        }, 160);
      }
      duz.ctx.save();
      duz.ctx.imageSmoothingEnabled = false;
      duz.ctx.drawImage(ekran, 0, 0, ekran.width, ekran.height, 0, 0, duz.w, duz.h);
      duz.ctx.restore();
    }
    duz.eksen(R, ['Re', 'Im'], false);
    const a = D.merkez;
    const t = tekiller;
    if (t) {
      if (t.kesik.length) {
        const p: number[][] = [];
        for (let j = 0; j < t.kesik.length; j += 4) p.push(t.kesik.slice(j, j + 4));
        duz.cizgiler(p, R.metin, 1.6, 0.7, [6, 4]);
      }
      for (const s of t.liste) tekilIsaret(s);
      const enYakin = enYakinTekil();
      if (enYakin) {
        const [s, Rt] = enYakin;
        duz.cember(a, Rt, renk.c, 3, [], 0.95);
        duz.cember(a, Rt, R.zemin, 1, [], 0.6);
        duz.cizgiler([[a.re, a.im, s.z.re, s.z.im]], R.metin, 1.4, 0.9, [3, 3]);
        duz.etiket(`R = ${sayi(Rt, 5)}`, duz.px((a.re + s.z.re) / 2) + 6, duz.py((a.im + s.z.im) / 2) - 6, R.metin, R.zemin);
      }
    }
    if (yaricap && Number.isFinite(yaricap.R) && yaricap.R < 1e6) duz.cember(a, yaricap.R, R.metin, 1.2, [2, 5], 0.8);
    duz.nokta(a, R.zemin, 7.5);
    duz.nokta(a, R.metin, 5.5);
    duz.etiket('a', duz.px(a.re) + 9, duz.py(a.im) - 8, R.metin, R.zemin);
    tutamaklar.push({ ad: 'a', px: duz.px(a.re), py: duz.py(a.im) });
    if (imlecZ && f) {
      const z = imlecZ.z;
      const fz = f(z);
      const satir = [`z = ${kMetin(z)}`, `f(z) = ${kMetin(fz)}`];
      if (kats.length) {
        const tz = T(z);
        satir.push(`T${ALT(D.n)}(z) = ${kMetin(tz)}`, `|f − T${ALT(D.n)}| = ${sayi(mutlak(cikar(fz, tz)), 3)}`, `|z − a| = ${sayi(mutlak(cikar(z, a)), 4)}`);
      }
      imlecGoster(satir, imlecZ.px, imlecZ.py);
    }
  }
  function enYakinTekil(): [Tekil, number] | null {
    if (!tekiller) return null;
    let en: [Tekil, number] | null = null;
    for (const s of tekiller.liste) {
      const d = mutlak(cikar(s.z, D.merkez));
      if (d > 1e-9 && (!en || d < en[1])) en = [s, d];
    }
    return en;
  }
  function tekilIsaret(s: Tekil) {
    const x = duz.px(s.z.re);
    const y = duz.py(s.z.im);
    const c = duz.ctx;
    c.save();
    c.lineWidth = 2.4;
    c.strokeStyle = R.zemin;
    c.fillStyle = R.metin;
    c.beginPath();
    if (s.tur === 'kutup') {
      for (const [w, r] of [
        [4.2, R.zemin],
        [2, R.metin],
      ] as const) {
        c.lineWidth = w;
        c.strokeStyle = r;
        c.beginPath();
        c.moveTo(x - 6, y - 6);
        c.lineTo(x + 6, y + 6);
        c.moveTo(x + 6, y - 6);
        c.lineTo(x - 6, y + 6);
        c.stroke();
      }
    } else if (s.tur === 'dal') {
      c.moveTo(x, y - 7);
      c.lineTo(x + 7, y);
      c.lineTo(x, y + 7);
      c.lineTo(x - 7, y);
      c.closePath();
      c.fill();
      c.lineWidth = 1.6;
      c.stroke();
    } else {
      c.arc(x, y, 6, 0, 2 * Math.PI);
      c.fill();
      c.lineWidth = 2;
      c.stroke();
      c.beginPath();
      c.arc(x, y, 2.5, 0, 2 * Math.PI);
      c.fillStyle = R.zemin;
      c.fill();
    }
    c.restore();
  }

  function imlecGoster(satirlar: string[], px: number, py: number) {
    imlecEl.textContent = '';
    for (const s of satirlar) {
      const d = document.createElement('div');
      d.textContent = s;
      imlecEl.appendChild(d);
    }
    imlecEl.hidden = false;
    const W = $('[data-sahne]').clientWidth;
    const H = $('[data-sahne]').clientHeight;
    let x = px + 14;
    let y = py + 14;
    if (x + imlecEl.offsetWidth > W - 4) x = px - imlecEl.offsetWidth - 14;
    if (y + imlecEl.offsetHeight > H - 4) y = py - imlecEl.offsetHeight - 14;
    imlecEl.style.left = `${Math.max(4, x)}px`;
    imlecEl.style.top = `${Math.max(4, y)}px`;
  }

  // ------------------------------------------------------------------------------- HUD (v0.14)
  // Sₙ, kalan ve karar sahnenin içinde; kuvvet serisinde yakınsaklık yarıçapı ve terim sayısı.
  const hudYer = document.createElement('div');
  hudYer.className = 'hud-kutular tz-hud tz-hud-2b';
  const hudSeri = (id: string, nokta: string) => hudKutusu('', [{ ad: 'Sₙ', id: id + 's', sonuc: true }, { ad: 'kalan', id: id + 'k' }, { ad: 'karar', id: id + 'd' }], { nokta });
  const hudKutuA = hudSeri('a', 'var(--sr-a)');
  const hudKutuB = hudSeri('b', 'var(--sr-b)');
  const hudKutuR = hudKutusu('Yakınsaklık diski', [{ ad: 'R', id: 'R', sonuc: true }, { ad: 'terim n', id: 'n' }], { nokta: 'var(--sr-c)' });
  $('[data-sahne]').append(hudYer);
  const KARAR_AD: Record<string, string> = { yakinsak: 'yakınsak', iraksak: 'ıraksak' };
  function hudSeriYaz(kutu: HTMLElement, id: string, ad: string, a: SeriAnaliz, S: string) {
    kutu.querySelector('.hud-kutu-bas')!.textContent = ad;
    kutu.querySelector('.hud-satir > span')!.textContent = `${S}ₙ`;
    const son = a.kismi[a.kismi.length - 1];
    hudYaz(hudYer, { [id + 's']: son, [id + 'k']: a.karar === 'yakinsak' && a.toplam !== undefined ? a.toplam - son : '—', [id + 'd']: KARAR_AD[a.karar] ?? 'belirsiz' });
  }
  function hudGuncelle() {
    const goster: HTMLElement[] = [];
    if (D.mod === 'sayi') {
      if (analizA && ta) (hudSeriYaz(hudKutuA, 'a', 'aₙ serisi', analizA, 'S'), goster.push(hudKutuA));
      if (analizB && tb) (hudSeriYaz(hudKutuB, 'b', 'bₙ serisi', analizB, 'T'), goster.push(hudKutuB));
    } else if (derli && f) {
      goster.push(hudKutuR);
      const Rv = yaricap && Number.isFinite(yaricap.R) ? yaricap.R : yaricap?.R === Infinity ? '∞' : '—';
      hudYer.replaceChildren(hudKutuR);
      hudYaz(hudYer, { R: Rv, n: D.n });
      return;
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

  function seriPaneli(s: SeriAnaliz, t: TerimDerli, ad: 'a' | 'b'): string {
    const S = ad === 'a' ? 'S' : 'T';
    const r: string[] = [`<h4 style="--renk: ${ad === 'a' ? renk.a : renk.b}">${ad === 'a' ? 'aₙ' : 'bₙ'} SERİSİ</h4>`];
    r.push(satir(`\\displaystyle\\sum_{n=${s.n0}}^{\\infty} ${t.latex}`));
    const N = s.n0 + s.kismi.length - 1;
    r.push(satir(`${S}_{${N}} = ${sayiTex(s.kismi[s.kismi.length - 1], 10)}`));
    r.push(not(s.karar === 'yakinsak' ? '<b>Yakınsak.</b> ' + s.neden : s.karar === 'iraksak' ? '<b>Iraksak.</b> ' + s.neden : s.neden));
    if (s.karar === 'yakinsak' && s.toplam !== undefined) {
      r.push(satir(`\\sum \\approx ${sayiTex(s.toplam, 12)}`));
      const b = ornekBilinen(ad);
      if (b) r.push(satir(`${b[0]} = ${sayiTex(b[1], 12)}`), not(`Fark ${sayi(Math.abs(s.toplam - b[1]), 2)} (${s.Nb} terimle).`));
      else r.push(not(`Tahmin ${s.Nb} terimden${s.p && s.p > 1 && !s.alterne ? ' ve kuyruk düzeltmesinden' : ''}.`));
    }
    if (s.oranLimit !== null) r.push(not(`n büyükken |aₙ₊₁/aₙ| ≈ ${sayi(s.oranLimit, 5)}, |aₙ|^(1/n) ≈ ${sayi(s.kokLimit ?? NaN, 5)}${s.p !== null && Number.isFinite(s.p) ? `, |aₙ| ≈ C/n^${sayi(s.p, 3)}` : ''}.`));
    return r.join('');
  }

  function kuvvetPaneli(): string {
    if (!derli || !f) return not('Önce bir fonksiyon yaz.', 'uyari');
    const r: string[] = [satir(`f(z) = ${derli.latex}`)];
    const a = D.merkez;
    if (katsHata) return r.concat(not(katsHata, 'uyari')).join('');
    // Tₙ'nin ilk birkaç terimi
    const za =
      mutlak(a) < 1e-12
        ? 'z'
        : a.im === 0
          ? a.re > 0
            ? `(z - ${sayiTex(a.re, 5)})`
            : `(z + ${sayiTex(-a.re, 5)})`
          : `(z - (${kTex(a, 4)}))`;
    const terimler: string[] = [];
    for (let j = 0; j < kats.length && terimler.length < 4; j++) {
      const c = kats[j];
      if (mutlak(c) < 1e-13) continue;
      const kat = c.im === 0 ? sayiTex(c.re, 5) : `(${kTex(c, 4)})`;
      terimler.push(j === 0 ? kat : `${kat === '1' ? '' : kat === '-1' ? '-' : kat}\\,${za}${j > 1 ? `^{${j}}` : ''}`);
    }
    r.push(satir(`T_{${D.n}}(z) = ${terimler.join(' + ').replace(/\+ -/g, '- ') || '0'}${kats.length > 0 && terimler.length >= 4 ? ' + \\dots' : ''}`));
    const en = enYakinTekil();
    const TUR: Record<string, string> = { kutup: 'kutup', dal: 'dal noktası', esasli: 'esaslı tekil nokta' };
    if (!tekiller) r.push(not('Tekil noktalar aranıyor…'));
    else if (en) {
      const [s, d] = en;
      r.push(`<h4>TEKİL NOKTALARDAN</h4>`, satir(`R = |a - z_*| = ${sayiTex(d, 6)}`), not(`En yakın tekil nokta z* = ${kMetin(s.z, 5)}, ${TUR[s.tur]}${s.mertebe && s.mertebe > 1 ? ` (${s.mertebe}. mertebe)` : ''}. Disk orada bitiyor: daha büyük bir diskte f'nin içinde sonsuza giden ya da çok değerli olan bir nokta kalırdı.`));
      const digerleri = tekiller.liste.length - 1;
      if (digerleri > 0) r.push(not(`Aranan bölgede ${digerleri} tekil nokta daha var (× kutup, ◆ dal noktası, ◉ esaslı).`));
    } else {
      const b = tekiller.bolge;
      const enAz = Math.min(a.re - b.x0, b.x1 - a.re, a.im - b.y0, b.y1 - a.im);
      r.push(`<h4>TEKİL NOKTALARDAN</h4>`, not(`Aranan bölgede tekil nokta yok: R en az ${sayi(enAz, 3)}. ${yaricap?.R === Infinity ? 'Katsayılar da sonsuz diyor: f tam fonksiyon (her yerde analitik), seri her z için yakınsar.' : 'Uzaklaştırıp tekrar bak.'}`));
    }
    if (yaricap) {
      r.push(`<h4>KATSAYILARDAN</h4>`);
      if (yaricap.polinom) r.push(not('f bir polinom: belli bir dereceden sonra bütün katsayılar 0, seri her yerde f\'nin kendisi.'));
      else
        r.push(
          satir(`\\frac{1}{R} = \\limsup_{k\\to\\infty} |c_k|^{1/k} \\;\\Rightarrow\\; R \\approx ${yaricap.R === Infinity ? '\\infty' : sayiTex(yaricap.R, 4)}`),
          not(
            yaricap.R === Infinity
              ? `k = 30–60'tan ${sayi(yaricap.R1, 3)}, k = 60–120'den ${sayi(yaricap.R2, 3)}: tahmin k ile büyüyor, sınır yok.`
              : `k = 30–60'tan ${sayi(yaricap.R1, 4)}, k = 60–120'den ${sayi(yaricap.R2, 4)} (kesikli beyaz çember). Sayısal tahmin${en?.[0].tur === 'dal' ? '; dal noktasında katsayılar yavaş küçüldüğü için yavaş yaklaşıyor' : ''}.`,
          ),
        );
    }
    // Disk bir dal kesiğini geçiyor mu
    if (en && tekiller?.kesik.length) {
      const Rt = en[1];
      let gecer = false;
      for (let j = 0; j < tekiller.kesik.length && !gecer; j += 2) gecer = Math.hypot(tekiller.kesik[j] - a.re, tekiller.kesik[j + 1] - a.im) < Rt * 0.98;
      if (gecer)
        r.push(not('Disk bir dal kesiğini (kesikli beyaz çizgi) geçiyor. Seri kesiğin öbür yanında esas dala değil, fonksiyonun kesikten sürekli devam eden haline yakınsıyor; renkler orada tutmuyor. Hata arka planında görünür.', 'uyari'));
    }
    if (imlecZ) {
      const d = mutlak(cikar(imlecZ.z, a));
      const Rt = en?.[1] ?? yaricap?.R ?? Infinity;
      r.push(not(d < Rt ? `İmleç diskin içinde (|z − a| = ${sayi(d, 3)} < R): n arttıkça Tₙ(z) → f(z).` : `İmleç diskin dışında (|z − a| = ${sayi(d, 3)} > R): n arttıkça |Tₙ(z)| büyüyor, seri ıraksak.`));
    }
    return r.join('');
  }

  function paneller() {
    hudGuncelle();
    const el = $('[data-sonuc]');
    if (D.mod === 'sayi') {
      $('[data-panel-baslik]').textContent = 'SERİ';
      const p: string[] = [];
      if (analizA && ta) p.push(seriPaneli(analizA, ta, 'a'));
      else p.push(not('aₙ kutusuna bir terim yaz: 1/n^2, (-1)^n/n, r^n…', 'uyari'));
      if (analizB && tb) p.push(seriPaneli(analizB, tb, 'b'));
      yaz(el, p.join(''));
    } else {
      $('[data-panel-baslik]').textContent = 'KUVVET SERİSİ';
      yaz(el, kuvvetPaneli());
      baglantilar();
    }
  }
  function baglantilar() {
    const taban = import.meta.env.BASE_URL.replace(/\/$/, '');
    const fb = $<HTMLAnchorElement>('[data-bag="fonksiyon"]');
    const kb = $<HTMLAnchorElement>('[data-bag="karmasik"]');
    const ps = derli?.parametreler ?? [];
    // Fonksiyon çizicide: z yerine x; i ya da analitik olmayan fonksiyon varsa olmaz
    const gercek = derli && !adlar(derli.agac).has('i') && !/\b(Re|Im|conj|arg)\s*\(/.test(D.f);
    fb.hidden = !gercek;
    if (gercek) {
      const q = new URLSearchParams({ f: D.f.replace(/\bz\b/g, 'x'), m: 'taylor', sa: String(+D.merkez.re.toPrecision(6)), sn: String(Math.min(20, D.n)) });
      for (const p of ps) q.set('p.' + p, String(D.p[p]));
      fb.href = `${taban}/tezgah/fonksiyon/?${q}`;
    }
    const q = new URLSearchParams({ m: 'donusum', f: D.f, g: 'alan' });
    for (const p of ps) q.set('p.' + p, String(D.p[p]));
    kb.href = `${taban}/tezgah/karmasik/?${q}`;
  }

  // ------------------------------------------------------------------------------- Kontroller ve döngü
  function kontrolleriYaz() {
    kok.dataset.mod = D.mod;
    $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.modSec === D.mod)));
    $$<HTMLButtonElement>('[data-arka]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.arka === D.arka)));
    for (const [ad, v] of [
      ['a', D.a],
      ['b', D.b],
      ['f', D.f],
    ] as const) {
      const g = $<HTMLInputElement>(`[data-kutu="${ad}"]`);
      if (document.activeElement !== g) g.value = v;
    }
    const sayiYaz = (ad: string, v: number, c?: string) => {
      const g = $<HTMLInputElement>(`[data-girdi="${ad}"]`);
      if (document.activeElement !== g) g.value = String(v);
      if (c !== undefined) $(`[data-cikti="${ad}"]`).textContent = c;
    };
    sayiYaz('n0', D.n0);
    sayiYaz('N', D.N, String(D.N));
    sayiYaz('n', D.n, String(D.n));
    sayiYaz('ar', +D.merkez.re.toPrecision(6));
    sayiYaz('ai', +D.merkez.im.toPrecision(6));
    for (const [p, v] of Object.entries(D.p)) {
      const r = kok.querySelector<HTMLInputElement>(`[data-pk="${CSS.escape(p)}"]`);
      const s = kok.querySelector<HTMLInputElement>(`[data-ps="${CSS.escape(p)}"]`);
      if (r && document.activeElement !== r) r.value = String(v);
      if (s && document.activeElement !== s) s.value = String(+v.toPrecision(5));
    }
    $('[data-ipucu]').textContent =
      D.mod === 'sayi'
        ? 'Çubuklar terimler (aₙ), noktalar kısmi toplamlar (Sₙ). Üstüne gelince değerleri yazar.'
        : 'a noktasını sürükle · Boş yeri sürükle: kaydır · Tekerlek ya da iki parmak: yakınlaştır · Kalın çember: yakınsama diski (en yakın tekil noktaya kadar)';
  }

  let istendi = false;
  function iste(adres = true) {
    if (adres) adresYaz();
    if (istendi) return;
    istendi = true;
    requestAnimationFrame(() => {
      istendi = false;
      R = renkler(kok);
      const s = getComputedStyle(kok);
      const RS = sozlukRenkleri(kok);
    renk = { a: s.getPropertyValue('--sr-a').trim() || RS.secili, b: s.getPropertyValue('--sr-b').trim() || RS.rotasyonel, c: s.getPropertyValue('--sr-c').trim() || RS.sonuc };
      imlecEl.hidden = true;
      kontrolleriYaz();
      if (D.mod === 'sayi') sayiCiz();
      else kuvvetCiz();
      paneller();
    });
  }

  // ------------------------------------------------------------------------------- Olaylar
  duz.etkilesim({
    tutamaklar: () => tutamaklar,
    tasi(_ad, z) {
      // Yakındaki güzel sayıya yapış (0, 0.5, 1…)
      const adim = 0.05;
      const y = k(Math.round(z.re / adim) * adim, Math.round(z.im / adim) * adim);
      D.merkez = Math.hypot(duz.px(y.re) - duz.px(z.re), duz.py(y.im) - duz.py(z.im)) < 6 ? k(+y.re.toFixed(10), +y.im.toFixed(10)) : z;
      katsayilar();
      iste();
    },
    degisti: () => iste(),
    imlec(z, px, py) {
      imlecZ = z ? { z, px, py } : null;
      iste(false);
    },
  });
  tuvalS.addEventListener('pointermove', (e) => {
    const r = tuvalS.getBoundingClientRect();
    fare = { px: e.clientX - r.left, py: e.clientY - r.top };
    iste(false);
  });
  tuvalS.addEventListener('pointerleave', () => {
    fare = null;
    iste(false);
  });
  $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      if (D.mod === d.dataset.modSec) return;
      const o = SORNEKLER.find((x) => x.mod === d.dataset.modSec)!;
      ornekYukle(o);
      if (ornekSec) ornekSec.value = o.id;
      derle();
      iste();
    }),
  );
  $$<HTMLButtonElement>('[data-arka]').forEach((d) =>
    d.addEventListener('click', () => {
      D.arka = d.dataset.arka as Arka;
      iste();
    }),
  );
  for (const ad of ['a', 'b', 'f'] as const)
    $<HTMLInputElement>(`[data-kutu="${ad}"]`).addEventListener('input', (e) => {
      D[ad] = (e.target as HTMLInputElement).value;
      ornek = null;
      if (ornekSec) ornekSec.value = '';
      derle();
      iste();
    });
  $<HTMLInputElement>('[data-girdi="n0"]').addEventListener('input', (e) => {
    const v = +(e.target as HTMLInputElement).value;
    if (!Number.isInteger(v) || v < 0 || v > 10) return;
    D.n0 = v;
    hesapla();
    iste();
  });
  $<HTMLInputElement>('[data-girdi="N"]').addEventListener('input', (e) => {
    D.N = +(e.target as HTMLInputElement).value;
    hesapla();
    iste();
  });
  $<HTMLInputElement>('[data-girdi="n"]').addEventListener('input', (e) => {
    D.n = +(e.target as HTMLInputElement).value;
    katsayilar();
    iste();
  });
  for (const ad of ['ar', 'ai'] as const)
    $<HTMLInputElement>(`[data-girdi="${ad}"]`).addEventListener('input', (e) => {
      const v = +(e.target as HTMLInputElement).value;
      if ((e.target as HTMLInputElement).value === '' || !Number.isFinite(v)) return;
      D.merkez = ad === 'ar' ? k(v, D.merkez.im) : k(D.merkez.re, v);
      katsayilar();
      iste();
    });
  $('[data-parametreler]').addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    const p = t.dataset.pk ?? t.dataset.ps;
    if (!p || t.value === '' || !Number.isFinite(+t.value)) return;
    D.p[p] = +t.value;
    hesapla();
    iste();
  });
  ornekSec?.addEventListener('change', () => {
    const o = sOrnekBul(ornekSec.value);
    if (!o) {
      $<HTMLInputElement>(`[data-kutu="${D.mod === 'sayi' ? 'a' : 'f'}"]`).focus();
      return;
    }
    ornekYukle(o);
    derle();
    iste();
  });
  new ResizeObserver(() => iste(false)).observe($('[data-sahne]'));
  new ResizeObserver(() => iste(false)).observe($('[data-grafik="oran"]'));

  // ------------------------------------------------------------------------------- Başlangıç
  ornekYukle(sOrnekBul(ayar.ornek) ?? SORNEKLER[0]);
  if (ayar.mod !== D.mod) ornekYukle(SORNEKLER.find((x) => x.mod === ayar.mod)!);
  if (ayar.a !== undefined) {
    D.a = ayar.a;
    D.b = '';
    ornek = null;
  }
  if (ayar.f !== undefined) {
    D.f = ayar.f;
    ornek = null;
  }
  if (adrestenOku() && ornekSec) {
    const es = SORNEKLER.find((x) => (D.mod === 'sayi' ? x.mod === 'sayi' && x.a === D.a && (x.b ?? '') === D.b : x.mod === 'kuvvet' && x.f === D.f));
    ornekSec.value = es?.id ?? '';
    ornek = es ?? null;
  }
  derle();
  kontrolleriYaz();
  iste(false);
  if (kab.tekBasina) setTimeout(adresYaz, 50);
}
