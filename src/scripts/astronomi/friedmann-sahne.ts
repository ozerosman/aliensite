// EVRENİN TARİFİ sahnesi: (Ωm, ΩΛ) faz düzlemi, a(t) eğrisi, genişleyen ızgara,
// uzay-zaman çizimi (geçmiş ışık konisi, Hubble yarıçapı, olay ufku) ve aynı boyda galaksi.
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  GLY_PER_MPC,
  PLANCK_2018_KAYNAK,
  VARSAYILAN_EVREN,
  acisalUzaklikMpc,
  acisalUzaklikTepesiZ,
  cokusSiniriOL,
  esHareketliMpc,
  evrenYasi,
  hizlanmaBaslangiciZ,
  hubbleYaricapiGly,
  olayUfkuGly,
  olcekTarihcesi,
  omegaK,
  parcacikUfkuGly,
  parlaklikUzakligiMpc,
  patlamasizSiniriOL,
  sentetikTipIaNoktalari,
  yasAtA,
  type EvrenTarifi,
  type OlcekTarihcesi,
} from './friedmann';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const YAZI_METIN = '14px "Inter Variable", system-ui, sans-serif';
const OM_MIN = 0;
const OM_MAKS = 2.6;
const OL_MIN = -1.2;
const OL_MAKS = 2.6;
const T_MIN = -20;
const T_MAKS = 30;
const A_MAKS = 3.5;

export type AltSekme = 'izgara' | 'uzayzaman' | 'galaksi';

