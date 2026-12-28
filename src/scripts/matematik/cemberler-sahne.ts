// Çizen çemberler sahnesi: fareyle kapalı eğri çizme, dönen çemberler (episikller),
// "Yakından bak" uç nokta kamerası, logaritmik çember sayısı kaydırıcısı ve altta etkileşimli |c_n| spektrumu.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  alan,
  hazirSekil,
  katsayilar,
  yayOrnekle,
  type CemberTerim,
  type HazirSekilId,
  type Nokta2B,
} from './cemberler';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const ORNEK_N = 1024;
const M_MAKS = 200;
const SPEKTRUM_YARI = 16; // n = -16 .. +16 (toplam 33 sütun, ortada n = 0)
const EGRI_ADIM = 512; // seçili çemberlerin çizdiği tam kapalı eğri örneği

function trSayi(x: number, basamak = 3): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger);
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

/** Logaritmik kaydırıcı [0..1000] → çember sayısı [1..200]. */
function kaydiricidanM(v: number): number {
  const t = Math.max(0, Math.min(1, v / 1000));
  return Math.max(1, Math.min(M_MAKS, Math.round(Math.pow(M_MAKS, t))));
}

function mdenKaydirici(m: number): number {
  const mc = Math.max(1, Math.min(M_MAKS, m));
  return Math.round((Math.log(mc) / Math.log(M_MAKS)) * 1000);
}

