// İntegral tezgâhının 3B ve panel tarafı. IntegralTezgahi.astro ekrana yaklaşınca bu dosyayı
// (ve Three.js'i) yükler ve kur(kok, ayar) çağırır.
//
// Akış: kutular → integralDerle (integral.ts) → Kurulum (f, J, sınırlar) →
//   kesin değer (iç içe Gauss–Kronrod), Riemann hücreleri, dış integrand G(v), bölge çizimi.
// Süpürme oynatıcısı hücreleri üç gruba ayırır: birikmiş (dolu), şimdiki (turuncu), kalan (soluk).
// Sadece değişen şey yeniden çizilir: konum kaydırılınca hücrelerin indeksleri ve renkleri;
// eleman sayısı değişince hücreler; integral değişince her şey.
import katex from 'katex';
import { sahneKur, webglVar, eksenler, etiket, inceIzgara, pusulaHalkasi, THREE, type Sahne3B } from '../sahne3b';
import { formulAyari } from '../gorsel/formul';
import { hudKutusu, hudYaz } from '../gorsel/hud';
import { tuvalHazirla, Eksen } from '../sim/grafik';
import { animAcik } from '../ayarlar.js';
import {
  SISTEMLER_K,
  sistemAdlari,
  siralar,
  texAd,
  diferansiyelTex,
  JAKOBIYEN_TEX,
  olcekler,
  kenarTex,
  integralDerle,
  katliIntegral,
  seviyeIntegral,
  disIntegrand,
  riemannHucreleri,
  riemannSerisi,
  bolgeKarsilastir,
  paramNokta,
  varsayilan,
  tanimEsit,
  IORNEKLER,
  type Katlilik,
  type ISistem,
  type IntegralTanim,
  type Kurulum,
  type Hucre,
  type IHata,
  type Karsilastirma,
} from './integral';
import { kabuk } from './kabuk';
import { deneyKur } from './integralDeney';

export interface IntegralAyar {
  ornek: string;
  sira: boolean;
  jakobiyen: boolean;
  adim: number;
}

type Katman = 'bolge' | 'yuzey' | 'yogunluk' | 'eleman' | 'karsilastir';
type V3 = [number, number, number];

const SISTEM_ADI: Record<ISistem, string> = { kartezyen: 'Kartezyen', kutupsal: 'Kutupsal', silindirik: 'Silindirik', kuresel: 'Küresel' };
const N_EN_COK: Record<Katlilik, number> = { 1: 80, 2: 60, 3: 12 };
const N_BAS: Record<Katlilik, number> = { 1: 10, 2: 12, 3: 6 };
const KIRMIZI = '#ff6b6b';
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
// v0.11: formüller renk sözlüğü makrolarını (\renk, \parca) tanır
const tex = (s: string) => katex.renderToString(s, formulAyari(false));

