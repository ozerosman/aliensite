// Galaksi dönme eğrisi sahnesi: solda 3000 yıldızlı leapfrog galaksi, sağda dönme eğrisi
// (disk, hale/MOND, toplam ve örnek galaksi noktaları), 30 kpc kütle payı çubuğu.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  REFERANS_PARAM,
  diskHizi,
  diskKutlesiIc,
  haleHizi,
  haleKutlesiIc,
  kumeLeapfrogAdim,
  merkeziIvme,
  ornekNoktalar,
  ortalamaSapma,
  toplamHiz,
  yildizlariKur,
  type GalaksiParam,
  type YercekimiModeli,
} from './donme-egrisi';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const YILDIZ_SAYISI = 3000;
const R_MAKS_GRAFIK = 32;
const V_MAKS_GRAFIK = 280;
const GALAKSI_GORUNUM_R = 46; // kpc: 30 kpc'lik diskten kaçan yıldızlar ekranda görünsün
const MYR_PER_SN = 50; // zaman ölçeği: 1 gerçek saniye = 50 milyon yıl
const DT_MYR = 1.25; // sabit leapfrog adımı (Myr)
const EN_COK_ADIM = 4;

// Hızlı ivme tablosu (0..120 kpc, 0,2 kpc adım; ötesinde doğrudan merkeziIvme)
const TABLO_N = 600;
const TABLO_DR = 0.2;
const TABLO_R_MAKS = TABLO_N * TABLO_DR;
const EGRI_N = 128;

const KESIKLI = [6, 4];
const NOKTALI = [2, 4];
const DUZ: number[] = [];
const HALKA_KPC = [10, 20, 30];

function trSayi(x: number, basamak = 1): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger);
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

