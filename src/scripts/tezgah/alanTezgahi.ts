// Alan tezgâhının 3B ve panel tarafı. AlanTezgahi.astro bileşeni ekrana yaklaşınca bu dosyayı
// (ve Three.js'i) yükler ve kur(kok, ayar) çağırır.
//
// Akış: kutulara yazılan ifade → alanDerle (alan.ts) → kartezyen f(p) ya da F(p) → katmanlar.
// Hesap alan.ts'te (saf), ızgarada yürüme yuruyus.ts'te, 3B yapı taşları sahne3b/alan3b.ts'te.
// Ne değişirse sadece ona bağlı katman yeniden çizilir: P sürüklenince kutu, halka ve panel;
// kesit kaydırılınca renk haritası ve konturlar; alan değişince hepsi.
import katex from 'katex';
import {
  sahneKur,
  webglVar,
  eksenler,
  izgara,
  nokta,
  etiket,
  ok,
  daire,
  yuzey,
  egriKutu,
  surukle3B,
  okIzgarasi,
  cizgiParcalari,
  dokuluDuzlem,
  ucgenYuzey,
  parcaciklar,
  cark,
  inceIzgara,
  pusulaHalkasi,
  STIL,
  THREE,
  type Sahne3B,
  type SurukleMod,
  type Cark,
} from '../sahne3b';
import { rk4 } from '../sim/ode';
import { tuvalHazirla, Eksen } from '../sim/grafik';
import { animAcik } from '../ayarlar.js';
import {
  alanDerle,
  noktada,
  sistemdeYaz,
  sistemDegistir,
  sistemTekil,
  ucSistemde,
  kutuAkisi,
  kutuSiniri,
  kutuSerisi,
  halkaDolasimi,
  halkaSerisi,
  izgaraKur,
  vektorOrnekle,
  skalerOrnekle,
  izgaradanF,
  izgaradanDiv,
  yuzdelik,
  ORNEKLER,
  type Alan,
  type AlanTanim,
  type Mod,
  type VektorIzgara,
} from './alan';
import { konturlar, esDegerYuzey } from './yuruyus';
import { sistemde, kartezyene, birimVektorler, KOORDINAT_ADLARI, BIRIM_ADLARI, SISTEMLER, boy, type Sistem, type V3 } from './koordinat';
import { kabuk, sayilarOku, sayilarYaz } from './kabuk';
import { formulAyari } from '../gorsel/formul';
import { hudKutusu, hudYaz, hudOlcek } from '../gorsel/hud';

export type AlanKatman = 'kontur' | 'renk' | 'esdeger' | 'gradyan' | 'ok' | 'parcacik' | 'cark' | 'kutu' | 'halka';
const SKALER_KATMANLAR: AlanKatman[] = ['renk', 'kontur', 'gradyan', 'esdeger'];
const VEKTOR_KATMANLAR: AlanKatman[] = ['ok', 'parcacik', 'cark', 'kutu', 'halka'];

export interface AlanAyar {
  ornek: string;
  katmanlar: AlanKatman[];
  nokta: V3;
  kilit: boolean;
}

const L = 3; // çizim küpü [−L, L]³
const DERECE = 180 / Math.PI;
const HIZ = 0.9; // tipik büyüklükteki alanda parçacık hızı (birim/saniye)
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const v3 = (p: ArrayLike<number>) => new THREE.Vector3(p[0], p[1], p[2]);
const aciMi = (S: Sistem, i: number) => (S === 'silindirik' && i === 1) || (S === 'kuresel' && i > 0);

/** LaTeX sayı: 4 anlamlı basamak, çok büyük/küçükte 10'un kuvveti; ölçeğe göre gürültü 0 yazılır. */
function sayi(x: number, olcek = 1, b = 4): string {
  if (!Number.isFinite(x)) return '\\text{—}';
  if (Math.abs(x) < 1e-7 * Math.max(olcek, 1e-6)) return '0';
  const a = Math.abs(x);
  if (a >= 1e5 || a < 1e-3) {
    const [m, e] = x.toExponential(b - 1).split('e');
    return `${m.replace(/\.?0+$/, '')}\\times 10^{${+e}}`;
  }
  const s = x.toPrecision(b);
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}
/** Düz yazı sayı (HUD yazısı için). */
const sayiDuz = (x: number, olcek = 1) =>
  sayi(x, olcek, 4)
    .replace('\\times 10^{', '×10^')
    .replace('}', '')
    .replace('\\text{—', '—')
    .replace('-', '−');
// v0.11: formüller renk sözlüğü makrolarını (\renk, \parca) tanır
const tex = (s: string) => katex.renderToString(s, formulAyari(false));

/** Bileşenleri o sistemin birim vektörleriyle LaTeX'te yazar: 1.2 r̂ − 0.4 θ̂ (sıfırlar atlanır). */
function vektorTex(S: Sistem, v: V3, olcek: number): string {
  const parcalar = v
    .map((x, i) => ({ s: sayi(x, olcek), ad: BIRIM_ADLARI[S][i] }))
    .filter((p) => p.s !== '0')
    .map((p, i) => (i > 0 && !p.s.startsWith('-') ? '+ ' : '') + `${p.s}\\,${p.ad}`);
  return parcalar.length ? parcalar.join(' ') : '\\vec 0';
}

// Renk rampası (skaler değer → renk): koyu mor → mavi → camgöbeği → yeşil → sarı. Algısal olarak düzgün artar.
// Büyüklük rampası (v0.11): paletin ikincil renginden altına; kurulumda paletten okunur
// (rampaKur). Varsayılan altın gece paletindeki değerler.
let RAMPA = ['#2b2160', '#e25aa8', '#f2b544', '#fff1c9'].map((c) => new THREE.Color(c));
function rampaKur(R: { vurgu2: string; sicak: string }) {
  RAMPA = ['#2b2160', R.vurgu2, R.sicak, '#fff1c9'].map((c) => new THREE.Color(c));
}
function rampa(t: number, c = new THREE.Color()): THREE.Color {
  const x = kis(t, 0, 1) * (RAMPA.length - 1);
  const i = Math.min(RAMPA.length - 2, Math.floor(x));
  return c.copy(RAMPA[i]).lerp(RAMPA[i + 1], x - i);
}

/** Sıralı dizide değerin sırası (0..1): renk haritası "değerin kaçıncı yüzdelikte olduğu"na göre boyar. */
function sira(sirali: Float32Array, x: number): number {
  let a = 0;
  let b = sirali.length - 1;
  if (b <= 0) return 0.5;
  while (a < b) {
    const m = (a + b) >> 1;
    if (sirali[m] < x) a = m + 1;
    else b = m;
  }
  return a / (sirali.length - 1);
}

function adrestenAyar(ayar: AlanAyar, u: URLSearchParams | null): { ayar: AlanAyar; tanim?: AlanTanim } {
  if (!u) return { ayar };
  const P = sayilarOku(u.get('P')) as V3 | null;
  const katman = u.get('katman');
  const yeni: AlanAyar = {
    ornek: ayar.ornek,
    nokta: P ?? ayar.nokta,
    katmanlar: katman === null ? ayar.katmanlar : (katman.split(',').filter((k) => [...SKALER_KATMANLAR, ...VEKTOR_KATMANLAR].includes(k as AlanKatman)) as AlanKatman[]),
    kilit: u.has('kilit') ? u.get('kilit') === '1' : ayar.kilit,
  };
  const mod = u.get('mod');
  const sis = u.get('sistem');
  if ((mod === 'skaler' || mod === 'vektor') && SISTEMLER.includes(sis as Sistem)) {
    const ifadeler = mod === 'skaler' ? [u.get('f') ?? ''] : [u.get('F1') ?? '', u.get('F2') ?? '', u.get('F3') ?? ''];
    return { ayar: yeni, tanim: { mod, sistem: sis as Sistem, ifadeler } };
  }
  return { ayar: yeni };
}