/** LaTeX sayı: b anlamlı basamak, çok büyük/küçükte 10'un kuvveti. */
function sayi(x: number, b = 6): string {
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
const duz = (x: number, b = 3) => sayi(x, b).replace('\\times 10^{', '×10^').replace('}', '').replace('\\text{—', '—').replace('-', '−');

// Renk rampası (alan tezgâhıyla aynı): koyu mor → mavi → camgöbeği → yeşil → sarı.
const RAMPA = ['#2a1b5c', '#2f4f9c', '#21918c', '#5ec962', '#f5e24b'].map((c) => new THREE.Color(c));
function rampa(t: number, c = new THREE.Color()): THREE.Color {
  const x = kis(Number.isFinite(t) ? t : 0.5, 0, 1) * (RAMPA.length - 1);
  const i = Math.min(RAMPA.length - 2, Math.floor(x));
  return c.copy(RAMPA[i]).lerp(RAMPA[i + 1], x - i);
}

// ---------------------------------------------------------------------------------------------
//  Adres
// ---------------------------------------------------------------------------------------------

interface Durum {
  A: IntegralTanim;
  B: { sira: string[]; sinirlar: Record<string, [string, string]> } | null;
  n: number;
  adim: number;
  gorunum: 'A' | 'B';
  unut: boolean;
}

function adrestenOku(u: URLSearchParams | null): Partial<Durum> | null {
  if (!u || !u.has('k')) return null;
  const k = +u.get('k')! as Katlilik;
  if (![1, 2, 3].includes(k)) return null;
  const S = (u.get('s') ?? 'kartezyen') as ISistem;
  if (!SISTEMLER_K[k].includes(S)) return null;
  const adlar = sistemAdlari(k, S);
  const sira = (u.get('o') ?? '').split(',');
  if (sira.length !== adlar.length || !sira.every((a) => adlar.includes(a))) return null;
  const sinirlar = (on: string) => Object.fromEntries(adlar.map((a) => [a, [u.get(`${on}${a}0`) ?? '', u.get(`${on}${a}1`) ?? '']])) as Record<string, [string, string]>;
  const siraB = (u.get('ob') ?? '').split(',');
  const B = siraB.length === adlar.length && siraB.every((a) => adlar.includes(a)) ? { sira: siraB, sinirlar: sinirlar('B.') } : null;
  return {
    A: { katlilik: k, sistem: S, f: u.get('f') ?? '1', sira, sinirlar: sinirlar('A.') },
    B,
    n: u.has('n') ? kis(Math.round(+u.get('n')!), 1, N_EN_COK[k]) : undefined,
    adim: u.has('adim') ? +u.get('adim')! : undefined,
    gorunum: u.get('g') === 'B' ? 'B' : 'A',
    unut: u.get('unut') === '1',
  };
}

// ---------------------------------------------------------------------------------------------
//  Kurulum
// ---------------------------------------------------------------------------------------------

export async function kur(kok: HTMLElement, sayfaAyari: IntegralAyar) {
  const kab = kabuk(kok);
  const kabukEl = kok.closest<HTMLElement>('[data-arac]') ?? kok;
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];

  // ---------- Durum ----------
  const ornekBas = IORNEKLER.find((o) => o.id === sayfaAyari.ornek) ?? IORNEKLER[1];
  const adresten = adrestenOku(kab.oku());
  let A: IntegralTanim = structuredClone(adresten?.A ?? ornekBas.tanim);
  let B: Durum['B'] = adresten?.B ?? null;
  let n = adresten?.n ?? N_BAS[A.katlilik];
  let adim = kis(adresten?.adim ?? sayfaAyari.adim, 0, A.katlilik);
  let gorunum: 'A' | 'B' = adresten?.gorunum ?? 'A';
  let unut = adresten?.unut ?? false;
  let konum = 0.5;
  let secim: number[] = [];
  const acik = new Set<Katman>(['bolge', 'yuzey', 'yogunluk', 'eleman']);
  /** Her (katlılık, sistem) için son yazılanlar: sistemi değiştirip geri gelince kaybolmasın. */
  const hafiza = new Map<string, IntegralTanim>();

  // ---------- DOM ----------
  const ornekSec = kabukEl.querySelector<HTMLSelectElement>('[data-ornek]');
  const fKutu = $<HTMLInputElement>('[data-f]')!;
  const fHata = $<HTMLPreElement>('[data-hata="f"]')!;
  const siraSec = { A: $<HTMLSelectElement>('[data-sira="A"]')!, B: $<HTMLSelectElement>('[data-sira="B"]')! };
  const sinirKap = { A: $('[data-sinirlar="A"]')!, B: $('[data-sinirlar="B"]')! };
  const onizleme = $('[data-onizleme]')!;
  const sonucEl = $('[data-sonuc]')!;
  const sureEl = $('[data-sure]')!;
  const jakEl = $('[data-jakobiyen]')!;
  const jakKutu = $('[data-jakobiyen-kutu]')!;
  const unutD = $<HTMLButtonElement>('[data-is="unut"]')!;
  const karsEl = $('[data-karsilastirma]')!;
  const siraKutu = $<HTMLDetailsElement>('[data-sira-kutu]')!;
  const sistemKap = $('[data-sistemler]')!;
  const adimKap = $('[data-adimlar]')!;
  const oynatD = $<HTMLButtonElement>('[data-is="oynat"]')!;
  const konumG = $<HTMLInputElement>('[data-girdi="konum"]')!;
  const konumC = $<HTMLOutputElement>('[data-cikti="konum"]')!;
  const nG = $<HTMLInputElement>('[data-girdi="n"]')!;
  const nC = $<HTMLOutputElement>('[data-cikti="n"]')!;
  const anlatimEl = $('[data-anlatim]')!;
  const grafikR = $<HTMLCanvasElement>('[data-grafik="riemann"]')!;
  const grafikS = $<HTMLCanvasElement>('[data-grafik="serit"]')!;
  const seritNot = $('[data-serit-not]')!;
  if (sayfaAyari.sira || B) siraKutu.open = true;
  if (sayfaAyari.jakobiyen) jakKutu.classList.add('vurgulu');

  // ---------- Sahne ----------
  const kap = $('[data-sahne]')!;
  let s: Sahne3B | null = null;
  if (!webglVar()) kap.querySelector('.it-yukleniyor')!.textContent = 'Bu tarayıcı WebGL çizemiyor; sonuçlar ve grafikler panelde.';
  else {
    s = sahneKur(kap, { kamera: { konum: [6.5, -6, 5], hedef: [0, 0, 0.4] }, yakinlik: [3, 28] });
    kap.querySelector('.it-yukleniyor')?.remove();
  }
  const R = s?.renk ?? { metin: '#ddd', soluk: '#889', cizgi: '#334', vurgu: '#7de1ff', vurgu2: '#9d8cff', sicak: '#ffb36b', zemin: '#04050b' };
  const RENK = { vurgu: new THREE.Color(R.vurgu), vurgu2: new THREE.Color(R.vurgu2), sicak: new THREE.Color(R.sicak), soluk: new THREE.Color(R.soluk), kirmizi: new THREE.Color(KIRMIZI) };
  const gruplar = {
    eksen: new THREE.Group(),
    bolge: new THREE.Group(),
    yuzey: new THREE.Group(),
    yogunluk: new THREE.Group(),
    eleman: new THREE.Group(),
    unut: new THREE.Group(),
    kenar: new THREE.Group(),
    karsilastir: new THREE.Group(),
  };
  if (s) for (const g of Object.values(gruplar)) s.sahne.add(g);
  // v0.11 3B stili: soluk ince zemin ızgarası ve tabanda açı işaretli pusula halkası
  if (s) s.sahne.add(inceIzgara(7, 0.5), pusulaHalkasi(3.7, R.soluk, { opaklik: 0.28 }));
  // v0.11 · HUD: sonuç ve Riemann toplamı sahnenin altında, eleman sayısı değiştikçe akar
  const hudYer = kok.querySelector<HTMLElement>('[data-hud-yer]');
  hudYer?.append(
    hudKutusu('İntegral', [{ ad: 'I =', id: 'I', sonuc: true }], { nokta: 'var(--r-sonuc)' }),
    hudKutusu('Riemann', [{ ad: 'n', id: 'n' }, { ad: 'toplam', id: 'rt' }, { ad: 'fark', id: 'fark' }], { nokta: 'var(--r-secili)' }),
  );
  const iste = () => s?.iste();
  // v0.12 · Fizik, Yuvarlanma yarışı ve Monte Carlo bölümleri (kapalıyken hiçbir şey hesaplamaz)
  const deney = deneyKur(kok, { R, tex, ornekSec });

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

  // ---------- Hesap durumu ----------
  let kA: Kurulum | null = null;
  let kB: Kurulum | null = null;
  let aktif: Kurulum | null = null;
  let hucreler: Hucre[] = [];
  let kesin = { A: NaN, B: NaN, Aunut: NaN };
  let G: { v: number[]; G: number[] } = { v: [], G: [] };
  let seri: { n: number; toplam: number }[] = [];
  let kars: Karsilastirma | null = null;
  // Çizim ölçeği: kartezyen nokta × sc = sahne noktası; f × hs = yükseklik (1B ve 2B'de).
  let sc = 1;
  let hs = 1;
  let fAralik: [number, number] = [0, 1];
  const parcaOnbellek = new Map<string, number>();

  const L = () => A.katlilik as number;

  // ---------- Girdi kutuları ----------
  const sinirNotu = (sira: string[], i: number) => {
    const dis = sira.slice(i + 1);
    return dis.length ? `${dis.join(', ')}'ye bağlı olabilir` : 'sayı';
  };
  function sinirSatirlari(hangi: 'A' | 'B') {
    const t = hangi === 'A' ? A : B;
    const kapEl = sinirKap[hangi];
    kapEl.replaceChildren();
    if (!t) return;
    for (let i = t.sira.length - 1; i >= 0; i--) {
      const ad = t.sira[i];
      const satir = document.createElement('div');
      satir.className = 'it-sinir';
      const val = t.sinirlar[ad] ?? ['', ''];
      satir.innerHTML =
        `<span class="it-ad">${tex(texAd(ad) + ':')}</span>` +
        `<input type="text" data-sinir="${ad}" data-uc="0" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${ad} alt sınırı" />` +
        `<span class="it-ok">→</span>` +
        `<input type="text" data-sinir="${ad}" data-uc="1" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${ad} üst sınırı" />` +
        `<small class="it-not">${t.sira.length > 1 ? (i === t.sira.length - 1 ? 'dışta · ' : i === 0 ? 'içte · ' : 'ortada · ') : ''}${sinirNotu(t.sira, i)}</small>` +
        `<pre class="it-hata" data-hata-sinir="${ad}" hidden></pre>`;
      const [g0, g1] = satir.querySelectorAll<HTMLInputElement>('input');
      g0.value = val[0];
      g1.value = val[1];
      if (hangi === 'B') {
        g0.placeholder = g1.placeholder = 'yaz';
      }
      for (const g of [g0, g1])
        g.addEventListener('input', () => {
          const tt = hangi === 'A' ? A : B!;
          tt.sinirlar[ad] ??= ['', ''];
          tt.sinirlar[ad][+g.dataset.uc!] = g.value;
          ornekSecimYaz();
          planla();
        });
      kapEl.append(satir);
    }
  }
  function siraSecenekleri() {
    const hepsi = siralar(A.katlilik, A.sistem);
    const yaz = (sel: HTMLSelectElement, secili: string[], haric?: string[]) => {
      sel.replaceChildren(
        ...hepsi
          .filter((o) => !haric || o.join() !== haric.join())
          .map((o) => {
            const op = document.createElement('option');
            op.value = o.join(',');
            op.textContent = o.map((a) => 'd' + a).join(' ');
            op.selected = o.join() === secili.join();
            return op;
          }),
      );
    };
    yaz(siraSec.A, A.sira);
    if (B) yaz(siraSec.B, B.sira, A.sira);
    else yaz(siraSec.B, [], A.sira);
  }
  function sistemDugmeleri() {
    sistemKap.replaceChildren(
      ...SISTEMLER_K[A.katlilik].map((S) => {
        const d = document.createElement('button');
        d.type = 'button';
        d.className = 'dugme';
        d.textContent = SISTEM_ADI[S];
        d.setAttribute('aria-pressed', String(S === A.sistem));
        d.addEventListener('click', () => sistemSec(S));
        return d;
      }),
    );
    $$<HTMLButtonElement>('[data-katlilik-sec]').forEach((d) => d.setAttribute('aria-pressed', String(+d.dataset.katlilikSec! === A.katlilik)));
    kok.dataset.katlilik = String(A.katlilik);
    kok.dataset.sistem = A.sistem;
  }
  /** B'yi A'dan başlat: sadece sayı olan sınırlar kopyalanır, gerisini sen yazarsın. */
  function bBaslat(sira?: string[]) {
    const hepsi = siralar(A.katlilik, A.sistem);
    const yeni = sira ?? hepsi.find((o) => o.join() !== A.sira.join())!;
    const sabitMi = (x: string) => !/[a-zA-Zθφ]/.test(x.replace(/\b(pi|inf|e|tau)\b/g, ''));
    const sinirlar: Record<string, [string, string]> = {};
    for (const a of yeni) {
      const v = A.sinirlar[a] ?? ['', ''];
      sinirlar[a] = [sabitMi(v[0]) ? v[0] : '', sabitMi(v[1]) ? v[1] : ''];
    }
    B = { sira: yeni, sinirlar };
  }
  function girdileriYaz() {
    fKutu.value = A.f;
    sistemDugmeleri();
    siraSecenekleri();
    sinirSatirlari('A');
    sinirSatirlari('B');
    nG.max = String(N_EN_COK[A.katlilik]);
    n = kis(n, 1, N_EN_COK[A.katlilik]);
    nG.value = String(n);
    nC.textContent = String(n);
    adimDugmeleri();
    unutD.setAttribute('aria-pressed', String(unut));
    $$<HTMLButtonElement>('[data-gorunum]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.gorunum === gorunum)));
    ornekSecimYaz();
  }
  function ornekSecimYaz() {
    if (!ornekSec) return;
    ornekSec.value = IORNEKLER.find((o) => tanimEsit(o.tanim, A))?.id ?? '';
  }
  function tanimYukle(t: IntegralTanim) {
    A = structuredClone(t);
    B = null;
    gorunum = 'A';
    unut = false;
    n = N_BAS[A.katlilik];
    adim = kis(adim, 0, A.katlilik);
    secim = [];
    girdileriYaz();
    hesapla();
  }
  function sistemSec(S: ISistem, k: Katlilik = A.katlilik) {
    if (S === A.sistem && k === A.katlilik) return;
    hafiza.set(`${A.katlilik}-${A.sistem}`, structuredClone(A));
    const eski = hafiza.get(`${k}-${S}`);
    const yeni = eski ?? varsayilan(k, S);
    // f'yi koru (aynı katlılıkta adlar uyuşuyorsa)
    if (!eski && k === A.katlilik) yeni.f = A.f;
    const kameraDegisir = (k === 1) !== (A.katlilik === 1);
    if (k !== A.katlilik) adim = Math.min(adim, k);
    tanimYukle(yeni);
    if (kameraDegisir) s?.kameraGit(kameraKonumu(), [0, 0, 0.4], 0.9);
  }

  // ---------- Hesap ----------
  let zamanlayici = 0;
  function planla() {
    clearTimeout(zamanlayici);
    zamanlayici = window.setTimeout(hesapla, 220);
  }
  function hatalariYaz(hangi: 'A' | 'B', hatalar: IHata[]) {
    const kapEl = sinirKap[hangi];
    kapEl.querySelectorAll('input').forEach((g) => g.classList.remove('hatali'));
    kapEl.querySelectorAll<HTMLPreElement>('[data-hata-sinir]').forEach((p) => {
      p.hidden = true;
      p.textContent = '';
    });
    if (hangi === 'A') {
      fKutu.classList.remove('hatali');
      fHata.hidden = true;
    }
    for (const h of hatalar) {
      if (h.kutu === 'f') {
        if (hangi === 'B') continue;
        fKutu.classList.add('hatali');
        fHata.textContent = h.hata.goster();
        fHata.hidden = false;
        continue;
      }
      const ad = h.kutu.slice(0, -1);
      const uc = h.kutu.slice(-1);
      kapEl.querySelector(`input[data-sinir="${ad}"][data-uc="${uc}"]`)?.classList.add('hatali');
      const p = kapEl.querySelector<HTMLPreElement>(`[data-hata-sinir="${ad}"]`);
      if (p) {
        p.textContent += (p.textContent ? '\n' : '') + (h.hata.ifade ? h.hata.goster() : h.hata.message);
        p.hidden = false;
      }
    }
  }
  /** LaTeX'te süslü parantez dışında + ya da − var mı (çarpanla yan yana yazılırken parantez gerekir)? */
  function ustDuzeydeToplam(t: string) {
    let d = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === '{' || c === '(') d++;
      else if (c === '}' || c === ')') d--;
      else if (d === 0 && i > 0 && (c === '+' || c === '-')) return true;
    }
    return false;
  }
  function integralTex(k: Kurulum) {
    let t = '';
    for (let i = k.sira.length - 1; i >= 0; i--) t += `\\int_{${k.sinirTex[i][0]}}^{${k.sinirTex[i][1]}}`;
    const J = JAKOBIYEN_TEX[k.sistem];
    const f = k.fTex === '1' && J !== '1' ? '' : J !== '1' && ustDuzeydeToplam(k.fTex) ? `\\left(${k.fTex}\\right)` : k.fTex;
    return `${t} ${f}\\;${J !== '1' ? `\\color{${R.vurgu2}}{${J}}\\,` : ''}${diferansiyelTex(k.tanim.sira.map((x) => x))}`;
  }

  function hesapla() {
    const t0 = performance.now();
    A.f = fKutu.value;
    const rA = integralDerle(A);
    hatalariYaz('A', rA.hatalar);
    kA = rA.kurulum ?? null;
    kB = null;
    if (B && siraKutu.open) {
      const rB = integralDerle({ ...A, sira: B.sira, sinirlar: B.sinirlar });
      hatalariYaz('B', rB.hatalar.filter((h) => h.kutu !== 'f'));
      kB = rB.kurulum ?? null;
    } else hatalariYaz('B', []);
    aktif = gorunum === 'B' && kB ? kB : kA;
    parcaOnbellek.clear();
    onizleme.innerHTML = kA ? tex(integralTex(kA)) : '';
    $<HTMLButtonElement>('[data-katman="karsilastir"]')!.hidden = !kB;
    if (!kA || !aktif) {
      hucreler = [];
      seri = [];
      G = { v: [], G: [] };
      kars = null;
      anlatimEl.textContent = '';
      sonucEl.innerHTML = '<span class="uyari">Kutulardaki hatayı düzeltince hesaplanacak.</span>';
      jakEl.innerHTML = '';
      karsEl.innerHTML = '';
      for (const g of Object.values(gruplar)) if (g !== gruplar.eksen) temizle(g);
      grafikleriCiz();
      iste();
      adresYaz();
      deney.guncelle(null);
      return;
    }
    const sA = katliIntegral(kA);
    kesin.A = sA.deger;
    kesin.Aunut = kA.sistem !== 'kartezyen' ? katliIntegral(kA, { jakobiyen: false }).deger : kesin.A;
    kesin.B = kB ? katliIntegral(kB).deger : NaN;
    G = disIntegrand(aktif, L() === 3 ? 61 : 121);
    seri = riemannSerisi(aktif, N_EN_COK[A.katlilik]);
    kars = kA && kB ? bolgeKarsilastir(kA, kB, L() === 3 ? 22 : L() === 2 ? 90 : 400) : null;
    if (kars && !acik.has('karsilastir') && !karsTanindi) {
      acik.add('karsilastir');
      karsTanindi = true;
    }
    if (!kB) acik.delete('karsilastir');
    olcekleriKur();
    sahneKurgula();
    hucreleriKur();
    sonucYaz(sA.yaklasik);
    karsilastirmaYaz();
    katmanlariYaz();
    sureEl.textContent = `${Math.round(performance.now() - t0)} ms`;
    adresYaz();
    deney.guncelle(kA);
  }
  let karsTanindi = false;

  // ---------- Ölçek ----------
  function olcekleriKur() {
    let enBuyuk = 1e-9;
    fAralik = [Infinity, -Infinity];
    const tara = (k: Kurulum, fToo: boolean) => {
      const m = L() === 3 ? 12 : L() === 2 ? 30 : 200;
      const us = new Array(L()).fill(0);
      const c: V3 = [0, 0, 0];
      const yinele = (i: number) => {
        if (i < 0) {
          const q = paramNokta(k, us);
          k.kartezyen(q, c);
          enBuyuk = Math.max(enBuyuk, Math.abs(c[0]), Math.abs(c[1]), Math.abs(c[2]));
          if (fToo) {
            const f = k.f(q);
            if (Number.isFinite(f)) fAralik = [Math.min(fAralik[0], f), Math.max(fAralik[1], f)];
          }
          return;
        }
        for (let j = 0; j <= m; j++) {
          us[i] = j / m;
          yinele(i - 1);
        }
      };
      yinele(L() - 1);
    };
    tara(kA!, true);
    if (kB) tara(kB, false);
    if (!Number.isFinite(fAralik[0])) fAralik = [0, 1];
    sc = 2.7 / enBuyuk;
    const fm = Math.max(Math.abs(fAralik[0]), Math.abs(fAralik[1]));
    hs = fm > 1e-12 ? 1.6 / fm : 1;
  }

  // ---------- Sahne: eksen, bölge, yüzey, yoğunluk ----------
  function sahneKurgula() {
    if (!s) return;
    for (const g of [gruplar.eksen, gruplar.bolge, gruplar.yuzey, gruplar.yogunluk, gruplar.karsilastir]) temizle(g);
    const k = kA!;
    // Eksenler: kartezyen değerlerle işaretli
    const d = L();
    gruplar.eksen.add(eksenler(3.2, { eksi: 3.2, etiketler: d === 3 ? ['x', 'y', 'z'] : d === 2 ? ['x', 'y', 'f'] : ['x', 'y', 'f'] }));
    const adimX = guzel(2.9 / sc);
    for (const eks of [0, 1, 2] as const) {
      if (d < 3 && eks === 2) continue;
      if (d === 1 && eks === 1) continue;
      for (let v = adimX; v * sc <= 3.05; v += adimX)
        for (const isaret of [1, -1]) {
          const p: V3 = [0, 0, 0];
          p[eks] = isaret * v * sc;
          const e = etiket(duz(isaret * v, 3), p, { duz: true, renk: R.soluk, boyut: 0.62 });
          e.position.z += eks === 2 ? 0 : -0.12;
          gruplar.eksen.add(e);
        }
    }
    if (d < 3) {
      const fm = Math.max(Math.abs(fAralik[0]), Math.abs(fAralik[1]));
      if (fm > 1e-12) {
        const adimF = guzel(fm);
        for (let v = adimF; v * hs <= 1.75; v += adimF) gruplar.eksen.add(etiket(duz(v, 3), [-0.12, 0, v * hs], { duz: true, renk: R.soluk, boyut: 0.62 }));
      }
    }
    if (d === 1) {
      // Eğri ve x eksenindeki aralık
      const nokt: number[] = [];
      const [lo, hi] = k.sinir(0, [0]);
      for (let i = 0; i <= 240; i++) {
        const x = lo + ((hi - lo) * i) / 240;
        nokt.push(x * sc, 0, k.f([x]) * hs);
      }
      gruplar.yuzey.add(cizgi(nokt, R.vurgu, 1));
      gruplar.bolge.add(cizgi([lo * sc, 0, 0.002, hi * sc, 0, 0.002], R.vurgu2, 1));
    } else if (d === 2) {
      gruplar.bolge.add(bolgeYuzeyi2(k, () => 0.002, R.vurgu, 0.16, false));
      gruplar.bolge.add(bolgeCercevesi2(k, () => 0.003, R.vurgu, 0.85));
      if (kB) gruplar.bolge.add(bolgeCercevesi2(kB, () => 0.004, R.vurgu2, 0.85));
      gruplar.yuzey.add(bolgeYuzeyi2(k, (q) => hs * k.f(q), '', 0.5, true));
      gruplar.yuzey.add(bolgeCercevesi2(k, (q) => hs * k.f(q), R.metin, 0.35));
    } else {
      gruplar.bolge.add(bolge3(k, R.vurgu, 0.09));
      if (kB) gruplar.bolge.add(bolgeKenarlari3(kB, R.vurgu2, 0.55));
      if (fAralik[1] - fAralik[0] > 1e-9 * Math.max(1, Math.abs(fAralik[1]))) gruplar.yogunluk.add(yogunluk3(k));
    }
    if (kars) gruplar.karsilastir.add(karsilastirmaCiz(kars));
    iste();
  }

  const guzel = (aralik: number) => {
    const kaba = aralik / 3;
    const us = 10 ** Math.floor(Math.log10(kaba));
    const o = kaba / us;
    return (o > 5 ? 10 : o > 2 ? 5 : o > 1 ? 2 : 1) * us;
  };

  function cizgi(dizi: number[], renk: string, opaklik: number, kopuk = false): THREE.Line | THREE.LineSegments {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(dizi, 3));
    const m = new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: opaklik });
    return kopuk ? new THREE.LineSegments(g, m) : new THREE.Line(g, m);
  }

  /** 2B bölge, (u, v) ızgarasının bükülmüş hali; yükseklik z(q). renk boşsa f'ye göre renkli. */
  function bolgeYuzeyi2(k: Kurulum, z: (q: number[]) => number, renk: string, opaklik: number, renkli: boolean) {
    const m = 48;
    const pos: number[] = [];
    const col: number[] = [];
    const c = new THREE.Color();
    const q: number[] = [0, 0];
    const p: V3 = [0, 0, 0];
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= m; i++) {
        paramNokta(k, [i / m, j / m], q);
        k.kartezyen(q, p);
        const h = z(q);
        pos.push(p[0] * sc, p[1] * sc, Number.isFinite(h) ? h : 0);
        if (renkli) {
          rampa((k.f(q) - fAralik[0]) / (fAralik[1] - fAralik[0] || 1), c);
          col.push(c.r, c.g, c.b);
        }
      }
    const idx: number[] = [];
    for (let j = 0; j < m; j++)
      for (let i = 0; i < m; i++) {
        const a = j * (m + 1) + i;
        idx.push(a, a + 1, a + m + 2, a, a + m + 2, a + m + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (renkli) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ color: renkli ? 0xffffff : renk, vertexColors: renkli, transparent: true, opacity: opaklik, side: THREE.DoubleSide, depthWrite: false }),
    );
  }
  function bolgeCercevesi2(k: Kurulum, z: (q: number[]) => number, renk: string, opaklik: number) {
    const m = 96;
    const yol: number[][] = [];
    for (let i = 0; i <= m; i++) yol.push([i / m, 0]);
    for (let i = 0; i <= m; i++) yol.push([1, i / m]);
    for (let i = m; i >= 0; i--) yol.push([i / m, 1]);
    for (let i = m; i >= 0; i--) yol.push([0, i / m]);
    const nokt: number[] = [];
    const q = [0, 0];
    const p: V3 = [0, 0, 0];
    for (const us of yol) {
      paramNokta(k, us, q);
      k.kartezyen(q, p);
      const h = z(q);
      nokt.push(p[0] * sc, p[1] * sc, Number.isFinite(h) ? h : 0);
    }
    return cizgi(nokt, renk, opaklik);
  }
  /** 3B bölgenin sınırı: parametre küpünün altı yüzü. */
  function bolge3(k: Kurulum, renk: string, opaklik: number) {
    const m = 22;
    const pos: number[] = [];
    const idx: number[] = [];
    const q = [0, 0, 0];
    const p: V3 = [0, 0, 0];
    for (let eks = 0; eks < 3; eks++)
      for (const sabit of [0, 1]) {
        const bas = pos.length / 3;
        for (let j = 0; j <= m; j++)
          for (let i = 0; i <= m; i++) {
            const us = [0, 0, 0];
            const [a, b] = [0, 1, 2].filter((x) => x !== eks);
            us[eks] = sabit;
            us[a] = i / m;
            us[b] = j / m;
            paramNokta(k, us, q);
            k.kartezyen(q, p);
            pos.push(p[0] * sc, p[1] * sc, p[2] * sc);
          }
        for (let j = 0; j < m; j++)
          for (let i = 0; i < m; i++) {
            const a = bas + j * (m + 1) + i;
            idx.push(a, a + 1, a + m + 2, a, a + m + 2, a + m + 1);
          }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const grup = new THREE.Group();
    grup.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: renk, transparent: true, opacity: opaklik, side: THREE.DoubleSide, depthWrite: false })));
    grup.add(bolgeKenarlari3(k, renk, 0.6));
    return grup;
  }
  /** Parametre küpünün 12 kenarı, bükülmüş halde. */
  function bolgeKenarlari3(k: Kurulum, renk: string, opaklik: number) {
    const m = 40;
    const nokt: number[] = [];
    const q = [0, 0, 0];
    const p: V3 = [0, 0, 0];
    for (let eks = 0; eks < 3; eks++) {
      const [a, b] = [0, 1, 2].filter((x) => x !== eks);
      for (const ua of [0, 1])
        for (const ub of [0, 1])
          for (let i = 0; i < m; i++)
            for (const t of [i / m, (i + 1) / m]) {
              const us = [0, 0, 0];
              us[eks] = t;
              us[a] = ua;
              us[b] = ub;
              paramNokta(k, us, q);
              k.kartezyen(q, p);
              nokt.push(p[0] * sc, p[1] * sc, p[2] * sc);
            }
    }
    return cizgi(nokt, renk, opaklik, true);
  }
  /** 3B: bölgenin içinde f'ye göre renkli noktalar. */
  function yogunluk3(k: Kurulum) {
    const m = 15;
    const pos: number[] = [];
    const col: number[] = [];
    const c = new THREE.Color();
    const q = [0, 0, 0];
    const p: V3 = [0, 0, 0];
    for (let a = 0; a < m; a++)
      for (let b = 0; b < m; b++)
        for (let d = 0; d < m; d++) {
          paramNokta(k, [(a + 0.5) / m, (b + 0.5) / m, (d + 0.5) / m], q);
          k.kartezyen(q, p);
          pos.push(p[0] * sc, p[1] * sc, p[2] * sc);
          rampa((k.f(q) - fAralik[0]) / (fAralik[1] - fAralik[0] || 1), c);
          col.push(c.r, c.g, c.b);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  }
  function karsilastirmaCiz(kr: Karsilastirma) {
    const k = kA!;
    const renkKod = (kod: number) => (kod === 1 ? RENK.soluk : kod === 2 ? RENK.kirmizi : RENK.vurgu2);
    if (L() === 3) {
      const pos: number[] = [];
      const col: number[] = [];
      const p: V3 = [0, 0, 0];
      for (const o of kr.noktalar) {
        k.kartezyen(o.q, p);
        pos.push(p[0] * sc, p[1] * sc, p[2] * sc);
        const c = renkKod(o.kod);
        col.push(c.r, c.g, c.b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return new THREE.Points(g, new THREE.PointsMaterial({ size: 0.085, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
    }
    // 2B ve 1B: her örnek, koordinat uzayındaki küçük kutunun bükülmüş hali
    const pos: number[] = [];
    const col: number[] = [];
    const h = kr.adim;
    const p: V3 = [0, 0, 0];
    for (const o of kr.noktalar) {
      const c = renkKod(o.kod);
      const kose = (da: number, db: number) => {
        if (L() === 1) pos.push((o.q[0] + da * h[0] * 0.5) * sc, 0, db * 0.06);
        else {
          k.kartezyen([o.q[0] + da * h[0] * 0.5, o.q[1] + db * h[1] * 0.5], p);
          pos.push(p[0] * sc, p[1] * sc, 0.006);
        }
        col.push(c.r, c.g, c.b);
      };
      kose(-1, -1);
      kose(1, -1);
      kose(1, 1);
      kose(-1, -1);
      kose(1, 1);
      kose(-1, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  }

  // ---------- Elemanlar (Riemann hücreleri) ----------
  // Bütün hücreler tek konum/renk tamponunda; "dolu" ve "soluk" iki ağ aynı tamponu farklı
  // indekslerle çizer. Süpürme değişince sadece indeksler ve şimdiki hücrelerin rengi değişir.
  let hucreBas: Uint32Array = new Uint32Array(0);
  let hucreSay: Uint32Array = new Uint32Array(0);
  let renkTampon: THREE.BufferAttribute | null = null;
  let tabanRenk: Float32Array = new Float32Array(0);
  let doluG: THREE.BufferGeometry | null = null;
  let solukG: THREE.BufferGeometry | null = null;
  let sinifAnahtari = '';
  let sicakHucreler: number[] = [];

  function hucreleriKur() {
    temizle(gruplar.eleman);
    temizle(gruplar.unut);
    temizle(gruplar.kenar);
    sinifAnahtari = '';
    sicakHucreler = [];
    if (!aktif) return;
    hucreler = riemannHucreleri(aktif, n);
    if (secim.length !== L()) secim = new Array(L()).fill(Math.floor(n / 2));
    secim = secim.map((x) => kis(x, 0, n - 1));
    if (!s) {
      siniflandir();
      return;
    }
    const k = aktif;
    const d = L();
    const egri = k.sistem !== 'kartezyen';
    const m = egri ? (d === 3 ? 3 : 4) : 1;
    const kucult = d === 3 ? 0.84 : n <= 30 ? 0.9 : 1;
    const pos: number[] = [];
    const renkler: number[] = [];
    hucreBas = new Uint32Array(hucreler.length);
    hucreSay = new Uint32Array(hucreler.length);
    const c = new THREE.Color();
    const q = [0, 0, 0];
    const p: V3 = [0, 0, 0];
    const nokta = (h: Hucre, us: number[]): V3 => {
      for (let i = 0; i < d; i++) q[i] = h.orta[i] + (us[i] - 0.5) * (h.ust[i] - h.alt[i]) * kucult;
      k.kartezyen(q, p);
      return [p[0] * sc, p[1] * sc, p[2] * sc];
    };
    const ucgen = (a: V3, b: V3, cc: V3) => pos.push(...a, ...b, ...cc);
    hucreler.forEach((h, hi) => {
      const bas = pos.length / 3;
      if (d === 1) {
        const x0 = (h.orta[0] - 0.5 * (h.ust[0] - h.alt[0]) * kucult) * sc;
        const x1 = (h.orta[0] + 0.5 * (h.ust[0] - h.alt[0]) * kucult) * sc;
        const z = h.f * hs;
        ucgen([x0, 0, 0], [x1, 0, 0], [x1, 0, z]);
        ucgen([x0, 0, 0], [x1, 0, z], [x0, 0, z]);
      } else if (d === 2) {
        const z = Number.isFinite(h.f) ? h.f * hs : 0;
        const cevre: V3[] = [];
        for (let i = 0; i < m; i++) cevre.push(nokta(h, [i / m, 0]));
        for (let i = 0; i < m; i++) cevre.push(nokta(h, [1, i / m]));
        for (let i = m; i > 0; i--) cevre.push(nokta(h, [i / m, 1]));
        for (let i = m; i > 0; i--) cevre.push(nokta(h, [0, i / m]));
        const mrk = nokta(h, [0.5, 0.5]);
        const ust = (v: V3): V3 => [v[0], v[1], z];
        for (let i = 0; i < cevre.length; i++) {
          const a = cevre[i];
          const b = cevre[(i + 1) % cevre.length];
          ucgen(ust(mrk), ust(a), ust(b));
          ucgen(a, b, ust(b));
          ucgen(a, ust(b), ust(a));
        }
      } else {
        for (let eks = 0; eks < 3; eks++) {
          const [a, b] = [0, 1, 2].filter((x) => x !== eks);
          for (const sabit of [0, 1])
            for (let j = 0; j < m; j++)
              for (let i = 0; i < m; i++) {
                const k0 = (ii: number, jj: number) => {
                  const us = [0, 0, 0];
                  us[eks] = sabit;
                  us[a] = ii / m;
                  us[b] = jj / m;
                  return nokta(h, us);
                };
                const p00 = k0(i, j);
                const p10 = k0(i + 1, j);
                const p11 = k0(i + 1, j + 1);
                const p01 = k0(i, j + 1);
                ucgen(p00, p10, p11);
                ucgen(p00, p11, p01);
              }
        }
      }
      hucreBas[hi] = bas;
      hucreSay[hi] = pos.length / 3 - bas;
      rampa((h.f - fAralik[0]) / (fAralik[1] - fAralik[0] || 1), c);
      if (fAralik[1] - fAralik[0] < 1e-9 * Math.max(1, Math.abs(fAralik[1]))) c.copy(RENK.vurgu);
      for (let v = 0; v < hucreSay[hi]; v++) renkler.push(c.r, c.g, c.b);
    });
    const konumT = new THREE.Float32BufferAttribute(pos, 3);
    tabanRenk = new Float32Array(renkler);
    renkTampon = new THREE.Float32BufferAttribute(renkler, 3);
    const yap = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', konumT);
      g.setAttribute('color', renkTampon!);
      return g;
    };
    doluG = yap();
    solukG = yap();
    // Düz gölge için normaller bir kez (indekssiz üçgenlerden)
    const normG = new THREE.BufferGeometry();
    normG.setAttribute('position', konumT);
    normG.computeVertexNormals();
    const norm = normG.getAttribute('normal');
    doluG.setAttribute('normal', norm);
    solukG.setAttribute('normal', norm);
    const doluM = new THREE.Mesh(doluG, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: d === 3, opacity: d === 3 ? 0.92 : 1 }));
    const solukM = new THREE.Mesh(
      solukG,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: d === 3 ? 0.05 : 0.06, depthWrite: false }),
    );
    solukM.renderOrder = 2;
    gruplar.eleman.add(doluM, solukM);
    siniflandir();
  }

  /**
   * "Jakobiyeni unut": o an seçili elemanların (süpürmedeki turuncu olanlar) varsayılan boyu,
   * yani Δq'ların çarpımı kadar alanı olan kare ya da hacmi olan küp, gerçek elemanın ortasında.
   */
  function unutKur() {
    temizle(gruplar.unut);
    if (!s || !aktif || !unut || aktif.sistem === 'kartezyen' || !sicakHucreler.length) return;
    const d = L();
    const pos: number[] = [];
    const kenar: number[] = [];
    const p: V3 = [0, 0, 0];
    for (const hi of sicakHucreler) {
      const h = hucreler[hi];
      const a = Math.abs(h.olcu) ** (1 / d) * sc;
      aktif.kartezyen(h.orta, p);
      const z = d === 3 ? p[2] * sc : Math.max(0, h.f * hs) + 0.02;
      const b = (d === 3 ? new THREE.BoxGeometry(a, a, a) : new THREE.PlaneGeometry(a, a)).translate(p[0] * sc, p[1] * sc, z);
      pos.push(...(b.toNonIndexed().getAttribute('position').array as Float32Array));
      const e = new THREE.EdgesGeometry(b);
      kenar.push(...(e.getAttribute('position').array as Float32Array));
      b.dispose();
      e.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gruplar.unut.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: KIRMIZI, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })));
    gruplar.unut.add(cizgi(kenar, KIRMIZI, 0.9, true));
    iste();
  }

  /** Hücrelerin hangi grupta olduğu: 0 soluk, 1 birikmiş, 2 şimdiki. */
  function sinif(h: Hucre, j: number): number {
    if (adim === 0) {
      for (let m = 1; m < h.no.length; m++) if (h.no[m] !== secim[m]) return 0;
      return h.no[0] === j ? 2 : 0;
    }
    const l = adim - 1;
    for (let m = l + 1; m < h.no.length; m++) if (h.no[m] !== secim[m]) return 0;
    return h.no[l] === j ? 2 : h.no[l] < j ? 1 : 0;
  }
  const seviyeAdim = () => (adim === 0 ? 0 : adim - 1);
  const jAl = () => Math.min(n - 1, Math.floor(konum * n));

  function siniflandir() {
    const j = jAl();
    secim[seviyeAdim()] = j;
    const anahtar = `${adim}|${j}|${secim.join(',')}|${hucreler.length}`;
    if (anahtar !== sinifAnahtari) {
      sinifAnahtari = anahtar;
      if (doluG && solukG && renkTampon) {
        const dolu: number[] = [];
        const soluk: number[] = [];
        const renk = renkTampon.array as Float32Array;
        for (const hi of sicakHucreler) renk.set(tabanRenk.subarray(hucreBas[hi] * 3, (hucreBas[hi] + hucreSay[hi]) * 3), hucreBas[hi] * 3);
        sicakHucreler = [];
        hucreler.forEach((h, hi) => {
          const sn = sinif(h, j);
          const hedef = sn ? dolu : soluk;
          for (let v = 0; v < hucreSay[hi]; v++) hedef.push(hucreBas[hi] + v);
          if (sn === 2) {
            sicakHucreler.push(hi);
            for (let v = 0; v < hucreSay[hi]; v++) renk.set([RENK.sicak.r, RENK.sicak.g, RENK.sicak.b], (hucreBas[hi] + v) * 3);
          }
        });
        renkTampon.needsUpdate = true;
        doluG.setIndex(dolu);
        solukG.setIndex(soluk);
      }
      kenarlariYaz();
      unutKur();
      anlatimYaz();
      iste();
    }
    konumC.textContent = `${j + 1} / ${n}`;
    grafikleriCiz();
  }

  /** Adım 0: şimdiki elemanın kenar uzunlukları üstünde. */
  function kenarlariYaz() {
    temizle(gruplar.kenar);
    if (!s || !aktif || adim !== 0 || sicakHucreler.length !== 1) return;
    const h = hucreler[sicakHucreler[0]];
    const d = L();
    const kt = kenarTex(A.katlilik, aktif.sistem);
    const hh = olcekler(A.katlilik, aktif.sistem, h.orta);
    const q = [...h.alt];
    const p: V3 = [0, 0, 0];
    for (let i = 0; i < d; i++) {
      for (let k = 0; k < d; k++) q[k] = h.alt[k];
      q[i] = (h.alt[i] + h.ust[i]) / 2;
      aktif.kartezyen(q, p);
      const uz = Math.abs(hh[i] * (h.ust[i] - h.alt[i]));
      const z = d === 3 ? p[2] * sc : d === 2 ? Math.max(0, h.f * hs) + 0.12 : -0.08;
      const e = etiket(`${kt[i]} \\approx ${sayi(uz, 3)}`, [p[0] * sc, p[1] * sc, z], { renk: R.sicak, boyut: 0.78 });
      gruplar.kenar.add(e);
    }
  }

  // ---------- Kısmi değerler (süpürme anlatımı) ----------
  function kismi(l: number, j: number): { kesin: number; kutu: number; tam: number } {
    const k = aktif!;
    const anahtar = `${l}|${j}|${secim.join(',')}`;
    const ref = hucreler.find((h) => h.no.every((x, m) => m <= l || x === secim[m]))!;
    const q = [...(ref?.orta ?? new Array(L()).fill(0))];
    let kes = parcaOnbellek.get(anahtar);
    if (kes === undefined) {
      kes = seviyeIntegral(k, l, [...q], { ustKesir: (j + 1) / n }).deger;
      parcaOnbellek.set(anahtar, kes);
    }
    const tamA = `${l}|tam|${secim.join(',')}`;
    let tam = parcaOnbellek.get(tamA);
    if (tam === undefined) {
      tam = l === L() - 1 ? kesinAktif() : seviyeIntegral(k, l, [...q]).deger;
      parcaOnbellek.set(tamA, tam);
    }
    let kutu = 0;
    for (const h of hucreler) {
      if (sinif(h, j) === 0) continue;
      let dis = 1;
      for (let m = l + 1; m < h.no.length; m++) dis *= h.ust[k.sira[m]] - h.alt[k.sira[m]];
      kutu += (h.f * h.J * h.olcu) / dis;
    }
    return { kesin: kes, kutu, tam };
  }
  const kesinAktif = () => (aktif === kB ? kesin.B : kesin.A);

  function anlatimYaz() {
    if (!aktif || !hucreler.length) {
      anlatimEl.textContent = '';
      return;
    }
    const k = aktif;
    const d = L();
    const ad = (l: number) => k.tanim.sira[l];
    const t = (x: string) => tex(x);
    const j = jAl();
    const sicak = hucreler[sicakHucreler[0]];
    const J = JAKOBIYEN_TEX[k.sistem];
    const olcuAd = d === 1 ? 'uzunluğu' : d === 2 ? 'alanı' : 'hacmi';
    if (adim === 0 && sicak) {
      const dq = k.adlar.map((a) => `\\Delta ${texAd(a)}`).join('\\,');
      const deger = sicak.f * sicak.J * sicak.olcu;
      anlatimEl.innerHTML =
        `<b>Tek bir eleman.</b> Orta noktasında ${t(`f = ${sayi(sicak.f, 4)}`)}` +
        (J !== '1' ? `, ${t(`J = ${J} = ${sayi(sicak.J, 4)}`)}` : '') +
        `. Gerçek ${olcuAd} ${t(`${J !== '1' ? J + '\\,' : ''}${dq} = ${sayi(sicak.J * sicak.olcu, 4)}`)}; katkısı ${t(`f \\cdot ${J !== '1' ? J : ''}${dq} = ${sayi(deger, 4)}`)}. Konumu kaydırınca eleman ${t(texAd(ad(0)))} boyunca kayıyor.`;
      return;
    }
    const l = adim - 1;
    const kp = kismi(l, j);
    const [lo, hi] = (() => {
      const ref = hucreler.find((h) => h.no.every((x, m) => m <= l || x === secim[m]))!;
      return k.sinir(l, ref.orta);
    })();
    const ust = lo + ((hi - lo) * (j + 1)) / n;
    const disAdlar = k.tanim.sira.slice(l + 1);
    const sabit = disAdlar.length
      ? ` (${disAdlar
          .map((a) => {
            const ref = hucreler[sicakHucreler[0]];
            return t(`${texAd(a)} = ${sayi(ref ? ref.orta[k.adlar.indexOf(a)] : NaN, 3)}`);
          })
          .join(', ')} sabit)`
      : '';
    const icTex = l === 0 ? `f\\,${J !== '1' ? J + '\\,' : ''}` : '(\\ldots)\\,';
    const kisim = `\\int_{${sayi(lo, 3)}}^{${sayi(ust, 3)}} ${icTex} d${texAd(ad(l))} = ${sayi(kp.kesin, 5)}`;
    const ne =
      l === d - 1
        ? d === 1
          ? '<b>İntegral.</b> Elemanlar ' + t(texAd(ad(0))) + ' boyunca birikiyor.'
          : `<b>Dış integral.</b> ${d === 2 ? 'Şerit' : 'Dilim'} ${t(texAd(ad(l)))} boyunca bölgeyi süpürüyor, değerleri birikiyor.`
        : l === 0
          ? `<b>İç integral.</b> Eleman ${t(texAd(ad(0)))} boyunca kayıp toplanıyor${sabit}; sonuç bu ${d === 2 ? 'şeridin' : 'çizginin'} değeri.`
          : `<b>Orta integral.</b> Çizgiler ${t(texAd(ad(l)))} boyunca dizilip bir dilim oluşturuyor${sabit}.`;
    anlatimEl.innerHTML =
      `${ne} Buraya kadar: ${t(kisim)}; kutularda ${t(sayi(kp.kutu, 5))}.` +
      ` ${l === d - 1 ? 'Bütün integral' : 'Tamamı'} ${t(sayi(kp.tam, 6))}.`;
  }

  // ---------- Panel ----------
  function sonucYaz(yaklasik: boolean) {
    const k = kA!;
    const ornek = IORNEKLER.find((o) => tanimEsit(o.tanim, A));
    const rA = riemannAktif();
    const satir = (x: string) => `<div class="satir">${tex(x)}</div>`;
    const ak = kesinAktif();
    if (hudYer) hudYaz(hudYer, { I: kesin.A, n, rt: rA, fark: rA - ak });
    sonucEl.innerHTML =
      satir(`\\renk{sonuc}{I} = ${sayi(kesin.A, 10)}`) +
      (aktif === kB ? `<small>Elemanlar yeni sırayla dilimleniyor; Riemann toplamı da o sırayla.</small>` : '') +
      satir(`\\text{Riemann } (n = ${n}): \\; ${sayi(rA, 8)}`) +
      satir(`\\text{fark}: \\; ${sayi(rA - ak, 3)}`) +
      (ornek?.kapali ? satir(`\\text{bilinen: } ${ornek.kapali.tex} = ${sayi(ornek.kapali.deger, 10)}`) : '') +
      (ornek?.not ? `<small>${ornek.not}</small>` : '') +
      (yaklasik ? `<span class="uyari">Hesap bütçesi doldu; değer yaklaşık.</span>` : '');
    const J = JAKOBIYEN_TEX[k.sistem];
    const el = A.katlilik === 2 ? 'dA' : 'dV';
    jakEl.innerHTML =
      satir(`J = ${J}, \\qquad ${el} = ${J}\\,${diferansiyelTex(sistemAdlari(A.katlilik, A.sistem))}`) +
      (unut
        ? satir(`\\text{Jakobiyensiz: } ${sayi(kesin.Aunut, 8)} \\;\\color{${KIRMIZI}}{\\neq}\\; ${sayi(kesin.A, 8)}`) +
          `<small>Elemanlar ${tex(diferansiyelTex(sistemAdlari(A.katlilik, A.sistem)).replace(/d/g, '\\Delta '))} boyunda sayıldı. Sahnede kırmızı ${A.katlilik === 2 ? 'kare' : 'küp'} seçili elemanların varsayılan boyunu, turuncu eleman gerçek boyunu gösteriyor: ${tex(J)} çarpanının 1'den küçük olduğu yerde varsayılan boy fazla, büyük olduğu yerde eksik. Farkı bu çarpan kapatıyor.</small>`
        : `<small>Eğri koordinatta eleman ${tex(diferansiyelTex(sistemAdlari(A.katlilik, A.sistem)))} kutusu değil; kenarları ${tex(kenarTex(A.katlilik, A.sistem).join(',\\;'))}. Çarpımları ${tex(J)} çarpanını getiriyor.</small>`);
    unutD.setAttribute('aria-pressed', String(unut));
  }
  function riemannAktif() {
    return hucreler.reduce((t, h) => t + h.f * h.J * h.olcu, 0);
  }
  function karsilastirmaYaz() {
    if (!B || !siraKutu.open) {
      karsEl.innerHTML = '';
      return;
    }
    if (!kB) {
      karsEl.innerHTML = '<small>Yeni sıranın sınırlarını yazınca iki bölge karşılaştırılacak.</small>';
      return;
    }
    const satir = (x: string) => `<div class="satir">${tex(x)}</div>`;
    const ayni = kars && kars.noktalar.every((p) => p.kod === 1);
    const top = kars ? kars.ortakOlcu + kars.farkOlcu : 0;
    karsEl.innerHTML =
      satir(`\\text{asıl: } ${sayi(kesin.A, 9)} \\qquad \\text{yeni: } ${sayi(kesin.B, 9)}`) +
      satir(`\\text{fark: } ${sayi(kesin.B - kesin.A, 3)}`) +
      (ayni
        ? `<small>Bölgeler aynı: ızgaradaki bütün noktalar iki bölgede de var.</small>`
        : `<small><b class="kirmizi">Kırmızı</b> sadece asıl bölgede, <b class="mor">mor</b> sadece yeni bölgede. Farklı kısım yaklaşık ${tex(sayi(kars!.farkOlcu, 3))} (${duz((100 * kars!.farkOlcu) / (top || 1), 2)}%).</small>`);
  }

  // ---------- Grafikler ----------
  function grafikleriCiz() {
    riemannGrafigi();
    seritGrafigi();
  }
  function riemannGrafigi() {
    const x = grafikR.getContext('2d');
    if (!x || !grafikR.clientWidth) return;
    const [w, h] = tuvalHazirla(grafikR, x);
    if (!seri.length || !aktif) return;
    const hedef = kesinAktif();
    const ys = [...seri.map((o) => o.toplam).filter(Number.isFinite), hedef];
    let lo = Math.min(...ys);
    let hi = Math.max(...ys);
    const pay = Math.max((hi - lo) * 0.15, Math.abs(hedef) * 0.02, 1e-6);
    lo -= pay;
    hi += pay;
    const nMax = N_EN_COK[A.katlilik];
    const e = new Eksen({ x: [0, nMax * 1.02], y: [lo, hi], bosluk: [16, 8, 20, 50] }).boyut(w, h);
    e.ciz(x, R, { xAd: 'n' });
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
    seri.forEach((o, i) => (i ? x.lineTo(e.px(o.n), e.py(o.toplam)) : x.moveTo(e.px(o.n), e.py(o.toplam))));
    x.stroke();
    for (const o of seri) e.nokta(x, o.n, o.toplam, R.sicak, 2.2);
    x.strokeStyle = R.metin;
    x.globalAlpha = 0.5;
    x.beginPath();
    x.moveTo(e.px(n), e.ust);
    x.lineTo(e.px(n), e.alt);
    x.stroke();
    x.globalAlpha = 1;
    x.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    x.textAlign = 'left';
    x.fillStyle = R.sicak;
    x.fillText('Riemann toplamı', e.sol + 4, 11);
    x.fillStyle = R.vurgu2;
    x.fillText('kesin değer', e.sol + 12 + x.measureText('Riemann toplamı').width, 11);
  }
  function seritGrafigi() {
    const x = grafikS.getContext('2d');
    if (!x || !grafikS.clientWidth) return;
    const [w, h] = tuvalHazirla(grafikS, x);
    if (!aktif || !G.v.length) {
      seritNot.textContent = '';
      return;
    }
    const k = aktif;
    const d = L();
    const disAd = k.tanim.sira[d - 1];
    const l = d - 1;
    // Riemann şeritleri: dış indeks başına (kutuların toplamı) / Δ
    const seritler = new Array(n).fill(0);
    const sinirlar: [number, number][] = new Array(n);
    for (const c of hucreler) {
      const i = c.no[l];
      const idx = k.sira[l];
      const D = c.ust[idx] - c.alt[idx];
      seritler[i] += (c.f * c.J * c.olcu) / D;
      sinirlar[i] = [c.alt[idx], c.ust[idx]];
    }
    const ys = [0, ...G.G.filter(Number.isFinite), ...seritler];
    let lo = Math.min(...ys);
    let hi = Math.max(...ys);
    const pay = (hi - lo) * 0.1 || 1;
    const xs = [G.v[0], G.v[G.v.length - 1]].sort((a, b) => a - b);
    const e = new Eksen({ x: [xs[0], xs[1] || xs[0] + 1], y: [lo - (lo < 0 ? pay : 0), hi + pay], bosluk: [16, 8, 20, 50] }).boyut(w, h);
    e.ciz(x, R, { xAd: disAd });
    const j = jAl();
    const sonAdim = adim === d;
    // Şerit çubukları
    for (let i = 0; i < n; i++) {
      if (!sinirlar[i]) continue;
      const [a, b] = sinirlar[i];
      const secili = sonAdim ? i <= j : i === secim[l];
      x.fillStyle = sonAdim && i === j ? R.sicak : secili ? R.vurgu : R.soluk;
      x.globalAlpha = secili ? 0.55 : 0.18;
      const y0 = e.py(0);
      const y1 = e.py(seritler[i]);
      x.fillRect(Math.min(e.px(a), e.px(b)), Math.min(y0, y1), Math.abs(e.px(b) - e.px(a)), Math.abs(y1 - y0));
    }
    x.globalAlpha = 1;
    // Kesin eğri G(v)
    x.strokeStyle = R.vurgu2;
    x.lineWidth = 1.8;
    x.beginPath();
    G.v.forEach((v, i) => (i ? x.lineTo(e.px(v), e.py(G.G[i])) : x.moveTo(e.px(v), e.py(G.G[i]))));
    x.stroke();
    x.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    x.textAlign = 'left';
    x.fillStyle = R.vurgu2;
    const egriAd = d === 1 ? 'f(x)' : d === 2 ? `şeridin değeri (${disAd} sabit)` : `dilimin değeri (${disAd} sabit)`;
    x.fillText(egriAd, e.sol + 4, 11);
    seritNot.textContent = d === 1 ? 'altındaki alan = integral' : `altındaki alan = integral · çubuklar: kutuların toplamı`;
  }

  // ---------- Oynatıcı ----------
  function adimDugmeleri() {
    const d = A.katlilik;
    const adlar = d === 1 ? ['Eleman', 'İntegral'] : d === 2 ? ['Eleman', 'İç integral', 'Dış integral'] : ['Eleman', 'İç integral', 'Orta integral', 'Dış integral'];
    adimKap.replaceChildren(
      ...adlar.map((a, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'dugme';
        b.textContent = `${i + 1} · ${a}`;
        b.setAttribute('aria-pressed', String(i === adim));
        b.addEventListener('click', () => {
          durdur();
          adimSec(i);
        });
        return b;
      }),
    );
  }
  function adimSec(i: number) {
    adim = i;
    adimKap.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === adim)));
    const l = seviyeAdim();
    konum = ((secim[l] ?? Math.floor(n / 2)) + 0.5) / n;
    konumG.value = String(konum);
    siniflandir();
    adresYaz();
  }
  let oynuyor = false;
  let kareId = 0;
  let onceki = 0;
  function durdur() {
    oynuyor = false;
    cancelAnimationFrame(kareId);
    oynatD.textContent = 'Oynat';
    oynatD.setAttribute('aria-pressed', 'false');
  }
  function oynat() {
    if (oynuyor) return durdur();
    oynuyor = true;
    oynatD.textContent = 'Durdur';
    oynatD.setAttribute('aria-pressed', 'true');
    if (konum >= 0.999 && adim === A.katlilik) adimSec(0);
    if (konum >= 0.999) konum = 0;
    onceki = performance.now();
    const sure = animAcik() ? 3.2 : 1.6;
    const kare = (simdi: number) => {
      if (!oynuyor) return;
      const dt = Math.min(0.1, (simdi - onceki) / 1000);
      onceki = simdi;
      konum = Math.min(1, konum + dt / sure);
      konumG.value = String(konum);
      siniflandir();
      if (konum >= 1) {
        if (adim < A.katlilik) {
          adimSec(adim + 1);
          konum = 0;
          konumG.value = '0';
          siniflandir();
        } else return durdur();
      }
      kareId = requestAnimationFrame(kare);
    };
    kareId = requestAnimationFrame(kare);
  }

  // ---------- Katmanlar ----------
  function katmanlariYaz() {
    const karsAcik = acik.has('karsilastir') && !!kars;
    $$<HTMLButtonElement>('[data-katman]').forEach((d) => d.setAttribute('aria-pressed', String(acik.has(d.dataset.katman as Katman))));
    gruplar.bolge.visible = acik.has('bolge');
    // 1B'de "yüzey" grubu f'nin eğrisi; hep görünür.
    gruplar.yuzey.visible = L() === 1 || (acik.has('yuzey') && !karsAcik && L() === 2);
    gruplar.yogunluk.visible = acik.has('yogunluk') && !karsAcik;
    gruplar.eleman.visible = acik.has('eleman') && !karsAcik;
    gruplar.kenar.visible = gruplar.eleman.visible;
    gruplar.unut.visible = unut && !karsAcik;
    gruplar.karsilastir.visible = karsAcik;
    iste();
  }

  // ---------- Adres ----------
  function adresYaz() {
    const p = new URLSearchParams();
    p.set('k', String(A.katlilik));
    p.set('s', A.sistem);
    p.set('f', fKutu.value);
    p.set('o', A.sira.join(','));
    for (const a of A.sira) {
      p.set(`A.${a}0`, A.sinirlar[a]?.[0] ?? '');
      p.set(`A.${a}1`, A.sinirlar[a]?.[1] ?? '');
    }
    if (B && siraKutu.open) {
      p.set('ob', B.sira.join(','));
      for (const a of B.sira) {
        p.set(`B.${a}0`, B.sinirlar[a]?.[0] ?? '');
        p.set(`B.${a}1`, B.sinirlar[a]?.[1] ?? '');
      }
      if (gorunum === 'B') p.set('g', 'B');
    }
    p.set('n', String(n));
    if (adim) p.set('adim', String(adim));
    if (unut) p.set('unut', '1');
    kab.yaz(p);
  }

  // ---------- Olaylar ----------
  fKutu.addEventListener('input', () => {
    A.f = fKutu.value;
    ornekSecimYaz();
    planla();
  });
  ornekSec?.addEventListener('change', () => {
    const o = IORNEKLER.find((x) => x.id === ornekSec.value);
    if (o) {
      durdur();
      const kameraDegisir = (o.tanim.katlilik === 1) !== (A.katlilik === 1);
      adim = Math.min(adim, o.tanim.katlilik);
      tanimYukle(o.tanim);
      if (kameraDegisir) s?.kameraGit(kameraKonumu(), [0, 0, 0.4], 0.9);
    }
  });
  $$<HTMLButtonElement>('[data-katlilik-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      const k = +d.dataset.katlilikSec! as Katlilik;
      if (k === A.katlilik) return;
      durdur();
      sistemSec(SISTEMLER_K[k].includes(A.sistem) ? A.sistem : 'kartezyen', k);
    }),
  );
  siraSec.A.addEventListener('change', () => {
    A.sira = siraSec.A.value.split(',');
    if (B && B.sira.join() === A.sira.join()) bBaslat();
    siraSecenekleri();
    sinirSatirlari('A');
    sinirSatirlari('B');
    ornekSecimYaz();
    hesapla();
  });
  siraSec.B.addEventListener('change', () => {
    bBaslat(siraSec.B.value.split(','));
    sinirSatirlari('B');
    hesapla();
  });
  siraKutu.addEventListener('toggle', () => {
    if (siraKutu.open && !B) {
      bBaslat();
      siraSecenekleri();
      sinirSatirlari('B');
    }
    if (!siraKutu.open) gorunum = 'A';
    hesapla();
  });
  $$<HTMLButtonElement>('[data-gorunum]').forEach((d) =>
    d.addEventListener('click', () => {
      gorunum = d.dataset.gorunum as 'A' | 'B';
      $$<HTMLButtonElement>('[data-gorunum]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.gorunum === gorunum)));
      if (gorunum === 'B' && acik.has('karsilastir')) acik.delete('karsilastir');
      hesapla();
    }),
  );
  unutD.addEventListener('click', () => {
    unut = !unut;
    sonucYaz(false);
    unutKur();
    katmanlariYaz();
    adresYaz();
  });
  $$<HTMLButtonElement>('[data-katman]').forEach((d) =>
    d.addEventListener('click', () => {
      const k = d.dataset.katman as Katman;
      if (acik.has(k)) acik.delete(k);
      else acik.add(k);
      katmanlariYaz();
    }),
  );
  konumG.addEventListener('input', () => {
    durdur();
    konum = +konumG.value;
    siniflandir();
  });
  nG.addEventListener('input', () => {
    const eski = n;
    n = +nG.value;
    nC.textContent = String(n);
    secim = secim.map((x) => kis(Math.round(((x + 0.5) / eski) * n - 0.5), 0, n - 1));
    parcaOnbellek.clear();
    hucreleriKur();
    if (kA) sonucYaz(false);
    adresYaz();
  });
  oynatD.addEventListener('click', oynat);
  $('[data-is="bastan"]')?.addEventListener('click', () => {
    durdur();
    adim = sayfaAyari.adim;
    konum = 0.5;
    siraKutu.open = sayfaAyari.sira;
    tanimYukle(ornekBas.tanim);
    s?.kameraGit(kameraKonumu(), [0, 0, 0.4], 0.9);
  });
  const kameraKonumu = (): V3 => (A.katlilik === 1 ? [0.4, -9, 1.6] : [6.5, -6, 5]);
  const boyutIzle = new ResizeObserver(() => grafikleriCiz());
  boyutIzle.observe(grafikR);
  boyutIzle.observe(grafikS);

  // ---------- Başla ----------
  girdileriYaz();
  hesapla();
  adimSec(adim);
  if (A.katlilik === 1) s?.kameraGit(kameraKonumu(), [0, 0, 0.4], 0.01);
  kok.classList.add('hazir');

  return () => {
    durdur();
    boyutIzle.disconnect();
    s?.yokEt();
  };
}
