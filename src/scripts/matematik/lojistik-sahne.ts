// Kaosun haritası sahnesi: karelere bölünmüş çatallanma haritası (tekerlek + dikdörtgen
// yakınlaştırma, adım adım geri, float64 sınırı), hizalı Lyapunov eğrisi, örümcek ağı (x_0
// sürüklenir), x_n dizisi, isteğe bağlı Web Audio nota sesi ve Mandelbrot'un omurgası.
import { ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { sesKis } from '../ses';
import { donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  CIFT_DUYARLIK_MAKS_BUYUTME,
  haritaSutunDoldur,
  lyapunov,
  mandelbrotC,
  mandelbrotKacis,
  periyot,
  yorunge,
} from './lojistik';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const BAS_R_MIN = 2.5;
const BAS_R_MAX = 4.0;
const BAS_X_MIN = 0.0;
const BAS_X_MAX = 1.0;
const SUTUN_PARCA = 22; // her animasyon karesinde hesaplanacak sütun sayısı
const KESIKLI = [5, 4];
const DUZ: number[] = [];
const UST_RAKAM = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

interface Gorunum {
  rMin: number;
  rMax: number;
  xMin: number;
  xMax: number;
}

function ustYaz(n: number): string {
  const s = String(Math.abs(n));
  let out = n < 0 ? '⁻' : '';
  for (let i = 0; i < s.length; i++) out += UST_RAKAM[s.charCodeAt(i) - 48] ?? s[i];
  return out;
}

function trSayi(x: number, basamak = 4): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function buyutmeYaz(b: number): string {
  if (b < 10) return `${trSayi(b, 1)}×`;
  if (b < 10000) return `${Math.round(b).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}×`;
  const us = Math.floor(Math.log10(b));
  const kats = b / 10 ** us;
  return `${trSayi(kats, 1)} × 10${ustYaz(us)}×`;
}

function hexRgb(renk: string, varsayilan: [number, number, number]): [number, number, number] {
  const m = renk.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return varsayilan;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function kur(kok: HTMLElement): void {
  const haritaTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="harita"]')!;
  const hCtx = haritaTuval.getContext('2d')!;
  const lyaTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="lyapunov"]')!;
  const lCtx = lyaTuval.getContext('2d')!;
  const orumcekTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="orumcek"]')!;
  const oCtx = orumcekTuval.getContext('2d')!;
  const diziTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="dizi"]')!;
  const dCtx = diziTuval.getContext('2d')!;
  const mandelTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="mandelbrot"]')!;
  const mCtx = mandelTuval.getContext('2d')!;

  const geriBtn = kok.querySelector<HTMLButtonElement>('[data-is="geri"]')!;
  const bastanBtn = kok.querySelector<HTMLButtonElement>('[data-is="bastan"]')!;
  const sesBtn = kok.querySelector<HTMLButtonElement>('[data-is="ses"]')!;
  const noktaBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-r]')];

  const rEl = kok.querySelector<HTMLElement>('[data-s="r"]')!;
  const pEl = kok.querySelector<HTMLElement>('[data-s="p"]')!;
  const lyaEl = kok.querySelector<HTMLElement>('[data-s="lya"]')!;
  const buyutEl = kok.querySelector<HTMLElement>('[data-s="buyut"]')!;
  const cEl = kok.querySelector<HTMLElement>('[data-s="c"]')!;
  const sinirEl = kok.querySelector<HTMLElement>('[data-sinir]')!;

  let palet: Renkler = renkler(kok);
  let gor: Gorunum = { rMin: BAS_R_MIN, rMax: BAS_R_MAX, xMin: BAS_X_MIN, xMax: BAS_X_MAX };
  const gecmis: Gorunum[] = [];
  let aktifR = 3.55;
  let aktifX0 = 0.28;
  let sinirUlasildi = false;

  // Harita karelere bölünmüş (chunked) çizim durumu
  let haritaW = 0;
  let haritaH = 0;
  let haritaImg: ImageData | null = null;
  let haritaOff: HTMLCanvasElement | null = null;
  let haritaOffCtx: CanvasRenderingContext2D | null = null;
  let sutunSayim = new Uint32Array(1);
  let lyaDeger = new Float64Array(1);
  let sonrakiSutun = 0;

  // Mandelbrot arkaplan önbelleği (boyut/palet değişince bir kez çizilir)
  let mandelW = 0;
  let mandelH = 0;
  let mandelOff: HTMLCanvasElement | null = null;

  // Harita üstünde dikdörtgen çizerek yakınlaştırma durumu
  let kutuCiziyor = false;
  let kutuPtr: number | null = null;
  let kutuBas = { x: 0, y: 0 };
  let kutuSon = { x: 0, y: 0 };

  // Örümcek ağında x_0 sürükleme durumu
  let x0Surukleniyor = false;
  let x0Ptr: number | null = null;

  // Lyapunov üstünde r tarama durumu
  let lyaSurukleniyor = false;
  let lyaPtr: number | null = null;

  // Web Audio (varsayılan kapalı)
  let sesAcik = false;
  let sesCtx: AudioContext | null = null;
  let sesBirikim = 0;
  let sesDizi: Float64Array = new Float64Array(0);
  let sesIndeks = 0;

  function buyutmeOrani(g: Gorunum = gor): number {
    const rKat = (BAS_R_MAX - BAS_R_MIN) / Math.max(1e-16, g.rMax - g.rMin);
    const xKat = (BAS_X_MAX - BAS_X_MIN) / Math.max(1e-16, g.xMax - g.xMin);
    return Math.max(1, rKat, xKat);
  }

  function sesDiziYenile(): void {
    // 80 adım ısınmadan sonra 64 adımlık dizi: periyot 2 iki nota, kaos dağınık
    const tam = yorunge(aktifR, aktifX0, 144);
    sesDizi = tam.subarray(80);
    sesIndeks = 0;
  }

  function sesKapat(): void {
    sesAcik = false;
    sesBtn.textContent = 'Ses: kapalı';
    sesBtn.setAttribute('aria-pressed', 'false');
    if (sesCtx) {
      sesCtx.close().catch(() => {});
      sesCtx = null;
    }
    sesKis(1);
  }

  function notaCal(x: number): void {
    if (!sesAcik || !sesCtx || sesCtx.state !== 'running') return;
    const now = sesCtx.currentTime;
    const osc = sesCtx.createOscillator();
    const gain = sesCtx.createGain();
    const frek = 220 * 2 ** (2 * Math.max(0, Math.min(1, x)));
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(frek, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain);
    gain.connect(sesCtx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  function bilgileriGuncelle(): void {
    const b = buyutmeOrani();
    const basamak = Math.min(12, Math.max(3, Math.ceil(Math.log10(b)) + 3));
    rEl.textContent = trSayi(aktifR, basamak);
    const p = periyot(aktifR);
    pEl.textContent = p > 0 ? String(p) : 'kaos (>64)';
    const lya = lyapunov(aktifR, 4000, 1000);
    lyaEl.textContent = Number.isFinite(lya) ? trSayi(lya, 3) : '−∞';
    buyutEl.textContent = buyutmeYaz(b);
    cEl.textContent = trSayi(mandelbrotC(aktifR), 4);
    geriBtn.disabled = gecmis.length === 0;
    sinirEl.hidden = !sinirUlasildi;
    for (const btn of noktaBtnler) {
      const val = Number(btn.dataset.r);
      btn.setAttribute('aria-pressed', String(Number.isFinite(val) && Math.abs(val - aktifR) < 1e-4));
    }
  }

  function haritaSifirla(): void {
    const w = Math.round(haritaTuval.clientWidth);
    const h = Math.round(haritaTuval.clientHeight);
    if (w <= 0 || h <= 0) {
      haritaW = 0;
      haritaH = 0;
      return;
    }
    haritaW = w;
    haritaH = h;
    haritaOff = document.createElement('canvas');
    haritaOff.width = w;
    haritaOff.height = h;
    haritaOffCtx = haritaOff.getContext('2d')!;
    haritaImg = haritaOffCtx.createImageData(w, h);
    sutunSayim = new Uint32Array(h);
    lyaDeger = new Float64Array(w);
    lyaDeger.fill(NaN);
    sonrakiSutun = 0;
    cizHarita();
    cizLyapunov();
  }

  function haritaParcaIsle(maksSutun: number): boolean {
    if (!haritaImg || !haritaOffCtx || haritaW <= 0 || sonrakiSutun >= haritaW) return false;
    const [vr, vg, vb] = hexRgb(palet.vurgu || '#5fe0e0', [95, 224, 224]);
    const b = buyutmeOrani();
    const xSpan = Math.max(1e-13, gor.xMax - gor.xMin);
    const isinma = Math.min(2500, Math.round(350 + 220 * Math.log10(Math.max(1, b))));
    const ornek = Math.min(14000, Math.round(700 / Math.max(0.05, Math.min(1, xSpan))));
    // Kare başına toplam yineleme bütçesini sınırlayarak derin yakınlaştırmada da akıcı kal
    const adet = Math.max(4, Math.min(maksSutun, Math.floor(200000 / Math.max(1, isinma + ornek))));
    const data = haritaImg.data;
    const w = haritaW;
    const h = haritaH;
    const rSpan = gor.rMax - gor.rMin;

    const bitis = Math.min(w, sonrakiSutun + adet);
    for (let col = sonrakiSutun; col < bitis; col++) {
      const r = gor.rMin + ((col + 0.5) / w) * rSpan;
      const enCok = haritaSutunDoldur(r, gor.xMin, gor.xMax, sutunSayim, isinma, ornek);
      const logEn = enCok > 0 ? Math.log1p(enCok) : 1;

      for (let row = 0; row < h; row++) {
        const idx = (row * w + col) * 4;
        const cnt = sutunSayim[row];
        if (cnt > 0) {
          const t = Math.pow(Math.log1p(cnt) / logEn, 0.72);
          // Yoğun dallar sıcak beyaz-vurguya yaklaşır
          data[idx] = Math.min(255, Math.round(vr + (255 - vr) * t * 0.55));
          data[idx + 1] = Math.min(255, Math.round(vg + (255 - vg) * t * 0.55));
          data[idx + 2] = Math.min(255, Math.round(vb + (255 - vb) * t * 0.45));
          data[idx + 3] = Math.round(70 + 185 * t);
        } else {
          data[idx + 3] = 0;
        }
      }

      // Aynı r sütunu için Lyapunov değerini de doldur
      lyaDeger[col] = lyapunov(r, 420, 160);
    }

    haritaOffCtx.putImageData(haritaImg, 0, 0, sonrakiSutun, 0, bitis - sonrakiSutun, h);
    sonrakiSutun = bitis;
    return true;
  }

  function cizHarita(): void {
    const [w, h] = tuvalHazirla(haritaTuval, hCtx);
    const rw = Math.round(w);
    const rh = Math.round(h);
    if (rw <= 0 || rh <= 0) return;
    if (rw !== haritaW || rh !== haritaH) {
      haritaSifirla();
      return;
    }

    if (haritaOff) {
      hCtx.drawImage(haritaOff, 0, 0, w, h);
    }

    hCtx.save();
    // Aktif r dikey işaret çizgisi
    if (aktifR >= gor.rMin && aktifR <= gor.rMax) {
      const rx = ((aktifR - gor.rMin) / (gor.rMax - gor.rMin)) * w;
      hCtx.strokeStyle = '#e8a848';
      hCtx.lineWidth = 1.4;
      hCtx.setLineDash(KESIKLI);
      hCtx.beginPath();
      hCtx.moveTo(rx, 0);
      hCtx.lineTo(rx, h);
      hCtx.stroke();
      hCtx.setLineDash(DUZ);
    }

    // Dikdörtgen yakınlaştırma seçimi
    if (kutuCiziyor) {
      const x0 = Math.min(kutuBas.x, kutuSon.x);
      const y0 = Math.min(kutuBas.y, kutuSon.y);
      const gw = Math.abs(kutuSon.x - kutuBas.x);
      const gh = Math.abs(kutuSon.y - kutuBas.y);
      if (gw > 6 && gh > 6) {
        hCtx.fillStyle = 'rgba(232, 168, 72, 0.14)';
        hCtx.strokeStyle = '#e8a848';
        hCtx.lineWidth = 1.5;
        hCtx.setLineDash(KESIKLI);
        hCtx.fillRect(x0, y0, gw, gh);
        hCtx.strokeRect(x0, y0, gw, gh);
        hCtx.setLineDash(DUZ);
      }
    }

    // Köşe etiketleri ve ilerleme bilgisi (≥ 14px)
    const b = buyutmeOrani();
    const bas = Math.min(10, Math.max(2, Math.ceil(Math.log10(b)) + 2));
    hCtx.font = YAZI;
    hCtx.textBaseline = 'top';
    hCtx.fillStyle = palet.metin;
    hCtx.fillText(`x → rx(1−x) · ${buyutmeYaz(b)}`, 10, 8);

    if (sonrakiSutun < haritaW) {
      const yuzde = Math.round((sonrakiSutun / Math.max(1, haritaW)) * 100);
      hCtx.textAlign = 'right';
      hCtx.fillStyle = palet.soluk;
      hCtx.fillText(`hesaplanıyor %${yuzde}`, w - 10, 8);
      hCtx.textAlign = 'left';
    }

    hCtx.textBaseline = 'bottom';
    hCtx.fillStyle = palet.soluk;
    hCtx.fillText(`r: ${trSayi(gor.rMin, bas)}`, 10, h - 6);
    hCtx.textAlign = 'right';
    hCtx.fillText(trSayi(gor.rMax, bas), w - 10, h - 6);
    hCtx.textAlign = 'left';
    hCtx.restore();
  }

  function cizLyapunov(): void {
    const [w, h] = tuvalHazirla(lyaTuval, lCtx);
    const lMin = -2.2;
    const lMax = 0.9;
    const py = (v: number) => h - 18 - ((v - lMin) / (lMax - lMin)) * (h - 40);
    const y0 = py(0);

    lCtx.save();
    // λ = 0 çizgisi (altı düzen, üstü kaos)
    lCtx.strokeStyle = palet.cizgi;
    lCtx.lineWidth = 1.2;
    lCtx.setLineDash(KESIKLI);
    lCtx.beginPath();
    lCtx.moveTo(0, y0);
    lCtx.lineTo(w, y0);
    lCtx.stroke();
    lCtx.setLineDash(DUZ);

    // Eğriyi düzen (λ < 0) ve kaos (λ > 0) renkleriyle çiz
    const n = Math.min(sonrakiSutun, lyaDeger.length);
    if (n > 1) {
      for (let i = 1; i < n; i++) {
        const v0 = lyaDeger[i - 1];
        const v1 = lyaDeger[i];
        if (!Number.isFinite(v0) || !Number.isFinite(v1)) continue;
        const x0 = ((i - 1) / Math.max(1, haritaW)) * w;
        const x1 = (i / Math.max(1, haritaW)) * w;
        const yy0 = py(Math.max(lMin, Math.min(lMax, v0)));
        const yy1 = py(Math.max(lMin, Math.min(lMax, v1)));
        lCtx.strokeStyle = v1 > 0 ? '#e06c58' : palet.vurgu || '#5fe0e0';
        lCtx.lineWidth = 1.6;
        lCtx.beginPath();
        lCtx.moveTo(x0, yy0);
        lCtx.lineTo(x1, yy1);
        lCtx.stroke();
      }
    }

    // Aktif r çizgisi (haritayla aynı hizada)
    if (aktifR >= gor.rMin && aktifR <= gor.rMax) {
      const rx = ((aktifR - gor.rMin) / (gor.rMax - gor.rMin)) * w;
      lCtx.strokeStyle = '#e8a848';
      lCtx.lineWidth = 1.4;
      lCtx.setLineDash(KESIKLI);
      lCtx.beginPath();
      lCtx.moveTo(rx, 0);
      lCtx.lineTo(rx, h);
      lCtx.stroke();
      lCtx.setLineDash(DUZ);
    }

    lCtx.font = YAZI;
    lCtx.textBaseline = 'top';
    lCtx.fillStyle = palet.metin;
    lCtx.fillText('Lyapunov λ(r)', 10, 6);
    lCtx.textAlign = 'right';
    lCtx.fillStyle = '#e06c58';
    lCtx.fillText('λ > 0 kaos', w - 10, 6);
    lCtx.textBaseline = 'bottom';
    lCtx.fillStyle = palet.vurgu || '#5fe0e0';
    lCtx.fillText('λ < 0 düzen', w - 10, h - 4);
    lCtx.restore();
  }

  function cizOrumcek(): void {
    const [w, h] = tuvalHazirla(orumcekTuval, oCtx);
    const sol = 36;
    const sag = w - 14;
    const ust = 28;
    const alt = h - 26;
    const kenar = Math.max(40, Math.min(sag - sol, alt - ust));
    const xBas = sol + (sag - sol - kenar) * 0.5;
    const yAlt = alt - (alt - ust - kenar) * 0.5;
    const px = (x: number) => xBas + x * kenar;
    const py = (y: number) => yAlt - y * kenar;

    oCtx.save();
    // Çerçeve ve köşegen y = x
    oCtx.strokeStyle = palet.cizgi;
    oCtx.lineWidth = 1;
    oCtx.strokeRect(xBas, yAlt - kenar, kenar, kenar);

    oCtx.setLineDash(KESIKLI);
    oCtx.beginPath();
    oCtx.moveTo(px(0), py(0));
    oCtx.lineTo(px(1), py(1));
    oCtx.stroke();
    oCtx.setLineDash(DUZ);

    // Parabol y = r x (1 − x)
    oCtx.strokeStyle = palet.soluk;
    oCtx.lineWidth = 1.8;
    oCtx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const x = i / 80;
      const y = aktifR * x * (1 - x);
      if (i === 0) oCtx.moveTo(px(x), py(y));
      else oCtx.lineTo(px(x), py(y));
    }
    oCtx.stroke();

    // Merdiven (örümcek ağı)
    const adim = 44;
    const yor = yorunge(aktifR, aktifX0, adim);
    oCtx.beginPath();
    oCtx.moveTo(px(yor[0]), py(0));
    for (let i = 0; i < adim; i++) {
      oCtx.lineTo(px(yor[i]), py(yor[i + 1]));
      oCtx.lineTo(px(yor[i + 1]), py(yor[i + 1]));
    }
    oCtx.strokeStyle = palet.vurgu || '#5fe0e0';
    oCtx.globalAlpha = 0.72;
    oCtx.lineWidth = 1.3;
    oCtx.stroke();
    oCtx.globalAlpha = 1;

    // Sürüklenebilir x_0 tutamacı (alt eksende)
    const hx = px(aktifX0);
    const hy = py(0);
    oCtx.fillStyle = '#e8a848';
    oCtx.beginPath();
    oCtx.arc(hx, hy, 6, 0, Math.PI * 2);
    oCtx.fill();
    oCtx.strokeStyle = '#10151c';
    oCtx.lineWidth = 1.5;
    oCtx.stroke();

    oCtx.font = YAZI;
    oCtx.textBaseline = 'top';
    oCtx.fillStyle = palet.metin;
    oCtx.fillText(`Örümcek ağı · x₀=${trSayi(aktifX0, 2)}`, 10, 6);

    oCtx.textBaseline = 'bottom';
    oCtx.fillStyle = palet.soluk;
    oCtx.fillText('x₀ sürüklenir', 10, h - 4);
    oCtx.restore();
  }

  function cizDizi(): void {
    const [w, h] = tuvalHazirla(diziTuval, dCtx);
    const n = 48;
    const yor = yorunge(aktifR, aktifX0, n);
    const sol = 30;
    const sag = w - 12;
    const ust = 28;
    const alt = h - 14;
    const px = (i: number) => sol + (i / n) * (sag - sol);
    const py = (x: number) => alt - x * (alt - ust);

    dCtx.save();
    dCtx.strokeStyle = palet.cizgi;
    dCtx.lineWidth = 1;
    dCtx.beginPath();
    dCtx.moveTo(sol, ust);
    dCtx.lineTo(sol, alt);
    dCtx.lineTo(sag, alt);
    dCtx.stroke();

    dCtx.strokeStyle = palet.vurgu || '#5fe0e0';
    dCtx.globalAlpha = 0.65;
    dCtx.lineWidth = 1.4;
    dCtx.beginPath();
    for (let i = 0; i <= n; i++) {
      if (i === 0) dCtx.moveTo(px(i), py(yor[i]));
      else dCtx.lineTo(px(i), py(yor[i]));
    }
    dCtx.stroke();
    dCtx.globalAlpha = 1;

    const aktifSesAdim = sesAcik && sesDizi.length > 0 ? sesIndeks % (n + 1) : -1;
    for (let i = 0; i <= n; i++) {
      const caliyor = i === aktifSesAdim;
      dCtx.fillStyle = caliyor || i === 0 ? '#e8a848' : palet.vurgu || '#5fe0e0';
      dCtx.beginPath();
      dCtx.arc(px(i), py(yor[i]), caliyor ? 4.5 : i === 0 ? 3.5 : 2.2, 0, Math.PI * 2);
      dCtx.fill();
    }

    dCtx.font = YAZI;
    dCtx.textBaseline = 'top';
    dCtx.fillStyle = palet.metin;
    dCtx.fillText('xₙ dizisi (ilk 48 adım)', 10, 6);
    dCtx.restore();
  }

  function mandelbrotHazirla(w: number, h: number): void {
    mandelW = w;
    mandelH = h;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d')!;
    const img = ctx.createImageData(w, h);
    const [vr, vg, vb] = hexRgb(palet.vurgu || '#5fe0e0', [95, 224, 224]);
    const cMin = -2.15;
    const cMax = 0.5;
    const imYari = ((cMax - cMin) * h) / (2 * Math.max(1, w));
    const maks = 56;

    for (let row = 0; row < h; row++) {
      const ci = imYari - ((row + 0.5) / h) * 2 * imYari;
      for (let col = 0; col < w; col++) {
        const cr = cMin + ((col + 0.5) / w) * (cMax - cMin);
        const k = mandelbrotKacis(cr, ci, maks);
        const idx = (row * w + col) * 4;
        if (k === maks) {
          img.data[idx] = vr;
          img.data[idx + 1] = vg;
          img.data[idx + 2] = vb;
          img.data[idx + 3] = 200;
        } else if (k > 3) {
          const t = k / maks;
          img.data[idx] = Math.round(vr * 0.7);
          img.data[idx + 1] = Math.round(vg * 0.7);
          img.data[idx + 2] = Math.round(vb * 0.7);
          img.data[idx + 3] = Math.round(130 * t);
        } else {
          img.data[idx + 3] = 0;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    mandelOff = off;
  }

  function cizMandelbrot(): void {
    const [w, h] = tuvalHazirla(mandelTuval, mCtx);
    const rw = Math.max(60, Math.round(w));
    const rh = Math.max(40, Math.round(h));
    if (!mandelOff || rw !== mandelW || rh !== mandelH) {
      mandelbrotHazirla(rw, rh);
    }
    if (mandelOff) mCtx.drawImage(mandelOff, 0, 0, w, h);

    const cMin = -2.15;
    const cMax = 0.5;
    const px = (c: number) => ((c - cMin) / (cMax - cMin)) * w;
    const yOrta = h * 0.5;

    mCtx.save();
    // Gerçek eksen (Mandelbrot'un omurgası: c ∈ [−2, 0,25])
    mCtx.strokeStyle = 'rgba(255,255,255,0.35)';
    mCtx.lineWidth = 1;
    mCtx.beginPath();
    mCtx.moveTo(px(-2), yOrta);
    mCtx.lineTo(px(0.25), yOrta);
    mCtx.stroke();

    // c = r/2 − r²/4 karşılığı nokta
    const cNokta = mandelbrotC(aktifR);
    const cx = px(cNokta);
    mCtx.strokeStyle = '#e8a848';
    mCtx.lineWidth = 1.5;
    mCtx.beginPath();
    mCtx.moveTo(cx, 24);
    mCtx.lineTo(cx, h - 22);
    mCtx.stroke();
    mCtx.fillStyle = '#e8a848';
    mCtx.beginPath();
    mCtx.arc(cx, yOrta, 4.5, 0, Math.PI * 2);
    mCtx.fill();

    mCtx.font = YAZI;
    mCtx.textBaseline = 'top';
    mCtx.fillStyle = palet.metin;
    mCtx.fillText(`Mandelbrot’un omurgası · c=${trSayi(cNokta, 3)}`, 10, 6);

    mCtx.textBaseline = 'bottom';
    mCtx.fillStyle = palet.soluk;
    mCtx.fillText(
      w < 340 ? 'c = r/2 − r²/4 (aynı denklem)' : 'c = r/2 − r²/4 — aynı denklem, gerçek eksen',
      10,
      h - 4,
    );
    mCtx.restore();
  }

  function rSec(yeniR: number): void {
    aktifR = Math.max(0.01, Math.min(4.0, yeniR));
    sesDiziYenile();
    bilgileriGuncelle();
    cizHarita();
    cizLyapunov();
    cizOrumcek();
    cizDizi();
    cizMandelbrot();
  }

  function gorunumUygula(yeni: Gorunum, kaydet = true): void {
    const rMin = Math.max(0, Math.min(4, yeni.rMin));
    const rMax = Math.max(0, Math.min(4, yeni.rMax));
    const xMin = Math.max(0, Math.min(1, yeni.xMin));
    const xMax = Math.max(0, Math.min(1, yeni.xMax));
    if (rMax <= rMin || xMax <= xMin) return;

    const aday: Gorunum = { rMin, rMax, xMin, xMax };
    const b = buyutmeOrani(aday);
    const pikselAdim = (rMax - rMin) / Math.max(100, haritaW || 600);
    if (b > CIFT_DUYARLIK_MAKS_BUYUTME || pikselAdim < 1e-14) {
      sinirUlasildi = true;
      bilgileriGuncelle();
      return;
    }

    sinirUlasildi = false;
    if (kaydet) gecmis.push({ ...gor });
    gor = aday;
    if (aktifR < gor.rMin || aktifR > gor.rMax) {
      aktifR = 0.5 * (gor.rMin + gor.rMax);
      sesDiziYenile();
    }
    bilgileriGuncelle();
    haritaSifirla();
    cizOrumcek();
    cizDizi();
    cizMandelbrot();
  }

  // Harita etkileşimleri: tıklama → r seç, sürükleme → dikdörtgenle yakınlaş, tekerlek → odak yakınlaş
  const onHaritaDown = (e: PointerEvent) => {
    if (kutuPtr !== null) return;
    const rect = haritaTuval.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    kutuPtr = e.pointerId;
    kutuCiziyor = true;
    kutuBas = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    kutuSon = { ...kutuBas };
    haritaTuval.setPointerCapture(e.pointerId);
  };

  const onHaritaMove = (e: PointerEvent) => {
    if (!kutuCiziyor || e.pointerId !== kutuPtr) return;
    const rect = haritaTuval.getBoundingClientRect();
    kutuSon = {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    };
    cizHarita();
  };

  const onHaritaUp = (e: PointerEvent) => {
    if (e.pointerId !== kutuPtr) return;
    const rect = haritaTuval.getBoundingClientRect();
    kutuCiziyor = false;
    kutuPtr = null;
    if (haritaTuval.hasPointerCapture(e.pointerId)) haritaTuval.releasePointerCapture(e.pointerId);

    const gw = Math.abs(kutuSon.x - kutuBas.x);
    const gh = Math.abs(kutuSon.y - kutuBas.y);
    if (gw >= 10 && gh >= 10 && rect.width > 0 && rect.height > 0) {
      const x0 = Math.min(kutuBas.x, kutuSon.x);
      const x1 = Math.max(kutuBas.x, kutuSon.x);
      const y0 = Math.min(kutuBas.y, kutuSon.y);
      const y1 = Math.max(kutuBas.y, kutuSon.y);
      const rSpan = gor.rMax - gor.rMin;
      const xSpan = gor.xMax - gor.xMin;
      gorunumUygula({
        rMin: gor.rMin + (x0 / rect.width) * rSpan,
        rMax: gor.rMin + (x1 / rect.width) * rSpan,
        xMax: gor.xMax - (y0 / rect.height) * xSpan,
        xMin: gor.xMax - (y1 / rect.height) * xSpan,
      });
    } else if (rect.width > 0) {
      const r = gor.rMin + (kutuSon.x / rect.width) * (gor.rMax - gor.rMin);
      rSec(r);
    }
  };

  const onHaritaWheel = (e: WheelEvent) => {
    e.preventDefault();
    const rect = haritaTuval.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const rOdak = gor.rMin + u * (gor.rMax - gor.rMin);
    const xOdak = gor.xMax - v * (gor.xMax - gor.xMin);
    const carpan = e.deltaY < 0 ? 0.65 : 1.5;

    const yeniRSpan = Math.min(4.0, (gor.rMax - gor.rMin) * carpan);
    const yeniXSpan = Math.min(1.0, (gor.xMax - gor.xMin) * carpan);
    let rMin = rOdak - u * yeniRSpan;
    let rMax = rMin + yeniRSpan;
    if (rMin < 0) {
      rMin = 0;
      rMax = Math.min(4, yeniRSpan);
    }
    if (rMax > 4) {
      rMax = 4;
      rMin = Math.max(0, 4 - yeniRSpan);
    }
    let xMax = xOdak + v * yeniXSpan;
    let xMin = xMax - yeniXSpan;
    if (xMin < 0) {
      xMin = 0;
      xMax = Math.min(1, yeniXSpan);
    }
    if (xMax > 1) {
      xMax = 1;
      xMin = Math.max(0, 1 - yeniXSpan);
    }
    gorunumUygula({ rMin, rMax, xMin, xMax }, true);
  };

  // Lyapunov ekseninde sürükleyerek r seçme
  const lyaR = (e: PointerEvent) => {
    const rect = lyaTuval.getBoundingClientRect();
    if (rect.width <= 0) return;
    const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    rSec(gor.rMin + u * (gor.rMax - gor.rMin));
  };
  const onLyaDown = (e: PointerEvent) => {
    lyaSurukleniyor = true;
    lyaPtr = e.pointerId;
    lyaTuval.setPointerCapture(e.pointerId);
    lyaR(e);
  };
  const onLyaMove = (e: PointerEvent) => {
    if (!lyaSurukleniyor || e.pointerId !== lyaPtr) return;
    lyaR(e);
  };
  const onLyaUp = (e: PointerEvent) => {
    if (e.pointerId !== lyaPtr) return;
    lyaSurukleniyor = false;
    lyaPtr = null;
    if (lyaTuval.hasPointerCapture(e.pointerId)) lyaTuval.releasePointerCapture(e.pointerId);
  };

  // Örümcek ağında x_0 sürükleme
  const orumcekX0 = (e: PointerEvent) => {
    const rect = orumcekTuval.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const sol = 36;
    const sag = rect.width - 14;
    const ust = 28;
    const alt = rect.height - 26;
    const kenar = Math.max(40, Math.min(sag - sol, alt - ust));
    const xBas = sol + (sag - sol - kenar) * 0.5;
    const u = (e.clientX - rect.left - xBas) / kenar;
    aktifX0 = Math.max(0.02, Math.min(0.98, u));
    sesDiziYenile();
    cizOrumcek();
    cizDizi();
  };
  const onOrumcekDown = (e: PointerEvent) => {
    x0Surukleniyor = true;
    x0Ptr = e.pointerId;
    orumcekTuval.setPointerCapture(e.pointerId);
    orumcekX0(e);
  };
  const onOrumcekMove = (e: PointerEvent) => {
    if (!x0Surukleniyor || e.pointerId !== x0Ptr) return;
    orumcekX0(e);
  };
  const onOrumcekUp = (e: PointerEvent) => {
    if (e.pointerId !== x0Ptr) return;
    x0Surukleniyor = false;
    x0Ptr = null;
    if (orumcekTuval.hasPointerCapture(e.pointerId)) orumcekTuval.releasePointerCapture(e.pointerId);
  };

  haritaTuval.addEventListener('pointerdown', onHaritaDown);
  haritaTuval.addEventListener('pointermove', onHaritaMove);
  haritaTuval.addEventListener('pointerup', onHaritaUp);
  haritaTuval.addEventListener('pointercancel', onHaritaUp);
  haritaTuval.addEventListener('wheel', onHaritaWheel, { passive: false });

  lyaTuval.addEventListener('pointerdown', onLyaDown);
  lyaTuval.addEventListener('pointermove', onLyaMove);
  lyaTuval.addEventListener('pointerup', onLyaUp);
  lyaTuval.addEventListener('pointercancel', onLyaUp);

  orumcekTuval.addEventListener('pointerdown', onOrumcekDown);
  orumcekTuval.addEventListener('pointermove', onOrumcekMove);
  orumcekTuval.addEventListener('pointerup', onOrumcekUp);
  orumcekTuval.addEventListener('pointercancel', onOrumcekUp);

  const onGeri = () => {
    const onceki = gecmis.pop();
    if (!onceki) return;
    gorunumUygula(onceki, false);
  };
  const onBastan = () => {
    gecmis.length = 0;
    sinirUlasildi = false;
    gorunumUygula({ rMin: BAS_R_MIN, rMax: BAS_R_MAX, xMin: BAS_X_MIN, xMax: BAS_X_MAX }, false);
  };
  const onSes = () => {
    if (sesAcik) {
      sesKapat();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    sesCtx = new Ctor();
    sesCtx.resume().catch(() => {});
    sesKis(0.25);
    sesAcik = true;
    sesBirikim = 0;
    sesDiziYenile();
    sesBtn.textContent = 'Ses: açık';
    sesBtn.setAttribute('aria-pressed', 'true');
  };

  geriBtn.addEventListener('click', onGeri);
  bastanBtn.addEventListener('click', onBastan);
  sesBtn.addEventListener('click', onSes);

  const noktaTemizle: Array<() => void> = [];
  for (const btn of noktaBtnler) {
    const fn = () => {
      const val = Number(btn.dataset.r);
      if (!Number.isFinite(val)) return;
      if (val < gor.rMin || val > gor.rMax) {
        aktifR = val;
        gorunumUygula({ rMin: BAS_R_MIN, rMax: BAS_R_MAX, xMin: BAS_X_MIN, xMax: BAS_X_MAX }, true);
      } else {
        rSec(val);
      }
    };
    btn.addEventListener('click', fn);
    noktaTemizle.push(() => btn.removeEventListener('click', fn));
  }

  const onVisibility = () => {
    if (document.hidden && sesAcik) sesKapat();
  };
  document.addEventListener('visibilitychange', onVisibility);

  // Haritayı bu döngü hesaplar; hareket ayarı kapalıyken de çalışması gerekir
  const dongu = donguKur({
    eleman: kok,
    otomatik: true,
    adim: (dt) => {
      if (document.hidden) return;
      if (sonrakiSutun < haritaW) {
        if (haritaParcaIsle(SUTUN_PARCA)) {
          cizHarita();
          cizLyapunov();
        }
      }
      if (sesAcik && sesDizi.length > 0) {
        sesBirikim += Math.min(dt, 0.05);
        if (sesBirikim >= 0.145) {
          sesBirikim -= 0.145;
          notaCal(sesDizi[sesIndeks % sesDizi.length]);
          sesIndeks = (sesIndeks + 1) % sesDizi.length;
          cizDizi();
        }
      }
    },
  });

  const onResize = () => {
    mandelOff = null;
    haritaSifirla();
    cizOrumcek();
    cizDizi();
    cizMandelbrot();
  };
  window.addEventListener('resize', onResize);

  ayarDegisince(() => {
    palet = renkler(kok);
    mandelOff = null;
    haritaSifirla();
    cizOrumcek();
    cizDizi();
    cizMandelbrot();
    dongu.baslat();
  });

  sesDiziYenile();
  bilgileriGuncelle();
  haritaSifirla();
  cizOrumcek();
  cizDizi();
  cizMandelbrot();

  ayrilirkenYap(() => {
    sesKapat();
    dongu.durdur();
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibility);
    haritaTuval.removeEventListener('pointerdown', onHaritaDown);
    haritaTuval.removeEventListener('pointermove', onHaritaMove);
    haritaTuval.removeEventListener('pointerup', onHaritaUp);
    haritaTuval.removeEventListener('pointercancel', onHaritaUp);
    haritaTuval.removeEventListener('wheel', onHaritaWheel);
    lyaTuval.removeEventListener('pointerdown', onLyaDown);
    lyaTuval.removeEventListener('pointermove', onLyaMove);
    lyaTuval.removeEventListener('pointerup', onLyaUp);
    lyaTuval.removeEventListener('pointercancel', onLyaUp);
    orumcekTuval.removeEventListener('pointerdown', onOrumcekDown);
    orumcekTuval.removeEventListener('pointermove', onOrumcekMove);
    orumcekTuval.removeEventListener('pointerup', onOrumcekUp);
    orumcekTuval.removeEventListener('pointercancel', onOrumcekUp);
    geriBtn.removeEventListener('click', onGeri);
    bastanBtn.removeEventListener('click', onBastan);
    sesBtn.removeEventListener('click', onSes);
    for (const fn of noktaTemizle) fn();
  });
}
