// KUZEY IŞIĞI (aurora) sahnesi, v0.15 · Gözlem dünyası. Canvas 2B.
//
// Perdeler çeyrek boyutlu bir ara tuvalde çizilir ve ana tuvale büyütülür: geniş yumuşak ışık için ucuz yol.
// Her perde, yatayda sinüslerin toplamıyla dalgalanan bir taban çizgisinden yukarı uzanan dikey ışınlardan oluşur;
// ışın parlaklığı yavaşça titreşir. Alt kenar parlak yeşil, yukarı doğru sönen mor.
// Yıldızlar tohumlu rastgeleyle sabit durur (sayfadan sayfaya zıplamaz) ve çok hafif sönüp yanar.
import { animAcik, ayarDegisince } from './ayarlar.js';
import { ayrilirkenYap } from './sayfa';

/** Tohumlu rastgele sayı üreteci (yildiz-alani.js ile aynı). */
function rastgeleUret(tohum: number) {
  let a = tohum;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Perde {
  /** Tabanın ekran yüksekliğine oranı (0 üst, 1 alt) */
  taban: number;
  /** Işın yüksekliği (ekran yüksekliğine oranı) */
  boy: number;
  /** Taban dalgalarının genliği (ekran yüksekliğine oranı) */
  genlik: number;
  /** Yatay dalga sayıları ve zaman hızları (rad/sn) */
  k1: number;
  w1: number;
  k2: number;
  w2: number;
  faz: number;
  /** Işın titreşimi: yatay sıklık ve hız */
  kr: number;
  wr: number;
  /** 0 yeşil doku, 1 mor ağırlıklı doku */
  doku: 0 | 1;
  alfa: number;
}

const PERDELER: Perde[] = [
  { taban: 0.5, boy: 0.4, genlik: 0.05, k1: 5.2, w1: 0.1, k2: 11.5, w2: -0.07, faz: 0.4, kr: 90, wr: 0.5, doku: 0, alfa: 0.55 },
  { taban: 0.42, boy: 0.34, genlik: 0.07, k1: 3.4, w1: -0.08, k2: 8.1, w2: 0.11, faz: 2.1, kr: 70, wr: -0.4, doku: 0, alfa: 0.38 },
  { taban: 0.36, boy: 0.3, genlik: 0.06, k1: 4.4, w1: 0.06, k2: 9.7, w2: -0.09, faz: 4.3, kr: 110, wr: 0.35, doku: 1, alfa: 0.34 },
];

/** Dikey ışık dokusu (1 piksel genişlik): altta parlak renk, yukarı doğru sönen. Perde yüksekliğine gerilir. */
function dokuYap(renkAlt: string, renkUst: string): HTMLCanvasElement {
  const d = document.createElement('canvas');
  d.width = 1;
  d.height = 64;
  const c = d.getContext('2d')!;
  const g = c.createLinearGradient(0, 64, 0, 0); // alttan üste
  g.addColorStop(0, renkAlt);
  g.addColorStop(0.18, renkAlt);
  g.addColorStop(0.62, renkUst);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 1, 64);
  return d;
}

