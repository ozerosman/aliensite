// İki boyutlu Maxwell (FDTD) sahnesi: 420×220 hücre, ImageData ile E_z veya <E_z²> görünümü,
// fırçalar (metal, cam, soğurucu, sil), sürüklenen antenler, sürüklenen ölçüm noktası ve E_z(t) grafiği.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  MALZEME_BOS,
  MALZEME_CAM,
  MALZEME_METAL,
  MALZEME_SOGURUCU,
  alanlariTemizle,
  daireBoya,
  dikdortgenKoy,
  malzemeleriTemizle,
  maxwellAdim,
  maxwellKur,
  mercekKoy,
  type Kaynak,
  type MaxwellDurum,
} from './maxwell2b';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const ADIM_HZ = 180; // saniyedeki FDTD adımı (ekrandan bağımsız hız)
const EN_COK_ADIM = 8;
const PROB_N = 320;
const KESIKLI = [4, 4];
const DUZ: number[] = [];

type DuzenId = 'tek' | 'iki' | 'cift-yarik' | 'mercek' | 'kilavuz' | 'kaplama';
type FircaTur = 'metal' | 'cam' | 'sogurucu' | 'sil';

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger);
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

export function kur(kok: HTMLElement): void {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="sahne"]')!;
  const ctx = tuval.getContext('2d')!;
  const probTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="prob"]')!;
  const probCtx = probTuval.getContext('2d')!;

  const duzenBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-duzen]')];
  const fircaBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-firca]')];
  const oynaBtn = kok.querySelector<HTMLButtonElement>('[data-is="oyna"]')!;
  const gorunumBtn = kok.querySelector<HTMLButtonElement>('[data-is="gorunum"]')!;
  const antenEkleBtn = kok.querySelector<HTMLButtonElement>('[data-is="anten-ekle"]')!;
  const darbeBtn = kok.querySelector<HTMLButtonElement>('[data-is="darbe"]')!;
  const temizleBtn = kok.querySelector<HTMLButtonElement>('[data-is="temizle"]')!;

  const nGirdi = kok.querySelector<HTMLInputElement>('[data-g="n"]')!;
  const nCikti = kok.querySelector<HTMLOutputElement>('[data-o="n"]')!;
  const lamGirdi = kok.querySelector<HTMLInputElement>('[data-g="lam"]')!;
  const lamCikti = kok.querySelector<HTMLOutputElement>('[data-o="lam"]')!;
  const fazKutu = kok.querySelector<HTMLElement>('[data-faz-kutu]')!;
  const fazGirdi = kok.querySelector<HTMLInputElement>('[data-g="faz"]')!;
  const fazCikti = kok.querySelector<HTMLOutputElement>('[data-o="faz"]')!;
  const izgaraBilgi = kok.querySelector<HTMLElement>('[data-s="izgara"]')!;

  let palet: Renkler = renkler(kok);
  let durum: MaxwellDurum = maxwellKur({ nx: 420, ny: 220, katman: 20 });
  let aktifDuzen: DuzenId = 'tek';
  let firca: FircaTur = 'metal';
  let camN = sinirliSayi(nGirdi.value, 1.1, 3.0, 1.6);
  let dalgaBoyu = sinirliSayi(lamGirdi.value, 14, 64, 24);
  let fazFarki = sinirliSayi(fazGirdi.value, -180, 180, 0);
  let ortalamaMod = false;

  const kaynaklar: Kaynak[] = [];
  // Ölçüm noktası (normalleştirilmiş [0..1] koordinat, ızgara küçülürse korunur)
  const prob = { u: 0.72, v: 0.5 };
  const probTampon = new Float32Array(PROB_N);
  let probYaz = 0;
  let probDolu = 0;

  // Offscreen ImageData (yalnız ızgara boyutu değişince ayrılır)
  const araTuval = document.createElement('canvas');
  let araCtx = araTuval.getContext('2d')!;
  let imgData!: ImageData;
  let piksel!: Uint8ClampedArray;

  function araTamponKur(nx: number, ny: number) {
    araTuval.width = nx;
    araTuval.height = ny;
    araCtx = araTuval.getContext('2d')!;
    imgData = araCtx.createImageData(nx, ny);
    piksel = imgData.data;
    izgaraBilgi.textContent = `${nx}×${ny}`;
  }
  araTamponKur(durum.nx, durum.ny);

  // Tuval içi yerleşim
  let sSol = 0;
  let sUst = 0;
  let sGen = 420;
  let sYuk = 220;

  // Zaman birikimi ve 60 kare/s izleme
  let adimBirikim = 0;
  let kareSureToplam = 0;
  let kareSayac = 0;

  function probSifirla() {
    probTampon.fill(0);
    probYaz = 0;
    probDolu = 0;
  }

  function ciktiGuncelle() {
    nCikti.textContent = trSayi(camN, 2);
    lamCikti.textContent = `${Math.round(dalgaBoyu)} hücre`;
    fazCikti.textContent = `${Math.round(fazFarki)}°`;
    fazKutu.hidden = aktifDuzen !== 'iki';
    gorunumBtn.textContent = ortalamaMod ? 'Görünüm: Ortalama' : 'Görünüm: Anlık alan';
    gorunumBtn.setAttribute('aria-pressed', String(ortalamaMod));
  }

  function fazlariUygula() {
    if (aktifDuzen === 'iki' && kaynaklar.length >= 2) {
      kaynaklar[1].faz = (fazFarki * Math.PI) / 180;
    }
  }

  function dalgaBoyunuUygula() {
    for (let i = 0; i < kaynaklar.length; i++) {
      if (kaynaklar[i].tur !== 'darbe') {
        kaynaklar[i].dalgaBoyu = dalgaBoyu;
      }
    }
  }

  function duzenKur(id: DuzenId) {
    aktifDuzen = id;
    const { nx, ny, katman } = durum;
    const cx = Math.round(nx * 0.5);
    const cy = Math.round(ny * 0.5);
    const olcek = nx / 420;

    alanlariTemizle(durum);
    malzemeleriTemizle(durum);
    probSifirla();
    kaynaklar.length = 0;

    if (id === 'tek') {
      kaynaklar.push({ tur: 'nokta', x: Math.round(nx * 0.3), y: cy, dalgaBoyu, faz: 0, genlik: 1 });
      prob.u = 0.72;
      prob.v = 0.5;
    } else if (id === 'iki') {
      const aralik = Math.max(10, Math.round(dalgaBoyu * 0.5));
      kaynaklar.push({ tur: 'nokta', x: Math.round(nx * 0.34), y: cy - aralik, dalgaBoyu, faz: 0, genlik: 1 });
      kaynaklar.push({
        tur: 'nokta',
        x: Math.round(nx * 0.34),
        y: cy + aralik,
        dalgaBoyu,
        faz: (fazFarki * Math.PI) / 180,
        genlik: 1,
      });
      prob.u = 0.74;
      prob.v = 0.5;
    } else if (id === 'cift-yarik') {
      const xPerde = Math.round(nx * 0.34);
      const dYarik = Math.round(48 * olcek);
      const yYarik = Math.max(3, Math.round(5 * olcek));
      dikdortgenKoy(durum, xPerde, 0, xPerde + 4, ny, MALZEME_METAL);
      dikdortgenKoy(durum, xPerde, cy - Math.round(dYarik * 0.5) - yYarik, xPerde + 4, cy - Math.round(dYarik * 0.5) + yYarik, MALZEME_BOS);
      dikdortgenKoy(durum, xPerde, cy + Math.round(dYarik * 0.5) - yYarik, xPerde + 4, cy + Math.round(dYarik * 0.5) + yYarik, MALZEME_BOS);
      kaynaklar.push({
        tur: 'duz-dalga',
        x: katman + 10,
        y: cy,
        y0: katman,
        y1: ny - katman - 1,
        dalgaBoyu,
        faz: 0,
        genlik: 0.9,
      });
      prob.u = 0.78;
      prob.v = 0.5;
    } else if (id === 'mercek') {
      mercekKoy(durum, Math.round(nx * 0.44), cy, Math.round(ny * 0.32), Math.round(16 * olcek), camN);
      kaynaklar.push({
        tur: 'duz-dalga',
        x: katman + 10,
        y: cy,
        y0: katman,
        y1: ny - katman - 1,
        dalgaBoyu,
        faz: 0,
        genlik: 0.85,
      });
      prob.u = 0.74;
      prob.v = 0.5;
    } else if (id === 'kilavuz') {
      // Eni a ≈ 22 hücre metal kanal: λ = 24 geçer, λ > 44 hızla söner
      const a = Math.max(14, Math.round(22 * olcek));
      const xBas = Math.round(nx * 0.24);
      const xBit = Math.round(nx * 0.78);
      const yUst = cy - (a >> 1);
      const yAlt = yUst + a;
      dikdortgenKoy(durum, xBas, yUst - 4, xBit, yUst + 1, MALZEME_METAL);
      dikdortgenKoy(durum, xBas, yAlt, xBit, yAlt + 5, MALZEME_METAL);
      kaynaklar.push({ tur: 'nokta', x: xBas + 8, y: cy, dalgaBoyu, faz: 0, genlik: 1 });
      prob.u = 0.62;
      prob.v = 0.5;
    } else if (id === 'kaplama') {
      // Üst yarıda n = √2 çeyrek dalga kaplama var, alt yarıda yok: yansıma farkı çıplak gözle görülür
      const xYuzey = cx;
      const kal = Math.max(2, Math.round(dalgaBoyu / (4 * Math.SQRT2)));
      dikdortgenKoy(durum, xYuzey, 0, xYuzey + kal, cy, MALZEME_CAM, Math.SQRT2);
      dikdortgenKoy(durum, xYuzey + kal, 0, nx, cy, MALZEME_CAM, 2.0);
      dikdortgenKoy(durum, xYuzey, cy, nx, ny, MALZEME_CAM, 2.0);
      // İki yarıyı ayıran ince soğurucu bölme
      dikdortgenKoy(durum, katman + 14, cy - 1, xYuzey, cy + 2, MALZEME_SOGURUCU, 1, 0.4);
      kaynaklar.push({
        tur: 'duz-dalga',
        x: katman + 10,
        y: cy,
        y0: katman,
        y1: ny - katman - 1,
        dalgaBoyu,
        faz: 0,
        genlik: 0.9,
      });
      prob.u = 0.36;
      prob.v = 0.28;
    }

    for (const b of duzenBtnler) b.setAttribute('aria-pressed', String(b.dataset.duzen === id));
    ciktiGuncelle();
    hepsiniCiz();
  }

  function dokuyuDoldur() {
    const { nx, ny, ez, ortEz2, malzeme, eps, katman } = durum;
    const xSag = nx - katman;
    const yAlt = ny - katman;

    for (let y = 0; y < ny; y++) {
      const satir = y * nx;
      const kenarY = y < katman || y >= yAlt;
      for (let x = 0; x < nx; x++) {
        const idx = satir + x;
        const p4 = idx << 2;
        const mat = malzeme[idx];
        if (mat === MALZEME_METAL) {
          piksel[p4] = 152;
          piksel[p4 + 1] = 166;
          piksel[p4 + 2] = 184;
          piksel[p4 + 3] = 255;
          continue;
        }

        let rC = 14;
        let gC = 20;
        let bC = 30;

        if (mat === MALZEME_CAM) {
          const tint = Math.min(1, (eps[idx] - 1) * 0.14);
          rC += 18 + tint * 18;
          gC += 34 + tint * 30;
          bC += 52 + tint * 44;
        } else if (mat === MALZEME_SOGURUCU) {
          rC = 28;
          gC = 20;
          bC = 26;
        }

        if (ortalamaMod) {
          const s = Math.sqrt(ortEz2[idx]) * 4.2;
          const a = s / (1 + s);
          rC += a * 240;
          gC += a * 185;
          bC += a * 70;
        } else {
          const v = ez[idx] * 2.8;
          const h = v / (1 + Math.abs(v));
          if (h >= 0) {
            rC += h * 235;
            gC += h * 130;
            bC += h * 35;
          } else {
            const e = -h;
            rC += e * 24;
            gC += e * 155;
            bC += e * 235;
          }
        }

        if (kenarY || x < katman || x >= xSag) {
          rC *= 0.78;
          gC *= 0.78;
          bC *= 0.78;
        }

        piksel[p4] = Math.min(255, Math.max(0, rC | 0));
        piksel[p4 + 1] = Math.min(255, Math.max(0, gC | 0));
        piksel[p4 + 2] = Math.min(255, Math.max(0, bC | 0));
        piksel[p4 + 3] = 255;
      }
    }
    araCtx.putImageData(imgData, 0, 0);
  }

  function sahneCiz() {
    const [w, h] = tuvalHazirla(tuval, ctx);
    if (w < 80 || h < 60) return;

    const ustPay = 26;
    const kenar = 8;
    const oran = durum.nx / durum.ny;
    const maksG = Math.max(60, w - 2 * kenar);
    const maksY = Math.max(50, h - ustPay - kenar);
    if (maksG / maksY > oran) {
      sYuk = maksY;
      sGen = sYuk * oran;
    } else {
      sGen = maksG;
      sYuk = sGen / oran;
    }
    sSol = Math.round((w - sGen) * 0.5);
    sUst = Math.round(ustPay + (maksY - sYuk) * 0.5);

    dokuyuDoldur();

    ctx.save();
    ctx.drawImage(araTuval, sSol, sUst, sGen, sYuk);
    ctx.strokeStyle = palet.cizgi;
    ctx.lineWidth = 1;
    ctx.strokeRect(sSol + 0.5, sUst + 0.5, sGen - 1, sYuk - 1);

    // Kaplama düzeninde iki yarıyı etiketle
    if (aktifDuzen === 'kaplama' && sGen > 260) {
      ctx.font = YAZI;
      ctx.fillStyle = palet.metin;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('Kaplamalı (n = √2)', sSol + sGen * 0.52, sUst + 8);
      ctx.fillText('Kaplamasız (n = 2)', sSol + sGen * 0.52, sUst + sYuk * 0.54);
    }

    // Antenleri çiz
    for (let i = 0; i < kaynaklar.length; i++) {
      const k = kaynaklar[i];
      if (k.tur === 'duz-dalga') {
        const px = sSol + (k.x / durum.nx) * sGen;
        const py0 = sUst + ((k.y0 ?? durum.katman) / durum.ny) * sYuk;
        const py1 = sUst + ((k.y1 ?? durum.ny - durum.katman) / durum.ny) * sYuk;
        ctx.strokeStyle = palet.sicak || '#ffd08a';
        ctx.lineWidth = 2;
        ctx.setLineDash(KESIKLI);
        ctx.beginPath();
        ctx.moveTo(px, py0);
        ctx.lineTo(px, py1);
        ctx.stroke();
        ctx.setLineDash(DUZ);
      } else if (k.tur === 'nokta') {
        const px = sSol + (k.x / durum.nx) * sGen;
        const py = sUst + (k.y / durum.ny) * sYuk;
        ctx.strokeStyle = palet.sicak || '#ffd08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = palet.sicak || '#ffd08a';
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ölçüm noktasını (prob) çiz
    const prX = sSol + prob.u * sGen;
    const prY = sUst + prob.v * sYuk;
    ctx.strokeStyle = '#7cf5b6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(prX, prY, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(prX - 10, prY);
    ctx.lineTo(prX + 10, prY);
    ctx.moveTo(prX, prY - 10);
    ctx.lineTo(prX, prY + 10);
    ctx.stroke();

    // Üst bilgi satırı (14 px, çakışmasız)
    ctx.font = YAZI;
    ctx.textBaseline = 'top';
    ctx.fillStyle = palet.metin;
    ctx.textAlign = 'left';
    ctx.fillText(ortalamaMod ? 'Zaman ortalaması ⟨Ez²⟩' : 'Elektrik alanı Ez', 10, 5);
    if (w >= 480) {
      ctx.fillStyle = palet.soluk;
      ctx.textAlign = 'right';
      ctx.fillText('Çiz: fırça · Halkaları sürükle: anten / ölçüm noktası', w - 10, 5);
    }
    ctx.restore();
  }

  function probCiz() {
    const [w, h] = tuvalHazirla(probTuval, probCtx);
    if (w < 80 || h < 50) return;
    const sol = 60;
    const sag = w - 12;
    const ust = 22;
    const alt = h - 10;
    const midY = (ust + alt) * 0.5;
    const yariY = Math.max(10, (alt - ust) * 0.46);

    probCtx.save();
    probCtx.font = YAZI;

    // Sıfır çizgisi
    probCtx.strokeStyle = palet.cizgi;
    probCtx.lineWidth = 1;
    probCtx.beginPath();
    probCtx.moveTo(sol, Math.round(midY) + 0.5);
    probCtx.lineTo(sag, Math.round(midY) + 0.5);
    probCtx.stroke();

    // Tepe ölçeği
    let tepe = 0.25;
    for (let i = 0; i < probDolu; i++) {
      const a = Math.abs(probTampon[i]);
      if (a > tepe) tepe = a;
    }

    // Ez(t) eğrisi
    if (probDolu > 1) {
      probCtx.strokeStyle = '#7cf5b6';
      probCtx.lineWidth = 1.8;
      probCtx.beginPath();
      const bas = probDolu < PROB_N ? 0 : probYaz;
      for (let i = 0; i < probDolu; i++) {
        const v = probTampon[(bas + i) % PROB_N];
        const px = sol + (i / (PROB_N - 1)) * (sag - sol);
        const py = midY - (v / tepe) * yariY;
        if (i === 0) probCtx.moveTo(px, py);
        else probCtx.lineTo(px, py);
      }
      probCtx.stroke();
    }

    probCtx.fillStyle = palet.soluk;
    probCtx.textAlign = 'right';
    probCtx.textBaseline = 'middle';
    probCtx.fillText(`+${trSayi(tepe, 2)}`, sol - 6, ust + 6);
    probCtx.fillText('0', sol - 6, midY);
    probCtx.fillText(`−${trSayi(tepe, 2)}`, sol - 6, alt - 6);

    probCtx.fillStyle = palet.metin;
    probCtx.textAlign = 'left';
    probCtx.textBaseline = 'top';
    const son = probDolu > 0 ? probTampon[(probYaz - 1 + PROB_N) % PROB_N] : 0;
    probCtx.fillText(`Ölçüm noktası Ez(t) = ${trSayi(son, 3)}`, sol + 4, 3);
    probCtx.restore();
  }

  function hepsiniCiz() {
    sahneCiz();
    probCiz();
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
      const bas = performance.now();
      adimBirikim = Math.min(adimBirikim + gecen * ADIM_HZ, EN_COK_ADIM);
      let adimAtildi = false;
      const px = Math.max(1, Math.min(durum.nx - 2, Math.round(prob.u * durum.nx)));
      const py = Math.max(1, Math.min(durum.ny - 2, Math.round(prob.v * durum.ny)));
      const pIdx = py * durum.nx + px;

      while (adimBirikim >= 1) {
        maxwellAdim(durum, kaynaklar);
        adimBirikim -= 1;
        adimAtildi = true;
      }
      if (adimAtildi) {
        probTampon[probYaz] = durum.ez[pIdx];
        probYaz = (probYaz + 1) % PROB_N;
        if (probDolu < PROB_N) probDolu++;
        // Süresi biten tekil darbeleri temizle
        for (let i = kaynaklar.length - 1; i >= 0; i--) {
          const k = kaynaklar[i];
          if (k.tur === 'darbe' && durum.adimSayisi > (k.t0 ?? 30) + 6 * (k.genislik ?? 8)) {
            kaynaklar.splice(i, 1);
          }
        }
        hepsiniCiz();
      }

      // 60 kare/s yetişmezse ızgarayı 320×168'e indir
      if (durum.nx > 320 && adimAtildi) {
        kareSureToplam += performance.now() - bas;
        kareSayac++;
        if (kareSayac >= 25) {
          const ort = kareSureToplam / kareSayac;
          kareSureToplam = 0;
          kareSayac = 0;
          if (ort > 14) {
            durum = maxwellKur({ nx: 320, ny: 168, katman: 18 });
            araTamponKur(320, 168);
            duzenKur(aktifDuzen);
          }
        }
      }
    },
  });

  // ================================================================ ETKİLEŞİM
  let aktifPointerId: number | null = null;
  let surukleme: { tur: 'firca' } | { tur: 'prob' } | { tur: 'anten'; idx: number } = { tur: 'firca' };

  function tuvalKoord(e: PointerEvent) {
    const rect = tuval.getBoundingClientRect();
    const px = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * tuval.clientWidth : 0;
    const py = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * tuval.clientHeight : 0;
    const u = (px - sSol) / Math.max(1, sGen);
    const v = (py - sUst) / Math.max(1, sYuk);
    return { px, py, u, v, icinde: u >= 0 && u <= 1 && v >= 0 && v <= 1 };
  }

  function fircaUygula(u: number, v: number) {
    const gx = u * durum.nx;
    const gy = v * durum.ny;
    const r = Math.max(3, Math.round(5 * (durum.nx / 420)));
    const tur =
      firca === 'metal'
        ? MALZEME_METAL
        : firca === 'cam'
          ? MALZEME_CAM
          : firca === 'sogurucu'
            ? MALZEME_SOGURUCU
            : MALZEME_BOS;
    daireBoya(durum, gx, gy, r, tur, camN, 0.25);
  }

  function pointerDown(e: PointerEvent) {
    if (aktifPointerId !== null) return;
    const { px, py, u, v, icinde } = tuvalKoord(e);

    // 1) Ölçüm noktası sürükleme
    const prX = sSol + prob.u * sGen;
    const prY = sUst + prob.v * sYuk;
    if (Math.hypot(px - prX, py - prY) < 16) {
      surukleme = { tur: 'prob' };
    } else {
      // 2) Nokta anten sürükleme
      let bulunan = -1;
      for (let i = 0; i < kaynaklar.length; i++) {
        const k = kaynaklar[i];
        if (k.tur !== 'nokta') continue;
        const ax = sSol + (k.x / durum.nx) * sGen;
        const ay = sUst + (k.y / durum.ny) * sYuk;
        if (Math.hypot(px - ax, py - ay) < 16) {
          bulunan = i;
          break;
        }
      }
      if (bulunan >= 0) {
        surukleme = { tur: 'anten', idx: bulunan };
        durum.ortEz2.fill(0);
      } else if (icinde) {
        surukleme = { tur: 'firca' };
        durum.ortEz2.fill(0);
        fircaUygula(u, v);
      } else {
        return;
      }
    }

    aktifPointerId = e.pointerId;
    tuval.setPointerCapture(e.pointerId);
    hepsiniCiz();
  }

  function pointerMove(e: PointerEvent) {
    if (e.pointerId !== aktifPointerId) return;
    const { u, v, icinde } = tuvalKoord(e);
    const padU = durum.katman / durum.nx;
    const padV = durum.katman / durum.ny;
    if (surukleme.tur === 'prob') {
      prob.u = Math.max(padU, Math.min(1 - padU, u));
      prob.v = Math.max(padV, Math.min(1 - padV, v));
      probSifirla();
    } else if (surukleme.tur === 'anten') {
      const k = kaynaklar[surukleme.idx];
      if (k) {
        k.x = Math.round(Math.max(durum.katman + 2, Math.min(durum.nx - durum.katman - 2, u * durum.nx)));
        k.y = Math.round(Math.max(durum.katman + 2, Math.min(durum.ny - durum.katman - 2, v * durum.ny)));
      }
    } else if (icinde) {
      fircaUygula(u, v);
    }
    hepsiniCiz();
  }

  function pointerUp(e: PointerEvent) {
    if (e.pointerId !== aktifPointerId) return;
    aktifPointerId = null;
    if (tuval.hasPointerCapture(e.pointerId)) tuval.releasePointerCapture(e.pointerId);
  }

  tuval.style.touchAction = 'none';
  tuval.addEventListener('pointerdown', pointerDown);
  tuval.addEventListener('pointermove', pointerMove);
  tuval.addEventListener('pointerup', pointerUp);
  tuval.addEventListener('pointercancel', pointerUp);

  const oynaTikla = () => {
    if (document.documentElement.dataset.anim === 'kapali') return;
    dongu.degistir();
  };
  const gorunumTikla = () => {
    ortalamaMod = !ortalamaMod;
    ciktiGuncelle();
    sahneCiz();
  };
  const antenEkleTikla = () => {
    // En fazla 6 nokta anten (ekranı boğmasın)
    const noktaSay = kaynaklar.filter((k) => k.tur === 'nokta').length;
    if (noktaSay >= 6) return;
    const x = Math.round(durum.nx * (0.28 + 0.08 * (noktaSay % 4)));
    const y = Math.round(durum.ny * (0.32 + 0.14 * (noktaSay % 3)));
    kaynaklar.push({ tur: 'nokta', x, y, dalgaBoyu, faz: 0, genlik: 1 });
    sahneCiz();
  };
  const darbeTikla = () => {
    // Tekil bir Gauss darbesi gönder
    kaynaklar.push({
      tur: 'darbe',
      x: Math.round(durum.nx * 0.28),
      y: Math.round(durum.ny * 0.5),
      dalgaBoyu,
      faz: 0,
      genlik: 2.0,
      t0: durum.adimSayisi + 16,
      genislik: 6,
    });
    if (document.documentElement.dataset.anim !== 'kapali') dongu.baslat();
  };
  const temizleTikla = () => {
    alanlariTemizle(durum);
    malzemeleriTemizle(durum);
    probSifirla();
    hepsiniCiz();
  };

  const nDegis = () => {
    camN = sinirliSayi(nGirdi.value, 1.1, 3.0, 1.6);
    ciktiGuncelle();
    if (aktifDuzen === 'mercek') duzenKur('mercek');
  };
  const lamDegis = () => {
    dalgaBoyu = sinirliSayi(lamGirdi.value, 14, 64, 24);
    dalgaBoyunuUygula();
    durum.ortEz2.fill(0);
    ciktiGuncelle();
    if (aktifDuzen === 'kaplama') duzenKur('kaplama');
  };
  const fazDegis = () => {
    fazFarki = sinirliSayi(fazGirdi.value, -180, 180, 0);
    fazlariUygula();
    durum.ortEz2.fill(0);
    ciktiGuncelle();
  };

  oynaBtn.addEventListener('click', oynaTikla);
  gorunumBtn.addEventListener('click', gorunumTikla);
  antenEkleBtn.addEventListener('click', antenEkleTikla);
  darbeBtn.addEventListener('click', darbeTikla);
  temizleBtn.addEventListener('click', temizleTikla);
  nGirdi.addEventListener('input', nDegis);
  lamGirdi.addEventListener('input', lamDegis);
  fazGirdi.addEventListener('input', fazDegis);

  const duzenDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of duzenBtnler) {
    const fn = () => duzenKur(btn.dataset.duzen as DuzenId);
    btn.addEventListener('click', fn);
    duzenDinleyiciler.push([btn, fn]);
  }
  const fircaDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of fircaBtnler) {
    const fn = () => {
      firca = btn.dataset.firca as FircaTur;
      for (const b of fircaBtnler) b.setAttribute('aria-pressed', String(b === btn));
    };
    btn.addEventListener('click', fn);
    fircaDinleyiciler.push([btn, fn]);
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
    tuval.removeEventListener('pointerdown', pointerDown);
    tuval.removeEventListener('pointermove', pointerMove);
    tuval.removeEventListener('pointerup', pointerUp);
    tuval.removeEventListener('pointercancel', pointerUp);
    oynaBtn.removeEventListener('click', oynaTikla);
    gorunumBtn.removeEventListener('click', gorunumTikla);
    antenEkleBtn.removeEventListener('click', antenEkleTikla);
    darbeBtn.removeEventListener('click', darbeTikla);
    temizleBtn.removeEventListener('click', temizleTikla);
    nGirdi.removeEventListener('input', nDegis);
    lamGirdi.removeEventListener('input', lamDegis);
    fazGirdi.removeEventListener('input', fazDegis);
    for (const [b, fn] of duzenDinleyiciler) b.removeEventListener('click', fn);
    for (const [b, fn] of fircaDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  duzenKur('tek');
}
