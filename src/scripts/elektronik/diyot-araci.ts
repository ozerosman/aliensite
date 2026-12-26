// DİYOT SAYFASININ İKİ SAHNESİ (v0.52.0): görev (önce sen yap, sonra diyot) ve içine in (kart → kabuk → çip → eklem → tepe).
// Hesap diyot-fizik.ts'te; burada yalnız çizim ve giriş var. Eğri ve sayımlar o modülden gelir.
import { donguKur } from '../sim/dongu.js';
import {
  gerilimBul, denemeAkimi, asanOran, Q_E, PARCALAR, GOREV, dalga, anahtarAkimi, diyotAkimi, gorevSonucu, akim, eklemGerilimi, tepe, genislik, nPayi, vbi,
  gecisHizi, rng, poisson, isilEnerji, vt, koprAkimi, koprSonucu, ZGOREV, vinZ, direncCikis, zenerCikis, TOPARLANMA, TOPAR, toparlanma,
  toparlanmaAkimi, TGOREV, darbe, tvsGerilimi, TVS_RS, BOZ, tersAkim, type DiyotId, type DiyotPar,
} from './diyot-fizik';
import { birimYaz, ondalik } from './direnc-fizik';

const ustSimge = (n: number) => String(n).replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
/** 3,1×10¹⁴ biçimi */
const ustlu = (x: number) => {
  if (!Number.isFinite(x) || x === 0) return '0';
  if (Math.abs(x) < 1000) return String(Math.round(x));
  const e = Math.floor(Math.log10(Math.abs(x)));
  return `${ondalik(x / 10 ** e, 1)}×10${ustSimge(e)}`;
};
const sinirla = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const yumusak = (a: number, b: number, x: number) => {
  const t = sinirla((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function renkOku(kok: HTMLElement) {
  const s = getComputedStyle(kok);
  const al = (ad: string, yedek: string) => s.getPropertyValue(ad).trim() || yedek;
  return {
    yazi: al('--metin', '#e8eefc'),
    soluk: al('--soluk', '#9fb0d8'),
    cizgi: al('--cizgi', 'rgba(214,226,255,0.26)'),
    vurgu: al('--vurgu', '#6fe3ff'),
    vurgu2: al('--vurgu-2', '#a9e4ff'),
    sicak: al('--sicak', '#ffb454'),
    artı: al('--r-x', '#ff7a6b'),
    eksi: al('--r-z', '#5aa9ff'),
    zemin: al('--panel-koyu', '#0a1f52'),
  };
}

function tuvalKur(tuval: HTMLCanvasElement, yukseklik: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, tuval.clientWidth || 800);
  if (tuval.width !== Math.round(w * dpr) || tuval.height !== Math.round(yukseklik * dpr)) {
    tuval.width = Math.round(w * dpr);
    tuval.height = Math.round(yukseklik * dpr);
  }
  const c = tuval.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, w, h: yukseklik };
}

const yaz = (c: CanvasRenderingContext2D, m: string, x: number, y: number, renk: string, boy = 12, hiza: CanvasTextAlign = 'left') => {
  c.fillStyle = renk;
  c.font = `${boy}px 'JetBrains Mono Variable', ui-monospace, monospace`;
  c.textAlign = hiza;
  c.fillText(m, x, y);
};

// =====================================================================================
// 1) GÖREV: dalga geliyor, anahtarı sen aç kapa; sonra diyot aynı işi yapar
// =====================================================================================
const ADIM = 0.01;

export function diyotGorevKur(kok: HTMLElement, id: DiyotId) {
  const p = PARCALAR[id];
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const dBasla = kok.querySelector<HTMLButtonElement>('[data-basla]')!;
  const dDiyot = kok.querySelector<HTMLButtonElement>('[data-diyot]')!;
  const dAnahtar = kok.querySelector<HTMLButtonElement>('[data-anahtar]')!;
  const dAnahtar2 = kok.querySelector<HTMLButtonElement>('[data-anahtar2]');
  const kopru = id === 'kopru';
  const sahne = kok.querySelector<HTMLElement>('[data-sahne]')!;
  const ok = (ad: string, m: string) => {
    const e = kok.querySelector<HTMLElement>(`[data-ok="${ad}"]`);
    if (e) e.textContent = m;
  };
  const n = Math.round(GOREV.sure / ADIM);
  let durum: 'bekle' | 'ben' | 'bitti' | 'diyot' | 'son' = 'bekle';
  let ts = 0;
  let basili = false;
  let basili2 = false;
  let kapali: boolean[] = [];
  let kapali2: boolean[] = [];
  let sonuc = { ben: 0, diyot: 0, ideal: 0 };
  const benAkim = (v: number, a: boolean, b: boolean) => (kopru ? (a && b ? 0 : a ? anahtarAkimi(v) : b ? anahtarAkimi(-v) : 0) : a ? anahtarAkimi(v) : 0);
  const diyotAk = (v: number) => (kopru ? koprAkimi(v, p) : diyotAkimi(v, p));
  const renk = renkOku(kok);

  const C = (q: number) => `${ondalik(q, 2)} C`;

  function sinyal() {
    // sahnenin dışına duyurmak (test ve erişilebilirlik): şu anki sahne zamanı
    kok.dataset.t = ts.toFixed(2);
    kok.dataset.durum = durum;
  }

  function ciz() {
    const { c, w, h } = tuvalKur(tuval, 372);
    c.clearRect(0, 0, w, h);
    const sol = 58;
    const sag = w - 62;
    const X = (t: number) => sol + (t / GOREV.sure) * (sag - sol);
    // üst grafik: gerilim
    const vU = 22;
    const vA = 170;
    const VY = (v: number) => vU + (1 - (v + 13) / 26) * (vA - vU);
    // alt grafik: pile giden akım
    const iU = 240;
    const iA = 352;
    const IMIN = -2;
    const IMAX = 1.3;
    const IY = (i: number) => iU + (1 - (sinirla(i, IMIN, IMAX) - IMIN) / (IMAX - IMIN)) * (iA - iU);

    c.lineWidth = 1;
    c.strokeStyle = renk.cizgi;
    c.strokeRect(sol, vU, sag - sol, vA - vU);
    c.strokeRect(sol, iU, sag - sol, iA - iU);
    // sıfır çizgileri
    c.beginPath();
    c.moveTo(sol, VY(0)); c.lineTo(sag, VY(0));
    c.moveTo(sol, IY(0)); c.lineTo(sag, IY(0));
    c.stroke();
    yaz(c, 'kaynak gerilimi (V)', sol, vU - 7, renk.soluk, 11);
    yaz(c, 'pile giden akım (A)', sol, iU - 7, renk.soluk, 11);
    for (const v of [-12, -6, 0, 6, 12]) yaz(c, String(v).replace('-', '−'), sol - 6, VY(v) + 4, renk.soluk, 10, 'right');
    for (const i of [-2, -1, 0, 1]) yaz(c, String(i).replace('-', '−'), sol - 6, IY(i) + 4, renk.soluk, 10, 'right');
    for (let t = 0; t <= GOREV.sure; t += 2) yaz(c, `${t} s`, X(t), iA + 14, renk.soluk, 10, 'center');

    // pil seviyesi
    c.setLineDash([5, 4]);
    c.strokeStyle = renk.sicak;
    c.beginPath(); c.moveTo(sol, VY(GOREV.pilV)); c.lineTo(sag, VY(GOREV.pilV)); c.stroke();
    c.setLineDash([]);
    yaz(c, `pil ${GOREV.pilV} V`, sag + 6, VY(GOREV.pilV) + 4, renk.sicak, 10);

    // dalga: şimdiye kadar
    const bitis = durum === 'bekle' ? 0 : durum === 'ben' ? ts : GOREV.sure;
    // dalganın tamamı soluk, oynayan kısmı parlak
    c.lineWidth = 1.5;
    c.strokeStyle = renk.cizgi;
    c.beginPath();
    for (let k = 0; k <= 400; k++) {
      const t = (k / 400) * GOREV.sure;
      k ? c.lineTo(X(t), VY(dalga(t))) : c.moveTo(X(t), VY(dalga(t)));
    }
    c.stroke();
    c.lineWidth = 2.2;
    c.strokeStyle = renk.yazi;
    c.beginPath();
    for (let k = 0; k <= 400; k++) {
      const t = (k / 400) * Math.max(bitis, 0.001);
      k ? c.lineTo(X(t), VY(dalga(t))) : c.moveTo(X(t), VY(dalga(t)));
    }
    c.stroke();

    // anahtarın kapalı olduğu aralıklar: dalganın hemen altında şerit
    const ky = vA + 8;
    const kayit = kapali.length;
    c.fillStyle = renk.vurgu2;
    for (let k = 0; k < kayit; k++) if (kapali[k]) c.fillRect(X(k * ADIM), ky, Math.max(1, X(ADIM) - X(0)), 9);
    if (kopru) {
      for (let k = 0; k < kayit; k++) if (kapali2[k]) { c.fillStyle = kapali[k] ? renk.artı : renk.eksi; c.fillRect(X(k * ADIM), ky + 12, Math.max(1, X(ADIM) - X(0)), 9); if (kapali[k]) c.fillRect(X(k * ADIM), ky, Math.max(1, X(ADIM) - X(0)), 9); }
      c.strokeStyle = renk.cizgi; c.strokeRect(sol, ky + 12, sag - sol, 9);
      yaz(c, 'çift 2', sol - 6, ky + 20, renk.soluk, 10, 'right');
    }
    yaz(c, kopru ? 'çift 1' : 'anahtar', sol - 6, ky + 8, renk.soluk, 10, 'right');
    c.strokeStyle = renk.cizgi;
    c.strokeRect(sol, ky, sag - sol, 9);

    // senin akımın
    if (kayit) {
      c.beginPath();
      c.moveTo(X(0), IY(0));
      for (let k = 0; k < kayit; k++) {
        const v = dalga((k + 0.5) * ADIM);
        const i = benAkim(v, kapali[k], !!kapali2[k]);
        c.lineTo(X(k * ADIM), IY(i));
        c.lineTo(X((k + 1) * ADIM), IY(i));
      }
      c.lineTo(X(kayit * ADIM), IY(0));
      c.closePath();
      c.fillStyle = 'rgba(169,228,255,0.25)';
      c.fill();
      c.strokeStyle = renk.vurgu2;
      c.lineWidth = 1.6;
      c.stroke();
    }

    // diyotun akımı (aynı eksende, üst üste)
    if (durum === 'diyot' || durum === 'son') {
      const son = durum === 'son' ? n : Math.min(n, Math.floor(ts / ADIM));
      c.beginPath();
      for (let k = 0; k <= son; k++) {
        const i = diyotAk(dalga(k * ADIM));
        k ? c.lineTo(X(k * ADIM), IY(i)) : c.moveTo(X(k * ADIM), IY(i));
      }
      c.strokeStyle = renk.sicak;
      c.lineWidth = 2.2;
      c.stroke();
    }

    // oynatma çizgisi
    if (durum === 'ben' || durum === 'diyot') {
      c.strokeStyle = renk.soluk;
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(X(ts), vU); c.lineTo(X(ts), iA); c.stroke();
    }
    // eksen altı gösterge
    if (durum === 'bekle') yaz(c, 'Başla\'ya bas, sonra dalga gelirken pili şarj eden aralıkta anahtarı kapalı tut', w / 2, VY(0) + 4, renk.soluk, 12, 'center');
    if (kayit && (durum === 'ben' || durum === 'bitti' || durum === 'diyot' || durum === 'son')) {
      yaz(c, 'sen', sag + 6, IY(0.55) + 4, renk.vurgu2, 11);
      if (durum === 'diyot' || durum === 'son') yaz(c, p.parca.split(' ')[0], sag + 6, IY(0.15) + 4, renk.sicak, 11);
    }
  }

  function yaziGuncelle() {
    ok('ben', durum === 'bekle' ? '—' : C(sonuc.ben));
    ok('ideal', durum === 'bekle' || durum === 'ben' ? '—' : C(sonuc.ideal));
    ok('diyot', durum === 'diyot' || durum === 'son' ? C(sonuc.diyot) : '—');
    const oran = sonuc.ideal > 0 ? sonuc.ben / sonuc.ideal : 0;
    ok('oran', durum === 'bitti' || durum === 'diyot' || durum === 'son' ? `%${Math.round(sinirla(oran, -999, 999) * 100)}` : '—');
    const not = kok.querySelector<HTMLElement>('[data-not]');
    if (not) {
      if (durum === 'bitti') {
        not.textContent = `Pile ${C(sonuc.ben)} yük gönderdin; hiç hata yapmasan ${C(sonuc.ideal)} gönderirdin. Şimdi aynı dalgayı ${kopru ? 'köprüye' : 'diyoda'} ver.`;
      } else if (durum === 'son') {
        const dIdeal = sonuc.ideal > 0 ? sonuc.diyot / sonuc.ideal : 0;
        const dus = (kopru ? 2 : 1) * gerilimBul(0.7, p);
        not.textContent = kopru
          ? `Köprü ${C(sonuc.diyot)} gönderdi: dalganın eksi yarısı yukarı katlandı, akım iki yarıda da pile aynı yönden girdi. Yolda hep iki diyot var, iletirken uçlarında yaklaşık ${ondalik(dus, 1)} V düşüyor; bu yüzden hiç hata yapmayan dört anahtarın %${Math.round(dIdeal * 100)}'inde kaldı.`
          : `Diyot ${C(sonuc.diyot)} gönderdi: kusursuz zamanlıyor, ama iletirken uçlarında yaklaşık ${ondalik(dus, 1)} V düşüyor; bu yüzden hiç hata yapmayan anahtarın %${Math.round(dIdeal * 100)}'inde kaldı. Bu bedeli ödeyip elin boşalıyor.`;
      } else not.textContent = '';
    }
    dBasla.textContent = durum === 'bekle' ? 'Başla' : 'Bir daha dene';
    dBasla.disabled = durum === 'ben' || durum === 'diyot';
    dDiyot.disabled = !(durum === 'bitti' || durum === 'son');
    if (dAnahtar2) dAnahtar2.disabled = durum !== 'ben';
    dAnahtar.disabled = durum !== 'ben';
    sahne.dataset.durum = durum;
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim(dt) {
      if (durum === 'ben') {
        ts += dt;
        while (kapali.length * ADIM <= ts && kapali.length < n) { kapali.push(basili); kapali2.push(basili2); }
        if (ts >= GOREV.sure) {
          while (kapali.length < n) { kapali.push(basili); kapali2.push(basili2); }
          sonuc = kopru ? koprSonucu(ADIM, kapali, kapali2, p) : gorevSonucu(ADIM, kapali, p);
          durum = 'bitti';
          dongu.durdur();
          yaziGuncelle();
        } else {
          let q = 0;
          for (let k = 0; k < kapali.length; k++) q += benAkim(dalga((k + 0.5) * ADIM), kapali[k], kapali2[k]) * ADIM;
          sonuc = { ...sonuc, ben: q };
          ok('ben', C(q));
        }
      } else if (durum === 'diyot') {
        ts += dt;
        if (ts >= GOREV.sure) {
          ts = GOREV.sure;
          durum = 'son';
          dongu.durdur();
          yaziGuncelle();
        }
      }
      sinyal();
      ciz();
    },
  });

  function basla() {
    kapali = [];
    kapali2 = [];
    ts = 0;
    sonuc = { ben: 0, diyot: 0, ideal: 0 };
    durum = 'ben';
    yaziGuncelle();
    sahne.focus({ preventScroll: true });
    dongu.baslat();
  }
  function diyotDevralsin() {
    if (!(durum === 'bitti' || durum === 'son')) return;
    ts = 0;
    durum = 'diyot';
    yaziGuncelle();
    dongu.baslat();
  }
  const bas = (b: boolean) => {
    basili = b;
    dAnahtar.setAttribute('aria-pressed', String(b));
    sahne.classList.toggle('dg-kapali', b || basili2);
  };
  const bas2 = (b: boolean) => {
    basili2 = b;
    dAnahtar2?.setAttribute('aria-pressed', String(b));
    sahne.classList.toggle('dg-kapali', b || basili);
  };

  dBasla.addEventListener('click', basla);
  dDiyot.addEventListener('click', diyotDevralsin);
  // anahtar: düğmeye ya da sahneye basılı tut; Boşluk ve Enter de aynı işi yapar
  if (dAnahtar2) {
    dAnahtar2.addEventListener('pointerdown', (e) => { e.preventDefault(); bas2(true); dAnahtar2.setPointerCapture?.(e.pointerId); });
    dAnahtar2.addEventListener('pointerup', () => bas2(false));
    dAnahtar2.addEventListener('pointercancel', () => bas2(false));
  }
  for (const hedef of [dAnahtar, ...(kopru ? [] : [tuval])] as HTMLElement[]) {
    hedef.addEventListener('pointerdown', (e) => { e.preventDefault(); bas(true); hedef.setPointerCapture?.((e as PointerEvent).pointerId); });
    hedef.addEventListener('pointerup', () => bas(false));
    hedef.addEventListener('pointercancel', () => bas(false));
  }
  const tus = (e: KeyboardEvent, b: boolean) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (!sahne.contains(document.activeElement) && document.activeElement !== sahne) return;
    e.preventDefault();
    if (e.repeat) return;
    // köprüde Boşluk birinci çifti, Enter ikinci çifti kapatır
    if (kopru && e.key === 'Enter') bas2(b);
    else bas(b);
  };
  sahne.addEventListener('keydown', (e) => tus(e, true));
  sahne.addEventListener('keyup', (e) => tus(e, false));
  sahne.addEventListener('blur', () => { bas(false); bas2(false); });
  new ResizeObserver(() => ciz()).observe(tuval);
  yaziGuncelle();
  sinyal();
  ciz();
}