export function kur(kok: HTMLElement): void {
  const sahneTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="sahne"]')!;
  const sCtx = sahneTuval.getContext('2d')!;
  const spekTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="spektrum"]')!;
  const pCtx = spekTuval.getContext('2d')!;

  const hazirBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hazir]')];
  const oynaBtn = kok.querySelector<HTMLButtonElement>('[data-is="oyna"]')!;
  const yakinBtn = kok.querySelector<HTMLButtonElement>('[data-is="yakin"]')!;
  const sifirlaBtn = kok.querySelector<HTMLButtonElement>('[data-is="sifirla"]')!;

  const mGirdi = kok.querySelector<HTMLInputElement>('[data-g="M"]')!;
  const mCikti = kok.querySelector<HTMLOutputElement>('[data-o="M"]')!;
  const sureGirdi = kok.querySelector<HTMLInputElement>('[data-g="sure"]')!;
  const sureCikti = kok.querySelector<HTMLOutputElement>('[data-o="sure"]')!;
  const hataEl = kok.querySelector<HTMLElement>('[data-s="hata"]')!;
  const alanEl = kok.querySelector<HTMLElement>('[data-s="alan"]')!;

  let palet: Renkler = renkler(kok);
  let cemberSayisi = 25;
  let turSuresi = sinirliSayi(sureGirdi.value, 2, 24, 9);
  let yakinMod = false;
  let fazT = 0; // [0, 1)

  // Mevcut şekil ve Fourier katsayıları
  let orijinalRe: Float64Array = new Float64Array(ORNEK_N);
  let orijinalIm: Float64Array = new Float64Array(ORNEK_N);
  let terimler: CemberTerim[] = [];
  const frekansHarita = new Map<number, CemberTerim>();
  const siraHarita = new Map<number, number>();
  const origReHarita = new Map<number, number>();
  const origImHarita = new Map<number, number>();
  const kapaliFrekans = new Set<number>();
  // Kullanıcı spektrumdan el ile değiştirdiyse ya da açtıysa o frekansı da aktif say
  const elIleAcik = new Set<number>();
  const aktifTerimler: CemberTerim[] = [];

  // Önceden ayrılmış yeniden çizim tamponları (kare başına ayırma yok)
  const egriX = new Float32Array(EGRI_ADIM + 1);
  const egriY = new Float32Array(EGRI_ADIM + 1);
  let spektrumOlcek = 1;

  // Serbest çizim durumu
  let ciziyor = false;
  const cizimNoktalari: Nokta2B[] = [];
  let sahneMerkezX = 200;
  let sahneMerkezY = 200;
  let sahneOlcek = 120;

  function etkinMi(terim: CemberTerim, sira: number): boolean {
    if (kapaliFrekans.has(terim.n)) return false;
    return sira < cemberSayisi || elIleAcik.has(terim.n);
  }

  function kapaliEgriyiGuncelle() {
    aktifTerimler.length = 0;
    let kareHata = 0;
    for (let i = 0; i < terimler.length; i++) {
      const tr = terimler[i];
      const oRe = origReHarita.get(tr.n) ?? tr.re;
      const oIm = origImHarita.get(tr.n) ?? tr.im;
      if (etkinMi(tr, i)) {
        aktifTerimler.push(tr);
        const dr = tr.re - oRe;
        const di = tr.im - oIm;
        kareHata += dr * dr + di * di;
      } else {
        kareHata += oRe * oRe + oIm * oIm;
      }
    }

    const A = aktifTerimler.length;
    for (let k = 0; k <= EGRI_ADIM; k++) {
      const ikiPiT = (2 * Math.PI * k) / EGRI_ADIM;
      let x = 0;
      let y = 0;
      for (let i = 0; i < A; i++) {
        const tr = aktifTerimler[i];
        const aci = ikiPiT * tr.n;
        const cs = Math.cos(aci);
        const sn = Math.sin(aci);
        x += tr.re * cs - tr.im * sn;
        y += tr.re * sn + tr.im * cs;
      }
      egriX[k] = x;
      egriY[k] = y;
    }

    const rms = Math.sqrt(Math.max(0, kareHata));
    const a = alan(aktifTerimler);
    hataEl.textContent = trSayi(rms, 4);
    alanEl.textContent = trSayi(Math.abs(a), 2);
  }

  function katsayiHaritalariniKur() {
    frekansHarita.clear();
    siraHarita.clear();
    origReHarita.clear();
    origImHarita.clear();
    let maksG = 0.05;
    for (let i = 0; i < terimler.length; i++) {
      const tr = terimler[i];
      frekansHarita.set(tr.n, tr);
      siraHarita.set(tr.n, i);
      origReHarita.set(tr.n, tr.re);
      origImHarita.set(tr.n, tr.im);
      if (tr.n !== 0 && Math.abs(tr.n) <= SPEKTRUM_YARI && tr.genlik > maksG) {
        maksG = tr.genlik;
      }
    }
    spektrumOlcek = maksG * 1.15;
  }

  function sekilYukle(noktalar: readonly Nokta2B[]) {
    const { re, im } = yayOrnekle(noktalar, ORNEK_N);
    orijinalRe = re;
    orijinalIm = im;
    terimler = katsayilar(re, im);
    katsayiHaritalariniKur();
    kapaliFrekans.clear();
    elIleAcik.clear();
    fazT = 0;
    kapaliEgriyiGuncelle();
    hepsiniCiz();
  }

  function hazirSec(id: HazirSekilId) {
    for (const b of hazirBtnler) b.setAttribute('aria-pressed', String(b.dataset.hazir === id));
    sekilYukle(hazirSekil(id));
  }

  // ================================================================ SAHNE ÇİZİMİ
  function sahneCiz() {
    const [w, h] = tuvalHazirla(sahneTuval, sCtx);
    if (w < 80 || h < 80) return;

    sahneMerkezX = w * 0.5;
    sahneMerkezY = h * 0.52;
    sahneOlcek = Math.min(w, h - 28) * 0.36;

    // 1) Anlık uç noktayı hesapla (yalnız aktif terimler üzerinden)
    let tipX = 0;
    let tipY = 0;
    const ikiPiT = 2 * Math.PI * fazT;
    const A = aktifTerimler.length;
    for (let i = 0; i < A; i++) {
      const tr = aktifTerimler[i];
      const aci = ikiPiT * tr.n;
      tipX += tr.re * Math.cos(aci) - tr.im * Math.sin(aci);
      tipY += tr.re * Math.sin(aci) + tr.im * Math.cos(aci);
    }

    const zoom = yakinMod && !ciziyor ? 4.8 : 1;
    const camX = yakinMod && !ciziyor ? tipX : 0;
    const camY = yakinMod && !ciziyor ? tipY : 0;
    const olcek = sahneOlcek * zoom;

    const toPx = (wx: number) => sahneMerkezX + (wx - camX) * olcek;
    const toPy = (wy: number) => sahneMerkezY - (wy - camY) * olcek;

    sCtx.save();

    // Soluk eksen çaprazı
    sCtx.strokeStyle = palet.cizgi;
    sCtx.globalAlpha = 0.35;
    sCtx.lineWidth = 1;
    sCtx.beginPath();
    sCtx.moveTo(0, Math.round(toPy(0)) + 0.5);
    sCtx.lineTo(w, Math.round(toPy(0)) + 0.5);
    sCtx.moveTo(Math.round(toPx(0)) + 0.5, 0);
    sCtx.lineTo(Math.round(toPx(0)) + 0.5, h);
    sCtx.stroke();
    sCtx.globalAlpha = 1;

    if (ciziyor) {
      // Kullanıcı şu an fareyle çiziyor
      if (cizimNoktalari.length > 1) {
        sCtx.strokeStyle = palet.vurgu || '#66d9ef';
        sCtx.lineWidth = 2.4;
        sCtx.beginPath();
        for (let i = 0; i < cizimNoktalari.length; i++) {
          const px = toPx(cizimNoktalari[i].x);
          const py = toPy(cizimNoktalari[i].y);
          if (i === 0) sCtx.moveTo(px, py);
          else sCtx.lineTo(px, py);
        }
        sCtx.stroke();
      }
    } else {
      // 2) Orijinal şekil (soluk)
      sCtx.strokeStyle = palet.soluk;
      sCtx.globalAlpha = 0.38;
      sCtx.lineWidth = 1.6;
      sCtx.beginPath();
      for (let k = 0; k < ORNEK_N; k += 2) {
        const px = toPx(orijinalRe[k]);
        const py = toPy(orijinalIm[k]);
        if (k === 0) sCtx.moveTo(px, py);
        else sCtx.lineTo(px, py);
      }
      sCtx.closePath();
      sCtx.stroke();
      sCtx.globalAlpha = 1;

      // 3) Çemberlerin tam kapalı eğrisi (parlak) ve t'ye kadar olan canlı iz
      sCtx.strokeStyle = palet.vurgu2 || '#8fa8ff';
      sCtx.globalAlpha = 0.32;
      sCtx.lineWidth = 1.4;
      sCtx.beginPath();
      for (let k = 0; k <= EGRI_ADIM; k++) {
        const px = toPx(egriX[k]);
        const py = toPy(egriY[k]);
        if (k === 0) sCtx.moveTo(px, py);
        else sCtx.lineTo(px, py);
      }
      sCtx.stroke();
      sCtx.globalAlpha = 1;

      const bitisK = Math.max(1, Math.min(EGRI_ADIM, Math.floor(fazT * EGRI_ADIM)));
      sCtx.strokeStyle = palet.vurgu || '#66d9ef';
      sCtx.lineWidth = 2.6;
      sCtx.beginPath();
      for (let k = 0; k <= bitisK; k++) {
        const px = toPx(egriX[k]);
        const py = toPy(egriY[k]);
        if (k === 0) sCtx.moveTo(px, py);
        else sCtx.lineTo(px, py);
      }
      sCtx.lineTo(toPx(tipX), toPy(tipY));
      sCtx.stroke();

      // 4) Dönen çemberler ve kolları
      let cx = 0;
      let cy = 0;
      for (let i = 0; i < A; i++) {
        const tr = aktifTerimler[i];
        const aci = ikiPiT * tr.n;
        const dx = tr.re * Math.cos(aci) - tr.im * Math.sin(aci);
        const dy = tr.re * Math.sin(aci) + tr.im * Math.cos(aci);
        const nx = cx + dx;
        const ny = cy + dy;

        if (tr.n !== 0) {
          const rPx = tr.genlik * olcek;
          if (rPx >= 1.2) {
            const cpx = toPx(cx);
            const cpy = toPy(cy);
            // Çember
            sCtx.strokeStyle = 'rgba(180, 210, 250, 0.28)';
            sCtx.lineWidth = 1;
            sCtx.beginPath();
            sCtx.arc(cpx, cpy, rPx, 0, Math.PI * 2);
            sCtx.stroke();
            // Kol (vektör)
            sCtx.strokeStyle = palet.metin;
            sCtx.globalAlpha = 0.72;
            sCtx.lineWidth = 1.25;
            sCtx.beginPath();
            sCtx.moveTo(cpx, cpy);
            sCtx.lineTo(toPx(nx), toPy(ny));
            sCtx.stroke();
            sCtx.globalAlpha = 1;
          }
        }
        cx = nx;
        cy = ny;
      }

      // Uç nokta
      sCtx.fillStyle = palet.sicak || '#ffb86c';
      sCtx.beginPath();
      sCtx.arc(toPx(tipX), toPy(tipY), 4.5, 0, Math.PI * 2);
      sCtx.fill();
    }

    // Üst bilgi (14 px)
    sCtx.font = YAZI;
    sCtx.textBaseline = 'top';
    sCtx.fillStyle = palet.soluk;
    sCtx.textAlign = 'left';
    sCtx.fillText(ciziyor ? 'Çiziliyor — bırakınca kapanır' : yakinMod ? 'Yakın bakış (4,8×)' : 'Tuvalde fareyle kendi şeklini çiz', 10, 6);
    sCtx.restore();
  }

  // ================================================================ SPEKTRUM ÇİZİMİ
  // Sütun yerleşimi (fare etkileşimi için saklanır)
  let spSol = 14;
  let spGen = 300;
  let spUst = 28;
  let spAlt = 110;
  const SUTUN_SAY = 2 * SPEKTRUM_YARI + 1; // 33

  function spekCiz() {
    const [w, h] = tuvalHazirla(spekTuval, pCtx);
    if (w < 120 || h < 80) return;

    spSol = 14;
    spGen = w - 28;
    spUst = 28;
    spAlt = h - 26;
    const alanYuk = Math.max(24, spAlt - spUst);
    const adim = spGen / SUTUN_SAY;
    const barGen = Math.max(4, adim * 0.66);

    pCtx.save();
    pCtx.font = YAZI;

    // Taban çizgisi
    pCtx.strokeStyle = palet.cizgi;
    pCtx.lineWidth = 1;
    pCtx.beginPath();
    pCtx.moveTo(spSol, Math.round(spAlt) + 0.5);
    pCtx.lineTo(spSol + spGen, Math.round(spAlt) + 0.5);
    pCtx.stroke();

    // n = 0 dikey ayracı
    const sifirCx = spSol + (SPEKTRUM_YARI + 0.5) * adim;
    pCtx.strokeStyle = palet.soluk;
    pCtx.globalAlpha = 0.45;
    pCtx.beginPath();
    pCtx.moveTo(Math.round(sifirCx) + 0.5, spUst - 2);
    pCtx.lineTo(Math.round(sifirCx) + 0.5, spAlt);
    pCtx.stroke();
    pCtx.globalAlpha = 1;

    for (let k = 0; k < SUTUN_SAY; k++) {
      const n = k - SPEKTRUM_YARI;
      const tr = frekansHarita.get(n);
      if (!tr) continue;
      const sira = siraHarita.get(n) ?? terimler.length;
      const acik = etkinMi(tr, sira);
      const cx = spSol + (k + 0.5) * adim;
      const oran = Math.min(1, tr.genlik / spektrumOlcek);
      const barYuk = oran * (alanYuk - 8);
      const yTop = spAlt - barYuk;

      // Sütun gövdesi (saat yönü -, saat yönünün tersi +, merkez 0)
      if (!acik) {
        pCtx.fillStyle = 'rgba(130, 145, 168, 0.25)';
      } else if (n === 0) {
        pCtx.fillStyle = palet.soluk;
      } else if (n > 0) {
        pCtx.fillStyle = palet.vurgu || '#66d9ef';
      } else {
        pCtx.fillStyle = palet.sicak || '#ffb86c';
      }
      pCtx.fillRect(cx - barGen * 0.5, yTop, barGen, Math.max(2, barYuk));

      // Sütun başındaki sürüklenebilir kol (genlik ve faz tutamacı)
      const rKol = Math.min(6, Math.max(3.5, adim * 0.28));
      pCtx.strokeStyle = acik ? palet.metin : palet.soluk;
      pCtx.lineWidth = 1.4;
      pCtx.beginPath();
      pCtx.arc(cx, yTop, rKol, 0, Math.PI * 2);
      pCtx.stroke();
      // Faz yönü oku
      pCtx.beginPath();
      pCtx.moveTo(cx, yTop);
      pCtx.lineTo(cx + Math.cos(tr.faz) * (rKol + 3), yTop - Math.sin(tr.faz) * (rKol + 3));
      pCtx.stroke();

      // Alt n etiketi (sıkışmasın: 4'lü adımlarla)
      if (n === 0 || (Math.abs(n) % 4 === 0 && (w >= 460 || Math.abs(n) % 8 === 0))) {
        pCtx.fillStyle = n === 0 ? palet.metin : palet.soluk;
        pCtx.textAlign = 'center';
        pCtx.textBaseline = 'top';
        pCtx.fillText(n < 0 ? `−${-n}` : n > 0 ? `+${n}` : '0', cx, spAlt + 5);
      }
    }

    // Üst açıklamalar (14 px)
    pCtx.textBaseline = 'top';
    pCtx.fillStyle = palet.sicak || '#ffb86c';
    pCtx.textAlign = 'left';
    pCtx.fillText(w >= 480 ? '← Saat yönü (−n)' : '← −n', spSol, 5);
    pCtx.fillStyle = palet.vurgu || '#66d9ef';
    pCtx.textAlign = 'right';
    pCtx.fillText(w >= 480 ? 'Saat yönünün tersi (+n) →' : '+n →', spSol + spGen, 5);
    if (w >= 620) {
      pCtx.fillStyle = palet.soluk;
      pCtx.textAlign = 'center';
      pCtx.fillText('Tıkla: aç/kapa · Kolu sürükle: boy ve açı', w * 0.5, 5);
    }

    pCtx.restore();
  }

  function hepsiniCiz() {
    sahneCiz();
    spekCiz();
  }

  // ================================================================ DÖNGÜ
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
      if (ciziyor) return;
      fazT = (fazT + gecen / turSuresi) % 1;
      sahneCiz();
    },
  });

  // ================================================================ SAHNEDE ÇİZME
  let sahnePointerId: number | null = null;
  function sahneDunyaNokta(e: PointerEvent): Nokta2B {
    const rect = sahneTuval.getBoundingClientRect();
    const px = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * sahneTuval.clientWidth : 0;
    const py = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * sahneTuval.clientHeight : 0;
    return {
      x: (px - sahneMerkezX) / Math.max(1, sahneOlcek),
      y: (sahneMerkezY - py) / Math.max(1, sahneOlcek),
    };
  }

  const sahneDown = (e: PointerEvent) => {
    if (sahnePointerId !== null) return;
    sahnePointerId = e.pointerId;
    sahneTuval.setPointerCapture(e.pointerId);
    ciziyor = true;
    cizimNoktalari.length = 0;
    cizimNoktalari.push(sahneDunyaNokta(e));
    for (const b of hazirBtnler) b.setAttribute('aria-pressed', 'false');
    sahneCiz();
  };
  const sahneMove = (e: PointerEvent) => {
    if (e.pointerId !== sahnePointerId || !ciziyor) return;
    const p = sahneDunyaNokta(e);
    const son = cizimNoktalari[cizimNoktalari.length - 1];
    if (!son || Math.hypot(p.x - son.x, p.y - son.y) > 0.018) {
      cizimNoktalari.push(p);
      sahneCiz();
    }
  };
  const sahneUp = (e: PointerEvent) => {
    if (e.pointerId !== sahnePointerId) return;
    sahnePointerId = null;
    if (sahneTuval.hasPointerCapture(e.pointerId)) sahneTuval.releasePointerCapture(e.pointerId);
    ciziyor = false;
    if (cizimNoktalari.length >= 4) {
      sekilYukle(cizimNoktalari);
      if (document.documentElement.dataset.anim !== 'kapali') dongu.baslat();
    } else {
      sahneCiz();
    }
  };

  // ================================================================ SPEKTRUM ETKİLEŞİMİ
  let spekPointerId: number | null = null;
  let spekHedefN = 0;
  let spekBasX = 0;
  let spekBasY = 0;
  let spekBasFaz = 0;
  let spekSuruklendi = false;

  function spekKoord(e: PointerEvent) {
    const rect = spekTuval.getBoundingClientRect();
    const px = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * spekTuval.clientWidth : 0;
    const py = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * spekTuval.clientHeight : 0;
    const k = Math.max(0, Math.min(SUTUN_SAY - 1, Math.floor(((px - spSol) / Math.max(1, spGen)) * SUTUN_SAY)));
    return { px, py, n: k - SPEKTRUM_YARI };
  }

  const spekDown = (e: PointerEvent) => {
    if (spekPointerId !== null) return;
    const { px, py, n } = spekKoord(e);
    const tr = frekansHarita.get(n);
    if (!tr) return;
    spekPointerId = e.pointerId;
    spekTuval.setPointerCapture(e.pointerId);
    spekHedefN = n;
    spekBasX = px;
    spekBasY = py;
    spekBasFaz = tr.faz;
    spekSuruklendi = false;
  };

  const spekMove = (e: PointerEvent) => {
    if (e.pointerId !== spekPointerId) return;
    const { px, py } = spekKoord(e);
    if (!spekSuruklendi && Math.hypot(px - spekBasX, py - spekBasY) < 5) return;
    spekSuruklendi = true;

    const tr = frekansHarita.get(spekHedefN);
    if (!tr) return;
    // Düşey konum → |c_n| boyu, yatay hareket → açı (arg c_n)
    const alanYuk = Math.max(24, spAlt - spUst - 8);
    const oran = Math.max(0, Math.min(1.25, (spAlt - py) / alanYuk));
    const yeniGenlik = oran * spektrumOlcek;
    const yeniFaz = spekBasFaz + ((px - spekBasX) / 48) * Math.PI;
    tr.genlik = yeniGenlik;
    tr.faz = yeniFaz;
    tr.re = yeniGenlik * Math.cos(yeniFaz);
    tr.im = yeniGenlik * Math.sin(yeniFaz);
    kapaliFrekans.delete(spekHedefN);
    elIleAcik.add(spekHedefN);

    kapaliEgriyiGuncelle();
    hepsiniCiz();
  };

  const spekUp = (e: PointerEvent) => {
    if (e.pointerId !== spekPointerId) return;
    spekPointerId = null;
    if (spekTuval.hasPointerCapture(e.pointerId)) spekTuval.releasePointerCapture(e.pointerId);
    if (!spekSuruklendi) {
      // Sütuna kısa tıklama: mevcut açık/kapalı durumunu tersine çevir
      const tr = frekansHarita.get(spekHedefN);
      const sira = siraHarita.get(spekHedefN) ?? terimler.length;
      if (tr && etkinMi(tr, sira)) {
        kapaliFrekans.add(spekHedefN);
        elIleAcik.delete(spekHedefN);
      } else {
        kapaliFrekans.delete(spekHedefN);
        elIleAcik.add(spekHedefN);
      }
      kapaliEgriyiGuncelle();
      hepsiniCiz();
    }
  };

  // ================================================================ DENETİMLER
  const mDegis = () => {
    cemberSayisi = kaydiricidanM(sinirliSayi(mGirdi.value, 0, 1000, 500));
    mCikti.textContent = String(cemberSayisi);
    kapaliEgriyiGuncelle();
    hepsiniCiz();
  };
  const sureDegis = () => {
    turSuresi = sinirliSayi(sureGirdi.value, 2, 24, 9);
    sureCikti.textContent = `${trSayi(turSuresi, 0)} s`;
  };
  const oynaTikla = () => {
    if (document.documentElement.dataset.anim === 'kapali') return;
    dongu.degistir();
  };
  const yakinTikla = () => {
    yakinMod = !yakinMod;
    yakinBtn.setAttribute('aria-pressed', String(yakinMod));
    sahneCiz();
  };
  const sifirlaTikla = () => {
    // Orijinal şekilden katsayıları yeniden hesapla (spektrum düzenlemelerini geri al)
    terimler = katsayilar(orijinalRe, orijinalIm);
    katsayiHaritalariniKur();
    kapaliFrekans.clear();
    elIleAcik.clear();
    fazT = 0;
    kapaliEgriyiGuncelle();
    hepsiniCiz();
  };

  sahneTuval.style.touchAction = 'none';
  spekTuval.style.touchAction = 'none';
  sahneTuval.addEventListener('pointerdown', sahneDown);
  sahneTuval.addEventListener('pointermove', sahneMove);
  sahneTuval.addEventListener('pointerup', sahneUp);
  sahneTuval.addEventListener('pointercancel', sahneUp);
  spekTuval.addEventListener('pointerdown', spekDown);
  spekTuval.addEventListener('pointermove', spekMove);
  spekTuval.addEventListener('pointerup', spekUp);
  spekTuval.addEventListener('pointercancel', spekUp);

  mGirdi.addEventListener('input', mDegis);
  sureGirdi.addEventListener('input', sureDegis);
  oynaBtn.addEventListener('click', oynaTikla);
  yakinBtn.addEventListener('click', yakinTikla);
  sifirlaBtn.addEventListener('click', sifirlaTikla);

  const hazirDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of hazirBtnler) {
    const fn = () => hazirSec(btn.dataset.hazir as HazirSekilId);
    btn.addEventListener('click', fn);
    hazirDinleyiciler.push([btn, fn]);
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
    sahneTuval.removeEventListener('pointerdown', sahneDown);
    sahneTuval.removeEventListener('pointermove', sahneMove);
    sahneTuval.removeEventListener('pointerup', sahneUp);
    sahneTuval.removeEventListener('pointercancel', sahneUp);
    spekTuval.removeEventListener('pointerdown', spekDown);
    spekTuval.removeEventListener('pointermove', spekMove);
    spekTuval.removeEventListener('pointerup', spekUp);
    spekTuval.removeEventListener('pointercancel', spekUp);
    mGirdi.removeEventListener('input', mDegis);
    sureGirdi.removeEventListener('input', sureDegis);
    oynaBtn.removeEventListener('click', oynaTikla);
    yakinBtn.removeEventListener('click', yakinTikla);
    sifirlaBtn.removeEventListener('click', sifirlaTikla);
    for (const [b, fn] of hazirDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  mGirdi.value = String(mdenKaydirici(cemberSayisi));
  mCikti.textContent = String(cemberSayisi);
  sureCikti.textContent = `${trSayi(turSuresi, 0)} s`;
  hazirSec('kare');
}
