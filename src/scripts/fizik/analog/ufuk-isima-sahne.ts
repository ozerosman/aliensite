// UFUKTAN ÇIKAN IŞIMA sahnesi (Aşama 2: sahne iskeleti):
// - Üst tuval: akış profili U(x) okları, ufuk çizgisi (x_h = 600), önceden Worker'da hesaplanmış
//   karelerden ileri/geri oynayan artı (+) ve eksi (−) normlu dalga zarfları
// - Alt sol tuval: uzay-zaman ışın çizimi (dağınımsız yığılma vs dağınımlı geri dönüş)
// - Alt sağ tuval: ölçülen |β|² karışma oranı noktaları, kullanıcının T tahmin eğrisi ve
//   isteğe bağlı açılan gerçek T = κ/(2π) eğrisi
// - Gerçek kara delik (1 M☉) ve su kanalı sıcaklık karşılaştırması
import { animAcik } from '../../ayarlar.js';
import { ayrilirkenYap } from '../../sayfa';
import { donguKur, renkler, tuvalHazirla, type Renkler } from '../../sim';
import {
  K_MAKS,
  VARSAYILAN_D,
  VARSAYILAN_XH,
  akisHizi,
  analogSicaklikK,
  isilBeklenti,
  karaDelikSicakligiK,
  uzayZamanIsini,
  type IsinNokta,
  type KareVerisi,
} from './ufuk-isima';
import type { IsciYanit } from './ufuk-isima-isci';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const YAZI_METIN = '14px "Inter Variable", system-ui, sans-serif';
const X_GOR_MIN = 220;
const X_GOR_MAKS = 1280;