export function kur(kok: HTMLElement): void {
  const galTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="galaksi"]')!;
  const gCtx = galTuval.getContext('2d')!;
  const egriTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="egri"]')!;
  const eCtx = egriTuval.getContext('2d')!;

  const mGirdi = kok.querySelector<HTMLInputElement>('[data-g="M"]')!;
  const mCikti = kok.querySelector<HTMLOutputElement>('[data-o="M"]')!;
  const rdGirdi = kok.querySelector<HTMLInputElement>('[data-g="Rd"]')!;
  const rdCikti = kok.querySelector<HTMLOutputElement>('[data-o="Rd"]')!;
  const vGirdi = kok.querySelector<HTMLInputElement>('[data-g="vInf"]')!;
  const vCikti = kok.querySelector<HTMLOutputElement>('[data-o="vInf"]')!;
  const rcGirdi = kok.querySelector<HTMLInputElement>('[data-g="rc"]')!;
  const rcCikti = kok.querySelector<HTMLOutputElement>('[data-o="rc"]')!;

  const oynaBtn = kok.querySelector<HTMLButtonElement>('[data-is="oyna"]')!;
  const haleAcBtn = kok.querySelector<HTMLButtonElement>('[data-is="hale-ac"]')!;
  const yenileBtn = kok.querySelector<HTMLButtonElement>('[data-is="yenile"]')!;
  const modelBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-model]')];

  const sapmaEl = kok.querySelector<HTMLElement>('[data-s="sapma"]')!;
  const kutleMetinEl = kok.querySelector<HTMLElement>('[data-s="kutle"]')!;
  const payDiskEl = kok.querySelector<HTMLElement>('[data-pay="disk"]')!;
  const payHaleEl = kok.querySelector<HTMLElement>('[data-pay="hale"]')!;
  const payKapEl = kok.querySelector<HTMLElement>('[data-pay-kap]')!;

  let palet: Renkler = renkler(kok);
  let haleAcik = true;
  let sakliVInf = sinirliSayi(vGirdi.value, 0, 280, 200);

  const param: GalaksiParam = {
    M: sinirliSayi(mGirdi.value, 1, 12, 5) * 1e10,
    Rd: sinirliSayi(rdGirdi.value, 1.5, 6, 3),
    vInf: sakliVInf,
    rc: sinirliSayi(rcGirdi.value, 1, 15, 5),
    model: 'hale',
  };

  const noktalar = ornekNoktalar(2401);
  let kume = yildizlariKur(YILDIZ_SAYISI, REFERANS_PARAM, 28, 2402);

  // Önceden ayrılmış tablolar (kare başına ayırma yok)
  const ivmeTablo = new Float64Array(TABLO_N + 1);
  const egriR = new Float32Array(EGRI_N + 1);
  const egriDisk = new Float32Array(EGRI_N + 1);
  const egriHale = new Float32Array(EGRI_N + 1);
  const egriToplam = new Float32Array(EGRI_N + 1);

  const eksen = new Eksen({ x: [0, R_MAKS_GRAFIK], y: [0, V_MAKS_GRAFIK], bosluk: [30, 14, 34, 52] });

  function etkinParam(): GalaksiParam {
    return {
      M: param.M,
      Rd: param.Rd,
      vInf: param.model === 'hale' && haleAcik ? param.vInf : 0,
      rc: param.rc,
      model: param.model,
    };
  }

  let aktifParam = etkinParam();

  function tablolariGuncelle() {
    aktifParam = etkinParam();
    for (let i = 0; i <= TABLO_N; i++) {
      const r = i * TABLO_DR;
      ivmeTablo[i] = r < 1e-4 ? 0 : merkeziIvme(r, aktifParam);
    }
    for (let i = 0; i <= EGRI_N; i++) {
      const R = (R_MAKS_GRAFIK * i) / EGRI_N;
      egriR[i] = R;
      egriDisk[i] = diskHizi(R, aktifParam.M, aktifParam.Rd);
      egriHale[i] = aktifParam.model === 'hale' ? haleHizi(R, aktifParam.vInf, aktifParam.rc) : 0;
      egriToplam[i] = toplamHiz(R, aktifParam);
    }
  }

  function hizliIvme(R: number): number {
    if (R >= TABLO_R_MAKS) return merkeziIvme(R, aktifParam);
    const f = R / TABLO_DR;
    const i = f | 0;
    const t = f - i;
    return ivmeTablo[i] * (1 - t) + ivmeTablo[i + 1] * t;
  }

  function arayuzGuncelle() {
    tablolariGuncelle();
    mCikti.textContent = `${trSayi(param.M / 1e10, 1)} × 10¹⁰ M☉`;
    rdCikti.textContent = `${trSayi(param.Rd, 1)} kpc`;
    vCikti.textContent = `${Math.round(aktifParam.vInf)} km/s`;
    rcCikti.textContent = `${trSayi(param.rc, 1)} kpc`;

    const mondSecili = param.model === 'mond';
    vGirdi.disabled = mondSecili || !haleAcik;
    rcGirdi.disabled = mondSecili || !haleAcik;
    haleAcBtn.disabled = mondSecili;
    haleAcBtn.textContent = haleAcik ? 'Karanlık madde: açık' : 'Karanlık madde: kapalı';
    haleAcBtn.setAttribute('aria-pressed', String(haleAcik && !mondSecili));

    const sap = ortalamaSapma(noktalar, aktifParam);
    sapmaEl.textContent = `${trSayi(sap, 1)} km/s`;

    // 30 kpc içinde kütle payı
    const mDisk = diskKutlesiIc(30, aktifParam.M, aktifParam.Rd);
    const mHale = mondSecili ? 0 : haleKutlesiIc(30, aktifParam.vInf, aktifParam.rc);
    const mTop = Math.max(1, mDisk + mHale);
    const diskYuzde = (mDisk / mTop) * 100;
    const haleYuzde = 100 - diskYuzde;

    payKapEl.hidden = mondSecili;
    if (!mondSecili) {
      payDiskEl.style.width = `${diskYuzde.toFixed(1)}%`;
      payHaleEl.style.width = `${haleYuzde.toFixed(1)}%`;
      kutleMetinEl.textContent =
        `30 kpc içi: disk %${trSayi(diskYuzde, 0)} (${trSayi(mDisk / 1e10, 1)}×10¹⁰ M☉) · ` +
        `karanlık hale %${trSayi(haleYuzde, 0)} (${trSayi(mHale / 1e10, 1)}×10¹⁰ M☉)`;
    } else {
      kutleMetinEl.textContent = `MOND: karanlık hale yok, yalnız disk (${trSayi(mDisk / 1e10, 1)}×10¹⁰ M☉, a₀ = 1,2×10⁻¹⁰ m/s²)`;
    }
  }

  function galaksiCiz() {
    const [w, h] = tuvalHazirla(galTuval, gCtx);
    if (w < 80 || h < 80) return;

    gCtx.fillStyle = '#070b14';
    gCtx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.52;
    const yaricapPx = Math.min(w, h - 30) * 0.45;
    const olcek = yaricapPx / GALAKSI_GORUNUM_R;

    gCtx.save();
    // 10, 20, 30 kpc referans halkaları (haleninki değil, mesafe ölçeği)
    gCtx.strokeStyle = 'rgba(148, 175, 210, 0.22)';
    gCtx.lineWidth = 1;
    gCtx.setLineDash(KESIKLI);
    for (let i = 0; i < HALKA_KPC.length; i++) {
      gCtx.beginPath();
      gCtx.arc(cx, cy, HALKA_KPC[i] * olcek, 0, Math.PI * 2);
      gCtx.stroke();
    }
    gCtx.setLineDash(DUZ);

    gCtx.font = YAZI;
    if (w >= 220) {
      gCtx.fillStyle = 'rgba(180, 200, 230, 0.72)';
      gCtx.textAlign = 'left';
      gCtx.textBaseline = 'middle';
      gCtx.fillText('30 kpc', cx + 30 * olcek * 0.72, cy + 30 * olcek * 0.72);
    }

    // Yıldızları çiz (30 kpc dışına kaçanlar sıcak tonda öne çıkar)
    const { n, x, y, r0 } = kume;
    let kacan = 0;
    for (let i = 0; i < n; i++) {
      const xi = x[i];
      const yi = y[i];
      const r = Math.hypot(xi, yi);
      if (r > 32) kacan++;
      const px = cx + xi * olcek;
      const py = cy - yi * olcek;
      if (px < -2 || px > w + 2 || py < -2 || py > h + 2) continue;

      if (r > 32 && r > r0[i] * 1.18) {
        gCtx.fillStyle = '#ff9a62';
        gCtx.fillRect(px - 1.1, py - 1.1, 2.2, 2.2);
      } else if (r0[i] < 8) {
        gCtx.fillStyle = '#ffe9b8';
        gCtx.fillRect(px - 0.9, py - 0.9, 1.9, 1.9);
      } else {
        gCtx.fillStyle = '#bcd6ff';
        gCtx.fillRect(px - 0.85, py - 0.85, 1.7, 1.7);
      }
    }

    // Üst bilgi satırı: zaman ölçeği ve geçen süre (≥ 14 px, dar ekranda kısaltılır)
    gCtx.fillStyle = palet.metin || '#edf2fa';
    gCtx.textBaseline = 'top';
    gCtx.textAlign = 'left';
    const sureMetin =
      w >= 410
        ? `t = ${Math.round(kume.zamanMyr)} Myıl · 1 s = ${MYR_PER_SN} Myıl`
        : `t = ${Math.round(kume.zamanMyr)} Myıl`;
    gCtx.fillText(sureMetin, 10, 6);

    if (kacan > 30 && w >= 290) {
      gCtx.fillStyle = '#ff9a62';
      gCtx.textAlign = 'right';
      gCtx.fillText(`32 kpc dışı: ${kacan}`, w - 10, 6);
    }
    gCtx.restore();
  }

  const X_ISARET = [0, 10, 20, 30];
  const Y_ISARET = [0, 70, 140, 210, 280];

  function egriCiz() {
    const [w, h] = tuvalHazirla(egriTuval, eCtx);
    if (w < 100 || h < 90) return;

    eksen.boyut(w, h);
    eCtx.save();
    eCtx.font = YAZI;
    eCtx.lineWidth = 1;

    for (let i = 0; i < X_ISARET.length; i++) {
      const v = X_ISARET[i];
      const px = Math.round(eksen.px(v)) + 0.5;
      eCtx.strokeStyle = palet.cizgi;
      eCtx.globalAlpha = 0.45;
      eCtx.beginPath();
      eCtx.moveTo(px, eksen.ust);
      eCtx.lineTo(px, eksen.alt);
      eCtx.stroke();
      eCtx.globalAlpha = 1;
      eCtx.fillStyle = palet.soluk;
      eCtx.textAlign = i === 0 ? 'left' : i === X_ISARET.length - 1 ? 'right' : 'center';
      eCtx.textBaseline = 'top';
      eCtx.fillText(String(v), px, eksen.alt + 6);
    }
    for (let i = 0; i < Y_ISARET.length; i++) {
      const v = Y_ISARET[i];
      const py = Math.round(eksen.py(v)) + 0.5;
      eCtx.strokeStyle = palet.cizgi;
      eCtx.globalAlpha = 0.45;
      eCtx.beginPath();
      eCtx.moveTo(eksen.sol, py);
      eCtx.lineTo(eksen.sag, py);
      eCtx.stroke();
      eCtx.globalAlpha = 1;
      eCtx.fillStyle = palet.soluk;
      eCtx.textAlign = 'right';
      eCtx.textBaseline = 'middle';
      eCtx.fillText(String(v), eksen.sol - 6, py);
    }

    eCtx.strokeStyle = palet.soluk;
    eCtx.beginPath();
    eCtx.moveTo(eksen.sol, Math.round(eksen.alt) + 0.5);
    eCtx.lineTo(eksen.sag, Math.round(eksen.alt) + 0.5);
    eCtx.moveTo(Math.round(eksen.sol) + 0.5, eksen.ust);
    eCtx.lineTo(Math.round(eksen.sol) + 0.5, eksen.alt);
    eCtx.stroke();

    eCtx.fillStyle = palet.metin;
    eCtx.textAlign = 'left';
    eCtx.textBaseline = 'top';
    eCtx.fillText('v (km/s)', eksen.sol + 4, 6);
    if (eksen.sag - eksen.sol >= 145) {
      eCtx.textAlign = 'right';
      eCtx.fillStyle = palet.soluk;
      eCtx.fillText('R (kpc)', eksen.sag, 6);
    }

    // 1) Disk eğrisi (kesikli)
    eCtx.strokeStyle = '#ffd08a';
    eCtx.lineWidth = 1.8;
    eCtx.setLineDash(KESIKLI);
    eCtx.beginPath();
    for (let i = 0; i <= EGRI_N; i++) {
      const px = eksen.px(egriR[i]);
      const py = eksen.py(Math.min(V_MAKS_GRAFIK, egriDisk[i]));
      if (i === 0) eCtx.moveTo(px, py);
      else eCtx.lineTo(px, py);
    }
    eCtx.stroke();

    // 2) Hale eğrisi (noktalı, yalnız karanlık madde kipinde)
    if (aktifParam.model === 'hale' && aktifParam.vInf > 0) {
      eCtx.strokeStyle = palet.vurgu2 || '#8fa8ff';
      eCtx.lineWidth = 1.8;
      eCtx.setLineDash(NOKTALI);
      eCtx.beginPath();
      for (let i = 0; i <= EGRI_N; i++) {
        const px = eksen.px(egriR[i]);
        const py = eksen.py(Math.min(V_MAKS_GRAFIK, egriHale[i]));
        if (i === 0) eCtx.moveTo(px, py);
        else eCtx.lineTo(px, py);
      }
      eCtx.stroke();
    }

    // 3) Toplam eğri (düz kalın)
    eCtx.setLineDash(DUZ);
    eCtx.strokeStyle = palet.vurgu || '#66d9ef';
    eCtx.lineWidth = 2.6;
    eCtx.beginPath();
    for (let i = 0; i <= EGRI_N; i++) {
      const px = eksen.px(egriR[i]);
      const py = eksen.py(Math.min(V_MAKS_GRAFIK, egriToplam[i]));
      if (i === 0) eCtx.moveTo(px, py);
      else eCtx.lineTo(px, py);
    }
    eCtx.stroke();

    // 4) Örnek galaksi noktaları ve hata çubukları
    eCtx.strokeStyle = palet.metin;
    eCtx.fillStyle = palet.metin;
    eCtx.lineWidth = 1.2;
    for (let i = 0; i < noktalar.length; i++) {
      const p = noktalar[i];
      const px = eksen.px(p.R);
      const py = eksen.py(p.v);
      const yUst = eksen.py(p.v + p.hata);
      const yAlt = eksen.py(p.v - p.hata);
      eCtx.beginPath();
      eCtx.moveTo(px, yUst);
      eCtx.lineTo(px, yAlt);
      eCtx.stroke();
      eCtx.beginPath();
      eCtx.arc(px, py, 3.3, 0, Math.PI * 2);
      eCtx.fill();
    }

    // Sağ alt köşede kısa gösterge (14 px)
    if (w >= 260) {
      const lx = eksen.sag - 6;
      let ly = eksen.alt - 16;
      eCtx.textAlign = 'right';
      eCtx.textBaseline = 'bottom';
      eCtx.fillStyle = palet.vurgu || '#66d9ef';
      eCtx.fillText(aktifParam.model === 'mond' ? '— MOND toplam' : '— Toplam', lx, ly);
      ly -= 18;
      eCtx.fillStyle = '#ffd08a';
      eCtx.fillText('-- Disk', lx, ly);
      if (aktifParam.model === 'hale' && aktifParam.vInf > 0) {
        ly -= 18;
        eCtx.fillStyle = palet.vurgu2 || '#8fa8ff';
        eCtx.fillText('·· Hale', lx, ly);
      }
    }

    eCtx.restore();
  }

  function hepsiniCiz() {
    galaksiCiz();
    egriCiz();
  }

  let zamanBirikim = 0;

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
      zamanBirikim = Math.min(zamanBirikim + gecen * MYR_PER_SN, EN_COK_ADIM * DT_MYR);
      let hareket = false;
      while (zamanBirikim >= DT_MYR) {
        kumeLeapfrogAdim(kume, DT_MYR, hizliIvme);
        zamanBirikim -= DT_MYR;
        hareket = true;
      }
      if (hareket) galaksiCiz();
    },
  });

  // ================================================================ ETKİLEŞİM
  const mDegis = () => {
    param.M = sinirliSayi(mGirdi.value, 1, 12, 5) * 1e10;
    arayuzGuncelle();
    egriCiz();
  };
  const rdDegis = () => {
    param.Rd = sinirliSayi(rdGirdi.value, 1.5, 6, 3);
    arayuzGuncelle();
    egriCiz();
  };
  const vDegis = () => {
    param.vInf = sinirliSayi(vGirdi.value, 0, 280, 200);
    sakliVInf = param.vInf;
    arayuzGuncelle();
    egriCiz();
  };
  const rcDegis = () => {
    param.rc = sinirliSayi(rcGirdi.value, 1, 15, 5);
    arayuzGuncelle();
    egriCiz();
  };
  const oynaTikla = () => {
    if (document.documentElement.dataset.anim === 'kapali') return;
    dongu.degistir();
  };
  const haleAcTikla = () => {
    haleAcik = !haleAcik;
    if (haleAcik && param.vInf === 0) {
      param.vInf = sakliVInf > 0 ? sakliVInf : 200;
      vGirdi.value = String(param.vInf);
    }
    arayuzGuncelle();
    hepsiniCiz();
  };
  const yenileTikla = () => {
    kume = yildizlariKur(YILDIZ_SAYISI, REFERANS_PARAM, 28, 2402);
    zamanBirikim = 0;
    galaksiCiz();
  };

  mGirdi.addEventListener('input', mDegis);
  rdGirdi.addEventListener('input', rdDegis);
  vGirdi.addEventListener('input', vDegis);
  rcGirdi.addEventListener('input', rcDegis);
  oynaBtn.addEventListener('click', oynaTikla);
  haleAcBtn.addEventListener('click', haleAcTikla);
  yenileBtn.addEventListener('click', yenileTikla);

  const modelDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of modelBtnler) {
    const fn = () => {
      param.model = (btn.dataset.model as YercekimiModeli) === 'mond' ? 'mond' : 'hale';
      for (const b of modelBtnler) b.setAttribute('aria-pressed', String(b === btn));
      arayuzGuncelle();
      hepsiniCiz();
    };
    btn.addEventListener('click', fn);
    modelDinleyiciler.push([btn, fn]);
  }

  const paletGuncelle = () => {
    palet = renkler(kok);
    hepsiniCiz();
  };
  const yenidenCiz = () => hepsiniCiz();
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', paletGuncelle);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    mGirdi.removeEventListener('input', mDegis);
    rdGirdi.removeEventListener('input', rdDegis);
    vGirdi.removeEventListener('input', vDegis);
    rcGirdi.removeEventListener('input', rcDegis);
    oynaBtn.removeEventListener('click', oynaTikla);
    haleAcBtn.removeEventListener('click', haleAcTikla);
    yenileBtn.removeEventListener('click', yenileTikla);
    for (const [b, fn] of modelDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  arayuzGuncelle();
  hepsiniCiz();
}