// =====================================================================================
// 2) İÇİNE İN: kesintisiz yakınlaşma; son katta tepe ve elektron sayımı
// =====================================================================================
// Dünya koordinatı: metre, x ekseni akım yönünde, eklem x = 0. Anot solda.
interface Kat { p: number; n: number; nArka: number; w1: number; sol: string; solAd: string; rev: number; govde: 'eksenel' | 'db' | 'smb'; sinirAd: string; v0: number; zayif: string }
const KAT: Record<DiyotId, Kat> = {
  // p⁺ / n⁻ taban / n⁺ alt taş kalınlıkları tipik değer (datasheet'te yok)
  redresor: { p: 15e-6, n: 220e-6, nArka: 60e-6, w1: -5.3, sol: 'p⁺', solAd: 'anot', rev: 5, govde: 'eksenel', sinirAd: 'kaçak', v0: 833, zayif: 'p tarafından kayan kaçak elektron' },
  kopru: { p: 15e-6, n: 220e-6, nArka: 60e-6, w1: -5.3, sol: 'p⁺', solAd: 'anot', rev: 5, govde: 'db', sinirAd: 'kaçak', v0: 833, zayif: 'p tarafından kayan kaçak elektron' },
  schottky: { p: 1e-6, n: 6e-6, nArka: 250e-6, w1: -6.0, sol: 'metal', solAd: 'anot', rev: 5, govde: 'eksenel', sinirAd: 'kaçak', v0: 667, zayif: 'metalden kayan kaçak elektron' },
  zener: { p: 10e-6, n: 10e-6, nArka: 250e-6, w1: -7.0, sol: 'p⁺⁺', solAd: 'anot', rev: 6, govde: 'eksenel', sinirAd: 'tünelleme', v0: 75, zayif: 'ters yönde tünelleyen elektron' },
  tvs: { p: 10e-6, n: 20e-6, nArka: 200e-6, w1: -6.7, sol: 'p⁺', solAd: 'anot', rev: 16, govde: 'smb', sinirAd: 'çığ', v0: 70, zayif: 'ters yönde çığla kopan elektron' },
};
const GOVDE = { boy: 5.2e-3, cap: 2.7e-3, bacakBoy: 25.4e-3, bacakCap: 0.8e-3 }; // DO-41, datasheet
const CIP = { yuk: 1.3e-3 }; // çip kenarı (tipik)
const LOG_W0 = -1; // 10 cm

