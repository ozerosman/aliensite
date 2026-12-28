// Ising modeli sahnesi: 256×256 spin ızgarası (ImageData), |m|-T grafiği (Onsager + iz),
// m-h gecikme halkası (histerezis), Metropolis/Wolff seçimi, fırça ve 2×2 blok küçültme.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  TC,
  blokKucult,
  bolgeCevir,
  isingKur,
  metropolisTarama,
  miknatislanma,
  onsagerM,
  toplamSpinHesapla,
  wolffAdim,
} from './ising';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const L = 256;
const T_MIN = 0.5;
const T_MAX = 4.5;
const H_MIN = -1.5;
const H_MAX = 1.5;

// Ekrandan bağımsız hız (saniyedeki tarama / küme spin bütçesi)
const METRO_HZ = 24;
const WOLFF_SPIN_HZ = 18 * L * L;
const EN_COK_METRO = 4;
const EN_COK_WOLFF_KUME = 120;

// İz halka tampon boyutları (önceden ayrılır, kare başına yeni dizi yok)
const IZ_MAKS = 400;
const KESIKLI = [4, 4];
const DUZ: number[] = [];

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger);
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

/** Herhangi bir CSS rengini 1×1 tuval ile [r, g, b] üçlüsüne çevirir (yalnız palet değişince). */
function cssRgb(renk: string, yedek: [number, number, number]): [number, number, number] {
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 1;
  const x = c.getContext('2d');
  if (!x) return yedek;
  x.fillStyle = `rgb(${yedek[0]},${yedek[1]},${yedek[2]})`;
  x.fillStyle = renk;
  x.fillRect(0, 0, 1, 1);
  const d = x.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}

/** 14 px eksen çizimi: çakışmayan sayı işaretleri ve eksen başlıkları. */
function eksenCiz14(
  ctx: CanvasRenderingContext2D,
  eksen: Eksen,
  r: Renkler,
  xIsaret: readonly number[],
  yIsaret: readonly number[],
  xEtiket: string,
  yEtiket: string,
  xBasamak = 1,
  yBasamak = 1,
) {
  ctx.save();
  ctx.font = YAZI;
  ctx.lineWidth = 1;

  for (let i = 0; i < xIsaret.length; i++) {
    const v = xIsaret[i];
    const px = Math.round(eksen.px(v)) + 0.5;
    ctx.strokeStyle = r.cizgi;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(px, eksen.ust);
    ctx.lineTo(px, eksen.alt);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = r.soluk;
    ctx.textAlign = i === 0 ? 'left' : i === xIsaret.length - 1 ? 'right' : 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(trSayi(v, xBasamak), px, eksen.alt + 6);
  }

  for (let i = 0; i < yIsaret.length; i++) {
    const v = yIsaret[i];
    const py = Math.round(eksen.py(v)) + 0.5;
    ctx.strokeStyle = r.cizgi;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(eksen.sol, py);
    ctx.lineTo(eksen.sag, py);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = r.soluk;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(trSayi(v, yBasamak), eksen.sol - 6, py);
  }

  ctx.strokeStyle = r.soluk;
  const x0 = eksen.x[0] <= 0 && eksen.x[1] >= 0 ? eksen.px(0) : eksen.sol;
  const y0 = eksen.y[0] <= 0 && eksen.y[1] >= 0 ? eksen.py(0) : eksen.alt;
  ctx.beginPath();
  ctx.moveTo(eksen.sol, Math.round(y0) + 0.5);
  ctx.lineTo(eksen.sag, Math.round(y0) + 0.5);
  ctx.moveTo(Math.round(x0) + 0.5, eksen.ust);
  ctx.lineTo(Math.round(x0) + 0.5, eksen.alt);
  ctx.stroke();

  ctx.fillStyle = r.metin;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(yEtiket, eksen.sol + 6, 4);
  if (eksen.sag - eksen.sol >= 70) {
    ctx.textAlign = 'right';
    ctx.fillText(xEtiket, eksen.sag, 4);
  }
  ctx.restore();
}

