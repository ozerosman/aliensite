// Fonksiyon çizicinin arayüzü: kutular, kaydırıcılar, 2B tuval, sürükleme ve yakınlaştırma,
// modların çizimi ve panelleri. Hesap fonksiyon.ts'te (saf); burada sadece DOM ve çizim var.
//
// Çizim isteğe bağlı: bir şey değişince `iste()` bir sonraki kareye çizim koyar. Fonksiyon ya da
// parametre değişince ağır olmayan hesaplar (limit, Taylor, Riemann) `hesapla()` ile yenilenir;
// görünüme bağlı olanlar (örnekleme, işaretler, δ, birikim) her çizimde.
import katex from 'katex';
import { tuvalHazirla, renkler, Eksen, guzelAdim, YAZI_HUD, type Renkler } from '../sim/grafik';
import { kabuk, sayilarOku, sayilarYaz } from './kabuk';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudKutusu, hudYaz } from '../gorsel/hud';
import { hesapla as ifadeHesapla, latexYaz, turev as sayisalTurev, taylorDeger } from '../mat/index';
import {
  FADLAR,
  MODLAR,
  PARAMETRE_ARALIK,
  fonksiyonlariDerle,
  ornekle,
  isaretler,
  kesisimler,
  limitBul,
  deltaBul,
  taylor,
  riemannToplam,
  kesinIntegral,
  birikim,
  sayiliMetin,
  egriDerle,
  egriOrnekle,
  ornekBul,
  FORNEKLER,
  YONTEMLER,
  type FAd,
  type F,
  type Mod,
  type Yontem,
  type Derleme,
  type Gorunum,
  type PAralik,
  type Parametreler,
  type LimitBilgi,
  type FOrnek,
  type TaylorBilgi,
  type FTur,
  type EgriDerli,
  type EgriNokta,
} from './fonksiyon';

const bosEk = () => ({ y: '', t0: '0', t1: '2*pi' });

// ------------------------------------------------------------------------------- Yazı yardımcıları
const tex = (s: string, blok = false) => katex.renderToString(s, { throwOnError: false, displayMode: blok });

/** Sayıyı kısa yaz: b anlamlı basamak, çok büyük/küçükte üslü. LaTeX için. */
function sayiTex(x: number, b = 6): string {
  if (Number.isNaN(x)) return '\\text{tanımsız}';
  if (x === Infinity) return '+\\infty';
  if (x === -Infinity) return '-\\infty';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e6 || a < 1e-4) {
    const [m, e] = x.toExponential(b - 1).split('e');
    return `${m.replace(/\.?0+$/, '')}\\times 10^{${+e}}`;
  }
  const s = x.toPrecision(b);
  return s.includes('.') && !s.includes('e') ? s.replace(/\.?0+$/, '') : s;
}
/** Düz metin için (tuval etiketi, kaydırıcı çıktısı): eksi işareti − */
function sayiMetin(x: number, b = 4): string {
  if (Number.isNaN(x)) return 'tanımsız';
  if (!Number.isFinite(x)) return x > 0 ? '+∞' : '−∞';
  if (x === 0) return '0';
  const a = Math.abs(x);
  let s: string;
  if (a >= 1e6 || a < 1e-4) s = x.toExponential(b - 1).replace(/\.?0+e/, 'e');
  else {
    s = x.toPrecision(b);
    if (s.includes('.') && !s.includes('e')) s = s.replace(/\.?0+$/, '');
  }
  return s.replace('-', '−');
}
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const html = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

interface Ayar {
  ornek: string;
  mod: Mod;
  a?: number;
  fonksiyonlar: Partial<Record<FAd, string | undefined>> | null;
}

type TKatman = 'kesen' | 'teget' | 'd1' | 'd2' | 'sayisal' | 'artan' | 'bukey';
type IsaretAd = 'kok' | 'ekstremum' | 'bukum' | 'kesisim';
const ISARET_HARF: Record<IsaretAd, string> = { kok: 'k', ekstremum: 'e', bukum: 'b', kesisim: 's' };
const TKATMAN_HARF: Record<TKatman, string> = { kesen: 'k', teget: 't', d1: '1', d2: '2', sayisal: 's', artan: 'a', bukey: 'b' };