const olcekYaz = (m: number) => {
  const [b, e] = m >= 1e-2 ? [1e-2, 'cm'] : m >= 1e-3 ? [1e-3, 'mm'] : m >= 1e-6 ? [1e-6, 'µm'] : [1e-9, 'nm'];
  return `${String(+(m / b).toPrecision(2)).replace('.', ',')} ${e}`;
};
const guzelUzunluk = (m: number) => {
  const us = Math.pow(10, Math.floor(Math.log10(m)));
  const k = m / us;
  return (k >= 5 ? 5 : k >= 2 ? 2 : 1) * us;
};

/** kaydırıcı konumu (0..1000) → uç gerilimi: soldan −5 V'a kadar ters, sağda +0,9 V'a kadar ileri */
export const gerilimDen = (s: number, rev = 5) => (s >= 500 ? ((s - 500) / 500) * 0.9 : -rev * ((500 - s) / 500));

interface Elektron { x: number; e: number; faz: number; hiz: number; }
interface Gecen { x: number; e: number; t: number; yon: 1 | -1; }

export function diyotIcineKur(kok: HTMLElement, id: DiyotId) {
  const p = PARCALAR[id];
  const kat = KAT[id];
  const LOG_W1 = kat.w1;
  const zoomDan = (s: number) => Math.pow(10, LOG_W0 + ((LOG_W1 - LOG_W0) * s) / 1000);
  const KATMAN = kat;
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const kZoom = kok.querySelector<HTMLInputElement>('[data-zoom]')!;
  const kV = kok.querySelector<HTMLInputElement>('[data-v]')!;
  const renk = renkOku(kok);
  const r = rng(11);
  const ok = (ad: string, m: string) => {
    const e = kok.querySelector<HTMLElement>(`[data-ok="${ad}"]`);
    if (e) e.textContent = m;
  };
  const sayac = { kutu: 0, pencere: 0, zaman: 0 };
  const olcum = new Map<number, number>(); // gerilim kutusu → ölçülen akım
  const gecenler: Gecen[] = [];
  const elektronlar: Elektron[] = Array.from({ length: 150 }, () => ({ x: r(), e: isilEnerji(r), faz: r() * 6.28, hiz: 0.4 + r() * 1.2 }));
  let t = 0;
  let nPer = 1;

  const durum = () => {
    const s = Number(kZoom.value);
    const v = gerilimDen(Number(kV.value), kat.rev);
    const vj = eklemGerilimi(v, p);
    return { s, w: zoomDan(s), v, vj };
  };

  // ---- Aşamaların çizimi ----
  function kart(c: CanvasRenderingContext2D, W: number, H: number, S: number, a: number) {
    if (a <= 0.01) return;
    c.globalAlpha = a;
    const X = (m: number) => W / 2 + m * S;
    const Y = (m: number) => H / 2 - m * S;
    c.fillStyle = '#15402a';
    c.fillRect(0, 0, W, H);
    // bakır yollar ve lehim noktaları
    c.strokeStyle = '#c9a15a';
    c.lineWidth = Math.max(1.5, 0.6e-3 * S);
    c.beginPath();
    c.moveTo(X(-5.08e-3), Y(0)); c.lineTo(X(-30e-3), Y(0)); c.lineTo(X(-30e-3), Y(-16e-3));
    c.moveTo(X(5.08e-3), Y(0)); c.lineTo(X(30e-3), Y(0)); c.lineTo(X(30e-3), Y(16e-3));
    c.stroke();
    for (const sx of [-1, 1]) {
      c.fillStyle = '#d9b46a';
      c.beginPath(); c.arc(X(sx * 5.08e-3), Y(0), 1.1e-3 * S, 0, 6.3); c.fill();
      c.fillStyle = '#15402a';
      c.beginPath(); c.arc(X(sx * 5.08e-3), Y(0), 0.5e-3 * S, 0, 6.3); c.fill();
    }
    yaz(c, 'D1  1N4007', X(0), Y(5.5e-3), '#e6efe6', Math.max(9, 1.7e-3 * S), 'center');
    c.globalAlpha = 1;
  }

  function govde(c: CanvasRenderingContext2D, W: number, H: number, S: number, a: number, kesit: number) {
    if (a <= 0.01) return;
    c.globalAlpha = a;
    const X = (m: number) => W / 2 + m * S;
    const Y = (m: number) => H / 2 - m * S;
    const mx = 132e-6; // gövde merkezi, eklemden bir miktar sağda
    // bacaklar
    c.fillStyle = '#b9bcc2';
    for (const sx of [-1, 1]) {
      const x0 = mx + sx * (GOVDE.boy / 2);
      const x1 = sx * 5.08e-3;
      c.fillRect(Math.min(X(x0), X(x1)), Y(GOVDE.bacakCap / 2), Math.abs(X(x1) - X(x0)), GOVDE.bacakCap * S);
    }
    if (kat.govde !== 'eksenel') { govdeAlt(c, X, Y, S, a, kesit); return; }
    // gövde: kesit açıldıkça saydamlaşır
    c.fillStyle = `rgba(28,28,32,${1 - 0.82 * kesit})`;
    c.strokeStyle = '#555a66';
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect(X(mx - GOVDE.boy / 2), Y(GOVDE.cap / 2), GOVDE.boy * S, GOVDE.cap * S, 0.35e-3 * S);
    c.fill();
    c.stroke();
    // katot bandı (sağda)
    c.fillStyle = `rgba(222,222,226,${1 - 0.8 * kesit})`;
    c.fillRect(X(mx + GOVDE.boy / 2 - 1.1e-3), Y(GOVDE.cap / 2), 0.7e-3 * S, GOVDE.cap * S);
    c.globalAlpha = 1;
  }

  // köprü (DB-1 tipi, ≈ 8,8 × 6,5 mm, tipik) ve TVS (SMB, ≈ 4,3 × 3,6 mm) gövdeleri
  function govdeAlt(c: CanvasRenderingContext2D, X: (m: number) => number, Y: (m: number) => number, S: number, _a: number, kesit: number) {
    const gosterge = 1 - 0.82 * kesit;
    if (kat.govde === 'db') {
      const bw = 8.8e-3, bh = 6.5e-3;
      c.fillStyle = '#b9bcc2';
      for (let i = 0; i < 4; i++) c.fillRect(X(-3.9e-3 + i * 2.6e-3) - 0.4e-3 * S, Y(-bh / 2 - 3.2e-3), 0.8e-3 * S, 3.4e-3 * S);
      c.fillStyle = `rgba(28,28,32,${gosterge})`;
      c.strokeStyle = '#555a66';
      c.beginPath(); c.roundRect(X(-bw / 2), Y(bh / 2), bw * S, bh * S, 0.3e-3 * S); c.fill(); c.stroke();
      c.fillStyle = `rgba(222,222,226,${gosterge})`;
      ['~', '+', '~', '−'].forEach((m, i) => { c.font = `${Math.max(9, 1.2e-3 * S)}px ui-monospace, monospace`; c.textAlign = 'center'; c.fillText(m, X(-3.9e-3 + i * 2.6e-3), Y(-bh / 2 + 0.7e-3)); });
    } else {
      const bw = 4.3e-3, bh = 3.6e-3;
      c.fillStyle = '#b9bcc2';
      c.fillRect(X(-bw / 2 - 1.2e-3), Y(0.9e-3), 1.4e-3 * S, 1.8e-3 * S);
      c.fillRect(X(bw / 2 - 0.2e-3), Y(0.9e-3), 1.4e-3 * S, 1.8e-3 * S);
      c.fillStyle = `rgba(28,28,32,${gosterge})`;
      c.strokeStyle = '#555a66';
      c.beginPath(); c.roundRect(X(-bw / 2), Y(bh / 2), bw * S, bh * S, 0.2e-3 * S); c.fill(); c.stroke();
      c.fillStyle = `rgba(222,222,226,${gosterge})`;
      c.fillRect(X(bw / 2 - 0.9e-3), Y(bh / 2), 0.4e-3 * S, bh * S);
    }
    c.globalAlpha = 1;
  }

  function tepeTicks(emax: number): number[] {
    const adim = [0.25, 0.5, 1, 2, 5, 10].find((a) => emax / a <= 6) ?? 10;
    const out: number[] = [];
    for (let e = 0; e <= emax * 0.95; e += adim) out.push(e);
    return out;
  }

  function ic(c: CanvasRenderingContext2D, W: number, H: number, S: number, a: number) {
    if (a <= 0.01) return;
    c.globalAlpha = a;
    const X = (m: number) => W / 2 + m * S;
    const Y = (m: number) => H / 2 - m * S;
    const xs = -KATMAN.p;
    const xe = KATMAN.n + KATMAN.nArka;
    // iki bakır başlık (bacağın ucundaki "çivi başı"), çip arada
    c.fillStyle = '#c98a4b';
    c.fillRect(X(xs - 0.9e-3), Y(0.9e-3), 0.9e-3 * S, 1.8e-3 * S);
    c.fillRect(X(xe), Y(0.9e-3), 0.9e-3 * S, 1.8e-3 * S);
    // çip: p⁺ / n⁻ / n⁺ (katmanlar bu ölçekte ince, renkleri ayrı)
    const katlar: [number, number, string][] = [[xs, 0, '#c9584c'], [0, KATMAN.n, '#4a82c9'], [KATMAN.n, xe, '#2f5c99']];
    for (const [x0, x1, d] of katlar) {
      c.fillStyle = d;
      c.fillRect(X(x0), Y(CIP.yuk / 2), Math.max(1.5, (x1 - x0) * S), CIP.yuk * S);
    }
    const alt = Math.min(H - 52, Y(-0.9e-3) + 16);
    yaz(c, 'bakır başlık · anot (p)', X(xs - 0.45e-3), Math.max(54, Y(0.9e-3) - 8), renk.yazi, 11, 'center');
    yaz(c, 'bakır başlık · katot (n)', X(xe + 0.45e-3), Math.max(54, Y(0.9e-3) - 8), renk.yazi, 11, 'center');
    yaz(c, `silisyum çip ≈ ${olcekYaz(CIP.yuk)} × ${olcekYaz(xe - xs)} (tipik)`, X((xs + xe) / 2), alt, renk.yazi, 11, 'center');
    c.globalAlpha = 1;
  }

  function katman(c: CanvasRenderingContext2D, W: number, H: number, S: number, a: number, v: number) {
    if (a <= 0.01) return;
    c.globalAlpha = a;
    const X = (m: number) => W / 2 + m * S;
    const top = 70;
    const bot = H - 70;
    // anot tarafındaki bakır başlık ve katot tarafındaki alt taş uzanıyor
    c.fillStyle = '#c98a4b';
    c.fillRect(0, top, Math.max(0, X(-KATMAN.p)), bot - top);
    const bolge = (x0: number, x1: number, dolgu: string) => {
      c.fillStyle = dolgu;
      c.fillRect(X(x0), top, Math.max(0.5, (x1 - x0) * S), bot - top);
    };
    bolge(-KATMAN.p, 0, id === 'schottky' ? 'rgba(201,138,75,0.55)' : 'rgba(255,122,107,0.42)');
    bolge(0, KATMAN.n, 'rgba(90,169,255,0.30)');
    bolge(KATMAN.n, KATMAN.n + KATMAN.nArka, 'rgba(90,169,255,0.55)');
    // boşaltılmış bölge
    const Wd = genislik(v, p);
    const pay = nPayi(p);
    const xn = Wd * pay;
    const xp = Wd * (1 - pay);
    c.fillStyle = 'rgba(8,16,40,0.78)';
    c.fillRect(X(-xp), top, Math.max(1.5, (xn + xp) * S), bot - top);
    c.strokeStyle = renk.sicak;
    c.lineWidth = 1.2;
    c.strokeRect(X(-xp), top, Math.max(1.5, (xn + xp) * S), bot - top);
    // sabit iyonlar: n tarafında artı, p tarafında eksi; alan n'den p'ye
    if ((xn + xp) * S > 14) {
      c.font = '11px ui-monospace, monospace';
      c.textAlign = 'center';
      const sat = 6;
      for (let i = 0; i < sat; i++) {
        const y = top + 22 + (i * (bot - top - 44)) / (sat - 1);
        c.fillStyle = renk.artı;
        c.fillText('+', X(xn / 2), y);
        if (xp * S > 6) { c.fillStyle = renk.eksi; c.fillText('−', X(-xp / 2), y); }
      }
      c.strokeStyle = renk.sicak;
      c.fillStyle = renk.sicak;
      const ay = (top + bot) / 2;
      const xA = X(xn / 2) + Math.min(14, (xn * S) / 3);
      const xB = X(-xp / 2) - Math.min(14, (xn * S) / 3);
      c.beginPath(); c.moveTo(xA, ay); c.lineTo(xB, ay); c.stroke();
      c.beginPath(); c.moveTo(xB, ay); c.lineTo(xB + 6, ay - 4); c.lineTo(xB + 6, ay + 4); c.fill();
    }
    // etiketler
    yaz(c, `${kat.sol} (${kat.solAd}) ${olcumKisa(KATMAN.p)}`, X(-KATMAN.p / 2), top - 28, id === 'schottky' ? renk.sicak : renk.artı, 11, 'center');
    yaz(c, `n taban ${olcumKisa(KATMAN.n)}`, sinirla(X(KATMAN.n / 2), X(0) + 90, W - 80), top - 10, renk.eksi, 11, 'center');
    yaz(c, 'bakır başlık', Math.max(50, X(-KATMAN.p) / 2), top - 10, renk.soluk, 11, 'center');
    yaz(c, `boşaltılmış bölge ${olcumKisa(Wd)}`, X((xn - xp) / 2), bot + 18, renk.sicak, 11, 'center');
    c.globalAlpha = 1;
  }
  const olcumKisa = (m: number) => `≈ ${olcekYaz(m)}`;

  // son kat: enerji tepesi ve sayım
  function tepeKati(c: CanvasRenderingContext2D, W: number, H: number, S: number, a: number, v: number, vj: number, dt: number) {
    if (a <= 0.01) return;
    c.globalAlpha = a;
    const X = (m: number) => W / 2 + m * S;
    const top = 222;
    const bot = H - 70;
    const Emax = Math.max(1.0, tepe(vj, p) * 1.12 + 0.05);
    const EY = (e: number) => bot - (e / Emax) * (bot - top);
    const Wd = genislik(v, p);
    const pay = nPayi(p);
    const xn = Wd * pay;
    const xp = Wd * (1 - pay);
    const hTepe = tepe(vj, p); // n tarafı tabanından p tarafı tepesine
    const Ec = (x: number) => {
      // iki yanda parabol; düşüşün p payı (1 − pay), n payı pay (pay = n tarafının genişlik payı)
      if (x <= -xp) return hTepe;
      if (x >= xn) return 0;
      if (x < 0) { const u = -x / xp; return hTepe - hTepe * (1 - pay) * (1 - u * u); }
      const u = (xn - x) / xn;
      return hTepe * pay * u * u;
    };
    // sol (p) ve sağ (n) bölge arka planları
    c.fillStyle = 'rgba(255,122,107,0.10)';
    c.fillRect(0, top, X(-xp), bot - top);
    c.fillStyle = 'rgba(90,169,255,0.10)';
    c.fillRect(X(xn), top, W - X(xn), bot - top);
    // tepe profili
    c.beginPath();
    for (let px = 0; px <= W; px += 3) {
      const x = (px - W / 2) / S;
      const y = EY(Ec(x));
      px ? c.lineTo(px, y) : c.moveTo(px, y);
    }
    c.lineTo(W, bot); c.lineTo(0, bot); c.closePath();
    c.fillStyle = 'rgba(255,180,84,0.13)';
    c.fill();
    c.beginPath();
    for (let px = 0; px <= W; px += 3) {
      const x = (px - W / 2) / S;
      const y = EY(Ec(x));
      px ? c.lineTo(px, y) : c.moveTo(px, y);
    }
    c.strokeStyle = renk.sicak;
    c.lineWidth = 2.4;
    c.stroke();
    // yükseklik oku ve yazısı
    const xk = Math.min(W - 70, Math.max(110, X(-xp) - 30));
    c.strokeStyle = renk.sicak; c.lineWidth = 1;
    c.beginPath(); c.moveTo(xk, EY(0)); c.lineTo(xk, EY(hTepe)); c.stroke();
    yaz(c, `tepe ${ondalik(hTepe, 2)} eV`, xk - 6, EY(hTepe / 2) + 4, renk.sicak, 12, 'right');
    // eksen
    for (const e of tepeTicks(Emax)) yaz(c, `${ondalik(e, 2)}`, 6, EY(e) - 3, renk.soluk, 10);
    yaz(c, 'enerji (eV): elektron için iletim bandının kenarı; n tarafının tabanı 0', 10, top - 8, renk.soluk, 11);
    const lej: [string, string][] = [[renk.eksi, 'n tarafındaki elektron, yükseklik = enerjisi'], [renk.vurgu, `tepeyi aşıp ${id === 'schottky' ? 'metale' : 'p tarafına'} geçen elektron`], [renk.sicak, 'halka: karşı tarafta birleşiyor'], [renk.soluk, kat.zayif]];
    lej.forEach(([r2, m], i) => { c.fillStyle = r2; c.beginPath(); c.arc(18, 56 + i * 22, 4, 0, 6.3); c.fill(); yaz(c, m, 30, 60 + i * 22, renk.yazi, 11); });
    yaz(c, `${id === 'schottky' ? 'metal' : 'p'} (anot)`, 10, bot + 36, renk.artı, 11);
    yaz(c, 'n (katot)', W - 10, bot + 36, renk.eksi, 11, 'right');
    yaz(c, `boşaltılmış bölge ≈ ${olcekYaz(Wd)}`, X((xn - xp) / 2), bot + 18, renk.sicak, 11, 'center');

    // n tarafındaki elektronlar: her nokta bir elektron, yükseklik ısıl enerjisi (Boltzmann kuyruğu)
    const nBas = Math.max(X(xn) + 12, W * 0.55);
    for (const e of elektronlar) {
      const y = EY(Math.min(e.e, Emax * 0.97));
      const gx = nBas + (W - 70 - nBas) * (0.5 + 0.5 * Math.sin(e.faz + t * e.hiz));
      c.fillStyle = renk.eksi;
      c.globalAlpha = a * 0.75;
      c.beginPath(); c.arc(gx, y, 2.4, 0, 6.3); c.fill();
    }
    c.globalAlpha = a;

    // sayım: tepeyi aşan elektronlar (modülden), her parlama = nPer elektron
    const ileri = (denemeAkimi(p) * asanOran(vj, p)) / Q_E; // n → p, tepeyi aşanlar (brüt)
    const geri = (v < 0 ? Math.max(p.is, -akim(v, p)) : p.is) / Q_E; // p → n: kaçak, ters yönde delinme eklenir
    nPer = Math.pow(10, Math.max(0, Math.ceil(Math.log10(Math.max(ileri, geri, 1) / 45))));
    const net = ileri - geri;
    const lamF = (ileri / nPer) * dt;
    const lamG = (geri / nPer) * dt;
    const nf = poisson(lamF, r);
    const ng = poisson(lamG, r);
    sayac.pencere += nf - ng;
    sayac.zaman += dt;
    for (let i = 0; i < Math.min(nf, 6); i++) gecenler.push({ x: 0, e: isilEnerji(r) * 0.4, t: -r() * 0.05, yon: 1 });
    for (let i = 0; i < Math.min(ng, 6); i++) gecenler.push({ x: 0, e: 0, t: -r() * 0.05, yon: -1 });
    const xSag = W - 100;
    const xSol = Math.max(50, X(-xp) - 50);
    for (let i = gecenler.length - 1; i >= 0; i--) {
      const g = gecenler[i];
      g.t += dt;
      const sure = 1.2;
      if (g.t > sure) { gecenler.splice(i, 1); continue; }
      if (g.t < 0) continue;
      const u = g.t / sure;
      if (g.yon === 1) {
        // ileri: toplam enerjisi tepenin biraz üstünde; yatay gider, aradaki boşluk kinetik enerjisi
        const px = xSag + (xSol - xSag) * u;
        const py = EY(hTepe + 0.03 + g.e);
        c.fillStyle = renk.vurgu;
        c.beginPath(); c.arc(px, py, 4.2, 0, 6.3); c.fill();
        if (px < X(-xp)) {
          c.strokeStyle = renk.sicak; c.lineWidth = 1.5;
          c.beginPath(); c.arc(px, py, 5 + 14 * (u - (xSag - X(-xp)) / (xSag - xSol)), 0, 6.3); c.stroke();
        }
      } else {
        // geri kaçak: p tarafından n tarafına, tepeden aşağı kayar
        const px = xSol + (xSag - xSol) * u;
        const xw = (px - W / 2) / S;
        c.fillStyle = renk.soluk;
        c.beginPath(); c.arc(px, EY(Ec(xw) + 0.012), 3.6, 0, 6.3); c.fill();
      }
    }
    c.globalAlpha = 1;

    // HUD
    const akimM = akim(v, p);
    ok('v', `${ondalik(v, 2)} V`);
    ok('i', birimYaz(akimM, 'A'));
    ok('tepe', `${ondalik(hTepe, 2)} eV`);
    ok('w', olcekYaz(Wd));
    ok('hiz', `${ustlu(Math.abs(net))} elektron/s`);
    ok('nper', `1 parlama ≈ ${ustlu(nPer)} elektron`);

    // ölçüm: sayımdan çıkan akımı kutulara yaz
    const kutuAnahtar = v < 0 ? -1000 - Math.round(-v / 0.1) : Math.round(v / 0.02);
    if (sayac.zaman > 0.8) {
      const iOl = (((v < 0 ? -sayac.pencere : sayac.pencere) * nPer) / sayac.zaman) * Q_E;
      if (Math.abs(v) > 0.05 && iOl > 1e-10) olcum.set(kutuAnahtar, iOl);
      sayac.pencere = 0; sayac.zaman = 0;
    }
    if (sayac.kutu !== kutuAnahtar) { sayac.kutu = kutuAnahtar; sayac.pencere = 0; sayac.zaman = 0; }
  }

  // sağ üstte tek grafik: I–V (log akım), eğri modülden, noktalar sayımdan. Zener ve TVS'te ters yön, ötekilerde ileri yön.
  const tersMod = id === 'zener' || id === 'tvs';
  function egri(c: CanvasRenderingContext2D, W: number, a: number, v: number) {
    if (a <= 0.01) return;
    c.globalAlpha = a;
    const gw = Math.min(250, W * 0.34);
    const gh = 112;
    const x0 = W - gw - 22;
    const y0 = 62;
    c.fillStyle = 'rgba(7,13,32,0.82)';
    c.fillRect(x0 - 40, y0 - 24, gw + 58, gh + 50);
    const xmax = tersMod ? kat.rev : 0.9;
    const VX = (u: number) => x0 + (u / xmax) * gw;
    const lo = -9;
    const hi = tersMod ? 1.2 : 0.7;
    const IY = (i: number) => y0 + gh - ((Math.log10(Math.max(i, 1e-12)) - lo) / (hi - lo)) * gh;
    const ak = (u: number) => (tersMod ? -akim(-u, p) : akim(u, p));
    c.strokeStyle = renk.cizgi;
    c.lineWidth = 1;
    c.strokeRect(x0, y0, gw, gh);
    yaz(c, tersMod ? 'I–V (ters yön, logaritmik akım)' : 'I–V (ileri yön, logaritmik akım)', x0 - 32, y0 - 10, renk.soluk, 10);
    for (const d of tersMod ? [-8, -6, -4, -2, 0] : [-8, -6, -4, -2, 0]) {
      c.beginPath(); c.moveTo(x0, IY(10 ** d)); c.lineTo(x0 + gw, IY(10 ** d)); c.stroke();
      yaz(c, d === 0 ? '1 A' : `1e${String(d).replace('-', '−')}`, x0 - 4, IY(10 ** d) + 3, renk.soluk, 9, 'right');
    }
    const ticks = tersMod ? [0, xmax / 3, (2 * xmax) / 3, xmax] : [0, 0.3, 0.6, 0.9];
    for (const u of ticks) yaz(c, `${tersMod ? '−' : ''}${ondalik(u, tersMod ? 0 : 1)} V`, VX(u), y0 + gh + 13, renk.soluk, 9, 'center');
    c.beginPath();
    for (let k = 0; k <= 120; k++) {
      const u = (k / 120) * xmax;
      const i = ak(u);
      k ? c.lineTo(VX(u), IY(i)) : c.moveTo(VX(u), IY(i));
    }
    c.strokeStyle = renk.sicak; c.lineWidth = 2; c.stroke();
    c.fillStyle = renk.vurgu2;
    for (const [k, i] of olcum) {
      const u = k <= -1000 ? (-k - 1000) * 0.1 : k * 0.02;
      if ((tersMod && k <= -1000) || (!tersMod && k > -1000)) { c.beginPath(); c.arc(VX(u), IY(i), 2.6, 0, 6.3); c.fill(); }
    }
    const uu = tersMod ? -v : v;
    if (uu > 0) {
      c.fillStyle = renk.yazi;
      c.beginPath(); c.arc(VX(Math.min(uu, xmax)), IY(ak(Math.min(uu, xmax))), 4, 0, 6.3); c.fill();
    }
    c.globalAlpha = 1;
  }

  function ciz(dt = 0) {
    const { c, w: W, h: H } = tuvalKur(tuval, 470);
    const { s, w, v, vj } = durum();
    const lw = Math.log10(w);
    const S = W / w; // px / m
    c.clearRect(0, 0, W, H);
    c.fillStyle = renk.zemin;
    c.fillRect(0, 0, W, H);

    const kartA = 1;
    const kabukA = 1 - yumusak(-2.4, -2.8, lw);
    const icA = yumusak(-2.0, -2.5, lw) * (1 - yumusak(-3.3, -3.7, lw));
    const katA = yumusak(-3.3, -3.7, lw) * (1 - yumusak(LOG_W1 + 0.8, LOG_W1 + 0.4, lw));
    const tepeA = yumusak(LOG_W1 + 0.8, LOG_W1 + 0.4, lw);
    kart(c, W, H, S, kartA * (1 - yumusak(-2.2, -3.0, lw)));
    govde(c, W, H, S, kabukA, yumusak(-1.9, -2.4, lw));
    ic(c, W, H, S, icA);
    katman(c, W, H, S, katA, v);
    tepeKati(c, W, H, S, tepeA, v, vj, dt);
    egri(c, W, tepeA, v);

    // ölçek çubuğu ve aşama adı
    const L = guzelUzunluk(w * 0.18);
    const pxL = L * S;
    c.strokeStyle = renk.yazi; c.lineWidth = 2;
    c.beginPath(); c.moveTo(W - 20 - pxL, H - 14); c.lineTo(W - 20, H - 14); c.moveTo(W - 20 - pxL, H - 19); c.lineTo(W - 20 - pxL, H - 9); c.moveTo(W - 20, H - 19); c.lineTo(W - 20, H - 9); c.stroke();
    yaz(c, olcekYaz(L), W - 20 - pxL / 2, H - 22, renk.yazi, 12, 'center');
    const ad = lw > -1.8 ? 'kart' : lw > -2.4 ? 'kabuk' : lw > -3.5 ? 'iç yapı: bakır başlıklar ve çip' : lw > LOG_W1 + 0.6 ? 'çipin katmanları' : 'elektronların gördüğü yer';
    yaz(c, `${ad} · görünen genişlik ${olcekYaz(w)}`, 12, 20, renk.yazi, 12);
    ok('olcek', olcekYaz(w));
    ok('asama', ad);
    kok.dataset.ad = ad;
    const sonKat = lw <= LOG_W1 + 0.6;
    if (!sonKat) ok('nper', '');
    const ay = kok.querySelector<HTMLElement>('.dg-ayr');
    if (ay) ay.style.display = sonKat ? '' : 'none';
    kok.dataset.zoom = String(s);
  }

  const dongu = donguKur({
    eleman: kok,
    adim(dt) {
      t += dt;
      ciz(dt);
    },
  });
  void dongu;
  const yenile = () => ciz(0);
  kZoom.addEventListener('input', yenile);
  kV.addEventListener('input', () => {
    olcum.clear();
    yenile();
  });
  new ResizeObserver(yenile).observe(tuval);
  kok.querySelectorAll<HTMLButtonElement>('[data-git]').forEach((b) =>
    b.addEventListener('click', () => {
      kZoom.value = b.dataset.git!;
      yenile();
    }),
  );
  kV.value = String(kat.v0);
  yenile();
  void vbi; void vt;
}

