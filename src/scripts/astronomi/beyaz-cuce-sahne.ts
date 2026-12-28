// Beyaz cüce sahnesi: aynı ölçekte beyaz cüce + Dünya, yarıçap-kütle eğrisi (görelilikli ve
// "hız sınırı olmasaydı" kesikli eğri), içten dışa yoğunluk ve elektron Fermi hızı kesiti.
import { ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  R_DUNYA_KM,
  chandrasekharSiniri,
  goreliliksizYaricapKm,
  kutledenYaricap,
  yildizCoz,
  type BeyazCuceSonuc,
} from './beyaz-cuce';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const M_MIN = 0.1;
const M_MAX = 1.45;
const M_HIZ = 0.14; // "Madde ekle" basılıyken saniyede eklenen Güneş kütlesi
const R_GRAFIK_MAKS = 22000; // km
const OLCEK_MAKS_KM = 20500; // yıldız-Dünya karşılaştırma sahnesinde sabit ölçek (küçülme net görünsün)
const KESIKLI = [6, 4];
const DUZ: number[] = [];
const UST_RAKAM = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

function ustYaz(n: number): string {
  const s = String(Math.abs(n));
  let out = n < 0 ? '⁻' : '';
  for (let i = 0; i < s.length; i++) out += UST_RAKAM[s.charCodeAt(i) - 48] ?? s[i];
  return out;
}

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function trTam(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger);
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