function trSayi(x: number, bas = 2): string {
  if (!Number.isFinite(x)) return '∞';
  const s = x.toFixed(bas).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

/** Kırmızıya kayma z için dalga boyu rengi (mavi → sarı → kırmızı). */
function kaymaRengi(z: number): string {
  const s = Math.max(0, Math.min(1, z / 3.5));
  const r = Math.round(110 + 145 * Math.min(1, s * 1.4));
  const g = Math.round(195 - 110 * s);
  const b = Math.round(255 * Math.max(0, 1 - s * 1.35));
  return `rgb(${r},${g},${b})`;
}

export function kur(kok: HTMLElement): void {
  const fazTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="faz"]')!;
  const fCtx = fazTuval.getContext('2d')!;
  const olcekTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="olcek"]')!;
  const oCtx = olcekTuval.getContext('2d')!;
  const altTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="alt"]')!;
  const aCtx = altTuval.getContext('2d')!;

  const ozetEl = kok.querySelector<HTMLElement>('[data-ozet]')!;
  const altNotEl = kok.querySelector<HTMLElement>('[data-alt-not]')!;

  const fazEksen = new Eksen({ x: [OM_MIN, OM_MAKS], y: [OL_MIN, OL_MAKS], bosluk: [26, 16, 36, 48] });
  const olcekEksen = new Eksen({ x: [T_MIN, T_MAKS], y: [0, A_MAKS], bosluk: [26, 16, 36, 44] });

  const tipIa = sentetikTipIaNoktalari();

  // Genişleyen ızgaradaki galaksiler (5×5 eş-hareketli kafes)
  const izGalaksiler: { x: number; y: number }[] = [];
  for (let gx = -2; gx <= 2; gx++) {
    for (let gy = -2; gy <= 2; gy++) {
      izGalaksiler.push({ x: gx, y: gy });
    }
  }

  let palet: Renkler = renkler(kok);
  const evren: EvrenTarifi = { ...VARSAYILAN_EVREN };
  let tarih: OlcekTarihcesi = olcekTarihcesi(evren, T_MIN, T_MAKS);
  let sekme: AltSekme = 'izgara';
  let merkezGalaksi = 12; // ortadaki (0, 0)
  let seciliZ = 1.5;
  let izZaman = 0; // Genişleyen ızgaradaki faz (0..1)
  let isinYayilma = 0.25; // Işık dalgasının yolculuk ilerlemesi (0..1)
  let uzayZamanVeri: {
    t: number[];
    chiKoni: number[];
    chiHubble: number[];
    chiOlay: number[];
  } = { t: [], chiKoni: [], chiHubble: [], chiOlay: [] };

  function uzayZamanHesapla() {
    const t: number[] = [];
    const chiKoni: number[] = [];
    const chiHubble: number[] = [];
    const chiOlay: number[] = [];
    const yas = evrenYasi(evren);
    if (!Number.isFinite(yas)) {
      uzayZamanVeri = { t, chiKoni, chiHubble, chiOlay };
      return;
    }
    const olayBugun = olayUfkuGly(evren);
    const N = 64;
    for (let i = 1; i <= N; i++) {
      const a = Math.pow(i / N, 1.5);
      const z = 1 / a - 1;
      const ti = yasAtA(a, evren);
      const chiMpc = esHareketliMpc(z, evren);
      if (!Number.isFinite(ti) || !Number.isFinite(chiMpc)) continue;
      const koniGly = chiMpc * GLY_PER_MPC;
      const hubGly = hubbleYaricapiGly(a, evren);
      t.push(ti);
      chiKoni.push(koniGly);
      chiHubble.push(Math.min(120, hubGly));
      // Geçmiş a anında olay ufku: chi_eh(a) = chi_eh(1) + chi_koni(a) (çünkü bugünden o ana ışık konisi kadar ek yol var)
      chiOlay.push(Number.isFinite(olayBugun) ? olayBugun + koniGly : NaN);
    }
    uzayZamanVeri = { t, chiKoni, chiHubble, chiOlay };
  }

  function yenidenHesapla() {
    tarih = olcekTarihcesi(evren, T_MIN, T_MAKS);
    uzayZamanHesapla();
    ozetYaz();
  }

  function ozetYaz() {
    const Ok = omegaK(evren);
    const kaderAd =
      tarih.kader === 'sonsuz'
        ? 'Sonsuza genişler'
        : tarih.kader === 'coker'
          ? `Çöker (a_maks = ${trSayi(tarih.aMaks ?? 0, 2)})`
          : tarih.kader === 'yirtilma'
            ? `Büyük yırtılma (+${trSayi(tarih.yirtilmaGyr ?? 0, 1)} Gyr)`
            : 'Büyük patlamasız (sıçrama)';
    const yasY = tarih.yasGyr !== null ? `${trSayi(tarih.yasGyr, 2)} Gyr` : 'yok (sıçrama)';
    const pUfuk = parcacikUfkuGly(evren);
    const oUfuk = olayUfkuGly(evren);
    const zAcc = hizlanmaBaslangiciZ(evren);
    const zTepe = acisalUzaklikTepesiZ(evren);
    ozetEl.textContent =
      `Kader: ${kaderAd} · Yaş: ${yasY} · Ωk = ${trSayi(Ok, 3)} · ` +
      `Parçacık ufku: ${trSayi(pUfuk, 1)} Gly · Olay ufku: ${trSayi(oUfuk, 1)} Gly` +
      (zAcc !== null ? ` · Hızlanma z = ${trSayi(zAcc, 2)}` : '') +
      (zTepe !== null ? ` · d_A tepesi z = ${trSayi(zTepe, 2)}` : '');
  }

  // ——— 1) (Ωm, ΩΛ) faz düzlemi ———
  function fazCiz() {
    const [w, h] = tuvalHazirla(fazTuval, fCtx);
    if (w < 80 || h < 80) return;
    fazEksen.boyut(w, h);

    fCtx.save();
    fCtx.beginPath();
    fCtx.rect(fazEksen.sol, fazEksen.ust, fazEksen.sag - fazEksen.sol, fazEksen.alt - fazEksen.ust);
    fCtx.clip();

    // Bölge 1: Sonsuza genişler (arka plan)
    fCtx.fillStyle = 'rgba(72, 130, 210, 0.14)';
    fCtx.fillRect(fazEksen.sol, fazEksen.ust, fazEksen.sag - fazEksen.sol, fazEksen.alt - fazEksen.ust);

    // Bölge 2: Çöker (cokusSiniriOL altı)
    fCtx.beginPath();
    fCtx.moveTo(fazEksen.px(OM_MIN), fazEksen.py(OL_MIN));
    for (let i = 0; i <= 80; i++) {
      const om = OM_MIN + ((OM_MAKS - OM_MIN) * i) / 80;
      fCtx.lineTo(fazEksen.px(om), fazEksen.py(cokusSiniriOL(om)));
    }
    fCtx.lineTo(fazEksen.px(OM_MAKS), fazEksen.py(OL_MIN));
    fCtx.closePath();
    fCtx.fillStyle = 'rgba(235, 118, 92, 0.22)';
    fCtx.fill();

    // Bölge 3: Patlamasız (patlamasizSiniriOL üstü)
    fCtx.beginPath();
    fCtx.moveTo(fazEksen.px(OM_MIN), fazEksen.py(OL_MAKS));
    for (let i = 0; i <= 80; i++) {
      const om = OM_MIN + ((OM_MAKS - OM_MIN) * i) / 80;
      fCtx.lineTo(fazEksen.px(om), fazEksen.py(patlamasizSiniriOL(om)));
    }
    fCtx.lineTo(fazEksen.px(OM_MAKS), fazEksen.py(OL_MAKS));
    fCtx.closePath();
    fCtx.fillStyle = 'rgba(182, 132, 245, 0.24)';
    fCtx.fill();

    // Sınır çizgileri
    fCtx.lineWidth = 1.6;
    fCtx.strokeStyle = 'rgba(235, 130, 100, 0.85)';
    fCtx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const om = OM_MIN + ((OM_MAKS - OM_MIN) * i) / 80;
      const x = fazEksen.px(om);
      const y = fazEksen.py(cokusSiniriOL(om));
      i ? fCtx.lineTo(x, y) : fCtx.moveTo(x, y);
    }
    fCtx.stroke();

    fCtx.strokeStyle = 'rgba(195, 152, 255, 0.88)';
    fCtx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const om = OM_MIN + ((OM_MAKS - OM_MIN) * i) / 80;
      const x = fazEksen.px(om);
      const y = fazEksen.py(patlamasizSiniriOL(om));
      i ? fCtx.lineTo(x, y) : fCtx.moveTo(x, y);
    }
    fCtx.stroke();

    // Düz evren çizgisi (Ωm + ΩΛ = 1)
    fCtx.setLineDash([5, 4]);
    fCtx.strokeStyle = 'rgba(255, 220, 150, 0.65)';
    fCtx.lineWidth = 1.2;
    fCtx.beginPath();
    fCtx.moveTo(fazEksen.px(0), fazEksen.py(1));
    fCtx.lineTo(fazEksen.px(2.2), fazEksen.py(-1.2));
    fCtx.stroke();
    fCtx.setLineDash([]);

    // Bölge etiketleri (14 px)
    fCtx.font = YAZI_METIN;
    fCtx.fillStyle = 'rgba(225, 200, 255, 0.9)';
    fCtx.textAlign = 'left';
    fCtx.fillText('Patlamasız', fazEksen.px(0.1), fazEksen.py(2.25));
    fCtx.fillStyle = 'rgba(170, 212, 255, 0.9)';
    fCtx.fillText('Sonsuza genişler', fazEksen.px(0.12), fazEksen.py(0.52));
    fCtx.fillStyle = 'rgba(255, 178, 154, 0.92)';
    fCtx.fillText('Çöker', fazEksen.px(1.55), fazEksen.py(-0.55));

    // Planck 2018 referans artısı
    const pxP = fazEksen.px(VARSAYILAN_EVREN.Om);
    const pyP = fazEksen.py(VARSAYILAN_EVREN.OL);
    fCtx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    fCtx.lineWidth = 1.4;
    fCtx.beginPath();
    fCtx.moveTo(pxP - 6, pyP);
    fCtx.lineTo(pxP + 6, pyP);
    fCtx.moveTo(pxP, pyP - 6);
    fCtx.lineTo(pxP, pyP + 6);
    fCtx.stroke();

    // Seçili (Ωm, ΩΛ) noktası
    const sx = fazEksen.px(evren.Om);
    const sy = fazEksen.py(evren.OL);
    fCtx.fillStyle = palet.vurgu || '#ffd27a';
    fCtx.strokeStyle = '#070b14';
    fCtx.lineWidth = 2;
    fCtx.beginPath();
    fCtx.arc(sx, sy, 7, 0, Math.PI * 2);
    fCtx.fill();
    fCtx.stroke();

    fCtx.restore();
    fazEksen.ciz(fCtx, palet, { izgara: true, etiket: true, xAd: 'Ωm', yAd: 'ΩΛ' });
    fCtx.font = YAZI;
    fCtx.fillStyle = palet.metin;
    fCtx.textAlign = 'left';
    fCtx.fillText(
      Math.abs(evren.w + 1) > 0.02 ? '(Ωm, ΩΛ) — sınırlar w=−1 için' : '(Ωm, ΩΛ) düzlemi — sürükle',
      fazEksen.sol + 4,
      16,
    );
  }

  // ——— 2) a(t) ölçek çarpanı eğrisi ———
  function olcekCiz() {
    const [w, h] = tuvalHazirla(olcekTuval, oCtx);
    if (w < 80 || h < 80) return;
    olcekEksen.boyut(w, h);
    olcekEksen.ciz(oCtx, palet, { izgara: true, etiket: true, xAd: 't (Gyr)', yAd: 'a(t)' });

    oCtx.save();
    oCtx.beginPath();
    oCtx.rect(olcekEksen.sol, olcekEksen.ust, olcekEksen.sag - olcekEksen.sol, olcekEksen.alt - olcekEksen.ust);
    oCtx.clip();

    // Bugün (t = 0, a = 1) sabit işaret
    const x0 = olcekEksen.px(0);
    const y1 = olcekEksen.py(1);
    oCtx.setLineDash([4, 4]);
    oCtx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    oCtx.beginPath();
    oCtx.moveTo(x0, olcekEksen.ust);
    oCtx.lineTo(x0, olcekEksen.alt);
    oCtx.moveTo(olcekEksen.sol, y1);
    oCtx.lineTo(olcekEksen.sag, y1);
    oCtx.stroke();
    oCtx.setLineDash([]);

    // a(t) eğrisi
    oCtx.strokeStyle = palet.vurgu || '#ffd27a';
    oCtx.lineWidth = 2.4;
    oCtx.beginPath();
    for (let i = 0; i < tarih.t.length; i++) {
      const px = olcekEksen.px(tarih.t[i]);
      const py = olcekEksen.py(tarih.a[i]);
      i ? oCtx.lineTo(px, py) : oCtx.moveTo(px, py);
    }
    oCtx.stroke();

    // Bugün noktası
    oCtx.fillStyle = '#8fd0ff';
    oCtx.beginPath();
    oCtx.arc(x0, y1, 5.5, 0, Math.PI * 2);
    oCtx.fill();

    oCtx.font = YAZI_METIN;
    oCtx.fillStyle = palet.metin;
    oCtx.textAlign = 'left';
    oCtx.fillText('Bugün (a = 1)', x0 + 8, y1 - 8);
    oCtx.restore();

    oCtx.font = YAZI;
    oCtx.fillStyle = palet.metin;
    oCtx.textAlign = 'left';
    oCtx.fillText('Ölçek çarpanı a(t)', olcekEksen.sol + 4, 16);
  }

  /** Seçili evrenin a(t) tarihçesinden izZaman ∈ [0, 1] için ölçek çarpanı örnekle. */
  function izgaraOlcegi(): number {
    if (tarih.a.length < 2) return 1;
    const f = Math.max(0, Math.min(1, izZaman)) * (tarih.a.length - 1);
    const i = Math.min(tarih.a.length - 2, Math.floor(f));
    const u = f - i;
    const ham = tarih.a[i] * (1 - u) + tarih.a[i + 1] * u;
    return Math.max(0.32, Math.min(2.3, ham));
  }

  // ——— 3a) Genişleyen ızgara ———
  function izgaraCiz() {
    const [w, h] = tuvalHazirla(altTuval, aCtx);
    if (w < 80 || h < 80) return;

    const aAn = izgaraOlcegi();
    const aralik = Math.min(w, h) * 0.14 * aAn;
    const cx = w * 0.5;
    const cy = h * 0.52;
    const mGal = izGalaksiler[merkezGalaksi];

    aCtx.fillStyle = '#070b14';
    aCtx.fillRect(0, 0, w, h);

    // Eş-hareketli ızgara çizgileri
    aCtx.strokeStyle = 'rgba(130, 175, 235, 0.22)';
    aCtx.lineWidth = 1;
    for (let k = -4; k <= 4; k++) {
      const x = cx + (k - mGal.x) * aralik;
      const y = cy + (k - mGal.y) * aralik;
      aCtx.beginPath();
      aCtx.moveTo(x, 0);
      aCtx.lineTo(x, h);
      aCtx.moveTo(0, y);
      aCtx.lineTo(w, y);
      aCtx.stroke();
    }

    // Bir komşu galaksiden merkeze giden ışık dalgası
    const kaynakIdx = mGal.x <= 0 ? merkezGalaksi + 5 : merkezGalaksi - 5;
    const kGal = izGalaksiler[Math.max(0, Math.min(izGalaksiler.length - 1, kaynakIdx))];
    const x1 = cx + (kGal.x - mGal.x) * aralik;
    const y1 = cy + (kGal.y - mGal.y) * aralik;
    const zDalga = Math.max(0, aAn / 0.35 - 1);

    aCtx.strokeStyle = kaymaRengi(zDalga);
    aCtx.lineWidth = 2.4;
    aCtx.beginPath();
    const adim = 48;
    const dBoyu = 10 * aAn;
    const dx = cx - x1;
    const dy = cy - y1;
    const boy = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / boy;
    const ny = dx / boy;
    for (let i = 0; i <= adim; i++) {
      const u = i / adim;
      if (u > isinYayilma) break;
      const px = x1 + dx * u;
      const py = y1 + dy * u;
      const mes = boy * u;
      const salinim =
        Math.sin((mes / Math.max(4, dBoyu)) * Math.PI * 2) *
        7 *
        Math.sin(Math.PI * Math.min(1, u / Math.max(0.05, isinYayilma)));
      i ? aCtx.lineTo(px + nx * salinim, py + ny * salinim) : aCtx.moveTo(px, py);
    }
    aCtx.stroke();

    // Galaksiler: SABİT piksel boyu (evren genişlerken galaksinin kendisi büyümez!)
    for (let i = 0; i < izGalaksiler.length; i++) {
      const g = izGalaksiler[i];
      const gx = cx + (g.x - mGal.x) * aralik;
      const gy = cy + (g.y - mGal.y) * aralik;
      if (gx < -20 || gx > w + 20 || gy < -20 || gy > h + 20) continue;
      const merkezMi = i === merkezGalaksi;
      aCtx.save();
      aCtx.translate(gx, gy);
      aCtx.fillStyle = merkezMi ? '#ffd27a' : 'rgba(180, 214, 255, 0.9)';
      aCtx.beginPath();
      aCtx.ellipse(0, 0, 9, 4.2, 0.4, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.fillStyle = '#fff';
      aCtx.beginPath();
      aCtx.arc(0, 0, merkezMi ? 3.2 : 2.2, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.restore();
    }

    aCtx.font = YAZI_METIN;
    aCtx.fillStyle = 'rgba(232, 240, 255, 0.92)';
    aCtx.textAlign = 'left';
    aCtx.fillText(
      w >= 540
        ? `a = ${trSayi(aAn, 2)} · dalga boyu uzaması z = ${trSayi(zDalga, 2)} (galaksiye tıkla → merkez)`
        : `a = ${trSayi(aAn, 2)} · z = ${trSayi(zDalga, 2)}`,
      12,
      22,
    );
    altNotEl.textContent =
      'Galaksilerin kendi boyu sabit kalır, aralarındaki uzay seçili a(t) eğrisine göre açılır (çöken evrende geri daralır); ışık yolda uzar ve kızarır. Hangisine tıklarsan merkez orası olur.';
  }

  // ——— 3b) Uzay-zaman çizimi (eş-hareketli uzaklık – zaman) ———
  function uzayZamanCiz() {
    const [w, h] = tuvalHazirla(altTuval, aCtx);
    if (w < 80 || h < 80) return;
    const yas = evrenYasi(evren);
    if (!Number.isFinite(yas) || uzayZamanVeri.t.length < 3) {
      aCtx.font = YAZI_METIN;
      aCtx.fillStyle = palet.metin;
      aCtx.textAlign = 'center';
      aCtx.fillText('Patlamasız (sıçramalı) evrende standart büyük patlama ışık konisi tanımlı değildir.', w / 2, h / 2);
      altNotEl.textContent = 'Bu bölgede evren tekillikten başlamıyor; (Ωm, ΩΛ) noktasını aşağı çekip ışık konisini görebilirsin.';
      return;
    }

    const chiMax = Math.max(52, ...uzayZamanVeri.chiKoni) * 1.05;
    const uzEksen = new Eksen({ x: [0, chiMax], y: [0, Math.max(15, yas * 1.1)], bosluk: [28, 18, 36, 52] });
    uzEksen.boyut(w, h);
    uzEksen.ciz(aCtx, palet, { izgara: true, etiket: true, xAd: 'Eş-hareketli uzaklık (Gly)', yAd: 't (Gyr)' });

    const { t, chiKoni, chiHubble, chiOlay } = uzayZamanVeri;

    aCtx.save();
    aCtx.beginPath();
    aCtx.rect(uzEksen.sol, uzEksen.ust, uzEksen.sag - uzEksen.sol, uzEksen.alt - uzEksen.ust);
    aCtx.clip();

    // Boyalı bölge: ışıktan hızlı uzaklaşan (chi > chiHubble) ama geçmiş ışık konisi içinde gördüğümüz bölge
    aCtx.fillStyle = 'rgba(255, 190, 95, 0.28)';
    aCtx.beginPath();
    let acik = false;
    const ustPts: [number, number][] = [];
    const altPts: [number, number][] = [];
    for (let i = 0; i < t.length; i++) {
      if (chiKoni[i] > chiHubble[i]) {
        ustPts.push([uzEksen.px(chiKoni[i]), uzEksen.py(t[i])]);
        altPts.push([uzEksen.px(chiHubble[i]), uzEksen.py(t[i])]);
        acik = true;
      }
    }
    if (acik && ustPts.length > 1) {
      aCtx.moveTo(ustPts[0][0], ustPts[0][1]);
      for (const [x, y] of ustPts) aCtx.lineTo(x, y);
      for (let i = altPts.length - 1; i >= 0; i--) aCtx.lineTo(altPts[i][0], altPts[i][1]);
      aCtx.closePath();
      aCtx.fill();
    }

    aCtx.strokeStyle = '#ffd27a';
    aCtx.lineWidth = 2.4;
    aCtx.beginPath();
    for (let i = 0; i < t.length; i++) {
      const px = uzEksen.px(chiKoni[i]);
      const py = uzEksen.py(t[i]);
      i ? aCtx.lineTo(px, py) : aCtx.moveTo(px, py);
    }
    aCtx.stroke();

    aCtx.strokeStyle = '#7ec0ff';
    aCtx.lineWidth = 2;
    aCtx.setLineDash([6, 4]);
    aCtx.beginPath();
    for (let i = 0; i < t.length; i++) {
      const px = uzEksen.px(chiHubble[i]);
      const py = uzEksen.py(t[i]);
      i ? aCtx.lineTo(px, py) : aCtx.moveTo(px, py);
    }
    aCtx.stroke();

    aCtx.strokeStyle = '#f28b78';
    aCtx.setLineDash([2, 4]);
    aCtx.beginPath();
    let b = false;
    for (let i = 0; i < t.length; i++) {
      if (!Number.isFinite(chiOlay[i])) continue;
      const px = uzEksen.px(chiOlay[i]);
      const py = uzEksen.py(t[i]);
      b ? aCtx.lineTo(px, py) : aCtx.moveTo(px, py);
      b = true;
    }
    aCtx.stroke();
    aCtx.setLineDash([]);

    aCtx.restore();

    aCtx.font = YAZI_METIN;
    aCtx.textAlign = 'right';
    aCtx.fillStyle = '#ffd27a';
    aCtx.fillText('— Geçmiş ışık konisi', w - 16, 20);
    aCtx.fillStyle = '#7ec0ff';
    aCtx.fillText('-- Hubble yarıçapı (v=c)', w - 16, 38);
    aCtx.fillStyle = '#f28b78';
    aCtx.fillText('·· Olay ufku', w - 16, 56);
    altNotEl.textContent = 'Boyalı bölge: ışık çıktığında bizden ışıktan hızlı uzaklaştığı hâlde bugün görebildiğimiz galaksiler (Hubble küresinin dışı, ışık konisinin içi).';
  }

  // ——— 3c) Aynı boyda galaksi (d_A(z) ve açısal boy) + sentetik Tip Ia ———
  function galaksiBoyCiz() {
    const [w, h] = tuvalHazirla(altTuval, aCtx);
    if (w < 80 || h < 80) return;

    const dar = w < 560;
    const solW = dar ? w : Math.round(w * 0.56);
    const zMax = 6;
    let dMax = 100;
    const zler: number[] = [];
    const dler: number[] = [];
    for (let i = 1; i <= 80; i++) {
      const z = (zMax * i) / 80;
      const dA = acisalUzaklikMpc(z, evren);
      if (Number.isFinite(dA) && dA > 0) {
        zler.push(z);
        dler.push(dA);
        if (dA > dMax) dMax = dA;
      }
    }

    const dEksen = new Eksen({ x: [0, zMax], y: [0, dMax * 1.15], bosluk: [28, 14, 36, 58] });
    dEksen.boyut(solW, h);
    dEksen.ciz(aCtx, palet, { izgara: true, etiket: true, xAd: 'z', yAd: 'd_A (Mpc)' });

    aCtx.strokeStyle = palet.vurgu || '#ffd27a';
    aCtx.lineWidth = 2.2;
    aCtx.beginPath();
    for (let i = 0; i < zler.length; i++) {
      const px = dEksen.px(zler[i]);
      const py = dEksen.py(dler[i]);
      i ? aCtx.lineTo(px, py) : aCtx.moveTo(px, py);
    }
    aCtx.stroke();

    const dSec = acisalUzaklikMpc(seciliZ, evren);
    if (Number.isFinite(dSec) && dSec > 0) {
      dEksen.nokta(aCtx, seciliZ, dSec, '#8fd0ff', 5.5);
    }

    const zTepe = acisalUzaklikTepesiZ(evren);
    if (zTepe !== null && zTepe <= zMax) {
      const dT = acisalUzaklikMpc(zTepe, evren);
      if (Number.isFinite(dT)) {
        dEksen.nokta(aCtx, zTepe, dT, '#ff8f6b', 4.5);
        const tx = dEksen.px(zTepe);
        const ty = dEksen.py(dT);
        aCtx.font = YAZI_METIN;
        aCtx.fillStyle = '#ff8f6b';
        const solaYasla = tx > solW - 150;
        aCtx.textAlign = solaYasla ? 'right' : 'left';
        aCtx.fillText(`en küçük açı z=${trSayi(zTepe, 2)}`, tx + (solaYasla ? -8 : 8), Math.max(20, ty - 8));
      }
    }

    if (!dar) {
      const sagX = solW + 14;
      const sagW = w - sagX - 10;
      const ustH = Math.round(h * 0.44);

      aCtx.font = YAZI_METIN;
      aCtx.fillStyle = palet.metin;
      aCtx.textAlign = 'left';
      aCtx.fillText('Aynı boyda (30 kpc) galaksinin gökteki açısı', sagX, 20);
      const ornekZ = [0.5, seciliZ, 5.0];
      const refD = Math.max(100, acisalUzaklikMpc(0.5, evren) || 1200);
      ornekZ.forEach((zv, idx) => {
        const d = acisalUzaklikMpc(zv, evren);
        const gx = sagX + ((idx + 0.5) * sagW) / 3;
        const gy = 26 + ustH * 0.44;
        const yaricap = Number.isFinite(d) && d > 0 ? Math.max(6, Math.min(34, 24 * (refD / d))) : 6;
        aCtx.fillStyle = idx === 1 ? '#8fd0ff' : kaymaRengi(zv);
        aCtx.beginPath();
        aCtx.ellipse(gx, gy, yaricap, yaricap * 0.45, -0.25, 0, Math.PI * 2);
        aCtx.fill();
        aCtx.font = YAZI;
        aCtx.fillStyle = idx === 1 ? '#8fd0ff' : palet.soluk;
        aCtx.textAlign = 'center';
        aCtx.fillText(`z=${trSayi(zv, 1)}`, gx, gy + yaricap * 0.45 + 16);
      });

      const iaEksen = new Eksen({ x: [0, 1.4], y: [35, 46], bosluk: [ustH + 22, 12, 26, sagX + 40] });
      iaEksen.boyut(w, h);
      iaEksen.ciz(aCtx, palet, { izgara: false, etiket: true, xAd: 'z', yAd: 'μ' });
      iaEksen.egri(
        aCtx,
        (z) => {
          if (z <= 0.01) return NaN;
          const dL = parlaklikUzakligiMpc(z, evren);
          return Number.isFinite(dL) && dL > 0 ? 5 * Math.log10(dL) + 25 : NaN;
        },
        palet.vurgu || '#ffd27a',
        { n: 120 },
      );
      for (const p of tipIa) {
        iaEksen.nokta(aCtx, p.z, p.mu, '#8fd0ff', 3);
      }
      aCtx.font = YAZI;
      aCtx.fillStyle = palet.soluk;
      aCtx.textAlign = 'left';
      aCtx.fillText('Tip Ia (bugünkü değerlerden üretilmiş örnek)', sagX + 4, ustH + 14);
    }

    altNotEl.textContent = `Seçili z = ${trSayi(seciliZ, 2)} (grafiğe tıkla/sürükle). Aynı boydaki galaksi z arttıkça önce küçülür, d_A tepesinden sonra yeniden büyür. Tip Ia noktaları ${PLANCK_2018_KAYNAK} değerlerinden üretilmiş örnektir.`;
  }

  function hepsiniCiz() {
    palet = renkler(kok);
    fazCiz();
    olcekCiz();
    if (sekme === 'izgara') izgaraCiz();
    else if (sekme === 'uzayzaman') uzayZamanCiz();
    else galaksiBoyCiz();
  }

  const omGirdi = kok.querySelector<HTMLInputElement>('[data-g="Om"]')!;
  const omCikti = kok.querySelector<HTMLOutputElement>('[data-o="Om"]')!;
  const olGirdi = kok.querySelector<HTMLInputElement>('[data-g="OL"]')!;
  const olCikti = kok.querySelector<HTMLOutputElement>('[data-o="OL"]')!;
  const h0Girdi = kok.querySelector<HTMLInputElement>('[data-g="H0"]')!;
  const h0Cikti = kok.querySelector<HTMLOutputElement>('[data-o="H0"]')!;
  const wGirdi = kok.querySelector<HTMLInputElement>('[data-g="w"]')!;
  const wCikti = kok.querySelector<HTMLOutputElement>('[data-o="w"]')!;
  const hazirBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hazir]')];
  const sekmeBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-sekme]')];

  function kaydiriciGuncelle() {
    omGirdi.value = String(evren.Om);
    omCikti.textContent = trSayi(evren.Om, 2);
    olGirdi.value = String(evren.OL);
    olCikti.textContent = trSayi(evren.OL, 2);
    h0Girdi.value = String(evren.H0);
    h0Cikti.textContent = `${trSayi(evren.H0, 1)}`;
    wGirdi.value = String(evren.w);
    wCikti.textContent = trSayi(evren.w, 2);
  }

  function evrenDegisti(hazirAd: string | null = null) {
    hazirBtnler.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hazir === hazirAd)));
    kaydiriciGuncelle();
    yenidenHesapla();
    hepsiniCiz();
  }

  // 1) Faz düzleminde nokta sürükleme (setPointerCapture + getBoundingClientRect)
  let fazSurukle = false;
  function fazdanAl(e: PointerEvent) {
    const rect = fazTuval.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const om = Math.max(OM_MIN, Math.min(OM_MAKS, fazEksen.veriX(px)));
    const ol = Math.max(OL_MIN, Math.min(OL_MAKS, fazEksen.veriY(py)));
    evren.Om = Math.round(om * 100) / 100;
    evren.OL = Math.round(ol * 100) / 100;
    evrenDegisti(null);
  }
  fazTuval.addEventListener('pointerdown', (e) => {
    fazSurukle = true;
    fazTuval.setPointerCapture(e.pointerId);
    fazdanAl(e);
  });
  fazTuval.addEventListener('pointermove', (e) => {
    if (!fazSurukle) return;
    fazdanAl(e);
  });
  const fazBirak = () => {
    fazSurukle = false;
  };
  fazTuval.addEventListener('pointerup', fazBirak);
  fazTuval.addEventListener('pointercancel', fazBirak);

  // 2) Kaydırıcılar
  const sayiOku = (el: HTMLInputElement, min: number, max: number, vars: number) => {
    const x = Number(el.value);
    return Number.isFinite(x) ? Math.max(min, Math.min(max, x)) : vars;
  };
  omGirdi.addEventListener('input', () => {
    evren.Om = sayiOku(omGirdi, OM_MIN, OM_MAKS, VARSAYILAN_EVREN.Om);
    evrenDegisti(null);
  });
  olGirdi.addEventListener('input', () => {
    evren.OL = sayiOku(olGirdi, OL_MIN, OL_MAKS, VARSAYILAN_EVREN.OL);
    evrenDegisti(null);
  });
  h0Girdi.addEventListener('input', () => {
    evren.H0 = sayiOku(h0Girdi, 40, 100, VARSAYILAN_EVREN.H0);
    evrenDegisti(null);
  });
  wGirdi.addEventListener('input', () => {
    evren.w = sayiOku(wGirdi, -1.8, -0.3, -1);
    evrenDegisti(null);
  });

  // 3) Hazır evren düğmeleri
  const HAZIRLAR: Record<string, EvrenTarifi> = {
    planck: { ...VARSAYILAN_EVREN },
    madde: { H0: 70, Om: 1, Or: 0, OL: 0, w: -1 },
    kapali: { H0: 70, Om: 2, Or: 0, OL: 0, w: -1 },
    bos: { H0: 70, Om: 0, Or: 0, OL: 0, w: -1 },
    yirtilma: { H0: 67.4, Om: 0.315, Or: 9.2e-5, OL: 0.6849, w: -1.5 },
  };
  hazirBtnler.forEach((b) => {
    b.addEventListener('click', () => {
      const ad = b.dataset.hazir!;
      const hedef = HAZIRLAR[ad];
      if (!hedef) return;
      Object.assign(evren, hedef);
      evrenDegisti(ad);
    });
  });

  // 4) Alt görünüm sekmeleri
  let dongu: ReturnType<typeof donguKur> | null = null;
  sekmeBtnler.forEach((b) => {
    b.addEventListener('click', () => {
      sekme = b.dataset.sekme as AltSekme;
      sekmeBtnler.forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      if (sekme === 'izgara' && animAcik()) dongu?.baslat();
      else dongu?.durdur();
      hepsiniCiz();
    });
  });

  // 5) Alt tuval etkileşimi: ızgarada galaksiye tıklayınca merkez değişir; galaksi boyunda z seçilir
  let altSurukle = false;
  function altEtkilesim(e: PointerEvent, sadeceTik: boolean) {
    const rect = altTuval.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (sekme === 'izgara' && sadeceTik) {
      const aAn = izgaraOlcegi();
      const aralik = Math.min(rect.width, rect.height) * 0.14 * aAn;
      const cx = rect.width * 0.5;
      const cy = rect.height * 0.52;
      const mGal = izGalaksiler[merkezGalaksi];
      let enYakin = merkezGalaksi;
      let enKucuk = Infinity;
      for (let i = 0; i < izGalaksiler.length; i++) {
        const gx = cx + (izGalaksiler[i].x - mGal.x) * aralik;
        const gy = cy + (izGalaksiler[i].y - mGal.y) * aralik;
        const d = Math.hypot(px - gx, py - gy);
        if (d < enKucuk) {
          enKucuk = d;
          enYakin = i;
        }
      }
      if (enKucuk < Math.max(36, aralik * 0.6)) {
        merkezGalaksi = enYakin;
        izgaraCiz();
      }
    } else if (sekme === 'galaksi') {
      const solW = rect.width < 560 ? rect.width : Math.round(rect.width * 0.56);
      if (px >= 58 && px <= solW - 14) {
        const oran = (px - 58) / Math.max(1, solW - 14 - 58);
        seciliZ = Math.max(0.05, Math.min(6, oran * 6));
        galaksiBoyCiz();
      }
    }
  }
  altTuval.addEventListener('pointerdown', (e) => {
    altSurukle = true;
    altTuval.setPointerCapture(e.pointerId);
    altEtkilesim(e, true);
  });
  altTuval.addEventListener('pointermove', (e) => {
    if (!altSurukle) return;
    altEtkilesim(e, false);
  });
  const altBirak = () => {
    altSurukle = false;
  };
  altTuval.addEventListener('pointerup', altBirak);
  altTuval.addEventListener('pointercancel', altBirak);

  const paletDinle = () => hepsiniCiz();
  window.addEventListener('uzayli:palet', paletDinle);

  kaydiriciGuncelle();
  yenidenHesapla();
  hepsiniCiz();

  const ro = new ResizeObserver(hepsiniCiz);
  ro.observe(fazTuval);
  ro.observe(olcekTuval);
  ro.observe(altTuval);

  dongu = donguKur({
    eleman: kok,
    otomatik: animAcik() && sekme === 'izgara',
    adim: (dt) => {
      if (sekme !== 'izgara') return;
      izZaman = (izZaman + dt * 0.12) % 1;
      isinYayilma = (isinYayilma + dt * 0.28) % 1;
      izgaraCiz();
    },
  });

  ayrilirkenYap(() => {
    dongu?.durdur();
    ro.disconnect();
    window.removeEventListener('uzayli:palet', paletDinle);
  });
}
