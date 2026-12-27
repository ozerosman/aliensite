// Lagrange noktaları sahnesi: eş yükselti çizgileri, beş nokta, tıklayıp durgun taş bırakma.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla } from '../sim';
import {
  LAGRANGE_CIFTLERI,
  jacobiC,
  lagrangeNoktalari,
  potansiyelC0,
  tasIlerlet,
  type LagrangeCifti,
  type LagrangeNoktalari,
  type TasDurum,
} from './lagrange';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const EN_COK_TAS = 12;
const EN_COK_IZ = 450;

interface TasKaydi {
  durum: TasDurum;
  iz: { x: number; y: number }[];
  renkIndeks: number;
}

interface Gorunum {
  merkezX: number;
  merkezY: number;
  yariGenislik: number; // dünya biriminde yarım yatay/düşey ölçek
}

const TAS_RENKLERI = ['#6ee7f9', '#fbbf24', '#a78bfa', '#34d399', '#fb7185', '#60a5fa'];

function gorunumBul(cift: LagrangeCifti): Gorunum {
  if (cift.id === 'gunes-dunya') {
    // Güneş–Dünya: Dünya çevresini büyüten görünüm (L1 ~0,990, L2 ~1,010)
    return { merkezX: 1 - cift.mu, merkezY: 0, yariGenislik: 0.024 };
  }
  return { merkezX: 0.08, merkezY: 0, yariGenislik: 1.5 };
}

/** Marching squares ile eş yükselti çizgilerini bir kez önbellek tuvaline çizer. */
function esYukseltiOlustur(
  w: number,
  h: number,
  cift: LagrangeCifti,
  noktalar: LagrangeNoktalari,
  gor: Gorunum,
  olcekPx: number,
  cizgiRenk: string,
): HTMLCanvasElement {
  const tuval = document.createElement('canvas');
  tuval.width = Math.max(1, Math.round(w));
  tuval.height = Math.max(1, Math.round(h));
  const ctx = tuval.getContext('2d')!;

  const nx = 110;
  const ny = Math.max(60, Math.round((nx * h) / Math.max(1, w)));
  const alan = new Float64Array((nx + 1) * (ny + 1));

  const cx = w * 0.5;
  const cy = h * 0.5;
  const xMin = gor.merkezX - cx / olcekPx;
  const xMax = gor.merkezX + (w - cx) / olcekPx;
  const yMin = gor.merkezY - (h - cy) / olcekPx;
  const yMax = gor.merkezY + cy / olcekPx;

  for (let j = 0; j <= ny; j++) {
    const wy = yMin + ((yMax - yMin) * j) / ny;
    for (let i = 0; i <= nx; i++) {
      const wx = xMin + ((xMax - xMin) * i) / nx;
      const c = potansiyelC0(wx, wy, cift.mu);
      alan[j * (nx + 1) + i] = Number.isFinite(c) ? Math.min(c, 50) : 50;
    }
  }

  const cL1 = jacobiC(noktalar.L1.x, 0, 0, 0, cift.mu);
  const cL2 = jacobiC(noktalar.L2.x, 0, 0, 0, cift.mu);
  const cL3 = jacobiC(noktalar.L3.x, 0, 0, 0, cift.mu);
  const cL4 = jacobiC(noktalar.L4.x, noktalar.L4.y, 0, 0, cift.mu);

  let duzeyler: number[];
  if (cift.id === 'gunes-dunya') {
    duzeyler = [
      cL1 - 0.0005,
      cL1 - 0.00025,
      cL1 - 0.00008,
      cL2,
      cL1,
      cL1 + 0.0002,
      cL1 + 0.0006,
      cL1 + 0.0014,
    ];
  } else {
    duzeyler = [
      cL4 + 0.015,
      cL3,
      (cL3 + cL2) * 0.5,
      cL2,
      cL1,
      cL1 + 0.12,
      cL1 + 0.35,
      cL1 + 0.8,
    ];
  }

  const px = (wx: number) => cx + (wx - gor.merkezX) * olcekPx;
  const py = (wy: number) => cy - (wy - gor.merkezY) * olcekPx;

  ctx.strokeStyle = cizgiRenk;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.38;

  const dx = (xMax - xMin) / nx;
  const dy = (yMax - yMin) / ny;

  for (const L of duzeyler) {
    ctx.beginPath();
    for (let j = 0; j < ny; j++) {
      const y0 = yMin + j * dy;
      const y1 = y0 + dy;
      for (let i = 0; i < nx; i++) {
        const x0 = xMin + i * dx;
        const x1 = x0 + dx;
        const v00 = alan[j * (nx + 1) + i] - L;
        const v10 = alan[j * (nx + 1) + i + 1] - L;
        const v11 = alan[(j + 1) * (nx + 1) + i + 1] - L;
        const v01 = alan[(j + 1) * (nx + 1) + i] - L;

        const kesi: [number, number][] = [];
        if ((v00 < 0) !== (v10 < 0)) kesi.push([x0 + (dx * -v00) / (v10 - v00), y0]);
        if ((v10 < 0) !== (v11 < 0)) kesi.push([x1, y0 + (dy * -v10) / (v11 - v10)]);
        if ((v11 < 0) !== (v01 < 0)) kesi.push([x1 - (dx * -v11) / (v01 - v11), y1]);
        if ((v01 < 0) !== (v00 < 0)) kesi.push([x0, y1 - (dy * -v01) / (v00 - v01)]);

        if (kesi.length === 2) {
          ctx.moveTo(px(kesi[0][0]), py(kesi[0][1]));
          ctx.lineTo(px(kesi[1][0]), py(kesi[1][1]));
        } else if (kesi.length === 4) {
          ctx.moveTo(px(kesi[0][0]), py(kesi[0][1]));
          ctx.lineTo(px(kesi[1][0]), py(kesi[1][1]));
          ctx.moveTo(px(kesi[2][0]), py(kesi[2][1]));
          ctx.lineTo(px(kesi[3][0]), py(kesi[3][1]));
        }
      }
    }
    ctx.stroke();
  }
  return tuval;
}

