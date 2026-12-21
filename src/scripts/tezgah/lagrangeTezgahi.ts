// Lagrange aracının arayüzü. Hesap lagrange.ts'te (saf); burada DOM ve çizim.
import { tuvalHazirla, renkler, Eksen } from '../sim/grafik';
import { kabuk, sayilarOku, sayilarYaz } from './kabuk';
import { Duzlem, gorYaz, gorOku, type Tutamak } from './duzlem2b';
import { konturlar } from './yuruyus';
import {
  alanDerle,
  kisitZincirleri,
  kritikNoktalar,
  enYakin,
  yaydaNokta,
  kisitBoyuncaF,
  golgeFiyat,
  LORNEKLER,
  lOrnekBul,
  type Alan2,
  type F2,
  type Zincir,
  type Kritik,
  type LOrnek,
} from './lagrange';
import { tex, kis, hataMetni, parametreKurucu, sayi, notlariYardimaAl } from './ortak';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudKutusu, hudYaz } from '../gorsel/hud';

interface Ayar {
  ornek: string;
}
type Takim = { f: F2; grad: (x: number, y: number) => [number, number] };

/** Paletin sıcak/soğuk renkleri yerine renk sözlüğü (v0.14): vurgu = seçili, sıcak = sonuç, vurgu2 = rotasyonel (∇f). */
function RR() {
  const r = renkler();
  const d = sozlukRenkleri();
  return { ...r, vurgu: d.secili, sicak: d.sonuc, vurgu2: d.rotasyonel };
}

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const kab = kabuk(kok);
  const ayar = JSON.parse(kok.dataset.ayar!) as Ayar;
  const ornekSec = kok.closest('[data-arac]')?.querySelector<HTMLSelectElement>('[data-ornek]') ?? null;
  const imlecEl = $('[data-imlec]');
  const duz = new Duzlem($<HTMLCanvasElement>('[data-tuval="duzlem"]'), { cx: 0, cy: 0, s: 0.01 });
  const tB = $<HTMLCanvasElement>('[data-tuval="boyunca"]');
  const cB = tB.getContext('2d')!;
  const harita = document.createElement('canvas');

  const D = {
    f: 'x + y',
    g: 'x^2 + y^2',
    c: 1,
    cAralik: [0, 2] as [number, number],
    p: {} as Record<string, number>,
    q: null as { x: number; y: number } | null,
    renk: true,
    ok: true,
    coz: true,
  };
  const S: {
    fa: Alan2 | null;
    ga: Alan2 | null;
    F: Takim | null;
    G: Takim | null;
    zincirler: Zincir[];
    kritik: Kritik[];
    golge: ReturnType<typeof golgeFiyat> | null;
    golgeAnahtar: string;
    zi: number;
    s: number;
  } = { fa: null, ga: null, F: null, G: null, zincirler: [], kritik: [], golge: null, golgeAnahtar: '', zi: 0, s: 0 };
  let gorOrnek: LOrnek['gor'] | null = null;
  let kirli = true;
  let qBelirle = true;

  const params = parametreKurucu($('[data-parametreler]'), (ad, v) => {
    D.p[ad] = v;
    derle(false);
    iste();
  });

  // ------------------------------------------------------------------------------- Örnek ve adres
  function cAralikKur() {
    const m = Math.max(1, Math.abs(D.c));
    D.cAralik = [D.c - m, D.c + m];
    const r = $<HTMLInputElement>('[data-girdi="cs"]');
    r.min = String(D.cAralik[0]);
    r.max = String(D.cAralik[1]);
    r.step = String(m / 200);
  }
  function ornekYukle(o: LOrnek) {
    D.f = o.f;
    D.g = o.g;
    D.c = o.c;
    D.p = { ...(o.parametreler ?? {}) };
    gorOrnek = o.gor;
    qBelirle = true;
    D.q = null;
    cAralikKur();
    kutular();
  }
  function kutular() {
    $<HTMLInputElement>('[data-kutu="f"]').value = D.f;
    $<HTMLInputElement>('[data-kutu="g"]').value = D.g;
    $<HTMLInputElement>('[data-girdi="c"]').value = String(+D.c.toPrecision(6));
    $<HTMLInputElement>('[data-girdi="cs"]').value = String(D.c);
  }
  function adrestenOku(): boolean {
    const u = kab.oku();
    if (!u || !u.has('f') || !u.has('g')) return false;
    D.f = u.get('f')!;
    D.g = u.get('g')!;
    D.c = Number.isFinite(+(u.get('c') ?? 1)) ? +(u.get('c') ?? 1) : 1;
    D.p = {};
    for (const [a, v] of u) if (a.startsWith('p.') && Number.isFinite(+v)) D.p[a.slice(2)] = +v;
    const q = sayilarOku(u.get('q'), 2);
    if (q) {
      D.q = { x: q[0], y: q[1] };
      qBelirle = false;
    }
    const v = gorOku(u.get('v'));
    if (v) {
      duz.gor = v;
      gorOrnek = null;
      ilk = false;
    }
    cAralikKur();
    kutular();
    return true;
  }
  function adresYaz() {
    const q = new URLSearchParams();
    q.set('f', D.f);
    q.set('g', D.g);
    q.set('c', String(+D.c.toPrecision(6)));
    for (const p of [...(S.fa?.parametreler ?? []), ...(S.ga?.parametreler ?? [])]) q.set('p.' + p, String(+(D.p[p] ?? 1).toPrecision(5)));
    if (D.q) q.set('q', sayilarYaz([D.q.x, D.q.y]));
    if (duz.w) q.set('v', gorYaz(duz.gor));
    kab.yaz(q);
  }

  // ------------------------------------------------------------------------------- Girdiler
  kok.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.kutu === 'f' || t.dataset.kutu === 'g') {
      D[t.dataset.kutu] = t.value;
      D.q = null;
      qBelirle = true;
      derle();
      iste();
    } else if (t.dataset.girdi === 'c' || t.dataset.girdi === 'cs') {
      const v = +t.value;
      if (t.value === '' || !Number.isFinite(v)) return;
      D.c = v;
      if (t.dataset.girdi === 'cs') $<HTMLInputElement>('[data-girdi="c"]').value = String(+v.toPrecision(5));
      else {
        const r = $<HTMLInputElement>('[data-girdi="cs"]');
        if (v < +r.min) r.min = String(v);
        if (v > +r.max) r.max = String(v);
        r.value = String(v);
      }
      kirli = true;
      ornekIsaretle();
      iste();
    }
  });
  kok.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.sec === 'renk') D.renk = t.checked;
    else if (t.dataset.sec === 'ok') D.ok = t.checked;
    else if (t.dataset.sec === 'coz') D.coz = t.checked;
    else return;
    iste();
  });
  kok.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-sigdir]')) {
      gorOrnek ??= [-3, 3, -2.2, 2.2];
      sigdirOrnek();
      kirli = true;
      iste();
      return;
    }
    const satir = t.closest<HTMLElement>('[data-satir]');
    if (satir) {
      const k = S.kritik[+satir.dataset.satir!];
      if (k) {
        D.q = { x: k.x, y: k.y };
        iste();
      }
    }
  });
  function ornekIsaretle() {
    if (ornekSec) ornekSec.value = '';
  }
  ornekSec?.addEventListener('change', () => {
    const o = lOrnekBul(ornekSec.value);
    if (!o) {
      $<HTMLInputElement>('[data-kutu="f"]').focus();
      return;
    }
    ornekYukle(o);
    sigdirOrnek();
    derle();
    iste();
  });
  function sigdirOrnek() {
    if (!gorOrnek) return;
    const [x0, x1, y0, y1] = gorOrnek;
    duz.sigdir({ x0, x1, y0, y1 }, duz.w || 700, duz.h || 460);
  }

  // ------------------------------------------------------------------------------- Hesap
  function derle(yeniParametre = true) {
    const hata = $<HTMLElement>('[data-hata]');
    hata.hidden = true;
    const onizleme = $('[data-onizleme]');
    try {
      const fa = alanDerle(D.f, 'f');
      const ga = alanDerle(D.g, 'g');
      const ad = [...new Set([...fa.parametreler, ...ga.parametreler])];
      for (const p of ad) if (!(p in D.p)) D.p[p] = 1;
      if (yeniParametre) params.kur(ad, D.p);
      S.fa = fa;
      S.ga = ga;
      S.F = fa.bagla(D.p);
      S.G = ga.bagla(D.p);
      onizleme.innerHTML = tex(`f(x,y) = ${fa.latex}, \\qquad g(x,y) = ${ga.latex} = c`);
    } catch (e) {
      hata.hidden = false;
      hata.textContent = hataMetni(e);
      S.F = S.G = null;
      onizleme.innerHTML = '';
    }
    kirli = true;
    S.golgeAnahtar = '';
    ornekIsaretle();
  }
  const bolge = () => {
    const b = duz.bolge;
    const mx = (b.x1 - b.x0) * 0.12;
    const my = (b.y1 - b.y0) * 0.12;
    return { x0: b.x0 - mx, x1: b.x1 + mx, y0: b.y0 - my, y1: b.y1 + my };
  };
  function kisitHesap() {
    if (!kirli) return;
    kirli = false;
    S.zincirler = [];
    S.kritik = [];
    if (!S.F || !S.G || !duz.w) return;
    S.zincirler = kisitZincirleri(S.G, D.c, bolge());
    S.kritik = kritikNoktalar(S.F, S.G, D.c, S.zincirler);
    if (qBelirle && S.zincirler.length) {
      const z = S.zincirler[0];
      const [x, y] = yaydaNokta(S.G, D.c, z, 0.13 * z.uzunluk);
      D.q = { x, y };
      qBelirle = false;
    }
    // q'yu kısıta oturt (c ya da görünüm değişmiş olabilir)
    if (D.q && S.zincirler.length) {
      const e = enYakin(S.G, D.c, S.zincirler, D.q.x, D.q.y);
      if (e) {
        D.q = { x: e.x, y: e.y };
        S.zi = e.zincir;
        S.s = e.s;
      }
    } else if (!S.zincirler.length) D.q = null;
  }

  // ------------------------------------------------------------------------------- Çizim
  function renkHaritasi(R: ReturnType<typeof renkler>) {
    void R;
    const F = S.F!;
    const nu = 100;
    const nv = Math.max(20, Math.round((nu * duz.h) / duz.w));
    const b = duz.bolge;
    const v = new Float64Array(nu * nv);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) v[i + nu * j] = F.f(b.x0 + ((b.x1 - b.x0) * i) / (nu - 1), b.y1 - ((b.y1 - b.y0) * j) / (nv - 1));
    return { v, nu, nv, b };
  }
  const palet = (t: number): [number, number, number] => {
    const D3: [number, [number, number, number]][] = [[0, [18, 26, 74]], [0.5, [26, 100, 146]], [1, [238, 172, 84]]];
    t = kis(t, 0, 1);
    for (let i = 1; i < D3.length; i++)
      if (t <= D3[i][0]) {
        const [t0, a] = D3[i - 1];
        const [t1, c] = D3[i];
        const u = (t - t0) / (t1 - t0);
        return [0, 1, 2].map((k) => Math.round(a[k] + (c[k] - a[k]) * u)) as [number, number, number];
      }
    return D3[2][1];
  };

  function cizDuzlem() {
    if (!duz.hazirla()) return;
    if (ilk) {
      ilk = false;
      gorOrnek ??= LORNEKLER[0].gor;
      sigdirOrnek();
      kirli = true;
    }
    kisitHesap();
    const R = RR();
    const c = duz.ctx;
    c.clearRect(0, 0, duz.w, duz.h);
    if (!S.F || !S.G) {
      duz.eksen(R, ['x', 'y'], true, '');
      return;
    }
    const { v, nu, nv, b } = renkHaritasi(R);
    const sirali = Array.from(v).filter(Number.isFinite).sort((p, q) => p - q);
    const lo = sirali[Math.floor(sirali.length * 0.03)] ?? 0;
    const hi = sirali[Math.floor(sirali.length * 0.97)] ?? 1;
    if (D.renk && hi > lo) {
      harita.width = nu;
      harita.height = nv;
      const hc = harita.getContext('2d')!;
      const im = hc.createImageData(nu, nv);
      for (let k = 0; k < nu * nv; k++) {
        const [r, g, bl] = palet((v[k] - lo) / (hi - lo));
        im.data[4 * k] = r;
        im.data[4 * k + 1] = g;
        im.data[4 * k + 2] = bl;
        im.data[4 * k + 3] = Number.isFinite(v[k]) ? 255 : 0;
      }
      hc.putImageData(im, 0, 0);
      c.save();
      c.globalAlpha = 0.5;
      c.imageSmoothingEnabled = true;
      c.drawImage(harita, 0, 0, duz.w, duz.h);
      c.restore();
    }
    duz.eksen(R, ['x', 'y'], !D.renk, '');
    // Seviye eğrileri
    const donustur = (seg: number[]): number[][] => {
      const out: number[][] = [];
      for (let k = 0; k < seg.length; k += 4)
        out.push([b.x0 + ((b.x1 - b.x0) * seg[k]) / (nu - 1), b.y1 - ((b.y1 - b.y0) * seg[k + 1]) / (nv - 1), b.x0 + ((b.x1 - b.x0) * seg[k + 2]) / (nu - 1), b.y1 - ((b.y1 - b.y0) * seg[k + 3]) / (nv - 1)]);
      return out;
    };
    if (hi > lo) for (let i = 1; i < 10; i++) duz.cizgiler(donustur(konturlar(v, nu, nv, lo + ((hi - lo) * i) / 10)), R.metin, 0.8, 0.22);
    const qf = D.q ? S.F.f(D.q.x, D.q.y) : NaN;
    if (D.q && Number.isFinite(qf)) duz.cizgiler(donustur(konturlar(v, nu, nv, qf)), R.vurgu2, 2.2, 0.95);
    // Kısıt eğrisi
    for (const z of S.zincirler) {
      const n = z.nokta.length / 2;
      const p = [...z.nokta];
      if (z.kapali && n > 2) p.push(z.nokta[0], z.nokta[1]);
      duz.cizgiler([p], R.sicak, 3.2, 1);
    }
    // Kritik noktalar
    if (D.coz)
      for (const k of S.kritik) {
        const renk = k.tur === 'maks' ? R.sicak : k.tur === 'min' ? R.vurgu : R.soluk;
        duz.nokta({ re: k.x, im: k.y }, renk, 6, true, R.zemin);
        duz.etiket(`${k.tur === 'maks' ? 'maks' : k.tur === 'min' ? 'min' : 'eyer'} · f=${sayi(k.f, 3)}`, duz.px(k.x) + 9, duz.py(k.y) - 8, renk, R.zemin);
      }
    // Sürüklenen nokta ve gradyanlar
    if (D.q) {
      const { x, y } = D.q;
      if (D.ok) {
        const [fx, fy] = S.F.grad(x, y);
        const [gx, gy] = S.G.grad(x, y);
        const ok = (gx0: number, gy0: number, renk: string, ad: string) => {
          const L = Math.hypot(gx0, gy0);
          if (!(L > 1e-12)) return;
          const u = 74 * duz.gor.s;
          duz.ok({ re: x, im: y }, { re: x + (gx0 / L) * u, im: y + (gy0 / L) * u }, renk, 2.6);
          duz.etiket(ad, duz.px(x + (gx0 / L) * u) + 6, duz.py(y + (gy0 / L) * u) - 6, renk, R.zemin);
        };
        ok(fx, fy, R.vurgu2, '∇f');
        ok(gx, gy, R.sicak, '∇g');
        if (paralel(fx, fy, gx, gy) < 0.02) duz.cember({ re: x, im: y }, 15 * duz.gor.s, R.vurgu, 2);
      }
      duz.nokta({ re: x, im: y }, R.metin, 6.5, false, R.zemin);
    }
  }
  let ilk = true;
  const paralel = (fx: number, fy: number, gx: number, gy: number) => {
    const L = Math.hypot(fx, fy) * Math.hypot(gx, gy);
    return L > 0 ? Math.abs(fx * gy - fy * gx) / L : 1;
  };
  duz.etkilesim({
    tutamaklar: (): Tutamak[] => (D.q ? [{ ad: 'q', px: duz.px(D.q.x), py: duz.py(D.q.y) }] : []),
    tasi(_ad, z) {
      if (!S.G || !S.zincirler.length) return;
      const e = enYakin(S.G, D.c, S.zincirler, z.re, z.im);
      if (e) {
        D.q = { x: e.x, y: e.y };
        S.zi = e.zincir;
        S.s = e.s;
      }
      iste();
    },
    degisti: () => {
      kirli = true;
      iste(false);
    },
    imlec(z, px, py) {
      if (!z || !S.F) {
        imlecEl.hidden = true;
        return;
      }
      const f = S.F.f(z.re, z.im);
      imlecEl.hidden = false;
      imlecEl.textContent = `(${sayi(z.re, 3)}, ${sayi(z.im, 3)}) · f = ${sayi(f, 4)}`;
      imlecEl.style.left = Math.min(px + 12, duz.w - 210) + 'px';
      imlecEl.style.top = Math.min(py + 14, duz.h - 24) + 'px';
    },
  });

  // ------------------------------------------------------------------------------- Kısıt boyunca f
  let boyE: Eksen | null = null;
  function cizBoyunca() {
    const [w, h] = tuvalHazirla(tB, cB);
    if (!w) return;
    const R = RR();
    cB.clearRect(0, 0, w, h);
    const z = S.zincirler[S.zi] ?? S.zincirler[0];
    if (!z || !S.F) return;
    const { s, f } = kisitBoyuncaF(S.F, z);
    const ys = f.filter(Number.isFinite);
    if (!ys.length) return;
    let a = Math.min(...ys);
    let bb = Math.max(...ys);
    if (!(bb - a > 1e-12)) [a, bb] = [a - 1, bb + 1];
    const d = (bb - a) * 0.15;
    const e = new Eksen({ x: [0, z.uzunluk], y: [a - d, bb + d], bosluk: [10, 10, 20, 40] }).boyut(w, h);
    boyE = e;
    e.ciz(cB, R, { etiket: true });
    cB.save();
    cB.strokeStyle = R.vurgu2;
    cB.lineWidth = 2;
    cB.beginPath();
    let acik = false;
    s.forEach((x, i) => {
      if (!Number.isFinite(f[i])) {
        acik = false;
        return;
      }
      if (acik) cB.lineTo(e.px(x), e.py(f[i]));
      else cB.moveTo(e.px(x), e.py(f[i]));
      acik = true;
    });
    cB.stroke();
    cB.restore();
    // Kritik noktalar ve sürüklenen nokta
    for (const k of S.kritik) {
      if (k.zincir !== S.zi) continue;
      const en = enYakin(S.G!, D.c, [z], k.x, k.y);
      if (!en) continue;
      cB.fillStyle = k.tur === 'maks' ? R.sicak : k.tur === 'min' ? R.vurgu : R.soluk;
      cB.beginPath();
      cB.arc(e.px(en.s), e.py(k.f), 4.5, 0, Math.PI * 2);
      cB.fill();
    }
    if (D.q) {
      const fq = S.F.f(D.q.x, D.q.y);
      if (Number.isFinite(fq)) {
        cB.fillStyle = R.metin;
        cB.strokeStyle = R.zemin;
        cB.lineWidth = 2;
        cB.beginPath();
        cB.arc(e.px(S.s), e.py(fq), 5.5, 0, Math.PI * 2);
        cB.fill();
        cB.stroke();
      }
    }
    cB.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    cB.fillStyle = R.soluk;
    cB.textAlign = 'right';
    cB.fillText('yay uzunluğu →', w - 10, h - 7);
  }
  // Noktayı grafikte sürükle: basınca ve sürükleyince nokta kısıt boyunca o yay uzunluğuna gider.
  let boySurukle = false;
  const boyaGit = (ev: PointerEvent) => {
    const z = S.zincirler[S.zi] ?? S.zincirler[0];
    if (!boyE || !z || !S.G) return;
    const r = tB.getBoundingClientRect();
    const s = kis(boyE.veriX(ev.clientX - r.left), 0, z.uzunluk);
    const [x, y] = yaydaNokta(S.G, D.c, z, s);
    D.q = { x, y };
    S.s = s;
    iste();
  };
  tB.style.touchAction = 'none';
  tB.style.cursor = 'ew-resize';
  tB.addEventListener('pointerdown', (ev) => {
    boySurukle = true;
    tB.setPointerCapture(ev.pointerId);
    boyaGit(ev);
  });
  tB.addEventListener('pointermove', (ev) => {
    if (boySurukle) boyaGit(ev);
  });
  const boyBirak = (ev: PointerEvent) => {
    boySurukle = false;
    if (tB.hasPointerCapture(ev.pointerId)) tB.releasePointerCapture(ev.pointerId);
  };
  tB.addEventListener('pointerup', boyBirak);
  tB.addEventListener('pointercancel', boyBirak);

  // ------------------------------------------------------------------------------- Paneller
  // v0.14: f, ∇f, ∇g ve paralellik ölçüsü sahnenin içinde (HUD)
  const hudYer = document.createElement('div');
  hudYer.className = 'hud-kutular tz-hud tz-hud-2b';
  const hudKutu = hudKutusu('Seçili nokta', [{ ad: 'f', id: 'f', sonuc: true }, { ad: '∇f', id: 'gf' }, { ad: '∇g', id: 'gg' }, { ad: 'paralellik', id: 'par' }], { nokta: 'var(--r-sonuc)' });
  hudYer.append(hudKutu);
  $('[data-sahne]').append(hudYer);

  function noktaPanel() {
    const yer = $('[data-nokta]');
    hudYer.hidden = true;
    if (!S.F || !S.G) {
      yer.innerHTML = '<p class="uyari">f ya da g hesaplanamadı; hata soldaki kırmızı kutuda.</p>';
      return;
    }
    if (!D.q) {
      yer.innerHTML = '<p class="uyari">Bu görünümde g = c eğrisi yok. c\'yi değiştir ya da Sığdır\'a bas.</p>';
      return;
    }
    const { x, y } = D.q;
    const [fx, fy] = S.F.grad(x, y);
    const [gx, gy] = S.G.grad(x, y);
    const par = paralel(fx, fy, gx, gy);
    const o: string[] = [];
    o.push(`<div class="satir">${tex(`(x, y) = (${sayi(x, 4)},\\ ${sayi(y, 4)}), \\qquad f = ${sayi(S.F.f(x, y), 5)}`)}</div>`);
    o.push(`<div class="satir">${tex(`\\nabla f = (${sayi(fx, 4)},\\ ${sayi(fy, 4)}), \\quad \\nabla g = (${sayi(gx, 4)},\\ ${sayi(gy, 4)})`)}</div>`);
    hudYer.hidden = false;
    hudYaz(hudYer, { f: S.F.f(x, y), gf: `(${sayi(fx, 3)}, ${sayi(fy, 3)})`, gg: `(${sayi(gx, 3)}, ${sayi(gy, 3)})`, par: par.toFixed(3) });
    o.push(`<p class="not">Paralellik ölçüsü |∇f × ∇g| / (|∇f||∇g|) (HUD'da) 0 ise gradyanlar paralel.</p>`);
    if (par < 0.02) {
      const n2 = gx * gx + gy * gy;
      o.push(`<p class="iyi">∇f ∥ ∇g: ${tex(`\\lambda = ${sayi((fx * gx + fy * gy) / n2, 4)}`)}. Seviye eğrisi kısıta teğet; kısıt boyunca f burada durağan.</p>`);
    } else o.push('<p class="not">Gradyanlar paralel değil: kısıt boyunca ilerlersen f değişiyor, bu nokta bir uç değer olamaz.</p>');
    yer.innerHTML = notlariYardimaAl(o.join(''));
  }
  function kritikPanel() {
    const yer = $('[data-kritik]');
    if (!S.F || !S.G) {
      yer.innerHTML = '';
      return;
    }
    if (!S.kritik.length) {
      yer.innerHTML = '<p class="not">Bu görünümde ∇f ∥ ∇g olan nokta yok.</p>';
      return;
    }
    yer.innerHTML =
      `<div class="tz-tablo-sar"><table class="tz-tablo"><thead><tr><th>tür</th><th>x</th><th>y</th><th>f</th><th>λ</th></tr></thead><tbody>` +
      S.kritik
        .map((k, i) => `<tr data-satir="${i}"><td>${k.tur}</td><td>${sayi(k.x, 4)}</td><td>${sayi(k.y, 4)}</td><td>${sayi(k.f, 5)}</td><td>${sayi(k.lambda, 4)}</td></tr>`)
        .join('') +
      `</tbody></table></div><p class="not">Satıra tıkla: nokta oraya gider. Görünüm dışında kalan noktalar listelenmez.</p>`;
    yer.innerHTML = notlariYardimaAl(yer.innerHTML);
  }
  function golgePanel() {
    const yer = $('[data-golge]');
    $('[data-cikti="c"]').textContent = String(+D.c.toPrecision(3));
    if (!S.F || !S.G || !duz.w) {
      yer.innerHTML = '';
      return;
    }
    const anahtar = [D.f, D.g, D.c, JSON.stringify(D.p), gorYaz(duz.gor)].join('|');
    if (anahtar !== S.golgeAnahtar) {
      S.golgeAnahtar = anahtar;
      try {
        S.golge = golgeFiyat(S.F, S.G, D.c, bolge(), Math.max(1e-3, Math.abs(D.c) * 0.01));
      } catch {
        S.golge = null;
      }
    }
    const g = S.golge;
    if (!g || (!g.maks && !g.min)) {
      yer.innerHTML = '<p class="not">Bu görünümde en iyi değerin c\'ye göre değişimi hesaplanamadı.</p>';
      return;
    }
    const satirlar = (['maks', 'min'] as const)
      .filter((t) => g[t])
      .map((t) => `<p class="not">${t === 'maks' ? 'En büyük' : 'En küçük'} değer: df*/dc ≈ ${sayi(g[t]!.dfdc, 4)}, λ = ${sayi(g[t]!.lambda, 4)}.</p>`);
    yer.innerHTML =
      satirlar.join('') + `<p class="not">c'yi biraz değiştirince en iyi değer λ kadar hızla değişiyor: λ, kısıtı gevşetmenin birim fiyatı (gölge fiyat).</p>`;
    yer.innerHTML = notlariYardimaAl(yer.innerHTML);
  }

  // ------------------------------------------------------------------------------- Döngü ve başlangıç
  let bekliyor = false;
  let adreseYaz = false;
  function iste(adres = true) {
    adreseYaz ||= adres;
    if (bekliyor) return;
    bekliyor = true;
    requestAnimationFrame(() => {
      bekliyor = false;
      cizDuzlem();
      cizBoyunca();
      noktaPanel();
      kritikPanel();
      golgePanel();
      if (adreseYaz) {
        adreseYaz = false;
        adresYaz();
      }
    });
  }
  const ro = new ResizeObserver(() => {
    kirli = true;
    iste(false);
  });
  ro.observe($('[data-sahne]'));
  ro.observe(tB);

  ornekYukle(lOrnekBul(ayar.ornek) ?? LORNEKLER[0]);
  if (adrestenOku()) ornekIsaretle();
  else if (ornekSec) ornekSec.value = ayar.ornek;
  derle();
  iste(false);
}