export type { DiyotPar };

// =====================================================================================
// 3) ZENER GÖREVİ: kaynak dalgalanırken çıkışı 5,1 V'ta elinle tut, sonra Zener tutsun
// =====================================================================================
export function zenerGorevKur(kok: HTMLElement, id: DiyotId) {
  const p = PARCALAR[id];
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const dBasla = kok.querySelector<HTMLButtonElement>('[data-basla]')!;
  const dDiyot = kok.querySelector<HTMLButtonElement>('[data-diyot]')!;
  const kR = kok.querySelector<HTMLInputElement>('[data-reosta]')!;
  const sahne = kok.querySelector<HTMLElement>('[data-sahne]')!;
  const ok = (ad: string, m: string) => { const e = kok.querySelector<HTMLElement>(`[data-ok="${ad}"]`); if (e) e.textContent = m; };
  const ADIM = 0.02;
  const n = Math.round(ZGOREV.sure / ADIM);
  const renk = renkOku(kok);
  let durum: 'bekle' | 'ben' | 'bitti' | 'diyot' | 'son' = 'bekle';
  let ts = 0;
  let el: number[] = [];
  const hata = (v: number[]) => ({
    rms: Math.sqrt(v.reduce((a, b) => a + (b - ZGOREV.hedef) ** 2, 0) / Math.max(1, v.length)),
    enb: v.reduce((a, b) => Math.max(a, Math.abs(b - ZGOREV.hedef)), 0),
  });
  const elCikis = () => el.map((r, k) => direncCikis(vinZ(k * ADIM), r));
  const zCikis = () => Array.from({ length: n }, (_, k) => zenerCikis(vinZ(k * ADIM), p));
  const mV = (x: number) => `${Math.round(x * 1000)} mV`;

  function ciz() {
    const { c, w, h } = tuvalKur(tuval, 372);
    c.clearRect(0, 0, w, h);
    const sol = 58, sag = w - 100;
    const X = (t: number) => sol + (t / ZGOREV.sure) * (sag - sol);
    const vU = 24, vA = 232;
    const VY = (v: number) => vU + (1 - v / 14) * (vA - vU);
    const rU = 262, rA = 352;
    const RY = (r: number) => rU + (1 - (r - 0) / 750) * (rA - rU);
    c.lineWidth = 1; c.strokeStyle = renk.cizgi;
    c.strokeRect(sol, vU, sag - sol, vA - vU); c.strokeRect(sol, rU, sag - sol, rA - rU);
    yaz(c, 'gerilim (V)', sol, vU - 8, renk.soluk, 11);
    yaz(c, 'serideki direnç (Ω): senin elin ve Zener devresinde sabit direnç', sol, rU - 8, renk.soluk, 11);
    for (const v of [0, 5.1, 10]) yaz(c, String(v).replace('.', ','), sol - 6, VY(v) + 4, renk.soluk, 10, 'right');
    for (const r of [0, 350, 700]) yaz(c, String(r), sol - 6, RY(r) + 4, renk.soluk, 10, 'right');
    for (let t = 0; t <= ZGOREV.sure; t += 2) yaz(c, `${t} s`, X(t), rA + 14, renk.soluk, 10, 'center');
    // hedef
    c.setLineDash([5, 4]); c.strokeStyle = renk.sicak;
    c.beginPath(); c.moveTo(sol, VY(ZGOREV.hedef)); c.lineTo(sag, VY(ZGOREV.hedef)); c.stroke(); c.setLineDash([]);
    yaz(c, 'hedef 5,1 V', sag + 6, VY(ZGOREV.hedef) - 12, renk.sicak, 10);
    // kaynak
    const son = durum === 'bekle' ? 0 : durum === 'ben' ? ts : ZGOREV.sure;
    c.strokeStyle = renk.soluk; c.lineWidth = 1.4; c.beginPath();
    for (let k = 0; k <= 300; k++) { const t = (k / 300) * Math.max(son, 0.001); k ? c.lineTo(X(t), VY(vinZ(t))) : c.moveTo(X(t), VY(vinZ(t))); }
    c.stroke();
    yaz(c, 'kaynak', sag + 6, VY(vinZ(ZGOREV.sure)) + 4, renk.soluk, 10);
    // senin çıkışın
    if (el.length > 1) {
      c.strokeStyle = renk.vurgu2; c.lineWidth = 2; c.beginPath();
      el.forEach((r, k) => { const y = VY(direncCikis(vinZ(k * ADIM), r)); k ? c.lineTo(X(k * ADIM), y) : c.moveTo(X(k * ADIM), y); });
      c.stroke();
      c.strokeStyle = renk.vurgu2; c.lineWidth = 1.4; c.beginPath();
      el.forEach((r, k) => { const y = RY(r); k ? c.lineTo(X(k * ADIM), y) : c.moveTo(X(k * ADIM), y); });
      c.stroke();
      yaz(c, 'sen', sag + 6, VY(3.2), renk.vurgu2, 11);
    }
    if (durum === 'diyot' || durum === 'son') {
      const zs = durum === 'son' ? n : Math.min(n, Math.floor(ts / ADIM));
      c.strokeStyle = renk.sicak; c.lineWidth = 2.2; c.beginPath();
      for (let k = 0; k <= zs; k++) { const y = VY(zenerCikis(vinZ(k * ADIM), p)); k ? c.lineTo(X(k * ADIM), y) : c.moveTo(X(k * ADIM), y); }
      c.stroke();
      c.strokeStyle = renk.sicak; c.lineWidth = 1.4; c.beginPath(); c.moveTo(X(0), RY(ZGOREV.rSeri)); c.lineTo(X(zs * ADIM), RY(ZGOREV.rSeri)); c.stroke();
      yaz(c, '1N4733A', sag + 6, VY(1.8), renk.sicak, 11);
    }
    if (durum === 'ben' || durum === 'diyot') { c.strokeStyle = renk.soluk; c.lineWidth = 1; c.beginPath(); c.moveTo(X(ts), vU); c.lineTo(X(ts), rA); c.stroke(); }
    if (durum === 'bekle') yaz(c, 'Başla\'ya bas, sonra kaydırıcıyla çıkışı 5,1 V çizgisinde tut', w / 2, VY(8.2), renk.soluk, 12, 'center');
  }

  function yaziGuncelle() {
    const he = el.length > 10 ? hata(elCikis()) : null;
    const hz = durum === 'son' || durum === 'diyot' ? hata(zCikis()) : null;
    ok('r', `${Math.round(Number(kR.value))} Ω`);
    ok('ben', he ? mV(he.rms) : '—');
    ok('benmax', he ? mV(he.enb) : '—');
    ok('zen', hz && durum === 'son' ? mV(hz.rms) : '—');
    ok('zenmax', hz && durum === 'son' ? mV(hz.enb) : '—');
    const not = kok.querySelector<HTMLElement>('[data-not]');
    if (not) {
      if (durum === 'bitti' && he) not.textContent = `Çıkışı hedeften ortalama ${mV(he.rms)}, en çok ${mV(he.enb)} saptırdın. Şimdi aynı kaynağı Zener'e ver.`;
      else if (durum === 'son' && he && hz) not.textContent = `Zener ortalama ${mV(hz.rms)}, en çok ${mV(hz.enb)} saptı. Hiçbir şeyi ölçmüyor: kaynak yükselince Zener'den daha çok akım geçiyor, seri dirençteki düşüş de aynı oranda büyüyor, çıkış yerinde kalıyor. Bedeli, hiç yük olmasa da hep akım çekmesi.`;
      else not.textContent = '';
    }
    dBasla.textContent = durum === 'bekle' ? 'Başla' : 'Bir daha dene';
    dBasla.disabled = durum === 'ben' || durum === 'diyot';
    dDiyot.disabled = !(durum === 'bitti' || durum === 'son');
    sahne.dataset.durum = durum;
    kok.dataset.durum = durum;
  }
  const dongu = donguKur({
    eleman: kok, otomatik: false,
    adim(dt) {
      if (durum === 'ben') {
        ts += dt;
        while (el.length * ADIM <= ts && el.length < n) el.push(Number(kR.value));
        if (ts >= ZGOREV.sure) { while (el.length < n) el.push(Number(kR.value)); durum = 'bitti'; dongu.durdur(); yaziGuncelle(); }
      } else if (durum === 'diyot') {
        ts += dt;
        if (ts >= ZGOREV.sure) { ts = ZGOREV.sure; durum = 'son'; dongu.durdur(); yaziGuncelle(); }
      }
      kok.dataset.t = ts.toFixed(2);
      ciz();
    },
  });
  dBasla.addEventListener('click', () => { el = []; ts = 0; durum = 'ben'; yaziGuncelle(); dongu.baslat(); kR.focus({ preventScroll: true }); });
  dDiyot.addEventListener('click', () => { if (durum === 'bitti' || durum === 'son') { ts = 0; durum = 'diyot'; yaziGuncelle(); dongu.baslat(); } });
  kR.addEventListener('input', yaziGuncelle);
  new ResizeObserver(() => ciz()).observe(tuval);
  yaziGuncelle(); ciz();
}