export function auroraKur(canvas: HTMLCanvasElement, perdeTuval?: HTMLCanvasElement | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const telefon = matchMedia('(max-width: 720px)').matches;

  // Perdelerin tuvali: ana tuvalin yarısı (telefonda çeyreği). Sayfada ayrı bir <canvas> olarak duruyor;
  // tarayıcı onu ekrana büyütüyor ve CSS bulanıklığı (Sahne.astro → .perde) kenarlarını yumuşatıyor.
  // Böylece düşük çözünürlüğün basamakları (piksel piksel görünüm) kayboluyor ve büyütme işi ekran kartına kalıyor.
  // Perde tuvali verilmezse eski yol: ara tuval ana tuvale büyütülerek çiziliyor.
  const ara = perdeTuval ?? document.createElement('canvas');
  const actx = ara.getContext('2d')!;
  const ARA_ORAN = telefon ? 4 : 2;

  const yesilDoku = dokuYap('rgba(95,240,176,0.95)', 'rgba(70,200,150,0.30)');
  const morDoku = dokuYap('rgba(120,235,190,0.6)', 'rgba(169,139,255,0.34)');

  let gen = 0;
  let yuk = 0;
  let dpr = 1;
  let yildizlar: { x: number; y: number; b: number; p: number; faz: number; hiz: number }[] = [];
  let kareId = 0;
  let oldu = false;
  const baslangic = performance.now();
  // Animasyon kapalıyken çizilen tek karenin zamanı: perdeler güzel bir konumda dursun
  const DURAN_T = 40;

  function boyutla() {
    dpr = Math.min(window.devicePixelRatio || 1, telefon ? 1.5 : 2);
    gen = window.innerWidth;
    yuk = window.innerHeight;
    canvas.width = Math.round(gen * dpr);
    canvas.height = Math.round(yuk * dpr);
    ara.width = Math.max(32, Math.round(gen / ARA_ORAN));
    ara.height = Math.max(32, Math.round(yuk / ARA_ORAN));
    const r = rastgeleUret(4711);
    const adet = Math.round(((gen * yuk) / 100000) * (telefon ? 5 : 8));
    yildizlar = Array.from({ length: adet }, () => ({
      x: r(),
      y: r() * 0.9, // alt kenara yakın yıldız az
      b: 0.4 + r() * 1.1,
      p: 0.25 + r() * 0.7,
      faz: r() * 6.28,
      hiz: 0.3 + r() * 1.0,
    }));
  }

  function perdeleriCiz(t: number) {
    const W = ara.width;
    const H = ara.height;
    actx.globalCompositeOperation = 'source-over';
    actx.clearRect(0, 0, W, H);
    actx.globalCompositeOperation = 'lighter';
    for (const p of PERDELER) {
      const doku = p.doku === 0 ? yesilDoku : morDoku;
      for (let x = 0; x < W; x++) {
        const u = x / W; // 0..1
        const taban = H * (p.taban + p.genlik * Math.sin(u * p.k1 + t * p.w1 + p.faz) + p.genlik * 0.55 * Math.sin(u * p.k2 + t * p.w2));
        // Perde yüksekliği de yavaşça nefes alır
        const boy = H * p.boy * (0.72 + 0.28 * Math.sin(u * p.k1 * 0.7 + t * 0.05 + p.faz * 1.3));
        // Işın: dar bir titreşim (yatayda hızlı, zamanda yavaş)
        const isin = 0.62 + 0.38 * Math.sin(u * p.kr + t * p.wr + p.faz * 2) * Math.sin(u * p.kr * 0.37 - t * p.wr * 0.6);
        // Perdenin iki ucunda sönme (kenarlar çıplak göğe karışsın)
        const kenar = Math.min(1, u * 5, (1 - u) * 5);
        actx.globalAlpha = Math.max(0, p.alfa * isin * kenar);
        actx.drawImage(doku, 0, 0, 1, 64, x, taban - boy, 1, boy);
      }
    }
    actx.globalAlpha = 1;
  }

  function ciz(simdi: number) {
    if (oldu) return;
    const hareketli = animAcik();
    const t = hareketli ? (simdi - baslangic) / 1000 + 40 : DURAN_T;

    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, gen, yuk);
    // Ufka doğru çok hafif yeşilimsi bir ışıma
    const zemin = ctx!.createLinearGradient(0, yuk * 0.4, 0, yuk);
    zemin.addColorStop(0, 'rgba(95,240,176,0)');
    zemin.addColorStop(1, 'rgba(95,240,176,0.05)');
    ctx!.fillStyle = zemin;
    ctx!.fillRect(0, yuk * 0.4, gen, yuk * 0.6);

    // Yıldızlar
    for (const y of yildizlar) {
      const pir = hareketli ? 0.8 + 0.2 * Math.sin(t * y.hiz + y.faz) : 1;
      ctx!.globalAlpha = y.p * pir;
      ctx!.fillStyle = '#e6f2ff';
      ctx!.beginPath();
      ctx!.arc(y.x * gen, y.y * yuk, y.b, 0, 6.2832);
      ctx!.fill();
    }
    ctx!.globalAlpha = 1;

    // Perdeler
    perdeleriCiz(t);
    if (!perdeTuval) {
      ctx!.imageSmoothingEnabled = true;
      ctx!.imageSmoothingQuality = 'high';
      ctx!.globalCompositeOperation = 'lighter';
      ctx!.drawImage(ara, 0, 0, gen, yuk);
      ctx!.globalCompositeOperation = 'source-over';
    }

    kareId = hareketli && !document.hidden ? requestAnimationFrame(ciz) : 0;
  }

  const tekKare = () => {
    if (oldu || kareId) return;
    kareId = requestAnimationFrame(ciz);
  };
  const yenidenBoyutla = () => {
    boyutla();
    if (!kareId) tekKare();
  };

  window.addEventListener('resize', yenidenBoyutla);
  document.addEventListener('visibilitychange', tekKare);
  ayarDegisince(tekKare);
  // Sayfadan ayrılırken: döngü dursun, dinleyiciler gitsin (sayfa.ts bekleyen kareleri de iptal eder)
  ayrilirkenYap(() => {
    oldu = true;
    kareId = 0;
    window.removeEventListener('resize', yenidenBoyutla);
    document.removeEventListener('visibilitychange', tekKare);
    window.removeEventListener('uzayli:ayar', tekKare);
  });

  boyutla();
  tekKare();
}