export async function kur(kok: HTMLElement, sayfaAyari: AlanAyar) {
  const kab = kabuk(kok);
  const { ayar, tanim: adresTanim } = adrestenAyar(sayfaAyari, kab.oku());
  const kabukEl = kok.closest<HTMLElement>('[data-arac]') ?? kok;
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];

  // ---------- Girdi durumu ----------
  const ornekSec = kabukEl.querySelector<HTMLSelectElement>('[data-ornek]');
  const ifadeKutulari = $$<HTMLInputElement>('[data-ifade]').sort((a, b) => +a.dataset.ifade! - +b.dataset.ifade!);
  const hataKutulari = $$<HTMLPreElement>('[data-hata]').sort((a, b) => +a.dataset.hata! - +b.dataset.hata!);
  const bas = ORNEKLER.find((o) => o.id === ayar.ornek) ?? ORNEKLER[0];
  let mod: Mod = bas.tanim.mod;
  let sistem: Sistem = bas.tanim.sistem;
  /** Her modun son yazılan ifadeleri (mod değiştirince kaybolmasın). */
  const yazilan = { skaler: ['x^2 + y^2 - z^2'], vektor: ['-y', 'x', '0'] };
  function tanimYukle(t: AlanTanim) {
    mod = t.mod;
    sistem = t.sistem;
    yazilan[t.mod] = [...t.ifadeler];
    if (t.mod === 'skaler') ifadeKutulari[0].value = t.ifadeler[0] ?? '';
    else for (let i = 0; i < 3; i++) ifadeKutulari[i + 1].value = t.ifadeler[i] ?? '';
  }
  tanimYukle(adresTanim ?? bas.tanim);
  if (ornekSec) ornekSec.value = adresTanim ? ornekBul(adresTanim) : bas.id;

  function ornekBul(t: AlanTanim): string {
    const o = ORNEKLER.find(
      (o) => o.tanim.mod === t.mod && o.tanim.sistem === t.sistem && o.tanim.ifadeler.every((x, i) => x === (t.ifadeler[i] ?? '').trim()),
    );
    return o?.id ?? '';
  }
  const tanimAl = (): AlanTanim => ({
    mod,
    sistem,
    ifadeler: mod === 'skaler' ? [ifadeKutulari[0].value] : ifadeKutulari.slice(1).map((k) => k.value),
  });

  const acik = new Set<AlanKatman>(ayar.katmanlar);
  let P: V3 = [...ayar.nokta];
  let kilit = ayar.kilit;
  if (kilit) P[2] = 0;
  let surMod: SurukleMod = 'yatay';
  let shift = false;
  let alan: Alan | null = null;
  const kesit = { konum: 0, egim: 0, yon: 0 };
  let seviye = 0.5;
  let yuzeySayisi = 1;
  let yogunluk = 7;
  let okBoyu = 1;
  let olcekModu: 'oto' | 'dogrusal' | 'log' = 'oto';
  let kutuBoyu = 0.6;
  let halkaBoyu = 0.6;
  let normalSecim: number = 2; // 0, 1, 2: seçili sistemin birim vektörleri; 3: curl yönü
  let ucAcik = false;
  let akisAcik = animAcik();

  // ---------- Yardımcı: DOM ----------
  const onizleme = $('[data-onizleme]')!;
  const degerlerEl = $('[data-degerler]')!;
  const uyariEl = $('[data-uyari]')!;
  const ucEl = $('[data-uc]')!;
  const pKutulari = $$<HTMLInputElement>('[data-p]').sort((a, b) => +a.dataset.p! - +b.dataset.p!);
  const pBirim = $$('[data-p-birim]').sort((a, b) => +a.dataset.pBirim! - +b.dataset.pBirim!);
  const kutuPanel = $('[data-panel="kutu"]')!;
  const halkaPanel = $('[data-panel="halka"]')!;
  const akilarEl = $('[data-akilar]')!;
  const kutuSonucEl = $('[data-kutu-sonuc]')!;
  const halkaSonucEl = $('[data-halka-sonuc]')!;
  const kutuGrafik = $<HTMLCanvasElement>('[data-kutu-grafik]')!;
  const halkaGrafik = $<HTMLCanvasElement>('[data-halka-grafik]')!;
  const normalSecici = $('[data-normal-secici]')!;
  const olcekD = $<HTMLButtonElement>('[data-is="olcek"]');
  const olcekNot = $('[data-olcek-not]');
  const akisD = $<HTMLButtonElement>('[data-is="akis"]');
  const kilitD = $<HTMLButtonElement>('[data-is="kilit"]');
  const modD = $<HTMLButtonElement>('[data-is="mod"]');
  const SISTEM_ADI: Record<Sistem, string> = { kartezyen: 'kartezyen', silindirik: 'silindirik', kuresel: 'küresel' };

  // ---------- Sahne ----------
  const kap = $('[data-sahne]')!;
  const webgl = webglVar();
  let s: Sahne3B | null = null;
  if (!webgl) kap.querySelector('.at-yukleniyor')!.textContent = 'Bu tarayıcı WebGL çizemiyor; P noktasındaki değerleri panelden hesaplayabilirsin.';
  else {
    s = sahneKur(kap, { kamera: { konum: [7.6, 4.4, 5.2], hedef: [0, 0, 0] }, yakinlik: [3, 26] });
    kap.querySelector('.at-yukleniyor')?.remove();
  }
  const R = s?.renk ?? { metin: '#ddd', soluk: '#889', cizgi: '#334', vurgu: '#7de1ff', vurgu2: '#9d8cff', sicak: '#ffb36b', zemin: '#04050b' };
  rampaKur(R);
  const renk = (c: string) => new THREE.Color(c);
  const RENK = { vurgu: renk(R.vurgu), vurgu2: renk(R.vurgu2), sicak: renk(R.sicak), metin: renk(R.metin), soluk: renk(R.soluk) };

  // Kalıcı nesneler
  const skalerGrup = new THREE.Group();
  const vektorGrup = new THREE.Group();
  const pGrup = new THREE.Group();
  const duzlem = dokuluDuzlem(96, 0.82);
  const gradOklari = okIzgarasi(200);
  const okIz = okIzgarasi(1400);
  const parcacikEnCok = matchMedia('(pointer: coarse)').matches || innerWidth < 700 ? 700 : 2600;
  const akis = parcaciklar(parcacikEnCok);
  let konturNesne: THREE.LineSegments | null = null;
  let kesitCerceve: THREE.Line | null = null;
  const esdegerGrup = new THREE.Group();
  const carkGrup = new THREE.Group();
  const kutuGrup = new THREE.Group();
  const halkaGrup = new THREE.Group();
  const pNokta = nokta([0, 0, 0], R.vurgu, 0.075);
  const pEtiket = etiket('P', [0, 0, 0], { renk: R.vurgu });
  const tutamak = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  if (s) {
    // Çizim küpünün kenarları
    const kose: number[] = [];
    for (const a of [-L, L])
      for (const b of [-L, L]) {
        kose.push(-L, a, b, L, a, b, a, -L, b, a, L, b, a, b, -L, a, b, L);
      }
    // v0.11 3B stili: soluk ince ızgara, çok soluk küp kenarları, tabanda açı işaretli pusula halkası
    s.sahne.add(eksenler(3, { eksi: 3 }), inceIzgara(6, 0.5), cizgiParcalari(kose, R.soluk, STIL.izgara), pusulaHalkasi(L * 1.55, R.soluk, { yukseklik: -L, opaklik: 0.3 }));
    skalerGrup.add(duzlem.nesne, gradOklari.nesne, esdegerGrup);
    vektorGrup.add(okIz.nesne, akis.nesne, carkGrup);
    pGrup.add(pNokta, pEtiket, tutamak, kutuGrup, halkaGrup);
    s.sahne.add(skalerGrup, vektorGrup, pGrup);
  }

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
  const iste = () => s?.iste();

  // ---------- Derleme ----------
  let vIz: VektorIzgara | null = null;
  let skalerIz: { deger: Float32Array; n: number } | null = null;

  function derleVeCiz() {
    const t = tanimAl();
    const { alan: yeni, hatalar } = alanDerle(t);
    const kutuNo = (i: number) => (mod === 'skaler' ? 0 : i + 1);
    ifadeKutulari.forEach((k) => k.classList.remove('hatali'));
    hataKutulari.forEach((h) => (h.hidden = true));
    for (const h of hatalar) {
      const n = kutuNo(h.kutu);
      ifadeKutulari[n].classList.add('hatali');
      hataKutulari[n].textContent = h.hata.goster();
      hataKutulari[n].hidden = false;
    }
    if (!yeni) {
      onizleme.innerHTML = '';
      return;
    }
    alan = yeni;
    yazilan[mod] = [...t.ifadeler];
    onizlemeYaz();
    vIz = alan.F ? vektorOrnekle(alan.F, izgaraKur(L, 23)) : null;
    skalerIz = null;
    hepsiniCiz();
    adresYaz();
  }

  function onizlemeYaz() {
    if (!alan) return;
    if (alan.f) {
      onizleme.innerHTML = tex(`f = ${alan.latex[0]}`);
      return;
    }
    if (alan.tekSatir) {
      onizleme.innerHTML = tex(`\\vec F = ${alan.latex[0]}`) + (sistem !== 'kartezyen' ? ` <small class="soluk">(${SISTEM_ADI[sistem]} birim vektörlerle)</small>` : '');
      return;
    }
    const parca = alan.latex
      .map((l, i) => ({ l, ad: BIRIM_ADLARI[sistem][i] }))
      .filter((p) => p.l !== '0')
      .map((p, i) => {
        // Tek terimse (x, -y, 2, \frac{1}{r^{2}}) parantezsiz yaz; toplamsa parantez içine al
        const tek = /^-?(?:[\w.]+|\\frac\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})$/.test(p.l);
        const terim = p.l === '1' ? p.ad : p.l === '-1' ? `-${p.ad}` : `${tek ? p.l : `\\left(${p.l}\\right)`}\\,${p.ad}`;
        return (i > 0 && !terim.startsWith('-') ? '+ ' : '') + terim;
      });
    onizleme.innerHTML = tex(`\\vec F = ${parca.length ? parca.join(' ') : '\\vec 0'}`);
  }

  // ---------- Panel: P'deki değerler ----------
  function pKutulariniYaz(yazilanKutu?: HTMLInputElement) {
    const q = sistemde(sistem, P);
    pKutulari.forEach((k, i) => {
      if (k !== yazilanKutu) k.value = aciMi(sistem, i) ? (q[i] * DERECE).toFixed(1) : q[i].toFixed(2);
      k.disabled = kilit && ((sistem !== 'kuresel' && i === 2) || (sistem === 'kuresel' && i === 1));
      pBirim[i].textContent = aciMi(sistem, i) ? `° · ${q[i].toFixed(3)} rad` : '';
    });
    $('[data-p-sistem]')!.textContent = SISTEM_ADI[sistem];
  }

  // v0.11 · HUD: P'deki canlı sayılar sahnenin altında (P sürüklenirken akar)
  const hudYer = kok.querySelector<HTMLElement>('[data-hud-yer]');
  function hudGuncelle(n: ReturnType<typeof noktada>) {
    if (!hudYer || !alan) return;
    const skaler = !!alan.f;
    if (hudYer.dataset.tur !== (skaler ? 'f' : 'F')) {
      hudYer.dataset.tur = skaler ? 'f' : 'F';
      hudYer.replaceChildren(
        skaler
          ? hudKutusu("P'de f", [{ ad: 'f(P)', id: 'deger', sonuc: true }, { ad: '∇²f', id: 'lap' }], { nokta: 'var(--r-sonuc)' })
          : hudKutusu("P'de F", [{ ad: '|F|', id: 'deger', sonuc: true }, { ad: '∇·F', id: 'div' }], { nokta: 'var(--r-aki)', olcek: 'div' }),
        skaler
          ? hudKutusu('Gradyan', [{ ad: '|∇f|', id: 'grad' }], { nokta: 'var(--r-gradyan)' })
          : hudKutusu('Dönme', [{ ad: '|∇×F|', id: 'curl' }], { nokta: 'var(--r-rotasyonel)' }),
      );
    }
    const t = (x: number | undefined) => (n.tekil || x === undefined ? '—' : x);
    if (skaler) hudYaz(hudYer, { deger: n.deger ?? '—', lap: t(n.lap), grad: n.tekil ? '—' : boy(n.grad!) });
    else {
      hudYaz(hudYer, { deger: n.vektor ? boy(n.vektor) : '—', div: t(n.div), curl: n.tekil ? '—' : boy(n.curl!) });
      if (!n.tekil) hudOlcek(hudYer, 'div', 0.5 + 0.5 * Math.tanh(n.div! / 2));
    }
  }

  function panelYaz() {
    uyariEl.textContent = '';
    if (!alan) {
      degerlerEl.innerHTML = '';
      return;
    }
    const n = noktada(alan, P);
    const eksende = sistemTekil(sistem, P);
    const S: Sistem = eksende ? 'kartezyen' : sistem;
    const satir = (t: string) => `<div class="satir">${tex(t)}</div>`;
    const notlar: string[] = [];
    if (n.tekil) notlar.push(`${n.neden} Değer yazılmadı.`);
    if (eksende && sistem !== 'kartezyen')
      notlar.push(`P z ekseninin üstünde: φ${sistem === 'kuresel' ? ' (ve θ)' : ''} burada tanımsız, ${SISTEM_ADI[sistem]} birim vektörlerin yönü belirsiz. Bileşenler kartezyende yazıldı.`);
    let html = '';
    if (alan.f) {
      if (n.deger !== undefined && Number.isFinite(n.deger)) html += satir(`f(P) = ${sayi(n.deger)}`);
      if (!n.tekil) {
        const ol = Math.abs(n.deger!) + boy(n.grad!);
        html += satir(`\\renk{gradyan}{\\nabla f} = ${vektorTex(S, sistemdeYaz(S, P, n.grad!), ol)}`);
        html += satir(`|\\nabla f| = ${sayi(boy(n.grad!), ol)}`);
        html += satir(`\\nabla^2 f = ${Number.isFinite(n.lap!) ? sayi(n.lap!, ol) : '\\text{güvenilir değil}'}`);
      }
    } else {
      if (n.vektor) {
        const ol = boy(n.vektor);
        html += satir(`\\vec F(P) = ${vektorTex(S, sistemdeYaz(S, P, n.vektor), ol)}`);
      }
      if (!n.tekil) {
        const ol = boy(n.vektor!) + Math.abs(n.div!) + boy(n.curl!);
        html += satir(`\\renk{aki}{\\nabla\\cdot\\vec F} = ${sayi(n.div!, ol)}`);
        html += satir(`\\renk{rotasyonel}{\\nabla\\times\\vec F} = ${vektorTex(S, sistemdeYaz(S, P, n.curl!), ol)}`);
        html += satir(`|\\nabla\\times\\vec F| = ${sayi(boy(n.curl!), ol)}`);
      }
    }
    degerlerEl.innerHTML = html;
    uyariEl.textContent = notlar.join(' ');
    hudGuncelle(n);
    if (ucAcik) ucYaz();
  }

  function ucYaz() {
    if (!alan) return;
    const u = ucSistemde(alan, P);
    const n = noktada(alan, P);
    const ol = (n.vektor ? boy(n.vektor) : Math.abs(n.deger ?? 0)) + 1e-3;
    const v = (x: V3) => `(${x.map((y) => sayiDuz(y, ol)).join(', ')})`;
    const ad = (S: Sistem) => `${S === 'kartezyen' ? 'Kartezyen' : S === 'silindirik' ? 'Silindirik' : 'Küresel'} <small>(${KOORDINAT_ADLARI[S].map((x) => x.replace('\\varphi', 'φ').replace('\\theta', 'θ')).join(', ')})</small>`;
    let html: string;
    if (alan.f) {
      html = `<table><thead><tr><th>Sistem</th><th>${tex('\\nabla f')} bileşenleri</th><th>${tex('\\nabla^2 f')}</th></tr></thead><tbody>`;
      for (const S of SISTEMLER) {
        const r = u[S];
        html += r.tekil
          ? `<tr><td>${ad(S)}</td><td colspan="2"><small>Bu sistemde P tekil (eksen ya da merkez).</small></td></tr>`
          : `<tr><td>${ad(S)}</td><td>${v(r.bilesen)}</td><td>${sayiDuz(r.lap!, ol)}</td></tr>`;
      }
    } else {
      html = `<table><thead><tr><th>Sistem</th><th>${tex('\\vec F')} bileşenleri</th><th>${tex('\\nabla\\cdot\\vec F')}</th><th>${tex('\\nabla\\times\\vec F')}</th><th>${tex('|\\nabla\\times\\vec F|')}</th></tr></thead><tbody>`;
      for (const S of SISTEMLER) {
        const r = u[S];
        html += r.tekil
          ? `<tr><td>${ad(S)}</td><td colspan="4"><small>Bu sistemde P tekil (eksen ya da merkez).</small></td></tr>`
          : `<tr><td>${ad(S)}</td><td>${v(r.bilesen)}</td><td>${sayiDuz(r.div!, ol)}</td><td>${v(r.curl!)}</td><td>${sayiDuz(boy(r.curl!), ol)}</td></tr>`;
      }
    }
    html += `</tbody></table><small>Her satırda alan o sistemin koordinatları ve birim vektörleriyle yazıldı, türevler o sistemin formülüyle (ölçek çarpanlarıyla) alındı. Bileşenler farklı, ama ${alan.f ? 'Laplasyen ve |∇f|' : 'div ve |curl|'} üç satırda aynı çıkmalı.</small>`;
    ucEl.innerHTML = html;
  }

  // ---------- Skaler: kesit (renk haritası, kontur, gradyan) ----------
  function kesitEksenleri() {
    const eg = kesit.egim / DERECE;
    const yn = kesit.yon / DERECE;
    // n = r̂, e1 = θ̂, e2 = φ̂ (eğim ve yön açılarıyla): e1 × e2 = n
    const n: V3 = [Math.sin(eg) * Math.cos(yn), Math.sin(eg) * Math.sin(yn), Math.cos(eg)];
    const e1: V3 = [Math.cos(eg) * Math.cos(yn), Math.cos(eg) * Math.sin(yn), -Math.sin(eg)];
    const e2: V3 = [-Math.sin(yn), Math.cos(yn), 0];
    const c: V3 = [n[0] * kesit.konum, n[1] * kesit.konum, n[2] * kesit.konum];
    return { n, e1, e2, c };
  }

  function kesitCiz() {
    if (!s) return;
    const goster = mod === 'skaler' && (acik.has('renk') || acik.has('kontur') || acik.has('gradyan'));
    if (konturNesne) {
      skalerGrup.remove(konturNesne);
      temizle(konturNesne);
      konturNesne = null;
    }
    if (kesitCerceve) {
      skalerGrup.remove(kesitCerceve);
      temizle(kesitCerceve);
      kesitCerceve = null;
    }
    duzlem.nesne.visible = false;
    gradOklari.nesne.count = 0;
    if (!goster || !alan?.f) return iste();
    const f = alan.f;
    const { n, e1, e2, c } = kesitEksenleri();
    const N = 96;
    const adim = (2 * L) / (N - 1);
    const yer = (u: number, v: number, kay = 0): V3 => [
      c[0] + u * e1[0] + v * e2[0] + kay * n[0],
      c[1] + u * e1[1] + v * e2[1] + kay * n[1],
      c[2] + u * e1[2] + v * e2[2] + kay * n[2],
    ];
    const deger = new Float32Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = f(yer(-L + i * adim, -L + j * adim));
        deger[i + N * j] = Number.isFinite(x) ? x : NaN;
      }
    const sirali = Float32Array.from(Array.from(deger).filter(Number.isFinite)).sort();

    // Çerçeve
    kesitCerceve = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([yer(-L, -L), yer(L, -L), yer(L, L), yer(-L, L), yer(-L, -L)].map(v3)),
      new THREE.LineBasicMaterial({ color: R.soluk, transparent: true, opacity: 0.45 }),
    );
    skalerGrup.add(kesitCerceve);

    if (acik.has('renk')) {
      const rgba = new Uint8Array(4 * N * N);
      const cc = new THREE.Color();
      for (let m = 0; m < N * N; m++) {
        if (!Number.isFinite(deger[m])) continue;
        rampa(sira(sirali, deger[m]), cc);
        rgba[4 * m] = Math.round(cc.r * 255);
        rgba[4 * m + 1] = Math.round(cc.g * 255);
        rgba[4 * m + 2] = Math.round(cc.b * 255);
        rgba[4 * m + 3] = 255;
      }
      // Doku SRGB; Color doğrusal tutuyor, piksele sRGB yaz
      for (let m = 0; m < N * N; m++)
        for (let k = 0; k < 3; k++) {
          const x = rgba[4 * m + k] / 255;
          rgba[4 * m + k] = Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
        }
      duzlem.guncelle(rgba);
      const mat = new THREE.Matrix4().makeBasis(v3(e1), v3(e2), v3(n));
      duzlem.nesne.matrixAutoUpdate = false;
      duzlem.nesne.matrix.copy(mat).setPosition(v3(c)).multiply(new THREE.Matrix4().makeScale(2 * L * (N / (N - 1)), 2 * L * (N / (N - 1)), 1));
      duzlem.nesne.matrixWorldNeedsUpdate = true;
      duzlem.nesne.visible = true;
    }

    if (acik.has('kontur') && sirali.length) {
      const seviyeler = [...new Set(yuzdelik(sirali, [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]))];
      const parca: number[] = [];
      for (const sv of seviyeler) {
        const seg = konturlar(deger, N, N, sv);
        for (let m = 0; m < seg.length; m += 2) parca.push(...yer(-L + seg[m] * adim, -L + seg[m + 1] * adim, 0.004));
      }
      konturNesne = cizgiParcalari(parca, acik.has('renk') ? '#ffffff' : R.vurgu, acik.has('renk') ? 0.6 : 0.9);
      skalerGrup.add(konturNesne);
    }

    if (acik.has('gradyan')) {
      const M = 9;
      const ar = (2 * L * 0.85) / (M - 1);
      const merkez: number[] = [];
      const yon: number[] = [];
      const boylar: number[] = [];
      for (let j = 0; j < M; j++)
        for (let i = 0; i < M; i++) {
          const p = yer(-L * 0.85 + i * ar, -L * 0.85 + j * ar, 0.01);
          const h = 1e-3 * Math.max(1, boy(p));
          const g = [0, 1, 2].map((k) => {
            const a = [...p] as V3;
            const b = [...p] as V3;
            a[k] += h;
            b[k] -= h;
            return (f(a) - f(b)) / (2 * h);
          }) as V3;
          // Düzlemdeki bileşen: g − (g·n) n (konturlar düzlemde, buna dik)
          const gn = g[0] * n[0] + g[1] * n[1] + g[2] * n[2];
          const d: V3 = [g[0] - gn * n[0], g[1] - gn * n[1], g[2] - gn * n[2]];
          if (!d.every(Number.isFinite)) continue;
          merkez.push(...p);
          yon.push(...d);
          boylar.push(boy(d));
        }
      const [med, ust] = yuzdelik(boylar, [0.5, 0.95]);
      const log = ust > 6 * med;
      const tavan = ar * 0.85;
      const renkler: number[] = [];
      for (let m = 0; m < boylar.length; m++) {
        const b = boylar[m];
        const l = log ? (tavan * Math.log1p(b / (med || 1))) / Math.log1p(ust / (med || 1)) : (tavan * b) / (ust || 1);
        const k = Math.min(l, tavan * 1.2) / (b || 1);
        for (let e = 0; e < 3; e++) yon[3 * m + e] *= k;
        renkler.push(RENK.sicak.r, RENK.sicak.g, RENK.sicak.b);
      }
      gradOklari.guncelle(merkez, yon, renkler, boylar.length, 0.02);
    }
    iste();
  }

  function esdegerCiz() {
    if (!s) return;
    temizle(esdegerGrup);
    if (mod !== 'skaler' || !acik.has('esdeger') || !alan?.f) return iste();
    const NI = 34;
    if (!skalerIz) skalerIz = { deger: skalerOrnekle(alan.f, izgaraKur(L, NI)), n: NI };
    const adim = (2 * L) / (NI - 1);
    const qs = Array.from({ length: yuzeySayisi }, (_, i) => kis(seviye + (i - (yuzeySayisi - 1) / 2) * 0.2, 0.02, 0.98));
    const seviyeler = yuzdelik(skalerIz.deger, qs);
    seviyeler.forEach((sv, i) => {
      const uc = esDegerYuzey(skalerIz!.deger, NI, sv);
      if (!uc.length) return;
      for (let m = 0; m < uc.length; m++) uc[m] = -L + uc[m] * adim;
      esdegerGrup.add(ucgenYuzey(uc, '#' + rampa(qs[i]).getHexString(), 0.42));
    });
    const cikti = kok.querySelector('[data-cikti="seviye"]');
    if (cikti) cikti.textContent = seviyeler.map((x) => sayiDuz(x)).join(' · ');
    iste();
  }

  // ---------- Vektör: ok ızgarası ----------
  let olcekLog = false;
  function okCiz() {
    if (!s) return;
    okIz.nesne.count = 0;
    if (mod !== 'vektor' || !acik.has('ok') || !alan?.F) return iste();
    const F = alan.F;
    const n = yogunluk;
    const A = L * 0.9;
    const ar = (2 * A) / (n - 1);
    const merkez: number[] = [];
    const yon: number[] = [];
    const boylar: number[] = [];
    const katlar = kilit ? [0] : Array.from({ length: n }, (_, k) => -A + k * ar);
    for (const z of katlar)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const p: V3 = [-A + i * ar, -A + j * ar, z];
          const v = F(p);
          if (!v.every(Number.isFinite) || boy(v) > 1e9) continue;
          merkez.push(...p);
          yon.push(...v);
          boylar.push(boy(v));
        }
    const [med, ust, enb] = yuzdelik(boylar, [0.5, 0.95, 1]);
    olcekLog = olcekModu === 'log' || (olcekModu === 'oto' && med > 0 && (ust > 6 * med || enb > 40 * med));
    if (olcekNot) olcekNot.textContent = olcekModu === 'oto' ? (olcekLog ? 'logaritmik (alan çok büyüyor)' : 'doğrusal') : '';
    const tavan = ar * 0.8 * okBoyu;
    const renkler: number[] = [];
    const cc = new THREE.Color();
    const ref = med || 1;
    for (let m = 0; m < boylar.length; m++) {
      const b = boylar[m];
      const t = olcekLog ? Math.log1p(b / ref) / Math.log1p((ust || ref) / ref) : b / (ust || 1);
      const l = Math.min(t, 1.25) * tavan;
      const k = l / (b || 1);
      for (let e = 0; e < 3; e++) yon[3 * m + e] *= k;
      // Renk: küçük → mor, büyük → turuncu
      const rt = Math.log1p(b / ref) / Math.log1p((enb || ref) / ref);
      cc.copy(RENK.vurgu2).lerp(RENK.vurgu, kis(rt * 2, 0, 1)).lerp(RENK.sicak, kis(rt * 2 - 1, 0, 1));
      renkler.push(cc.r, cc.g, cc.b);
    }
    okIz.guncelle(merkez, yon, renkler, boylar.length, 0.012 + 0.006 * (11 - n) / 7);
    iste();
  }

  // ---------- Vektör: parçacıklar ----------
  const pk = {
    konum: new Float32Array(3 * parcacikEnCok),
    yas: new Float32Array(parcacikEnCok),
    omur: new Float32Array(parcacikEnCok),
    hiz: new Float32Array(3 * parcacikEnCok),
    adet: 0,
  };
  let kaynakCdf: Float32Array | null = null;
  let kaynakHucre: Int32Array | null = null;

  function kaynaklariKur() {
    kaynakCdf = null;
    kaynakHucre = null;
    if (!vIz) return;
    // div > 0 olan hücreler kaynak: parçacıkların bir kısmı buralardan, diverjansla orantılı doğar
    const { n, div, tipik, gecersiz } = vIz;
    const hucre: number[] = [];
    const agirlik: number[] = [];
    let toplam = 0;
    for (let m = 0; m < n * n * n; m++) {
      if (gecersiz[m] || !(div[m] > 0)) continue;
      const k = Math.floor(m / (n * n));
      if (kilit && Math.abs(-L + k * vIz.adim) > vIz.adim * 0.6) continue;
      hucre.push(m);
      toplam += div[m];
      agirlik.push(toplam);
    }
    const ortalama = toplam / (kilit ? n * n : n * n * n);
    if (!hucre.length || ortalama < 0.03 * (tipik / L)) return;
    kaynakCdf = Float32Array.from(agirlik.map((a) => a / toplam));
    kaynakHucre = Int32Array.from(hucre);
  }

  function dogur(i: number) {
    const k = pk.konum;
    if (kaynakCdf && kaynakHucre && vIz && Math.random() < 0.7) {
      const r = Math.random();
      let a = 0;
      let b = kaynakCdf.length - 1;
      while (a < b) {
        const m = (a + b) >> 1;
        if (kaynakCdf[m] < r) a = m + 1;
        else b = m;
      }
      const m = kaynakHucre[a];
      const n = vIz.n;
      const ii = m % n;
      const jj = Math.floor(m / n) % n;
      const kk = Math.floor(m / (n * n));
      const j = () => (Math.random() - 0.5) * vIz!.adim;
      k[3 * i] = kis(-L + ii * vIz.adim + j(), -L, L);
      k[3 * i + 1] = kis(-L + jj * vIz.adim + j(), -L, L);
      k[3 * i + 2] = kilit ? 0 : kis(-L + kk * vIz.adim + j(), -L, L);
    } else {
      k[3 * i] = (Math.random() * 2 - 1) * L;
      k[3 * i + 1] = (Math.random() * 2 - 1) * L;
      k[3 * i + 2] = kilit ? 0 : (Math.random() * 2 - 1) * L;
    }
    pk.yas[i] = 0;
    pk.omur[i] = 2.5 + Math.random() * 3;
  }

  function parcaciklariBaslat() {
    pk.adet = mod === 'vektor' && acik.has('parcacik') && vIz ? parcacikEnCok : 0;
    kaynaklariKur();
    for (let i = 0; i < pk.adet; i++) {
      dogur(i);
      pk.yas[i] = Math.random() * pk.omur[i]; // hepsi aynı anda doğmasın
    }
    parcaciklariYaz();
  }

  const hizAl = (p: ArrayLike<number>, cikis: number[]): number[] | null => {
    if (!vIz) return null;
    const v = izgaradanF(vIz, p, cikis);
    if (!v) return null;
    const k = HIZ / vIz.tipik;
    v[0] *= k;
    v[1] *= k;
    v[2] = kilit ? 0 : v[2] * k;
    const b = Math.hypot(v[0], v[1], v[2]);
    if (b > 2.6) {
      v[0] *= 2.6 / b;
      v[1] *= 2.6 / b;
      v[2] *= 2.6 / b;
    }
    return v;
  };

  function parcaciklariIlerlet(dt: number) {
    if (!vIz || !pk.adet) return;
    const k = pk.konum;
    const tmp = [0, 0, 0];
    const turev = (_t: number, y: number[]) => hizAl(y, [0, 0, 0]) ?? [0, 0, 0];
    for (let i = 0; i < pk.adet; i++) {
      pk.yas[i] += dt;
      const p = [k[3 * i], k[3 * i + 1], k[3 * i + 2]];
      const y = rk4(turev, 0, p, dt);
      const icinde = Math.abs(y[0]) <= L && Math.abs(y[1]) <= L && Math.abs(y[2]) <= L;
      // Kuyu (div < 0): diverjansla orantılı olasılıkla kaybol
      const d = izgaradanDiv(vIz, y);
      const kuyu = d < 0 && Math.random() < (-d / vIz.tipik) * HIZ * dt * 1.2;
      if (!icinde || kuyu || pk.yas[i] > pk.omur[i] || !y.every(Number.isFinite)) {
        dogur(i);
        continue;
      }
      const v = hizAl(y, tmp);
      if (!v) {
        dogur(i);
        continue;
      }
      k[3 * i] = y[0];
      k[3 * i + 1] = y[1];
      k[3 * i + 2] = y[2];
      pk.hiz[3 * i] = v[0];
      pk.hiz[3 * i + 1] = v[1];
      pk.hiz[3 * i + 2] = v[2];
    }
    parcaciklariYaz();
  }

  function parcaciklariYaz() {
    const { konum, renk: rk } = akis;
    const c = RENK.vurgu;
    const kuyruk = 0.13;
    for (let i = 0; i < pk.adet; i++) {
      const x = pk.konum[3 * i];
      const y = pk.konum[3 * i + 1];
      const z = pk.konum[3 * i + 2];
      konum[6 * i] = x;
      konum[6 * i + 1] = y;
      konum[6 * i + 2] = z;
      konum[6 * i + 3] = x - pk.hiz[3 * i] * kuyruk;
      konum[6 * i + 4] = y - pk.hiz[3 * i + 1] * kuyruk;
      konum[6 * i + 5] = z - pk.hiz[3 * i + 2] * kuyruk;
      const solma = Math.min(1, pk.yas[i] / 0.4, (pk.omur[i] - pk.yas[i]) / 0.5);
      rk[6 * i] = c.r * solma;
      rk[6 * i + 1] = c.g * solma;
      rk[6 * i + 2] = c.b * solma;
      rk[6 * i + 3] = c.r * solma * 0.12;
      rk[6 * i + 4] = c.g * solma * 0.12;
      rk[6 * i + 5] = c.b * solma * 0.12;
    }
    akis.yenile(pk.adet);
  }

  // ---------- Vektör: çarklar ----------
  interface CarkDurum {
    c: Cark;
    p: V3;
    omega: number;
    aci: number;
    pdeki?: boolean;
  }
  let carklar: CarkDurum[] = [];
  const pCark = cark(0.42, R.sicak, R.metin);

  function carkKur(c: CarkDurum) {
    const r = alan?.F ? noktada(alan, c.p) : null;
    c.c.nesne.position.copy(v3(c.p));
    c.c.nesne.visible = !!r && !r.tekil;
    if (!r || r.tekil || !vIz) return;
    const cb = boy(r.curl!);
    // Açısal hız ω = ½ |∇×F| (parçacıkların zaman ölçeğinde); eksen curl yönünde
    c.omega = (0.5 * cb * HIZ) / vIz.tipik;
    const kucuk = cb < 1e-6 * (boy(r.vektor!) + 1e-9);
    c.c.eksen(kucuk ? new THREE.Vector3(0, 0, 1) : v3(r.curl!).normalize());
    if (kucuk) c.omega = 0;
    c.c.nesne.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) m.opacity = kucuk ? 0.35 : 1;
    });
  }

  function carklariCiz() {
    if (!s) return;
    for (const c of carklar)
      if (!c.pdeki) {
        carkGrup.remove(c.c.nesne);
        temizle(c.c.nesne);
      }
    carkGrup.remove(pCark.nesne);
    carklar = [];
    if (mod !== 'vektor' || !acik.has('cark') || !alan?.F) return iste();
    // 3×3 çark, P'nin bulunduğu yatay düzlemde (P'yi dikey sürükleyince düzlem de kayar) + P'de bir çark
    const yerler = [-1.8, 0, 1.8];
    const z = kilit ? 0 : P[2];
    for (const y of yerler)
      for (const x of yerler) {
        const c: CarkDurum = { c: cark(0.3, R.vurgu2, R.metin), p: [x, y, z], omega: 0, aci: 0 };
        carkKur(c);
        carkGrup.add(c.c.nesne);
        carklar.push(c);
      }
    const pc: CarkDurum = { c: pCark, p: [...P], omega: 0, aci: 0, pdeki: true };
    carkKur(pc);
    carkGrup.add(pCark.nesne);
    carklar.push(pc);
    iste();
  }

  function carklariIlerlet(dt: number) {
    for (const c of carklar) {
      c.aci += c.omega * dt;
      c.c.donen.rotation.z = c.aci;
    }
  }

  // ---------- Akış döngüsü ----------
  let gorunur = true;
  let donguVar = false;
  let son = 0;
  const animasyonGerek = () => akisAcik && gorunur && mod === 'vektor' && (pk.adet > 0 || carklar.length > 0);
  function donguBaslat() {
    if (!s || donguVar || !animasyonGerek()) return;
    donguVar = true;
    son = performance.now();
    s.gecisEkle({
      ilerle(simdi) {
        if (!animasyonGerek()) {
          donguVar = false;
          return false;
        }
        const dt = Math.min(0.05, (simdi - son) / 1000);
        son = simdi;
        parcaciklariIlerlet(dt);
        carklariIlerlet(dt);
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
  function akisYaz() {
    if (!akisD) return;
    akisD.textContent = akisAcik ? 'Akışı durdur' : 'Akışı başlat';
    akisD.setAttribute('aria-pressed', String(!akisAcik));
  }
  akisD?.addEventListener('click', () => {
    akisAcik = !akisAcik;
    akisYaz();
    donguBaslat();
  });

  // ---------- Diverjans kutusu ----------
  function yuzAdi(S: Sistem, i: number, isaret: number) {
    return `${KOORDINAT_ADLARI[S][i]}^{${isaret > 0 ? '+' : '-'}}`;
  }

  function kutuCiz() {
    temizle(kutuGrup);
    const gerek = mod === 'vektor' && acik.has('kutu') && !!alan?.F;
    kutuPanel.hidden = !gerek;
    if (!gerek || !alan) return iste();
    const S = sistem;
    const dEnCok = kutuSiniri(S, P, 1.6);
    const n = noktada(alan, P);
    if (dEnCok < 0.03) {
      akilarEl.innerHTML = '';
      kutuSonucEl.innerHTML = `<p class="soluk">P ${S === 'kuresel' ? 'merkeze ya da z eksenine' : 'z eksenine'} çok yakın; ${SISTEM_ADI[S]} kutu burada kurulamıyor. P'yi uzaklaştır ya da kartezyene geç.</p>`;
      kutuGrafik.hidden = true;
      return iste();
    }
    kutuGrafik.hidden = false;
    const d = Math.max(0.02, kutuBoyu * dEnCok);
    $('[data-cikti="boyut"]')!.textContent = d.toFixed(2);
    const k = kutuAkisi(alan, S, P, d);
    const enBuyukAki = Math.max(...k.yuzler.map((y) => Math.abs(y.aki)), 1e-12);
    if (s) {
      const q = (a: number, b: number, c: number): V3 => [
        k.alt[0] + a * (k.ust[0] - k.alt[0]),
        k.alt[1] + b * (k.ust[1] - k.alt[1]),
        k.alt[2] + c * (k.ust[2] - k.alt[2]),
      ];
      const yer = (a: number, b: number, c: number) => v3(kartezyene(S, q(a, b, c)));
      kutuGrup.add(egriKutu(yer, R.metin, { opaklik: 0, bolum: S === 'kartezyen' ? 1 : 10 }));
      for (const y of k.yuzler) {
        const sabit = y.isaret > 0 ? 1 : 0;
        const f = (u: number, w: number) => {
          const t = [0, 0, 0];
          t[y.eksen] = sabit;
          t[(y.eksen + 1) % 3] = u;
          t[(y.eksen + 2) % 3] = w;
          return yer(t[0], t[1], t[2]);
        };
        const r = y.aki >= 0 ? R.sicak : R.vurgu2;
        const op = 0.1 + 0.5 * (Math.abs(y.aki) / enBuyukAki);
        kutuGrup.add(yuzey(f, r, { opaklik: op, bolumU: S === 'kartezyen' ? 1 : 10, bolumV: S === 'kartezyen' ? 1 : 10 }));
        // Yüz ortasına adı, biraz dışarıda
        const orta = f(0.5, 0.5);
        const ic = yer(0.5, 0.5, 0.5);
        kutuGrup.add(etiket(yuzAdi(S, y.eksen, y.isaret), orta.clone().add(orta.clone().sub(ic).multiplyScalar(0.6)), { renk: r, boyut: 0.75 }));
      }
    }
    // Panel: yüz yüz akılar
    akilarEl.innerHTML = k.yuzler
      .map((y) => {
        const r = y.aki >= 0 ? R.sicak : R.vurgu2;
        return `<span style="color:${r}"><i>${tex(yuzAdi(S, y.eksen, y.isaret))}</i>${sayiDuz(y.aki, enBuyukAki)}</span>`;
      })
      .join('');
    const ol = Math.abs(k.oran) + Math.abs(n.div ?? 0) + boy(n.vektor ?? [0, 0, 0]);
    kutuSonucEl.innerHTML =
      `<div class="satir">${tex(`\\frac{\\oint \\vec F\\cdot d\\vec A}{V} = \\frac{${sayi(k.toplam, ol * k.hacim)}}{${sayi(k.hacim)}} = ${sayi(k.oran, ol)}`)}</div>` +
      `<div class="satir">${tex(`\\nabla\\cdot\\vec F(P) = ${n.tekil ? '\\text{tanımsız}' : sayi(n.div!, ol)}`)}</div>` +
      `<small class="soluk">Turuncu yüzlerden akı dışarı çıkıyor, mor yüzlerden içeri giriyor. Kutuyu küçült: oran div'e yaklaşıyor.</small>`;
    $('[data-kutu-sistem]')!.textContent =
      S === 'kartezyen' ? 'dx dy dz' : S === 'silindirik' ? 'ds · s dφ · dz' : 'dr · r dθ · r sinθ dφ';
    if (!n.tekil) seriCiz(kutuGrafik, kutuSerisi(alan, S, P, dEnCok, 12), n.div!, d, 'akı / hacim', '∇·F', 'kutu boyu');
    iste();
  }

  // ---------- Dolaşım halkası ----------
  function halkaNormali(): V3 | null {
    if (normalSecim === 3) {
      const n = alan ? noktada(alan, P) : null;
      if (!n || n.tekil || boy(n.curl!) < 1e-9) return null;
      return n.curl!.map((x) => x / boy(n.curl!)) as V3;
    }
    return birimVektorler(sistem, sistemde(sistem, P))[normalSecim];
  }

  function normalDugmeleri() {
    normalSecici.innerHTML = [0, 1, 2, 3]
      .map(
        (i) =>
          `<button class="dugme" type="button" data-normal="${i}" aria-pressed="${normalSecim === i}">${i < 3 ? tex(`\\hat n = ${BIRIM_ADLARI[sistem][i]}`) : tex('\\hat n \\parallel \\nabla\\times\\vec F')}</button>`,
      )
      .join('');
    normalSecici.querySelectorAll<HTMLButtonElement>('[data-normal]').forEach((d) =>
      d.addEventListener('click', () => {
        normalSecim = +d.dataset.normal!;
        normalDugmeleri();
        halkaCiz();
      }),
    );
  }

  function halkaCiz() {
    temizle(halkaGrup);
    const gerek = mod === 'vektor' && acik.has('halka') && !!alan?.F;
    halkaPanel.hidden = !gerek;
    if (!gerek || !alan) return iste();
    const nn = halkaNormali();
    const n = noktada(alan, P);
    const rho = Math.max(0.01, halkaBoyu * 0.8);
    $('[data-cikti="halka"]')!.textContent = (2 * rho).toFixed(2);
    if (!nn) {
      halkaSonucEl.innerHTML = '<p class="soluk">Bu noktada curl sıfır ya da tanımsız; yönü seçilemiyor. Bir birim vektör seç.</p>';
      halkaGrafik.hidden = true;
      return iste();
    }
    halkaGrafik.hidden = false;
    const h = halkaDolasimi(alan, P, nn, rho);
    const beklenen = n.tekil ? NaN : n.curl![0] * nn[0] + n.curl![1] * nn[1] + n.curl![2] * nn[2];
    if (s) {
      const p = v3(P);
      const N = v3(nn);
      halkaGrup.add(daire(p, N, rho, R.vurgu2));
      halkaGrup.add(ok(p, N.clone().multiplyScalar(0.55), R.vurgu2, { kalinlik: 0.012, uc: 0.1 }), etiket('\\hat n', p.clone().add(N.clone().multiplyScalar(0.72)), { renk: R.vurgu2, boyut: 0.85 }));
      // Halka üstünde dolaşım yönünü gösteren küçük oklar: alan yön boyunca ise turuncu, tersine ise mor
      const yardim = Math.abs(nn[2]) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
      const e1 = new THREE.Vector3().crossVectors(yardim, N).normalize();
      const e2 = new THREE.Vector3().crossVectors(N, e1);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 2 * Math.PI;
        const yer = p.clone().addScaledVector(e1, rho * Math.cos(a)).addScaledVector(e2, rho * Math.sin(a));
        const teget = e1.clone().multiplyScalar(-Math.sin(a)).addScaledVector(e2, Math.cos(a));
        const Fy = alan.F!([yer.x, yer.y, yer.z]);
        const ft = Fy[0] * teget.x + Fy[1] * teget.y + Fy[2] * teget.z;
        if (!Number.isFinite(ft)) continue;
        halkaGrup.add(ok(yer.clone().addScaledVector(teget, -0.06), teget.clone().multiplyScalar(0.14), ft >= 0 ? R.sicak : R.vurgu2, { kalinlik: 0.01, uc: 0.1 }));
      }
    }
    const ol = Math.abs(h.oran) + Math.abs(beklenen || 0) + boy(n.vektor ?? [0, 0, 0]);
    halkaSonucEl.innerHTML =
      `<div class="satir">${tex(`\\frac{\\oint \\vec F\\cdot d\\vec\\ell}{\\pi\\rho^2} = \\frac{${sayi(h.dolasim, ol * h.alan)}}{${sayi(h.alan)}} = ${sayi(h.oran, ol)}`)}</div>` +
      `<div class="satir">${tex(`(\\nabla\\times\\vec F)\\cdot\\hat n = ${Number.isFinite(beklenen) ? sayi(beklenen, ol) : '\\text{tanımsız}'}`)}</div>` +
      `<small class="soluk">Halka n̂'ye göre sağ el yönünde (n̂'nin ucundan bakınca saat yönünün tersine) dolaşılıyor. Küçült: oran curl'ün n̂ bileşenine yaklaşıyor.</small>`;
    if (Number.isFinite(beklenen)) seriCiz(halkaGrafik, halkaSerisi(alan, P, nn, 0.8, 12), beklenen, 2 * rho, 'dolaşım / alan', '(∇×F)·n̂', 'halka çapı');
    iste();
  }

  /** Küçük grafik: boy küçüldükçe oran (turuncu) ve hedef değer (mor kesikli). */
  function seriCiz(c: HTMLCanvasElement, seri: { d: number; oran: number }[], hedef: number, simdiki: number, adOran: string, adHedef: string, adX: string) {
    const x = c.getContext('2d');
    if (!x || !c.clientWidth) return;
    const [w, h] = tuvalHazirla(c, x);
    const gecerli = seri.filter((o) => Number.isFinite(o.oran));
    const ys = [...gecerli.map((o) => o.oran), hedef];
    let lo = Math.min(...ys);
    let hi = Math.max(...ys);
    const pay = Math.max((hi - lo) * 0.15, Math.abs(hedef) * 0.02, 1e-3);
    lo -= pay;
    hi += pay;
    const dMax = Math.max(...seri.map((o) => o.d));
    const e = new Eksen({ x: [0, dMax * 1.02], y: [lo, hi], bosluk: [16, 8, 20, 46] }).boyut(w, h);
    e.ciz(x, R, { xAd: adX });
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
    [...gecerli].sort((a, b) => a.d - b.d).forEach((o, i) => (i ? x.lineTo(e.px(o.d), e.py(o.oran)) : x.moveTo(e.px(o.d), e.py(o.oran))));
    x.stroke();
    for (const o of gecerli) e.nokta(x, o.d, o.oran, R.sicak, 2.2);
    x.strokeStyle = R.metin;
    x.globalAlpha = 0.5;
    x.beginPath();
    x.moveTo(e.px(simdiki), e.ust);
    x.lineTo(e.px(simdiki), e.alt);
    x.stroke();
    x.globalAlpha = 1;
    x.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    x.fillStyle = R.sicak;
    x.textAlign = 'left';
    x.fillText(adOran, e.sol + 4, 11);
    x.fillStyle = R.vurgu2;
    x.fillText(adHedef, e.sol + 8 + x.measureText(adOran).width + 6, 11);
  }

  // ---------- Hepsini çiz ----------
  function katmanDugmeleri() {
    $$<HTMLButtonElement>('[data-katman]').forEach((d) => d.setAttribute('aria-pressed', String(acik.has(d.dataset.katman as AlanKatman))));
    const kesitAcik = acik.has('renk') || acik.has('kontur') || acik.has('gradyan');
    $$('[data-ayar-icin]').forEach((el) => {
      const ne = el.dataset.ayarIcin;
      el.hidden = ne === 'kesit' ? !kesitAcik || kilit : !acik.has(ne as AlanKatman);
    });
  }

  function pCiz() {
    if (!s) return;
    const p = v3(P);
    pNokta.position.copy(p);
    tutamak.position.copy(p);
    pEtiket.position.copy(p).add(new THREE.Vector3(0, 0, 0.26));
  }

  function hepsiniCiz() {
    kok.dataset.mod = mod;
    kok.dataset.sistem = sistem;
    $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.modSec === mod)));
    $$<HTMLButtonElement>('[data-sistem-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.sistemSec === sistem)));
    katmanDugmeleri();
    skalerGrup.visible = mod === 'skaler';
    vektorGrup.visible = mod === 'vektor';
    pCiz();
    kesitCiz();
    esdegerCiz();
    okCiz();
    parcaciklariBaslat();
    carklariCiz();
    normalDugmeleri();
    kutuCiz();
    halkaCiz();
    pKutulariniYaz();
    panelYaz();
    donguBaslat();
    iste();
  }

  /** P değişince: sadece P'ye bağlı olanlar. */
  function pDegisti(yazilanKutu?: HTMLInputElement) {
    pCiz();
    if (carklar.length) {
      // Çark düzlemi P'nin yüksekliğinde
      for (const c of carklar) {
        c.p = c.pdeki ? [...P] : [c.p[0], c.p[1], kilit ? 0 : P[2]];
        carkKur(c);
      }
    }
    kutuCiz();
    halkaCiz();
    pKutulariniYaz(yazilanKutu);
    panelYaz();
    adresYaz();
    iste();
  }

  function noktayiKoy(p: V3, yazilanKutu?: HTMLInputElement) {
    P = p.map((x) => kis(x, -L, L)) as V3;
    if (kilit) P[2] = 0;
    pDegisti(yazilanKutu);
  }

  // ---------- Adres ----------
  function adresYaz() {
    const u = new URLSearchParams();
    u.set('mod', mod);
    u.set('sistem', sistem);
    const t = tanimAl();
    if (mod === 'skaler') u.set('f', t.ifadeler[0]);
    else t.ifadeler.forEach((x, i) => u.set(`F${i + 1}`, x));
    u.set('katman', [...acik].join(','));
    u.set('P', sayilarYaz(P));
    if (kilit) u.set('kilit', '1');
    kab.yaz(u);
    // "Bu alanın integralini al": alanı alan integrali tezgâhına taşır (aynı adres adları)
    if (integralBag) {
      const v = new URLSearchParams();
      for (const k of ['mod', 'sistem', 'f', 'F1', 'F2', 'F3']) if (u.has(k)) v.set(k, u.get(k)!);
      v.set('m', 'cizgi');
      integralBag.href = integralTemel + '?' + v.toString();
    }
  }
  const integralBag = $<HTMLAnchorElement>('[data-integral-bag]');
  const integralTemel = integralBag?.getAttribute('href')?.split('?')[0] ?? '';

  // ---------- Olaylar ----------
  let bekle = 0;
  ifadeKutulari.forEach((k) =>
    k.addEventListener('input', () => {
      if (ornekSec) ornekSec.value = '';
      clearTimeout(bekle);
      bekle = window.setTimeout(derleVeCiz, 220);
    }),
  );
  ornekSec?.addEventListener('change', () => {
    const o = ORNEKLER.find((x) => x.id === ornekSec.value);
    if (!o) return;
    tanimYukle(o.tanim);
    derleVeCiz();
  });
  $$<HTMLButtonElement>('[data-mod-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      const yeni = d.dataset.modSec as Mod;
      if (yeni === mod) return;
      yazilan[mod] = tanimAl().ifadeler;
      tanimYukle({ mod: yeni, sistem, ifadeler: yazilan[yeni] });
      if (ornekSec) ornekSec.value = ornekBul(tanimAl());
      // Bu modda hiç katman açık değilse ilk ikisini aç
      const liste = yeni === 'skaler' ? SKALER_KATMANLAR : VEKTOR_KATMANLAR;
      if (!liste.some((k) => acik.has(k))) liste.slice(0, 2).forEach((k) => acik.add(k));
      derleVeCiz();
    }),
  );
  $$<HTMLButtonElement>('[data-sistem-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      const yeni = d.dataset.sistemSec as Sistem;
      if (yeni === sistem) return;
      // Alan aynı kalır: bileşenler yeni sistemin birim vektörlerine çevrilip kutulara yazılır.
      // Kutularda yazım hatası varsa çevrilemez; o zaman sadece sistem değişir.
      const cevrilmis = sistemDegistir(tanimAl(), yeni);
      if (cevrilmis) tanimYukle(cevrilmis);
      else sistem = yeni;
      if (ornekSec) ornekSec.value = ornekBul(tanimAl());
      derleVeCiz();
    }),
  );
  $$<HTMLButtonElement>('[data-katman]').forEach((d) =>
    d.addEventListener('click', () => {
      const k = d.dataset.katman as AlanKatman;
      acik.has(k) ? acik.delete(k) : acik.add(k);
      katmanDugmeleri();
      if (k === 'renk' || k === 'kontur' || k === 'gradyan') kesitCiz();
      else if (k === 'esdeger') esdegerCiz();
      else if (k === 'ok') okCiz();
      else if (k === 'parcacik') parcaciklariBaslat();
      else if (k === 'cark') carklariCiz();
      else if (k === 'kutu') kutuCiz();
      else if (k === 'halka') halkaCiz();
      donguBaslat();
      adresYaz();
    }),
  );

  // Kaydırıcılar
  const girdi = (ad: string) => $<HTMLInputElement>(`[data-girdi="${ad}"]`)!;
  const cikti = (ad: string, metin: string) => {
    const o = $(`[data-cikti="${ad}"]`);
    if (o) o.textContent = metin;
  };
  const baglan = (ad: string, f: (x: number) => void, yaz: (x: number) => string) => {
    const g = girdi(ad);
    const calis = () => {
      const x = +g.value;
      cikti(ad, yaz(x));
      f(x);
    };
    g.addEventListener('input', calis);
    cikti(ad, yaz(+g.value));
  };
  baglan('kesit-konum', (x) => ((kesit.konum = x), kesitCiz()), (x) => x.toFixed(2));
  baglan('kesit-egim', (x) => ((kesit.egim = x), kesitCiz()), (x) => `${x}°`);
  baglan('kesit-yon', (x) => ((kesit.yon = x), kesitCiz()), (x) => `${x}°`);
  baglan('seviye', (x) => ((seviye = x), esdegerCiz()), () => '');
  baglan('yuzey-sayisi', (x) => ((yuzeySayisi = x), esdegerCiz()), (x) => String(x));
  baglan('yogunluk', (x) => ((yogunluk = x), okCiz()), (x) => `${x}×${x}${kilit ? '' : '×' + x}`);
  baglan('ok-boyu', (x) => ((okBoyu = x), okCiz()), (x) => `×${x.toFixed(2)}`);
  baglan('boyut', (x) => ((kutuBoyu = x), kutuCiz()), () => '');
  baglan('halka', (x) => ((halkaBoyu = x), halkaCiz()), () => '');
  olcekD?.addEventListener('click', () => {
    olcekModu = olcekModu === 'oto' ? 'dogrusal' : olcekModu === 'dogrusal' ? 'log' : 'oto';
    olcekD.textContent = olcekModu === 'oto' ? 'Otomatik' : olcekModu === 'dogrusal' ? 'Doğrusal' : 'Logaritmik';
    okCiz();
  });

  // P kutuları
  pKutulari.forEach((k) =>
    k.addEventListener('input', () => {
      const q = pKutulari.map((x, i) => {
        const d = parseFloat(x.value.replace(',', '.'));
        const eski = sistemde(sistem, P)[i];
        if (!Number.isFinite(d)) return eski;
        return aciMi(sistem, i) ? d / DERECE : d;
      }) as V3;
      if (sistem !== 'kartezyen') q[0] = Math.max(0, q[0]);
      if (sistem === 'kuresel') q[1] = kis(q[1], 0, Math.PI);
      if (kilit && sistem === 'kuresel') q[1] = Math.PI / 2;
      noktayiKoy(kartezyene(sistem, q), k);
    }),
  );
  pKutulari.forEach((k) => k.addEventListener('change', () => pKutulariniYaz()));

  $('[data-is="uc"]')?.addEventListener('click', (e) => {
    ucAcik = !ucAcik;
    (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(ucAcik));
    ucEl.hidden = !ucAcik;
    if (ucAcik) ucYaz();
  });

  // ---------- Sürükleme, kilit ----------
  const UST: V3 = [0.4, -1.2, 10.5];
  const YAN: V3 = [7.6, 4.4, 5.2];
  const modu = (): SurukleMod => (kilit ? 'yatay' : shift ? (surMod === 'yatay' ? 'dikey' : 'yatay') : surMod);
  const modYaz = () => {
    if (!modD) return;
    const m = modu();
    modD.textContent = m === 'yatay' ? 'P: yatay (xy)' : 'P: dikey (z)';
    modD.setAttribute('aria-pressed', String(m === 'dikey'));
    modD.disabled = kilit;
  };
  const kilitYaz = () => {
    kilitD?.setAttribute('aria-pressed', String(kilit));
    if (kilitD) kilitD.textContent = kilit ? 'Düzlemden çık' : 'Düzleme bak';
    kok.classList.toggle('kilitli', kilit);
  };
  let kaldir = () => {};
  if (s) {
    kaldir = surukle3B(s, {
      tutamak,
      konum: () => v3(P),
      tasi: (p) => noktayiKoy([p.x, p.y, p.z]),
      mod: modu,
      durum: (tutuyor) => {
        s!.renderer.domElement.style.cursor = tutuyor ? 'grabbing' : '';
      },
    });
  }
  kilitD?.addEventListener('click', () => {
    kilit = !kilit;
    if (kilit) {
      P[2] = 0;
      Object.assign(kesit, { konum: 0, egim: 0 });
      girdi('kesit-konum').value = '0';
      girdi('kesit-egim').value = '0';
    }
    kilitYaz();
    modYaz();
    cikti('yogunluk', `${yogunluk}×${yogunluk}${kilit ? '' : '×' + yogunluk}`);
    hepsiniCiz();
    adresYaz();
    s?.kameraGit(kilit ? UST : YAN, [0, 0, 0], 0.9);
  });
  modD?.addEventListener('click', () => {
    surMod = surMod === 'yatay' ? 'dikey' : 'yatay';
    modYaz();
  });
  const tus = (e: KeyboardEvent) => {
    if (e.key !== 'Shift' || shift === (e.type === 'keydown')) return;
    shift = e.type === 'keydown';
    modYaz();
  };
  window.addEventListener('keydown', tus);
  window.addEventListener('keyup', tus);

  $('[data-is="bastan"]')?.addEventListener('click', () => {
    const o = ORNEKLER.find((x) => x.id === sayfaAyari.ornek) ?? ORNEKLER[0];
    tanimYukle(o.tanim);
    if (ornekSec) ornekSec.value = o.id;
    acik.clear();
    sayfaAyari.katmanlar.forEach((k) => acik.add(k));
    P = [...sayfaAyari.nokta];
    kilit = sayfaAyari.kilit;
    if (kilit) P[2] = 0;
    kilitYaz();
    modYaz();
    derleVeCiz();
    s?.kameraGit(kilit ? UST : YAN, [0, 0, 0], 0.9);
  });

  // ---------- Başla ----------
  kilitYaz();
  modYaz();
  akisYaz();
  derleVeCiz();
  if (kilit) s?.kameraGit(UST, [0, 0, 0], 0.01);
  kok.classList.add('hazir');

  return () => {
    kaldir();
    window.removeEventListener('keydown', tus);
    window.removeEventListener('keyup', tus);
    s?.yokEt();
  };
}
