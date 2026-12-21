// Fourier aracının arayüzü. Hesap fourier.ts'te (saf); burada DOM, çizim ve ses.
import { tuvalHazirla, renkler, Eksen } from '../sim/grafik';
import { kabuk, sayilarOku } from './kabuk';
import { sesKis } from '../ses';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudKutusu, hudYaz } from '../gorsel/hud';
import { Duzlem, type Tutamak } from './duzlem2b';
import {
  fourierDerle,
  katsayilar,
  kismiToplam,
  harmonik,
  genlik,
  parseval,
  sicramalar,
  gibbs,
  hata as hataHesap,
  carpim,
  FORNEKLER,
  fOrnekBul,
  kapaliYenidenOrnekle,
  sekilSerisi,
  carkZinciri,
  carklaCiz,
  sekilHatasi,
  sekilNoktalari,
  type FF,
  type FourierDerli,
  type Katsayilar,
  type Sicrama,
  type FOrnek,
  type Nokta,
  type Cark,
} from './fourier';
import { tex, kis, hataMetni, parametreKurucu, sayi, notlariYardimaAl } from './ortak';

interface Ayar {
  ornek: string;
  mod: 'seri' | 'cark';
}
const temiz = (v: number) => (Math.abs(v) < 1e-10 ? 0 : v);
const ALT = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d]);
const CIPLER = 12;
const NB = 40;
const HATA_N = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 100];