export function kur(kok: HTMLElement): void {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="izgara"]')!;
  const ctx = tuval.getContext('2d')!;
  const mtTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="mt"]')!;
  const mtCtx = mtTuval.getContext('2d')!;
  const mhTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="mh"]')!;
  const mhCtx = mhTuval.getContext('2d')!;

  const tGirdi = kok.querySelector<HTMLInputElement>('[data-g="T"]')!;
  const tCikti = kok.querySelector<HTMLOutputElement>('[data-o="T"]')!;
  const hGirdi = kok.querySelector<HTMLInputElement>('[data-g="h"]')!;
  const hCikti = kok.querySelector<HTMLOutputElement>('[data-o="h"]')!;

  const oynaBtn = kok.querySelector<HTMLButtonElement>('[data-is="oyna"]')!;
  const yakinlasBtn = kok.querySelector<HTMLButtonElement>('[data-is="yakinlas"]')!;
  const rastgeleBtn = kok.querySelector<HTMLButtonElement>('[data-is="rastgele"]')!;
  const hizalaBtn = kok.querySelector<HTMLButtonElement>('[data-is="hizala"]')!;
  const izSilBtn = kok.querySelector<HTMLButtonElement>('[data-is="iz-sil"]')!;
  const tcBtn = kok.querySelector<HTMLButtonElement>('[data-is="tc"]')!;
  const hSifirBtn = kok.querySelector<HTMLButtonElement>('[data-is="h0"]')!;

  const yontemBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-yontem]')];
  const fircaBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-firca]')];
  const wolffBtn = kok.querySelector<HTMLButtonElement>('[data-yontem="wolff"]')!;
  const wolffNot = kok.querySelector<HTMLElement>('[data-wolff-not]')!;

  let palet: Renkler = renkler(kok);
  let yukariRgb: [number, number, number] = [232, 168, 72];
  let asagiRgb: [number, number, number] = [24, 34, 52];

  function renkleriCoz() {
    palet = renkler(kok);
    yukariRgb = cssRgb(palet.vurgu || '#e8a848', [232, 168, 72]);
    asagiRgb = cssRgb(palet.zemin || '#141c2b', [20, 28, 43]);
    // Zemin çok aydınlık ya da vurguya çok yakınsa kontrastı aç
    const fark =
      Math.abs(yukariRgb[0] - asagiRgb[0]) +
      Math.abs(yukariRgb[1] - asagiRgb[1]) +
      Math.abs(yukariRgb[2] - asagiRgb[2]);
    if (fark < 120) {
      asagiRgb = [22, 30, 44];
    }
  }
  renkleriCoz();

  const durum = isingKur({
    L,
    T: sinirliSayi(tGirdi.value, T_MIN, T_MAX, 2.0),
    h: sinirliSayi(hGirdi.value, H_MIN, H_MAX, 0),
    baslangic: 'yukari',
    tohum: 2201,
  });

  let yontem: 'metropolis' | 'wolff' = 'metropolis';
  let firca: 1 | -1 = 1;
  // 2×2 blok küçültme düzeyi: 0 → 256×256, 1 → 128×128, 2 → 64×64, 3 → 32×32
  let blokDuzey = 0;

  // Önceden ayrılmış 2×2 küçültme tamponları ve offscreen tuvaller (kare başına ayırma yok)
  const blokSpin = [
    durum.spinler,
    new Int8Array(128 * 128),
    new Int8Array(64 * 64),
    new Int8Array(32 * 32),
  ];
  const blokBoy = [256, 128, 64, 32];
  const araTuvaller = blokBoy.map((boy) => {
    const c = document.createElement('canvas');
    c.width = boy;
    c.height = boy;
    const x = c.getContext('2d')!;
    const img = x.createImageData(boy, boy);
    return { c, x, img, piksel: img.data };
  });

  // İz tamponları (önceden ayrılmış)
  const mtT = new Float32Array(IZ_MAKS);
  const mtM = new Float32Array(IZ_MAKS);
  let mtSayi = 0;

  const mhH = new Float32Array(IZ_MAKS);
  const mhM = new Float32Array(IZ_MAKS);
  let mhSayi = 0;

  // Onsager eğrisini önceden örnekle
  const ONS_N = 200;
  const onsT = new Float32Array(ONS_N + 1);
  const onsM = new Float32Array(ONS_N + 1);
  for (let i = 0; i <= ONS_N; i++) {
    const T = T_MIN + ((T_MAX - T_MIN) * i) / ONS_N;
    onsT[i] = T;
    onsM[i] = onsagerM(T);
  }

  // Eksen nesneleri (bir kez ayrılır)
  const mtEksen = new Eksen({ x: [T_MIN, T_MAX], y: [0, 1], bosluk: [26, 14, 28, 42] });
  const mhEksen = new Eksen({ x: [H_MIN, H_MAX], y: [-1, 1], bosluk: [26, 14, 28, 46] });

  // Tuval içi ızgara karesi koordinatları
  let kSol = 0;
  let kUst = 0;
  let kBoy = 256;

  // Zaman birikimi
  let adimBirikim = 0;
  let wolffSpinBirikim = 0;
  let izBirikim = 0;
  let sonHisterezisT = durum.T;

  function izEkleMT(zorla = false) {
    if (Math.abs(durum.h) > 1e-6) return;
    const m = Math.abs(miknatislanma(durum));
    if (!zorla && mtSayi > 0) {
      const sonT = mtT[mtSayi - 1];
      const sonM = mtM[mtSayi - 1];
      if (Math.abs(durum.T - sonT) < 0.025 && Math.abs(m - sonM) < 0.015) return;
    }
    if (mtSayi < IZ_MAKS) {
      mtT[mtSayi] = durum.T;
      mtM[mtSayi] = m;
      mtSayi++;
    } else {
      mtT.copyWithin(0, 1);
      mtM.copyWithin(0, 1);
      mtT[IZ_MAKS - 1] = durum.T;
      mtM[IZ_MAKS - 1] = m;
    }
  }

  function izEkleMH(zorla = false) {
    const m = miknatislanma(durum);
    if (!zorla && mhSayi > 0) {
      const sonH = mhH[mhSayi - 1];
      const sonM = mhM[mhSayi - 1];
      if (Math.abs(durum.h - sonH) < 0.015 && Math.abs(m - sonM) < 0.015) return;
    }
    if (mhSayi < IZ_MAKS) {
      mhH[mhSayi] = durum.h;
      mhM[mhSayi] = m;
      mhSayi++;
    } else {
      mhH.copyWithin(0, 1);
      mhM.copyWithin(0, 1);
      mhH[IZ_MAKS - 1] = durum.h;
      mhM[IZ_MAKS - 1] = m;
    }
  }

  function ciktiGuncelle() {
    tCikti.textContent = trSayi(durum.T, 2);
    hCikti.textContent = trSayi(durum.h, 2);

    const alanVar = Math.abs(durum.h) > 1e-6;
    wolffBtn.disabled = alanVar;
    if (alanVar && yontem === 'wolff') {
      yontem = 'metropolis';
      for (const b of yontemBtnler) {
        b.setAttribute('aria-pressed', String(b.dataset.yontem === yontem));
      }
    }
    wolffNot.hidden = !alanVar;

    const boy = blokBoy[blokDuzey];
    yakinlasBtn.textContent = blokDuzey === 0 ? 'Yakınlaş (2×2)' : `Ölçek: ${boy}×${boy}`;
    yakinlasBtn.setAttribute('aria-pressed', String(blokDuzey > 0));
  }

  // Tc işaretini kaydırıcı üzerinde doğru yere koy
  tcBtn.style.left = `${(((TC - T_MIN) / (T_MAX - T_MIN)) * 100).toFixed(2)}%`;

  function dokuyuDoldur() {
    let aktifL = L;
    let kaynak = blokSpin[0];
    for (let d = 1; d <= blokDuzey; d++) {
      aktifL = blokKucult(kaynak, aktifL, blokSpin[d]);
      kaynak = blokSpin[d];
    }
    const ara = araTuvaller[blokDuzey];
    const p = ara.piksel;
    const n = aktifL * aktifL;
    const [r1, g1, b1] = yukariRgb;
    const [r0, g0, b0] = asagiRgb;
    for (let i = 0; i < n; i++) {
      const p4 = i << 2;
      if (kaynak[i] > 0) {
        p[p4] = r1;
        p[p4 + 1] = g1;
        p[p4 + 2] = b1;
      } else {
        p[p4] = r0;
        p[p4 + 1] = g0;
        p[p4 + 2] = b0;
      }
      p[p4 + 3] = 255;
    }
    ara.x.putImageData(ara.img, 0, 0);
  }

  function izgaraCiz() {
    const [w, h] = tuvalHazirla(tuval, ctx);
    if (w < 60 || h < 60) return;

    const ustPay = 28;
    const altPay = 10;
    const yanPay = 10;
    kBoy = Math.max(40, Math.min(w - 2 * yanPay, h - ustPay - altPay));
    kSol = Math.round((w - kBoy) * 0.5);
    kUst = Math.round(ustPay + (h - ustPay - altPay - kBoy) * 0.5);

    dokuyuDoldur();

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(araTuvaller[blokDuzey].c, kSol, kUst, kBoy, kBoy);
    ctx.strokeStyle = palet.cizgi;
    ctx.lineWidth = 1;
    ctx.strokeRect(kSol + 0.5, kUst + 0.5, kBoy - 1, kBoy - 1);

    ctx.font = YAZI;
    ctx.fillStyle = palet.metin;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const m = miknatislanma(durum);
    ctx.fillText(`m = ${trSayi(m, 3)}`, 10, 6);

    if (w >= 320) {
      ctx.fillStyle = palet.soluk;
      ctx.textAlign = 'right';
      const boy = blokBoy[blokDuzey];
      ctx.fillText(blokDuzey === 0 ? '256×256 · bas: boya' : `${boy}×${boy} (2×2 çoğunluk)`, w - 10, 6);
    }
    ctx.restore();
  }

  const MT_X_ISARET = [1, 2, 3, 4];
  const MT_Y_ISARET = [0, 0.5, 1];

  function mtCiz() {
    const [w, h] = tuvalHazirla(mtTuval, mtCtx);
    if (w < 80 || h < 70) return;
    mtEksen.boyut(w, h);
    eksenCiz14(mtCtx, mtEksen, palet, MT_X_ISARET, MT_Y_ISARET, 'T', '|m|', 0, 1);

    mtCtx.save();
    // T_c düşey kesikli çizgi
    const tcPx = Math.round(mtEksen.px(TC)) + 0.5;
    mtCtx.strokeStyle = palet.soluk;
    mtCtx.setLineDash(KESIKLI);
    mtCtx.lineWidth = 1;
    mtCtx.beginPath();
    mtCtx.moveTo(tcPx, mtEksen.ust);
    mtCtx.lineTo(tcPx, mtEksen.alt);
    mtCtx.stroke();
    mtCtx.setLineDash(DUZ);

    mtCtx.font = YAZI;
    mtCtx.fillStyle = palet.soluk;
    mtCtx.textAlign = 'left';
    mtCtx.textBaseline = 'top';
    mtCtx.fillText('Tc', tcPx + 4, mtEksen.ust + 2);

    // Onsager eğrisi
    mtCtx.strokeStyle = palet.vurgu2 || palet.soluk;
    mtCtx.lineWidth = 2;
    mtCtx.beginPath();
    for (let i = 0; i <= ONS_N; i++) {
      const px = mtEksen.px(onsT[i]);
      const py = mtEksen.py(onsM[i]);
      if (i === 0) mtCtx.moveTo(px, py);
      else mtCtx.lineTo(px, py);
    }
    mtCtx.stroke();

    // Kullanıcının gezdiği noktalar
    mtCtx.fillStyle = palet.vurgu;
    mtCtx.globalAlpha = 0.65;
    for (let i = 0; i < mtSayi; i++) {
      mtCtx.beginPath();
      mtCtx.arc(mtEksen.px(mtT[i]), mtEksen.py(mtM[i]), 2.6, 0, Math.PI * 2);
      mtCtx.fill();
    }
    mtCtx.globalAlpha = 1;

    // Anlık nokta
    const curM = Math.abs(miknatislanma(durum));
    mtEksen.nokta(mtCtx, durum.T, curM, palet.sicak || palet.vurgu, 4.5);
    mtCtx.restore();
  }

  const MH_X_ISARET = [-1.5, 0, 1.5];
  const MH_Y_ISARET = [-1, 0, 1];

  function mhCiz() {
    const [w, h] = tuvalHazirla(mhTuval, mhCtx);
    if (w < 80 || h < 70) return;
    mhEksen.boyut(w, h);
    eksenCiz14(mhCtx, mhEksen, palet, MH_X_ISARET, MH_Y_ISARET, 'h', 'm', 1, 0);

    mhCtx.save();
    if (mhSayi > 1) {
      mhCtx.strokeStyle = palet.vurgu;
      mhCtx.lineWidth = 1.8;
      mhCtx.beginPath();
      for (let i = 0; i < mhSayi; i++) {
        const px = mhEksen.px(mhH[i]);
        const py = mhEksen.py(mhM[i]);
        if (i === 0) mhCtx.moveTo(px, py);
        else mhCtx.lineTo(px, py);
      }
      mhCtx.stroke();
    }

    const curM = miknatislanma(durum);
    mhEksen.nokta(mhCtx, durum.h, curM, palet.sicak || palet.vurgu, 4.5);
    mhCtx.restore();
  }

  function hepsiniCiz() {
    izgaraCiz();
    mtCiz();
    mhCiz();
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    degisince: (oynuyor) => {
      oynaBtn.textContent = oynuyor ? 'Durdur' : 'Oynat';
      oynaBtn.setAttribute('aria-pressed', String(oynuyor));
    },
    adim: (gecen) => {
      if (document.documentElement.dataset.anim === 'kapali') {
        dongu.durdur();
        return;
      }
      const alanVar = Math.abs(durum.h) > 1e-6;
      const wolffKullan = yontem === 'wolff' && !alanVar;
      let isYapildi = false;
      if (wolffKullan) {
        // Sıcaklığa göre küme boyu çok değişir: spin bütçesiyle T_c üstünde de canlı kalsın
        wolffSpinBirikim = Math.min(wolffSpinBirikim + gecen * WOLFF_SPIN_HZ, 2 * durum.n);
        let kume = 0;
        while (wolffSpinBirikim > 0 && kume < EN_COK_WOLFF_KUME) {
          const cevrilen = wolffAdim(durum);
          if (cevrilen <= 0) break;
          wolffSpinBirikim -= cevrilen;
          kume++;
          isYapildi = true;
        }
      } else {
        adimBirikim = Math.min(adimBirikim + gecen * METRO_HZ, EN_COK_METRO);
        while (adimBirikim >= 1) {
          metropolisTarama(durum);
          adimBirikim -= 1;
          isYapildi = true;
        }
      }
      if (isYapildi) {
        izBirikim += gecen;
        if (izBirikim >= 0.12) {
          izBirikim = 0;
          izEkleMT(false);
          izEkleMH(false);
        }
        hepsiniCiz();
      }
    },
  });

  // ================================================================ ETKİLEŞİM
  let aktifPointerId: number | null = null;
  let boyaSpin: 1 | -1 = 1;

  function boyaUygula(e: PointerEvent) {
    const rect = tuval.getBoundingClientRect();
    const px = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * tuval.clientWidth : 0;
    const py = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * tuval.clientHeight : 0;
    const u = (px - kSol) / Math.max(1, kBoy);
    const v = (py - kUst) / Math.max(1, kBoy);
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    bolgeCevir(durum, u * L, v * L, 16, boyaSpin);
    hepsiniCiz();
  }

  function pointerDown(e: PointerEvent) {
    if (aktifPointerId !== null) return;
    aktifPointerId = e.pointerId;
    boyaSpin = e.button === 2 ? -1 : firca;
    tuval.setPointerCapture(e.pointerId);
    boyaUygula(e);
  }

  function pointerMove(e: PointerEvent) {
    if (e.pointerId !== aktifPointerId) return;
    boyaUygula(e);
  }

  function pointerUp(e: PointerEvent) {
    if (e.pointerId !== aktifPointerId) return;
    aktifPointerId = null;
    if (tuval.hasPointerCapture(e.pointerId)) tuval.releasePointerCapture(e.pointerId);
  }

  function sagTikEngelle(e: MouseEvent) {
    e.preventDefault();
  }

  tuval.style.touchAction = 'none';
  tuval.addEventListener('pointerdown', pointerDown);
  tuval.addEventListener('pointermove', pointerMove);
  tuval.addEventListener('pointerup', pointerUp);
  tuval.addEventListener('pointercancel', pointerUp);
  tuval.addEventListener('contextmenu', sagTikEngelle);

  function sicaklikAyarla(yeniT: number) {
    durum.T = yeniT;
    if (Math.abs(durum.T - sonHisterezisT) > 0.15) {
      // Farklı sıcaklıktaki eski gecikme halkası yenisiyle karışmasın
      mhSayi = 0;
      sonHisterezisT = durum.T;
      izEkleMH(true);
    }
    ciktiGuncelle();
    izEkleMT(true);
    hepsiniCiz();
  }

  const tDegis = () => {
    sicaklikAyarla(sinirliSayi(tGirdi.value, T_MIN, T_MAX, 2.0));
  };

  const hDegis = () => {
    const val = sinirliSayi(hGirdi.value, H_MIN, H_MAX, 0);
    // 0'a çok yakınsa tam 0'a çek ki Wolff kolayca açılabilsin
    durum.h = Math.abs(val) < 0.015 ? 0 : val;
    if (durum.h === 0) hGirdi.value = '0';
    ciktiGuncelle();
    izEkleMH(true);
    hepsiniCiz();
  };

  const oynaTikla = () => {
    if (document.documentElement.dataset.anim === 'kapali') return;
    dongu.degistir();
  };

  const yakinlasTikla = () => {
    blokDuzey = (blokDuzey + 1) % 4;
    ciktiGuncelle();
    izgaraCiz();
  };

  const rastgeleTikla = () => {
    const { spinler, n, rng } = durum;
    for (let i = 0; i < n; i++) spinler[i] = rng() < 0.5 ? -1 : 1;
    toplamSpinHesapla(durum);
    mtSayi = 0;
    mhSayi = 0;
    izEkleMT(true);
    izEkleMH(true);
    hepsiniCiz();
  };

  const hizalaTikla = () => {
    durum.spinler.fill(1);
    durum.toplamSpin = durum.n;
    mtSayi = 0;
    mhSayi = 0;
    izEkleMT(true);
    izEkleMH(true);
    hepsiniCiz();
  };

  const izSilTikla = () => {
    mtSayi = 0;
    mhSayi = 0;
    izEkleMT(true);
    izEkleMH(true);
    mtCiz();
    mhCiz();
  };

  const tcTikla = () => {
    tGirdi.value = TC.toFixed(2);
    sicaklikAyarla(TC);
  };

  const hSifirTikla = () => {
    durum.h = 0;
    hGirdi.value = '0';
    ciktiGuncelle();
    izEkleMH(true);
    hepsiniCiz();
  };

  tGirdi.addEventListener('input', tDegis);
  hGirdi.addEventListener('input', hDegis);
  oynaBtn.addEventListener('click', oynaTikla);
  yakinlasBtn.addEventListener('click', yakinlasTikla);
  rastgeleBtn.addEventListener('click', rastgeleTikla);
  hizalaBtn.addEventListener('click', hizalaTikla);
  izSilBtn.addEventListener('click', izSilTikla);
  tcBtn.addEventListener('click', tcTikla);
  hSifirBtn.addEventListener('click', hSifirTikla);

  const yontemDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of yontemBtnler) {
    const fn = () => {
      if (btn.disabled) return;
      yontem = btn.dataset.yontem === 'wolff' ? 'wolff' : 'metropolis';
      for (const b of yontemBtnler) b.setAttribute('aria-pressed', String(b === btn));
    };
    btn.addEventListener('click', fn);
    yontemDinleyiciler.push([btn, fn]);
  }

  const fircaDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of fircaBtnler) {
    const fn = () => {
      firca = btn.dataset.firca === 'asagi' ? -1 : 1;
      for (const b of fircaBtnler) b.setAttribute('aria-pressed', String(b === btn));
    };
    btn.addEventListener('click', fn);
    fircaDinleyiciler.push([btn, fn]);
  }

  const paletGuncelle = () => {
    renkleriCoz();
    hepsiniCiz();
  };
  const yenidenCiz = () => hepsiniCiz();

  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', paletGuncelle);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    tuval.removeEventListener('pointerdown', pointerDown);
    tuval.removeEventListener('pointermove', pointerMove);
    tuval.removeEventListener('pointerup', pointerUp);
    tuval.removeEventListener('pointercancel', pointerUp);
    tuval.removeEventListener('contextmenu', sagTikEngelle);
    tGirdi.removeEventListener('input', tDegis);
    hGirdi.removeEventListener('input', hDegis);
    oynaBtn.removeEventListener('click', oynaTikla);
    yakinlasBtn.removeEventListener('click', yakinlasTikla);
    rastgeleBtn.removeEventListener('click', rastgeleTikla);
    hizalaBtn.removeEventListener('click', hizalaTikla);
    izSilBtn.removeEventListener('click', izSilTikla);
    tcBtn.removeEventListener('click', tcTikla);
    hSifirBtn.removeEventListener('click', hSifirTikla);
    for (const [b, fn] of yontemDinleyiciler) b.removeEventListener('click', fn);
    for (const [b, fn] of fircaDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  ciktiGuncelle();
  izEkleMT(true);
  izEkleMH(true);
  hepsiniCiz();
}