interface Tutamak {
  ad: 'limit-a' | 'turev-p' | 'taylor-a' | 'integral-a' | 'integral-b' | 'egri-t';
  /** Dikey çizgi mi (sadece x'e göre tutulur) yoksa eğri üstünde nokta mı */
  cizgi: boolean;
  px: number;
  py: number;
}

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const kab = kabuk(kok);
  const ayar = JSON.parse(kok.dataset.ayar!) as Ayar;
  const tuval = $<HTMLCanvasElement>('[data-tuval]');
  const ctx = tuval.getContext('2d')!;
  const imlecEl = $('[data-imlec]');
  // v0.14: imlecin altındaki x, f(x), f′(x) sahnenin içindeki HUD'da (aktif fonksiyon için)
  const hudYer = document.createElement('div');
  hudYer.className = 'hud-kutular tz-hud tz-hud-2b tz-hud-kacak';
  hudYer.dataset.yan = 'sag';
  const hudKutu = hudKutusu('İmleç', [{ ad: 'x', id: 'x' }, { ad: 'f(x)', id: 'y', sonuc: true }, { ad: 'f′(x)', id: 'd' }], { nokta: 'var(--fc-f)' });
  hudYer.append(hudKutu);
  imlecEl.parentElement!.append(hudYer);
  const hudAd = [...hudKutu.querySelectorAll<HTMLElement>('.hud-satir > span')];
  function hudImlec(x: number | null) {
    const ad = D.aktif;
    const b = bagli[ad];
    hudKutu.style.setProperty('--hud-nokta', `var(--fc-${ad})`);
    hudAd[1].textContent = `${ad}(x)`;
    hudAd[2].textContent = `${ad}′(x)`;
    if (x === null || !b || D.gizli.has(ad)) return hudYaz(hudYer, { x: '—', y: '—', d: '—' });
    hudYaz(hudYer, { x, y: b.f(x), d: b.d1(x) });
  }
  // v0.15: HUD kutusu sağ altta durur (sol üstteki f(x) etiketini ve eğrinin ilk tepesini örtmesin);
  // imleç kutuya yaklaşınca öbür alt köşeye geçer, eğri üstünde gezerken kutunun altında kalmasın.
  function hudYanSec(px: number, py: number) {
    const sahne = hudYer.parentElement!.getBoundingClientRect();
    const r = hudYer.getBoundingClientRect();
    const pay = 40;
    const sol = r.left - sahne.left;
    const ust = r.top - sahne.top;
    if (px > sol - pay && px < sol + r.width + pay && py > ust - pay && py < ust + r.height + pay) {
      hudYer.dataset.yan = hudYer.dataset.yan === 'sol' ? 'sag' : 'sol';
    }
  }
  const ornekSec = kok.closest('[data-arac]')?.querySelector<HTMLSelectElement>('[data-ornek]') ?? null;
  const girdi = (ad: string) => $<HTMLInputElement>(`[data-girdi="${ad}"]`);
  const cikti = (ad: string) => $<HTMLOutputElement>(`[data-cikti="${ad}"]`);
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------------------------- Durum
  const D = {
    kaynak: { f: '', g: '', h: '', k: '' } as Record<FAd, string>,
    /** Kutunun türü: y = f(x), parametrik ya da kutupsal */
    tur: { f: 'y', g: 'y', h: 'y', k: 'y' } as Record<FAd, FTur>,
    /** Eğri kutularının ek alanları: y(t) ve aralık */
    ek: { f: bosEk(), g: bosEk(), h: bosEk(), k: bosEk() } as Record<FAd, { y: string; t0: string; t1: string }>,
    /** Eğri oynatıcı: hangi eğri, t'nin aralıktaki yeri (0–1), katmanlar */
    egri: { ad: 'f' as FAd, u: 0.3, oynuyor: false, hiz: true, yaricap: true, iz: false },
    gizli: new Set<FAd>(),
    p: {} as Parametreler,
    aralik: {} as Record<string, PAralik>,
    mod: ayar.mod,
    aktif: 'f' as FAd,
    gor: { x0: -10, x1: 10, y0: -5, y1: 5 },
    xBas: [-10, 10] as [number, number],
    /** Eğri örneklerinde başlangıç y aralığı (eşit ölçekle) */
    yBas: null as [number, number] | null,
    isaret: { kok: true, ekstremum: true, bukum: false, kesisim: true } as Record<IsaretAd, boolean>,
    limit: { metin: '0', a: 0, h: 0.25, eps: -0.6, bant: true },
    turev: {
      x: 1,
      h: 0,
      katman: { kesen: true, teget: true, d1: true, d2: false, sayisal: false, artan: false, bukey: false } as Record<TKatman, boolean>,
    },
    taylor: { a: 0, n: 5, kapali: new Set<number>() },
    integral: { a: 0, b: 1, yontem: 'orta' as Yontem, n: 8, birikim: false },
  };

  let derleme: Derleme = { fonksiyonlar: {}, hatalar: {}, parametreler: [] };
  let bagli: Partial<Record<FAd, { f: F; d1: F; d2: F }>> = {};
  let egriler: Partial<Record<FAd, EgriDerli>> = {};
  let egriBagli: Partial<Record<FAd, (t: number) => EgriNokta>> = {};
  /** y = f(x) kutularının ve eğrilerin bütün parametreleri */
  let tumParametreler: string[] = [];

  // ------------------------------------------------------------------------------- Örnek ve adres
  function ornekYukle(o: FOrnek, a?: number) {
    for (const ad of FADLAR) {
      const e = o.egriler?.[ad];
      D.tur[ad] = e ? e.tur : 'y';
      D.kaynak[ad] = e ? e.x : (o.fonksiyonlar[ad] ?? '');
      D.ek[ad] = e ? { y: e.y ?? '', t0: e.t0, t1: e.t1 } : bosEk();
    }
    D.yBas = o.y ?? null;
    D.egri.u = 0.3;
    D.gizli.clear();
    Object.assign(D.p, o.parametreler ?? {});
    D.xBas = o.x ?? [-10, 10];
    D.aktif = 'f';
    D.limit.a = a ?? o.limitA ?? 0;
    D.limit.metin = limitMetni(D.limit.a);
    D.turev.x = a ?? o.turevX ?? (D.xBas[0] + D.xBas[1]) / 2 + (D.xBas[1] - D.xBas[0]) * 0.1;
    D.taylor.a = a ?? o.taylorA ?? (D.xBas[0] + D.xBas[1]) / 2;
    D.taylor.kapali.clear();
    const [ia, ib] = o.integral ?? [D.xBas[0] + (D.xBas[1] - D.xBas[0]) * 0.3, D.xBas[0] + (D.xBas[1] - D.xBas[0]) * 0.6];
    D.integral.a = a ?? ia;
    D.integral.b = a !== undefined && a >= ib ? a + 1 : ib;
  }
  function limitMetni(a: number): string {
    if (a === Infinity) return 'inf';
    if (a === -Infinity) return '-inf';
    for (const [k, ad] of [
      [Math.PI / 2, 'pi/2'],
      [Math.PI, 'pi'],
      [-Math.PI / 2, '-pi/2'],
      [-Math.PI, '-pi'],
    ] as const)
      if (Math.abs(a - k) < 1e-12) return ad;
    return String(+a.toPrecision(10));
  }

  function adrestenOku(): boolean {
    const u = kab.oku();
    if (!u || !FADLAR.some((a) => u.has(a) || u.has('T.' + a))) return false;
    for (const ad of FADLAR) {
      D.kaynak[ad] = u.get(ad) ?? '';
      const t = u.get('T.' + ad);
      D.tur[ad] = t === 'p' ? 'param' : t === 'r' ? 'kutup' : 'y';
      const a = (u.get('A.' + ad) ?? '').split(';');
      D.ek[ad] = { y: u.get('Y.' + ad) ?? '', t0: a.length === 2 ? a[0] : '0', t1: a.length === 2 ? a[1] : '2*pi' };
    }
    const ea = u.get('ea') as FAd;
    if ((FADLAR as readonly string[]).includes(ea)) D.egri.ad = ea;
    if (u.has('eu') && Number.isFinite(+u.get('eu')!)) D.egri.u = kis(+u.get('eu')!, 0, 1);
    if (u.has('ek')) {
      const k = u.get('ek')!;
      D.egri.hiz = k.includes('v');
      D.egri.yaricap = k.includes('r');
      D.egri.iz = k.includes('i');
    }
    D.gizli = new Set([...(u.get('gz') ?? '')].filter((c): c is FAd => (FADLAR as readonly string[]).includes(c)));
    for (const [k, v] of u) {
      if (k.startsWith('p.') && Number.isFinite(+v)) D.p[k.slice(2)] = +v;
      if (k.startsWith('r.')) {
        const r = sayilarOku(v, 3);
        if (r && r[0] < r[1] && r[2] > 0) D.aralik[k.slice(2)] = { min: r[0], max: r[1], adim: r[2] };
      }
    }
    const m = u.get('m') as Mod;
    if (MODLAR.some((x) => x.id === m)) D.mod = m;
    const af = u.get('af') as FAd;
    if ((FADLAR as readonly string[]).includes(af)) D.aktif = af;
    const v = sayilarOku(u.get('v'), 4);
    if (v && v[0] < v[1] && v[2] < v[3]) {
      D.gor = { x0: v[0], x1: v[1], y0: v[2], y1: v[3] };
      D.xBas = [v[0], v[1]];
    }
    if (u.has('i')) for (const [ad, h] of Object.entries(ISARET_HARF)) D.isaret[ad as IsaretAd] = u.get('i')!.includes(h);
    const sayi = (k: string, onceki: number) => (u.has(k) && Number.isFinite(+u.get(k)!) ? +u.get(k)! : onceki);
    if (u.has('la')) {
      D.limit.metin = u.get('la')!;
      D.limit.a = limitNoktasi(D.limit.metin) ?? 0;
    }
    D.limit.eps = kis(sayi('le', D.limit.eps), -3, 1);
    D.limit.h = kis(sayi('lh', D.limit.h), 0, 1);
    D.limit.bant = u.get('lb') !== '0';
    D.turev.x = sayi('tx', D.turev.x);
    D.turev.h = kis(sayi('th', D.turev.h), -4, 0.5);
    if (u.has('tk')) for (const [ad, h] of Object.entries(TKATMAN_HARF)) D.turev.katman[ad as TKatman] = u.get('tk')!.includes(h);
    D.taylor.a = sayi('sa', D.taylor.a);
    D.taylor.n = kis(Math.round(sayi('sn', D.taylor.n)), 0, 20);
    D.taylor.kapali = new Set((u.get('sk') ?? '').split(',').filter(Boolean).map(Number));
    D.integral.a = sayi('ia', D.integral.a);
    D.integral.b = sayi('ib', D.integral.b);
    const y = u.get('iy') as Yontem;
    if (YONTEMLER.some((x) => x.id === y)) D.integral.yontem = y;
    D.integral.n = kis(Math.round(sayi('in', D.integral.n)), 1, 100);
    D.integral.birikim = u.get('iF') === '1';
    return !!v;
  }

  function adresYaz() {
    const q = new URLSearchParams();
    for (const ad of FADLAR) {
      if (D.kaynak[ad].trim()) q.set(ad, D.kaynak[ad]);
      if (D.tur[ad] === 'y') continue;
      q.set('T.' + ad, D.tur[ad] === 'param' ? 'p' : 'r');
      if (D.tur[ad] === 'param' && D.ek[ad].y.trim()) q.set('Y.' + ad, D.ek[ad].y);
      q.set('A.' + ad, `${D.ek[ad].t0};${D.ek[ad].t1}`);
    }
    if (D.mod === 'ciz' && Object.keys(egriler).length) {
      if (D.egri.ad !== 'f') q.set('ea', D.egri.ad);
      q.set('eu', String(+D.egri.u.toFixed(4)));
      q.set('ek', (D.egri.hiz ? 'v' : '') + (D.egri.yaricap ? 'r' : '') + (D.egri.iz ? 'i' : '') || '-');
    }
    if (D.gizli.size) q.set('gz', [...D.gizli].join(''));
    for (const p of tumParametreler) {
      q.set('p.' + p, String(+D.p[p].toPrecision(6)));
      const r = D.aralik[p];
      if (r && (r.min !== PARAMETRE_ARALIK.min || r.max !== PARAMETRE_ARALIK.max || r.adim !== PARAMETRE_ARALIK.adim))
        q.set('r.' + p, sayilarYaz([r.min, r.max, r.adim]));
    }
    q.set('m', D.mod);
    if (D.aktif !== 'f') q.set('af', D.aktif);
    q.set('v', [D.gor.x0, D.gor.x1, D.gor.y0, D.gor.y1].map((x) => +x.toPrecision(5)).join(','));
    q.set('i', (Object.keys(ISARET_HARF) as IsaretAd[]).filter((a) => D.isaret[a]).map((a) => ISARET_HARF[a]).join('') || '-');
    if (D.mod === 'limit') {
      q.set('la', D.limit.metin);
      q.set('le', String(D.limit.eps));
      q.set('lh', String(D.limit.h));
      if (!D.limit.bant) q.set('lb', '0');
    } else if (D.mod === 'turev') {
      q.set('tx', String(+D.turev.x.toPrecision(6)));
      q.set('th', String(D.turev.h));
      q.set('tk', (Object.keys(TKATMAN_HARF) as TKatman[]).filter((a) => D.turev.katman[a]).map((a) => TKATMAN_HARF[a]).join('') || '-');
    } else if (D.mod === 'taylor') {
      q.set('sa', String(+D.taylor.a.toPrecision(6)));
      q.set('sn', String(D.taylor.n));
      if (D.taylor.kapali.size) q.set('sk', [...D.taylor.kapali].join(','));
    } else if (D.mod === 'integral') {
      q.set('ia', String(+D.integral.a.toPrecision(6)));
      q.set('ib', String(+D.integral.b.toPrecision(6)));
      q.set('iy', D.integral.yontem);
      q.set('in', String(D.integral.n));
      if (D.integral.birikim) q.set('iF', '1');
    }
    kab.yaz(q);
  }

  /** "pi/2", "inf", "-∞", "3" → sayı; hatalıysa null (ve hata kutusu). */
  function limitNoktasi(metin: string): number | null {
    const s = metin.trim().replace(/^\+/, '');
    if (/^(inf|∞|\+inf|infinity)$/i.test(s)) return Infinity;
    if (/^-(inf|∞|infinity)$/i.test(s)) return -Infinity;
    try {
      const v = ifadeHesapla(s);
      return typeof v === 'number' && !Number.isNaN(v) ? v : null;
    } catch {
      return null;
    }
  }

  // ------------------------------------------------------------------------------- Derleme ve kutular
  function derle() {
    // Eğri kutuları y = f(x) derlemesine girmez (çağrılamazlar); ayrı derlenir
    const yKaynak = Object.fromEntries(FADLAR.map((a) => [a, D.tur[a] === 'y' ? D.kaynak[a] : ''])) as Record<FAd, string>;
    derleme = fonksiyonlariDerle(yKaynak);
    egriler = {};
    tumParametreler = [...derleme.parametreler];
    for (const ad of FADLAR) {
      const hataEl = $(`[data-hata="${ad}"]`);
      const on = $(`[data-onizleme="${ad}"]`);
      let h = derleme.hatalar[ad] as { goster(): string } | undefined;
      let onizleme = '';
      if (D.tur[ad] === 'y') {
        const fd = derleme.fonksiyonlar[ad];
        onizleme = fd ? tex(`${ad}(x) = ${fd.latex}`) : '';
      } else if (D.kaynak[ad].trim() || D.ek[ad].y.trim()) {
        try {
          const e = egriDerle(ad, { tur: D.tur[ad] as 'param' | 'kutup', x: D.kaynak[ad], y: D.ek[ad].y, t0: D.ek[ad].t0, t1: D.ek[ad].t1 });
          egriler[ad] = e;
          for (const p of e.parametreler) if (!tumParametreler.includes(p)) tumParametreler.push(p);
          onizleme =
            e.tur === 'param'
              ? tex(`${ad}:\\ \\big(x(t),\\, y(t)\\big) = \\big(${e.latex[0]},\\ ${e.latex[1]}\\big)`)
              : tex(`${ad}:\\ r(\\theta) = ${e.latex[0]}`);
        } catch (err) {
          const alan = (err as { alan?: number }).alan;
          const g = (err as { goster?: () => string }).goster?.() ?? String(err);
          h = { goster: () => (alan === 1 ? 'y(t): ' : alan === 2 ? 'Aralık: ' : '') + g };
        }
      }
      hataEl.hidden = !h;
      hataEl.textContent = h ? h.goster() : '';
      on.innerHTML = onizleme;
    }
    for (const p of tumParametreler) {
      if (!(p in D.p)) D.p[p] = 1;
      if (!D.aralik[p]) D.aralik[p] = { ...PARAMETRE_ARALIK };
      const r = D.aralik[p];
      if (D.p[p] < r.min) r.min = Math.floor(D.p[p]);
      if (D.p[p] > r.max) r.max = Math.ceil(D.p[p]);
    }
    parametreleriKur();
    aktifSecenekleri();
    bagla();
  }

  function bagla() {
    bagli = {};
    for (const ad of FADLAR) {
      const fd = derleme.fonksiyonlar[ad];
      if (fd) bagli[ad] = { f: fd.bagla(D.p), d1: fd.turev.bagla(D.p), d2: fd.ikinci.bagla(D.p) };
    }
    egriBagli = {};
    for (const ad of FADLAR) {
      const e = egriler[ad];
      if (e) egriBagli[ad] = e.bagla(D.p);
    }
    if (!egriler[D.egri.ad]) D.egri.ad = (FADLAR.find((a) => egriler[a]) ?? 'f') as FAd;
    hesapla();
  }

  const tanimlilar = () => FADLAR.filter((a) => derleme.fonksiyonlar[a]);
  function aktifSecenekleri() {
    const sec = $<HTMLSelectElement>('[data-aktif]');
    const t = tanimlilar();
    if (!t.includes(D.aktif) && t.length) D.aktif = t[0];
    const yeni = t.map((a) => `<option value="${a}"${a === D.aktif ? ' selected' : ''}>${a}(x)</option>`).join('');
    if (sec.innerHTML !== yeni) sec.innerHTML = yeni;
    sec.value = D.aktif;
  }

  let paramAdlari = '';
  function parametreleriKur() {
    const kutu = $('[data-param-kutu]');
    const yer = $('[data-parametreler]');
    const adlar = tumParametreler;
    kutu.hidden = !adlar.length;
    if (adlar.join(',') === paramAdlari) {
      for (const p of adlar) paramDegerYaz(p);
      return;
    }
    paramAdlari = adlar.join(',');
    yer.innerHTML = adlar
      .map((p) => {
        const r = D.aralik[p];
        const e = html(p);
        return `<div class="fc-param" data-p="${e}">
          <span class="fc-pad">${tex(latexYaz({ tur: 'ad', ad: p, bas: 0, son: 0 }))}</span>
          <input type="range" data-pk="${e}" min="${r.min}" max="${r.max}" step="${r.adim}" value="${D.p[p]}" aria-label="${e} parametresi" />
          <input type="number" data-ps="${e}" step="${r.adim}" value="${+D.p[p].toPrecision(6)}" inputmode="decimal" aria-label="${e} değeri" />
          <button class="dugme fc-mini" type="button" data-pa="${e}" aria-expanded="false" title="Aralık ve adım">⋯</button>
          <div class="fc-param-aralik soluk" data-par="${e}" hidden>
            en az <input type="number" data-pmin="${e}" value="${r.min}" step="any" aria-label="${e} en az" />
            en çok <input type="number" data-pmax="${e}" value="${r.max}" step="any" aria-label="${e} en çok" />
            adım <input type="number" data-padim="${e}" value="${r.adim}" step="any" min="0" aria-label="${e} adımı" />
          </div>
        </div>`;
      })
      .join('');
  }
  function paramDegerYaz(p: string) {
    const r = D.aralik[p];
    const k = yerP<HTMLInputElement>('pk', p);
    const s = yerP<HTMLInputElement>('ps', p);
    if (!k || !s) return;
    k.min = String(r.min);
    k.max = String(r.max);
    k.step = String(r.adim);
    if (document.activeElement !== k) k.value = String(D.p[p]);
    if (document.activeElement !== s) s.value = String(+D.p[p].toPrecision(6));
  }
  const yerP = <T extends Element>(veri: string, p: string) =>
    [...kok.querySelectorAll<T>(`[data-${veri}]`)].find((e) => (e as unknown as HTMLElement).dataset[veriAnahtar(veri)] === p) ?? null;
  const veriAnahtar = (v: string) => v.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

  // ------------------------------------------------------------------------------- Mod hesapları
  // Görünümden bağımsız olanlar burada (fonksiyon, parametre ya da mod ayarı değişince)
  let limitBilgi: LimitBilgi | null = null;
  let taylorBilgi: TaylorBilgi | null = null;
  let riemann: ReturnType<typeof riemannToplam> | null = null;
  let kesin: ReturnType<typeof kesinIntegral> | null = null;
  let riemannHatalari: [number, number][] = [];

  const aktifF = () => bagli[D.aktif];
  function hesapla() {
    const A = aktifF();
    limitBilgi = taylorBilgi = riemann = kesin = null;
    riemannHatalari = [];
    if (!A) return;
    if (D.mod === 'limit') limitBilgi = limitBul(A.f, D.limit.a);
    if (D.mod === 'taylor') taylorBilgi = taylor(derleme.fonksiyonlar[D.aktif]!, D.p, D.taylor.a, D.taylor.n);
    if (D.mod === 'integral') {
      const { a, b, n, yontem } = D.integral;
      riemann = riemannToplam(A.f, a, b, n, yontem);
      kesin = kesinIntegral(A.f, a, b);
      if (kesin.guvenilir)
        for (const m of [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50, 64, 80, 100, 128, 160, 200, 256]) {
          const s = riemannToplam(A.f, a, b, m, yontem);
          riemannHatalari.push([s.n, Math.abs(s.toplam - kesin.deger)]);
        }
    }
  }

  // ------------------------------------------------------------------------------- Görünüm
  let eksen = new Eksen({ x: [-10, 10], y: [-5, 5], bosluk: [10, 10, 20, 42] });
  const gorunum = (): Gorunum => ({ ...D.gor, w: eksen.sag - eksen.sol, h: eksen.alt - eksen.ust });

  /** Görünen fonksiyonların değerlerine göre dikey aralık (uç %2'ler kırpılır). */
  function sigdir() {
    const ys: number[] = [];
    const N = 400;
    for (const ad of FADLAR) {
      const b = bagli[ad];
      if (!b || D.gizli.has(ad)) continue;
      for (let i = 0; i <= N; i++) {
        const y = b.f(D.gor.x0 + ((D.gor.x1 - D.gor.x0) * (i + 0.37)) / (N + 1));
        if (Number.isFinite(y)) ys.push(y);
      }
    }
    for (const ad of FADLAR) {
      const n = egriBagli[ad];
      const e = egriler[ad];
      if (!n || !e || D.gizli.has(ad)) continue;
      for (let i = 0; i <= N; i++) {
        const q = n(e.t0 + ((e.t1 - e.t0) * i) / N);
        if (Number.isFinite(q.y) && q.x >= D.gor.x0 && q.x <= D.gor.x1) ys.push(q.y);
      }
    }
    if (!ys.length) {
      D.gor.y0 = -5;
      D.gor.y1 = 5;
      return;
    }
    ys.sort((a, b) => a - b);
    let lo = ys[Math.floor(ys.length * 0.02)];
    let hi = ys[Math.ceil(ys.length * 0.98) - 1];
    // 0 yakındaysa ekseni de içine al
    if (lo > 0 && lo < (hi - lo) * 0.5) lo = 0;
    if (hi < 0 && -hi < (hi - lo) * 0.5) hi = 0;
    if (hi - lo < 1e-9) {
      lo -= 1;
      hi += 1;
    }
    const pay = (hi - lo) * 0.12;
    D.gor.y0 = lo - pay;
    D.gor.y1 = hi + pay;
  }
  function bastan() {
    [D.gor.x0, D.gor.x1] = D.xBas;
    if (D.yBas) {
      [D.gor.y0, D.gor.y1] = D.yBas;
      esitOlcek(true);
    } else sigdir();
  }
  /**
   * x ve y'de aynı ölçek (bir birim iki eksende aynı piksel). `genislet`: aralıklardan hiçbiri
   * küçülmesin (eğri örneği), yoksa y aralığı korunur ve x ona göre ayarlanır.
   */
  function esitOlcek(genislet = false) {
    const W = Math.max(1, tuval.clientWidth - 52);
    const H = Math.max(1, tuval.clientHeight - 30);
    if (tuval.clientWidth < 10) return;
    const g = D.gor;
    const cx = (g.x0 + g.x1) / 2;
    const cy = (g.y0 + g.y1) / 2;
    let s = (g.y1 - g.y0) / H;
    if (genislet) s = Math.max(s, (g.x1 - g.x0) / W);
    D.gor = { x0: cx - (W * s) / 2, x1: cx + (W * s) / 2, y0: cy - (H * s) / 2, y1: cy + (H * s) / 2 };
  }

  // ------------------------------------------------------------------------------- Çizim yardımcıları
  let R: Renkler;
  let renkF: Record<FAd, string> = { f: '#5fe3ff', g: '#ffb86b', h: '#a98bff', k: '#7ee08a' };
  let renkArtan = '#7ee08a';
  let renkAzalan = '#ff8a8a';

  const PX = (x: number) => eksen.px(x);
  const PY = (y: number) => kis(eksen.py(y), -1e4, 1e4);

  function polyCiz(parcalar: number[][], renk: string, kalinlik = 2, kesik: number[] = [], alfa = 1) {
    ctx.save();
    ctx.strokeStyle = renk;
    ctx.lineWidth = kalinlik;
    ctx.globalAlpha = alfa;
    ctx.setLineDash(kesik);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const p of parcalar) {
      ctx.moveTo(PX(p[0]), PY(p[1]));
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(PX(p[i]), PY(p[i + 1]));
    }
    ctx.stroke();
    ctx.restore();
  }
  function egri(f: F, renk: string, kalinlik = 2, kesik: number[] = [], alfa = 1) {
    const p = ornekle(f, gorunum());
    polyCiz(p, renk, kalinlik, kesik, alfa);
    return p;
  }
  function noktaCiz(x: number, y: number, renk: string, r = 4.5, bos = false) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    ctx.beginPath();
    ctx.arc(PX(x), PY(y), r, 0, Math.PI * 2);
    if (bos) {
      ctx.fillStyle = R.zemin;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = renk;
      ctx.stroke();
    } else {
      ctx.fillStyle = renk;
      ctx.fill();
    }
  }
  function dikey(x: number, renk: string, kesik = [5, 4], alfa = 0.8) {
    ctx.save();
    ctx.strokeStyle = renk;
    ctx.globalAlpha = alfa;
    ctx.setLineDash(kesik);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.round(PX(x)) + 0.5, eksen.ust);
    ctx.lineTo(Math.round(PX(x)) + 0.5, eksen.alt);
    ctx.stroke();
    ctx.restore();
  }
  function yatay(y: number, renk: string, kesik = [5, 4], alfa = 0.8) {
    ctx.save();
    ctx.strokeStyle = renk;
    ctx.globalAlpha = alfa;
    ctx.setLineDash(kesik);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(eksen.sol, Math.round(PY(y)) + 0.5);
    ctx.lineTo(eksen.sag, Math.round(PY(y)) + 0.5);
    ctx.stroke();
    ctx.restore();
  }
  function bant(x0: number, x1: number, y0: number, y1: number, renk: string, alfa: number) {
    ctx.save();
    ctx.fillStyle = renk;
    ctx.globalAlpha = alfa;
    const a = Math.max(eksen.sol, Math.min(PX(x0), PX(x1)));
    const b = Math.min(eksen.sag, Math.max(PX(x0), PX(x1)));
    const c = Math.max(eksen.ust, Math.min(PY(y0), PY(y1)));
    const d = Math.min(eksen.alt, Math.max(PY(y0), PY(y1)));
    if (b > a && d > c) ctx.fillRect(a, c, b - a, d - c);
    ctx.restore();
  }
  function etiket(metin: string, px: number, py: number, renk: string, hiza: CanvasTextAlign = 'left') {
    ctx.save();
    ctx.font = YAZI_HUD;
    ctx.textAlign = hiza;
    ctx.lineWidth = 3;
    ctx.strokeStyle = R.zemin;
    ctx.strokeText(metin, px, py);
    ctx.fillStyle = renk;
    ctx.fillText(metin, px, py);
    ctx.restore();
  }
  /** Tutamak: dikey çizginin altında küçük bir kulp */
  function kulp(x: number, renk: string, yazi: string) {
    const px = PX(x);
    if (px < eksen.sol - 2 || px > eksen.sag + 2) return;
    ctx.save();
    ctx.fillStyle = renk;
    ctx.beginPath();
    ctx.moveTo(px, eksen.alt - 14);
    ctx.lineTo(px + 6, eksen.alt - 4);
    ctx.lineTo(px - 6, eksen.alt - 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    etiket(yazi, px, eksen.alt - 18, renk, 'center');
  }

  // Bu karede çizilen işaretler ve tutamaklar (fareyle bulmak için)
  let cizilenIsaretler: { px: number; py: number; metin: string }[] = [];
  let tutamaklar: Tutamak[] = [];
  let fare: { px: number; py: number } | null = null;

  // ------------------------------------------------------------------------------- Ana çizim
  function ciz() {
    if (!tuval.clientWidth) return;
    const [w, h] = tuvalHazirla(tuval, ctx);
    R = renkler(kok);
    const s = getComputedStyle(kok);
    const v = (a: string, yedek: string) => s.getPropertyValue(a).trim() || yedek;
    const RS = sozlukRenkleri(kok);
    renkF = { f: v('--fc-f', RS.secili), g: v('--fc-g', RS.sonuc), h: v('--fc-h', RS.rotasyonel), k: v('--fc-k', RS.y) };
    renkArtan = v('--fc-artan', RS.y);
    renkAzalan = v('--fc-azalan', RS.x);
    eksen = new Eksen({ x: [D.gor.x0, D.gor.x1], y: [D.gor.y0, D.gor.y1], bosluk: [10, 10, 20, 42] }).boyut(w, h);
    eksen.ciz(ctx, R, { xAd: 'x', yAd: 'y' });
    cizilenIsaretler = [];
    tutamaklar = [];

    ctx.save();
    ctx.beginPath();
    ctx.rect(eksen.sol, eksen.ust, eksen.sag - eksen.sol, eksen.alt - eksen.ust);
    ctx.clip();

    const A = aktifF();
    const modluAktif = D.mod !== 'ciz' && A && !D.gizli.has(D.aktif);
    // Altlık: modun bantları ve alanları (eğrilerin altında kalsın)
    if (modluAktif && D.mod === 'integral') integralAlti(A.f);
    if (modluAktif && D.mod === 'turev' && D.turev.katman.bukey) bukeyBantlari(A.d2, A.f);
    if (modluAktif && D.mod === 'limit') limitAlti(A.f);

    // Eğriler
    const efsane: [string, string, number[]][] = [];
    for (const ad of FADLAR) {
      const b = bagli[ad];
      if (!b || D.gizli.has(ad)) continue;
      const vurgulu = D.mod !== 'ciz' && ad === D.aktif;
      if (vurgulu && D.mod === 'turev' && D.turev.katman.artan) artanAzalan(b.f, b.d1);
      else egri(b.f, renkF[ad], vurgulu ? 2.6 : 2, [], D.mod !== 'ciz' && !vurgulu ? 0.55 : 1);
      efsane.push([`${ad}(x)`, renkF[ad], []]);
    }
    // Parametrik ve kutupsal eğriler
    for (const ad of FADLAR) {
      const n = egriBagli[ad];
      const e = egriler[ad];
      if (!n || !e || D.gizli.has(ad)) continue;
      const oyna = D.mod === 'ciz' && ad === D.egri.ad;
      const tSon = oyna && D.egri.iz ? e.t0 + (e.t1 - e.t0) * D.egri.u : e.t1;
      if (tSon > e.t0) polyCiz(egriOrnekle(n, e.t0, tSon, gorunum()), renkF[ad], 2.2, [], D.mod !== 'ciz' ? 0.55 : 1);
      if (oyna && D.egri.iz) polyCiz(egriOrnekle(n, tSon, e.t1, gorunum()), renkF[ad], 1.2, [3, 4], 0.35);
      efsane.push([e.tur === 'param' ? `${ad}: (x(t), y(t))` : `${ad}: r(θ)`, renkF[ad], []]);
    }

    // İşaretler, sonra modun üstlükleri (tutamaklar ve delikler işaretlerin üstünde kalsın)
    isaretleriCiz();
    if (D.mod === 'ciz') egriUstu();
    if (modluAktif && D.mod === 'turev') turevUstu(A, efsane);
    if (modluAktif && D.mod === 'taylor') taylorUstu(A.f, efsane);
    if (modluAktif && D.mod === 'integral') integralUstu(A.f, efsane);
    if (modluAktif && D.mod === 'limit') limitUstu(A.f);

    imlecCiz();
    ctx.restore();
    efsaneCiz(efsane);
    paneller();
  }

  // ---- Eğri oynatıcı: eğri üstünde nokta, hız vektörü, kutupsalda yarıçap
  const egriT = () => {
    const e = egriler[D.egri.ad];
    return e ? e.t0 + (e.t1 - e.t0) * D.egri.u : 0;
  };
  function okCiz(x0: number, y0: number, x1: number, y1: number, renk: string, kalinlik = 2.2) {
    const L = Math.hypot(x1 - x0, y1 - y0);
    ctx.save();
    ctx.strokeStyle = renk;
    ctx.fillStyle = renk;
    ctx.lineWidth = kalinlik;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (L > 4) {
      const u = (x1 - x0) / L;
      const v = (y1 - y0) / L;
      const s = Math.min(11, L * 0.4);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - u * s - v * s * 0.45, y1 - v * s + u * s * 0.45);
      ctx.lineTo(x1 - u * s + v * s * 0.45, y1 - v * s - u * s * 0.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  function egriUstu() {
    const ad = D.egri.ad;
    const n = egriBagli[ad];
    const e = egriler[ad];
    if (!n || !e || D.gizli.has(ad)) return;
    const t = egriT();
    const q = n(t);
    if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) return;
    const sx = (eksen.sag - eksen.sol) / (D.gor.x1 - D.gor.x0);
    const sy = (eksen.alt - eksen.ust) / (D.gor.y1 - D.gor.y0);
    if (e.tur === 'kutup' && D.egri.yaricap) {
      ctx.save();
      ctx.strokeStyle = R.metin;
      ctx.globalAlpha = 0.8;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(PX(0), PY(0));
      ctx.lineTo(PX(q.x), PY(q.y));
      ctx.stroke();
      ctx.setLineDash([]);
      // θ yayı (orijinde, 0'dan θ'ya; birden çok tur ise mod 2π)
      ctx.beginPath();
      const th = ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      ctx.arc(PX(0), PY(0), 22, 0, -th, true);
      ctx.stroke();
      ctx.restore();
      etiket('θ', PX(0) + 26 * Math.cos(th / 2), PY(0) - 26 * Math.sin(th / 2) + 4, R.metin, 'center');
      const rr = e.r ? e.r(D.p)(t) : NaN;
      if (rr < 0) etiket('r < 0: nokta ters yönde', PX(q.x) + 10, PY(q.y) + 16, R.sicak);
    }
    if (D.egri.hiz && Number.isFinite(q.vx) && Number.isFinite(q.vy)) {
      // Ölçek: eğri boyunca ortanca hız, ekranın ~%16'sı kadar bir ok olsun
      const hizlar: number[] = [];
      for (let i = 0; i < 64; i++) {
        const r = n(e.t0 + ((e.t1 - e.t0) * (i + 0.5)) / 64);
        const v = Math.hypot(r.vx * sx, r.vy * sy);
        if (Number.isFinite(v) && v > 0) hizlar.push(v);
      }
      hizlar.sort((a, b) => a - b);
      const orta = hizlar[hizlar.length >> 1] || 1;
      const k = (0.16 * Math.min(eksen.sag - eksen.sol, eksen.alt - eksen.ust)) / orta;
      const x0 = PX(q.x);
      const y0 = PY(q.y);
      const x1 = x0 + q.vx * sx * k;
      const y1 = y0 - q.vy * sy * k;
      okCiz(x0, y0, x1, y1, R.metin);
      etiket('v', x1 + 6, y1 - 4, R.metin);
    }
    noktaCiz(q.x, q.y, R.zemin, 7.5);
    noktaCiz(q.x, q.y, renkF[ad], 5.5);
    tutamaklar.push({ ad: 'egri-t', cizgi: false, px: PX(q.x), py: PY(q.y) });
  }

  function efsaneCiz(efsane: [string, string, number[]][]) {
    if (!efsane.length) return;
    ctx.save();
    ctx.font = YAZI_HUD;
    // Yarı saydam zemin: eksen yazıları ve ızgara altta kalsın
    const genislik = Math.max(...efsane.map(([ad]) => ctx.measureText(ad).width)) + 46;
    ctx.fillStyle = R.zemin;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(eksen.sol + 4, eksen.ust + 3, genislik, efsane.length * 15 + 6);
    ctx.globalAlpha = 1;
    let y = eksen.ust + 14;
    for (const [ad, renk, kesik] of efsane) {
      ctx.strokeStyle = renk;
      ctx.lineWidth = 2;
      ctx.setLineDash(kesik);
      ctx.beginPath();
      ctx.moveTo(eksen.sol + 10, y - 4);
      ctx.lineTo(eksen.sol + 30, y - 4);
      ctx.stroke();
      ctx.setLineDash([]);
      etiket(ad, eksen.sol + 36, y, renk);
      y += 15;
    }
    ctx.restore();
  }

  // ---- İşaretler
  const ISARET_AD: Record<string, string> = { kok: 'Kök', max: 'Yerel en büyük', min: 'Yerel en küçük', bukum: 'Büküm noktası', kesisim: 'Kesişim' };
  function isaretleriCiz() {
    const g = gorunum();
    const istek = { kok: D.isaret.kok, ekstremum: D.isaret.ekstremum, bukum: D.isaret.bukum };
    const gorunen = FADLAR.filter((a) => bagli[a] && !D.gizli.has(a));
    if (istek.kok || istek.ekstremum || istek.bukum)
      for (const ad of gorunen) {
        const b = bagli[ad]!;
        for (const i of isaretler(b.f, b.d1, b.d2, g, istek)) {
          const px = PX(i.x);
          const py = PY(i.y);
          isaretSekli(i.tur, px, py, renkF[ad]);
          cizilenIsaretler.push({ px, py, metin: `${ISARET_AD[i.tur]} · ${ad}\n(${sayiMetin(i.x, 6)}, ${sayiMetin(i.y, 6)})` });
        }
      }
    if (D.isaret.kesisim)
      for (let i = 0; i < gorunen.length; i++)
        for (let j = i + 1; j < gorunen.length; j++) {
          const a = gorunen[i];
          const b = gorunen[j];
          for (const k of kesisimler(bagli[a]!.f, bagli[b]!.f, g)) {
            const px = PX(k.x);
            const py = PY(k.y);
            isaretSekli('kesisim', px, py, R.metin);
            cizilenIsaretler.push({ px, py, metin: `Kesişim · ${a} ve ${b}\n(${sayiMetin(k.x, 6)}, ${sayiMetin(k.y, 6)})` });
          }
        }
  }
  function isaretSekli(tur: string, px: number, py: number, renk: string) {
    ctx.save();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = renk;
    ctx.fillStyle = R.zemin;
    ctx.beginPath();
    const r = 5;
    if (tur === 'kok') ctx.arc(px, py, r - 0.5, 0, Math.PI * 2);
    else if (tur === 'max') {
      ctx.moveTo(px, py - r - 1);
      ctx.lineTo(px + r, py + r - 1);
      ctx.lineTo(px - r, py + r - 1);
      ctx.closePath();
    } else if (tur === 'min') {
      ctx.moveTo(px, py + r + 1);
      ctx.lineTo(px + r, py - r + 1);
      ctx.lineTo(px - r, py - r + 1);
      ctx.closePath();
    } else if (tur === 'bukum') {
      ctx.moveTo(px, py - r);
      ctx.lineTo(px + r, py);
      ctx.lineTo(px, py + r);
      ctx.lineTo(px - r, py);
      ctx.closePath();
    } else {
      ctx.moveTo(px - r, py - r);
      ctx.lineTo(px + r, py + r);
      ctx.moveTo(px + r, py - r);
      ctx.lineTo(px - r, py + r);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ---- İmleç: eğri üstünde gezen noktalar ve değerler
  function imlecCiz() {
    imlecEl.hidden = true;
    if (!fare || surukle) return hudImlec(null);
    const { px, py } = fare;
    if (px < eksen.sol || px > eksen.sag || py < eksen.ust || py > eksen.alt) return hudImlec(null);
    hudYanSec(px, py);
    hudImlec(eksen.veriX(px));
    let yakin: (typeof cizilenIsaretler)[number] | null = null;
    let enAz = 10;
    for (const i of cizilenIsaretler) {
      const d = Math.hypot(i.px - px, i.py - py);
      if (d < enAz) [enAz, yakin] = [d, i];
    }
    if (tutamakBul(px, py)) return;
    let satirlar: string[];
    let kx = px;
    let ky = py;
    if (yakin) {
      satirlar = yakin.metin.split('\n');
      kx = yakin.px;
      ky = yakin.py;
    } else {
      const x = eksen.veriX(px);
      satirlar = [`x = ${sayiMetin(x, 5)}`];
      for (const ad of FADLAR) {
        const b = bagli[ad];
        if (!b || D.gizli.has(ad)) continue;
        const y = b.f(x);
        satirlar.push(`${ad}(x) = ${sayiMetin(y, 5)}`);
        if (Number.isFinite(y)) noktaCiz(x, y, renkF[ad], 3.5);
      }
      ctx.save();
      ctx.strokeStyle = R.soluk;
      ctx.globalAlpha = 0.35;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(Math.round(px) + 0.5, eksen.ust);
      ctx.lineTo(Math.round(px) + 0.5, eksen.alt);
      ctx.stroke();
      ctx.restore();
    }
    imlecEl.textContent = '';
    for (const s of satirlar) {
      const d = document.createElement('div');
      d.textContent = s;
      imlecEl.appendChild(d);
    }
    imlecEl.hidden = false;
    const gw = imlecEl.offsetWidth;
    const gh = imlecEl.offsetHeight;
    const W = tuval.clientWidth;
    let left = kx + 14;
    if (left + gw > W - 6) left = kx - gw - 14;
    let top = ky + 14;
    if (top + gh > tuval.clientHeight - 6) top = ky - gh - 14;
    imlecEl.style.left = `${Math.max(4, left)}px`;
    imlecEl.style.top = `${Math.max(4, top)}px`;
  }

  // ------------------------------------------------------------------------------- Limit
  /** Yaklaşan noktaların a'ya uzaklığı (sonsuzda: noktanın konumu) */
  function limitUzaklik(): number {
    const W = D.gor.x1 - D.gor.x0;
    return Number.isFinite(D.limit.a) ? W * 0.45 * 10 ** (-5 * D.limit.h) : W * 0.5 * 10 ** (4 * D.limit.h);
  }
  let deltaSon: { delta: number; sinirda: boolean } | null = null;
  function limitAlti(f: F) {
    deltaSon = null;
    const L = limitBilgi;
    if (!L) return;
    const a = D.limit.a;
    if (L.sonuc.tur === 'sayi' && D.limit.bant) {
      const eps = 10 ** D.limit.eps;
      const Lv = L.sonuc.L;
      bant(D.gor.x0, D.gor.x1, Lv - eps, Lv + eps, R.vurgu, 0.1);
      yatay(Lv - eps, R.vurgu, [3, 4], 0.5);
      yatay(Lv + eps, R.vurgu, [3, 4], 0.5);
      const W = D.gor.x1 - D.gor.x0;
      deltaSon = deltaBul(f, a, Lv, eps, Number.isFinite(a) ? W / 2 : W / 4);
      const d = deltaSon.delta;
      if (Number.isFinite(a)) {
        bant(a - d, a + d, D.gor.y0, D.gor.y1, R.sicak, 0.1);
        dikey(a - d, R.sicak, [3, 4], 0.6);
        dikey(a + d, R.sicak, [3, 4], 0.6);
      } else if (Number.isFinite(d)) {
        const s = Math.sign(a);
        bant(s * d, s * 1e300, D.gor.y0, D.gor.y1, R.sicak, 0.1);
        dikey(s * d, R.sicak, [3, 4], 0.6);
      }
    }
    if (L.sonuc.tur === 'sayi') yatay(L.sonuc.L, R.vurgu, [6, 4], 0.8);
    if (Number.isFinite(a)) dikey(a, R.soluk, [6, 4], 0.9);
  }
  function limitUstu(f: F) {
    const L = limitBilgi;
    if (!L) return;
    const a = D.limit.a;
    // ε–δ: δ bandının içindeki eğri parçası kalın
    if (deltaSon && L.sonuc.tur === 'sayi' && D.limit.bant) {
      const d = deltaSon.delta;
      const ic: F = Number.isFinite(a)
        ? (x) => (Math.abs(x - a) < d ? f(x) : NaN)
        : (x) => (Math.sign(a) * x > d ? f(x) : NaN);
      egri(ic, R.metin, 4.2, [], 0.35);
    }
    // Delikler ve sıçramalar
    if (Number.isFinite(a)) {
      const sol = L.sol?.sonuc;
      const sag = L.sag?.sonuc;
      if (L.sureklilik === 'delik' && L.sonuc.tur === 'sayi') noktaCiz(a, L.sonuc.L, renkF[D.aktif], 5, true);
      if (L.sureklilik === 'kaldirilabilir' && L.sonuc.tur === 'sayi') {
        noktaCiz(a, L.sonuc.L, renkF[D.aktif], 5, true);
        noktaCiz(a, L.fa, renkF[D.aktif], 5);
      }
      if (L.sureklilik === 'sicrama') {
        if (sol?.tur === 'sayi') noktaCiz(a, sol.L, renkF[D.aktif], 5, true);
        if (sag?.tur === 'sayi') noktaCiz(a, sag.L, renkF[D.aktif], 5, true);
        if (Number.isFinite(L.fa)) noktaCiz(a, L.fa, renkF[D.aktif], 5);
      }
      kulp(a, R.metin, 'a');
      tutamaklar.push({ ad: 'limit-a', cizgi: true, px: PX(a), py: eksen.alt - 8 });
      // Yaklaşan iki nokta
      const u = limitUzaklik();
      for (const [x, renk, ad] of [
        [a - u, R.vurgu2, 'soldan'],
        [a + u, R.sicak, 'sağdan'],
      ] as const) {
        const y = f(x);
        if (!Number.isFinite(y)) continue;
        noktaCiz(x, y, renk, 5);
        ctx.save();
        ctx.strokeStyle = renk;
        ctx.globalAlpha = 0.5;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(PX(x), PY(y));
        ctx.lineTo(PX(x), PY(0));
        ctx.stroke();
        ctx.restore();
        etiket(ad, PX(x) + (x < a ? -8 : 8), PY(y) - 8, renk, x < a ? 'right' : 'left');
      }
    } else {
      const x = Math.sign(a) * limitUzaklik();
      const y = f(x);
      if (Number.isFinite(y)) noktaCiz(x, y, R.sicak, 5);
    }
  }

  // ------------------------------------------------------------------------------- Türev
  function artanAzalan(f: F, d1: F) {
    const p = ornekle(f, gorunum());
    // Her parçayı küçük doğru parçalarına böl, f′'nün işaretine göre boya
    const yollar: Record<string, Path2D> = { a: new Path2D(), z: new Path2D(), n: new Path2D() };
    for (const c of p)
      for (let i = 2; i < c.length; i += 2) {
        const xm = (c[i - 2] + c[i]) / 2;
        const t = d1(xm);
        const y = yollar[t > 0 ? 'a' : t < 0 ? 'z' : 'n'];
        y.moveTo(PX(c[i - 2]), PY(c[i - 1]));
        y.lineTo(PX(c[i]), PY(c[i + 1]));
      }
    ctx.save();
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = renkArtan;
    ctx.stroke(yollar.a);
    ctx.strokeStyle = renkAzalan;
    ctx.stroke(yollar.z);
    ctx.strokeStyle = R.soluk;
    ctx.stroke(yollar.n);
    ctx.restore();
  }
  function bukeyBantlari(d2: F, f: F) {
    const N = Math.max(60, Math.round((eksen.sag - eksen.sol) / 3));
    const dx = (D.gor.x1 - D.gor.x0) / N;
    let bas = D.gor.x0;
    let onceki = 0;
    const kapat = (son: number) => {
      if (onceki) bant(bas, son, D.gor.y0, D.gor.y1, onceki > 0 ? R.vurgu : R.vurgu2, 0.08);
    };
    for (let i = 0; i <= N; i++) {
      const x = D.gor.x0 + (i + 0.5) * dx;
      const t = Number.isFinite(f(x)) ? Math.sign(d2(x)) : 0;
      if (t !== onceki) {
        kapat(x - dx / 2);
        bas = x - dx / 2;
        onceki = t;
      }
    }
    kapat(D.gor.x1);
  }
  function turevUstu(A: { f: F; d1: F; d2: F }, efsane: [string, string, number[]][]) {
    const K = D.turev.katman;
    const renk = renkF[D.aktif];
    const ad = D.aktif;
    const P = D.turev.x;
    const fP = A.f(P);
    if (K.d1) {
      egri(maskeli(A.d1, A.f), renk, 1.8, [8, 5], 0.9);
      efsane.push([`${ad}′(x)`, renk, [8, 5]]);
    }
    if (K.d2) {
      egri(maskeli(A.d2, A.f), renk, 1.6, [2, 4], 0.9);
      efsane.push([`${ad}″(x)`, renk, [2, 4]]);
    }
    if (K.sayisal) {
      // Sayısal türev: formülden çizilen f′'nün üstüne küçük noktalar
      const N = Math.round((eksen.sag - eksen.sol) / 9);
      ctx.save();
      ctx.fillStyle = R.metin;
      for (let i = 0; i <= N; i++) {
        const x = D.gor.x0 + ((D.gor.x1 - D.gor.x0) * i) / N;
        const y = sayisalTurev(A.f, x);
        if (Number.isFinite(y) && Number.isFinite(A.f(x))) {
          ctx.beginPath();
          ctx.arc(PX(x), PY(y), 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      efsane.push(['sayısal f′', R.metin, [1, 4]]);
    }
    if (!Number.isFinite(fP)) {
      kulp(P, renk, 'P');
      tutamaklar.push({ ad: 'turev-p', cizgi: true, px: PX(P), py: eksen.alt - 8 });
      return;
    }
    const m = A.d1(P);
    const tum = (x0: number, y0: number, egim: number, renk: string, kesik: number[] = []) => {
      if (!Number.isFinite(egim)) return;
      ctx.save();
      ctx.strokeStyle = renk;
      ctx.lineWidth = 1.6;
      ctx.setLineDash(kesik);
      ctx.beginPath();
      ctx.moveTo(PX(D.gor.x0), PY(y0 + egim * (D.gor.x0 - x0)));
      ctx.lineTo(PX(D.gor.x1), PY(y0 + egim * (D.gor.x1 - x0)));
      ctx.stroke();
      ctx.restore();
    };
    if (K.teget) tum(P, fP, m, R.metin);
    if (K.kesen) {
      const h = 10 ** D.turev.h;
      const Q = P + h;
      const fQ = A.f(Q);
      if (Number.isFinite(fQ)) {
        const ms = (fQ - fP) / h;
        tum(P, fP, ms, R.sicak, [7, 4]);
        // h ve Δf üçgeni
        ctx.save();
        ctx.strokeStyle = R.sicak;
        ctx.globalAlpha = 0.75;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(PX(P), PY(fP));
        ctx.lineTo(PX(Q), PY(fP));
        ctx.lineTo(PX(Q), PY(fQ));
        ctx.stroke();
        ctx.restore();
        if (Math.abs(PX(Q) - PX(P)) > 24) etiket('h', (PX(P) + PX(Q)) / 2, PY(fP) + (fQ >= fP ? 14 : -6), R.sicak, 'center');
        if (Math.abs(PY(fQ) - PY(fP)) > 18) etiket('Δf', PX(Q) + 6, (PY(fP) + PY(fQ)) / 2 + 4, R.sicak);
        noktaCiz(Q, fQ, R.sicak, 4);
        etiket('Q', PX(Q) + 7, PY(fQ) - 7, R.sicak);
      }
    }
    noktaCiz(P, fP, R.metin, 6);
    noktaCiz(P, fP, renk, 3.5);
    etiket('P', PX(P) - 8, PY(fP) - 9, R.metin, 'right');
    tutamaklar.push({ ad: 'turev-p', cizgi: false, px: PX(P), py: PY(fP) });
  }
  /** f tanımsızken türevin grafiği de çizilmesin (√x · √x gibi sadeleşmelerde formül daha geniş tanımlı) */
  const maskeli = (d: F, f: F): F => (x) => (Number.isFinite(f(x)) ? d(x) : NaN);

  // ------------------------------------------------------------------------------- Taylor
  function taylorUstu(f: F, efsane: [string, string, number[]][]) {
    const T = taylorBilgi;
    const a = D.taylor.a;
    if (T) {
      // Kapatılan terimler 0 sayılır; açık terimlerden biri tanımsızsa polinom çizilmez
      const c = T.katsayilar.map((x, k) => (D.taylor.kapali.has(k) ? 0 : x));
      if (c.every(Number.isFinite)) {
        egri((x) => taylorDeger(c, a, x), R.metin, 2.2, [], 0.9);
        efsane.push([`T${altSayi(D.taylor.n)}(x)`, R.metin, []]);
      }
    }
    const fa = f(a);
    if (Number.isFinite(fa)) {
      noktaCiz(a, fa, R.metin, 6);
      noktaCiz(a, fa, renkF[D.aktif], 3.5);
      etiket('a', PX(a) - 8, PY(fa) - 9, R.metin, 'right');
      tutamaklar.push({ ad: 'taylor-a', cizgi: false, px: PX(a), py: PY(fa) });
    } else {
      dikey(a, R.soluk);
      kulp(a, R.metin, 'a');
      tutamaklar.push({ ad: 'taylor-a', cizgi: true, px: PX(a), py: eksen.alt - 8 });
    }
  }
  const altSayi = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d]);

  // ------------------------------------------------------------------------------- İntegral
  function integralAlti(f: F) {
    const { a, b } = D.integral;
    const lo = Math.max(Math.min(a, b), D.gor.x0);
    const hi = Math.min(Math.max(a, b), D.gor.x1);
    if (hi > lo) {
      const N = Math.max(40, Math.round(((PX(hi) - PX(lo)) / 2)));
      for (const [isaret, renk] of [
        [1, R.vurgu],
        [-1, R.sicak],
      ] as const) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(PX(lo), PY(0));
        for (let i = 0; i <= N; i++) {
          const x = lo + ((hi - lo) * i) / N;
          const y = f(x);
          const yy = Number.isFinite(y) ? (isaret > 0 ? Math.max(0, y) : Math.min(0, y)) : 0;
          ctx.lineTo(PX(x), PY(yy));
        }
        ctx.lineTo(PX(hi), PY(0));
        ctx.closePath();
        ctx.fillStyle = renk;
        ctx.globalAlpha = 0.2;
        ctx.fill();
        ctx.restore();
      }
    }
    // Riemann parçaları
    if (riemann && riemann.parcalar.length <= 400) {
      ctx.save();
      ctx.strokeStyle = R.metin;
      ctx.lineWidth = 1;
      ctx.globalAlpha = riemann.parcalar.length > 60 ? 0.35 : 0.65;
      ctx.fillStyle = R.metin;
      for (const p of riemann.parcalar) {
        const yol = new Path2D();
        if (p.y.length === 1) {
          if (!Number.isFinite(p.y[0])) continue;
          yol.rect(PX(p.x0), PY(Math.max(0, p.y[0])), PX(p.x1) - PX(p.x0), PY(Math.min(0, p.y[0])) - PY(Math.max(0, p.y[0])));
        } else if (p.y.length === 2) {
          if (!p.y.every(Number.isFinite)) continue;
          yol.moveTo(PX(p.x0), PY(0));
          yol.lineTo(PX(p.x0), PY(p.y[0]));
          yol.lineTo(PX(p.x1), PY(p.y[1]));
          yol.lineTo(PX(p.x1), PY(0));
          yol.closePath();
        } else {
          if (!p.y.every(Number.isFinite)) continue;
          // Üç noktadan geçen parabol
          const [y0, y1, y2] = p.y;
          const m = (p.x0 + p.x1) / 2;
          const hh = (p.x1 - p.x0) / 2;
          yol.moveTo(PX(p.x0), PY(0));
          for (let i = 0; i <= 24; i++) {
            const t = -1 + (2 * i) / 24;
            const y = y1 + ((y2 - y0) / 2) * t + ((y0 - 2 * y1 + y2) / 2) * t * t;
            yol.lineTo(PX(m + t * hh), PY(y));
          }
          yol.lineTo(PX(p.x1), PY(0));
          yol.closePath();
        }
        ctx.globalAlpha = 0.06;
        ctx.fill(yol);
        ctx.globalAlpha = riemann.parcalar.length > 60 ? 0.3 : 0.6;
        ctx.stroke(yol);
      }
      ctx.restore();
    }
  }
  function integralUstu(f: F, efsane: [string, string, number[]][]) {
    const { a, b } = D.integral;
    if (D.integral.birikim) {
      const N = Math.max(80, Math.round((eksen.sag - eksen.sol) / 2));
      const xs = Array.from({ length: N + 1 }, (_, i) => D.gor.x0 + ((D.gor.x1 - D.gor.x0) * i) / N);
      const Fs = birikim(f, a, xs);
      const parcalar: number[][] = [];
      let c: number[] = [];
      xs.forEach((x, i) => {
        if (Number.isFinite(Fs[i])) c.push(x, Fs[i]);
        else if (c.length) {
          parcalar.push(c);
          c = [];
        }
      });
      if (c.length) parcalar.push(c);
      polyCiz(parcalar, R.metin, 2, [9, 4], 0.9);
      efsane.push(['F(x) = ∫ₐˣ f', R.metin, [9, 4]]);
      if (kesin?.guvenilir) {
        noktaCiz(b, kesin.deger, R.metin, 4.5);
        etiket(`F(b) = ${sayiMetin(kesin.deger, 5)}`, PX(b) + 8, PY(kesin.deger) - 8, R.metin);
      }
    }
    dikey(a, R.metin, [4, 4], 0.7);
    dikey(b, R.metin, [4, 4], 0.7);
    kulp(a, R.metin, 'a');
    kulp(b, R.metin, 'b');
    tutamaklar.push({ ad: 'integral-a', cizgi: true, px: PX(a), py: eksen.alt - 8 });
    tutamaklar.push({ ad: 'integral-b', cizgi: true, px: PX(b), py: eksen.alt - 8 });
  }

  // ------------------------------------------------------------------------------- Paneller
  // KaTeX pahalı: içerik değişmediyse yeniden yazma
  function yaz(el: Element, icerik: string) {
    const e = el as HTMLElement;
    if (e.dataset.son !== icerik) {
      e.dataset.son = icerik;
      e.innerHTML = icerik;
    }
  }
  const satir = (s: string) => `<div class="satir">${tex(s)}</div>`;
  const not = (s: string, sinif = 'not') => `<p class="${sinif}" style="margin:0">${s}</p>`;

  function egriPaneli(): string {
    const ad = D.egri.ad;
    const e = egriler[ad];
    const n = egriBagli[ad];
    if (!e || !n) return '';
    const t = egriT();
    const q = n(t);
    const s: string[] = [];
    const tv = e.tur === 'param' ? 't' : '\\theta';
    if (e.tur === 'param') {
      s.push(satir(`x(t) = ${e.latex[0]},\\quad y(t) = ${e.latex[1]}`));
      if (e.turevLatex[0] && e.turevLatex[1]) s.push(satir(`x'(t) = ${e.turevLatex[0]},\\quad y'(t) = ${e.turevLatex[1]}`));
    } else {
      s.push(satir(`r(\\theta) = ${e.latex[0]}`), satir(`x = r\\cos\\theta,\\quad y = r\\sin\\theta`));
      if (e.turevLatex[0]) s.push(satir(`r'(\\theta) = ${e.turevLatex[0]}`));
    }
    s.push(satir(`${tv} = ${sayiTex(t, 4)}:\\quad P = (${sayiTex(q.x, 4)},\\ ${sayiTex(q.y, 4)})`));
    s.push(satir(`\\vec v = (${sayiTex(q.vx, 4)},\\ ${sayiTex(q.vy, 4)}),\\quad |\\vec v| = ${sayiTex(Math.hypot(q.vx, q.vy), 4)}`));
    s.push(
      not(
        e.tur === 'param'
          ? 'Hız vektörü (x′, y′) eğriye teğet; boyu noktanın t başına aldığı yol. Ok çizimde ölçeklenmiş.'
          : 'Kutupsalda hız: r′ yarıçap yönünde, r dik yönde; |v| = √(r² + r′²). Ok çizimde ölçeklenmiş.',
      ),
    );
    if (e.turevLatex.some((l) => l === null)) s.push(not('Türev formülle alınamadı; hız sayısal türevle.', 'uyari'));
    return s.join('');
  }

  function paneller() {
    if (D.mod === 'ciz' && Object.keys(egriler).length) yaz($('[data-sonuc="egri"]'), egriPaneli());
    const A = aktifF();
    const fd = derleme.fonksiyonlar[D.aktif];
    const ad = D.aktif;
    const bos = not('Önce bir fonksiyon yaz.', 'uyari');
    if (D.mod === 'limit') {
      const el = $('[data-sonuc="limit"]');
      const tb = $('[data-limit-tablo]');
      if (!A || !limitBilgi) {
        yaz(el, bos);
        yaz(tb, '');
        return;
      }
      yaz(el, limitPaneli(limitBilgi, A.f, ad));
      yaz(tb, limitTablosu(limitBilgi, ad));
    }
    if (D.mod === 'turev') {
      const el = $('[data-sonuc="turev"]');
      if (!A || !fd) return yaz(el, bos);
      yaz(el, turevPaneli(A, fd, ad));
    }
    if (D.mod === 'taylor') {
      const el = $('[data-sonuc="taylor"]');
      if (!A || !taylorBilgi) {
        yaz(el, bos);
        yaz($('[data-terimler]'), '');
        return;
      }
      taylorPaneli(taylorBilgi, A.f, ad);
    }
    if (D.mod === 'integral') {
      const el = $('[data-sonuc="integral"]');
      if (!A || !riemann || !kesin || !fd) return yaz(el, bos);
      yaz(el, integralPaneli(ad));
      hataGrafigiRiemann();
      const bag = $<HTMLAnchorElement>('[data-integral-bag]');
      const q = new URLSearchParams({ k: '1', s: 'kartezyen', f: sayiliMetin(fd.agac, D.p), o: 'x' });
      q.set('A.x0', String(+D.integral.a.toPrecision(10)));
      q.set('A.x1', String(+D.integral.b.toPrecision(10)));
      bag.href = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/tezgah/integral/?${q}`;
    }
  }

  const aTex = (a: number) => (a === Infinity ? '+\\infty' : a === -Infinity ? '-\\infty' : sayiTex(a));
  function sonucTex(s: LimitBilgi['sonuc']): string {
    return s.tur === 'sayi' ? sayiTex(s.L, 8) : s.tur === 'arti-sonsuz' ? '+\\infty' : s.tur === 'eksi-sonsuz' ? '-\\infty' : '\\text{yok}';
  }
  function limitPaneli(L: LimitBilgi, f: F, ad: string): string {
    const a = D.limit.a;
    const at = aTex(a);
    let s = '';
    if (L.durum === 'var' || L.durum === 'sonsuz')
      s += satir(`\\lim\\limits_{x \\to ${at}} ${ad}(x) = ${sonucTex(L.sonuc)}`);
    else if (L.durum === 'farkli')
      s +=
        satir(`\\lim\\limits_{x \\to ${at}^-} ${ad}(x) = ${sonucTex(L.sol!.sonuc)},\\quad \\lim\\limits_{x \\to ${at}^+} ${ad}(x) = ${sonucTex(L.sag!.sonuc)}`) +
        not('Soldan ve sağdan limit farklı: iki taraflı limit yok.', 'uyari');
    else s += satir(`\\lim\\limits_{x \\to ${at}} ${ad}(x)\\ \\text{yok}`) + not('Değerler bir sayıya yerleşmiyor (salınıyor ya da tanımsız).', 'uyari');
    const fa = sayiTex(L.fa, 8);
    const SUREK: Record<string, string> = {
      surekli: `${ad}(a) = L: ${ad} burada sürekli.`,
      delik: `${ad}(a) tanımsız ama limit var: grafikte delik (boş daire). Fonksiyon bu noktada L değeriyle tamamlanabilir.`,
      kaldirilabilir: `${tex(`${ad}(a) = ${fa}`)} limitten farklı: kaldırılabilir süreksizlik.`,
      sicrama: 'Sıçrama: iki yandan farklı değerlere gidiyor.',
      sonsuz: 'Fonksiyon burada sonsuza gidiyor: dikey asimptot.',
    };
    if (Number.isFinite(a) && L.sureklilik && SUREK[L.sureklilik]) s += not(SUREK[L.sureklilik]);
    if (L.sonuc.tur === 'sayi' && D.limit.bant && deltaSon) {
      const eps = 10 ** D.limit.eps;
      if (Number.isFinite(a)) {
        s += satir(`\\varepsilon = ${sayiTex(eps, 3)} \\;\\Rightarrow\\; \\delta ${deltaSon.sinirda ? '\\ge' : '\\approx'} ${sayiTex(deltaSon.delta, 4)}`);
        s += not(`0 &lt; |x − a| &lt; δ olan her x için |${ad}(x) − L| &lt; ε. ε'u küçült: δ da küçülüyor.`);
      } else if (Number.isFinite(deltaSon.delta)) {
        s += satir(`\\varepsilon = ${sayiTex(eps, 3)} \\;\\Rightarrow\\; M \\approx ${sayiTex(deltaSon.delta, 4)}`);
        s += not(`${a > 0 ? 'x &gt; M' : 'x &lt; −M'} olan her x için |${ad}(x) − L| &lt; ε.`);
      }
    }
    const u = limitUzaklik();
    if (Number.isFinite(a)) s += satir(`h = ${sayiTex(u, 3)}:\\quad ${ad}(a - h) = ${sayiTex(f(a - u), 8)},\\quad ${ad}(a + h) = ${sayiTex(f(a + u), 8)}`);
    else s += satir(`${ad}(${sayiTex(Math.sign(a) * u, 3)}) = ${sayiTex(f(Math.sign(a) * u), 8)}`);
    return s;
  }
  function limitTablosu(L: LimitBilgi, ad: string): string {
    const tablo = (baslik: string, t: { x: number; y: number }[]) =>
      `<table><caption>${baslik}</caption><thead><tr><th>x</th><th>${ad}(x)</th></tr></thead><tbody>${t
        .slice(0, 8)
        .map((r) => `<tr><td>${sayiMetin(r.x, 9)}</td><td>${sayiMetin(r.y, 9)}</td></tr>`)
        .join('')}</tbody></table>`;
    const s: string[] = [];
    if (L.sol) s.push(tablo(Number.isFinite(L.a) ? 'Soldan (x → a⁻)' : 'x → +∞', L.sol.tablo));
    if (L.sag) s.push(tablo(Number.isFinite(L.a) ? 'Sağdan (x → a⁺)' : 'x → −∞', L.sag.tablo));
    return s.join('');
  }

  function turevPaneli(A: { f: F; d1: F; d2: F }, fd: NonNullable<Derleme['fonksiyonlar'][FAd]>, ad: string): string {
    let s = '';
    if (fd.turev.latex) s += satir(`${ad}'(x) = ${fd.turev.latex}`);
    else s += not(`${ad}′ için formül yok (${html(fd.turev.neden ?? '')}); türev sayısal.`, 'uyari');
    if (D.turev.katman.d2) {
      if (fd.ikinci.latex) s += satir(`${ad}''(x) = ${fd.ikinci.latex}`);
      else s += not(`${ad}″ sayısal.`);
    }
    const P = D.turev.x;
    const fP = A.f(P);
    const h = 10 ** D.turev.h;
    const ms = (A.f(P + h) - fP) / h;
    const m = A.d1(P);
    const sayisal = sayisalTurev(A.f, P);
    s += satir(`P = (${sayiTex(P, 5)},\\ ${sayiTex(fP, 6)})`);
    s += satir(`\\dfrac{${ad}(P + h) - ${ad}(P)}{h} = ${sayiTex(ms, 7)}\\qquad (h = ${sayiTex(h, 3)})`);
    if (fd.turev.latex) {
      s += satir(`${ad}'(P) = ${sayiTex(m, 10)}\\quad\\text{(formülden)}`);
      s += satir(`${ad}'(P) \\approx ${sayiTex(sayisal, 10)}\\quad\\text{(sayısal)}`);
    } else s += satir(`${ad}'(P) \\approx ${sayiTex(sayisal, 10)}`);
    if (Number.isFinite(m)) {
      const yon = m > 0 ? `${ad}′(P) &gt; 0: ${ad} burada artıyor.` : m < 0 ? `${ad}′(P) &lt; 0: ${ad} burada azalıyor.` : `${ad}′(P) = 0: teğet yatay.`;
      const k = A.d2(P);
      const bukey = Number.isFinite(k) && k !== 0 ? (k > 0 ? ' f″ > 0: dışbükey (yukarı açık).' : ' f″ < 0: içbükey (aşağı açık).').replace(/f/g, ad).replace(/>/g, '&gt;').replace(/</g, '&lt;') : '';
      s += not(yon + bukey);
    } else s += not(`${ad}′(P) tanımsız: burada türev yok (köşe, dikey teğet ya da tanımsız nokta).`, 'uyari');
    return s;
  }

  function taylorPaneli(T: TaylorBilgi, f: F, ad: string) {
    const el = $('[data-sonuc="taylor"]');
    const a = D.taylor.a;
    const n = D.taylor.n;
    const notEl = $('[data-taylor-not]');
    notEl.textContent = T.sayisal ? 'sayısal türevle' : '';
    const xa = a === 0 ? 'x' : `(x ${a > 0 ? '-' : '+'} ${sayiTex(Math.abs(a), 4)})`;
    let s = satir(`T_{${n}}(x) = \\sum_{k=0}^{${n}} \\dfrac{${ad}^{(k)}(${sayiTex(a, 4)})}{k!}\\,${xa}^k`);
    if (T.sayisal) s += not(`${html(T.sayisal)} Katsayılar sayısal türevle bulundu, en fazla 4. dereceye kadar.`, 'uyari');
    if (T.katsayilar.some((c) => Number.isNaN(c)) && !T.sayisal)
      s += not(`a = ${sayiMetin(a)}'da ${ad}'nin Taylor serisi yok: fonksiyon burada tanımsız ya da düzgün değil (|x| ve √x 0'da, 1/x 0'da gibi).`, 'uyari');
    yaz(el, s);
    // Terimler: c_k (x − a)^k, tıklayınca aç/kapa
    const terim = (c: number, k: number) => {
      if (!Number.isFinite(c)) return '\\text{?}';
      const ct = sayiTex(c, 4);
      if (k === 0) return ct;
      // Katsayı 1 ya da −1 ise yazılmaz: x⁴, −x²
      const on = ct === '1' ? '' : ct === '-1' ? '-' : `${ct}\\,`;
      return `${on}${xa}${k > 1 ? `^{${k}}` : ''}`;
    };
    const terimler = T.katsayilar
      .map((c, k) => {
        const sifir = Number.isFinite(c) && Math.abs(c) < 1e-14;
        return `<button type="button" data-terim="${k}" aria-pressed="${!D.taylor.kapali.has(k)}"${sifir ? ' class="sifir"' : ''} title="${k}. terim">${tex(terim(c, k))}</button>`;
      })
      .join('');
    yaz($('[data-terimler]'), terimler);
    hataGrafigiTaylor(T, f);
  }

  function integralPaneli(ad: string): string {
    const { a, b, yontem } = D.integral;
    const k = kesin!;
    const r = riemann!;
    const yAd = YONTEMLER.find((y) => y.id === yontem)!.ad.toLocaleLowerCase('tr');
    let s = '';
    const it = `\\int_{${sayiTex(a, 4)}}^{${sayiTex(b, 4)}} ${ad}(x)\\,dx`;
    if (k.guvenilir) s += satir(`${it} = ${sayiTex(k.deger, 10)}`);
    else s += satir(`${it}\\ ?`) + not('Bu aralıkta integral yakınsamıyor ya da sayısal olarak alınamıyor (aralıkta tanımsız bir nokta olabilir).', 'uyari');
    s += satir(`S_{${r.n}} = ${sayiTex(r.toplam, 10)}\\quad\\text{(${yAd})}`);
    if (k.guvenilir) s += satir(`S_{${r.n}} - I = ${sayiTex(r.toplam - k.deger, 3)}`);
    const DERECE: Record<Yontem, string> = { sol: '1/n', sag: '1/n', orta: '1/n²', yamuk: '1/n²', simpson: '1/n⁴' };
    s += not(`Bu yöntemde hata kabaca ${DERECE[yontem]} ile küçülüyor: n'i iki katına çıkarınca ${{ sol: 'yarıya', sag: 'yarıya', orta: 'dörtte bire', yamuk: 'dörtte bire', simpson: 'on altıda bire' }[yontem]} iniyor.`);
    if (D.integral.birikim)
      s +=
        satir(`F(x) = \\int_{${sayiTex(a, 4)}}^{x} ${ad}(t)\\,dt`) +
        not(`F′ = ${ad}: F'nin her noktadaki eğimi ${ad}'nin oradaki değeri (analizin temel teoremi). ${ad} pozitifken F artıyor, negatifken azalıyor, ${ad}'nin kökünde F'nin ekstremumu var.`);
    return s;
  }

  function kucukGrafik(c: HTMLCanvasElement) {
    const x = c.getContext('2d');
    if (!x || !c.clientWidth) return null;
    const [w, h] = tuvalHazirla(c, x);
    return { x, w, h };
  }
  function hataGrafigiTaylor(T: TaylorBilgi, f: F) {
    const g = kucukGrafik($<HTMLCanvasElement>('[data-grafik="taylor"]'));
    if (!g) return;
    const { x: c, w, h } = g;
    const a = D.taylor.a;
    const acik = T.katsayilar.map((_, k) => !D.taylor.kapali.has(k));
    const e = new Eksen({ x: [D.gor.x0, D.gor.x1], y: [-16, 4], bosluk: [12, 10, 22, 44] }).boyut(w, h);
    // y ekseni: log10 |f − T|; etiketler 10^k
    c.save();
    c.font = YAZI_HUD;
    c.fillStyle = R.soluk;
    c.strokeStyle = R.cizgi;
    for (let k = -16; k <= 4; k += 4) {
      const py = Math.round(e.py(k)) + 0.5;
      c.globalAlpha = 0.5;
      c.beginPath();
      c.moveTo(e.sol, py);
      c.lineTo(e.sag, py);
      c.stroke();
      c.globalAlpha = 1;
      c.textAlign = 'right';
      c.fillText(k === 0 ? '1' : `1e${k}`, e.sol - 5, py + 4);
    }
    const dx = guzelAdim(D.gor.x1 - D.gor.x0);
    c.textAlign = 'center';
    for (let v = Math.ceil(D.gor.x0 / dx) * dx; v <= D.gor.x1; v += dx) c.fillText(sayiMetin(v, 3), e.px(v), e.alt + 14);
    c.textAlign = 'left';
    c.fillText('|f − Tₙ|', e.sol + 6, e.ust + 10);
    c.restore();
    if (!T.katsayilar.every(Number.isFinite)) return;
    c.save();
    c.beginPath();
    c.rect(e.sol, e.ust, e.sag - e.sol, e.alt - e.ust);
    c.clip();
    c.strokeStyle = R.vurgu2;
    c.lineWidth = 1.6;
    c.beginPath();
    let kalem = false;
    const N = Math.round(e.sag - e.sol);
    for (let i = 0; i <= N; i++) {
      const xv = D.gor.x0 + ((D.gor.x1 - D.gor.x0) * i) / N;
      const fark = Math.abs(f(xv) - taylorDeger(T.katsayilar, a, xv, acik));
      if (!Number.isFinite(fark)) {
        kalem = false;
        continue;
      }
      const y = e.py(kis(Math.log10(Math.max(fark, 1e-17)), -17, 6));
      kalem ? c.lineTo(e.px(xv), y) : c.moveTo(e.px(xv), y);
      kalem = true;
    }
    c.stroke();
    c.strokeStyle = R.soluk;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(Math.round(e.px(a)) + 0.5, e.ust);
    c.lineTo(Math.round(e.px(a)) + 0.5, e.alt);
    c.stroke();
    c.restore();
  }
  function hataGrafigiRiemann() {
    const g = kucukGrafik($<HTMLCanvasElement>('[data-grafik="riemann"]'));
    if (!g) return;
    const { x: c, w, h } = g;
    const veri = riemannHatalari.filter(([, e]) => e > 0 && Number.isFinite(e));
    if (!veri.length) return;
    const ys = veri.map(([, e]) => Math.log10(e));
    const yhi = Math.ceil(Math.max(...ys) + 0.3);
    const lo = Math.max(Math.floor(Math.min(...ys) - 0.3), yhi - 17, -17);
    const e = new Eksen({ x: [0, Math.log10(256)], y: [lo, yhi], bosluk: [12, 10, 22, 44] }).boyut(w, h);
    c.save();
    c.font = YAZI_HUD;
    c.fillStyle = R.soluk;
    c.strokeStyle = R.cizgi;
    const adim = Math.max(1, Math.ceil((yhi - lo) / 5));
    for (let k = lo; k <= yhi; k += adim) {
      const py = Math.round(e.py(k)) + 0.5;
      c.globalAlpha = 0.5;
      c.beginPath();
      c.moveTo(e.sol, py);
      c.lineTo(e.sag, py);
      c.stroke();
      c.globalAlpha = 1;
      c.textAlign = 'right';
      c.fillText(k === 0 ? '1' : `1e${k}`, e.sol - 5, py + 4);
    }
    c.textAlign = 'center';
    for (const n of [1, 2, 4, 8, 16, 32, 64, 128, 256]) c.fillText(String(n), e.px(Math.log10(n)), e.alt + 14);
    c.textAlign = 'left';
    c.fillText('|Sₙ − I|, n', e.sol + 6, e.ust + 10);
    c.strokeStyle = R.vurgu;
    c.lineWidth = 1.6;
    c.beginPath();
    veri.forEach(([n, er], i) => {
      const px = e.px(Math.log10(n));
      const py = e.py(Math.max(lo, Math.log10(er)));
      i ? c.lineTo(px, py) : c.moveTo(px, py);
    });
    c.stroke();
    // Şu anki n
    if (riemann && kesin) {
      const er = Math.abs(riemann.toplam - kesin.deger);
      if (er > 0) {
        c.fillStyle = R.sicak;
        c.beginPath();
        c.arc(e.px(Math.log10(riemann.n)), e.py(Math.max(lo, Math.log10(er))), 4, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }

  // ------------------------------------------------------------------------------- Kontrollerin durumu
  function kontrolleriYaz() {
    kok.dataset.mod = D.mod;
    $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.modSec === D.mod)));
    for (const ad of FADLAR) {
      const k = $<HTMLInputElement>(`[data-fkutu="${ad}"]`);
      if (document.activeElement !== k) k.value = D.kaynak[ad];
      $(`[data-goz="${ad}"]`).setAttribute('aria-pressed', String(!D.gizli.has(ad)));
    }
    $$<HTMLButtonElement>('[data-isaret]').forEach((d) => d.setAttribute('aria-pressed', String(D.isaret[d.dataset.isaret as IsaretAd])));
    // Kutu türleri ve eğri alanları
    for (const ad of FADLAR) {
      const tur = D.tur[ad];
      $<HTMLSelectElement>(`[data-ftur="${ad}"]`).value = tur;
      $(`[data-ek="${ad}"]`).hidden = tur === 'y';
      $(`[data-ek="${ad}"] [data-ek-y]`).hidden = tur !== 'param';
      $(`[data-fad="${ad}"]`).textContent = tur === 'y' ? `${ad}(x) =` : tur === 'param' ? 'x(t) =' : 'r(θ) =';
      $(`[data-tad="${ad}"]`).textContent = tur === 'kutup' ? 'θ ∈' : 't ∈';
      for (const [veri, deger] of [
        ['fkutu2', D.ek[ad].y],
        ['t0', D.ek[ad].t0],
        ['t1', D.ek[ad].t1],
      ] as const) {
        const g = $<HTMLInputElement>(`[data-${veri}="${ad}"]`);
        if (document.activeElement !== g) g.value = deger;
      }
    }
    const egriAdlari = FADLAR.filter((a) => egriler[a]);
    $('[data-egri-kontrol]').hidden = !egriAdlari.length;
    $('[data-egri-panel]').hidden = !egriAdlari.length;
    if (egriAdlari.length) {
      const e = egriler[D.egri.ad]!;
      $('[data-egri-t]').textContent = e.tur === 'kutup' ? 'θ' : 't';
      const et = girdi('et');
      et.step = 'any';
      if (document.activeElement !== et) et.value = String(D.egri.u);
      cikti('et').textContent = sayiMetin(egriT(), 3);
      $('[data-egri-secici]').hidden = egriAdlari.length < 2;
      const sec = $<HTMLSelectElement>('[data-egri-sec]');
      const yeni = egriAdlari.map((a) => `<option value="${a}">${a}</option>`).join('');
      if (sec.innerHTML !== yeni) sec.innerHTML = yeni;
      sec.value = D.egri.ad;
      $('[data-kutup-ic]').hidden = e.tur !== 'kutup';
      $$<HTMLButtonElement>('[data-ekatman]').forEach((d) => d.setAttribute('aria-pressed', String(D.egri[d.dataset.ekatman as 'hiz' | 'yaricap' | 'iz'])));
      $('[data-is="egri-oynat"]').setAttribute('aria-pressed', String(D.egri.oynuyor));
    }
    // Limit
    const la = girdi('la');
    if (document.activeElement !== la) la.value = D.limit.metin;
    girdi('lh').value = String(D.limit.h);
    cikti('lh').textContent = Number.isFinite(D.limit.a) ? `h = ${sayiMetin(limitUzaklik(), 2)}` : `x = ${sayiMetin(Math.sign(D.limit.a) * limitUzaklik(), 2)}`;
    girdi('le').value = String(D.limit.eps);
    cikti('le').textContent = `ε = ${sayiMetin(10 ** D.limit.eps, 2)}`;
    $('[data-secim="bant"]').setAttribute('aria-pressed', String(D.limit.bant));
    // Türev ve Taylor ve integral kaydırıcılarının aralığı görünüm
    const W = D.gor.x1 - D.gor.x0;
    for (const [ad, deger] of [
      ['tx', D.turev.x],
      ['sa', D.taylor.a],
      ['ia', D.integral.a],
      ['ib', D.integral.b],
    ] as const) {
      const g = girdi(ad);
      g.min = String(Math.min(D.gor.x0, deger));
      g.max = String(Math.max(D.gor.x1, deger));
      g.step = String(W / 1000);
      if (document.activeElement !== g) g.value = String(deger);
      cikti(ad).textContent = sayiMetin(deger, 4);
    }
    girdi('th').value = String(D.turev.h);
    cikti('th').textContent = sayiMetin(10 ** D.turev.h, 2);
    $$<HTMLButtonElement>('[data-tkatman]').forEach((d) => d.setAttribute('aria-pressed', String(D.turev.katman[d.dataset.tkatman as TKatman])));
    girdi('sn').value = String(D.taylor.n);
    cikti('sn').textContent = String(D.taylor.n);
    $$<HTMLButtonElement>('[data-yontem]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.yontem === D.integral.yontem)));
    girdi('in').value = String(D.integral.n);
    cikti('in').textContent = String(riemann?.n ?? D.integral.n);
    $('[data-secim="birikim"]').setAttribute('aria-pressed', String(D.integral.birikim));
  }

  // ------------------------------------------------------------------------------- Çizim döngüsü
  let istendi = false;
  let sonKare = 0;
  function iste(adres = true) {
    if (adres) adresYaz();
    if (istendi) return;
    istendi = true;
    requestAnimationFrame((zaman) => {
      istendi = false;
      animasyonAdimi();
      if (D.egri.oynuyor) {
        // Bir tur ~7 saniye
        D.egri.u = (D.egri.u + (sonKare ? (zaman - sonKare) / 7000 : 0)) % 1;
        sonKare = zaman;
      } else sonKare = 0;
      kontrolleriYaz();
      ciz();
      if (animasyon || D.egri.oynuyor) iste(false);
    });
  }
  // Animasyonlar: "Yaklaş" (limit) ve "h → 0" (türev)
  let animasyon: { tur: 'yaklas' | 'h0'; bas: number; den: number; ye: number; sure: number } | null = null;
  function animasyonAdimi() {
    if (!animasyon) return;
    const t = Math.min(1, (performance.now() - animasyon.bas) / animasyon.sure);
    const v = animasyon.den + (animasyon.ye - animasyon.den) * (azHareket ? 1 : t);
    if (animasyon.tur === 'yaklas') D.limit.h = v;
    else D.turev.h = v;
    if (t >= 1 || azHareket) {
      $(`[data-is="${animasyon.tur}"]`).setAttribute('aria-pressed', 'false');
      animasyon = null;
      adresYaz();
    }
  }
  function animasyonBaslat(tur: 'yaklas' | 'h0') {
    if (animasyon?.tur === tur) {
      animasyon = null;
      $(`[data-is="${tur}"]`).setAttribute('aria-pressed', 'false');
      return;
    }
    const den = tur === 'yaklas' ? (D.limit.h >= 0.99 ? 0 : D.limit.h) : D.turev.h <= -3.99 ? 0.3 : D.turev.h;
    const ye = tur === 'yaklas' ? 1 : -4;
    animasyon = { tur, bas: performance.now(), den, ye, sure: 3200 };
    $(`[data-is="${tur}"]`).setAttribute('aria-pressed', 'true');
    iste(false);
  }

  // ------------------------------------------------------------------------------- Olaylar
  $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      D.mod = d.dataset.modSec as Mod;
      hesapla();
      iste();
    }),
  );
  $<HTMLSelectElement>('[data-aktif]').addEventListener('change', (e) => {
    D.aktif = (e.target as HTMLSelectElement).value as FAd;
    hesapla();
    iste();
  });
  for (const ad of FADLAR) {
    $<HTMLInputElement>(`[data-fkutu="${ad}"]`).addEventListener('input', (e) => {
      D.kaynak[ad] = (e.target as HTMLInputElement).value;
      if (ornekSec) ornekSec.value = '';
      derle();
      iste();
    });
    $<HTMLSelectElement>(`[data-ftur="${ad}"]`).addEventListener('change', (e) => {
      const tur = (e.target as HTMLSelectElement).value as FTur;
      const eski = D.tur[ad];
      D.tur[ad] = tur;
      // Boş ya da öbür türün değişkenini taşıyan kutuya yeni türün basit bir örneği
      const k = D.kaynak[ad].trim();
      if (tur === 'param' && (!k || eski !== 'param')) {
        D.kaynak[ad] = 'cos(t)';
        D.ek[ad] = { y: 'sin(t)', t0: '0', t1: '2*pi' };
      } else if (tur === 'kutup' && (!k || eski !== 'kutup')) {
        D.kaynak[ad] = '1 + cos(θ)';
        D.ek[ad] = { ...D.ek[ad], t0: '0', t1: '2*pi' };
      } else if (tur === 'y' && eski !== 'y') D.kaynak[ad] = 'sin(x)';
      if (ornekSec) ornekSec.value = '';
      if (tur !== 'y') D.egri.ad = ad;
      derle();
      iste();
    });
    for (const veri of ['fkutu2', 't0', 't1'] as const)
      $<HTMLInputElement>(`[data-${veri}="${ad}"]`).addEventListener('input', (e) => {
        const v = (e.target as HTMLInputElement).value;
        if (veri === 'fkutu2') D.ek[ad].y = v;
        else D.ek[ad][veri] = v;
        if (ornekSec) ornekSec.value = '';
        derle();
        iste();
      });
    $(`[data-goz="${ad}"]`).addEventListener('click', () => {
      if (D.gizli.has(ad)) D.gizli.delete(ad);
      else D.gizli.add(ad);
      iste();
    });
  }
  ornekSec?.addEventListener('change', () => {
    const o = ornekBul(ornekSec.value);
    if (!o) {
      // "Kendi fonksiyonum": f kutusuna odaklan
      $<HTMLInputElement>('[data-fkutu="f"]').focus();
      return;
    }
    ornekYukle(o);
    derle();
    bastan();
    iste();
  });
  // Parametreler (kutu yeniden kurulabildiği için olaylar kapsayıcıda)
  const paramYer = $('[data-parametreler]');
  paramYer.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    const d = t.dataset;
    const p = d.pk ?? d.ps ?? d.pmin ?? d.pmax ?? d.padim;
    if (!p) return;
    const v = +t.value;
    if (t.value === '' || !Number.isFinite(v)) return;
    const r = D.aralik[p];
    if (d.pk !== undefined || d.ps !== undefined) {
      D.p[p] = v;
      if (v < r.min) r.min = v;
      if (v > r.max) r.max = v;
    } else if (d.pmin !== undefined && v < r.max) r.min = v;
    else if (d.pmax !== undefined && v > r.min) r.max = v;
    else if (d.padim !== undefined && v > 0) r.adim = v;
    paramDegerYaz(p);
    bagla();
    iste();
  });
  paramYer.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-pa]');
    if (!b) return;
    const kutu = yerP<HTMLElement>('par', b.dataset.pa!);
    if (!kutu) return;
    kutu.hidden = !kutu.hidden;
    b.setAttribute('aria-expanded', String(!kutu.hidden));
  });
  $$<HTMLButtonElement>('[data-isaret]').forEach((d) =>
    d.addEventListener('click', () => {
      const a = d.dataset.isaret as IsaretAd;
      D.isaret[a] = !D.isaret[a];
      iste();
    }),
  );
  $('[data-is="sigdir"]').addEventListener('click', () => {
    sigdir();
    iste();
  });
  $('[data-is="esit"]').addEventListener('click', () => {
    esitOlcek();
    iste();
  });
  girdi('et').addEventListener('input', () => {
    D.egri.u = +girdi('et').value;
    D.egri.oynuyor = false;
    iste();
  });
  $('[data-is="egri-oynat"]').addEventListener('click', () => {
    D.egri.oynuyor = !D.egri.oynuyor && !azHareket;
    if (D.egri.oynuyor && D.egri.iz && D.egri.u > 0.98) D.egri.u = 0;
    iste();
  });
  $<HTMLSelectElement>('[data-egri-sec]').addEventListener('change', (e) => {
    D.egri.ad = (e.target as HTMLSelectElement).value as FAd;
    iste();
  });
  $$<HTMLButtonElement>('[data-ekatman]').forEach((d) =>
    d.addEventListener('click', () => {
      const k = d.dataset.ekatman as 'hiz' | 'yaricap' | 'iz';
      D.egri[k] = !D.egri[k];
      iste();
    }),
  );
  $('[data-is="bastan"]').addEventListener('click', () => {
    bastan();
    iste();
  });
  // Limit
  girdi('la').addEventListener('input', () => {
    const m = girdi('la').value;
    const a = limitNoktasi(m);
    const h = $('[data-hata="la"]');
    h.hidden = a !== null;
    h.textContent = a === null ? 'Bir sayı, pi/2 gibi bir ifade, inf ya da -inf yaz.' : '';
    if (a === null) return;
    D.limit.metin = m;
    D.limit.a = a;
    hesapla();
    iste();
  });
  girdi('lh').addEventListener('input', () => {
    animasyon = null;
    D.limit.h = +girdi('lh').value;
    iste();
  });
  girdi('le').addEventListener('input', () => {
    D.limit.eps = +girdi('le').value;
    iste();
  });
  $('[data-secim="bant"]').addEventListener('click', () => {
    D.limit.bant = !D.limit.bant;
    iste();
  });
  $('[data-is="yaklas"]').addEventListener('click', () => animasyonBaslat('yaklas'));
  // Türev
  girdi('tx').addEventListener('input', () => {
    D.turev.x = +girdi('tx').value;
    iste();
  });
  girdi('th').addEventListener('input', () => {
    animasyon = null;
    D.turev.h = +girdi('th').value;
    iste();
  });
  $('[data-is="h0"]').addEventListener('click', () => animasyonBaslat('h0'));
  $$<HTMLButtonElement>('[data-tkatman]').forEach((d) =>
    d.addEventListener('click', () => {
      const k = d.dataset.tkatman as TKatman;
      D.turev.katman[k] = !D.turev.katman[k];
      iste();
    }),
  );
  // Taylor
  girdi('sa').addEventListener('input', () => {
    D.taylor.a = +girdi('sa').value;
    hesapla();
    iste();
  });
  girdi('sn').addEventListener('input', () => {
    D.taylor.n = +girdi('sn').value;
    hesapla();
    iste();
  });
  $('[data-terimler]').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-terim]');
    if (!b) return;
    const k = +b.dataset.terim!;
    if (D.taylor.kapali.has(k)) D.taylor.kapali.delete(k);
    else D.taylor.kapali.add(k);
    iste();
  });
  // İntegral
  for (const ad of ['ia', 'ib'] as const)
    girdi(ad).addEventListener('input', () => {
      D.integral[ad === 'ia' ? 'a' : 'b'] = +girdi(ad).value;
      hesapla();
      iste();
    });
  $$<HTMLButtonElement>('[data-yontem]').forEach((d) =>
    d.addEventListener('click', () => {
      D.integral.yontem = d.dataset.yontem as Yontem;
      hesapla();
      iste();
    }),
  );
  girdi('in').addEventListener('input', () => {
    D.integral.n = +girdi('in').value;
    hesapla();
    iste();
  });
  $('[data-secim="birikim"]').addEventListener('click', () => {
    D.integral.birikim = !D.integral.birikim;
    iste();
  });

  // ---- Tuval: kaydırma, yakınlaştırma, tutamaklar
  type Surukle =
    | { tur: 'kaydir'; px: number; py: number; gor: typeof D.gor }
    | { tur: 'tutamak'; ad: Tutamak['ad'] }
    | { tur: 'sikistir'; d0: number; mx: number; my: number; gor: typeof D.gor };
  let surukle: Surukle | null = null;
  const isaretciler = new Map<number, { px: number; py: number }>();
  const yerel = (e: PointerEvent | WheelEvent) => {
    const r = tuval.getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  };
  function tutamakBul(px: number, py: number): Tutamak | null {
    let enIyi: Tutamak | null = null;
    let enAz = 12;
    for (const t of tutamaklar) {
      const d = t.cizgi ? Math.abs(t.px - px) : Math.hypot(t.px - px, t.py - py);
      if (d < enAz) [enAz, enIyi] = [d, t];
    }
    return enIyi;
  }
  /** Tutamak bırakılırken güzel sayılara (0, 1, 0.5…) birkaç piksel içinde yapışır. */
  function yapistir(x: number): number {
    const adim = guzelAdim(D.gor.x1 - D.gor.x0) / 10;
    const y = Math.round(x / adim) * adim;
    return Math.abs(PX(y) - PX(x)) < 5 ? +y.toPrecision(12) : x;
  }
  function tutamakTasi(ad: Tutamak['ad'], px: number, py = 0) {
    if (ad === 'egri-t') {
      // Eğri üstünde imlece en yakın nokta (t aralığı 600 parçada)
      const n = egriBagli[D.egri.ad];
      const e = egriler[D.egri.ad];
      if (!n || !e) return;
      let en = Infinity;
      for (let i = 0; i <= 600; i++) {
        const q = n(e.t0 + ((e.t1 - e.t0) * i) / 600);
        const d = Math.hypot(PX(q.x) - px, PY(q.y) - py);
        if (d < en) [en, D.egri.u] = [d, i / 600];
      }
      D.egri.oynuyor = false;
      return;
    }
    const x = eksen.veriX(kis(px, eksen.sol, eksen.sag));
    if (ad === 'limit-a') {
      D.limit.a = yapistir(x);
      D.limit.metin = limitMetni(D.limit.a);
    } else if (ad === 'turev-p') D.turev.x = x;
    else if (ad === 'taylor-a') D.taylor.a = yapistir(x);
    else if (ad === 'integral-a') D.integral.a = yapistir(x);
    else D.integral.b = yapistir(x);
    hesapla();
  }
  tuval.addEventListener('pointerdown', (e) => {
    const p = yerel(e);
    isaretciler.set(e.pointerId, p);
    tuval.setPointerCapture(e.pointerId);
    if (isaretciler.size === 2) {
      const [a, b] = [...isaretciler.values()];
      surukle = { tur: 'sikistir', d0: Math.hypot(a.px - b.px, a.py - b.py) || 1, mx: (a.px + b.px) / 2, my: (a.py + b.py) / 2, gor: { ...D.gor } };
      return;
    }
    const t = tutamakBul(p.px, p.py);
    surukle = t ? { tur: 'tutamak', ad: t.ad } : { tur: 'kaydir', px: p.px, py: p.py, gor: { ...D.gor } };
    tuval.classList.add('tut');
    iste(false);
  });
  tuval.addEventListener('pointermove', (e) => {
    const p = yerel(e);
    if (isaretciler.has(e.pointerId)) isaretciler.set(e.pointerId, p);
    fare = p;
    if (!surukle) {
      tuval.classList.toggle('tutamak', !!tutamakBul(p.px, p.py));
      iste(false);
      return;
    }
    const sx = (D.gor.x1 - D.gor.x0) / (eksen.sag - eksen.sol);
    const sy = (D.gor.y1 - D.gor.y0) / (eksen.alt - eksen.ust);
    if (surukle.tur === 'kaydir') {
      const dx = (p.px - surukle.px) * sx;
      const dy = (p.py - surukle.py) * sy;
      D.gor = { x0: surukle.gor.x0 - dx, x1: surukle.gor.x1 - dx, y0: surukle.gor.y0 + dy, y1: surukle.gor.y1 + dy };
    } else if (surukle.tur === 'tutamak') tutamakTasi(surukle.ad, p.px, p.py);
    else if (isaretciler.size === 2) {
      const [a, b] = [...isaretciler.values()];
      const k = surukle.d0 / (Math.hypot(a.px - b.px, a.py - b.py) || 1);
      const g = surukle.gor;
      const W = eksen.sag - eksen.sol;
      const H = eksen.alt - eksen.ust;
      const mx = g.x0 + ((surukle.mx - eksen.sol) / W) * (g.x1 - g.x0);
      const my = g.y1 - ((surukle.my - eksen.ust) / H) * (g.y1 - g.y0);
      const yeniX = (a.px + b.px) / 2;
      const yeniY = (a.py + b.py) / 2;
      const gw = (g.x1 - g.x0) * k;
      const gh = (g.y1 - g.y0) * k;
      const x0 = mx - ((yeniX - eksen.sol) / W) * gw;
      const y1 = my + ((yeniY - eksen.ust) / H) * gh;
      if (gw > 1e-9 && gw < 1e9) D.gor = { x0, x1: x0 + gw, y0: y1 - gh, y1 };
    }
    iste();
  });
  const birak = (e: PointerEvent) => {
    isaretciler.delete(e.pointerId);
    if (isaretciler.size === 0) {
      surukle = null;
      tuval.classList.remove('tut');
      if (e.pointerType !== 'mouse') fare = null;
      iste();
    } else if (surukle?.tur === 'sikistir') {
      const [kalan] = [...isaretciler.values()];
      surukle = { tur: 'kaydir', px: kalan.px, py: kalan.py, gor: { ...D.gor } };
    }
  };
  tuval.addEventListener('pointerup', birak);
  tuval.addEventListener('pointercancel', birak);
  tuval.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !surukle) {
      fare = null;
      iste(false);
    }
  });
  tuval.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const { px, py } = yerel(e);
      const k = Math.exp((e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) * 0.0015);
      const x = eksen.veriX(px);
      const y = eksen.veriY(py);
      const g = D.gor;
      const gw = (g.x1 - g.x0) * k;
      if (!(gw > 1e-9 && gw < 1e9)) return;
      // Shift basılıysa sadece x, Alt basılıysa sadece y yakınlaşır
      const kx = e.altKey ? 1 : k;
      const ky = e.shiftKey ? 1 : k;
      D.gor = { x0: x - (x - g.x0) * kx, x1: x + (g.x1 - x) * kx, y0: y - (y - g.y0) * ky, y1: y + (g.y1 - y) * ky };
      iste();
    },
    { passive: false },
  );
  new ResizeObserver(() => iste(false)).observe(tuval);
  for (const c of $$<HTMLCanvasElement>('[data-grafik]')) new ResizeObserver(() => iste(false)).observe(c);

  // ------------------------------------------------------------------------------- Başlangıç
  const o = ornekBul(ayar.ornek) ?? FORNEKLER[0];
  ornekYukle(o, ayar.a);
  if (ayar.fonksiyonlar)
    for (const ad of FADLAR) {
      D.kaynak[ad] = ayar.fonksiyonlar[ad] ?? '';
      D.tur[ad] = 'y';
    }
  D.mod = ayar.mod;
  const gorunumAdresten = adrestenOku();
  if (kab.tekBasina && ornekSec && FADLAR.some((a) => kab.oku()?.has(a) || kab.oku()?.has('T.' + a))) {
    // Adresteki fonksiyonlar bir örnekle aynıysa seçicide onu göster
    const es = FORNEKLER.find((x) =>
      FADLAR.every((a) => {
        const e = x.egriler?.[a];
        return e ? D.tur[a] === e.tur && D.kaynak[a] === e.x && D.ek[a].y === (e.y ?? '') : D.tur[a] === 'y' && (x.fonksiyonlar[a] ?? '') === D.kaynak[a];
      }),
    );
    ornekSec.value = es?.id ?? '';
  }
  derle();
  if (!gorunumAdresten) bastan();
  kontrolleriYaz();
  iste(false);
  if (kab.tekBasina) adresYaz();
}
