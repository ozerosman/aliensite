// Alan integrali tezgâhının 3B ve panel tarafı. AlanIntegrali.astro bileşeni ekrana yaklaşınca bu
// dosyayı (ve Three.js'i) yükler ve kur(kok, ayar) çağırır.
//
// Akış: alan kutuları → alanDerle (alan.ts) · şekil seçici + parametreler → eğri/yüzey (alanIntegral.ts)
// → hesapla(): moda göre integraller, parça/yama/halka/kutu toplamları → ciz() ve panelYaz().
// Hesap alanIntegral.ts'te (saf); burada sadece çizim, panel ve olaylar var.
import katex from 'katex';
import { sahneKur, webglVar, eksenler, izgara, nokta as kure, etiket, cizgiParcalari, okIzgarasi, parcaciklar, THREE, type Sahne3B } from '../sahne3b';
import { tuvalHazirla, Eksen } from '../sim/grafik';
import { animAcik } from '../ayarlar.js';
import { alanDerle, sistemDegistir, koordinatDegerleri, ORNEKLER, DEGISKENLER, ESLER as ALAN_ESLER, type Alan, type AlanTanim, type Mod as AlanMod } from './alan';
import * as AI from './alanIntegral';
import { derle } from '../mat/index';
import { SISTEMLER, boy, nokta as ic, type Sistem, type V3 } from './koordinat';
import { kabuk } from './kabuk';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudKutusu, hudYaz } from '../gorsel/hud';

type Mod = AI.Mod;
export type AIKatman = 'ok' | 'parcacik' | 'teget' | 'normal' | 'parca' | 'halka' | 'hucre' | 'div';
const KATMANLAR: AIKatman[] = ['ok', 'parcacik', 'teget', 'normal', 'parca', 'halka', 'hucre', 'div'];
const MODLAR: Mod[] = ['cizgi', 'aki', 'stokes', 'diverjans'];

export interface AIAyar {
  mod: Mod;
  ornek: string;
  sekil: string;
  params: Record<string, number>;
  katmanlar: AIKatman[];
}

const L = 3; // çizim küpü [−L, L]³
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const v3 = (p: ArrayLike<number>) => new THREE.Vector3(p[0], p[1], p[2]);
const sonluV = (a: V3) => Number.isFinite(a[0]) && Number.isFinite(a[1]) && Number.isFinite(a[2]);

/** LaTeX sayı: 6 anlamlı basamak, çok büyük/küçükte 10'un kuvveti; ölçeğe göre gürültü 0 yazılır. */
function sayi(x: number, olcek = 1, b = 6): string {
  if (!Number.isFinite(x)) return '\\text{—}';
  if (Math.abs(x) < 1e-9 * Math.max(olcek, 1e-6)) return '0';
  const a = Math.abs(x);
  if (a >= 1e5 || a < 1e-3) {
    const [m, e] = x.toExponential(b - 1).split('e');
    return `${m.replace(/\.?0+$/, '')}\\times 10^{${+e}}`;
  }
  const s = x.toPrecision(b);
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}
const sayiDuz = (x: number, olcek = 1, b = 3) =>
  sayi(x, olcek, b).replace('\\times 10^{', '×10^').replace('}', '').replace('\\text{—', '—').replace('-', '−');
const tex = (s: string) => katex.renderToString(s, { throwOnError: false });
const satir = (s: string, sinif = 'satir') => `<div class="${sinif}">${tex(s)}</div>`;

// Renkler (v0.14, renk sözlüğünden): pozitif (eğri yönünde iten, dışa akan, kaynak) "sonuç" altını;
// negatif "akı" soğuğu; sıfıra yakın olan sınır (metin) rengine doğru söner. kur() başında doldurulur.
let SICAK = '#ffffff';
let SOGUK = '#ffffff';
let NOTR = '#ffffff';
function isaretRenkleriniAl() {
  const r = sozlukRenkleri();
  SICAK = r.sonuc;
  SOGUK = r.aki;
  NOTR = r.sinir;
}
function isaretRengi(t: number, c = new THREE.Color()): THREE.Color {
  const a = Math.pow(Math.min(1, Math.abs(t)), 0.6);
  return c.set(NOTR).lerp(new THREE.Color(t >= 0 ? SICAK : SOGUK), Number.isFinite(a) ? a : 0);
}

/** Örnek noktalardan geçen eğri; getPointAt = getPoint (tüp halkaları örneklerle bire bir eşleşsin). */
class DiziEgri extends THREE.Curve<THREE.Vector3> {
  noktalar: THREE.Vector3[];
  constructor(noktalar: THREE.Vector3[]) {
    super();
    this.noktalar = noktalar;
  }
  getPoint(u: number, hedef = new THREE.Vector3()): THREE.Vector3 {
    const n = this.noktalar.length - 1;
    const x = kis(u, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(x));
    return hedef.copy(this.noktalar[i]).lerp(this.noktalar[i + 1], x - i);
  }
  getPointAt(u: number, hedef?: THREE.Vector3) {
    return this.getPoint(u, hedef);
  }
  getTangentAt(u: number, hedef?: THREE.Vector3) {
    return this.getTangent(u, hedef);
  }
}

/** Renkli tüp: her örnek noktada bir renk. */
function renkliTup(noktalar: THREE.Vector3[], renkler: THREE.Color[], kalinlik = 0.035): THREE.Mesh {
  const seg = noktalar.length - 1;
  const radyal = 8;
  const g = new THREE.TubeGeometry(new DiziEgri(noktalar), seg, kalinlik, radyal, false);
  const c = new Float32Array(3 * (seg + 1) * (radyal + 1));
  for (let i = 0; i <= seg; i++)
    for (let j = 0; j <= radyal; j++) {
      const k = 3 * (i * (radyal + 1) + j);
      c[k] = renkler[i].r;
      c[k + 1] = renkler[i].g;
      c[k + 2] = renkler[i].b;
    }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.08 }));
}

function adrestenAyar(ayar: AIAyar, u: URLSearchParams | null) {
  const sonuc: {
    ayar: AIAyar;
    tanim?: AlanTanim;
    ters?: boolean;
    unut?: boolean;
    sayilar: Record<string, number>;
    kendiE?: Partial<AI.KendiEgri>;
    kendiY?: Partial<AI.KendiYuzey>;
  } = { ayar: { ...ayar, params: { ...ayar.params } }, sayilar: {} };
  if (!u) return sonuc;
  const m = u.get('m') as Mod | null;
  if (m && MODLAR.includes(m) && m !== ayar.mod) {
    // Başka modda açılıyorsa o modun örneği ve şekli (adreste yoksa)
    sonuc.ayar.mod = m;
    sonuc.ayar.ornek = AI.MOD_BASLANGIC[m].ornek;
    sonuc.ayar.sekil = AI.MOD_BASLANGIC[m].sekil;
  }
  const sek = u.get('sekil');
  if (sek) sonuc.ayar.sekil = sek;
  for (const [k, v] of u) {
    if (k.startsWith('p.') && AI.PARAMLAR[k.slice(2)] && Number.isFinite(+v)) sonuc.ayar.params[k.slice(2)] = +v;
    if (k.startsWith('ke.')) (sonuc.kendiE ??= {})[k.slice(3) as keyof AI.KendiEgri] = v;
    if (k.startsWith('ky.')) (sonuc.kendiY ??= {})[k.slice(3) as keyof AI.KendiYuzey] = v;
  }
  const katman = u.get('katman');
  if (katman !== null) sonuc.ayar.katmanlar = katman.split(',').filter((k) => KATMANLAR.includes(k as AIKatman)) as AIKatman[];
  for (const k of ['n', 'y', 'h', 'k']) if (u.has(k) && Number.isFinite(+u.get(k)!)) sonuc.sayilar[k] = +u.get(k)!;
  if (u.has('ters')) sonuc.ters = u.get('ters') === '1';
  if (u.has('unut')) sonuc.unut = u.get('unut') === '1';
  const mod = u.get('mod');
  const sis = u.get('sistem');
  if ((mod === 'skaler' || mod === 'vektor') && SISTEMLER.includes(sis as Sistem)) {
    const ifadeler = mod === 'skaler' ? [u.get('f') ?? ''] : [u.get('F1') ?? '', u.get('F2') ?? '', u.get('F3') ?? ''];
    sonuc.tanim = { mod, sistem: sis as Sistem, ifadeler };
  }
  return sonuc;
}

