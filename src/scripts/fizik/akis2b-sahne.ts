// RÜZGÂR TÜNELİ sahnesi: Web Worker tabanlı D2Q9 LBM akışı, ImageData görünümleri
// (duman, girdap, hız, basınç), akışla taşınan duman tanecikleri, yüzey basınç okları,
// üst/alt duman yarışı (eşit geçiş süresi yanlışının ölçümü) ve Cd/Cl zaman grafiği.
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import { HUCRE_AKISKAN, HUCRE_ENGEL } from './akis2b';
import type { IsciCikti, IsciGirdi, SekilAyar, SekilTuru } from './akis2b-isci';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const NX = 240;
const NY = 104;
const U_GIRIS = 0.065;
const SERI_N = 260;
const DUMAN_N = 480;

export type GorunumTuru = 'duman' | 'girdap' | 'hiz' | 'basinc';

function trSayi(x: number, bas = 2): string {
  if (!Number.isFinite(x)) return '—';
  const s = x.toFixed(bas).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

export function kur(kok: HTMLElement): void {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="tunel"]')!;
  const ctx = tuval.getContext('2d')!;
  const grafTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="grafik"]')!;
  const gCtx = grafTuval.getContext('2d')!;
  const bilgiEl = kok.querySelector<HTMLElement>('[data-bilgi]')!;
  const yarisEl = kok.querySelector<HTMLElement>('[data-yaris-yaz]')!;

  let palet: Renkler = renkler(kok);
  let gorunum: GorunumTuru = 'girdap';
  let basincOklariAcik = false;
  let yarisAcik = false;
  let re = 120;

  const sekil: SekilAyar = {
    tur: 'kanat',
    cx: Math.round(NX * 0.28),
    cy: Math.round(NY * 0.5),
    boyut: 38,
    aci: (8 * Math.PI) / 180,
  };

  // Alan tamponları (Worker'dan gelir)
  let ux: Float32Array<ArrayBufferLike> = new Float32Array(NX * NY);
  let uy: Float32Array<ArrayBufferLike> = new Float32Array(NX * NY);
  let rho: Float32Array<ArrayBufferLike> = new Float32Array(NX * NY);
  let maske: Uint8Array<ArrayBufferLike> = new Uint8Array(NX * NY);
  let sonCd = 0;
  let sonCl = 0;
  let sonFx = 0;
  let sonFy = 0;

  // Cd / Cl halka tamponu
  const cdSeri = new Float32Array(SERI_N);
  const clSeri = new Float32Array(SERI_N);
  let seriYaz = 0;
  let seriDolu = 0;

  // Gerçek akışla taşınan duman tanecikleri (önceden ayrılmış)
  const dX = new Float32Array(DUMAN_N);
  const dY = new Float32Array(DUMAN_N);
  const dSerit = new Uint8Array(DUMAN_N);
  function dumanSifirla() {
    for (let i = 0; i < DUMAN_N; i++) {
      const serit = i % 12;
      dSerit[i] = serit;
      dX[i] = 2 + ((i * 19.3) % (NX - 6));
      dY[i] = 10 + ((NY - 20) * (serit + 0.5)) / 12;
    }
  }
  dumanSifirla();

  // "Üstteki hava alttakine yetişmek zorunda" yanlışını ölçen iki eşzamanlı izleyici (önceden ayrılmış)
  const YARIS_IZ_MAKS = 180;
  const yarisUstX = new Float32Array(YARIS_IZ_MAKS);
  const yarisUstY = new Float32Array(YARIS_IZ_MAKS);
  const yarisAltX = new Float32Array(YARIS_IZ_MAKS);
  const yarisAltY = new Float32Array(YARIS_IZ_MAKS);
  const yaris = {
    ustX: 0,
    ustY: 0,
    altX: 0,
    altY: 0,
    izLen: 0,
    adim: 0,
    ustVaris: -1,
    altVaris: -1,
    hedefX: 0,
  };

  function yarisBaslat() {
    const basX = Math.max(4, sekil.cx - sekil.boyut * 0.65);
    yaris.ustX = basX;
    yaris.ustY = Math.min(NY - 5, sekil.cy + 3.5);
    yaris.altX = basX;
    yaris.altY = Math.max(5, sekil.cy - 3.5);
    yarisUstX[0] = yaris.ustX;
    yarisUstY[0] = yaris.ustY;
    yarisAltX[0] = yaris.altX;
    yarisAltY[0] = yaris.altY;
    yaris.izLen = 1;
    yaris.adim = 0;
    yaris.ustVaris = -1;
    yaris.altVaris = -1;
    yaris.hedefX = Math.min(NX - 10, sekil.cx + sekil.boyut * 0.65);
  }
  yarisBaslat();

  // Offscreen ImageData ve grafik ekseni (kare başına ayırma yok)
  const araTuval = document.createElement('canvas');
  araTuval.width = NX;
  araTuval.height = NY;
  const araCtx = araTuval.getContext('2d')!;
  const imgData = araCtx.createImageData(NX, NY);
  const piksel = imgData.data;
  const grafEks = new Eksen({ x: [0, SERI_N], y: [-2.5, 4.0], bosluk: [18, 12, 24, 44] });

  // Web Worker
  const isci = new Worker(new URL('./akis2b-isci.ts', import.meta.url), { type: 'module' });
  let mesgul = false;
  let sonAdet = 8;
  let adimBirikim = 0;
  const gonder = (m: IsciGirdi) => isci.postMessage(m);

  let ornekVx = 0;
  let ornekVy = 0;
  function hizOrnekle(x: number, y: number): void {
    const ix = Math.max(0, Math.min(NX - 2, Math.floor(x)));
    const iy = Math.max(0, Math.min(NY - 2, Math.floor(y)));
    const fx = x - ix;
    const fy = y - iy;
    const i00 = iy * NX + ix;
    const i10 = i00 + 1;
    const i01 = i00 + NX;
    const i11 = i01 + 1;
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    ornekVx = ux[i00] * w00 + ux[i10] * w10 + ux[i01] * w01 + ux[i11] * w11;
    ornekVy = uy[i00] * w00 + uy[i10] * w10 + uy[i01] * w01 + uy[i11] * w11;
  }

  function dumanIlerlet(adimCarpan: number) {
    for (let i = 0; i < DUMAN_N; i++) {
      hizOrnekle(dX[i], dY[i]);
      dX[i] += ornekVx * adimCarpan;
      dY[i] += ornekVy * adimCarpan;
      const ix = Math.round(dX[i]);
      const iy = Math.round(dY[i]);
      if (
        dX[i] >= NX - 2 ||
        dX[i] < 1 ||
        dY[i] < 1.5 ||
        dY[i] >= NY - 1.5 ||
        (ix >= 0 && ix < NX && iy >= 0 && iy < NY && maske[iy * NX + ix] !== HUCRE_AKISKAN)
      ) {
        dX[i] = 2 + (i % 7) * 0.4;
        dY[i] = 10 + ((NY - 20) * (dSerit[i] + 0.5)) / 12;
      }
    }

    if (yarisAcik) {
      for (let k = 0; k < 2; k++) {
        const dtS = adimCarpan * 0.5;
        hizOrnekle(yaris.ustX, yaris.ustY);
        yaris.ustX += Math.max(0.01, ornekVx) * dtS;
        yaris.ustY = Math.max(2, Math.min(NY - 3, yaris.ustY + ornekVy * dtS));
        hizOrnekle(yaris.altX, yaris.altY);
        yaris.altX += Math.max(0.01, ornekVx) * dtS;
        yaris.altY = Math.max(2, Math.min(NY - 3, yaris.altY + ornekVy * dtS));
        yaris.adim++;
        if (yaris.ustVaris < 0 && yaris.ustX >= yaris.hedefX) yaris.ustVaris = yaris.adim;
        if (yaris.altVaris < 0 && yaris.altX >= yaris.hedefX) yaris.altVaris = yaris.adim;
      }
      if (yaris.izLen < YARIS_IZ_MAKS) {
        yarisUstX[yaris.izLen] = yaris.ustX;
        yarisUstY[yaris.izLen] = yaris.ustY;
        yarisAltX[yaris.izLen] = yaris.altX;
        yarisAltY[yaris.izLen] = yaris.altY;
        yaris.izLen++;
      }
      if (yaris.ustX > NX - 6 && yaris.altX > NX - 6) yarisBaslat();
    }
  }

  function alanBoyama() {
    for (let y = 0; y < NY; y++) {
      const imgY = NY - 1 - y;
      for (let x = 0; x < NX; x++) {
        const idx = y * NX + x;
        const p = (imgY * NX + x) * 4;
        const m = maske[idx];
        if (m !== HUCRE_AKISKAN) {
          piksel[p] = m === HUCRE_ENGEL ? 225 : 42;
          piksel[p + 1] = m === HUCRE_ENGEL ? 230 : 50;
          piksel[p + 2] = m === HUCRE_ENGEL ? 240 : 66;
          piksel[p + 3] = 255;
          continue;
        }

        let r = 10;
        let g = 16;
        let b = 28;
        if (gorunum === 'girdap') {
          const xm = Math.max(0, x - 1);
          const xp = Math.min(NX - 1, x + 1);
          const ym = Math.max(0, y - 1);
          const yp = Math.min(NY - 1, y + 1);
          const curl = 0.5 * (uy[y * NX + xp] - uy[y * NX + xm] - (ux[yp * NX + x] - ux[ym * NX + x]));
          const v = Math.max(-1, Math.min(1, curl * 45));
          if (v >= 0) {
            r = Math.round(14 + 235 * v);
            g = Math.round(20 + 135 * v * (1 - 0.3 * v));
            b = Math.round(36 + 50 * v);
          } else {
            const a = -v;
            r = Math.round(14 + 48 * a);
            g = Math.round(20 + 160 * a);
            b = Math.round(36 + 215 * a);
          }
        } else if (gorunum === 'hiz') {
          const spd = Math.hypot(ux[idx], uy[idx]);
          const s = Math.max(0, Math.min(1, spd / (U_GIRIS * 1.9)));
          r = Math.round(14 + 235 * Math.pow(s, 1.3));
          g = Math.round(24 + 195 * Math.sin(s * Math.PI * 0.85));
          b = Math.round(52 + 185 * (1 - s));
        } else if (gorunum === 'basinc') {
          const dp = (rho[idx] - 1) * 95;
          const v = Math.max(-1, Math.min(1, dp));
          if (v >= 0) {
            r = Math.round(20 + 230 * v);
            g = Math.round(24 + 95 * v);
            b = Math.round(34 + 30 * (1 - v));
          } else {
            const a = -v;
            r = Math.round(20 + 30 * a);
            g = Math.round(24 + 145 * a);
            b = Math.round(34 + 215 * a);
          }
        } else {
          const spd = Math.hypot(ux[idx], uy[idx]) / (U_GIRIS * 2.2);
          r = Math.round(8 + 22 * spd);
          g = Math.round(13 + 30 * spd);
          b = Math.round(24 + 44 * spd);
        }
        piksel[p] = r;
        piksel[p + 1] = g;
        piksel[p + 2] = b;
        piksel[p + 3] = 255;
      }
    }
    araCtx.putImageData(imgData, 0, 0);
  }

  function okCiz(w: number, h: number, x0: number, y0: number, dx: number, dy: number, renk: string, etiket?: string) {
    const boy = Math.hypot(dx, dy);
    if (boy < 3) return;
    ctx.save();
    ctx.strokeStyle = renk;
    ctx.fillStyle = renk;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + dx, y0 + dy);
    ctx.stroke();
    const ang = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.moveTo(x0 + dx, y0 + dy);
    ctx.lineTo(x0 + dx - 9 * Math.cos(ang - 0.45), y0 + dy - 9 * Math.sin(ang - 0.45));
    ctx.lineTo(x0 + dx - 9 * Math.cos(ang + 0.45), y0 + dy - 9 * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    if (etiket) {
      ctx.font = YAZI;
      ctx.textAlign = 'left';
      const ex = Math.max(8, Math.min(w - 92, x0 + dx + 6));
      const ey = Math.max(18, Math.min(h - 8, y0 + dy + 4));
      ctx.fillText(etiket, ex, ey);
    }
    ctx.restore();
  }

  function sahneCiz() {
    const [w, h] = tuvalHazirla(tuval, ctx);
    if (w < 60 || h < 40) return;

    alanBoyama();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(araTuval, 0, 0, w, h);

    const sx = w / NX;
    const sy = h / NY;
    const px = (gx: number) => gx * sx;
    const py = (gy: number) => (NY - 1 - gy) * sy;

    ctx.fillStyle = gorunum === 'duman' ? 'rgba(230, 244, 255, 0.88)' : 'rgba(255, 255, 255, 0.25)';
    const dR = gorunum === 'duman' ? 2.1 : 1.3;
    for (let i = 0; i < DUMAN_N; i++) {
      ctx.fillRect(px(dX[i]) - dR * 0.5, py(dY[i]) - dR * 0.5, dR, dR);
    }

    if (basincOklariAcik) {
      ctx.save();
      ctx.lineWidth = 1.6;
      for (let y = 2; y < NY - 2; y += 2) {
        for (let x = 2; x < NX - 2; x += 2) {
          const idx = y * NX + x;
          if (maske[idx] !== HUCRE_AKISKAN) continue;
          let ex = 0;
          let ey = 0;
          if (maske[idx + 1] === HUCRE_ENGEL) ex += 1;
          if (maske[idx - 1] === HUCRE_ENGEL) ex -= 1;
          if (maske[idx + NX] === HUCRE_ENGEL) ey += 1;
          if (maske[idx - NX] === HUCRE_ENGEL) ey -= 1;
          if (ex === 0 && ey === 0) continue;
          const n = Math.hypot(ex, ey);
          const dp = (rho[idx] - 1) * 3200;
          const uz = Math.max(-22, Math.min(22, dp));
          const ox = px(x);
          const oy = py(y);
          ctx.strokeStyle = uz >= 0 ? '#ff9666' : '#6ec8ff';
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + (ex / n) * uz, oy - (ey / n) * uz);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (yarisAcik && yaris.izLen > 1) {
      const izCiz = (xs: Float32Array, ys: Float32Array, renk: string) => {
        ctx.strokeStyle = renk;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i < yaris.izLen; i++) {
          const x = px(xs[i]);
          const y = py(ys[i]);
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = renk;
        ctx.beginPath();
        ctx.arc(px(xs[yaris.izLen - 1]), py(ys[yaris.izLen - 1]), 4.5, 0, Math.PI * 2);
        ctx.fill();
      };
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(px(yaris.hedefX), 0);
      ctx.lineTo(px(yaris.hedefX), h);
      ctx.stroke();
      ctx.setLineDash([]);
      izCiz(yarisUstX, yarisUstY, '#7ee8fa');
      izCiz(yarisAltX, yarisAltY, '#ffd27a');

      if (yaris.ustVaris > 0 && yaris.altVaris > 0) {
        const fark = yaris.altVaris - yaris.ustVaris;
        yarisEl.textContent = `Üst şerit ${yaris.ustVaris}, alt şerit ${yaris.altVaris} adımda kuyruğa vardı (fark ${fark >= 0 ? '+' : '−'}${Math.abs(fark)}): üstteki alttakine yetişmek zorunda değil, daha çabuk geçiyor!`;
      } else if (yaris.ustVaris > 0) {
        yarisEl.textContent = `Üst şerit kuyruğu geçti (${yaris.ustVaris} adım); alt şerit hâlâ geride — eşit geçiş süresi açıklaması yanlış!`;
      } else {
        yarisEl.textContent = 'İki duman izi burundan aynı anda salındı; kuyruk çizgisine hangisinin önce vardığını izle.';
      }
    }

    const mx = px(sekil.cx);
    const my = py(sekil.cy);
    const okOlcek = Math.min(w, h) * 0.14;
    const dUz = Math.max(-70, Math.min(70, sonCd * okOlcek * 0.45));
    const lUz = Math.max(-70, Math.min(70, sonCl * okOlcek * 0.6));
    okCiz(w, h, mx, my, dUz, 0, '#ff8f6b', `Cd ${trSayi(sonCd, 2)}`);
    okCiz(w, h, mx, my, 0, -lUz, '#7ee8fa', `Cl ${trSayi(sonCl, 2)}`);

    bilgiEl.textContent = `Re = ${Math.round(re)} · Cd = ${trSayi(sonCd, 2)} · Cl = ${trSayi(sonCl, 2)}`;
  }

  function grafikCiz() {
    const [w, h] = tuvalHazirla(grafTuval, gCtx);
    if (w < 80 || h < 50) return;
    grafEks.boyut(w, h);
    grafEks.ciz(gCtx, palet, { izgara: true, etiket: true, xAd: 'zaman', yAd: 'C' });

    const cizSeri = (veri: Float32Array, renk: string) => {
      if (seriDolu < 2) return;
      gCtx.strokeStyle = renk;
      gCtx.lineWidth = 1.9;
      gCtx.beginPath();
      for (let i = 0; i < seriDolu; i++) {
        const idx = (seriYaz - seriDolu + i + SERI_N) % SERI_N;
        const x = grafEks.px(i);
        const y = grafEks.py(Math.max(-2.5, Math.min(4.0, veri[idx])));
        i ? gCtx.lineTo(x, y) : gCtx.moveTo(x, y);
      }
      gCtx.stroke();
    };
    cizSeri(cdSeri, '#ff8f6b');
    cizSeri(clSeri, '#7ee8fa');

    gCtx.font = YAZI;
    gCtx.textAlign = 'right';
    gCtx.fillStyle = '#ff8f6b';
    gCtx.fillText('— Cd (sürükleme)', w - 12, 14);
    if (w >= 340) {
      gCtx.fillStyle = '#7ee8fa';
      gCtx.fillText('— Cl (kaldırma)', w - 165, 14);
    }
  }

  isci.onmessage = (e: MessageEvent<IsciCikti>) => {
    const m = e.data;
    if (m.tip !== 'kare') return;
    ux = m.ux;
    uy = m.uy;
    rho = m.rho;
    maske = m.maske;
    sonCd = m.cd;
    sonCl = m.cl;
    sonFx = m.fx;
    sonFy = m.fy;
    void sonFx;
    void sonFy;

    cdSeri[seriYaz] = m.cd;
    clSeri[seriYaz] = m.cl;
    seriYaz = (seriYaz + 1) % SERI_N;
    if (seriDolu < SERI_N) seriDolu++;

    dumanIlerlet(sonAdet);
    mesgul = false;
    sahneCiz();
    grafikCiz();
  };

  const sekilBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-sekil]')];
  const gorBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-gor]')];
  const kaldirmaBtn = kok.querySelector<HTMLButtonElement>('[data-kaldirma]')!;
  const yarisBtn = kok.querySelector<HTMLButtonElement>('[data-yaris]')!;
  const oynaBtn = kok.querySelector<HTMLButtonElement>('[data-oyna]')!;
  const sifirlaBtn = kok.querySelector<HTMLButtonElement>('[data-sifirla]')!;
  const reGirdi = kok.querySelector<HTMLInputElement>('[data-g="re"]')!;
  const reCikti = kok.querySelector<HTMLOutputElement>('[data-o="re"]')!;
  const aciGirdi = kok.querySelector<HTMLInputElement>('[data-g="aci"]')!;
  const aciCikti = kok.querySelector<HTMLOutputElement>('[data-o="aci"]')!;

  function seriSifirla() {
    cdSeri.fill(0);
    clSeri.fill(0);
    seriYaz = 0;
    seriDolu = 0;
  }

  function hucreKonumu(e: PointerEvent): [number, number] {
    const r = tuval.getBoundingClientRect();
    const gx = ((e.clientX - r.left) / Math.max(1, r.width)) * NX;
    const gy = NY - 1 - ((e.clientY - r.top) / Math.max(1, r.height)) * NY;
    return [Math.max(3, Math.min(NX - 4, gx)), Math.max(2, Math.min(NY - 3, gy))];
  }

  function sekilGonder() {
    gonder({ tip: 'sekil', sekil: { ...sekil } });
    if (yarisAcik) yarisBaslat();
  }

  // Şekil düğmeleri
  sekilBtnler.forEach((b) => {
    b.addEventListener('click', () => {
      const tur = b.dataset.sekil as SekilTuru;
      sekil.tur = tur;
      sekilBtnler.forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      tuval.style.cursor = tur === 'cizim' ? 'crosshair' : 'grab';
      seriSifirla();
      if (tur === 'silindir') {
        sekil.boyut = 22;
      } else if (tur === 'levha') {
        sekil.boyut = 30;
      } else if (tur === 'damla') {
        sekil.boyut = 36;
      } else if (tur === 'kanat') {
        sekil.boyut = 38;
      } else if (tur === 'araba') {
        sekil.boyut = 44;
      }
      if (tur !== 'cizim') {
        sekilGonder();
      }
    });
  });

  // Görünüm düğmeleri
  gorBtnler.forEach((b) => {
    b.addEventListener('click', () => {
      gorunum = b.dataset.gor as GorunumTuru;
      gorBtnler.forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      sahneCiz();
    });
  });

  // "Kaldırma nereden?" basınç okları
  kaldirmaBtn.addEventListener('click', () => {
    basincOklariAcik = !basincOklariAcik;
    kaldirmaBtn.setAttribute('aria-pressed', String(basincOklariAcik));
    sahneCiz();
  });

  // Üst/alt duman yarışı
  yarisBtn.addEventListener('click', () => {
    yarisAcik = !yarisAcik;
    yarisBtn.setAttribute('aria-pressed', String(yarisAcik));
    yarisEl.hidden = !yarisAcik;
    if (yarisAcik) yarisBaslat();
    sahneCiz();
  });

  // Reynolds kaydırıcısı
  reGirdi.addEventListener('input', () => {
    const v = Number(reGirdi.value);
    if (!Number.isFinite(v)) return;
    re = Math.max(15, Math.min(300, v));
    reCikti.textContent = String(Math.round(re));
    seriSifirla();
    gonder({ tip: 're', re });
  });

  // Hücum / dönüş açısı kaydırıcısı
  aciGirdi.addEventListener('input', () => {
    const deg = Number(aciGirdi.value);
    if (!Number.isFinite(deg)) return;
    const cl = Math.max(-30, Math.min(35, deg));
    sekil.aci = (cl * Math.PI) / 180;
    aciCikti.textContent = `${Math.round(cl)}°`;
    if (sekil.tur !== 'cizim') {
      seriSifirla();
      sekilGonder();
    }
  });

  // Fareyle taşı, döndür (Shift+sürükle) ya da çiz/sil
  let islem: 'yok' | 'tasi' | 'dondur' | 'ciz' = 'yok';
  let sonFirca: [number, number] = [0, 0];
  let silMod = false;
  let ofsetX = 0;
  let ofsetY = 0;

  tuval.addEventListener('contextmenu', (e) => e.preventDefault());
  tuval.addEventListener('pointerdown', (e) => {
    const [gx, gy] = hucreKonumu(e);
    tuval.setPointerCapture(e.pointerId);
    if (sekil.tur === 'cizim') {
      islem = 'ciz';
      silMod = e.button === 2 || e.shiftKey;
      sonFirca = [gx, gy];
      gonder({ tip: 'firca', x0: gx, y0: gy, x1: gx, y1: gy, r: 3.2, sil: silMod });
    } else if (e.shiftKey) {
      islem = 'dondur';
    } else {
      islem = 'tasi';
      ofsetX = sekil.cx - gx;
      ofsetY = sekil.cy - gy;
    }
  });

  tuval.addEventListener('pointermove', (e) => {
    if (islem === 'yok') return;
    const [gx, gy] = hucreKonumu(e);
    if (islem === 'ciz') {
      gonder({ tip: 'firca', x0: sonFirca[0], y0: sonFirca[1], x1: gx, y1: gy, r: 3.2, sil: silMod });
      sonFirca = [gx, gy];
    } else if (islem === 'tasi') {
      sekil.cx = Math.max(18, Math.min(NX - 36, gx + ofsetX));
      sekil.cy = Math.max(14, Math.min(NY - 14, gy + ofsetY));
      sekilGonder();
    } else if (islem === 'dondur') {
      const a = Math.atan2(sekil.cy - gy, gx - sekil.cx);
      const deg = Math.max(-30, Math.min(35, (a * 180) / Math.PI));
      sekil.aci = (deg * Math.PI) / 180;
      aciGirdi.value = String(Math.round(deg));
      aciCikti.textContent = `${Math.round(deg)}°`;
      sekilGonder();
    }
  });

  const birak = () => {
    islem = 'yok';
  };
  tuval.addEventListener('pointerup', birak);
  tuval.addEventListener('pointercancel', birak);

  // İlk kurulum
  gonder({ tip: 'kur', nx: NX, ny: NY, re, uGiris: U_GIRIS, sekil });

  const ro = new ResizeObserver(() => {
    sahneCiz();
    grafikCiz();
  });
  ro.observe(tuval);
  ro.observe(grafTuval);

  const dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    degisince: (oynuyor) => {
      oynaBtn.textContent = oynuyor ? 'Durdur' : 'Oynat';
      oynaBtn.setAttribute('aria-pressed', String(oynuyor));
    },
    adim: (dt) => {
      adimBirikim = Math.min(24, adimBirikim + dt * 480);
      if (!mesgul && adimBirikim >= 1) {
        const adet = Math.max(1, Math.min(18, Math.floor(adimBirikim)));
        adimBirikim -= adet;
        sonAdet = adet;
        mesgul = true;
        gonder({ tip: 'adim', adet });
      }
    },
  });

  oynaBtn.addEventListener('click', () => dongu.degistir());
  sifirlaBtn.addEventListener('click', () => {
    seriSifirla();
    dumanSifirla();
    if (sekil.tur === 'cizim') {
      gonder({ tip: 'temizle' });
    } else {
      gonder({ tip: 'sifirla' });
    }
    if (yarisAcik) yarisBaslat();
  });

  const paletDinle = () => {
    palet = renkler(kok);
    grafikCiz();
  };
  window.addEventListener('uzayli:palet', paletDinle);

  ayrilirkenYap(() => {
    dongu.durdur();
    ro.disconnect();
    window.removeEventListener('uzayli:palet', paletDinle);
    isci.terminate();
  });
}