export function trSayi(x: number, bas = 3): string {
  const s = x.toFixed(bas).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

export function trBilimsel(x: number): string {
  if (!(x > 0)) return '0';
  const us = Math.floor(Math.log10(x));
  const kats = x / Math.pow(10, us);
  return `${trSayi(kats, 2)} × 10^(${us})`;
}

export interface OlcumNokta {
  omega0: number;
  betaKare: number;
  korunumOrani: number;
}

export function kur(kok: HTMLElement): void {
  const dalgaTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="dalga"]')!;
  const dCtx = dalgaTuval.getContext('2d')!;
  const isinTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="isin"]')!;
  const iCtx = isinTuval.getContext('2d')!;
  const tayfTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="tayf"]')!;
  const tCtx = tayfTuval.getContext('2d')!;

  const durumEl = kok.querySelector<HTMLElement>('[data-durum]');
  const olcumBilgiEl = kok.querySelector<HTMLElement>('[data-olcum-bilgi]');
  const kdEl = kok.querySelector<HTMLElement>('[data-sic="kd"]');
  const suEl = kok.querySelector<HTMLElement>('[data-sic="su"]');

  let palet: Renkler = renkler(kok);

  // Parametreler ve oynatım durumu
  const durum = {
    kappa: 0.2,
    K: 1.5,
    omega0: 0.05,
    sure: 1000,
    oynuyor: true,
    yon: -1 as -1 | 1, // -1: zamanda geri (0 → sure), +1: zamanda ileri (sure → 0)
    kareKonum: 0, // 0..kareler.length-1 kesirli indeks
    tTahmin: 0.025,
    gercekTGoster: false,
    kutleGunes: 1,
    kappaSu: 2.17,
  };

  let kareX: Float32Array<ArrayBufferLike> = new Float32Array(0);
  let kareler: KareVerisi[] = [];
  let sonBetaKare = 0;
  let sonKorunum = 1;
  let paketHesaplaniyor = false;
  let paketIlerleme = 0;
  let paketIsId = 0;

  let olcumNoktalari: OlcumNokta[] = [];
  let olcumSuruyor = false;
  let olcumIsId = 0;

  // Önbellekli uzay-zaman ışınları (parametre değişince yenilenir)
  let isinDaginimsiz: IsinNokta[][] = [];
  let isinDaginimli: IsinNokta[][] = [];

  function isinlariHesapla() {
    isinDaginimsiz = [];
    isinDaginimli = [];
    const k0 = durum.omega0 / VARSAYILAN_D;
    const basXler = [680, 760, 840, 920, 1020];
    for (const bx of basXler) {
      isinDaginimsiz.push(uzayZamanIsini(bx, k0, durum.kappa, durum.K, false, durum.sure, 2.5));
      isinDaginimli.push(uzayZamanIsini(bx, k0, durum.kappa, durum.K, true, durum.sure, 2.5));
    }
  }
  isinlariHesapla();

  let onIsciMesaj: ((m: IsciYanit) => void) | null = null;
  let isci = new Worker(new URL('./ufuk-isima-isci.ts', import.meta.url), { type: 'module' });

  function isciBagla(w: Worker) {
    w.onmessage = (e: MessageEvent<IsciYanit>) => {
      const m = e.data;
      if (m.tip === 'ilerleme' && m.isId === paketIsId) {
        paketIlerleme = m.oran;
        if (durumEl) {
          durumEl.textContent = `Worker dalga paketini hesaplıyor… (%${Math.round(m.oran * 100)})`;
        }
        dalgaCiz();
        return;
      }
      if (m.tip === 'paket-bitti' && m.isId === paketIsId) {
        paketHesaplaniyor = false;
        paketIlerleme = 1;
        kareX = m.kareX;
        kareler = m.kareler;
        sonBetaKare = m.betaKare;
        sonKorunum = m.korunumOrani;
        // Animasyon kapalıysa ikiye ayrılmış son kareyi göster ki artı/eksi normlar görünsün
        durum.kareKonum =
          !animAcik() || durum.yon === 1 ? Math.max(0, kareler.length - 1) : 0;
        dalgaCiz();
        isinCiz();
        tayfCiz();
        onIsciMesaj?.(m);
        return;
      }
      if (m.tip === 'olc-nokta' && m.isId === olcumIsId) {
        olcumNoktalari.push({
          omega0: m.omega0,
          betaKare: m.betaKare,
          korunumOrani: m.korunumOrani,
        });
        if (olcumBilgiEl) {
          olcumBilgiEl.textContent = `Ölçülüyor (${m.sira}/${m.toplam}): ω₀ = ${trSayi(m.omega0, 2)} → |β|² = ${trSayi(m.betaKare, 4)}`;
        }
        tayfCiz();
        return;
      }
      if (m.tip === 'olc-bitti' && m.isId === olcumIsId) {
        olcumSuruyor = false;
        if (olcumBilgiEl) {
          olcumBilgiEl.textContent = `${olcumNoktalari.length} frekansta karışma oranı ölçüldü. T kaydırıcısını eğriye uydur, sonra κ/(2π)’yi aç.`;
        }
        tayfCiz();
        onIsciMesaj?.(m);
      }
    };
  }
  isciBagla(isci);

  function isciYenile() {
    isci.terminate();
    isci = new Worker(new URL('./ufuk-isima-isci.ts', import.meta.url), { type: 'module' });
    isciBagla(isci);
  }

  function paketHesapla() {
    if (paketHesaplaniyor || olcumSuruyor) {
      isciYenile();
      olcumSuruyor = false;
    }
    paketIsId++;
    paketHesaplaniyor = true;
    paketIlerleme = 0;
    durum.sure = durum.kappa <= 0.14 ? 1100 : 1000;
    if (durumEl) {
      durumEl.textContent = `Worker dalga paketini hesaplıyor… (%0)`;
    }
    isci.postMessage({
      tip: 'paket',
      isId: paketIsId,
      kappa: durum.kappa,
      omega0: durum.omega0,
      K: Math.min(K_MAKS, durum.K),
      sure: durum.sure,
    });
    isinlariHesapla();
    dalgaCiz();
    isinCiz();
    tayfCiz();
  }

  function gercekSicakliklariYaz() {
    if (kdEl) {
      kdEl.textContent = `${trBilimsel(karaDelikSicakligiK(durum.kutleGunes))} K (${trSayi(durum.kutleGunes, 1)} M☉)`;
    }
    if (suEl) {
      suEl.textContent = `${trBilimsel(analogSicaklikK(durum.kappaSu))} K (κ = ${trSayi(durum.kappaSu, 2)} s⁻¹)`;
    }
  }

  function dalgaCiz(): void {
    const [w, h] = tuvalHazirla(dalgaTuval, dCtx);
    dCtx.clearRect(0, 0, w, h);

    const sol = 54;
    const sag = 18;
    const ust = 26;
    const alt = 34;
    const gw = Math.max(60, w - sol - sag);
    const gh = Math.max(60, h - ust - alt);
    const px = (x: number) => sol + ((x - X_GOR_MIN) / (X_GOR_MAKS - X_GOR_MIN)) * gw;

    // İki bölge arka planı: sol taraf sesüstü (|U| > 1, ufkun içi), sağ taraf sesaltı (dışarı)
    const xUfuk = px(VARSAYILAN_XH);
    dCtx.fillStyle = 'rgba(244, 63, 94, 0.07)';
    dCtx.fillRect(sol, ust, Math.max(0, xUfuk - sol), gh);
    dCtx.fillStyle = 'rgba(56, 189, 248, 0.05)';
    dCtx.fillRect(xUfuk, ust, Math.max(0, sol + gw - xUfuk), gh);

    // Üst şerit: akış profili U(x) ve akış hızı okları
    const akisY = ust + gh * 0.24;
    dCtx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    dCtx.lineWidth = 1.5;
    dCtx.beginPath();
    const adimSay = 120;
    for (let i = 0; i <= adimSay; i++) {
      const x = X_GOR_MIN + (i / adimSay) * (X_GOR_MAKS - X_GOR_MIN);
      const u = akisHizi(x, durum.kappa);
      // U ∈ [-1,4, -0,6] → görsel şerit
      const y = akisY + ((-u - 1.0) / 0.5) * (gh * 0.14);
      if (i === 0) dCtx.moveTo(px(x), y);
      else dCtx.lineTo(px(x), y);
    }
    dCtx.stroke();

    // Sola akan akış okları (uzunluk |U(x)| ile orantılı)
    dCtx.strokeStyle = palet.soluk;
    dCtx.fillStyle = palet.soluk;
    dCtx.lineWidth = 1.5;
    const okAdet = w < 460 ? 6 : 10;
    for (let i = 0; i < okAdet; i++) {
      const x = X_GOR_MIN + ((i + 0.5) / okAdet) * (X_GOR_MAKS - X_GOR_MIN);
      const uMag = Math.abs(akisHizi(x, durum.kappa));
      const ox = px(x);
      const len = 10 + uMag * 16;
      dCtx.beginPath();
      dCtx.moveTo(ox + len * 0.5, akisY);
      dCtx.lineTo(ox - len * 0.5, akisY);
      dCtx.stroke();
      dCtx.beginPath();
      dCtx.moveTo(ox - len * 0.5, akisY);
      dCtx.lineTo(ox - len * 0.5 + 6, akisY - 4);
      dCtx.lineTo(ox - len * 0.5 + 6, akisY + 4);
      dCtx.closePath();
      dCtx.fill();
    }

    // Ufuk düşey çizgisi (U = -1)
    dCtx.save();
    dCtx.strokeStyle = '#fb7185';
    dCtx.lineWidth = 2;
    dCtx.setLineDash([6, 4]);
    dCtx.beginPath();
    dCtx.moveTo(xUfuk, ust);
    dCtx.lineTo(xUfuk, ust + gh);
    dCtx.stroke();
    dCtx.restore();

    // Dalga taban çizgisi
    const tabanY = ust + gh * 0.92;
    const zarfYuk = gh * 0.52;
    dCtx.strokeStyle = palet.cizgi;
    dCtx.lineWidth = 1;
    dCtx.beginPath();
    dCtx.moveTo(sol, tabanY);
    dCtx.lineTo(sol + gw, tabanY);
    dCtx.stroke();

    // Kare verisi varsa artı (+) ve eksi (−) normlu zarfları iki renkle doldur (sahte desen yok)
    if (kareler.length > 0 && kareX.length > 0) {
      const idx = Math.max(0, Math.min(kareler.length - 1, Math.round(durum.kareKonum)));
      const kare = kareler[idx];

      let tepe = 0.05;
      for (let j = 0; j < kare.artiZarf.length; j++) {
        if (kare.artiZarf[j] > tepe) tepe = kare.artiZarf[j];
        if (kare.eksiZarf[j] > tepe) tepe = kare.eksiZarf[j];
      }
      const olcek = zarfYuk / Math.max(0.85, tepe * 1.05);

      // Artı normlu parça (mavi)
      dCtx.beginPath();
      let ilk = true;
      for (let j = 0; j < kareX.length; j++) {
        const x = kareX[j];
        if (x < X_GOR_MIN || x > X_GOR_MAKS) continue;
        const xx = px(x);
        const yy = tabanY - kare.artiZarf[j] * olcek;
        if (ilk) {
          dCtx.moveTo(xx, tabanY);
          dCtx.lineTo(xx, yy);
          ilk = false;
        } else {
          dCtx.lineTo(xx, yy);
        }
      }
      dCtx.lineTo(px(X_GOR_MAKS), tabanY);
      dCtx.closePath();
      dCtx.fillStyle = 'rgba(56, 189, 248, 0.36)';
      dCtx.fill();
      dCtx.strokeStyle = '#38bdf8';
      dCtx.lineWidth = 2;
      dCtx.stroke();

      // Eksi normlu parça (mercan/pembe)
      dCtx.beginPath();
      ilk = true;
      for (let j = 0; j < kareX.length; j++) {
        const x = kareX[j];
        if (x < X_GOR_MIN || x > X_GOR_MAKS) continue;
        const xx = px(x);
        const yy = tabanY - kare.eksiZarf[j] * olcek;
        if (ilk) {
          dCtx.moveTo(xx, tabanY);
          dCtx.lineTo(xx, yy);
          ilk = false;
        } else {
          dCtx.lineTo(xx, yy);
        }
      }
      dCtx.lineTo(px(X_GOR_MAKS), tabanY);
      dCtx.closePath();
      dCtx.fillStyle = 'rgba(244, 63, 94, 0.42)';
      dCtx.fill();
      dCtx.strokeStyle = '#fb7185';
      dCtx.lineWidth = 2;
      dCtx.stroke();

      if (durumEl && !paketHesaplaniyor) {
        const yonAd = durum.yon === -1 ? 'Geri oynatım' : 'İleri oynatım';
        durumEl.textContent =
          `${yonAd} · t_geri = ${trSayi(kare.t, 0)} · N₊/N₀ = ${trSayi(kare.nArtiOran, 4)} · ` +
          `|N₋|/N₀ = ${trSayi(kare.nEksiOran, 4)} · Ölçtüğüm son karışma oranı |β|² = ${trSayi(sonBetaKare, 4)} ` +
          `(korunum ${trSayi(sonKorunum, 5)})`;
      }
    }
    if (paketHesaplaniyor) {
      // İlerleme çubuğu (yeniden hesaplamada da görünür)
      const barW = Math.min(240, gw * 0.55);
      const bx = sol + (gw - barW) * 0.5;
      const by = ust + 6;
      dCtx.fillStyle = palet.cizgi;
      dCtx.fillRect(bx, by, barW, 6);
      dCtx.fillStyle = palet.vurgu;
      dCtx.fillRect(bx, by, barW * paketIlerleme, 6);
    }

    // Etiketler (≥ 14px)
    dCtx.font = YAZI;
    dCtx.fillStyle = '#fb7185';
    dCtx.textAlign = 'center';
    dCtx.textBaseline = 'bottom';
    dCtx.fillText('Ufuk (U = −1)', xUfuk, ust - 4);

    dCtx.fillStyle = palet.soluk;
    dCtx.textAlign = 'left';
    dCtx.textBaseline = 'top';
    dCtx.fillText(gw < 340 ? 'İçeri' : 'İçeri (|U| > 1)', sol + 6, ust + 4);
    dCtx.textAlign = 'right';
    dCtx.fillText(gw < 340 ? 'Dışarı' : 'Dışarı (|U| < 1)', sol + gw - 6, ust + 4);

    // Lejant
    dCtx.textAlign = 'left';
    dCtx.textBaseline = 'top';
    dCtx.fillStyle = '#38bdf8';
    dCtx.fillText('■ Artı norm (+)', sol, h - 22);
    dCtx.fillStyle = '#fb7185';
    dCtx.fillText('■ Eksi norm (−)', sol + (gw < 320 ? 132 : 148), h - 22);
  }

  function isinCiz(): void {
    const [w, h] = tuvalHazirla(isinTuval, iCtx);
    iCtx.clearRect(0, 0, w, h);

    const sol = 54;
    const sag = 16;
    const ust = 24;
    const alt = 38;
    const gw = Math.max(60, w - sol - sag);
    const gh = Math.max(60, h - ust - alt);
    const px = (x: number) => sol + ((x - X_GOR_MIN) / (X_GOR_MAKS - X_GOR_MIN)) * gw;
    // Dikey eksen: üst t_geri = 0 (geç zaman), alt t_geri = sure (erken zaman)
    const py = (tGeri: number) => ust + (tGeri / durum.sure) * gh;

    // Ufuk çizgisi
    const xUfuk = px(VARSAYILAN_XH);
    iCtx.save();
    iCtx.strokeStyle = '#fb7185';
    iCtx.setLineDash([5, 4]);
    iCtx.lineWidth = 1.8;
    iCtx.beginPath();
    iCtx.moveTo(xUfuk, ust);
    iCtx.lineTo(xUfuk, ust + gh);
    iCtx.stroke();
    iCtx.restore();

    // Dağınımsız ışınlar (kesikli soluk: ufukta yığılıyor)
    iCtx.save();
    iCtx.strokeStyle = palet.soluk;
    iCtx.setLineDash([4, 4]);
    iCtx.lineWidth = 1.4;
    for (const yol of isinDaginimsiz) {
      iCtx.beginPath();
      let cizildi = false;
      for (const n of yol) {
        if (n.x < X_GOR_MIN || n.x > X_GOR_MAKS) continue;
        const xx = px(n.x);
        const yy = py(n.t);
        if (!cizildi) {
          iCtx.moveTo(xx, yy);
          cizildi = true;
        } else {
          iCtx.lineTo(xx, yy);
        }
      }
      iCtx.stroke();
    }
    iCtx.restore();

    // Dağınımlı ışınlar (dolu mavi: ufka yaklaşıp geri dönüyor)
    iCtx.strokeStyle = '#38bdf8';
    iCtx.lineWidth = 2;
    for (const yol of isinDaginimli) {
      iCtx.beginPath();
      let cizildi = false;
      for (const n of yol) {
        if (n.x < X_GOR_MIN || n.x > X_GOR_MAKS) continue;
        const xx = px(n.x);
        const yy = py(n.t);
        if (!cizildi) {
          iCtx.moveTo(xx, yy);
          cizildi = true;
        } else {
          iCtx.lineTo(xx, yy);
        }
      }
      iCtx.stroke();
    }

    // Aktif oynatım zaman çizgisi
    if (kareler.length > 0) {
      const idx = Math.max(0, Math.min(kareler.length - 1, Math.round(durum.kareKonum)));
      const ty = py(kareler[idx].t);
      iCtx.strokeStyle = '#fbbf24';
      iCtx.lineWidth = 1.5;
      iCtx.beginPath();
      iCtx.moveTo(sol, ty);
      iCtx.lineTo(sol + gw, ty);
      iCtx.stroke();
    }

    // Eksenler ve başlık
    iCtx.font = YAZI;
    iCtx.fillStyle = palet.soluk;
    iCtx.textAlign = 'center';
    iCtx.textBaseline = 'top';
    iCtx.fillText('Konum x (ufuk x = 600)', sol + gw * 0.5, h - 20);
    iCtx.textAlign = 'left';
    iCtx.textBaseline = 'top';
    iCtx.fillStyle = '#38bdf8';
    iCtx.fillText(gw < 320 ? '— Dağınımlı' : '— Dağınımlı (geri döner)', sol + 4, 4);
    iCtx.fillStyle = palet.soluk;
    iCtx.textAlign = 'right';
    iCtx.fillText('--- Dağınımsız', sol + gw, 4);

    // Dikey t etiketleri
    iCtx.textAlign = 'right';
    iCtx.textBaseline = 'middle';
    iCtx.fillText('t = 0', sol - 6, ust + 6);
    iCtx.fillText(`−${durum.sure}`, sol - 6, ust + gh - 6);
  }

  function tayfCiz(): void {
    const [w, h] = tuvalHazirla(tayfTuval, tCtx);
    tCtx.clearRect(0, 0, w, h);

    const sol = 54;
    const sag = 18;
    const ust = 24;
    const alt = 38;
    const gw = Math.max(60, w - sol - sag);
    const gh = Math.max(60, h - ust - alt);

    const omMin = 0.015;
    const omMaks = 0.075;
    let yMaks = 0.7;
    for (const n of olcumNoktalari) {
      if (n.betaKare * 1.2 > yMaks) yMaks = Math.min(2.0, n.betaKare * 1.2);
    }
    const px = (om: number) => sol + ((om - omMin) / (omMaks - omMin)) * gw;
    const py = (y: number) => ust + (1 - Math.min(yMaks, Math.max(0, y)) / yMaks) * gh;

    // Yatay ızgara
    tCtx.strokeStyle = palet.cizgi;
    tCtx.lineWidth = 1;
    const yAdim = yMaks > 1.2 ? 0.4 : 0.2;
    for (let y = 0; y <= yMaks + 1e-6; y += yAdim) {
      const yy = py(y);
      tCtx.beginPath();
      tCtx.moveTo(sol, yy);
      tCtx.lineTo(sol + gw, yy);
      tCtx.stroke();
    }

    // Kullanıcının T kaydırıcısı eğrisi
    tCtx.strokeStyle = '#fbbf24';
    tCtx.lineWidth = 2.2;
    tCtx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const om = omMin + (i / 80) * (omMaks - omMin);
      const y = isilBeklenti(om, durum.kappa, durum.tTahmin);
      const xx = px(om);
      const yy = py(y);
      if (i === 0) tCtx.moveTo(xx, yy);
      else tCtx.lineTo(xx, yy);
    }
    tCtx.stroke();

    // Gerçek κ / (2π) eğrisi (kullanıcı düğmeye basınca görünür)
    if (durum.gercekTGoster) {
      tCtx.save();
      tCtx.strokeStyle = '#34d399';
      tCtx.lineWidth = 2;
      tCtx.setLineDash([6, 4]);
      tCtx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const om = omMin + (i / 80) * (omMaks - omMin);
        const y = isilBeklenti(om, durum.kappa);
        const xx = px(om);
        const yy = py(y);
        if (i === 0) tCtx.moveTo(xx, yy);
        else tCtx.lineTo(xx, yy);
      }
      tCtx.stroke();
      tCtx.restore();
    }

    // Aktif tek-paket noktası (açık halka)
    if (kareler.length > 0 && !paketHesaplaniyor) {
      tCtx.beginPath();
      tCtx.arc(px(durum.omega0), py(sonBetaKare), 6, 0, Math.PI * 2);
      tCtx.strokeStyle = '#38bdf8';
      tCtx.lineWidth = 2.2;
      tCtx.stroke();
    }

    // "Ölç" noktaları (dolu pembe noktalar)
    for (const n of olcumNoktalari) {
      tCtx.beginPath();
      tCtx.arc(px(n.omega0), py(n.betaKare), 5.5, 0, Math.PI * 2);
      tCtx.fillStyle = '#fb7185';
      tCtx.fill();
      tCtx.strokeStyle = '#ffffff';
      tCtx.lineWidth = 1.2;
      tCtx.stroke();
    }

    // Eksen etiketleri
    tCtx.font = YAZI;
    tCtx.fillStyle = palet.soluk;
    tCtx.textAlign = 'right';
    tCtx.textBaseline = 'middle';
    for (let y = 0; y <= yMaks + 1e-6; y += yAdim) {
      tCtx.fillText(trSayi(y, 1), sol - 6, py(y));
    }
    tCtx.textAlign = 'center';
    tCtx.textBaseline = 'top';
    for (const om of [0.02, 0.03, 0.05, 0.07]) {
      tCtx.fillText(trSayi(om, 2), px(om), ust + gh + 5);
    }
    tCtx.fillStyle = palet.metin;
    tCtx.font = YAZI_METIN;
    tCtx.fillText(
      gw < 320 ? 'ω₀ · Karışma oranı |β|²' : 'Frekans ω₀ · Ölçtüğüm karışma oranı |β|²',
      sol + gw * 0.5,
      h - 18,
    );

    // Üst bilgi
    tCtx.font = YAZI;
    tCtx.textAlign = 'left';
    tCtx.textBaseline = 'top';
    tCtx.fillStyle = '#fbbf24';
    tCtx.fillText(`${gw < 300 ? 'T' : 'Senin T'} = ${trSayi(durum.tTahmin, 4)}`, sol + 4, 4);
    if (durum.gercekTGoster) {
      tCtx.fillStyle = '#34d399';
      tCtx.textAlign = 'right';
      tCtx.fillText(`κ/(2π) = ${trSayi(durum.kappa / (2 * Math.PI), 4)}`, sol + gw, 4);
    }
  }

  // ---------------------------------------------------------------- etkileşimler
  const oynatBtn = kok.querySelector<HTMLButtonElement>('[data-is="oynat"]');
  const yonButonlar = Array.from(kok.querySelectorAll<HTMLButtonElement>('[data-yon]'));
  const olcBtn = kok.querySelector<HTMLButtonElement>('[data-is="olc"]');
  const gercekTBtn = kok.querySelector<HTMLButtonElement>('[data-is="gercek-t"]');

  const gKappa = kok.querySelector<HTMLInputElement>('[data-g="kappa"]');
  const oKappa = kok.querySelector<HTMLOutputElement>('[data-o="kappa"]');
  const gK = kok.querySelector<HTMLInputElement>('[data-g="K"]');
  const oK = kok.querySelector<HTMLOutputElement>('[data-o="K"]');
  const gOm = kok.querySelector<HTMLInputElement>('[data-g="omega0"]');
  const oOm = kok.querySelector<HTMLOutputElement>('[data-o="omega0"]');
  const gT = kok.querySelector<HTMLInputElement>('[data-g="tTahmin"]');
  const oT = kok.querySelector<HTMLOutputElement>('[data-o="tTahmin"]');
  const gKutle = kok.querySelector<HTMLInputElement>('[data-g="kutle"]');
  const gKappaSu = kok.querySelector<HTMLInputElement>('[data-g="kappaSu"]');

  function dugmeGuncelle() {
    if (oynatBtn) {
      oynatBtn.setAttribute('aria-pressed', String(durum.oynuyor));
      oynatBtn.textContent = durum.oynuyor ? 'Duraklat' : 'Oynat';
    }
    for (const b of yonButonlar) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.yon) === durum.yon));
    }
    if (gercekTBtn) {
      gercekTBtn.setAttribute('aria-pressed', String(durum.gercekTGoster));
      gercekTBtn.textContent = durum.gercekTGoster ? 'κ / 2π’yi gizle' : 'κ / 2π’yi göster';
    }
    if (olcBtn) {
      olcBtn.disabled = olcumSuruyor;
    }
  }

  function olcumBaslat() {
    olcumIsId++;
    olcumSuruyor = true;
    olcumNoktalari = [];
    durum.gercekTGoster = false;
    dugmeGuncelle();
    if (olcumBilgiEl) {
      olcumBilgiEl.textContent = `5 frekansta (κ = ${trSayi(durum.kappa, 2)}, K = ${trSayi(durum.K, 2)}) ölçüm başladı…`;
    }
    tayfCiz();
    isci.postMessage({
      tip: 'olc',
      isId: olcumIsId,
      kappa: durum.kappa,
      K: Math.min(K_MAKS, durum.K),
      frekanslar: [0.02, 0.03, 0.04, 0.05, 0.07],
    });
  }

  // Oynatım döngüsü (kare hızı ekrandan bağımsız, dt birikimli; anim kapalıysa veya duraksa çalışmaz)
  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (dt) => {
      if (!animAcik() || !durum.oynuyor || kareler.length < 2) {
        dongu.durdur();
        return;
      }
      const hizKareSn = 14;
      durum.kareKonum += durum.yon * -1 * hizKareSn * dt;
      if (durum.kareKonum >= kareler.length - 1) {
        durum.kareKonum = 0;
      } else if (durum.kareKonum < 0) {
        durum.kareKonum = kareler.length - 1;
      }
      dalgaCiz();
      isinCiz();
    },
  });

  function donguDurumuAyarla() {
    if (durum.oynuyor && animAcik() && kareler.length >= 2) {
      dongu.baslat();
    } else {
      dongu.durdur();
    }
  }

  // Worker'dan yanıt geldiğinde oynatımı başlat ve ölçüm düğmesini aç
  onIsciMesaj = (m: IsciYanit) => {
    if (m.tip === 'paket-bitti' && m.isId === paketIsId) {
      donguDurumuAyarla();
    } else if (m.tip === 'olc-bitti' && m.isId === olcumIsId) {
      dugmeGuncelle();
    }
  };

  // Düğmeler
  const onKokTikla = (e: MouseEvent) => {
    const hedef = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!hedef) return;

    if (hedef.dataset.yon === '-1' || hedef.dataset.yon === '1') {
      durum.yon = hedef.dataset.yon === '-1' ? -1 : 1;
      dugmeGuncelle();
      dalgaCiz();
      return;
    }

    const islem = hedef.dataset.is;
    if (islem === 'oynat') {
      durum.oynuyor = !durum.oynuyor;
      dugmeGuncelle();
      donguDurumuAyarla();
      dalgaCiz();
    } else if (islem === 'hesapla') {
      paketHesapla();
    } else if (islem === 'olc') {
      olcumBaslat();
    } else if (islem === 'gercek-t') {
      durum.gercekTGoster = !durum.gercekTGoster;
      dugmeGuncelle();
      if (durum.gercekTGoster && olcumBilgiEl) {
        const gercekT = durum.kappa / (2 * Math.PI);
        const farkYuzde = (Math.abs(durum.tTahmin - gercekT) / gercekT) * 100;
        olcumBilgiEl.textContent =
          `Tahminin T = ${trSayi(durum.tTahmin, 4)} · Gerçek κ/(2π) = ${trSayi(gercekT, 4)} (fark %${trSayi(farkYuzde, 1)})`;
      }
      tayfCiz();
    }
  };
  kok.addEventListener('click', onKokTikla);

  // Uzay-zaman tuvalinde zaman çizgisini sürükleyerek kare gezme
  let zamanSurukle = false;
  const zamanAyarla = (clientY: number) => {
    if (kareler.length < 2) return;
    const rect = isinTuval.getBoundingClientRect();
    const ust = 24;
    const alt = 38;
    const gh = Math.max(60, rect.height - ust - alt);
    const oran = Math.max(0, Math.min(1, (clientY - rect.top - ust) / gh));
    durum.kareKonum = oran * (kareler.length - 1);
    dalgaCiz();
    isinCiz();
  };
  const onIsinBas = (e: PointerEvent) => {
    if (kareler.length < 2) return;
    zamanSurukle = true;
    durum.oynuyor = false;
    dugmeGuncelle();
    dongu.durdur();
    isinTuval.setPointerCapture(e.pointerId);
    zamanAyarla(e.clientY);
  };
  const onIsinHareket = (e: PointerEvent) => {
    if (!zamanSurukle) return;
    zamanAyarla(e.clientY);
  };
  const onIsinBirak = (e: PointerEvent) => {
    if (!zamanSurukle) return;
    zamanSurukle = false;
    if (isinTuval.hasPointerCapture(e.pointerId)) {
      isinTuval.releasePointerCapture(e.pointerId);
    }
  };
  isinTuval.addEventListener('pointerdown', onIsinBas);
  isinTuval.addEventListener('pointermove', onIsinHareket);
  isinTuval.addEventListener('pointerup', onIsinBirak);
  isinTuval.addEventListener('pointercancel', onIsinBirak);

  // Kaydırıcılar (ayar değişince eski ölçüm noktaları silinir)
  const onKappaGirdi = () => {
    if (!gKappa) return;
    durum.kappa = Math.max(0.08, Math.min(0.3, Number(gKappa.value) || 0.2));
    if (oKappa) oKappa.textContent = trSayi(durum.kappa, 2);
    olcumNoktalari = [];
    olcumIsId++;
    olcumSuruyor = false;
    durum.gercekTGoster = false;
    dugmeGuncelle();
    isinlariHesapla();
    dalgaCiz();
    isinCiz();
    tayfCiz();
  };
  const onKGirdi = () => {
    if (!gK) return;
    durum.K = Math.max(0.3, Math.min(K_MAKS, Number(gK.value) || K_MAKS));
    if (oK) oK.textContent = trSayi(durum.K, 2);
    olcumNoktalari = [];
    olcumIsId++;
    olcumSuruyor = false;
    durum.gercekTGoster = false;
    dugmeGuncelle();
    isinlariHesapla();
    isinCiz();
    tayfCiz();
  };
  const onOmGirdi = () => {
    if (!gOm) return;
    durum.omega0 = Math.max(0.02, Math.min(0.07, Number(gOm.value) || 0.05));
    if (oOm) oOm.textContent = trSayi(durum.omega0, 3);
    isinlariHesapla();
    isinCiz();
    tayfCiz();
  };
  const onTGirdi = () => {
    if (!gT) return;
    durum.tTahmin = Math.max(0.005, Math.min(0.08, Number(gT.value) || 0.025));
    if (oT) oT.textContent = trSayi(durum.tTahmin, 4);
    tayfCiz();
  };
  const onParamBitti = () => {
    paketHesapla();
  };

  gKappa?.addEventListener('input', onKappaGirdi);
  gKappa?.addEventListener('change', onParamBitti);
  gK?.addEventListener('input', onKGirdi);
  gK?.addEventListener('change', onParamBitti);
  gOm?.addEventListener('input', onOmGirdi);
  gOm?.addEventListener('change', onParamBitti);
  gT?.addEventListener('input', onTGirdi);

  const onGercekGirdi = () => {
    const m = Number(gKutle?.value);
    if (Number.isFinite(m) && m > 0) durum.kutleGunes = m;
    const ks = Number(gKappaSu?.value);
    if (Number.isFinite(ks) && ks > 0) durum.kappaSu = ks;
    gercekSicakliklariYaz();
  };
  gKutle?.addEventListener('input', onGercekGirdi);
  gKappaSu?.addEventListener('input', onGercekGirdi);

  const onAyar = () => {
    donguDurumuAyarla();
  };
  window.addEventListener('uzayli:ayar', onAyar);

  const onPalet = () => {
    palet = renkler(kok);
    dalgaCiz();
    isinCiz();
    tayfCiz();
  };
  window.addEventListener('uzayli:palet', onPalet);

  const ro = new ResizeObserver(onPalet);
  ro.observe(dalgaTuval);
  ro.observe(isinTuval);
  ro.observe(tayfTuval);

  dugmeGuncelle();
  gercekSicakliklariYaz();
  dalgaCiz();
  isinCiz();
  tayfCiz();
  paketHesapla();

  ayrilirkenYap(() => {
    dongu.durdur();
    kok.removeEventListener('click', onKokTikla);
    isinTuval.removeEventListener('pointerdown', onIsinBas);
    isinTuval.removeEventListener('pointermove', onIsinHareket);
    isinTuval.removeEventListener('pointerup', onIsinBirak);
    isinTuval.removeEventListener('pointercancel', onIsinBirak);
    gKappa?.removeEventListener('input', onKappaGirdi);
    gKappa?.removeEventListener('change', onParamBitti);
    gK?.removeEventListener('input', onKGirdi);
    gK?.removeEventListener('change', onParamBitti);
    gOm?.removeEventListener('input', onOmGirdi);
    gOm?.removeEventListener('change', onParamBitti);
    gT?.removeEventListener('input', onTGirdi);
    gKutle?.removeEventListener('input', onGercekGirdi);
    gKappaSu?.removeEventListener('input', onGercekGirdi);
    window.removeEventListener('uzayli:ayar', onAyar);
    window.removeEventListener('uzayli:palet', onPalet);
    ro.disconnect();
    isci.terminate();
  });
}