// =====================================================================================
// 4) SCHOTTKY GÖREVİ: aynı iniş hızında geri kaçan yükü yarıştır
// =====================================================================================
export function schottkyGorevKur(kok: HTMLElement, id: DiyotId) {
  void id;
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const kHiz = kok.querySelector<HTMLInputElement>('[data-hiz]')!;
  const dDiyot = kok.querySelector<HTMLButtonElement>('[data-diyot]')!;
  const ok = (ad: string, m: string) => { const e = kok.querySelector<HTMLElement>(`[data-ok="${ad}"]`); if (e) e.textContent = m; };
  const renk = renkOku(kok);
  let devraldi = false;
  const hizDan = () => 1e6 * Math.pow(10, -1 + (3 * Number(kHiz.value)) / 1000); // A/s: 0,1 … 100 A/µs
  const zaman = (t: number) => (t >= 1e-6 ? `${ondalik(t * 1e6, t >= 1e-5 ? 0 : 1)} µs` : `${Math.round(t * 1e9)} ns`);

  function ciz() {
    const { c, w, h } = tuvalKur(tuval, 372);
    c.clearRect(0, 0, w, h);
    const a = hizDan();
    const rK = toparlanma(TOPARLANMA.redresor, a);
    const rS = toparlanma(TOPARLANMA.schottky, a);
    const sol = 64, sag = w - 70, ust = 26, alt = h - 34;
    const tmax = Math.max(rK.bitis, devraldi ? rS.bitis : 0) * 1.25;
    const imin = -Math.max(1.2, rK.irr * 1.2);
    const imax = 1.25;
    const X = (t: number) => sol + (t / tmax) * (sag - sol);
    const Y = (i: number) => ust + (1 - (i - imin) / (imax - imin)) * (alt - ust);
    c.lineWidth = 1; c.strokeStyle = renk.cizgi; c.strokeRect(sol, ust, sag - sol, alt - ust);
    c.beginPath(); c.moveTo(sol, Y(0)); c.lineTo(sag, Y(0)); c.stroke();
    yaz(c, 'diyot akımı (A): + ileri, − ters yönde geri kaçan', sol, ust - 8, renk.soluk, 11);
    for (const i of [1, 0, imin]) yaz(c, `${i === imin ? ondalik(imin, 1) : i}`.replace('-', '−'), sol - 6, Y(i) + 4, renk.soluk, 10, 'right');
    for (let k = 0; k <= 4; k++) yaz(c, zaman((tmax * k) / 4), X((tmax * k) / 4), alt + 16, renk.soluk, 10, 'center');
    const yol = (r: ReturnType<typeof toparlanma>, kapat: boolean) => {
      c.beginPath();
      for (let k = 0; k <= 400; k++) { const t = (k / 400) * tmax; const i = toparlanmaAkimi(r, a, t); k ? c.lineTo(X(t), Y(i)) : c.moveTo(X(t), Y(i)); }
      if (kapat) { c.lineTo(X(tmax), Y(0)); c.lineTo(X(0), Y(0)); c.closePath(); }
    };
    // 1N4007: ters yönde taralı alan = geri kaçan yük
    c.save(); c.beginPath(); c.rect(sol, Y(0), sag - sol, alt - Y(0)); c.clip();
    yol(rK, true); c.fillStyle = 'rgba(169,228,255,0.30)'; c.fill(); c.restore();
    yol(rK, false); c.strokeStyle = renk.vurgu2; c.lineWidth = 2; c.stroke();
    yaz(c, '1N4007', sag + 6, Y(0.4) + 4, renk.vurgu2, 11);
    if (devraldi) {
      c.save(); c.beginPath(); c.rect(sol, Y(0), sag - sol, alt - Y(0)); c.clip();
      yol(rS, true); c.fillStyle = 'rgba(255,180,84,0.35)'; c.fill(); c.restore();
      yol(rS, false); c.strokeStyle = renk.sicak; c.lineWidth = 2.2; c.stroke();
      yaz(c, '1N5819', sag + 6, Y(0.4) + 20, renk.sicak, 11);
    }
    ok('hiz', `${ondalik(a / 1e6, a >= 1e7 ? 0 : 1)} A/µs`);
    ok('dusme', zaman(rK.t0));
    ok('k-qrr', `${birimYaz(rK.qrr, 'C')}`);
    ok('k-irr', `${birimYaz(rK.irr, 'A')}`);
    ok('k-kayip', `${birimYaz(rK.kayip, 'W')}`);
    ok('s-qrr', devraldi ? `${birimYaz(rS.qrr, 'C')}` : '—');
    ok('s-irr', devraldi ? `${birimYaz(rS.irr, 'A')}` : '—');
    ok('s-kayip', devraldi ? `${birimYaz(rS.kayip, 'W')}` : '—');
    const not = kok.querySelector<HTMLElement>('[data-not]');
    if (not) {
      const yet = rK.yetisir ? '' : ` Bu hızda akımın sıfıra inmesi ${zaman(rK.t0)} sürüyor; ${ondalik(TOPAR.f / 1000, 0)} kHz'in bir periyodunun %${Math.round(TOPAR.dusmeOran * 100)}'inden (${zaman(TOPAR.dusmeOran / TOPAR.f)}) uzun, yani anahtarlama bu hıza yetişmiyor.`;
      not.textContent = devraldi
        ? `Aynı hızda 1N5819 ${birimYaz(rS.qrr, 'C')} geri kaçırıyor, 1N4007 ${birimYaz(rK.qrr, 'C')}: ${rS.qrr > 0 ? `${Math.round(rK.qrr / rS.qrr)} kat` : 'çok'} fark.${yet}`
        : `1N4007 bu hızda ${birimYaz(rK.qrr, 'C')} geri kaçırıyor. Kaydırıcıyı yavaşlattıkça azalıyor, ama anahtarlama yetişmeyince bunun da bir sınırı var.${yet}`;
    }
    dDiyot.textContent = devraldi ? 'Yalnız 1N4007' : 'Schottky devralsın';
    kok.dataset.durum = devraldi ? 'son' : 'bekle';
  }
  kHiz.addEventListener('input', ciz);
  dDiyot.addEventListener('click', () => { devraldi = !devraldi; ciz(); });
  new ResizeObserver(() => ciz()).observe(tuval);
  ciz();
}

