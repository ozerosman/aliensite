// Birbirine düşen iki yıldız sahnesi:
// - Üst solda yörünge (iki cisim, r(t) ölçekli, ISCO sınırı 6GM/c²)
// - Üst sağda iki kollu dört kutuplu sarmal dalgayla titreyen uzay-zaman ızgarası + büyütme çarpanı
// - Altta h(t) cıvıltı eğrisi ve frekans, tıklayıp sürükleyerek zamanda gezme
// - Web Audio ile gerçek h(t) sesi (isteğe bağlı 8× tiz), düşük başlangıç düzeyi, çıkışta susar.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { sesKis } from '../ses';
import { donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  civiltiKutlesi,
  faz,
  frekans,
  genlik,
  pencereHesapla,
  schwarzschildYaricapi,
  yorungeAraligi,
  type PencereAyar,
} from './ikili';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const DALGA_N = 1400;
const IZGARA_N = 27; // 27×27 uzay-zaman ızgarası
const KESIK_ISCO = [4, 4];
const KESIK_YOK: number[] = [];

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function trBilimsel(x: number): string {
  if (!(x > 0) || !Number.isFinite(x)) return '—';
  const e = Math.floor(Math.log10(x));
  const m = x / Math.pow(10, e);
  const us = String(e)
    .replace('-', '−')
    .replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);
  return `${trSayi(m, 1)}·10${us}`;
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger);
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