export function kur(kok: HTMLElement): void {
  const sahneTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="sahne"]')!;
  const sCtx = sahneTuval.getContext('2d')!;
  const mrTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="mr"]')!;
  const mrCtx = mrTuval.getContext('2d')!;
  const kesitTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="kesit"]')!;
  const kCtx = kesitTuval.getContext('2d')!;

  const mGirdi = kok.querySelector<HTMLInputElement>('[data-g="M"]')!;
  const mCikti = kok.querySelector<HTMLOutputElement>('[data-o="M"]')!;
  const ekleBtn = kok.querySelector<HTMLButtonElement>('[data-is="ekle"]')!;
  const sifirlaBtn = kok.querySelector<HTMLButtonElement>('[data-is="sifirla"]')!;
  const sinirEl = kok.querySelector<HTMLElement>('[data-sinir]')!;

  const rBilgi = kok.querySelector<HTMLElement>('[data-s="R"]')!;
  const rhoBilgi = kok.querySelector<HTMLElement>('[data-s="rho"]')!;
  const vcBilgi = kok.querySelector<HTMLElement>('[data-s="vc"]')!;

  let palet: Renkler = renkler(kok);
  const mCh = chandrasekharSiniri(2);

  // Yarıçap-kütle eğrisini başlangıçta bir kez hesapla (kare başına hesap/ayırma yok)
  const EGRI_N = 64;
  const egriM = new Float32Array(EGRI_N);
  const egriR = new Float32Array(EGRI_N);
  for (let i = 0; i < EGRI_N; i++) {
    const logRho = 7.4 + ((14.6 - 7.4) * i) / (EGRI_N - 1);
    const s = yildizCoz(10 ** logRho, 2, 0);
    egriM[i] = s.kutleGunes;
    egriR[i] = s.yaricapKm;
  }

  const NR_N = 80;
  const nrM = new Float32Array(NR_N);
  const nrR = new Float32Array(NR_N);
  for (let i = 0; i < NR_N; i++) {
    const m = 0.08 + ((1.6 - 0.08) * i) / (NR_N - 1);
    nrM[i] = m;
    nrR[i] = goreliliksizYaricapKm(m, 2);
  }

  const mrEksen = new Eksen({ x: [0, 1.6], y: [0, R_GRAFIK_MAKS], bosluk: [26, 14, 28, 54] });
  const kEksen = new Eksen({ x: [0, 1], y: [0, 1], bosluk: [26, 14, 28, 44] });

  let kutle = sinirliSayi(mGirdi.value, M_MIN, M_MAX, 0.6);
  let yildiz: BeyazCuceSonuc = kutledenYaricap(kutle, 2, 64);
  let ekleniyor = false;

  function bilimsel(x: number): string {
    const us = Math.floor(Math.log10(x));
    const katsayi = x / 10 ** us;
    return `${trSayi(katsayi, 2)} × 10${ustYaz(us)}`;
  }

  function kutleAyarla(yeniM: number) {
    kutle = Math.max(M_MIN, Math.min(M_MAX, yeniM));
    mGirdi.value = kutle.toFixed(3);
    yildiz = kutledenYaricap(kutle, 2, 64);

    mCikti.textContent = `${trSayi(kutle, 2)} M☉`;
    rBilgi.textContent = `${trTam(yildiz.yaricapKm)} km (${trSayi(yildiz.yaricapKm / R_DUNYA_KM, 2)} R⊕)`;
    rhoBilgi.textContent = `${bilimsel(yildiz.merkezRho)} kg/m³`;
    vcBilgi.textContent = `%${trSayi(yildiz.merkezVOran * 100, 1)} c`;

    const sinirda = kutle >= M_MAX - 1e-4;
    sinirEl.hidden = !sinirda;
    if (sinirda && ekleniyor) {
      ekleniyor = false;
      ekleBtn.setAttribute('aria-pressed', 'false');
      dongu.durdur();
    }
    hepsiniCiz();
  }

  function sahneCiz() {
    const [w, h] = tuvalHazirla(sahneTuval, sCtx);
    if (w < 100 || h < 100) return;

    sCtx.fillStyle = '#070b14';
    sCtx.fillRect(0, 0, w, h);

    // Sabit ölçek: kütle arttıkça yıldızın Dünya'nın yanında nasıl küçüldüğü birebir görünsün
    const maksCizimR = Math.min(w * 0.27, (h - 60) * 0.42);
    const pxPerKm = maksCizimR / OLCEK_MAKS_KM;

    const rYildiz = Math.max(4, yildiz.yaricapKm * pxPerKm);
    const rDunya = Math.max(4, R_DUNYA_KM * pxPerKm);

    const yMerkez = h * 0.52;
    const xYildiz = w * 0.36;
    const xDunya = w * 0.78;

    sCtx.save();

    // Beyaz cüce (içten dışa yoğunluk profiliyle parıltı; renk hesaptan çıkmaz, notta belirtilir)
    const grad = sCtx.createRadialGradient(xYildiz - rYildiz * 0.18, yMerkez - rYildiz * 0.18, rYildiz * 0.05, xYildiz, yMerkez, rYildiz);
    grad.addColorStop(0, '#f4f8ff');
    grad.addColorStop(0.65, '#bed8ff');
    grad.addColorStop(1, '#5882be');
    sCtx.fillStyle = grad;
    sCtx.beginPath();
    sCtx.arc(xYildiz, yMerkez, rYildiz, 0, Math.PI * 2);
    sCtx.fill();

    // Merkezde elektron hızı yüksekse (v_F/c > 0,85) ince uyarı halkası
    if (yildiz.merkezVOran > 0.85) {
      sCtx.strokeStyle = palet.sicak || '#ffb86c';
      sCtx.lineWidth = 2;
      sCtx.beginPath();
      sCtx.arc(xYildiz, yMerkez, rYildiz + 4, 0, Math.PI * 2);
      sCtx.stroke();
    }

    // Dünya (aynı ölçekte!)
    const dGrad = sCtx.createRadialGradient(xDunya - rDunya * 0.22, yMerkez - rDunya * 0.22, rDunya * 0.1, xDunya, yMerkez, rDunya);
    dGrad.addColorStop(0, '#6dc6f8');
    dGrad.addColorStop(0.7, '#2d72b8');
    dGrad.addColorStop(1, '#173862');
    sCtx.fillStyle = dGrad;
    sCtx.beginPath();
    sCtx.arc(xDunya, yMerkez, rDunya, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.strokeStyle = 'rgba(180, 220, 255, 0.5)';
    sCtx.lineWidth = 1;
    sCtx.stroke();

    // Etiketler (14 px, çakışmasız)
    sCtx.font = YAZI;
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'top';
    sCtx.fillStyle = '#edf3ff';
    const etiketY = Math.min(h - 24, yMerkez + Math.max(rYildiz, rDunya) + 12);
    sCtx.fillText('Beyaz cüce', xYildiz, etiketY);
    sCtx.fillStyle = '#9ec7f5';
    sCtx.fillText(w >= 360 ? 'Dünya (6 371 km)' : 'Dünya', xDunya, etiketY);

    // Üst sol ölçek bilgisi
    sCtx.textAlign = 'left';
    sCtx.fillStyle = palet.soluk || '#9eb0c8';
    sCtx.fillText('Aynı ölçekte karşılaştırma', 10, 8);
    if (kutle >= M_MAX - 1e-4) {
      sCtx.textAlign = 'right';
      sCtx.fillStyle = palet.sicak || '#ffb86c';
      sCtx.fillText('Sınıra ulaşıldı', w - 10, 8);
    }

    sCtx.restore();
  }

  const MR_X_ISARET = [0, 0.5, 1.0, 1.5];
  const MR_Y_ISARET = [0, 10000, 20000];

  function mrCiz() {
    const [w, h] = tuvalHazirla(mrTuval, mrCtx);
    if (w < 100 || h < 80) return;
    mrEksen.boyut(w, h);

    mrCtx.save();
    mrCtx.font = YAZI;
    mrCtx.lineWidth = 1;

    for (let i = 0; i < MR_X_ISARET.length; i++) {
      const v = MR_X_ISARET[i];
      const px = Math.round(mrEksen.px(v)) + 0.5;
      mrCtx.strokeStyle = palet.cizgi;
      mrCtx.globalAlpha = 0.45;
      mrCtx.beginPath();
      mrCtx.moveTo(px, mrEksen.ust);
      mrCtx.lineTo(px, mrEksen.alt);
      mrCtx.stroke();
      mrCtx.globalAlpha = 1;
      mrCtx.fillStyle = palet.soluk;
      mrCtx.textAlign = i === 0 ? 'left' : i === MR_X_ISARET.length - 1 ? 'right' : 'center';
      mrCtx.textBaseline = 'top';
      mrCtx.fillText(trSayi(v, 1), px, mrEksen.alt + 5);
    }
    for (let i = 0; i < MR_Y_ISARET.length; i++) {
      const v = MR_Y_ISARET[i];
      const py = Math.round(mrEksen.py(v)) + 0.5;
      mrCtx.strokeStyle = palet.cizgi;
      mrCtx.globalAlpha = 0.45;
      mrCtx.beginPath();
      mrCtx.moveTo(mrEksen.sol, py);
      mrCtx.lineTo(mrEksen.sag, py);
      mrCtx.stroke();
      mrCtx.globalAlpha = 1;
      mrCtx.fillStyle = palet.soluk;
      mrCtx.textAlign = 'right';
      mrCtx.textBaseline = 'middle';
      mrCtx.fillText(v === 0 ? '0' : `${v / 1000} bin`, mrEksen.sol - 6, py);
    }

    mrCtx.strokeStyle = palet.soluk;
    mrCtx.beginPath();
    mrCtx.moveTo(mrEksen.sol, Math.round(mrEksen.alt) + 0.5);
    mrCtx.lineTo(mrEksen.sag, Math.round(mrEksen.alt) + 0.5);
    mrCtx.moveTo(Math.round(mrEksen.sol) + 0.5, mrEksen.ust);
    mrCtx.lineTo(Math.round(mrEksen.sol) + 0.5, mrEksen.alt);
    mrCtx.stroke();

    // Chandrasekhar sınırı düşey çizgisi
    const chPx = Math.round(mrEksen.px(mCh)) + 0.5;
    mrCtx.strokeStyle = palet.sicak || '#ffb86c';
    mrCtx.setLineDash(KESIKLI);
    mrCtx.beginPath();
    mrCtx.moveTo(chPx, mrEksen.ust);
    mrCtx.lineTo(chPx, mrEksen.alt);
    mrCtx.stroke();

    // "Hız sınırı olmasaydı" (P ∝ ρ^(5/3)) kesikli eğrisi
    mrCtx.strokeStyle = palet.soluk;
    mrCtx.lineWidth = 1.6;
    mrCtx.beginPath();
    let kalem = false;
    for (let i = 0; i < NR_N; i++) {
      if (nrR[i] > R_GRAFIK_MAKS) continue;
      const px = mrEksen.px(nrM[i]);
      const py = mrEksen.py(nrR[i]);
      if (!kalem) {
        mrCtx.moveTo(px, py);
        kalem = true;
      } else {
        mrCtx.lineTo(px, py);
      }
    }
    mrCtx.stroke();
    mrCtx.setLineDash(DUZ);

    // Görelilikli gerçek beyaz cüce eğrisi
    mrCtx.strokeStyle = palet.vurgu || '#78c8ff';
    mrCtx.lineWidth = 2.4;
    mrCtx.beginPath();
    kalem = false;
    for (let i = 0; i < EGRI_N; i++) {
      if (egriR[i] > R_GRAFIK_MAKS) continue;
      const px = mrEksen.px(egriM[i]);
      const py = mrEksen.py(egriR[i]);
      if (!kalem) {
        mrCtx.moveTo(px, py);
        kalem = true;
      } else {
        mrCtx.lineTo(px, py);
      }
    }
    mrCtx.stroke();

    // Mevcut yıldız noktası
    if (yildiz.yaricapKm <= R_GRAFIK_MAKS) {
      mrEksen.nokta(mrCtx, yildiz.kutleGunes, yildiz.yaricapKm, palet.sicak || '#ffb86c', 5);
    }

    // Başlıklar (14 px)
    mrCtx.fillStyle = palet.metin;
    mrCtx.textAlign = 'left';
    mrCtx.textBaseline = 'top';
    mrCtx.fillText('R (km)', mrEksen.sol + 4, 4);
    if (mrEksen.sag - mrEksen.sol >= 145) {
      mrCtx.textAlign = 'right';
      mrCtx.fillStyle = palet.soluk;
      mrCtx.fillText('Kütle (M☉)', mrEksen.sag, 4);
    }
    if (w >= 260) {
      mrCtx.textAlign = 'right';
      mrCtx.fillStyle = palet.soluk;
      mrCtx.fillText('-- hız sınırı yok', chPx - 6, mrEksen.ust + 4);
      mrCtx.fillStyle = palet.sicak || '#ffb86c';
      mrCtx.fillText(`MCh = ${trSayi(mCh, 2)}`, chPx - 6, mrEksen.ust + 22);
    }
    mrCtx.restore();
  }

  const K_X_ISARET = [0, 0.5, 1];
  const K_Y_ISARET = [0, 0.5, 1];

  function kesitCiz() {
    const [w, h] = tuvalHazirla(kesitTuval, kCtx);
    if (w < 100 || h < 80) return;
    kEksen.boyut(w, h);

    kCtx.save();
    kCtx.font = YAZI;
    kCtx.lineWidth = 1;

    for (let i = 0; i < K_X_ISARET.length; i++) {
      const v = K_X_ISARET[i];
      const px = Math.round(kEksen.px(v)) + 0.5;
      kCtx.strokeStyle = palet.cizgi;
      kCtx.globalAlpha = 0.45;
      kCtx.beginPath();
      kCtx.moveTo(px, kEksen.ust);
      kCtx.lineTo(px, kEksen.alt);
      kCtx.stroke();
      kCtx.globalAlpha = 1;
      kCtx.fillStyle = palet.soluk;
      kCtx.textAlign = i === 0 ? 'left' : i === K_X_ISARET.length - 1 ? 'right' : 'center';
      kCtx.textBaseline = 'top';
      kCtx.fillText(i === 0 ? 'Merkez' : i === 2 ? 'Yüzey' : '0,5 R', px, kEksen.alt + 5);
    }
    for (let i = 0; i < K_Y_ISARET.length; i++) {
      const v = K_Y_ISARET[i];
      const py = Math.round(kEksen.py(v)) + 0.5;
      kCtx.strokeStyle = palet.cizgi;
      kCtx.globalAlpha = 0.45;
      kCtx.beginPath();
      kCtx.moveTo(kEksen.sol, py);
      kCtx.lineTo(kEksen.sag, py);
      kCtx.stroke();
      kCtx.globalAlpha = 1;
      kCtx.fillStyle = palet.soluk;
      kCtx.textAlign = 'right';
      kCtx.textBaseline = 'middle';
      kCtx.fillText(trSayi(v, 1), kEksen.sol - 6, py);
    }

    kCtx.strokeStyle = palet.soluk;
    kCtx.beginPath();
    kCtx.moveTo(kEksen.sol, Math.round(kEksen.alt) + 0.5);
    kCtx.lineTo(kEksen.sag, Math.round(kEksen.alt) + 0.5);
    kCtx.moveTo(Math.round(kEksen.sol) + 0.5, kEksen.ust);
    kCtx.lineTo(Math.round(kEksen.sol) + 0.5, kEksen.alt);
    kCtx.stroke();

    // v = c sınırı üst çizgide vurgulu
    const yC = Math.round(kEksen.py(1)) + 0.5;
    kCtx.strokeStyle = palet.sicak || '#ffb86c';
    kCtx.setLineDash(KESIKLI);
    kCtx.beginPath();
    kCtx.moveTo(kEksen.sol, yC);
    kCtx.lineTo(kEksen.sag, yC);
    kCtx.stroke();
    kCtx.setLineDash(DUZ);

    const prof = yildiz.profil;
    if (prof.length > 1) {
      // Yoğunluk profili ρ/ρ_c
      kCtx.strokeStyle = palet.vurgu2 || '#8fa8ff';
      kCtx.lineWidth = 2;
      kCtx.beginPath();
      for (let i = 0; i < prof.length; i++) {
        const px = kEksen.px(prof[i].rOran);
        const py = kEksen.py(prof[i].rhoOran);
        if (i === 0) kCtx.moveTo(px, py);
        else kCtx.lineTo(px, py);
      }
      kCtx.stroke();

      // Elektron Fermi hızı v_F / c (asıl neden: merkezde 1'e yaklaşır!)
      kCtx.strokeStyle = palet.sicak || '#ffb86c';
      kCtx.lineWidth = 2.6;
      kCtx.beginPath();
      for (let i = 0; i < prof.length; i++) {
        const px = kEksen.px(prof[i].rOran);
        const py = kEksen.py(prof[i].vOran);
        if (i === 0) kCtx.moveTo(px, py);
        else kCtx.lineTo(px, py);
      }
      kCtx.stroke();
    }

    // Üst başlık (14 px)
    kCtx.textBaseline = 'top';
    kCtx.textAlign = 'left';
    kCtx.fillStyle = palet.sicak || '#ffb86c';
    kCtx.fillText('v/c (elektron)', kEksen.sol + 4, 4);
    if (kEksen.sag - kEksen.sol >= 195) {
      kCtx.textAlign = 'right';
      kCtx.fillStyle = palet.vurgu2 || '#8fa8ff';
      kCtx.fillText('ρ/ρ₀ (yoğunluk)', kEksen.sag, 4);
    }

    kCtx.restore();
  }

  function hepsiniCiz() {
    sahneCiz();
    mrCiz();
    kesitCiz();
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (gecen) => {
      if (!ekleniyor || document.documentElement.dataset.anim === 'kapali') {
        ekleniyor = false;
        ekleBtn.setAttribute('aria-pressed', 'false');
        dongu.durdur();
        return;
      }
      kutleAyarla(kutle + gecen * M_HIZ);
    },
  });

  // ================================================================ ETKİLEŞİM
  const mDegis = () => {
    kutleAyarla(sinirliSayi(mGirdi.value, M_MIN, M_MAX, 0.6));
  };

  let eklePointerId: number | null = null;
  const ekleDown = (e: PointerEvent) => {
    if (kutle >= M_MAX - 1e-4) return;
    if (document.documentElement.dataset.anim === 'kapali') {
      // Hareket kapalıyken tek tıklamayla küçük adım ekle
      kutleAyarla(kutle + 0.05);
      return;
    }
    eklePointerId = e.pointerId;
    ekleBtn.setPointerCapture(e.pointerId);
    ekleniyor = true;
    ekleBtn.setAttribute('aria-pressed', 'true');
    dongu.baslat();
  };
  const ekleUp = (e: PointerEvent) => {
    if (eklePointerId !== null && e.pointerId === eklePointerId) {
      if (ekleBtn.hasPointerCapture(e.pointerId)) ekleBtn.releasePointerCapture(e.pointerId);
      eklePointerId = null;
    }
    ekleniyor = false;
    ekleBtn.setAttribute('aria-pressed', 'false');
    dongu.durdur();
  };
  const ekleKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      kutleAyarla(kutle + 0.05);
    }
  };

  const sifirlaTikla = () => {
    ekleniyor = false;
    ekleBtn.setAttribute('aria-pressed', 'false');
    dongu.durdur();
    kutleAyarla(0.6);
  };

  mGirdi.addEventListener('input', mDegis);
  ekleBtn.addEventListener('pointerdown', ekleDown);
  ekleBtn.addEventListener('pointerup', ekleUp);
  ekleBtn.addEventListener('pointercancel', ekleUp);
  ekleBtn.addEventListener('keydown', ekleKey);
  sifirlaBtn.addEventListener('click', sifirlaTikla);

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
    ekleBtn.removeEventListener('pointerdown', ekleDown);
    ekleBtn.removeEventListener('pointerup', ekleUp);
    ekleBtn.removeEventListener('pointercancel', ekleUp);
    ekleBtn.removeEventListener('keydown', ekleKey);
    sifirlaBtn.removeEventListener('click', sifirlaTikla);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  kutleAyarla(kutle);
}