// =====================================================================================
// 5) TVS GÖREVİ: ani darbeyi çip yanmadan yakala (elle yetişilemiyor)
// =====================================================================================
export function tvsGorevKur(kok: HTMLElement, id: DiyotId) {
  const p = PARCALAR[id];
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const dHazir = kok.querySelector<HTMLButtonElement>('[data-basla]')!;
  const dYakala = kok.querySelector<HTMLButtonElement>('[data-anahtar]')!;
  const dDiyot = kok.querySelector<HTMLButtonElement>('[data-diyot]')!;
  const ok = (ad: string, m: string) => { const e = kok.querySelector<HTMLElement>(`[data-ok="${ad}"]`); if (e) e.textContent = m; };
  const renk = renkOku(kok);
  let durum: 'bekle' | 'hazir' | 'darbe' | 'bitti' | 'son' = 'bekle';
  let zamanlayici = 0;
  let t0 = 0;
  let tepki = 0;
  const TMAX = 60e-6;
  const acik = (t: number) => TGOREV.voc * darbe(t);
  const korumali = (t: number) => tvsGerilimi(TGOREV.voc * darbe(t), p);
  // TVS'in yuttuğu enerji (J): ∫ V·I dt, I = (Voc·s − V)/Rs
  const enerji = () => { let e = 0; const dt = 0.05e-6; for (let t = 0; t < 200e-6; t += dt) { const v = korumali(t); e += v * Math.max(0, (TGOREV.voc * darbe(t) - v) / TVS_RS) * dt; } return e; };

  function ciz() {
    const { c, w, h } = tuvalKur(tuval, 372);
    c.clearRect(0, 0, w, h);
    const sol = 58, sag = w - 104, ust = 26, alt = h - 34;
    const X = (t: number) => sol + (t / TMAX) * (sag - sol);
    const Y = (v: number) => ust + (1 - v / 110) * (alt - ust);
    c.lineWidth = 1; c.strokeStyle = renk.cizgi; c.strokeRect(sol, ust, sag - sol, alt - ust);
    yaz(c, 'çipin bacağındaki gerilim (V)', sol, ust - 8, renk.soluk, 11);
    for (const v of [0, 24, 50, 100]) yaz(c, String(v), sol - 6, Y(v) + 4, renk.soluk, 10, 'right');
    for (const t of [0, 20, 40, 60]) yaz(c, `${t} µs`, X(t * 1e-6), alt + 16, renk.soluk, 10, 'center');
    c.setLineDash([5, 4]); c.strokeStyle = renk.artı;
    c.beginPath(); c.moveTo(sol, Y(TGOREV.cipSinir)); c.lineTo(sag, Y(TGOREV.cipSinir)); c.stroke(); c.setLineDash([]);
    yaz(c, `sınır ${TGOREV.cipSinir} V`, sag + 6, Y(TGOREV.cipSinir) - 6, renk.artı, 10);
    if (durum === 'darbe' || durum === 'bitti' || durum === 'son') {
      c.beginPath();
      for (let k = 0; k <= 300; k++) { const t = (k / 300) * TMAX; k ? c.lineTo(X(t), Y(acik(t))) : c.moveTo(X(t), Y(acik(t))); }
      c.strokeStyle = renk.vurgu2; c.lineWidth = 2; c.stroke();
      yaz(c, 'korumasız', sag + 6, Y(60) + 4, renk.vurgu2, 11);
    }
    if (durum === 'son') {
      c.beginPath();
      for (let k = 0; k <= 300; k++) { const t = (k / 300) * TMAX; k ? c.lineTo(X(t), Y(korumali(t))) : c.moveTo(X(t), Y(korumali(t))); }
      c.strokeStyle = renk.sicak; c.lineWidth = 2.4; c.stroke();
      yaz(c, 'SMBJ12A', sag + 6, Y(10), renk.sicak, 11);
    }
    if (durum === 'bitti' || durum === 'son') {
      yaz(c, `tuşa basman: darbeden ${tepki >= 1000 ? ondalik(tepki / 1000, 2) + ' s' : Math.round(tepki) + ' ms'} sonra  →`, sag - 6, Y(95), renk.yazi, 12, 'right');
      yaz(c, '(bu eksenin dışında: ekran yalnızca 60 µs)', sag - 6, Y(95) + 16, renk.soluk, 10, 'right');
    }
    if (durum === 'bekle') yaz(c, 'Hazırla\'ya bas; darbe rastgele bir anda gelecek, gelince Yakala\'ya bas', w / 2, Y(55), renk.soluk, 12, 'center');
    if (durum === 'hazir') yaz(c, 'Darbe bekleniyor…', w / 2, Y(55), renk.soluk, 14, 'center');
    if (durum === 'darbe') yaz(c, 'DARBE GELDİ: Yakala!', w / 2, Y(80), renk.artı, 16, 'center');
  }
  function guncelle() {
    const tepeAcik = TGOREV.voc;
    ok('acik', durum === 'bitti' || durum === 'son' ? `${ondalik(tepeAcik, 0)} V` : '—');
    ok('tepki', durum === 'bitti' || durum === 'son' ? (tepki >= 1000 ? `${ondalik(tepki / 1000, 2)} s` : `${Math.round(tepki)} ms`) : '—');
    ok('tvs', durum === 'son' ? `${ondalik(korumali(8e-6), 1)} V` : '—');
    ok('enerji', durum === 'son' ? birimYaz(enerji(), 'J') : '—');
    const not = kok.querySelector<HTMLElement>('[data-not]');
    if (not) {
      if (durum === 'bitti') not.textContent = `Darbe 8 µs'de tepeye çıkıp yaklaşık 20 µs'de bitti; sen ${tepki >= 1000 ? ondalik(tepki / 1000, 2) + ' s' : Math.round(tepki) + ' ms'} sonra bastın. Çip ${TGOREV.voc} V gördü, sınırı ${TGOREV.cipSinir} V. İnsan tepkisi darbeden binlerce kat yavaş; yakalayıcı elde değil, hatta hazır durmak zorunda.`;
      else if (durum === 'son') not.textContent = `SMBJ12A darbeyi beklemiyordu, hatta hep bağlıydı: gerilim 13,75 V civarını aşınca iletmeye başladı ve çipi ${ondalik(korumali(8e-6), 1)} V'ta tuttu. Normal hat gerilimi olan 12 V'ta ise yalnız µA'lık kaçak akıtıyor.`;
      else if (durum === 'bekle' && kok.dataset.erken) not.textContent = 'Darbeden önce bastın: yakalama anahtarını hep kapalı tutarsan hat toprağa bağlı kalır, sinyal de geçmez. Yeniden dene.';
      else not.textContent = '';
    }
    dHazir.disabled = durum === 'hazir' || durum === 'darbe';
    dYakala.disabled = durum === 'bekle' || durum === 'bitti' || durum === 'son';
    dDiyot.disabled = !(durum === 'bitti' || durum === 'son');
    dHazir.textContent = durum === 'bekle' ? 'Hazırla' : 'Bir daha dene';
    kok.dataset.durum = durum;
  }
  function hazirla() {
    clearTimeout(zamanlayici);
    delete kok.dataset.erken;
    durum = 'hazir'; guncelle(); ciz();
    zamanlayici = window.setTimeout(() => { durum = 'darbe'; t0 = performance.now(); guncelle(); ciz(); zamanlayici = window.setTimeout(() => { if (durum === 'darbe') { tepki = performance.now() - t0; durum = 'bitti'; guncelle(); ciz(); } }, 4000); }, 1200 + Math.random() * 1800);
  }
  dHazir.addEventListener('click', hazirla);
  dYakala.addEventListener('click', () => {
    if (durum === 'hazir') { clearTimeout(zamanlayici); durum = 'bekle'; kok.dataset.erken = '1'; guncelle(); ciz(); return; }
    if (durum === 'darbe') { clearTimeout(zamanlayici); tepki = performance.now() - t0; durum = 'bitti'; guncelle(); ciz(); }
  });
  dDiyot.addEventListener('click', () => { if (durum === 'bitti' || durum === 'son') { durum = 'son'; guncelle(); ciz(); } });
  new ResizeObserver(() => ciz()).observe(tuval);
  guncelle(); ciz();
}