export function kur(kok: HTMLElement): void {
  const sahneTuval = kok.querySelector<HTMLCanvasElement>('[data-sahne]')!;
  const dalgaTuval = kok.querySelector<HTMLCanvasElement>('[data-dalga]')!;
  const sCtx = sahneTuval.getContext('2d')!;
  const dCtx = dalgaTuval.getContext('2d')!;

  const m1Girdi = kok.querySelector<HTMLInputElement>('[data-g="m1"]')!;
  const m2Girdi = kok.querySelector<HTMLInputElement>('[data-g="m2"]')!;
  const dGirdi = kok.querySelector<HTMLInputElement>('[data-g="d"]')!;
  const tizGirdi = kok.querySelector<HTMLInputElement>('[data-g="tiz"]')!;

  const m1Cikti = kok.querySelector<HTMLOutputElement>('[data-o="m1"]')!;
  const m2Cikti = kok.querySelector<HTMLOutputElement>('[data-o="m2"]')!;
  const dCikti = kok.querySelector<HTMLOutputElement>('[data-o="d"]')!;

  const mcEl = kok.querySelector<HTMLElement>('[data-s="mc"]')!;
  const hEl = kok.querySelector<HTMLElement>('[data-s="h"]')!;
  const hizEl = kok.querySelector<HTMLElement>('[data-s="hiz"]')!;

  const oynatBtn = kok.querySelector<HTMLButtonElement>('[data-is="oynat"]')!;
  const dinleBtn = kok.querySelector<HTMLButtonElement>('[data-is="dinle"]')!;
  const hazirBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hazir]')];

  let palet: Renkler = renkler(kok);
  let m1 = sinirliSayi(m1Girdi.value, 1, 80, 36);
  let m2 = sinirliSayi(m2Girdi.value, 1, 80, 29);
  let uzaklikMpc = sinirliSayi(dGirdi.value, 10, 1000, 410);
  let pencere: PencereAyar = pencereHesapla(m1, m2, uzaklikMpc);
  let tGecen = 0;
  const yavasGirdi = kok.querySelector<HTMLSelectElement>('[data-g="yavas"]')!;
  /** Yavaş çekim: seçilen sayı, en hızlı anda ekranda saniyede kaç yörünge turu görüneceği (0: gerçek hız). */
  const yavasKat = () => {
    const tur = Number(yavasGirdi.value);
    return tur > 0 ? Math.max(1, Math.ceil(pencere.fSon / (2 * tur))) : 1;
  };
  /** Yavaş çekimde en çok 30 saniye izlenecek kadar sondan başlar. */
  const oynatBasi = () => Math.max(0, yavasKat() > 1 ? pencere.sure - 30 / yavasKat() : 0);

  // Sabit yörünge önbellekleri (kütle değişince hesaplanır)
  let phiSon = 0;
  let rBas = 1;
  let rSon = 1;
  let rs1 = 0;
  let rs2 = 0;
  let yogunDalga = false;

  // Önceden ayrılmış dalga ve ızgara tamponları (kare başına dizi ayrılmasın)
  const dalgaH = new Float64Array(DALGA_N);
  const dalgaZarf = new Float64Array(DALGA_N);
  const izgaraX = new Float64Array(IZGARA_N * IZGARA_N);
  const izgaraY = new Float64Array(IZGARA_N * IZGARA_N);

  let gSol = 50;
  let gSag = 600;
  let surukleId: number | null = null;

  let sesCtx: AudioContext | null = null;
  let sesKaynak: AudioBufferSourceNode | null = null;
  let sesKazanc: GainNode | null = null;
  let sesCaliyor = false;
  let sesBasZamani = 0;
  let sesBasT = 0;
  let sesKat = 1;

  function dalgayiHazirla() {
    pencere = pencereHesapla(m1, m2, uzaklikMpc);
    const { tauBas, tauSon, sure, hSon, fBas, fSon } = pencere;
    const invHSon = hSon > 0 ? 1 / hSon : 1;
    phiSon = faz(m1, m2, tauSon);
    const phiBas = faz(m1, m2, tauBas);
    yogunDalga = Math.abs(phiSon - phiBas) / (2 * Math.PI) > 55;
    rBas = yorungeAraligi(m1, m2, fBas);
    rSon = yorungeAraligi(m1, m2, fSon);
    rs1 = schwarzschildYaricapi(m1);
    rs2 = schwarzschildYaricapi(m2);

    for (let i = 0; i < DALGA_N; i++) {
      const s = i / (DALGA_N - 1);
      const tau = Math.max(tauSon, tauBas - s * sure);
      const f = frekans(m1, m2, tau);
      const zarf = Math.min(1, genlik(m1, m2, f, uzaklikMpc) * invHSon);
      const ph = faz(m1, m2, tau) - phiSon;
      dalgaZarf[i] = zarf;
      dalgaH[i] = zarf * Math.cos(ph);
    }
    tGecen = Math.min(tGecen, sure);
  }

  function sesiDurdur() {
    if (sesKaynak) {
      sesKaynak.onended = null;
      try {
        sesKaynak.stop();
      } catch {
        /* zaten durmuş */
      }
      sesKaynak.disconnect();
      sesKaynak = null;
    }
    if (sesKazanc) {
      sesKazanc.disconnect();
      sesKazanc = null;
    }
    if (sesCaliyor) {
      sesCaliyor = false;
      sesKis(1);
    }
    dinleBtn.setAttribute('aria-pressed', 'false');
    dinleBtn.textContent = 'Dinle';
  }

  function sesiBaslat() {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    sesiDurdur();
    if (!sesCtx) sesCtx = new Ctor();
    if (sesCtx.state === 'suspended') void sesCtx.resume();

    const sr = sesCtx.sampleRate;
    const tizCarpan = tizGirdi.checked ? 8 : 1;
    const nyquistSinir = sr * 0.42;
    const { tauBas, tauSon, sure, hSon } = pencere;
    const invHSon = hSon > 0 ? 1 / hSon : 1;
    // yavaş çekimde ses de uzar; faz aynı katla büyütüldüğü için tizlik değişmez
    const kat = yavasKat();
    const basT = oynatBasi();
    const nOrnek = Math.max(128, Math.ceil((sure - basT) * kat * sr));
    const buf = sesCtx.createBuffer(1, nOrnek, sr);
    const kanal = buf.getChannelData(0);
    const solma = Math.min(Math.floor(sr * 0.015), Math.floor(nOrnek * 0.15));

    for (let i = 0; i < nOrnek; i++) {
      const t = basT + i / sr / kat;
      const tau = Math.max(tauSon, tauBas - t);
      const f = frekans(m1, m2, tau);
      const fSes = f * tizCarpan;
      // Nyquist yaklaşımında örtüşmeyi önle (hafif çift + 8× tiz ucu)
      const tizKoruma =
        fSes > nyquistSinir ? Math.max(0, 1 - (fSes - nyquistSinir) / (sr * 0.06)) : 1;
      const amp = Math.min(1, genlik(m1, m2, f, uzaklikMpc) * invHSon);
      const ph = (faz(m1, m2, tau) - phiSon) * tizCarpan * kat;
      let zarf = 1;
      if (i < solma) zarf = 0.5 - 0.5 * Math.cos((Math.PI * i) / solma);
      else if (i > nOrnek - solma) zarf = 0.5 - 0.5 * Math.cos((Math.PI * (nOrnek - i)) / solma);
      kanal[i] = amp * Math.cos(ph) * zarf * tizKoruma;
    }

    const kaynak = sesCtx.createBufferSource();
    kaynak.buffer = buf;
    const kazanc = sesCtx.createGain();
    kazanc.gain.value = 0.22;
    kaynak.connect(kazanc);
    kazanc.connect(sesCtx.destination);

    sesKaynak = kaynak;
    sesKazanc = kazanc;
    sesCaliyor = true;
    sesBasT = basT;
    sesKat = kat;
    tGecen = basT;
    sesBasZamani = sesCtx.currentTime;
    sesKis(0.15);

    dinleBtn.setAttribute('aria-pressed', 'true');
    dinleBtn.textContent = 'Sesi durdur';

    kaynak.onended = () => {
      if (sesKaynak === kaynak) {
        sesiDurdur();
        tGecen = pencere.sure;
        dongu.durdur();
        ciz();
      }
    };
    kaynak.start();

    if (document.documentElement.dataset.anim !== 'kapali') {
      dongu.baslat();
    }
  }

  function ciktiGuncelle() {
    m1Cikti.textContent = `${trSayi(m1, 1)} M☉`;
    m2Cikti.textContent = `${trSayi(m2, 1)} M☉`;
    dCikti.textContent = `${Math.round(uzaklikMpc)} Mpc`;
    mcEl.textContent = `${trSayi(civiltiKutlesi(m1, m2), 2)} M☉`;
    const k = yavasKat();
    const sureYazi = pencere.sure >= 4.99 ? 'eğride son 5 saniye' : `eğride ${trSayi(pencere.sure, 2)} saniye`;
    hizEl.textContent = `${k > 1 ? `${k} kat yavaş` : 'gerçek hız'}, ${sureYazi}`;
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    adim: (dt) => {
      if (document.documentElement.dataset.anim === 'kapali') {
        dongu.durdur();
        return;
      }
      if (sesCaliyor && sesCtx) {
        tGecen = Math.min(pencere.sure, sesBasT + (sesCtx.currentTime - sesBasZamani) / sesKat);
      } else {
        tGecen += dt / yavasKat();
        if (tGecen >= pencere.sure) {
          tGecen = pencere.sure;
          dongu.durdur();
        }
      }
      ciz();
    },
    degisince: (oynuyor) => {
      oynatBtn.setAttribute('aria-pressed', String(oynuyor));
      oynatBtn.textContent = oynuyor ? 'Dur' : 'Oynat';
    },
  });

  function sahneCiz(tau: number, f: number, hSimdi: number) {
    const [w, h] = tuvalHazirla(sahneTuval, sCtx);
    if (w < 60 || h < 60) return;
    const r = palet;

    const solW = w * 0.44;
    const sagW = w - solW;
    const cx1 = solW * 0.5;
    const cy = h * 0.52;
    const cx2 = solW + sagW * 0.5;
    const yari1 = Math.max(30, Math.min(solW * 0.41, h * 0.36));
    const yari2 = Math.max(36, Math.min(sagW * 0.43, h * 0.38));

    const phi = faz(m1, m2, tau) - phiSon;
    const yorungeAci = phi * 0.5;
    const rSimdi = yorungeAraligi(m1, m2, f);
    const M = m1 + m2;

    sCtx.save();
    sCtx.font = YAZI;

    sCtx.strokeStyle = r.cizgi;
    sCtx.globalAlpha = 0.5;
    sCtx.lineWidth = 1;
    sCtx.beginPath();
    sCtx.moveTo(Math.round(solW) + 0.5, 12);
    sCtx.lineTo(Math.round(solW) + 0.5, h - 12);
    sCtx.stroke();
    sCtx.globalAlpha = 1;

    // SOL: YÖRÜNGE
    const olcek = yari1 / Math.max(rBas, rSon * 1.1);
    const pxR = Math.max(10, rSimdi * olcek);
    const pxIsco = Math.max(6, rSon * olcek);

    sCtx.strokeStyle = r.sicak || r.vurgu;
    sCtx.globalAlpha = 0.5;
    sCtx.setLineDash(KESIK_ISCO);
    sCtx.lineWidth = 1.2;
    sCtx.beginPath();
    // her cismin hesabın bittiği andaki çemberi (aralık r, cisimler ortak merkezden r·m/M uzakta)
    sCtx.arc(cx1, cy, pxIsco * (m2 / M), 0, Math.PI * 2);
    sCtx.moveTo(cx1 + pxIsco * (m1 / M), cy);
    sCtx.arc(cx1, cy, pxIsco * (m1 / M), 0, Math.PI * 2);
    sCtx.stroke();
    sCtx.setLineDash(KESIK_YOK);
    sCtx.globalAlpha = 1;

    const r1Px = pxR * (m2 / M);
    const r2Px = pxR * (m1 / M);
    sCtx.strokeStyle = r.cizgi;
    sCtx.globalAlpha = 0.45;
    sCtx.beginPath();
    sCtx.arc(cx1, cy, r1Px, 0, Math.PI * 2);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.arc(cx1, cy, r2Px, 0, Math.PI * 2);
    sCtx.stroke();
    sCtx.globalAlpha = 1;

    sCtx.strokeStyle = r.soluk;
    sCtx.beginPath();
    sCtx.moveTo(cx1 - 4, cy);
    sCtx.lineTo(cx1 + 4, cy);
    sCtx.moveTo(cx1, cy - 4);
    sCtx.lineTo(cx1, cy + 4);
    sCtx.stroke();

    const ca = Math.cos(yorungeAci);
    const sa = Math.sin(yorungeAci);
    const x1 = cx1 + r1Px * ca;
    const y1 = cy + r1Px * sa;
    const x2 = cx1 - r2Px * ca;
    const y2 = cy - r2Px * sa;

    const cap1 = Math.max(4.5, Math.min(14, Math.max(rs1 * olcek, 3.2 + Math.cbrt(m1) * 1.9)));
    const cap2 = Math.max(4.5, Math.min(14, Math.max(rs2 * olcek, 3.2 + Math.cbrt(m2) * 1.9)));

    sCtx.fillStyle = r.vurgu;
    sCtx.beginPath();
    sCtx.arc(x1, y1, cap1, 0, Math.PI * 2);
    sCtx.fill();

    sCtx.fillStyle = r.sicak || r.vurgu2 || r.metin;
    sCtx.beginPath();
    sCtx.arc(x2, y2, cap2, 0, Math.PI * 2);
    sCtx.fill();

    sCtx.fillStyle = r.soluk;
    sCtx.textAlign = 'left';
    sCtx.textBaseline = 'top';
    sCtx.fillText(solW < 235 ? 'Yörünge' : 'Yörünge · kesikli: hesabın bittiği yer', 10, 8);
    sCtx.textBaseline = 'bottom';
    sCtx.fillText(`r = ${trSayi(rSimdi / 1000, 0)} km`, 10, h - 8);

    // SAĞ: İKİ KOLLU SARMAL IZGARA
    const gAmp = 0.045; // daha büyüğünde ızgara kendi üstüne katlanıyor
    const anlikOran = pencere.hSon > 0 ? Math.min(1, hSimdi / pencere.hSon) : 0;
    const buyutme = pencere.hSon > 0 ? gAmp / pencere.hSon : 0;
    const fOran = Math.max(0.25, f / Math.max(1, pencere.fSon));
    const kDalga = 4.2 + 8.5 * Math.pow(fOran, 0.7);
  
    for (let j = 0; j < IZGARA_N; j++) {
      const ny = -1 + (2 * j) / (IZGARA_N - 1);
      for (let i = 0; i < IZGARA_N; i++) {
        const nx = -1 + (2 * i) / (IZGARA_N - 1);
        const rho = Math.hypot(nx, ny);
        let dx = 0;
        let dy = 0;
        if (rho > 0.06) {
          const theta = Math.atan2(ny, nx);
          const dalgaFaz = 2 * theta - phi + kDalga * rho;
          const zayiflama = (1 - Math.exp(-rho * rho * 14)) / (0.35 + rho);
          const s = gAmp * anlikOran * zayiflama;
          const c2 = Math.cos(dalgaFaz);
          const s2 = Math.sin(dalgaFaz);
          const ux = nx / rho;
          const uy = ny / rho;
          dx = s * (c2 * ux - s2 * uy) * yari2;
          dy = s * (c2 * uy + s2 * ux) * yari2;
        }
        const idx = j * IZGARA_N + i;
        izgaraX[idx] = cx2 + nx * yari2 + dx;
        izgaraY[idx] = cy + ny * yari2 + dy;
      }
    }

    sCtx.strokeStyle = r.vurgu;
    sCtx.globalAlpha = 0.55;
    sCtx.lineWidth = 1.1;
    sCtx.beginPath();
    for (let j = 0; j < IZGARA_N; j++) {
      for (let i = 0; i < IZGARA_N; i++) {
        const idx = j * IZGARA_N + i;
        if (i === 0) sCtx.moveTo(izgaraX[idx], izgaraY[idx]);
        else sCtx.lineTo(izgaraX[idx], izgaraY[idx]);
      }
    }
    for (let i = 0; i < IZGARA_N; i++) {
      for (let j = 0; j < IZGARA_N; j++) {
        const idx = j * IZGARA_N + i;
        if (j === 0) sCtx.moveTo(izgaraX[idx], izgaraY[idx]);
        else sCtx.lineTo(izgaraX[idx], izgaraY[idx]);
      }
    }
    sCtx.stroke();
    sCtx.globalAlpha = 1;

    const miniR = 4;
    sCtx.fillStyle = r.metin;
    sCtx.beginPath();
    sCtx.arc(cx2 + miniR * ca, cy + miniR * sa, 2.5, 0, Math.PI * 2);
    sCtx.arc(cx2 - miniR * ca, cy - miniR * sa, 2.5, 0, Math.PI * 2);
    sCtx.fill();

    sCtx.fillStyle = r.soluk;
    sCtx.textAlign = 'left';
    sCtx.textBaseline = 'top';
    sCtx.fillText(sagW < 260 ? '2 kollu dalga' : 'Uzay-zaman · 2 kollu sarmal', solW + 10, 8);
    sCtx.textBaseline = 'bottom';
    sCtx.fillText(`Büyütme: ${trBilimsel(buyutme)}×`, solW + 10, h - 8);

    sCtx.restore();
  }

  function dalgaCiz(f: number) {
    const [w, h] = tuvalHazirla(dalgaTuval, dCtx);
    if (w < 60 || h < 50) return;
    const r = palet;

    gSol = 46;
    gSag = Math.max(gSol + 40, w - 16);
    const ust = 26;
    const alt = h - 24;
    const ortaY = 0.5 * (ust + alt);
    const yariH = (alt - ust) * 0.44;
    const alanW = gSag - gSol;

    dCtx.save();
    dCtx.font = YAZI;

    dCtx.strokeStyle = r.cizgi;
    dCtx.lineWidth = 1;
    dCtx.beginPath();
    dCtx.moveTo(gSol, Math.round(ortaY) + 0.5);
    dCtx.lineTo(gSag, Math.round(ortaY) + 0.5);
    dCtx.stroke();

    // Salınımlar pikselden sıksa tek tek çizilemez (sahte desen çıkar): yalnız zarfı doldur
    if (yogunDalga) {
      dCtx.beginPath();
      for (let i = 0; i < DALGA_N; i++) {
        const px = gSol + (i / (DALGA_N - 1)) * alanW;
        const py = ortaY - dalgaZarf[i] * yariH;
        if (i === 0) dCtx.moveTo(px, py);
        else dCtx.lineTo(px, py);
      }
      for (let i = DALGA_N - 1; i >= 0; i--) {
        const px = gSol + (i / (DALGA_N - 1)) * alanW;
        dCtx.lineTo(px, ortaY + dalgaZarf[i] * yariH);
      }
      dCtx.closePath();
      dCtx.fillStyle = r.vurgu;
      dCtx.globalAlpha = 0.6;
      dCtx.fill();
      dCtx.globalAlpha = 1;
    }

    dCtx.strokeStyle = r.vurgu;
    dCtx.lineWidth = 1.5;
    dCtx.beginPath();
    for (let i = 0; i < DALGA_N; i++) {
      const px = gSol + (i / (DALGA_N - 1)) * alanW;
      const py = ortaY - dalgaH[i] * yariH;
      if (i === 0) dCtx.moveTo(px, py);
      else dCtx.lineTo(px, py);
    }
    if (!yogunDalga) dCtx.stroke();

    const oran = Math.max(0, Math.min(1, tGecen / pencere.sure));
    const ix = Math.round(gSol + oran * alanW) + 0.5;
    dCtx.strokeStyle = r.sicak || r.metin;
    dCtx.lineWidth = 2;
    dCtx.beginPath();
    dCtx.moveTo(ix, ust);
    dCtx.lineTo(ix, alt);
    dCtx.stroke();

    dCtx.fillStyle = r.soluk;
    dCtx.textAlign = 'left';
    dCtx.textBaseline = 'top';
    dCtx.fillText('h(t)', 10, 6);
    dCtx.fillStyle = r.metin;
    dCtx.textAlign = 'right';
    const fMetin =
      w < 340
        ? `f = ${trSayi(f, f < 100 ? 1 : 0)} Hz`
        : `f = ${trSayi(f, f < 100 ? 1 : 0)} Hz (son: ${trSayi(pencere.fSon, 0)} Hz)`;
    dCtx.fillText(fMetin, gSag, 6);

    dCtx.fillStyle = r.soluk;
    dCtx.textBaseline = 'top';
    dCtx.textAlign = 'left';
    dCtx.fillText(`−${trSayi(pencere.sure, 2)} s`, gSol, alt + 4);
    dCtx.textAlign = 'right';
    dCtx.fillText('r = 6GM/c²', gSag, alt + 4);

    dCtx.restore();
  }

  function ciz() {
    const tau = Math.max(pencere.tauSon, pencere.tauBas - tGecen);
    const f = frekans(m1, m2, tau);
    const hSimdi = genlik(m1, m2, f, uzaklikMpc);
    sahneCiz(tau, f, hSimdi);
    dalgaCiz(f);
    hEl.textContent = trBilimsel(hSimdi);
  }

  // Dalga grafiğinde sürükleyerek zamanda gezme
  function dalgaKonum(e: PointerEvent) {
    const rect = dalgaTuval.getBoundingClientRect();
    const px = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * dalgaTuval.clientWidth : 0;
    const oran = Math.max(0, Math.min(1, (px - gSol) / Math.max(1, gSag - gSol)));
    tGecen = oran * pencere.sure;
    ciz();
  }
  function dalgaDown(e: PointerEvent) {
    if (surukleId !== null) return;
    sesiDurdur();
    dongu.durdur();
    surukleId = e.pointerId;
    dalgaTuval.setPointerCapture(e.pointerId);
    dalgaKonum(e);
  }
  function dalgaMove(e: PointerEvent) {
    if (e.pointerId !== surukleId) return;
    dalgaKonum(e);
  }
  function dalgaUp(e: PointerEvent) {
    if (e.pointerId !== surukleId) return;
    surukleId = null;
    if (dalgaTuval.hasPointerCapture(e.pointerId)) dalgaTuval.releasePointerCapture(e.pointerId);
  }
  dalgaTuval.style.touchAction = 'none';
  dalgaTuval.addEventListener('pointerdown', dalgaDown);
  dalgaTuval.addEventListener('pointermove', dalgaMove);
  dalgaTuval.addEventListener('pointerup', dalgaUp);
  dalgaTuval.addEventListener('pointercancel', dalgaUp);

  function hazirSecimiTemizle() {
    for (let i = 0; i < hazirBtnler.length; i++) {
      hazirBtnler[i].setAttribute('aria-pressed', 'false');
    }
  }

  const parametreDegis = () => {
    sesiDurdur();
    m1 = sinirliSayi(m1Girdi.value, 1, 80, 36);
    m2 = sinirliSayi(m2Girdi.value, 1, 80, 29);
    uzaklikMpc = sinirliSayi(dGirdi.value, 10, 1000, 410);
    hazirSecimiTemizle();
    dalgayiHazirla();
    tGecen = oynatBasi();
    ciktiGuncelle();
    ciz();
  };

  m1Girdi.addEventListener('input', parametreDegis);
  m2Girdi.addEventListener('input', parametreDegis);
  dGirdi.addEventListener('input', parametreDegis);

  const oynatTikla = () => {
    if (document.documentElement.dataset.anim === 'kapali') return;
    if (dongu.oynuyor) {
      sesiDurdur();
      dongu.durdur();
    } else {
      if (tGecen >= pencere.sure - 1e-4) tGecen = oynatBasi();
      dongu.baslat();
    }
  };
  const dinleTikla = () => {
    if (sesCaliyor) {
      sesiDurdur();
      dongu.durdur();
    } else {
      sesiBaslat();
    }
  };

  const yavasDegis = () => {
    sesiDurdur();
    tGecen = oynatBasi();
    ciktiGuncelle();
    ciz();
  };
  yavasGirdi.addEventListener('change', yavasDegis);
  oynatBtn.addEventListener('click', oynatTikla);
  dinleBtn.addEventListener('click', dinleTikla);

  const hazirDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of hazirBtnler) {
    const fn = () => {
      sesiDurdur();
      const ad = btn.dataset.hazir;
      if (ad === 'bh') {
        m1 = 36;
        m2 = 29;
        uzaklikMpc = 410;
      } else {
        m1 = 1.4;
        m2 = 1.4;
        uzaklikMpc = 40;
      }
      m1Girdi.value = String(m1);
      m2Girdi.value = String(m2);
      dGirdi.value = String(uzaklikMpc);
      for (const b of hazirBtnler) b.setAttribute('aria-pressed', String(b === btn));
      dalgayiHazirla();
      tGecen = oynatBasi();
      ciktiGuncelle();
      ciz();
      if (document.documentElement.dataset.anim !== 'kapali') dongu.baslat();
    };
    btn.addEventListener('click', fn);
    hazirDinleyiciler.push([btn, fn]);
  }

  const paletGuncelle = () => {
    palet = renkler(kok);
    ciz();
  };
  const yenidenCiz = () => ciz();
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', paletGuncelle);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    sesiDurdur();
    if (sesCtx) {
      void sesCtx.close().catch(() => {});
      sesCtx = null;
    }
    dongu.durdur();
    dalgaTuval.removeEventListener('pointerdown', dalgaDown);
    dalgaTuval.removeEventListener('pointermove', dalgaMove);
    dalgaTuval.removeEventListener('pointerup', dalgaUp);
    dalgaTuval.removeEventListener('pointercancel', dalgaUp);
    m1Girdi.removeEventListener('input', parametreDegis);
    m2Girdi.removeEventListener('input', parametreDegis);
    dGirdi.removeEventListener('input', parametreDegis);
    yavasGirdi.removeEventListener('change', yavasDegis);
    oynatBtn.removeEventListener('click', oynatTikla);
    dinleBtn.removeEventListener('click', dinleTikla);
    for (const [b, fn] of hazirDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  dalgayiHazirla();
  ciktiGuncelle();
  ciz();
}
