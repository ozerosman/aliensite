// Çift sarkaç sahnesi: üst üste iki sarkaç, sönen izler, sürükleyip bırakma ve logaritmik fark grafiği.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla } from '../sim';
import {
  DER_RAD,
  RAD_DER,
  SABIT_DT,
  VARSAYILAN_PARAM,
  aciFarki,
  ilerlet,
  konumlar,
  type CiftSarkacDurum,
} from './cift-sarkac';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const IKINCI = '#7fb2ff'; // ikinci sarkaç: birincinin sıcak renginden ayrılsın
const EN_COK_IZ = 220;
const EN_COK_GRAFIK = 600;
const ORNEK_ARALIGI = 0.05; // s

interface Nokta {
  x: number;
  y: number;
}

function trSayi(x: number, basamak = 1): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

/** Takla atınca açı büyür; yazıda −180…180 arası göster. */
const sar = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)) * RAD_DER;

export function kur(kok: HTMLElement): void {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const grafikTuval = kok.querySelector<HTMLCanvasElement>('[data-grafik]')!;
  const ctx = tuval.getContext('2d')!;
  const gCtx = grafikTuval.getContext('2d')!;

  const birakBtn = kok.querySelector<HTMLButtonElement>('[data-is="birak"]')!;
  const durBtn = kok.querySelector<HTMLButtonElement>('[data-is="dur"]')!;
  const bastanBtn = kok.querySelector<HTMLButtonElement>('[data-is="bastan"]')!;
  const farkBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-fark]')];

  let baslangicT1 = 120 * DER_RAD;
  let baslangicT2 = 120 * DER_RAD;
  let farkDerece = 0.1;

  let durumA: CiftSarkacDurum = { t1: baslangicT1, w1: 0, t2: baslangicT2, w2: 0 };
  let durumB: CiftSarkacDurum = { t1: baslangicT1 + farkDerece * DER_RAD, w1: 0, t2: baslangicT2, w2: 0 };
  let sure = 0;
  let birikim = 0;
  let sonrakiOrnek = 0;

  let izA: Nokta[] = [];
  let izB: Nokta[] = [];
  let farkGecmisi: { t: number; f: number }[] = [];

  // Tuval geometri önbelleği (sürükleme için)
  let askiX = 0;
  let askiY = 0;
  let olcek = 100;
  let suruklenen: 1 | 2 | null = null;
  let aktifIsaretci: number | null = null;

  function sifirla(yeniBaslangic = false) {
    if (!yeniBaslangic) {
      durumA = { t1: baslangicT1, w1: 0, t2: baslangicT2, w2: 0 };
    }
    durumB = { t1: durumA.t1 + farkDerece * DER_RAD, w1: 0, t2: durumA.t2, w2: 0 };
    sure = 0;
    birikim = 0;
    sonrakiOrnek = 0;
    izA = [];
    izB = [];
    const ilkFark = aciFarki(durumA, durumB);
    farkGecmisi = ilkFark > 0 ? [{ t: 0, f: ilkFark }] : [];
    ciz();
  }

  function dugmeDurumu(oynuyor: boolean) {
    birakBtn.setAttribute('aria-pressed', String(oynuyor));
    durBtn.setAttribute('aria-pressed', String(!oynuyor));
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    adim: (dt) => {
      if (suruklenen !== null) return;
      const rA = ilerlet(durumA, dt, birikim, SABIT_DT, VARSAYILAN_PARAM);
      const rB = ilerlet(durumB, dt, birikim, SABIT_DT, VARSAYILAN_PARAM);
      durumA = rA.durum;
      durumB = rB.durum;
      birikim = rA.birikim;
      sure += rA.adim * SABIT_DT;

      const kA = konumlar(durumA, VARSAYILAN_PARAM);
      const kB = konumlar(durumB, VARSAYILAN_PARAM);
      izA.push({ x: kA.x2, y: kA.y2 });
      izB.push({ x: kB.x2, y: kB.y2 });
      if (izA.length > EN_COK_IZ) izA.shift();
      if (izB.length > EN_COK_IZ) izB.shift();

      if (sure >= sonrakiOrnek) {
        sonrakiOrnek = sure + ORNEK_ARALIGI;
        const f = aciFarki(durumA, durumB);
        if (f > 0) {
          farkGecmisi.push({ t: sure, f });
          if (farkGecmisi.length > EN_COK_GRAFIK) farkGecmisi.shift();
        }
      }
      ciz();
    },
    degisince: dugmeDurumu,
  });

  function izCiz(iz: Nokta[], renk: string, enYuksekSaydamlik: number) {
    if (iz.length < 2) return;
    ctx.save();
    ctx.strokeStyle = renk;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const n = iz.length;
    for (let i = 1; i < n; i++) {
      const oran = i / n;
      ctx.globalAlpha = oran * oran * enYuksekSaydamlik;
      ctx.beginPath();
      ctx.moveTo(askiX + iz[i - 1].x * olcek, askiY + iz[i - 1].y * olcek);
      ctx.lineTo(askiX + iz[i].x * olcek, askiY + iz[i].y * olcek);
      ctx.stroke();
    }
    ctx.restore();
  }

  function sarkacCiz(d: CiftSarkacDurum, renk: string, saydamlik: number, soluk: string) {
    const k = konumlar(d, VARSAYILAN_PARAM);
    const x1 = askiX + k.x1 * olcek;
    const y1 = askiY + k.y1 * olcek;
    const x2 = askiX + k.x2 * olcek;
    const y2 = askiY + k.y2 * olcek;

    ctx.save();
    ctx.globalAlpha = saydamlik;
    ctx.strokeStyle = saydamlik < 0.9 ? renk : soluk;
    ctx.lineWidth = saydamlik < 0.9 ? 2 : 2.5;
    ctx.beginPath();
    ctx.moveTo(askiX, askiY);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.fillStyle = renk;
    ctx.beginPath();
    ctx.arc(x1, y1, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x2, y2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function ciz() {
    const r = renkler(kok);

    // 1. Ana sahne
    const [w, h] = tuvalHazirla(tuval, ctx);
    askiX = w * 0.5;
    askiY = h * 0.48;
    olcek = Math.min(w * 0.44, h * 0.44) / (VARSAYILAN_PARAM.l1 + VARSAYILAN_PARAM.l2);

    // Düşey referans çizgisi
    ctx.save();
    ctx.strokeStyle = r.cizgi;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(askiX, askiY);
    ctx.lineTo(askiX, askiY + 2 * olcek + 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Askı noktası
    ctx.fillStyle = r.soluk;
    ctx.beginPath();
    ctx.arc(askiX, askiY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // İzler ve sarkaçlar (B altta yarı saydam, A üstte parlak)
    if (farkDerece > 0) {
      izCiz(izB, IKINCI, 0.6);
    }
    izCiz(izA, r.vurgu, 0.8);

    if (farkDerece > 0) {
      sarkacCiz(durumB, IKINCI, 0.75, r.soluk);
    }
    sarkacCiz(durumA, r.vurgu, 1, r.metin);

    // Köşe bilgisi (en az 14 px, çakışmasız)
    ctx.save();
    ctx.font = YAZI;
    ctx.fillStyle = r.soluk;
    ctx.textAlign = 'left';
    ctx.fillText(
      `θ₁ = ${trSayi(sar(durumA.t1), 0)}°  θ₂ = ${trSayi(sar(durumA.t2), 0)}°`,
      12,
      22,
    );
    ctx.textAlign = 'right';
    ctx.fillText(`t = ${trSayi(sure, 1)} s`, w - 12, 22);
    if (!dongu.oynuyor && sure === 0) {
      ctx.textAlign = 'left';
      ctx.fillText('Topları sürükleyip bırakabilirsin', 12, h - 12);
    }
    ctx.restore();

    // 2. Logaritmik açı farkı grafiği
    const [gw, gh] = tuvalHazirla(grafikTuval, gCtx);
    const sol = 62;
    const sag = gw - 16;
    const ust = 24;
    const alt = gh - 28;
    const gW = Math.max(10, sag - sol);
    const gH = Math.max(10, alt - ust);

    gCtx.save();
    gCtx.font = YAZI;

    // Eksen başlığı
    gCtx.fillStyle = r.soluk;
    gCtx.textAlign = 'left';
    gCtx.fillText('Açı farkı (rad, log)', sol, 16);

    const logMin = -6;
    const logMax = 1;
    const pyLog = (f: number) => {
      const lv = Math.max(logMin, Math.min(logMax, Math.log10(Math.max(f, 1e-12))));
      return alt - ((lv - logMin) / (logMax - logMin)) * gH;
    };

    // Yatay ızgara ve üs etiketleri (çakışmasın diye 2'şer)
    const usler = [-6, -4, -2, 0];
    const usYazi: Record<number, string> = { [-6]: '10⁻⁶', [-4]: '10⁻⁴', [-2]: '10⁻²', [0]: '1' };
    gCtx.lineWidth = 1;
    for (const u of usler) {
      const y = Math.round(alt - ((u - logMin) / (logMax - logMin)) * gH) + 0.5;
      gCtx.strokeStyle = r.cizgi;
      gCtx.globalAlpha = 0.5;
      gCtx.beginPath();
      gCtx.moveTo(sol, y);
      gCtx.lineTo(sag, y);
      gCtx.stroke();
      gCtx.globalAlpha = 1;
      gCtx.fillStyle = r.soluk;
      gCtx.textAlign = 'right';
      gCtx.fillText(usYazi[u], sol - 8, y + 5);
    }

    // Eksen çerçevesi
    gCtx.strokeStyle = r.soluk;
    gCtx.beginPath();
    gCtx.moveTo(sol, ust);
    gCtx.lineTo(sol, alt);
    gCtx.lineTo(sag, alt);
    gCtx.stroke();

    const tMin = farkGecmisi.length > 0 ? farkGecmisi[0].t : 0;
    const tMax = Math.max(tMin + 10, sure);
    const px = (t: number) => sol + ((t - tMin) / (tMax - tMin)) * gW;

    // Zaman uç etiketleri
    gCtx.fillStyle = r.soluk;
    gCtx.textAlign = 'left';
    gCtx.fillText(`${trSayi(tMin, 0)} s`, sol, gh - 8);
    gCtx.textAlign = 'right';
    gCtx.fillText(`${trSayi(tMax, 0)} s`, sag, gh - 8);

    if (farkDerece === 0) {
      gCtx.textAlign = 'center';
      gCtx.fillStyle = r.soluk;
      gCtx.fillText('Başlangıç farkı 0° — iki sarkaç özdeş', sol + gW / 2, ust + gH / 2 + 5);
    } else if (farkGecmisi.length > 1) {
      gCtx.strokeStyle = r.vurgu;
      gCtx.lineWidth = 2;
      gCtx.beginPath();
      for (let i = 0; i < farkGecmisi.length; i++) {
        const x = px(farkGecmisi[i].t);
        const y = pyLog(farkGecmisi[i].f);
        i === 0 ? gCtx.moveTo(x, y) : gCtx.lineTo(x, y);
      }
      gCtx.stroke();
    }
    gCtx.restore();
  }

  // İşaretçi (fare/dokunmatik) ile sürükleme
  function tuvalKonum(e: PointerEvent): [number, number] {
    const rect = tuval.getBoundingClientRect();
    const sx = rect.width > 0 ? tuval.clientWidth / rect.width : 1;
    const sy = rect.height > 0 ? tuval.clientHeight / rect.height : 1;
    return [(e.clientX - rect.left) * sx, (e.clientY - rect.top) * sy];
  }

  function pointerDown(e: PointerEvent) {
    if (aktifIsaretci !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const [x, y] = tuvalKonum(e);
    const k = konumlar(durumA, VARSAYILAN_PARAM);
    const x1 = askiX + k.x1 * olcek;
    const y1 = askiY + k.y1 * olcek;
    const x2 = askiX + k.x2 * olcek;
    const y2 = askiY + k.y2 * olcek;

    const d2 = Math.hypot(x - x2, y - y2);
    const d1 = Math.hypot(x - x1, y - y1);
    const esik = 36;
    if (d2 <= esik && d2 <= d1) {
      suruklenen = 2;
    } else if (d1 <= esik) {
      suruklenen = 1;
    } else {
      return;
    }
    // sallanırken tutulursa öbür top da bulunduğu yerde kalsın
    baslangicT1 = durumA.t1;
    baslangicT2 = durumA.t2;
    aktifIsaretci = e.pointerId;
    tuval.setPointerCapture(e.pointerId);
    dongu.durdur();
    e.preventDefault();
  }

  function pointerMove(e: PointerEvent) {
    if (aktifIsaretci !== e.pointerId || suruklenen === null) return;
    const [x, y] = tuvalKonum(e);
    if (suruklenen === 1) {
      baslangicT1 = Math.atan2(x - askiX, y - askiY);
      durumA = { t1: baslangicT1, w1: 0, t2: baslangicT2, w2: 0 };
    } else {
      const x1 = askiX + VARSAYILAN_PARAM.l1 * Math.sin(durumA.t1) * olcek;
      const y1 = askiY + VARSAYILAN_PARAM.l1 * Math.cos(durumA.t1) * olcek;
      baslangicT2 = Math.atan2(x - x1, y - y1);
      durumA = { t1: baslangicT1, w1: 0, t2: baslangicT2, w2: 0 };
    }
    sifirla(true);
  }

  function pointerUp(e: PointerEvent) {
    if (aktifIsaretci !== e.pointerId) return;
    aktifIsaretci = null;
    suruklenen = null;
    if (animAcik()) dongu.baslat();
  }

  tuval.style.touchAction = 'none';
  tuval.addEventListener('pointerdown', pointerDown);
  tuval.addEventListener('pointermove', pointerMove);
  tuval.addEventListener('pointerup', pointerUp);
  tuval.addEventListener('pointercancel', pointerUp);

  const birakTikla = () => {
    if (document.documentElement.dataset.anim === 'kapali') return;
    dongu.baslat();
  };
  const durTikla = () => dongu.durdur();
  const bastanTikla = () => sifirla(false);

  birakBtn.addEventListener('click', birakTikla);
  durBtn.addEventListener('click', durTikla);
  bastanBtn.addEventListener('click', bastanTikla);

  const farkDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of farkBtnler) {
    const fn = () => {
      farkDerece = Number(btn.dataset.fark);
      for (const b of farkBtnler) b.setAttribute('aria-pressed', String(b === btn));
      sifirla(false);
    };
    btn.addEventListener('click', fn);
    farkDinleyiciler.push([btn, fn]);
  }

  const yenidenCiz = () => ciz();
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', yenidenCiz);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    tuval.removeEventListener('pointerdown', pointerDown);
    tuval.removeEventListener('pointermove', pointerMove);
    tuval.removeEventListener('pointerup', pointerUp);
    tuval.removeEventListener('pointercancel', pointerUp);
    birakBtn.removeEventListener('click', birakTikla);
    durBtn.removeEventListener('click', durTikla);
    bastanBtn.removeEventListener('click', bastanTikla);
    for (const [b, fn] of farkDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', yenidenCiz);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  sifirla(false);
}