/** Paletin sıcak/soğuk renkleri yerine renk sözlüğü (v0.14): vurgu = seçili, sıcak = sonuç, vurgu2 = rotasyonel. */
function RR() {
  const r = renkler();
  const d = sozlukRenkleri();
  return { ...r, vurgu: d.secili, sicak: d.sonuc, vurgu2: d.rotasyonel };
}

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const kab = kabuk(kok);
  const ayar = JSON.parse(kok.dataset.ayar!) as Ayar;
  const ortBag = $<HTMLAnchorElement>('[data-bag="ort"]');
  ortBag.href = kok.dataset.ort ?? '#';
  const ornekSec = kok.closest('[data-arac]')?.querySelector<HTMLSelectElement>('[data-ornek]') ?? null;
  const tuvalAna = $<HTMLCanvasElement>('[data-tuval="ana"]');
  const ctxAna = tuvalAna.getContext('2d')!;
  const G = (ad: string) => {
    const t = $<HTMLCanvasElement>(`[data-tuval="${ad}"]`);
    return { t, c: t.getContext('2d')! };
  };
  // v0.14: N, RMS hata ve en büyük hata sahnenin içinde (HUD); çarklarda çark sayısı ve şekil hatası
  const hudYer = document.createElement('div');
  hudYer.className = 'hud-kutular tz-hud tz-hud-2b';
  const hudKismi = hudKutusu('Kısmi toplam', [{ ad: 'N', id: 'N', sonuc: true }, { ad: 'RMS hata', id: 'rms' }, { ad: 'en büyük', id: 'enb' }], { nokta: 'var(--r-sonuc)' });
  const hudCark = hudKutusu('Çarklar', [{ ad: 'çark', id: 'W', sonuc: true }, { ad: 'şekil hatası', id: 'sh' }], { nokta: 'var(--r-secili)' });
  $('[data-sahne]').append(hudYer);
  const hudGoster = (kutu: HTMLElement | null) => (kutu ? hudYer.replaceChildren(kutu) : hudYer.replaceChildren());
  const gTerim = G('terim');
  const gSpek = G('spektrum');
  const gCarpim = G('carpim');
  const gHata = G('hata');
  const duz = new Duzlem($<HTMLCanvasElement>('[data-tuval="cark"]'), { cx: 0, cy: 0, s: 0.01 });

  const D = {
    mod: ayar.mod as 'seri' | 'cark',
    f: 'sign(x)',
    L: 'pi',
    N: 5,
    p: {} as Record<string, number>,
    kapali: new Set<number>(),
    sec: 1,
    kaynak: 'kismi' as 'kismi' | 'tam',
    sesAcik: false,
    // çarklar
    sekil: 'kalp',
    ham: [] as Nokta[],
    kalem: false,
    W: 12,
    hiz: 1,
    oynuyor: true,
    t: 0,
  };
  let ornek: FOrnek | null = null;

  // Seri hesapları
  const S: {
    derli: FourierDerli | null;
    Lv: number;
    f: FF | null;
    c: Katsayilar | null;
    sic: Sicrama[];
    hata: string;
    hataEgri: { N: number; kok: number; en: number }[] | null;
  } = { derli: null, Lv: Math.PI, f: null, c: null, sic: [], hata: '', hataEgri: null };
  const ac = (n: number) => !D.kapali.has(n);
  // Çark hesapları
  const C: { hedef: Nokta[]; seri: Cark[]; yaklasik: Nokta[]; hata: number | null } = { hedef: [], seri: [], yaklasik: [], hata: null };

  const params = parametreKurucu($('[data-parametreler]'), (ad, v) => {
    D.p[ad] = v;
    derle(false);
    iste();
  });

  // ------------------------------------------------------------------------------- Örnek ve adres
  function ornekYukle(o: FOrnek) {
    ornek = o;
    D.f = o.f;
    D.L = o.L;
    D.p = { ...(o.parametreler ?? {}) };
    D.kapali.clear();
    D.sec = 1;
    $<HTMLInputElement>('[data-kutu="f"]').value = D.f;
    $<HTMLInputElement>('[data-kutu="L"]').value = D.L;
  }
  function adrestenOku(): boolean {
    const u = kab.oku();
    if (!u || !u.has('m')) return false;
    ornek = null;
    D.mod = u.get('m') === 'cark' ? 'cark' : 'seri';
    D.f = u.get('f') ?? D.f;
    D.L = u.get('L') ?? D.L;
    if (u.has('N')) D.N = kis(Math.round(+u.get('N')! || 1), 1, 100);
    D.p = {};
    for (const [a, v] of u) if (a.startsWith('p.') && Number.isFinite(+v)) D.p[a.slice(2)] = +v;
    D.kapali = new Set((u.get('k') ?? '').split(',').map(Number).filter((n) => n >= 1 && n <= CIPLER));
    if (u.has('s')) D.sec = kis(Math.round(+u.get('s')! || 1), 1, NB);
    if (u.has('sekil')) D.sekil = u.get('sekil')!;
    if (u.has('W')) D.W = kis(Math.round(+u.get('W')! || 1), 1, 400);
    const kay = sayilarOku(u.get('hiz'), 1);
    if (kay) D.hiz = kis(kay[0], 0.1, 3);
    $<HTMLInputElement>('[data-kutu="f"]').value = D.f;
    $<HTMLInputElement>('[data-kutu="L"]').value = D.L;
    return true;
  }
  function adresYaz() {
    const q = new URLSearchParams();
    q.set('m', D.mod);
    if (D.mod === 'seri') {
      q.set('f', D.f);
      q.set('L', D.L);
      q.set('N', String(D.N));
      for (const p of S.derli?.parametreler ?? []) q.set('p.' + p, String(+(D.p[p] ?? 1).toPrecision(5)));
      if (D.kapali.size) q.set('k', [...D.kapali].sort((a, b) => a - b).join(','));
      if (D.sec !== 1) q.set('s', String(D.sec));
    } else {
      if (D.sekil) q.set('sekil', D.sekil);
      q.set('W', String(D.W));
      if (D.hiz !== 1) q.set('hiz', String(D.hiz));
    }
    kab.yaz(q);
  }

  // ------------------------------------------------------------------------------- Seri hesapları
  function derle(yenidenParametre = true) {
    const hata = $<HTMLElement>('[data-hata]');
    const onizleme = $('[data-onizleme]');
    hata.hidden = true;
    S.hataEgri = null;
    try {
      const derli = fourierDerle(D.f);
      const Ld = fourierDerle(D.L);
      if (Ld.parametreler.length) throw new Error('L bir sayı olmalı (pi, 2, 3*pi/2 gibi); parametre içeremez.');
      const Lv = Ld.bagla({}, 1)(0);
      if (!(Lv > 0 && Number.isFinite(Lv))) throw new Error('L pozitif bir sayı olmalı.');
      S.derli = derli;
      S.Lv = Lv;
      for (const p of derli.parametreler) if (!(p in D.p)) D.p[p] = 1;
      if (yenidenParametre) params.kur(derli.parametreler, D.p);
      S.f = derli.bagla(D.p, Lv);
      S.c = katsayilar(S.f, Lv);
      S.sic = sicramalar(S.f, Lv);
      onizleme.innerHTML = tex(`f(x) = ${derli.latex}, \\qquad x \\in [-L, L)`);
      S.hata = '';
    } catch (e) {
      S.hata = hataMetni(e);
      hata.hidden = false;
      hata.textContent = S.hata;
      S.c = null;
      S.f = null;
    }
    cipleriKur();
    ornekIsaretle();
    ortBag.hidden = false;
  }
  function ornekIsaretle() {
    if (!ornekSec) return;
    ornekSec.value = ornek && ornek.f === D.f && ornek.L === D.L ? ornek.id : '';
  }
  function hataEgrisi() {
    if (S.hataEgri || !S.f || !S.c) return S.hataEgri;
    const f = S.f;
    const c = S.c;
    S.hataEgri = HATA_N.map((N) => {
      const h = hataHesap(f, c, N, ac);
      return { N, kok: h.kok, en: h.enBuyuk };
    });
    return S.hataEgri;
  }
  function cipleriKur() {
    $('[data-cipler]').innerHTML =
      Array.from({ length: CIPLER }, (_, i) => i + 1)
        .map((n) => `<button class="tz-cip${D.kapali.has(n) ? ' kapali' : ''}" type="button" data-cip="${n}" aria-pressed="${!D.kapali.has(n)}" aria-label="${n}. harmonik">${n}</button>`)
        .join('') + `<button class="tz-cip" type="button" data-cip="hepsi">hepsi</button>`;
  }

  // ------------------------------------------------------------------------------- Girdiler
  kok.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.kutu === 'f' || t.dataset.kutu === 'L') {
      if (t.dataset.kutu === 'f') D.f = t.value;
      else D.L = t.value;
      derle();
      iste();
    } else if (t.dataset.girdi === 'N') {
      toplaDur();
      D.N = +t.value;
      sesGuncelle();
      iste();
    } else if (t.dataset.girdi === 'W') {
      D.W = +t.value;
      carkHesapla(false);
      iste();
    } else if (t.dataset.girdi === 'hiz') {
      D.hiz = +t.value;
      iste();
    }
  });
  kok.addEventListener('change', (e) => {
    const t = e.target as HTMLSelectElement;
    if (t.dataset.sekil !== undefined) {
      D.sekil = t.value;
      if (D.sekil) {
        C.hedef = kapaliYenidenOrnekle(sekilNoktalari(D.sekil, 600), 512);
        carkHesapla(true);
      } else if (D.ham.length > 8) {
        C.hedef = kapaliYenidenOrnekle(D.ham, 512);
        carkHesapla(true);
      }
      iste();
    } else if (t.hasAttribute('data-ses-kaynak')) {
      D.kaynak = t.value as 'kismi' | 'tam';
      sesGuncelle();
    }
  });
  kok.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!t) return;
    if (t.dataset.mod) {
      D.mod = t.dataset.mod as 'seri' | 'cark';
      if (D.mod === 'cark') sesDur();
      modKur();
      if (D.mod === 'cark' && !C.seri.length) {
        C.hedef = kapaliYenidenOrnekle(sekilNoktalari(D.sekil || 'kalp', 600), 512);
        carkHesapla(true);
      }
    } else if (t.dataset.cip) {
      if (t.dataset.cip === 'hepsi') D.kapali.clear();
      else {
        const n = +t.dataset.cip;
        if (D.kapali.has(n)) D.kapali.delete(n);
        else D.kapali.add(n);
      }
      S.hataEgri = null;
      cipleriKur();
      sesGuncelle();
    } else if (t.hasAttribute('data-topla')) {
      topla();
      return;
    } else if (t.hasAttribute('data-ses')) {
      if (D.sesAcik) sesDur();
      else sesBaslat();
    } else if (t.hasAttribute('data-cizim')) {
      D.kalem = !D.kalem;
      t.setAttribute('aria-pressed', String(D.kalem));
      duz.tuval.classList.toggle('kalem', D.kalem);
    } else if (t.hasAttribute('data-oynat')) {
      D.oynuyor = !D.oynuyor;
      t.setAttribute('aria-pressed', String(D.oynuyor));
      t.textContent = D.oynuyor ? 'Duraklat' : 'Oynat';
      if (D.oynuyor) dongu();
    } else return;
    iste();
  });
  ornekSec?.addEventListener('change', () => {
    const o = fOrnekBul(ornekSec.value);
    if (!o) {
      $<HTMLInputElement>('[data-kutu="f"]').focus();
      return;
    }
    ornekYukle(o);
    derle();
    iste();
  });

  function modKur() {
    const seri = D.mod === 'seri';
    $$<HTMLElement>('[data-mod-ic]').forEach((e) => (e.hidden = e.dataset.modIc !== D.mod));
    $$<HTMLButtonElement>('[data-mod]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mod === D.mod)));
    tuvalAna.hidden = !seri;
    duz.tuval.hidden = seri;
    $('[data-ipucu]').textContent = seri
      ? 'Çubuğa tıkla: o harmoniğin katsayısını veren integral altta çizilir. Harmonik düğmeleri o terimi toplamdan çıkarır.'
      : 'Çiz: sahnede kapalı bir şekil çiz. Sürükle: kaydır, tekerlek: yakınlaştır.';
    $<HTMLInputElement>('[data-girdi="N"]').value = String(D.N);
    $<HTMLInputElement>('[data-girdi="hiz"]').value = String(D.hiz);
    $<HTMLSelectElement>('[data-sekil]').value = D.sekil;
    $<HTMLSelectElement>('[data-ses-kaynak]').value = D.kaynak;
    if (!seri) dongu();
  }

  // ------------------------------------------------------------------------------- Çizim yardımcıları
  function egri(c: CanvasRenderingContext2D, e: Eksen, fn: (x: number) => number, adet: number, renk: string, kal: number, alfa = 1, x0 = e.x[0], x1 = e.x[1]) {
    c.save();
    c.beginPath();
    c.rect(e.sol, e.ust, e.sag - e.sol, e.alt - e.ust);
    c.clip();
    c.strokeStyle = renk;
    c.lineWidth = kal;
    c.globalAlpha = alfa;
    c.lineJoin = 'round';
    c.beginPath();
    const esik = 0.45 * (e.y[1] - e.y[0]);
    let onceki = NaN;
    for (let i = 0; i <= adet; i++) {
      const x = x0 + ((x1 - x0) * i) / adet;
      const y = fn(x);
      if (!Number.isFinite(y)) {
        onceki = NaN;
        continue;
      }
      const px = e.px(x);
      const py = e.py(y);
      if (Number.isNaN(onceki) || Math.abs(y - onceki) > esik) c.moveTo(px, py);
      else c.lineTo(px, py);
      onceki = y;
    }
    c.stroke();
    c.restore();
  }
  const yAralik = (v: number[], pay = 0.15): [number, number] => {
    let a = Math.min(...v);
    let b = Math.max(...v);
    if (!(b - a > 1e-12)) [a, b] = [a - 1, b + 1];
    const d = (b - a) * pay;
    return [a - d, b + d];
  };

  // ------------------------------------------------------------------------------- Ana grafik
  function cizAna() {
    const [w, h] = tuvalHazirla(tuvalAna, ctxAna);
    if (!w) return;
    const R = RR();
    const c = ctxAna;
    c.clearRect(0, 0, w, h);
    if (!S.f || !S.c) {
      c.fillStyle = R.soluk;
      c.font = '13px ui-monospace, monospace';
      c.fillText('f(x) hesaplanamadı; hata altta.', 16, 28);
      return;
    }
    const f = S.f;
    const cc = S.c;
    const L = S.Lv;
    const xr: [number, number] = [-1.6 * L, 1.6 * L];
    const ornekler: number[] = [];
    for (let i = 0; i <= 600; i++) {
      const x = xr[0] + ((xr[1] - xr[0]) * i) / 600;
      const a = f(x);
      const b = kismiToplam(cc, D.N, x, ac);
      if (Number.isFinite(a)) ornekler.push(a);
      if (Number.isFinite(b)) ornekler.push(b);
    }
    const e = new Eksen({ x: xr, y: yAralik(ornekler.length ? ornekler : [0]), bosluk: [14, 14, 24, 40] }).boyut(w, h);
    e.ciz(c, R);
    egri(c, e, f, 1200, R.soluk, 2.6, 0.85);
    egri(c, e, (x) => kismiToplam(cc, D.N, x, ac), 1200, R.vurgu, 2.1);
    // Gibbs: her sıçramada taşmanın tepesi ve çizgisi
    const g = gibbs(cc, D.N, S.sic, ac);
    g.forEach((q, i) => {
      for (const kay of [-2 * L, 0, 2 * L]) {
        const x = q.tepeX + kay;
        if (x < xr[0] || x > xr[1]) continue;
        c.save();
        c.strokeStyle = R.sicak;
        c.globalAlpha = 0.7;
        c.setLineDash([5, 4]);
        c.beginPath();
        c.moveTo(e.sol, e.py(q.tepeDeger));
        c.lineTo(e.sag, e.py(q.tepeDeger));
        c.stroke();
        c.restore();
        c.fillStyle = R.sicak;
        c.beginPath();
        c.arc(e.px(x), e.py(q.tepeDeger), 3.5, 0, Math.PI * 2);
        c.fill();
        if (i === 0 && kay === 0) {
          c.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
          c.textAlign = 'left';
          c.fillText(`taşma ≈ %${(q.oran * 100).toFixed(1)} (sıçramanın)`, Math.min(e.px(x) + 8, w - 190), e.py(q.tepeDeger) - 6);
        }
      }
    });
    c.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    c.textAlign = 'right';
    c.fillStyle = R.soluk;
    c.fillText('f(x)', w - 14, 24);
    c.fillStyle = R.vurgu;
    c.fillText(`S${ALT(D.N)}(x)`, w - 14, 38);
  }

  // ------------------------------------------------------------------------------- Yan grafikler
  function cizTerim() {
    const [w, h] = tuvalHazirla(gTerim.t, gTerim.c);
    if (!w || !S.c) return;
    const R = RR();
    const c = gTerim.c;
    c.clearRect(0, 0, w, h);
    const L = S.Lv;
    const cc = S.c;
    const adet = Math.min(D.N, 6);
    let m = 0.1;
    for (let n = 1; n <= adet; n++) m = Math.max(m, genlik(cc, n));
    const e = new Eksen({ x: [-L, L], y: [-m * 1.15, m * 1.15], bosluk: [8, 8, 20, 36] }).boyut(w, h);
    e.ciz(c, R);
    const renk = [R.vurgu, R.vurgu2, R.sicak, R.metin, R.soluk, R.vurgu];
    for (let n = 1; n <= adet; n++) egri(c, e, (x) => harmonik(cc, n, x), 400, renk[n - 1], 1.5, ac(n) ? 0.95 : 0.2);
    c.fillStyle = R.soluk;
    c.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    c.textAlign = 'right';
    c.fillText(`a₀/2 = ${sayi(cc.a[0] / 2, 4)}`, w - 10, 14);
  }

  let spekE: Eksen | null = null;
  function cizSpek() {
    const [w, h] = tuvalHazirla(gSpek.t, gSpek.c);
    if (!w || !S.c) return;
    const R = RR();
    const c = gSpek.c;
    c.clearRect(0, 0, w, h);
    const cc = S.c;
    let m = 1e-9;
    for (let n = 1; n <= NB; n++) m = Math.max(m, genlik(cc, n));
    const e = new Eksen({ x: [0.3, NB + 0.7], y: [0, m * 1.15], bosluk: [8, 8, 20, 36] }).boyut(w, h);
    spekE = e;
    e.ciz(c, R, { izgara: false });
    const gen = Math.max(2, ((e.sag - e.sol) / NB) * 0.6);
    for (let n = 1; n <= NB; n++) {
      const v = genlik(cc, n);
      const acik = n <= D.N && (n > CIPLER || ac(n));
      c.fillStyle = n === D.sec ? R.sicak : acik ? R.vurgu : R.soluk;
      c.globalAlpha = acik ? 0.95 : 0.4;
      c.fillRect(e.px(n) - gen / 2, e.py(v), gen, e.alt - e.py(v));
    }
    c.globalAlpha = 1;
  }
  gSpek.t.addEventListener('click', (ev) => {
    if (!spekE || !S.c) return;
    const r = gSpek.t.getBoundingClientRect();
    D.sec = kis(Math.round(spekE.veriX(ev.clientX - r.left)), 1, NB);
    iste();
  });

  function cizCarpim() {
    const [w, h] = tuvalHazirla(gCarpim.t, gCarpim.c);
    const bilgi = $('[data-katsayi]');
    if (!w || !S.c || !S.f) {
      bilgi.innerHTML = '';
      return;
    }
    const R = RR();
    const c = gCarpim.c;
    c.clearRect(0, 0, w, h);
    const cc = S.c;
    const n = D.sec;
    const tur = Math.abs(cc.a[n]) > Math.abs(cc.b[n]) ? 'a' : 'b';
    const g = carpim(S.f, S.Lv, tur, n);
    const L = S.Lv;
    const adet = 800;
    const ys: number[] = [];
    for (let i = 0; i <= adet; i++) ys.push(g(-L + (2 * L * i) / adet));
    const e = new Eksen({ x: [-L, L], y: yAralik(ys.filter(Number.isFinite).concat(0)), bosluk: [8, 8, 20, 36] }).boyut(w, h);
    e.ciz(c, R);
    // Alan boyama: pozitif vurgu, negatif sıcak
    c.save();
    c.globalAlpha = 0.35;
    const y0 = e.py(0);
    for (let i = 0; i < adet; i++) {
      const v = ys[i];
      if (!Number.isFinite(v)) continue;
      c.fillStyle = v >= 0 ? R.vurgu : R.sicak;
      const x = e.px(-L + (2 * L * i) / adet);
      const x2 = e.px(-L + (2 * L * (i + 1)) / adet);
      c.fillRect(x, Math.min(y0, e.py(v)), x2 - x + 0.6, Math.abs(e.py(v) - y0));
    }
    c.restore();
    egri(c, e, g, 800, R.metin, 1.4, 0.9);
    const ad = tur === 'a' ? `cos(${n}πx/L)` : `sin(${n}πx/L)`;
    bilgi.innerHTML = notlariYardimaAl(
      `<p class="not">${tex(`${tur}_{${n}} = \\dfrac{1}{L}\\displaystyle\\int_{-L}^{L} f(x)\\,\\${tur === 'a' ? 'cos' : 'sin'}\\!\\left(\\dfrac{${n}\\pi x}{L}\\right) dx = ${+temiz(cc[tur][n]).toPrecision(5)}`)}</p>` +
      `<p class="not">Altta çizilen: f(x)·${ad}. Mavi alan artı, turuncu alan eksi; ikisi birbirini götürüyor, geriye kalan toplam katsayıyı veriyor. Genlik A${ALT(n)} = ${sayi(genlik(cc, n), 5)} (a${ALT(n)} = ${sayi(temiz(cc.a[n]), 4)}, b${ALT(n)} = ${sayi(temiz(cc.b[n]), 4)}).</p>`,
    );
  }

  function cizHata() {
    const [w, h] = tuvalHazirla(gHata.t, gHata.c);
    const yer = $('[data-gibbs]');
    if (!w || !S.c || !S.f) return;
    const R = RR();
    const c = gHata.c;
    c.clearRect(0, 0, w, h);
    const egri2 = hataEgrisi();
    if (!egri2) return;
    const ly = (v: number) => Math.log10(Math.max(v, 1e-8));
    const tum = egri2.flatMap((q) => [ly(q.kok), ly(q.en)]);
    const [ya, yb] = yAralik(tum, 0.12);
    const e = new Eksen({ x: [-0.05, 2.05], y: [ya, yb], bosluk: [8, 8, 20, 36] }).boyut(w, h);
    c.save();
    c.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    c.strokeStyle = R.cizgi;
    c.fillStyle = R.soluk;
    c.globalAlpha = 0.6;
    for (const n of [1, 10, 100]) {
      c.beginPath();
      c.moveTo(e.px(Math.log10(n)), e.ust);
      c.lineTo(e.px(Math.log10(n)), e.alt);
      c.stroke();
      c.textAlign = 'center';
      c.fillText(String(n), e.px(Math.log10(n)), e.alt + 14);
    }
    for (let d = Math.ceil(ya); d <= yb; d++) {
      c.beginPath();
      c.moveTo(e.sol, e.py(d));
      c.lineTo(e.sag, e.py(d));
      c.stroke();
      c.textAlign = 'right';
      c.fillText('10' + (d < 0 ? '⁻' : '') + String(Math.abs(d)).replace(/\d/g, (x) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+x]), e.sol - 4, e.py(d) + 4);
    }
    c.restore();
    const cizEgri = (anahtar: 'kok' | 'en', renk: string) => {
      c.save();
      c.strokeStyle = renk;
      c.lineWidth = 1.8;
      c.beginPath();
      egri2.forEach((q, i) => (i ? c.lineTo(e.px(Math.log10(q.N)), e.py(ly(q[anahtar]))) : c.moveTo(e.px(Math.log10(q.N)), e.py(ly(q[anahtar])))));
      c.stroke();
      c.restore();
    };
    cizEgri('en', R.sicak);
    cizEgri('kok', R.vurgu);
    c.save();
    c.strokeStyle = R.metin;
    c.setLineDash([3, 3]);
    c.globalAlpha = 0.7;
    c.beginPath();
    c.moveTo(e.px(Math.log10(D.N)), e.ust);
    c.lineTo(e.px(Math.log10(D.N)), e.alt);
    c.stroke();
    c.restore();
    c.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    c.textAlign = 'right';
    c.fillStyle = R.vurgu;
    c.fillText('ortalama (RMS) hata', w - 10, 14);
    c.fillStyle = R.sicak;
    c.fillText('en büyük hata', w - 10, 28);

    // Gibbs özeti
    const g = gibbs(S.c, D.N, S.sic, ac);
    const mevcut = hataHesap(S.f, S.c, D.N, ac);
    hudGoster(hudKismi);
    hudYaz(hudYer, { N: D.N, rms: mevcut.kok, enb: mevcut.enBuyuk });
    yer.innerHTML = notlariYardimaAl(
      `<p class="not">N = ${D.N}: RMS hata ${sayi(mevcut.kok, 3)}, en büyük hata ${sayi(mevcut.enBuyuk, 3)}.</p>` +
      (g.length
        ? `<p class="uyari">Sıçrama var (${S.sic.length} yerde): S${ALT(D.N)} sıçramanın %${(g[0].oran * 100).toFixed(1)}'i kadar taşıyor. N artınca taşma incelir ama yüksekliği ≈ %8.95'te kalır (Gibbs olgusu); en büyük hata bu yüzden küçülmez, RMS hata küçülür.</p>`
        : `<p class="iyi">Sıçrama yok: en büyük hata da N ile birlikte küçülüyor.</p>`),
    );
  }

  function parsevalYaz() {
    const yer = $('[data-parseval]');
    if (!S.c) {
      yer.innerHTML = '';
      return;
    }
    const cc = S.c;
    const P = parseval(cc, D.N);
    const o: string[] = [];
    o.push(`<div class="satir">${tex(`\\dfrac{1}{L}\\displaystyle\\int_{-L}^{L} f^2\\,dx = ${+cc.enerji.toPrecision(6)}`)}</div>`);
    o.push(`<div class="satir">${tex(`\\dfrac{a_0^2}{2} + \\displaystyle\\sum_{n=1}^{${D.N}} (a_n^2 + b_n^2) = ${+P.sag.toPrecision(6)}`)}</div>`);
    o.push(`<p class="not">Aradaki fark ${sayi(P.fark, 3)}: ${D.N} terimin taşımadığı enerji. N büyürken sıfıra gidiyor.</p>`);
    if (ornek && ornek.f === D.f && ornek.L === D.L && ornek.not) {
      const pi = Math.PI;
      let top = 0;
      if (ornek.not === 'testere') {
        for (let n = 1; n <= D.N; n++) top += (cc.b[n] * cc.b[n]) / 4;
        o.push('<h4>ZETA(2) PARSEVAL İLE</h4>');
        o.push(`<div class="satir">${tex(`b_n = \\dfrac{2(-1)^{n+1}}{n} \\;\\Rightarrow\\; \\dfrac{1}{\\pi}\\!\\int x^2 dx = \\dfrac{2\\pi^2}{3} = 4\\sum \\dfrac{1}{n^2}`)}</div>`);
        o.push(`<p class="not">Σ 1/n² ≈ ${top.toFixed(6)}; π²/6 = ${(pi * pi / 6).toFixed(6)}.</p>`);
      } else if (ornek.not === 'x2') {
        for (let n = 1; n <= D.N; n++) top += (cc.a[n] * cc.a[n]) / 16;
        const s = kismiToplam(cc, D.N, pi);
        o.push('<h4>ZETA(4) PARSEVAL İLE, ZETA(2) x = π\'DE</h4>');
        o.push(`<div class="satir">${tex(`a_n = \\dfrac{4(-1)^n}{n^2} \\;\\Rightarrow\\; \\dfrac{2\\pi^4}{5} = \\dfrac{2\\pi^4}{9} + 16\\sum \\dfrac{1}{n^4}`)}</div>`);
        o.push(`<p class="not">Σ 1/n⁴ ≈ ${top.toFixed(6)}; π⁴/90 = ${(pi ** 4 / 90).toFixed(6)}.</p>`);
        o.push(`<p class="not">x = π'de seri π² = π²/3 + 4 Σ 1/n² der: Σ 1/n² ≈ ${((s - cc.a[0] / 2) / 4).toFixed(5)}; π²/6 = ${(pi * pi / 6).toFixed(6)}.</p>`);
      } else if (ornek.not === 'kare') {
        for (let n = 1; n <= D.N; n++) top += (cc.b[n] * cc.b[n]) * (pi * pi) / 16;
        o.push('<h4>TEK SAYILARIN KARELERİ</h4>');
        o.push(`<div class="satir">${tex(`b_n = \\dfrac{4}{n\\pi}\\ (n \\text{ tek}) \\;\\Rightarrow\\; 2 = \\dfrac{16}{\\pi^2}\\sum_{n\\ \\text{tek}} \\dfrac{1}{n^2}`)}</div>`);
        o.push(`<p class="not">Σ(tek) 1/n² ≈ ${top.toFixed(6)}; π²/8 = ${(pi * pi / 8).toFixed(6)}.</p>`);
      }
    }
    yer.innerHTML = notlariYardimaAl(o.join(''));
  }

  // ------------------------------------------------------------------------------- Topla animasyonu
  let toplaId = 0;
  function toplaDur() {
    if (toplaId) cancelAnimationFrame(toplaId);
    toplaId = 0;
  }
  function topla() {
    toplaDur();
    const t0 = performance.now();
    const adim = (now: number) => {
      D.N = Math.min(60, 1 + Math.floor((now - t0) / 140));
      $<HTMLInputElement>('[data-girdi="N"]').value = String(D.N);
      sesGuncelle();
      iste(D.N >= 60);
      toplaId = D.N < 60 ? requestAnimationFrame(adim) : 0;
    };
    toplaId = requestAnimationFrame(adim);
  }

  // ------------------------------------------------------------------------------- Ses
  let ses: { ctx: AudioContext; osc: OscillatorNode; kazanc: GainNode } | null = null;
  function dalga(ctx: AudioContext): PeriodicWave | null {
    if (!S.c) return null;
    const cc = S.c;
    const adet = D.kaynak === 'tam' ? 100 : D.N;
    const re = new Float32Array(adet + 1);
    const im = new Float32Array(adet + 1);
    let tepe = 1e-9;
    const f = (x: number) => {
      let s = 0;
      for (let n = 1; n <= adet; n++) if (D.kaynak === 'tam' || n > CIPLER || ac(n)) s += cc.a[n] * Math.cos(n * x) + cc.b[n] * Math.sin(n * x);
      return s;
    };
    for (let i = 0; i < 512; i++) tepe = Math.max(tepe, Math.abs(f((2 * Math.PI * i) / 512)));
    for (let n = 1; n <= adet; n++) {
      if (D.kaynak !== 'tam' && n <= CIPLER && !ac(n)) continue;
      re[n] = cc.a[n] / tepe;
      im[n] = cc.b[n] / tepe;
    }
    return ctx.createPeriodicWave(re, im, { disableNormalization: true });
  }
  function sesGuncelle() {
    if (!ses) return;
    const w = dalga(ses.ctx);
    if (w) ses.osc.setPeriodicWave(w);
  }
  function sesBaslat() {
    if (ses || !S.c) return;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const kazanc = ctx.createGain();
      kazanc.gain.value = 0;
      const w = dalga(ctx);
      if (w) osc.setPeriodicWave(w);
      osc.frequency.value = 220;
      osc.connect(kazanc).connect(ctx.destination);
      osc.start();
      kazanc.gain.setTargetAtTime(0.16, ctx.currentTime, 0.05);
      ses = { ctx, osc, kazanc };
      D.sesAcik = true;
      sesKis(0.12);
    } catch {
      D.sesAcik = false;
    }
    sesDugme();
  }
  function sesDur() {
    if (ses) {
      const s = ses;
      ses = null;
      s.kazanc.gain.setTargetAtTime(0, s.ctx.currentTime, 0.03);
      setTimeout(() => {
        s.osc.stop();
        void s.ctx.close();
      }, 200);
    }
    D.sesAcik = false;
    sesKis(1);
    sesDugme();
  }
  function sesDugme() {
    const b = $('[data-ses]');
    b.setAttribute('aria-pressed', String(D.sesAcik));
    b.textContent = D.sesAcik ? 'Sesi kapat' : 'Sesi aç';
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sesDur();
  });
  // Sayfa değişirken araç sesi de ambiyans kısması da kalmasın
  document.addEventListener('astro:before-swap', () => sesDur(), { once: true });

  // ------------------------------------------------------------------------------- Çarklar
  function carkHesapla(yeni: boolean) {
    if (yeni) {
      C.seri = C.hedef.length ? sekilSerisi(C.hedef) : [];
      const r = $<HTMLInputElement>('[data-girdi="W"]');
      r.max = String(Math.min(C.seri.length, 120) || 1);
      D.W = kis(D.W, 1, +r.max);
      r.value = String(D.W);
      D.t = 0;
    }
    D.W = kis(D.W, 1, Math.max(1, C.seri.length));
    $<HTMLInputElement>('[data-girdi="W"]').value = String(D.W);
    C.yaklasik = C.seri.length ? carklaCiz(C.seri, D.W, 400) : [];
    C.hata = C.seri.length ? sekilHatasi(C.hedef, C.seri, D.W) : null;
    carkPanel();
  }
  function carkPanel() {
    $('[data-cikti="W"]').textContent = String(D.W);
    $('[data-cikti="hiz"]').textContent = D.hiz.toFixed(1);
    const yer = $('[data-cark-sonuc]');
    if (!C.seri.length) {
      yer.innerHTML = '<p class="not">Henüz şekil yok. Çiz\'e bas ve sahnede kapalı bir şekil çiz ya da hazır bir şekil seç.</p>';
      return;
    }
    const ilk = C.seri.slice(0, Math.min(D.W, 6));
    hudGoster(hudCark);
    hudYaz(hudYer, { W: `${D.W} / ${C.seri.length}`, sh: C.hata === null ? '—' : C.hata });
    yer.innerHTML = notlariYardimaAl(
      `<p class="not">${D.W} çark / ${C.seri.length}. Her çark e<sup>int</sup> dönüşü: n tam tur, işareti yönü verir.</p>` +
      `<div class="tz-tablo-sar"><table class="tz-tablo"><thead><tr><th>n</th><th>yarıçap</th><th>yön</th></tr></thead><tbody>` +
      ilk.map((q) => `<tr><td>${q.n}</td><td>${q.r.toFixed(3)}</td><td>${q.n === 0 ? 'sabit' : q.n > 0 ? 'ters saat' : 'saat'}</td></tr>`).join('') +
      `</tbody></table></div>` +
      `<p class="not">Ortalama uzaklık (şekle): ${C.hata === null ? '—' : C.hata.toFixed(4)}.</p>`,
    );
  }
  function cizCark() {
    if (!duz.hazirla()) return;
    if (ilkCark) {
      ilkCark = false;
      duz.sigdir({ x0: -2.6, x1: 2.6, y0: -2.6, y1: 2.6 });
    }
    const R = RR();
    const c = duz.ctx;
    c.clearRect(0, 0, duz.w, duz.h);
    // sade ızgara: ekseni soluk çiz
    duz.eksen(R, ['', ''], false, '');
    const cizPoli = (p: Nokta[], renk: string, kal: number, alfa: number, kapat = true) => {
      if (p.length < 2) return;
      c.save();
      c.strokeStyle = renk;
      c.lineWidth = kal;
      c.globalAlpha = alfa;
      c.lineJoin = 'round';
      c.beginPath();
      p.forEach((q, i) => (i ? c.lineTo(duz.px(q.x), duz.py(q.y)) : c.moveTo(duz.px(q.x), duz.py(q.y))));
      if (kapat) c.closePath();
      c.stroke();
      c.restore();
    };
    if (D.ham.length && D.kalem) cizPoli(D.ham, R.metin, 2, 0.9, false);
    if (!C.seri.length) return;
    cizPoli(C.hedef, R.soluk, 1.4, 0.7);
    cizPoli(C.yaklasik, R.vurgu2, 1.2, 0.4);
    // Zincir
    const z = carkZinciri(C.seri, D.W, D.t);
    for (let i = 0; i < D.W; i++) {
      const r = C.seri[i].r / duz.gor.s;
      if (r < 0.6) continue;
      c.save();
      c.strokeStyle = R.vurgu;
      c.globalAlpha = 0.28;
      c.lineWidth = 1;
      c.beginPath();
      c.arc(duz.px(z[i].x), duz.py(z[i].y), r, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    cizPoli(z, R.vurgu, 1.4, 0.95, false);
    // İz: şu ana kadar çizilen kısım
    const k = Math.max(1, Math.floor((C.yaklasik.length * D.t) / (2 * Math.PI)));
    cizPoli(C.yaklasik.slice(0, k + 1), R.sicak, 2.6, 1, false);
    const uc = z[z.length - 1];
    duz.nokta({ re: uc.x, im: uc.y }, R.sicak, 4.5, false, R.zemin);
  }
  let ilkCark = true;
  const noktaK = (z: { re: number; im: number }): Nokta => ({ x: z.re, y: z.im });
  duz.etkilesim({
    tutamaklar: (): Tutamak[] => [],
    kalem: () => D.kalem,
    ciz(z, tur) {
      if (tur === 'bas') {
        D.ham = [noktaK(z)];
        D.oynuyor = false;
      } else if (tur === 'devam') {
        const son = D.ham[D.ham.length - 1];
        if (Math.hypot(z.re - son.x, z.im - son.y) > 3 * duz.gor.s) D.ham.push(noktaK(z));
      } else {
        if (D.ham.length >= 8) {
          C.hedef = kapaliYenidenOrnekle(D.ham, 512);
          D.sekil = '';
          $<HTMLSelectElement>('[data-sekil]').value = '';
          carkHesapla(true);
          D.kalem = false;
          duz.tuval.classList.remove('kalem');
          $('[data-cizim]').setAttribute('aria-pressed', 'false');
          D.oynuyor = true;
        }
        const o = $('[data-oynat]');
        o.setAttribute('aria-pressed', String(D.oynuyor));
        o.textContent = D.oynuyor ? 'Duraklat' : 'Oynat';
        dongu();
      }
      iste(false);
    },
    degisti: () => iste(false),
  });
  let dongusu = 0;
  function dongu() {
    if (dongusu || D.mod !== 'cark' || !D.oynuyor) return;
    let onceki = performance.now();
    const adim = (now: number) => {
      D.t = (D.t + ((now - onceki) / 8000) * D.hiz * 2 * Math.PI) % (2 * Math.PI);
      onceki = now;
      iste(false);
      dongusu = D.mod === 'cark' && D.oynuyor ? requestAnimationFrame(adim) : 0;
    };
    dongusu = requestAnimationFrame(adim);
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
      $('[data-cikti="N"]').textContent = String(D.N);
      if (D.mod === 'seri') {
        cizAna();
        cizTerim();
        cizSpek();
        cizCarpim();
        cizHata();
        parsevalYaz();
      } else {
        carkPanel();
        cizCark();
      }
      if (adreseYaz) {
        adreseYaz = false;
        adresYaz();
      }
    });
  }
  const ro = new ResizeObserver(() => iste(false));
  ro.observe($('[data-sahne]'));
  ro.observe(gSpek.t);

  ornekYukle(fOrnekBul(ayar.ornek) ?? FORNEKLER[0]);
  if (adrestenOku()) ornekIsaretle();
  $<HTMLInputElement>('[data-girdi="N"]').value = String(D.N);
  derle();
  modKur();
  if (D.mod === 'cark') {
    C.hedef = kapaliYenidenOrnekle(sekilNoktalari(D.sekil || 'kalp', 600), 512);
    carkHesapla(true);
  }
  iste(false);
}