export function kur(kok: HTMLElement): void {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const ctx = tuval.getContext('2d')!;
  const notEl = kok.querySelector<HTMLElement>('[data-not]')!;
  const ciftBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-cift]')];
  const hizBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hiz]')];
  const temizleBtn = kok.querySelector<HTMLButtonElement>('[data-is="temizle"]')!;

  let cift: LagrangeCifti = LAGRANGE_CIFTLERI[0];
  let noktalar = lagrangeNoktalari(cift.mu);
  let gor = gorunumBul(cift);
  let hizCarpani = 1;
  let taslar: TasKaydi[] = [];
  let sonrakiRenk = 0;

  // Önbellek (eş yükselti)
  let onbellekTuval: HTMLCanvasElement | null = null;
  let onbellekAnahtar = '';
  let sonW = 1;
  let sonH = 1;
  let sonOlcek = 100;

  function notGuncelle() {
    const ekstra = cift.id === 'gunes-dunya' ? ' · Dünya çevresi büyütüldü (JWST, L2’de)' : '';
    notEl.textContent =
      `Çerçeve iki cisimle birlikte dönüyor · bir tam tur: ${cift.turSuresi}${ekstra}. Boş bir yere tıklayıp durgun taş bırak (${taslar.length}/${EN_COK_TAS}).`;
  }

  function ciftSec(id: string) {
    const bulunan = LAGRANGE_CIFTLERI.find((c) => c.id === id);
    if (!bulunan) return;
    cift = bulunan;
    noktalar = lagrangeNoktalari(cift.mu);
    gor = gorunumBul(cift);
    taslar = [];
    onbellekTuval = null;
    for (const b of ciftBtnler) b.setAttribute('aria-pressed', String(b.dataset.cift === id));
    notGuncelle();
    ciz();
  }

  function olcekHesapla(w: number, h: number): number {
    return Math.min(w, h) / (2 * gor.yariGenislik);
  }

  function ekrana(wx: number, wy: number): [number, number] {
    return [sonW * 0.5 + (wx - gor.merkezX) * sonOlcek, sonH * 0.5 - (wy - gor.merkezY) * sonOlcek];
  }

  function dunyaya(ex: number, ey: number): [number, number] {
    return [gor.merkezX + (ex - sonW * 0.5) / sonOlcek, gor.merkezY - (ey - sonH * 0.5) / sonOlcek];
  }

  function ciz() {
    const r = renkler(kok);
    const [w, h] = tuvalHazirla(tuval, ctx);
    sonW = w;
    sonH = h;
    sonOlcek = olcekHesapla(w, h);

    // Zemin
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, w, h);

    // Eş yükselti çizgileri önbelleği
    const anahtar = `${cift.id}:${w}:${h}:${r.cizgi}`;
    if (!onbellekTuval || onbellekAnahtar !== anahtar) {
      onbellekTuval = esYukseltiOlustur(w, h, cift, noktalar, gor, sonOlcek, r.cizgi || '#3a4a6a');
      onbellekAnahtar = anahtar;
    }
    ctx.drawImage(onbellekTuval, 0, 0, w, h);

    // Eksen kılavuzu (x ekseni)
    const [, yEksen] = ekrana(0, 0);
    ctx.save();
    ctx.strokeStyle = r.cizgi;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(yEksen) + 0.5);
    ctx.lineTo(w, Math.round(yEksen) + 0.5);
    ctx.stroke();
    ctx.restore();

    // İki ana cisim
    const [bx1, by1] = ekrana(-cift.mu, 0);
    const [bx2, by2] = ekrana(1 - cift.mu, 0);

    ctx.save();
    ctx.font = YAZI;

    // Büyük cisim (Güneş–Dünya yakınlaştırmasında solda ekran dışındadır; yön okunu göster)
    if (bx1 > -40 && bx1 < w + 40) {
      const rBuyuk = cift.id === 'dunya-ay' ? 14 : 16;
      ctx.fillStyle = cift.id === 'dunya-ay' ? '#4c8bf5' : '#f7c95c';
      ctx.beginPath();
      ctx.arc(bx1, by1, rBuyuk, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = r.metin;
      ctx.textAlign = 'center';
      ctx.fillText(cift.buyukAd, bx1, by1 + rBuyuk + 18);
    } else {
      ctx.fillStyle = '#f7c95c';
      ctx.textAlign = 'left';
      ctx.fillText(`← ${cift.buyukAd}`, 12, yEksen - 10);
    }

    // Küçük cisim
    const rKucuk = cift.id === 'gunes-dunya' ? 10 : 7;
    ctx.fillStyle = cift.id === 'gunes-dunya' ? '#4c8bf5' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(bx2, by2, rKucuk, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = r.metin;
    ctx.textAlign = 'center';
    ctx.fillText(cift.kucukAd, bx2, by2 + rKucuk + 18);

    // Beş Lagrange noktası
    const liste: readonly [string, { x: number; y: number }][] = [
      ['L1', noktalar.L1],
      ['L2', noktalar.L2],
      ['L3', noktalar.L3],
      ['L4', noktalar.L4],
      ['L5', noktalar.L5],
    ];
    for (const [ad, n] of liste) {
      const [lx, ly] = ekrana(n.x, n.y);
      if (lx < -20 || lx > w + 20 || ly < -20 || ly > h + 20) continue;

      ctx.strokeStyle = r.vurgu;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx - 5, ly);
      ctx.lineTo(lx + 5, ly);
      ctx.moveTo(lx, ly - 5);
      ctx.lineTo(lx, ly + 5);
      ctx.stroke();

      ctx.fillStyle = r.vurgu;
      ctx.textAlign = 'center';
      const etiket = cift.id === 'gunes-dunya' && ad === 'L2' ? 'L2 (JWST)' : ad;
      const yOfset = ad === 'L5' ? 20 : -11;
      ctx.fillText(etiket, lx, ly + yOfset);
    }

    // Taşlar ve izleri
    for (const t of taslar) {
      const renk = TAS_RENKLERI[t.renkIndeks % TAS_RENKLERI.length];
      if (t.iz.length > 1) {
        ctx.strokeStyle = renk;
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        for (let i = 0; i < t.iz.length; i++) {
          const [ix, iy] = ekrana(t.iz[i].x, t.iz[i].y);
          i === 0 ? ctx.moveTo(ix, iy) : ctx.lineTo(ix, iy);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const [tx, ty] = ekrana(t.durum.x, t.durum.y);
      ctx.fillStyle = t.durum.carpti ? r.soluk : renk;
      ctx.beginPath();
      ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    adim: (dt) => {
      if (taslar.length === 0) return;
      // 1× hız: saniyede ~0,45 birimsiz zaman (bir tur 2*pi ≈ 14 saniye)
      const sure = dt * 0.45 * hizCarpani;
      let hareketVar = false;
      for (const t of taslar) {
        if (t.durum.carpti) continue;
        t.durum = tasIlerlet(t.durum, sure, cift.mu, cift.r1, cift.r2, 0.004);
        t.iz.push({ x: t.durum.x, y: t.durum.y });
        if (t.iz.length > EN_COK_IZ) t.iz.shift();
        hareketVar = true;
      }
      if (hareketVar) ciz();
    },
  });

  function tuvalTikla(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const rect = tuval.getBoundingClientRect();
    const sx = rect.width > 0 ? tuval.clientWidth / rect.width : 1;
    const sy = rect.height > 0 ? tuval.clientHeight / rect.height : 1;
    const ex = (e.clientX - rect.left) * sx;
    const ey = (e.clientY - rect.top) * sy;
    const [wx, wy] = dunyaya(ex, ey);

    if (taslar.length >= EN_COK_TAS) taslar.shift();
    taslar.push({
      durum: { x: wx, y: wy, vx: 0, vy: 0, t: 0, carpti: false },
      iz: [{ x: wx, y: wy }],
      renkIndeks: sonrakiRenk++,
    });
    notGuncelle();
    ciz();
    if (animAcik() && !dongu.oynuyor) dongu.baslat();
  }

  tuval.addEventListener('pointerdown', tuvalTikla);

  const ciftDin: Array<[HTMLButtonElement, () => void]> = [];
  for (const b of ciftBtnler) {
    const fn = () => ciftSec(b.dataset.cift!);
    b.addEventListener('click', fn);
    ciftDin.push([b, fn]);
  }

  const hizDin: Array<[HTMLButtonElement, () => void]> = [];
  for (const b of hizBtnler) {
    const fn = () => {
      hizCarpani = Number(b.dataset.hiz);
      for (const x of hizBtnler) x.setAttribute('aria-pressed', String(x === b));
    };
    b.addEventListener('click', fn);
    hizDin.push([b, fn]);
  }

  const temizleTikla = () => {
    taslar = [];
    notGuncelle();
    ciz();
  };
  const yenidenCiz = () => {
    onbellekTuval = null;
    ciz();
  };

  temizleBtn.addEventListener('click', temizleTikla);
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', yenidenCiz);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    tuval.removeEventListener('pointerdown', tuvalTikla);
    for (const [b, fn] of ciftDin) b.removeEventListener('click', fn);
    for (const [b, fn] of hizDin) b.removeEventListener('click', fn);
    temizleBtn.removeEventListener('click', temizleTikla);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', yenidenCiz);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  notGuncelle();
  ciz();
}