export async function kur(kok: HTMLElement, sayfaAyari: AIAyar) {
  const kab = kabuk(kok);
  const adres = adrestenAyar(sayfaAyari, kab.oku());
  const ayar = adres.ayar;
  const kabukEl = kok.closest<HTMLElement>('[data-arac]') ?? kok;
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];

  // ---------- Durum ----------
  let mod: Mod = ayar.mod;
  const ornekSec = kabukEl.querySelector<HTMLSelectElement>('[data-ornek]');
  const ifadeKutulari = $$<HTMLInputElement>('[data-ifade]').sort((a, b) => +a.dataset.ifade! - +b.dataset.ifade!);
  const hataKutulari = $$<HTMLPreElement>('[data-hata]').sort((a, b) => +a.dataset.hata! - +b.dataset.hata!);
  const bas = ORNEKLER.find((o) => o.id === ayar.ornek) ?? ORNEKLER[0];
  let alanMod: AlanMod = bas.tanim.mod;
  let sistem: Sistem = bas.tanim.sistem;
  const yazilan = { skaler: ['x^2 + y^2'], vektor: ['-y', 'x', '0'] };
  /** Kullanıcı alana dokunduysa mod değişince alan korunur; dokunmadıysa modun örneğine geçer. */
  let alanDokunuldu = !!adres.tanim;
  function tanimYukle(t: AlanTanim) {
    alanMod = t.mod;
    sistem = t.sistem;
    yazilan[t.mod] = [...t.ifadeler];
    if (t.mod === 'skaler') ifadeKutulari[0].value = t.ifadeler[0] ?? '';
    else for (let i = 0; i < 3; i++) ifadeKutulari[i + 1].value = t.ifadeler[i] ?? '';
  }
  const tanimAl = (): AlanTanim => ({
    mod: alanMod,
    sistem,
    ifadeler: alanMod === 'skaler' ? [ifadeKutulari[0].value] : ifadeKutulari.slice(1).map((k) => k.value),
  });
  function ornekBul(t: AlanTanim): string {
    const o = ORNEKLER.find((o) => o.tanim.mod === t.mod && o.tanim.sistem === t.sistem && o.tanim.ifadeler.every((x, i) => x === (t.ifadeler[i] ?? '').trim()));
    return o?.id ?? '';
  }
  tanimYukle(adres.tanim ?? bas.tanim);
  if (ornekSec) ornekSec.value = ornekBul(tanimAl());

  const params: AI.Degerler3 = { ...AI.varsayilanParamlar(), ...ayar.params };
  const sekilSecim: Record<Mod, string> = {
    cizgi: AI.MOD_BASLANGIC.cizgi.sekil,
    aki: AI.MOD_BASLANGIC.aki.sekil,
    stokes: AI.MOD_BASLANGIC.stokes.sekil,
    diverjans: AI.MOD_BASLANGIC.diverjans.sekil,
  };
  if (AI.MOD_SEKILLERI[mod].includes(ayar.sekil) || (ayar.sekil === 'kendi' && mod !== 'diverjans')) sekilSecim[mod] = ayar.sekil;
  let ters = adres.ters ?? false;
  let unut = adres.unut ?? false;
  let parcaN = kis(adres.sayilar.n ?? 8, 1, 64);
  let yamaN = kis(adres.sayilar.y ?? 6, 1, 24);
  let halkaN = kis(adres.sayilar.h ?? 3, 1, 8);
  let hucreN = kis(adres.sayilar.k ?? 2, 1, 5);
  let boncukU = 1;
  let oynuyor = false;
  let seciliYama: number | null = null;
  const acik = new Set<AIKatman>(ayar.katmanlar);
  const kendiE: AI.KendiEgri = { ...AI.KENDI_EGRI, ...adres.kendiE };
  const kendiY: AI.KendiYuzey = { ...AI.KENDI_YUZEY, ...adres.kendiY };

  // ---------- DOM ----------
  const sonucEl = $('[data-sonuc]')!;
  const sonucBaslik = $('[data-sonuc-baslik]')!;
  const sonucNot = $('[data-sonuc-not]')!;
  const aciklamaEl = $('[data-aciklama]')!;
  const ekEl = $('[data-ek]')!;
  const onizleme = $('[data-onizleme]')!;
  const sahneNot = $('[data-sahne-not]')!;
  const sekilSec = $<HTMLSelectElement>('[data-sekil]')!;
  const sekilBaslik = $('[data-sekil-baslik]')!;
  const sekilYardim = $('[data-sekil-yardim]')!;
  const kendiEgriEl = $('[data-kendi-egri]')!;
  const kendiYuzeyEl = $('[data-kendi-yuzey]')!;
  const birikimGrafik = $<HTMLCanvasElement>('[data-grafik="birikim"]')!;
  const seriGrafik = $<HTMLCanvasElement>('[data-grafik="seri"]')!;
  const unutD = $<HTMLButtonElement>('[data-is="unut"]')!;
  const tersD = $<HTMLButtonElement>('[data-is="ters"]')!;
  const oynatD = $<HTMLButtonElement>('[data-is="oynat"]')!;

  // ---------- Sahne ----------
  const kap = $('[data-sahne]')!;
  isaretRenkleriniAl();

  // v0.14: sonuç ve parça toplamı sahnenin içinde (HUD). Başlık ve satır adları mod'a göre değişir.
  const hudYer = document.createElement('div');
  hudYer.className = 'hud-kutular tz-hud';
  const hudKutu = hudKutusu('İntegral', [{ ad: 'değer', id: 'ana', sonuc: true }, { ad: 'parça toplamı', id: 'parca' }, { ad: 'fark', id: 'fark' }], { nokta: 'var(--r-sonuc)' });
  hudYer.append(hudKutu);
  kap.append(hudYer);
  const hudBas = hudKutu.querySelector<HTMLElement>('.hud-kutu-bas')!;
  const hudAd = [...hudKutu.querySelectorAll<HTMLElement>('.hud-satir > span')];
  function hudDoldur(baslik: string, adlar: [string, string], ana: number, parca: number) {
    hudYer.hidden = false;
    hudBas.textContent = baslik;
    hudAd[0].textContent = adlar[0];
    hudAd[1].textContent = adlar[1];
    hudYaz(hudYer, { ana, parca, fark: ana - parca });
  }
  function hudBosalt() {
    hudYer.hidden = true;
  }
  let s: Sahne3B | null = null;
  if (!webglVar()) kap.querySelector('.ai-yukleniyor')!.textContent = 'Bu tarayıcı WebGL çizemiyor; sonuçları panelden okuyabilirsin.';
  else {
    s = sahneKur(kap, { kamera: { konum: [7.2, 4.6, 4.8], hedef: [0, 0, 0] }, yakinlik: [3, 26] });
    kap.querySelector('.ai-yukleniyor')?.remove();
  }
  const R = s?.renk ?? { metin: '#ddd', soluk: '#889', cizgi: '#334', vurgu: '#7de1ff', vurgu2: '#9d8cff', sicak: '#ffb36b', zemin: '#04050b' };
  const RENK = { zemin: new THREE.Color(R.zemin), metin: new THREE.Color(R.metin), soluk: new THREE.Color(R.soluk), vurgu: new THREE.Color(R.vurgu), vurgu2: new THREE.Color(R.vurgu2) };

  const alanOklari = okIzgarasi(400);
  const yonOklari = okIzgarasi(60);
  const tegetOklari = okIzgarasi(80);
  const fOklari = okIzgarasi(80);
  const normalOklari = okIzgarasi(900);
  const halkaOklari = okIzgarasi(400);
  const parcacikEnCok = matchMedia('(pointer: coarse)').matches || innerWidth < 700 ? 350 : 900;
  const akis = parcaciklar(parcacikEnCok);
  const sekilGrup = new THREE.Group();
  const etiketGrup = new THREE.Group();
  const secimGrup = new THREE.Group();
  const boncuk = kure([0, 0, 0], R.metin, 0.075);
  const boncuk2 = kure([0, 0, 0], R.vurgu2, 0.065);
  let yuzeyMesh: THREE.Mesh | null = null;
  let ucgenYama: Int32Array = new Int32Array(0);
  if (s) {
    const kose: number[] = [];
    for (const a of [-L, L]) for (const b of [-L, L]) kose.push(-L, a, b, L, a, b, a, -L, b, a, L, b, a, b, -L, a, b, L);
    s.sahne.add(eksenler(3, { eksi: 3 }), izgara(6, 1, R.soluk, 0.08), cizgiParcalari(kose, R.soluk, 0.15));
    s.sahne.add(alanOklari.nesne, akis.nesne, sekilGrup, yonOklari.nesne, tegetOklari.nesne, fOklari.nesne, normalOklari.nesne, halkaOklari.nesne, etiketGrup, secimGrup, boncuk, boncuk2);
  }
  const iste = () => s?.iste();

  function temizle(g: THREE.Object3D) {
    g.traverse((o) => {
      if ((o as any).isCSS2DObject) (o as any).element.remove();
      const m = o as THREE.Mesh;
      if (o !== g) {
        m.geometry?.dispose();
        const mats = m.material;
        if (mats) for (const x of Array.isArray(mats) ? mats : [mats]) x.dispose();
      }
    });
    g.clear();
  }

  // ---------- Alan ----------
  let alan: Alan | null = null;
  let tipik = 1;
  function alanDerleYaz(): boolean {
    const t = tanimAl();
    const { alan: yeni, hatalar } = alanDerle(t);
    const kutuNo = (i: number) => (alanMod === 'skaler' ? 0 : i + 1);
    ifadeKutulari.forEach((k) => k.classList.remove('hatali'));
    hataKutulari.forEach((h) => (h.hidden = true));
    for (const h of hatalar) {
      const n = kutuNo(h.kutu);
      ifadeKutulari[n].classList.add('hatali');
      hataKutulari[n].textContent = h.hata.goster();
      hataKutulari[n].hidden = false;
    }
    kok.dataset.alanMod = alanMod;
    kok.dataset.sistem = sistem;
    $$<HTMLButtonElement>('[data-alan-mod-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.alanModSec === alanMod)));
    $$<HTMLButtonElement>('[data-sistem-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.sistemSec === sistem)));
    if (!yeni) {
      onizleme.innerHTML = '';
      return false;
    }
    alan = yeni;
    yazilan[alanMod] = [...t.ifadeler];
    if (alan.f) onizleme.innerHTML = tex(`f = ${alan.latex[0]}`);
    else if (alan.tekSatir) onizleme.innerHTML = tex(`\\vec F = ${alan.latex[0]}`);
    else {
      const ad = { kartezyen: ['\\hat x', '\\hat y', '\\hat z'], silindirik: ['\\hat s', '\\hat\\varphi', '\\hat z'], kuresel: ['\\hat r', '\\hat\\theta', '\\hat\\varphi'] }[sistem];
      const p = alan.latex.map((l, i) => (l === '0' ? '' : `(${l})\\,${ad[i]}`)).filter(Boolean);
      onizleme.innerHTML = tex(`\\vec F = ${p.length ? p.join(' + ') : '\\vec 0'}`);
    }
    // Tipik |F|: ok ve parçacık ölçeği için
    if (alan.F) {
      const b: number[] = [];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) for (let k = 0; k < 6; k++) {
        const v = alan.F([-2.5 + i, -2.5 + j, -2.5 + k]);
        if (sonluV(v) && boy(v) < 1e9) b.push(boy(v));
      }
      b.sort((x, y) => x - y);
      const poz = b.filter((x) => x > 1e-12);
      tipik = poz.length ? poz[Math.floor(poz.length / 2)] : 1;
    }
    return true;
  }

  // ---------- Şekil ----------
  let egri: AI.Egri | null = null;
  let ikinci: AI.Egri | null = null;
  let yuzey: AI.Yuzey | null = null;
  const sekilId = () => sekilSecim[mod];
  const kendiMi = () => sekilId() === 'kendi';

  function sekilArayuzu() {
    const id = sekilId();
    [...sekilSec.options].forEach((o) => {
      if (o.value === 'kendi') {
        o.hidden = mod === 'diverjans';
        o.textContent = mod === 'cizgi' ? 'Kendi eğrim' : 'Kendi yüzeyim';
      } else o.hidden = !(o.dataset.modlar ?? '').split(' ').includes(mod);
    });
    sekilSec.value = id;
    sekilBaslik.textContent = mod === 'cizgi' ? 'EĞRİ' : mod === 'stokes' ? 'KAPAK VE SINIRI' : mod === 'diverjans' ? 'KAPALI YÜZEY' : 'YÜZEY';
    const ps = kendiMi() ? [] : mod === 'cizgi' ? AI.egriSekli(id)!.params : AI.yuzeySekli(id)!.params;
    $$('[data-param]').forEach((el) => (el.hidden = !ps.includes(el.dataset.param!)));
    kendiEgriEl.hidden = !(kendiMi() && mod === 'cizgi');
    kendiYuzeyEl.hidden = !(kendiMi() && mod !== 'cizgi');
    let yardim = '';
    if (kendiMi() && mod === 'cizgi') yardim = "t'ye bağlı üç ifade ve t'nin aralığı (pi, 2*pi gibi). Başı ve sonu aynı noktaysa eğri kapalı sayılır, ∮ yazılır.";
    else if (kendiMi()) yardim = "u ve v'ye bağlı üç ifade ve aralıkları. Normal ∂r/∂u × ∂r/∂v yönünde." + (mod === 'stokes' ? ' Sınır: (u, v) dikdörtgeninin kenarları, normalle sağ el yönünde dolaşılıyor (kapanan kenarlar birbirini götürür).' : '');
    else if (mod === 'stokes') yardim = 'Üç kapağın da sınırı aynı çember (merkez, yarıçap, normal). Yükseklik sadece paraboloitte.';
    else if (id === 'iki-yol') yardim = 'Birinci yol A\'dan B\'ye düz, ikincisi büküm kadar kıvrılıyor. Aynı iki nokta, iki farklı yol.';
    else if (mod === 'diverjans') yardim = 'Normal dışa doğru. Merkezi ve boyunu değiştir: iki sayı birlikte değişiyor.';
    sekilYardim.textContent = yardim;
  }

  function paramYaz(ad: string) {
    const o = $(`[data-param-cikti="${ad}"]`);
    const p = AI.PARAMLAR[ad];
    if (o) o.textContent = p.birim ? `${Math.round(params[ad])}${p.birim}` : params[ad].toFixed(2);
  }

  function hataGoster(secici: string, hatalar: AI.SHata[], kutuSecici: string) {
    $$<HTMLPreElement>(`[${secici}]`).forEach((h) => (h.hidden = true));
    $$<HTMLInputElement>(`[${kutuSecici}]`).forEach((k) => k.classList.remove('hatali'));
    for (const h of hatalar) {
      const p = $<HTMLPreElement>(`[${secici}="${h.kutu}"]`);
      const k = $<HTMLInputElement>(`[${kutuSecici}="${h.kutu}"]`);
      if (p) {
        p.textContent = h.hata.goster();
        p.hidden = false;
      }
      k?.classList.add('hatali');
    }
  }

  function sekilKur(): boolean {
    egri = ikinci = null;
    yuzey = null;
    const id = sekilId();
    if (mod === 'cizgi') {
      if (id === 'kendi') {
        const { egri: e, hatalar } = AI.kendiEgriDerle(kendiE);
        hataGoster('data-ke-hata', hatalar, 'data-ke');
        if (!e) return false;
        egri = e;
      } else {
        const k = AI.egriSekli(id)!.kur(params);
        egri = k.egri;
        ikinci = k.ikinci ?? null;
      }
      if (ters) {
        egri = AI.tersEgri(egri);
        if (ikinci) ikinci = AI.tersEgri(ikinci);
      }
      return true;
    }
    if (id === 'kendi') {
      const { yuzey: y, hatalar } = AI.kendiYuzeyDerle(kendiY);
      hataGoster('data-ky-hata', hatalar, 'data-ky');
      if (!y) return false;
      yuzey = y;
    } else yuzey = AI.yuzeySekli(id)!.kur(params);
    if (ters) yuzey = AI.tersYuzey(yuzey);
    return true;
  }

  // ---------- Hesap ----------
  interface Sonuc {
    tekil?: string;
    /** Katkıların mutlak değerlerinin toplamı: bunun 10⁻⁹'undan küçük sonuç 0 yazılır (sayısal gürültü). */
    olcek?: number;
    // çizgi
    kesin?: AI.Deger;
    kesinIkinci?: AI.Deger;
    dogru?: number; // unut açıkken doğru değer (karşılaştırma için)
    birikim?: AI.Birikim;
    birikim2?: AI.Birikim;
    parcalar?: AI.CizgiParcasi[];
    parcaToplam?: number;
    seri?: { n: number; toplam: number }[];
    potansiyel?: number;
    // akı, Stokes
    yamalar?: AI.Yama[];
    yamaToplam?: number;
    dolasim?: AI.Deger;
    rot?: AI.Deger;
    halkalar?: ReturnType<typeof AI.halkalar>;
    kapaklar?: { id: string; ad: string; deger: number }[];
    sinir?: AI.Egri;
    // diverjans
    hacim?: AI.Deger;
    hacimTekil?: string | null;
    hucreler?: ReturnType<typeof AI.hucreler>;
  }
  let sonuc: Sonuc = {};
  const vektorGerekli = () => mod !== 'cizgi';

  function potansiyelFarki(e: AI.Egri): number | undefined {
    const id = ornekSec?.value ?? '';
    const f = AI.POTANSIYEL[id];
    if (!f) return undefined;
    const d = derle(f, { degiskenler: DEGISKENLER, esler: ALAN_ESLER });
    const deg = (p: V3) => d.hesapla(koordinatDegerleri(p)) as number;
    return deg(AI.egriNokta(e, 1)) - deg(AI.egriNokta(e, 0));
  }

  function hesapla() {
    sonuc = {};
    if (!alan) return;
    if (vektorGerekli() && !alan.F) return;
    const F = alan.F;
    if (mod === 'cizgi' && egri) {
      if (AI.egriTekil(alan, egri) || (ikinci && AI.egriTekil(alan, ikinci))) {
        sonuc.tekil = 'Alan bu eğrinin üstünde bir yerde sonsuz: integral tanımsız. Eğriyi kaydır.';
        return;
      }
      const u = unut && !!alan.f;
      sonuc.kesin = AI.cizgiIntegrali(alan, egri, { unut: u });
      if (u) sonuc.dogru = AI.cizgiIntegrali(alan, egri).deger;
      sonuc.birikim = AI.birikim(alan, egri, 240, { unut: u });
      const p = AI.cizgiParcalari(alan, egri, parcaN, { unut: u });
      sonuc.parcalar = p.parcalar;
      sonuc.parcaToplam = p.toplam;
      sonuc.olcek = egriOlcegi(alan, egri);
      sonuc.seri = AI.cizgiSerisi(alan, egri, 64, { unut: u });
      if (ikinci) {
        sonuc.kesinIkinci = AI.cizgiIntegrali(alan, ikinci);
        sonuc.birikim2 = AI.birikim(alan, ikinci, 240);
      }
      if (F && !egri.kapali) sonuc.potansiyel = potansiyelFarki(egri);
      return;
    }
    if (!yuzey || !F) return;
    if (mod === 'aki') {
      if (AI.yuzeyTekil(alan, yuzey)) {
        sonuc.tekil = 'F bu yüzeyin üstünde bir yerde sonsuz: akı tanımsız. Yüzeyi kaydır ya da büyüt.';
        return;
      }
      sonuc.kesin = AI.aki(alan, yuzey, { unut });
      if (unut) sonuc.dogru = AI.aki(alan, yuzey).deger;
      const y = AI.yamalar(alan, yuzey, yamaN, { unut });
      sonuc.yamalar = y.yamalar;
      sonuc.yamaToplam = y.toplam;
      sonuc.seri = AI.yamaSerisi(alan, yuzey, 24, { unut });
      sonuc.olcek = yuzeyOlcegi(F, yuzey);
      return;
    }
    if (mod === 'stokes') {
      sonuc.sinir = AI.yuzeySiniri(yuzey);
      if (AI.yuzeyTekil(alan, yuzey) || AI.egriTekil(alan, sonuc.sinir)) {
        sonuc.tekil = 'F bu kapağın üstünde bir yerde sonsuz: orada rotasyonel tanımsız, Stokes bu kapakla uygulanamıyor. Kapağı alanın tekil yerinden (eksen, merkez) uzaklaştır.';
        return;
      }
      sonuc.dolasim = AI.cizgiIntegrali(alan, sonuc.sinir);
      sonuc.rot = AI.rotasyonelAkisi(alan, yuzey);
      sonuc.birikim = AI.birikim(alan, sonuc.sinir, 200);
      sonuc.halkalar = AI.halkalar(alan, yuzey, halkaN);
      const y = AI.yamalar(alan, yuzey, yamaN, { rot: true });
      sonuc.yamalar = y.yamalar;
      sonuc.yamaToplam = y.toplam;
      sonuc.seri = AI.yamaSerisi(alan, yuzey, 24, { rot: true });
      sonuc.olcek = Math.max(yuzeyOlcegi((p) => AI.rotasyonel(F, p), yuzey), egriOlcegi(alan, sonuc.sinir));
      if (!kendiMi()) {
        sonuc.kapaklar = AI.MOD_SEKILLERI.stokes.map((id) => {
          let k = AI.yuzeySekli(id)!.kur(params);
          if (ters) k = AI.tersYuzey(k);
          return { id, ad: AI.yuzeySekli(id)!.ad, deger: AI.yuzeyTekil(alan!, k) ? NaN : AI.rotasyonelAkisi(alan!, k).deger };
        });
      }
      return;
    }
    // diverjans
    if (AI.yuzeyTekil(alan, yuzey)) {
      sonuc.tekil = 'F bu yüzeyin üstünde bir yerde sonsuz: akı tanımsız. Yüzeyi kaydır ya da büyüt.';
      return;
    }
    const isaret = ters ? -1 : 1;
    sonuc.kesin = AI.aki(alan, yuzey);
    sonuc.olcek = yuzeyOlcegi(F, yuzey);
    const g = yuzey.govde!;
    sonuc.hacimTekil = AI.govdeTekil(alan, g);
    if (!sonuc.hacimTekil) {
      const h = AI.hacimIntegrali(alan, g);
      sonuc.hacim = { deger: isaret * h.deger, yaklasik: h.yaklasik };
    }
    if (!sonuc.hacimTekil) {
      const hk = AI.hucreler(alan, g, hucreN);
      sonuc.hucreler = { ...hk, toplam: isaret * hk.toplam, hucreler: hk.hucreler.map((c) => ({ ...c, aki: isaret * c.aki })) };
    }
  }

  // ---------- Panel ----------
  const ol = () => Math.max(sonuc.olcek ?? 0, Math.abs(sonuc.kesin?.deger ?? 0), Math.abs(sonuc.dolasim?.deger ?? 0), 1e-12);
  /** ∫ |F| |dr| (skalerde ∫ |f| ds), kaba: gürültü eşiği için. */
  function egriOlcegi(a: Alan, e: AI.Egri): number {
    let t = 0;
    let onceki = AI.egriNokta(e, 0);
    for (let i = 1; i <= 64; i++) {
      const p = AI.egriNokta(e, i / 64);
      const orta = AI.egriNokta(e, (i - 0.5) / 64);
      const d = boy([p[0] - onceki[0], p[1] - onceki[1], p[2] - onceki[2]]);
      const v = a.F ? boy(a.F(orta)) : Math.abs(a.f!(orta));
      if (Number.isFinite(v * d)) t += v * d;
      onceki = p;
    }
    return t;
  }
  /** ∬ |G| dA, kaba. */
  function yuzeyOlcegi(G: (p: V3) => V3, y: AI.Yuzey): number {
    let t = 0;
    const n = 12;
    for (const par of y.parcalar) {
      const du = (par.u[1] - par.u[0]) / n;
      const dv = (par.v[1] - par.v[0]) / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const u = par.u[0] + (i + 0.5) * du;
          const v = par.v[0] + (j + 0.5) * dv;
          const x = boy(G(par.r(u, v))) * boy(AI.yuzeyNormali(par, u, v)) * Math.abs(du * dv);
          if (Number.isFinite(x)) t += x;
        }
    }
    return t;
  }
  const yaklasikNot = (d?: AI.Deger) => (d?.yaklasik ? '\\;\\text{(yaklaşık)}' : '');

  function farkSatiri(a: number, b: number): string {
    const f = a - b;
    const olc = Math.max(ol(), Math.abs(a), Math.abs(b));
    const esit = Math.abs(f) <= 1e-6 * Math.max(1, olc);
    return `<div class="satir esit">${tex(`\\text{fark} = ${sayi(f, olc, 2)}`)}${esit ? ' · iki sayı eşit' : ''}</div>`;
  }

  function panelYaz() {
    hudBosalt();
    ekEl.innerHTML = '';
    aciklamaEl.textContent = '';
    sonucNot.textContent = '';
    birikimGrafik.hidden = true;
    seriGrafik.hidden = true;
    unutD.hidden = true;
    sahneNot.hidden = true;
    sonucBaslik.textContent = { cizgi: 'ÇİZGİ İNTEGRALİ', aki: 'AKI', stokes: 'STOKES TEOREMİ', diverjans: 'DİVERJANS TEOREMİ' }[mod];
    if (!alan) {
      sonucEl.innerHTML = '<div class="uyari">Alanda yazım hatası var; kutunun altında yeri gösteriliyor.</div>';
      return;
    }
    if (vektorGerekli() && !alan.F) {
      sonucEl.innerHTML = '<div class="uyari">Bu mod bir vektör alanı istiyor. Alan kutusunda "Vektör F"ye geç ya da yukarıdan bir vektör alanı seç.</div>';
      sahneNot.textContent = 'Skaler alanın akısı yok: vektör alanı seç.';
      sahneNot.hidden = false;
      return;
    }
    if (!egri && !yuzey) {
      sonucEl.innerHTML = '<div class="uyari">Şeklin ifadelerinde hata var; kutunun altında yeri gösteriliyor.</div>';
      return;
    }
    if (sonuc.tekil) {
      sonucEl.innerHTML = `<div class="uyari">${sonuc.tekil}</div>`;
      sahneNot.textContent = sonuc.tekil;
      sahneNot.hidden = false;
      return;
    }
    const o = ol();
    let h = '';
    if (mod === 'cizgi') {
      const kapali = egri!.kapali;
      const ii = kapali ? '\\oint' : '\\int';
      if (alan.F) {
        h += satir(`${ii}_{C}\\vec F\\cdot d\\vec r = ${sayi(sonuc.kesin!.deger, o)}${yaklasikNot(sonuc.kesin)}`);
        h += satir(`\\text{${parcaN} parçayla: } \\textstyle\\sum \\vec F(\\text{orta})\\cdot\\Delta\\vec r = ${sayi(sonuc.parcaToplam!, o, 5)}`);
        h += satir(`\\text{boncuğa kadar} = ${sayi(AI.birikimde(sonuc.birikim!, boncukU), o, 5)}`);
        if (sonuc.kesinIkinci) {
          const a = sonuc.kesin!.deger;
          const b = sonuc.kesinIkinci.deger;
          h += satir(`\\int_{C_2}\\vec F\\cdot d\\vec r = ${sayi(b, o)}`);
          h += satir(`\\int_{C_1} - \\int_{C_2} = \\oint \\vec F\\cdot d\\vec r = ${sayi(a - b, Math.max(Math.abs(a), Math.abs(b), 1))}`);
        }
        if (sonuc.potansiyel !== undefined) {
          h += satir(`f(B) - f(A) = ${sayi(sonuc.potansiyel, o)}`);
          h += farkSatiri(sonuc.kesin!.deger, sonuc.potansiyel);
        }
        sonucNot.textContent = kapali ? 'kapalı eğri: dolaşım' : 'iş';
        aciklamaEl.textContent = sonuc.kesinIkinci
          ? `${ornekSec?.value && AI.POTANSIYEL[ornekSec.value] ? 'Bu alan bir gradyan (F = ∇f): iki yolun sonucu aynı, ikisi de f(B) − f(A).' : 'İki yolun farkı, iki yolun oluşturduğu kapalı döngüdeki dolaşım. Gradyan alanında (ör. "Gradyan alanı ∇(xyz)") bu fark 0.'}`
          : 'Eğri, F\'nin teğet bileşenine göre boyalı: eğri yönünde iten yer sıcak, karşı yönde iten yer soğuk renk. Boncuk ilerledikçe biriken değer alttaki grafikte.';
      } else {
        const fds = unut ? 'f\\,dt' : 'f\\,ds';
        h += satir(`${ii}_{C}${fds} = ${sayi(sonuc.kesin!.deger, o)}${yaklasikNot(sonuc.kesin)}`);
        if (unut) h += `<div class="satir uyari">${tex(`\\text{doğrusu } ${ii}_C f\\,ds = ${sayi(sonuc.dogru!, o)}`)}</div>`;
        h += satir(`\\text{${parcaN} parçayla} = ${sayi(sonuc.parcaToplam!, o, 5)}`);
        h += satir(`\\text{boncuğa kadar} = ${sayi(AI.birikimde(sonuc.birikim!, boncukU), o, 5)}`);
        unutD.hidden = false;
        unutD.textContent = unut ? "|r′(t)|'yi geri koy" : "|r′(t)|'yi unut";
        aciklamaEl.textContent = unut
          ? "Parçanın boyu |r′(t)| Δt yerine sadece Δt sayılıyor: sonuç eğrinin nasıl parametrelendiğine bağlı hale geliyor, yanlış. |r′(t)| v0.6'daki Jakobiyenin eğri hali."
          : 'Skaler alanın eğri üstündeki toplamı: her parçada f çarpı parçanın boyu ds = |r′(t)| dt. f = 1 yazarsan eğrinin boyunu verir.';
      }
      seriGrafik.hidden = false;
      birikimGrafik.hidden = false;
    } else if (mod === 'aki') {
      const kapali = yuzey!.kapali;
      const ii = kapali ? '\\oiint' : '\\iint';
      const dA = unut ? 'du\\,dv' : 'dA';
      h += satir(`${ii}_{S}\\vec F\\cdot\\hat n\\,${dA} = ${sayi(sonuc.kesin!.deger, o)}${yaklasikNot(sonuc.kesin)}`);
      if (unut) h += `<div class="satir uyari">${tex(`\\text{doğrusu } ${ii}_S \\vec F\\cdot\\hat n\\,dA = ${sayi(sonuc.dogru!, o)}`)}</div>`;
      const adet = yuzey!.parcalar.length;
      h += satir(`${yamaN}\\times${yamaN}${adet > 1 ? `\\times ${adet}` : ''}\\text{ yamayla} = ${sayi(sonuc.yamaToplam!, o, 5)}`);
      unutD.hidden = false;
      unutD.textContent = unut ? 'Yüzey elemanını geri koy' : 'Yüzey elemanını unut';
      aciklamaEl.textContent = unut
        ? '|∂r/∂u × ∂r/∂v| çarpanı kapalı: her yama aynı büyüklükte (Δu Δv) sayılıyor. Kürede kutuplardaki küçücük yamalar ekvatordakilerle aynı ağırlığı alıyor, sonuç yanlış.'
        : 'Her yama F · n̂ işaretine göre boyalı: dışa (normal yönünde) akan yer sıcak, içe akan yer soğuk. Bir yamaya tıkla: kenarları ve alanı aşağıda.';
      seriGrafik.hidden = false;
      if (seciliYama !== null && sonuc.yamalar?.[seciliYama]) {
        const y = sonuc.yamalar[seciliYama];
        ekEl.innerHTML =
          `<div class="satir">${tex(`\\text{seçili yama: } |\\partial_u\\vec r|\\,\\Delta u = ${sayi(y.kenarU, 1, 4)},\\quad |\\partial_v\\vec r|\\,\\Delta v = ${sayi(y.kenarV, 1, 4)}`)}</div>` +
          `<div class="satir">${tex(`\\Delta A = |\\partial_u\\vec r\\times\\partial_v\\vec r|\\,\\Delta u\\,\\Delta v = ${sayi(y.alan, 1, 4)},\\quad \\text{katkı} = ${sayi(y.katki, o, 4)}`)}</div>`;
      }
    } else if (mod === 'stokes') {
      const a = sonuc.dolasim!.deger;
      const b = sonuc.rot!.deger;
      h += satir(`\\oint_{\\partial S}\\vec F\\cdot d\\vec r = ${sayi(a, o)}`);
      h += satir(`\\iint_{S}(\\nabla\\times\\vec F)\\cdot\\hat n\\,dA = ${sayi(b, o)}${yaklasikNot(sonuc.rot)}`);
      h += farkSatiri(a, b);
      const hk = sonuc.halkalar!;
      h += satir(`\\textstyle\\sum \\text{ ${halkaN}}\\times${halkaN}\\text{ halkanın dolaşımı} = ${sayi(hk.toplam, o)}`);
      h += satir(`${yamaN}\\times${yamaN}\\text{ yamayla: } \\textstyle\\sum(\\nabla\\times\\vec F)\\cdot\\Delta\\vec S = ${sayi(sonuc.yamaToplam!, o, 5)}`);
      sonucNot.textContent = 'sınırdaki dolaşım = yüzeyden geçen rotasyonel akısı';
      aciklamaEl.textContent =
        'Küçük halkalarda iç kenarlar iki komşu halka tarafından ters yönde dolaşılıyor, katkıları birbirini götürüyor; geriye sadece dış kenar kalıyor. ' +
        (hk.halkalar.length > 1 ? `En büyük iç kenar katkısı ${sayiDuz(hk.icKenarEnBuyuk, o)}, iki kez ters işaretle sayılıyor.` : '');
      if (sonuc.kapaklar) {
        ekEl.innerHTML =
          '<table><thead><tr><th>Kapak (aynı sınır)</th><th>rotasyonel akısı</th></tr></thead><tbody>' +
          sonuc.kapaklar
            .map((k) => `<tr class="${k.id === sekilId() ? 'secili' : ''}"><td>${k.ad}</td><td>${tex(Number.isFinite(k.deger) ? sayi(k.deger, o) : '\\text{tanımsız}')}</td></tr>`)
            .join('') +
          '</tbody></table><small class="soluk">Yüzey değişiyor, akı değişmiyor: hepsi sınırdaki dolaşıma eşit. "Kapak değiştir" ile sahnede de gör.</small>';
      }
      seriGrafik.hidden = false;
    } else {
      const a = sonuc.kesin!.deger;
      h += satir(`\\oiint_{S}\\vec F\\cdot\\hat n\\,dA = ${sayi(a, o)}${yaklasikNot(sonuc.kesin)}`);
      if (sonuc.hacimTekil) {
        h += `<div class="satir uyari">${tex(`\\iiint_V \\nabla\\cdot\\vec F\\,dV`)} : ∇·F ${sonuc.hacimTekil} tanımsız (sonsuz), hacim integrali sayısal alınamıyor.</div>`;
        aciklamaEl.textContent =
          ornekSec?.value === 'nokta-yuk'
            ? 'Nokta yük: içeride her yerde ∇·F = 0, ama orijinde alan sonsuz. Orijin içerdeyse akı 4π, dışardaysa 0; yüzeyin şekli ve büyüklüğü fark etmiyor. Bütün akı orijindeki tek noktadan çıkıyor (Gauss yasası). Neden böyle: ders sayfasında.'
            : 'Diverjans teoremi alanın hacmin her yerinde düzgün (türevlenebilir) olmasını istiyor. Tekil yeri hacmin dışında bırak.';
      } else if (sonuc.hacim) {
        const b = sonuc.hacim.deger;
        h += satir(`\\iiint_{V}\\nabla\\cdot\\vec F\\,dV = ${sayi(b, o)}${yaklasikNot(sonuc.hacim)}`);
        h += farkSatiri(a, b);
        const hk = sonuc.hucreler!;
        h += satir(`${hucreN}^3\\text{ kutudan çıkan akıların toplamı} = ${sayi(hk.toplam, o)}`);
        aciklamaEl.textContent =
          'Yüzey F · n̂ işaretine göre boyalı (dışa akan sıcak, içe akan soğuk), içerideki noktalar diverjansa göre (kaynak sıcak, kuyu soğuk). ' +
          (hk.hucreler.length > 1 ? `Küçük kutularda ortak yüzden çıkan akı bir kutuda +, komşusunda − sayılıyor (en büyüğü ${sayiDuz(hk.icYuzEnBuyuk, o)}); toplamda sadece dış yüzler kalıyor.` : '');
      }
      sonucNot.textContent = ters ? 'normal içe dönük: işaretler ters' : 'dışa akı = içerideki kaynakların toplamı';
    }
    // HUD: modun ana sayısı ve parçalı toplamı
    if (mod === 'cizgi' && sonuc.kesin && sonuc.parcaToplam !== undefined) hudDoldur('Çizgi integrali', ['∫ değeri', `${parcaN} parça`], sonuc.kesin.deger, sonuc.parcaToplam);
    else if (mod === 'aki' && sonuc.kesin && sonuc.yamaToplam !== undefined) hudDoldur('Akı', ['∯ değeri', `${yamaN}×${yamaN} yama`], sonuc.kesin.deger, sonuc.yamaToplam);
    else if (mod === 'stokes' && sonuc.dolasim && sonuc.rot) hudDoldur('Stokes', ['∮ F·dr', '∬ rot F·n dA'], sonuc.dolasim.deger, sonuc.rot.deger);
    else if (mod === 'diverjans' && sonuc.kesin && sonuc.hacim) hudDoldur('Diverjans', ['∯ F·n dA', '∭ ∇·F dV'], sonuc.kesin.deger, sonuc.hacim.deger);
    sonucEl.innerHTML = h;
  }

  // ---------- Grafikler ----------
  function birikimCiz() {
    const c = birikimGrafik;
    if (c.hidden || !sonuc.birikim) return;
    const x = c.getContext('2d');
    if (!x || !c.clientWidth) return;
    const [w, hh] = tuvalHazirla(c, x);
    const b1 = sonuc.birikim;
    const b2 = sonuc.birikim2;
    const ys = [0, ...b1.toplam, ...(b2?.toplam ?? [])].filter(Number.isFinite);
    let lo = Math.min(...ys);
    let hi = Math.max(...ys);
    const pay = Math.max((hi - lo) * 0.12, 1e-3);
    lo -= pay;
    hi += pay;
    const e = new Eksen({ x: [0, 1], y: [lo, hi], bosluk: [16, 8, 20, 46] }).boyut(w, hh);
    e.ciz(x, R, { xAd: 'eğri boyunca' });
    const cizgiCiz = (b: AI.Birikim, renk: string) => {
      x.strokeStyle = renk;
      x.lineWidth = 1.8;
      x.beginPath();
      b.u.forEach((u, i) => (i ? x.lineTo(e.px(u), e.py(b.toplam[i])) : x.moveTo(e.px(u), e.py(b.toplam[i]))));
      x.stroke();
      e.nokta(x, boncukU, AI.birikimde(b, boncukU), renk, 3.5);
    };
    if (b2) cizgiCiz(b2, R.vurgu2);
    cizgiCiz(b1, R.sicak);
    x.strokeStyle = R.metin;
    x.globalAlpha = 0.45;
    x.beginPath();
    x.moveTo(e.px(boncukU), e.ust);
    x.lineTo(e.px(boncukU), e.alt);
    x.stroke();
    x.globalAlpha = 1;
    x.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    x.textAlign = 'left';
    x.fillStyle = R.sicak;
    const ad1 = b2 ? 'C₁ biriken' : 'biriken integral';
    x.fillText(ad1, e.sol + 4, 11);
    if (b2) {
      x.fillStyle = R.vurgu2;
      x.fillText('C₂', e.sol + 10 + x.measureText(ad1).width, 11);
    }
  }

  function seriCiz() {
    const c = seriGrafik;
    if (c.hidden || !sonuc.seri) return;
    const x = c.getContext('2d');
    if (!x || !c.clientWidth) return;
    const [w, hh] = tuvalHazirla(c, x);
    const hedef = mod === 'stokes' ? sonuc.rot!.deger : sonuc.kesin!.deger;
    const n = mod === 'cizgi' ? parcaN : yamaN;
    const seri = sonuc.seri.filter((o) => Number.isFinite(o.toplam));
    const ys = [...seri.map((o) => o.toplam), hedef];
    let lo = Math.min(...ys);
    let hi = Math.max(...ys);
    const pay = Math.max((hi - lo) * 0.15, Math.abs(hedef) * 0.02, 1e-3);
    lo -= pay;
    hi += pay;
    const e = new Eksen({ x: [0, 1.02], y: [lo, hi], bosluk: [16, 8, 20, 46] }).boyut(w, hh);
    e.ciz(x, R, { xAd: mod === 'cizgi' ? '1 / parça sayısı' : '1 / yama sayısı' });
    x.save();
    x.setLineDash([5, 4]);
    x.strokeStyle = R.vurgu2;
    x.lineWidth = 1.5;
    x.beginPath();
    x.moveTo(e.sol, e.py(hedef));
    x.lineTo(e.sag, e.py(hedef));
    x.stroke();
    x.restore();
    x.strokeStyle = R.sicak;
    x.lineWidth = 1.8;
    x.beginPath();
    [...seri].sort((a, b) => b.n - a.n).forEach((o, i) => (i ? x.lineTo(e.px(1 / o.n), e.py(o.toplam)) : x.moveTo(e.px(1 / o.n), e.py(o.toplam))));
    x.stroke();
    for (const o of seri) e.nokta(x, 1 / o.n, o.toplam, R.sicak, 2.2);
    x.strokeStyle = R.metin;
    x.globalAlpha = 0.5;
    x.beginPath();
    x.moveTo(e.px(1 / n), e.ust);
    x.lineTo(e.px(1 / n), e.alt);
    x.stroke();
    x.globalAlpha = 1;
    x.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    x.textAlign = 'left';
    x.fillStyle = R.sicak;
    const ad = mod === 'cizgi' ? 'parça toplamı' : 'yama toplamı';
    x.fillText(ad, e.sol + 4, 11);
    x.fillStyle = R.vurgu2;
    x.fillText('kesin', e.sol + 10 + x.measureText(ad).width, 11);
  }

  // ---------- Çizim ----------
  function alanOkCiz() {
    alanOklari.nesne.count = 0;
    if (!s || !acik.has('ok') || !alan?.F) return;
    const n = 7;
    const A = L * 0.88;
    const ar = (2 * A) / (n - 1);
    const merkez: number[] = [];
    const yon: number[] = [];
    const renk: number[] = [];
    const cc = new THREE.Color();
    for (let k = 0; k < n; k++)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const p: V3 = [-A + i * ar, -A + j * ar, -A + k * ar];
          const v = alan.F(p);
          const b = boy(v);
          if (!sonluV(v) || b > 1e9 || b < 1e-12) continue;
          const t = Math.log1p(b / tipik) / Math.log1p(4);
          const l = Math.min(1, t) * ar * 0.55;
          merkez.push(...p);
          yon.push(...v.map((x) => (x / b) * l));
          cc.copy(RENK.zemin).lerp(RENK.soluk, 0.35 + 0.4 * Math.min(1, t));
          renk.push(cc.r, cc.g, cc.b);
        }
    alanOklari.guncelle(merkez, yon, renk, merkez.length / 3, 0.01);
  }

  /** Eğriyi teğet bileşene göre boyalı tüp olarak çizer. */
  function egriTupu(e: AI.Egri, b: AI.Birikim, kalinlik: number): THREE.Mesh {
    const enb = Math.max(1e-12, ...b.yogunluk.filter(Number.isFinite).map(Math.abs));
    const noktalar = b.u.map((u) => v3(AI.egriNokta(e, u)));
    const renkler = b.yogunluk.map((y) => isaretRengi(y / enb));
    return renkliTup(noktalar, renkler, kalinlik);
  }

  function egriYonOklari(egriler: AI.Egri[]) {
    const merkez: number[] = [];
    const yon: number[] = [];
    const renk: number[] = [];
    for (const e of egriler)
      for (let k = 0; k < 6; k++) {
        const u = (k + 0.5) / 6;
        const p = AI.egriNokta(e, u);
        const t = AI.egriTegeti(e, u);
        merkez.push(...p);
        yon.push(...t.map((x) => x * 0.3));
        renk.push(RENK.metin.r, RENK.metin.g, RENK.metin.b);
      }
    yonOklari.guncelle(merkez, yon, renk, merkez.length / 3, 0.022);
  }

  /** Yüzey: her yama ortasındaki değere göre (yamalar açık) ya da noktadan noktaya boyalı. */
  function yuzeyCiz(y: AI.Yuzey, deger: (p: V3, nHat: V3) => number, opaklik: number, yamaGoster: boolean) {
    const n = yamaGoster ? (mod === 'stokes' || mod === 'aki' ? yamaN : 1) : 1;
    const alt = Math.max(1, Math.ceil(30 / n));
    const konum: number[] = [];
    const renk: number[] = [];
    const ucgen: number[] = [];
    const kenar: number[] = [];
    const deg: number[] = [];
    // Önce değerleri topla (renk ölçeği için)
    type Kose = { p: V3; d: number };
    const parcalar: Kose[][][] = [];
    y.parcalar.forEach((par) => {
      const N = n * alt;
      const izg: Kose[][] = [];
      for (let i = 0; i <= N; i++) {
        izg.push([]);
        for (let j = 0; j <= N; j++) {
          const u = par.u[0] + ((par.u[1] - par.u[0]) * i) / N;
          const v = par.v[0] + ((par.v[1] - par.v[0]) * j) / N;
          const p = par.r(u, v);
          // Kenarda normal sıfır olabilir (kutup): biraz içeriden al
          const uu = par.u[0] + ((par.u[1] - par.u[0]) * kis(i, 0.02, N - 0.02)) / N;
          const vv = par.v[0] + ((par.v[1] - par.v[0]) * kis(j, 0.02, N - 0.02)) / N;
          const Nv = AI.yuzeyNormali(par, uu, vv);
          const L2 = boy(Nv);
          const d = L2 > 1e-14 ? deger(p, Nv.map((x) => x / L2) as V3) : NaN;
          izg[i].push({ p, d });
          if (Number.isFinite(d)) deg.push(Math.abs(d));
        }
      }
      parcalar.push(izg);
    });
    deg.sort((a, b) => a - b);
    const olcek = deg.length ? deg[Math.floor(0.95 * (deg.length - 1))] || 1 : 1;
    const cc = new THREE.Color();
    let yamaNo = 0;
    parcalar.forEach((izg) => {
      for (let pi = 0; pi < n; pi++)
        for (let pj = 0; pj < n; pj++) {
          // Yama ortasının değeri (yamalar açıkken tek renk)
          const orta = izg[pi * alt + Math.floor(alt / 2)][pj * alt + Math.floor(alt / 2)];
          for (let a = 0; a < alt; a++)
            for (let b = 0; b < alt; b++) {
              const i = pi * alt + a;
              const j = pj * alt + b;
              const k4 = [izg[i][j], izg[i + 1][j], izg[i + 1][j + 1], izg[i][j + 1]];
              for (const idx of [0, 1, 2, 0, 2, 3]) {
                const k = k4[idx];
                konum.push(...k.p);
                isaretRengi((n > 1 ? orta.d : k.d) / olcek, cc);
                renk.push(cc.r, cc.g, cc.b);
              }
              ucgen.push(yamaNo, yamaNo);
            }
          yamaNo++;
          if (n > 1) {
            // Yama kenarları
            const ekle = (i0: number, j0: number, i1: number, j1: number) => kenar.push(...izg[i0][j0].p, ...izg[i1][j1].p);
            for (let a = 0; a < alt; a++) {
              ekle(pi * alt + a, pj * alt, pi * alt + a + 1, pj * alt);
              ekle(pi * alt, pj * alt + a, pi * alt, pj * alt + a + 1);
              if (pi === n - 1) ekle(n * alt, pj * alt + a, n * alt, pj * alt + a + 1);
              if (pj === n - 1) ekle(pi * alt + a, n * alt, pi * alt + a + 1, n * alt);
            }
          }
        }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(konum, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(renk, 3));
    g.computeVertexNormals();
    yuzeyMesh = new THREE.Mesh(
      g,
      new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: opaklik, side: THREE.DoubleSide, depthWrite: false, emissive: '#ffffff', emissiveIntensity: 0.12 }),
    );
    ucgenYama = Int32Array.from(ucgen);
    sekilGrup.add(yuzeyMesh);
    if (kenar.length) sekilGrup.add(cizgiParcalari(kenar, R.metin, 0.35));
  }

  function normalCiz(y: AI.Yuzey) {
    normalOklari.nesne.count = 0;
    if (!acik.has('normal')) return;
    const merkez: number[] = [];
    const yon: number[] = [];
    const renk: number[] = [];
    const n = y.parcalar.length > 1 ? 4 : Math.min(10, Math.max(4, mod === 'diverjans' ? 6 : yamaN));
    for (const par of y.parcalar)
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const u = par.u[0] + ((par.u[1] - par.u[0]) * (i + 0.5)) / n;
          const v = par.v[0] + ((par.v[1] - par.v[0]) * (j + 0.5)) / n;
          const N = AI.yuzeyNormali(par, u, v);
          const b = boy(N);
          if (!(b > 1e-12)) continue;
          merkez.push(...par.r(u, v));
          yon.push(...N.map((x) => (x / b) * 0.32));
          renk.push(RENK.vurgu.r, RENK.vurgu.g, RENK.vurgu.b);
        }
    // Oklar yüzeyin üstünde başlasın: merkezi okun yarısı kadar dışarı kaydır
    for (let k = 0; k < merkez.length; k++) merkez[k] += yon[k] / 2;
    normalOklari.guncelle(merkez, yon, renk, merkez.length / 3, 0.011);
  }

  function halkaCiz(y: AI.Yuzey) {
    halkaOklari.nesne.count = 0;
    const hk = sonuc.halkalar;
    if (!acik.has('halka') || !hk) return;
    const enb = Math.max(1e-12, ...hk.halkalar.map((h) => Math.abs(h.dolasim)).filter(Number.isFinite));
    const kenar: number[] = [];
    const renkler: number[] = [];
    const merkez: number[] = [];
    const yon: number[] = [];
    const okRenk: number[] = [];
    const cc = new THREE.Color();
    const kuc = 0.78;
    for (const h of hk.halkalar) {
      const par = y.parcalar[h.parca];
      const uc = (h.u[0] + h.u[1]) / 2;
      const vc = (h.v[0] + h.v[1]) / 2;
      const nokt = (u: number, v: number) => par.r(uc + kuc * (u - uc), vc + kuc * (v - vc));
      const yol: [number, number][] = [];
      const m = 8;
      for (let i = 0; i < m; i++) yol.push([h.u[0] + ((h.u[1] - h.u[0]) * i) / m, h.v[0]]);
      for (let i = 0; i < m; i++) yol.push([h.u[1], h.v[0] + ((h.v[1] - h.v[0]) * i) / m]);
      for (let i = 0; i < m; i++) yol.push([h.u[1] - ((h.u[1] - h.u[0]) * i) / m, h.v[1]]);
      for (let i = 0; i < m; i++) yol.push([h.u[0], h.v[1] - ((h.v[1] - h.v[0]) * i) / m]);
      isaretRengi(h.dolasim / enb, cc);
      for (let i = 0; i < yol.length; i++) {
        const a = nokt(...yol[i]);
        const b = nokt(...yol[(i + 1) % yol.length]);
        kenar.push(...a, ...b);
        renkler.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b);
      }
      // Yön oku: alt kenarın ortasında, u yönünde (halka normalle sağ el yönünde dolaşılıyor)
      const a = nokt(uc - 0.12 * (h.u[1] - h.u[0]), h.v[0]);
      const b = nokt(uc + 0.12 * (h.u[1] - h.u[0]), h.v[0]);
      const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const bd = boy(d);
      if (bd > 1e-9) {
        merkez.push(...a.map((x, i) => (x + b[i]) / 2));
        const l = Math.min(0.22, bd * 2.5);
        yon.push(...d.map((x) => (x / bd) * l));
        okRenk.push(cc.r, cc.g, cc.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(kenar, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(renkler, 3));
    sekilGrup.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 })));
    halkaOklari.guncelle(merkez, yon, okRenk, merkez.length / 3, 0.014);
  }

  function diverjansCiz(y: AI.Yuzey) {
    const g = y.govde!;
    if (acik.has('div') && alan?.F) {
      const F = alan.F;
      // Gövdeyi saran kutuda düzgün ızgara, içeride kalan noktalar (eğri koordinat ızgarası merkezde yığılırdı)
      const alt: V3 = [Infinity, Infinity, Infinity];
      const ust: V3 = [-Infinity, -Infinity, -Infinity];
      for (let a = 0; a <= 6; a++)
        for (let b = 0; b <= 6; b++)
          for (let c = 0; c <= 6; c++) {
            const p = g.x([a, b, c].map((x, i) => g.sinir[i][0] + ((g.sinir[i][1] - g.sinir[i][0]) * x) / 6));
            for (let i = 0; i < 3; i++) {
              alt[i] = Math.min(alt[i], p[i]);
              ust[i] = Math.max(ust[i], p[i]);
            }
          }
      const adim = Math.max(ust[0] - alt[0], ust[1] - alt[1], ust[2] - alt[2]) / 11;
      const konum: number[] = [];
      const degerler: number[] = [];
      for (let x = alt[0] + adim / 2; x < ust[0]; x += adim)
        for (let y = alt[1] + adim / 2; y < ust[1]; y += adim)
          for (let z = alt[2] + adim / 2; z < ust[2]; z += adim) {
            const p: V3 = [x, y, z];
            if (!g.icerir(p)) continue;
            const d = AI.diverjans(F, p);
            if (!Number.isFinite(d) || Math.abs(d) > 1e9) continue;
            konum.push(...p);
            degerler.push(d);
          }
      const enb = Math.max(1e-12, ...degerler.map(Math.abs));
      const renk: number[] = [];
      const cc = new THREE.Color();
      for (const d of degerler) {
        isaretRengi(enb < 1e-9 ? 0 : d / enb, cc);
        renk.push(cc.r, cc.g, cc.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(konum, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(renk, 3));
      sekilGrup.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })));
    }
    const hk = sonuc.hucreler;
    if (acik.has('hucre') && hk) {
      const enb = Math.max(1e-12, ...hk.hucreler.map((h) => Math.abs(h.aki)).filter(Number.isFinite));
      const kenar: number[] = [];
      const renk: number[] = [];
      const cc = new THREE.Color();
      const kuc = 0.86;
      const m = 6;
      for (const h of hk.hucreler) {
        isaretRengi(h.aki / enb, cc);
        const orta = h.alt.map((a, i) => (a + h.ust[i]) / 2);
        const q = (t: number[]) => g.x(t.map((x, i) => orta[i] + kuc * (x - orta[i])));
        // 12 kenar: her eksen yönünde 4 kenar
        for (let ax = 0; ax < 3; ax++) {
          const b1 = (ax + 1) % 3;
          const b2 = (ax + 2) % 3;
          for (const s1 of [h.alt[b1], h.ust[b1]])
            for (const s2 of [h.alt[b2], h.ust[b2]])
              for (let k = 0; k < m; k++) {
                const t0 = [0, 0, 0];
                const t1 = [0, 0, 0];
                t0[b1] = t1[b1] = s1;
                t0[b2] = t1[b2] = s2;
                t0[ax] = h.alt[ax] + ((h.ust[ax] - h.alt[ax]) * k) / m;
                t1[ax] = h.alt[ax] + ((h.ust[ax] - h.alt[ax]) * (k + 1)) / m;
                const a = q(t0);
                const b = q(t1);
                if (boy([a[0] - b[0], a[1] - b[1], a[2] - b[2]]) < 1e-9) continue;
                kenar.push(...a, ...b);
                renk.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b);
              }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(kenar, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(renk, 3));
      sekilGrup.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 })));
    }
  }

  function secimCiz() {
    temizle(secimGrup);
    if (!s || seciliYama === null || !sonuc.yamalar?.[seciliYama] || !yuzey) return;
    const y = sonuc.yamalar[seciliYama];
    const par = yuzey.parcalar[y.parca];
    const yol: THREE.Vector3[] = [];
    const m = 10;
    const [u0, u1] = y.u;
    const [w0, w1] = y.v;
    for (let i = 0; i <= m; i++) yol.push(v3(par.r(u0 + ((u1 - u0) * i) / m, w0)));
    for (let i = 1; i <= m; i++) yol.push(v3(par.r(u1, w0 + ((w1 - w0) * i) / m)));
    for (let i = 1; i <= m; i++) yol.push(v3(par.r(u1 - ((u1 - u0) * i) / m, w1)));
    for (let i = 1; i <= m; i++) yol.push(v3(par.r(u0, w1 - ((w1 - w0) * i) / m)));
    const g = new THREE.BufferGeometry().setFromPoints(yol);
    secimGrup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: R.vurgu })));
    const Nb = boy(y.N);
    const dis = Nb > 1e-12 ? y.N.map((x) => (x / Nb) * 0.18) : [0, 0, 0];
    secimGrup.add(etiket(`\\Delta A = ${sayi(y.alan, 1, 3)}`, [y.merkez[0] + dis[0], y.merkez[1] + dis[1], y.merkez[2] + dis[2]], { renk: R.vurgu, boyut: 0.8 }));
  }

  function boncukCiz() {
    boncuk.visible = boncuk2.visible = false;
    if (mod !== 'cizgi' || !egri || !sonuc.kesin) return;
    boncuk.visible = true;
    boncuk.position.copy(v3(AI.egriNokta(egri, boncukU)));
    if (ikinci) {
      boncuk2.visible = true;
      boncuk2.position.copy(v3(AI.egriNokta(ikinci, boncukU)));
    }
  }

  function tegetCiz() {
    tegetOklari.nesne.count = 0;
    fOklari.nesne.count = 0;
    if (mod !== 'cizgi' || !acik.has('teget') || !egri || !alan || sonuc.tekil) return;
    const n = 24;
    const mT: number[] = [];
    const yT: number[] = [];
    const rT: number[] = [];
    const mF: number[] = [];
    const yF: number[] = [];
    const rF: number[] = [];
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      const p = AI.egriNokta(egri, u);
      const t = AI.egriTegeti(egri, u);
      mT.push(...p.map((x, i) => x + t[i] * 0.2));
      yT.push(...t.map((x) => x * 0.4));
      rT.push(RENK.vurgu.r, RENK.vurgu.g, RENK.vurgu.b);
      if (alan.F) {
        const v = alan.F(p);
        const b = boy(v);
        if (!sonluV(v) || b < 1e-12) continue;
        const l = Math.min(1, Math.log1p(b / tipik) / Math.log1p(4)) * 0.6;
        mF.push(...p.map((x, i) => x + (v[i] / b) * l * 0.5));
        yF.push(...v.map((x) => (x / b) * l));
        rF.push(RENK.vurgu2.r, RENK.vurgu2.g, RENK.vurgu2.b);
      }
    }
    tegetOklari.guncelle(mT, yT, rT, mT.length / 3, 0.012);
    fOklari.guncelle(mF, yF, rF, mF.length / 3, 0.012);
  }

  function ciz() {
    if (!s) return;
    temizle(sekilGrup);
    temizle(etiketGrup);
    yuzeyMesh = null;
    ucgenYama = new Int32Array(0);
    yonOklari.nesne.count = 0;
    normalOklari.nesne.count = 0;
    halkaOklari.nesne.count = 0;
    alanOkCiz();
    if (mod === 'cizgi' && egri) {
      if (sonuc.birikim) {
        sekilGrup.add(egriTupu(egri, sonuc.birikim, 0.04));
        if (ikinci && sonuc.birikim2) sekilGrup.add(egriTupu(ikinci, sonuc.birikim2, 0.032));
        egriYonOklari(ikinci ? [egri, ikinci] : [egri]);
        if (ikinci) {
          etiketGrup.add(etiket('C_1', AI.egriNokta(egri, 0.5).map((x, i) => x + (i === 2 ? 0.25 : 0)) as V3, { renk: R.sicak, boyut: 0.85 }));
          etiketGrup.add(etiket('C_2', AI.egriNokta(ikinci, 0.5).map((x, i) => x + (i === 2 ? 0.25 : 0)) as V3, { renk: R.vurgu2, boyut: 0.85 }));
          etiketGrup.add(etiket('A', AI.egriNokta(egri, 0), { renk: R.metin, boyut: 0.85 }), etiket('B', AI.egriNokta(egri, 1), { renk: R.metin, boyut: 0.85 }));
        }
      } else {
        // Tekil: sadece şekli göster
        const noktalar = Array.from({ length: 201 }, (_, i) => v3(AI.egriNokta(egri!, i / 200)));
        sekilGrup.add(renkliTup(noktalar, noktalar.map(() => new THREE.Color(NOTR)), 0.035));
      }
      if (acik.has('parca') && sonuc.parcalar) {
        const k: number[] = [];
        for (const p of sonuc.parcalar) k.push(...p.bas, ...p.son);
        sekilGrup.add(cizgiParcalari(k, R.metin, 0.9));
        const dugum = new THREE.Group();
        const geo = new THREE.SphereGeometry(0.035, 10, 8);
        const mat = new THREE.MeshBasicMaterial({ color: R.metin });
        for (const p of sonuc.parcalar) {
          const m = new THREE.Mesh(geo, mat);
          m.position.copy(v3(p.bas));
          dugum.add(m);
        }
        sekilGrup.add(dugum);
        if (sonuc.parcalar.length <= 10) {
          const o = ol();
          for (const p of sonuc.parcalar) {
            const orta = p.bas.map((x, i) => (x + p.son[i]) / 2) as V3;
            etiketGrup.add(etiket(sayiDuz(p.katki, o), [orta[0], orta[1], orta[2] + 0.18], { duz: true, renk: p.katki >= 0 ? SICAK : SOGUK, boyut: 0.72 }));
          }
        }
      }
    } else if (yuzey && alan?.F && !sonuc.tekil) {
      const F = alan.F;
      if (mod === 'aki') yuzeyCiz(yuzey, (p, n) => ic(F(p), n), 0.62, acik.has('parca'));
      else if (mod === 'stokes') {
        yuzeyCiz(yuzey, (p, n) => ic(AI.rotasyonel(F, p), n), 0.5, acik.has('parca'));
        if (sonuc.sinir && sonuc.birikim) {
          sekilGrup.add(egriTupu(sonuc.sinir, sonuc.birikim, 0.04));
          egriYonOklari([sonuc.sinir]);
        }
        halkaCiz(yuzey);
      } else {
        yuzeyCiz(yuzey, (p, n) => ic(F(p), n), 0.34, false);
        diverjansCiz(yuzey);
      }
      normalCiz(yuzey);
    } else if (yuzey) {
      // Alan yok ya da tekil: yüzeyi nötr göster
      yuzeyCiz(yuzey, () => 0, 0.4, false);
    }
    tegetCiz();
    boncukCiz();
    secimCiz();
    iste();
  }

  // ---------- Parçacıklar ----------
  const pk = { konum: new Float32Array(3 * parcacikEnCok), yas: new Float32Array(parcacikEnCok), omur: new Float32Array(parcacikEnCok) };
  function dogur(i: number) {
    pk.konum[3 * i] = (Math.random() * 2 - 1) * L * 0.95;
    pk.konum[3 * i + 1] = (Math.random() * 2 - 1) * L * 0.95;
    pk.konum[3 * i + 2] = (Math.random() * 2 - 1) * L * 0.95;
    pk.yas[i] = 0;
    pk.omur[i] = 2 + Math.random() * 3;
  }
  for (let i = 0; i < parcacikEnCok; i++) {
    dogur(i);
    pk.yas[i] = Math.random() * pk.omur[i];
  }
  const hiz = (p: V3): V3 => {
    const v = alan!.F!(p);
    if (!sonluV(v)) return [0, 0, 0];
    const k = 0.9 / tipik;
    const sv: V3 = [v[0] * k, v[1] * k, v[2] * k];
    const b = boy(sv);
    return b > 2.5 ? (sv.map((x) => (x / b) * 2.5) as V3) : sv;
  };
  function parcaciklariIlerlet(dt: number) {
    if (!alan?.F) return;
    const cc = RENK.vurgu;
    for (let i = 0; i < parcacikEnCok; i++) {
      pk.yas[i] += dt;
      const p: V3 = [pk.konum[3 * i], pk.konum[3 * i + 1], pk.konum[3 * i + 2]];
      if (pk.yas[i] > pk.omur[i] || Math.abs(p[0]) > L || Math.abs(p[1]) > L || Math.abs(p[2]) > L) {
        dogur(i);
        continue;
      }
      // RK2 (orta nokta)
      const v1 = hiz(p);
      const v2 = hiz([p[0] + v1[0] * dt * 0.5, p[1] + v1[1] * dt * 0.5, p[2] + v1[2] * dt * 0.5]);
      for (let e = 0; e < 3; e++) pk.konum[3 * i + e] += v2[e] * dt;
      const sol = Math.min(1, pk.yas[i] / 0.4, (pk.omur[i] - pk.yas[i]) / 0.6);
      for (let e = 0; e < 3; e++) {
        akis.konum[6 * i + e] = pk.konum[3 * i + e];
        akis.konum[6 * i + 3 + e] = pk.konum[3 * i + e] - v2[e] * 0.12;
      }
      const r = [cc.r * sol, cc.g * sol, cc.b * sol];
      akis.renk.set(r, 6 * i);
      akis.renk.set(r.map((x) => x * 0.15), 6 * i + 3);
    }
    akis.yenile(parcacikEnCok);
  }

  // ---------- Döngü: parçacıklar ve boncuk ----------
  let gorunur = true;
  let donguVar = false;
  let son = 0;
  const parcacikAcik = () => acik.has('parcacik') && !!alan?.F && animAcik();
  const animasyonGerek = () => gorunur && !document.hidden && (parcacikAcik() || oynuyor);
  function donguBaslat() {
    akis.nesne.visible = acik.has('parcacik') && !!alan?.F;
    if (!akis.nesne.visible) akis.yenile(0);
    if (!s || donguVar || !animasyonGerek()) return iste();
    donguVar = true;
    son = performance.now();
    s.gecisEkle({
      ilerle(simdi: number) {
        if (!animasyonGerek()) {
          donguVar = false;
          return false;
        }
        const dt = Math.min(0.05, (simdi - son) / 1000);
        son = simdi;
        if (parcacikAcik()) parcaciklariIlerlet(dt);
        if (oynuyor) {
          boncukU = Math.min(1, boncukU + dt * 0.16);
          konumYaz();
          if (boncukU >= 1) oynatDurdur();
        }
        return true;
      },
      bitir() {},
    });
  }
  new IntersectionObserver((g) => {
    gorunur = g[g.length - 1].isIntersecting;
    donguBaslat();
  }).observe(kap);
  document.addEventListener('visibilitychange', () => {
    son = performance.now();
    donguBaslat();
  });

  const konumGirdi = $<HTMLInputElement>('[data-girdi="konum"]')!;
  function konumYaz() {
    konumGirdi.value = String(boncukU);
    const o = $('[data-cikti="konum"]');
    if (o) o.textContent = `${Math.round(boncukU * 100)}%`;
    boncukCiz();
    birikimCiz();
    if (sonuc.birikim && mod === 'cizgi') {
      // Paneldeki "boncuğa kadar" satırını güncelle (bütün paneli yeniden yazmadan)
      const satirlar = sonucEl.querySelectorAll('.satir');
      const hedef = [...satirlar].find((el) => el.textContent?.includes('boncuğa kadar'));
      if (hedef) hedef.innerHTML = tex(`\\text{boncuğa kadar} = ${sayi(AI.birikimde(sonuc.birikim, boncukU), ol(), 5)}`);
    }
    iste();
  }
  function oynatDurdur() {
    oynuyor = false;
    oynatD.textContent = '▶ Boncuğu yürüt';
    oynatD.setAttribute('aria-pressed', 'false');
  }

  // ---------- Her şey ----------
  function arayuzYaz() {
    kok.dataset.mod = mod;
    $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.modSec === mod)));
    $$('[data-modlar]').forEach((el) => {
      if (el.tagName === 'OPTION') return;
      el.hidden = !(el.dataset.modlar ?? '').split(' ').includes(mod);
    });
    $$<HTMLButtonElement>('[data-katman]').forEach((d) => d.setAttribute('aria-pressed', String(acik.has(d.dataset.katman as AIKatman))));
    tersD.setAttribute('aria-pressed', String(ters));
    unutD.setAttribute('aria-pressed', String(unut));
    sekilArayuzu();
  }

  let sonHesap = 0;
  let bekleyen = 0;
  /** Her şeyi yeniden hesapla ve çiz. Sık çağrılırsa (kaydırıcı) en fazla 5 kez/saniye, sonunda bir kez daha. */
  function yenile(hemen = false) {
    clearTimeout(bekleyen);
    const simdi = performance.now();
    if (hemen || simdi - sonHesap > 200) {
      sonHesap = simdi;
      calis();
    } else bekleyen = window.setTimeout(() => yenile(true), 200 - (simdi - sonHesap));
  }
  function calis() {
    arayuzYaz();
    const sekilVar = sekilKur();
    if (!sekilVar) sonuc = {};
    else hesapla();
    if (seciliYama !== null && !(sonuc.yamalar && seciliYama < sonuc.yamalar.length && acik.has('parca'))) seciliYama = null;
    panelYaz();
    ciz();
    birikimCiz();
    seriCiz();
    donguBaslat();
    adresYaz();
  }

  // ---------- Adres ----------
  function adresYaz() {
    const u = new URLSearchParams();
    u.set('m', mod);
    const t = tanimAl();
    u.set('mod', t.mod);
    u.set('sistem', t.sistem);
    if (t.mod === 'skaler') u.set('f', t.ifadeler[0]);
    else t.ifadeler.forEach((x, i) => u.set(`F${i + 1}`, x));
    const id = sekilId();
    u.set('sekil', id);
    if (id === 'kendi') {
      if (mod === 'cizgi') for (const [k, v] of Object.entries(kendiE)) u.set(`ke.${k}`, v);
      else for (const [k, v] of Object.entries(kendiY)) u.set(`ky.${k}`, v);
    } else {
      const ps = mod === 'cizgi' ? AI.egriSekli(id)!.params : AI.yuzeySekli(id)!.params;
      for (const p of ps) u.set(`p.${p}`, String(+params[p].toFixed(3)));
    }
    if (ters) u.set('ters', '1');
    if (unut) u.set('unut', '1');
    if (mod === 'cizgi') u.set('n', String(parcaN));
    if (mod === 'aki' || mod === 'stokes') u.set('y', String(yamaN));
    if (mod === 'stokes') u.set('h', String(halkaN));
    if (mod === 'diverjans') u.set('k', String(hucreN));
    u.set('katman', [...acik].join(','));
    kab.yaz(u);
  }

  // ---------- Olaylar ----------
  let bekleAlan = 0;
  ifadeKutulari.forEach((k) =>
    k.addEventListener('input', () => {
      alanDokunuldu = true;
      clearTimeout(bekleAlan);
      bekleAlan = window.setTimeout(() => {
        if (ornekSec) ornekSec.value = ornekBul(tanimAl());
        alanDerleYaz();
        yenile(true);
      }, 250);
    }),
  );
  ornekSec?.addEventListener('change', () => {
    const o = ORNEKLER.find((x) => x.id === ornekSec.value);
    if (!o) return;
    alanDokunuldu = true;
    tanimYukle(o.tanim);
    alanDerleYaz();
    yenile(true);
  });
  $$<HTMLButtonElement>('[data-alan-mod-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      const yeni = d.dataset.alanModSec as AlanMod;
      if (yeni === alanMod) return;
      alanDokunuldu = true;
      yazilan[alanMod] = tanimAl().ifadeler;
      tanimYukle({ mod: yeni, sistem, ifadeler: yazilan[yeni] });
      if (ornekSec) ornekSec.value = ornekBul(tanimAl());
      alanDerleYaz();
      yenile(true);
    }),
  );
  $$<HTMLButtonElement>('[data-sistem-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      const yeni = d.dataset.sistemSec as Sistem;
      if (yeni === sistem) return;
      const cevrilmis = sistemDegistir(tanimAl(), yeni);
      if (cevrilmis) tanimYukle(cevrilmis);
      else sistem = yeni;
      if (ornekSec) ornekSec.value = ornekBul(tanimAl());
      alanDerleYaz();
      yenile(true);
    }),
  );
  $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      const yeni = d.dataset.modSec as Mod;
      if (yeni === mod) return;
      mod = yeni;
      oynatDurdur();
      seciliYama = null;
      unut = false;
      // Alana dokunulmadıysa ya da bu mod vektör istiyorsa ve alan skalerse: modun örneği
      if (!alanDokunuldu || (yeni !== 'cizgi' && alanMod === 'skaler')) {
        const o = ORNEKLER.find((x) => x.id === AI.MOD_BASLANGIC[yeni].ornek)!;
        tanimYukle(o.tanim);
        if (ornekSec) ornekSec.value = o.id;
        alanDerleYaz();
      }
      yenile(true);
    }),
  );
  sekilSec.addEventListener('change', () => {
    sekilSecim[mod] = sekilSec.value;
    seciliYama = null;
    yenile(true);
  });
  $$<HTMLInputElement>('[data-param-girdi]').forEach((g) => {
    const ad = g.dataset.paramGirdi!;
    g.value = String(params[ad]);
    paramYaz(ad);
    g.addEventListener('input', () => {
      params[ad] = +g.value;
      paramYaz(ad);
      yenile();
    });
  });
  let bekleSekil = 0;
  $$<HTMLInputElement>('[data-ke]').forEach((k) => {
    const ad = k.dataset.ke as keyof AI.KendiEgri;
    k.value = kendiE[ad];
    k.addEventListener('input', () => {
      kendiE[ad] = k.value;
      clearTimeout(bekleSekil);
      bekleSekil = window.setTimeout(() => yenile(true), 300);
    });
  });
  $$<HTMLInputElement>('[data-ky]').forEach((k) => {
    const ad = k.dataset.ky as keyof AI.KendiYuzey;
    k.value = kendiY[ad];
    k.addEventListener('input', () => {
      kendiY[ad] = k.value;
      clearTimeout(bekleSekil);
      bekleSekil = window.setTimeout(() => yenile(true), 300);
    });
  });
  $$<HTMLButtonElement>('[data-katman]').forEach((d) =>
    d.addEventListener('click', () => {
      const k = d.dataset.katman as AIKatman;
      acik.has(k) ? acik.delete(k) : acik.add(k);
      if (k === 'parcacik') {
        arayuzYaz();
        donguBaslat();
        adresYaz();
        return;
      }
      yenile(true);
    }),
  );

  // Kaydırıcılar
  const baglan = (ad: string, ilk: number, f: (x: number) => void, yaz: (x: number) => string) => {
    const g = $<HTMLInputElement>(`[data-girdi="${ad}"]`)!;
    const o = $(`[data-cikti="${ad}"]`);
    g.value = String(ilk);
    if (o) o.textContent = yaz(ilk);
    g.addEventListener('input', () => {
      const x = +g.value;
      if (o) o.textContent = yaz(x);
      f(x);
    });
  };
  baglan('parca', parcaN, (x) => ((parcaN = x), yenile()), (x) => String(x));
  baglan('yama', yamaN, (x) => ((yamaN = x), (seciliYama = null), yenile()), (x) => `${x}×${x}`);
  baglan('halka', halkaN, (x) => ((halkaN = x), yenile()), (x) => `${x}×${x}`);
  baglan('hucre', hucreN, (x) => ((hucreN = x), yenile()), (x) => `${x}³`);
  konumGirdi.addEventListener('input', () => {
    oynatDurdur();
    boncukU = +konumGirdi.value;
    konumYaz();
  });
  oynatD.addEventListener('click', () => {
    if (oynuyor) return oynatDurdur();
    if (boncukU >= 1) boncukU = 0;
    oynuyor = true;
    oynatD.textContent = '❚❚ Durdur';
    oynatD.setAttribute('aria-pressed', 'true');
    donguBaslat();
  });
  tersD.addEventListener('click', () => {
    ters = !ters;
    yenile(true);
  });
  unutD.addEventListener('click', () => {
    unut = !unut;
    yenile(true);
  });
  $('[data-is="kapak"]')?.addEventListener('click', () => {
    const liste = AI.MOD_SEKILLERI.stokes;
    const i = liste.indexOf(sekilSecim.stokes);
    sekilSecim.stokes = liste[(i + 1) % liste.length];
    seciliYama = null;
    yenile(true);
  });
  $('[data-is="gauss"]')?.addEventListener('click', () => {
    const o = ORNEKLER.find((x) => x.id === 'nokta-yuk')!;
    tanimYukle(o.tanim);
    if (ornekSec) ornekSec.value = o.id;
    alanDokunuldu = true;
    alanDerleYaz();
    sekilSecim.diverjans = 'kutu';
    Object.assign(params, { cx: 0.55, cy: -0.35, cz: 0.3, a: 2.2, b: 1.6, c: 1.4 });
    for (const ad of ['cx', 'cy', 'cz', 'a', 'b', 'c']) {
      const g = $<HTMLInputElement>(`[data-param-girdi="${ad}"]`);
      if (g) g.value = String(params[ad]);
      paramYaz(ad);
    }
    ters = false;
    if (!acik.has('ok')) acik.add('ok');
    yenile(true);
  });
  $('[data-is="bastan"]')?.addEventListener('click', () => {
    mod = sayfaAyari.mod;
    const o = ORNEKLER.find((x) => x.id === sayfaAyari.ornek) ?? ORNEKLER[0];
    tanimYukle(o.tanim);
    if (ornekSec) ornekSec.value = o.id;
    alanDokunuldu = false;
    Object.assign(params, AI.varsayilanParamlar(), sayfaAyari.params);
    $$<HTMLInputElement>('[data-param-girdi]').forEach((g) => {
      g.value = String(params[g.dataset.paramGirdi!]);
      paramYaz(g.dataset.paramGirdi!);
    });
    for (const m of MODLAR) sekilSecim[m] = AI.MOD_BASLANGIC[m].sekil;
    sekilSecim[mod] = sayfaAyari.sekil;
    acik.clear();
    sayfaAyari.katmanlar.forEach((k) => acik.add(k));
    ters = unut = false;
    seciliYama = null;
    boncukU = 1;
    oynatDurdur();
    alanDerleYaz();
    yenile(true);
    konumYaz();
    s?.kameraGit([7.2, 4.6, 4.8], [0, 0, 0], 0.9);
  });

  // Yama seçimi: yamalar açıkken yüzeye tıkla (sürükleme değil)
  if (s) {
    const tuval = s.renderer.domElement;
    let basla: [number, number] | null = null;
    tuval.addEventListener('pointerdown', (e) => (basla = [e.clientX, e.clientY]));
    tuval.addEventListener('pointerup', (e) => {
      if (!basla || Math.hypot(e.clientX - basla[0], e.clientY - basla[1]) > 5) return;
      basla = null;
      if (!(mod === 'aki' && acik.has('parca')) || !yuzeyMesh) return;
      const r = tuval.getBoundingClientRect();
      const fare = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const isin = new THREE.Raycaster();
      isin.setFromCamera(fare, s!.kamera);
      const vur = isin.intersectObject(yuzeyMesh)[0];
      const yeni = vur && vur.faceIndex !== undefined && vur.faceIndex !== null ? ucgenYama[vur.faceIndex] : null;
      seciliYama = yeni === seciliYama ? null : (yeni ?? null);
      panelYaz();
      secimCiz();
      iste();
    });
  }

  // ---------- Başla ----------
  alanDerleYaz();
  yenile(true);
  konumYaz();
  kok.classList.add('hazir');
  // Panel genişliği değişince grafikleri yeniden çiz
  new ResizeObserver(() => {
    birikimCiz();
    seriCiz();
  }).observe(seriGrafik);
}