// =====================================================================================
// 6) BOZ: sınırı okuyan aşar; ne olduğu sahnede yaşanır, sonra "Yenisini tak"
// =====================================================================================
export function diyotBozKur(kok: HTMLElement, id: DiyotId) {
  const b = BOZ[id];
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const kX = kok.querySelector<HTMLInputElement>('[data-x]')!;
  const dYeni = kok.querySelector<HTMLButtonElement>('[data-yeni]')!;
  const ok = (ad: string, m: string) => { const e = kok.querySelector<HTMLElement>(`[data-ok="${ad}"]`); if (e) e.textContent = m; };
  const renk = renkOku(kok);
  let bozuk = false;
  let bozAn = 0;
  const xDen = () => b.x.min + ((b.x.max - b.x.min) * Number(kX.value)) / 1000;
  const sDen = (x: number) => String(Math.round(((x - b.x.min) / (b.x.max - b.x.min)) * 1000));
  const yMax = b.y.limit * 1.7;

  function ciz(dt = 0) {
    const { c, w, h } = tuvalKur(tuval, 330);
    c.clearRect(0, 0, w, h);
    const x = xDen();
    const y = b.y_(x);
    if (y > b.y.limit && !bozuk) { bozuk = true; bozAn = 0; }
    if (bozuk) bozAn += dt;
    // sol: eğri
    const sol = 62, sag = w * 0.62, ust = 30, alt = h - 40;
    const X = (v: number) => sol + ((v - b.x.min) / (b.x.max - b.x.min)) * (sag - sol);
    const Y = (v: number) => ust + (1 - sinirla(v, 0, yMax) / yMax) * (alt - ust);
    c.lineWidth = 1; c.strokeStyle = renk.cizgi; c.strokeRect(sol, ust, sag - sol, alt - ust);
    yaz(c, `${b.y.ad} (${b.y.birim})`, sol, ust - 10, renk.soluk, 11);
    yaz(c, `${b.x.ad} (${b.x.birim})`, (sol + sag) / 2, alt + 28, renk.soluk, 11, 'center');
    for (const v of [0, b.y.limit]) yaz(c, String(Math.round(v)), sol - 6, Y(v) + 4, renk.soluk, 10, 'right');
    for (let k = 0; k <= 4; k++) { const v = b.x.min + ((b.x.max - b.x.min) * k) / 4; yaz(c, String(+v.toPrecision(3)).replace('.', ','), X(v), alt + 14, renk.soluk, 10, 'center'); }
    c.setLineDash([5, 4]); c.strokeStyle = renk.artı;
    c.beginPath(); c.moveTo(sol, Y(b.y.limit)); c.lineTo(sag, Y(b.y.limit)); c.stroke(); c.setLineDash([]);
    yaz(c, b.y.limitAd, sag - 4, Y(b.y.limit) - 6, renk.artı, 10, 'right');
    c.beginPath();
    for (let k = 0; k <= 160; k++) { const v = b.x.min + ((b.x.max - b.x.min) * k) / 160; const yy = b.y_(v); k ? c.lineTo(X(v), Y(Number.isFinite(yy) ? yy : yMax)) : c.moveTo(X(v), Y(yy)); }
    c.strokeStyle = renk.sicak; c.lineWidth = 2.2; c.stroke();
    const yy = Number.isFinite(y) ? y : yMax;
    c.fillStyle = bozuk ? renk.artı : renk.yazi;
    c.beginPath(); c.arc(X(x), Y(yy), 5, 0, 6.3); c.fill();
    // sağ: çip
    const cx = w * 0.82, cy = h / 2 + 4;
    const sicak = sinirla((yy - (id === 'tvs' ? 0 : 25)) / (b.y.limit - (id === 'tvs' ? 0 : 25)), 0, 1.4);
    const r = Math.round(60 + 195 * Math.min(1, sicak)), g = Math.round(90 + (bozuk ? -40 : 60 * (1 - sicak))), bl = Math.round(190 - 150 * Math.min(1, sicak));
    c.fillStyle = `rgb(${r},${Math.max(0, g)},${Math.max(0, bl)})`;
    c.fillRect(cx - 52, cy - 52, 104, 104);
    c.strokeStyle = '#c98a4b'; c.lineWidth = 6; c.strokeRect(cx - 52, cy - 52, 104, 104);
    if (bozuk) {
      // çatlaklar yavaşça yayılır
      c.strokeStyle = '#120a08'; c.lineWidth = 2.4; const u = Math.min(1, bozAn / 0.8);
      c.beginPath(); c.moveTo(cx - 10, cy - 52); c.lineTo(cx - 2, cy - 52 + 40 * u); c.lineTo(cx - 24, cy - 52 + 62 * u); c.lineTo(cx - 14, cy - 52 + 100 * u);
      c.moveTo(cx - 2, cy - 52 + 40 * u); c.lineTo(cx + 26, cy - 52 + 58 * u); c.stroke();
    }
    yaz(c, bozuk ? 'bozuldu' : 'çalışıyor', cx, cy + 78, bozuk ? renk.artı : renk.soluk, 13, 'center');
    ok('x', `${String(+x.toPrecision(3)).replace('.', ',')} ${b.x.birim}`);
    ok('y', Number.isFinite(y) ? `${String(+y.toPrecision(3)).replace('.', ',')} ${b.y.birim}` : 'dengeye varmıyor');
    const not = kok.querySelector<HTMLElement>('[data-not]');
    if (not) not.textContent = bozuk ? b.sonuc : b.not;
    dYeni.disabled = !bozuk;
    kok.dataset.durum = bozuk ? 'bozuk' : 'saglam';
  }
  kX.value = sDen(b.x.varsayilan);
  kX.addEventListener('input', () => ciz());
  dYeni.addEventListener('click', () => { bozuk = false; bozAn = 0; kX.value = sDen(b.x.varsayilan); ciz(); });
  const dongu = donguKur({ eleman: kok, adim: (dt) => { if (bozuk && bozAn < 1) ciz(dt); } });
  void dongu; void tersAkim;
  new ResizeObserver(() => ciz()).observe(tuval);
  ciz();
}
