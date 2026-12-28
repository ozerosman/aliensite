// Rastgele yürüyüşten ısıya sahnesi:
// - Üstte yan yana iki 2B alan (120×120): solda 3000 yürüyüşçü + parlak tek iz, sağda ısı denklemi (ImageData)
// - Fareyle sıcak, soğuk, yalıtkan duvar ve silme fırçaları
// - "Bir daha" tek yürüyüşçüyü yeniler, "Filmi geri sar" tanecikleri tersten oynatır
// - Altta genişlik–zaman grafiği: kalabalık noktaları ve kuramsal √(2Dt) eğrisi
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  isi2BAdim,
  isi2BKur,
  ortalamaKareUzaklik2B,
  yuruyus2BAdim,
  yuruyus2BGeri,
  yuruyus2BKur,
} from './yayilma';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const L = 120;
const MERKEZ = L >> 1;
const YURUYUSCU_SAY = 3000;
const D_KATSAYI = 0.25; // 2B kafes: l = 1, dt = 1 → D = l² / (4 dt) = 0,25
const ADIM_HZ = 28; // ekrandan bağımsız hız (saniyedeki kafes adımı)
const EN_COK_ADIM = 4;
const TEK_IZ_MAKS = 320;
const GRAFIK_MAKS = 300;

type FircaId = 'sicak' | 'soguk' | 'duvar' | 'sil';

function trSayi(x: number, basamak = 1): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

export function kur(kok: HTMLElement): void {
  const tanecikTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="tanecik"]')!;
  const tCtx = tanecikTuval.getContext('2d')!;
  const isiTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="isi"]')!;
  const iCtx = isiTuval.getContext('2d')!;
  const grafikTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="grafik"]')!;
  const gCtx = grafikTuval.getContext('2d')!;

  const oynaBtn = kok.querySelector<HTMLButtonElement>('[data-is="oyna"]')!;
  const geriBtn = kok.querySelector<HTMLButtonElement>('[data-is="geri"]')!;
  const tekBtn = kok.querySelector<HTMLButtonElement>('[data-is="tek"]')!;
  const sifirlaBtn = kok.querySelector<HTMLButtonElement>('[data-is="sifirla"]')!;
  const fircaBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-firca]')];
  const geriNot = kok.querySelector<HTMLElement>('[data-geri-not]')!;

  let palet: Renkler = renkler(kok);
  let firca: FircaId = 'duvar';
  let geriSariyor = false;
  let tohumSayac = 3010;
  let temizBaslangic = true; // kullanıcı ekstra sıcak/soğuk boyamadıysa √(2Dt) noktaları kaydedilir

  let isi = isi2BKur(L, L, 1, D_KATSAYI, 'yalitilmis');
  let yur = yuruyus2BKur(YURUYUSCU_SAY, L, L, MERKEZ, MERKEZ, tohumSayac, 240);

  // Parlak tek yürüyüşçü izi (önceden ayrılır)
  const tekIzX = new Int16Array(TEK_IZ_MAKS);
  const tekIzY = new Int16Array(TEK_IZ_MAKS);
  let tekIzSayi = 0;

  // Genişlik–zaman grafiği noktaları (önceden ayrılır)
  const gT = new Float32Array(GRAFIK_MAKS);
  const gSig = new Float32Array(GRAFIK_MAKS);
  let gSayi = 0;

  // İki offscreen ImageData tamponu (bir kez ayrılır)
  const tanAra = document.createElement('canvas');
  tanAra.width = L;
  tanAra.height = L;
  const tanAraCtx = tanAra.getContext('2d')!;
  const tanImg = tanAraCtx.createImageData(L, L);
  const tanPik = tanImg.data;
  const sayim = new Uint16Array(L * L);

  const isiAra = document.createElement('canvas');
  isiAra.width = L;
  isiAra.height = L;
  const isiAraCtx = isiAra.getContext('2d')!;
  const isiImg = isiAraCtx.createImageData(L, L);
  const isiPik = isiImg.data;

  const eksen = new Eksen({ x: [0, 300], y: [0, 16], bosluk: [24, 14, 26, 44] });

  // Her iki tuvalin kare yerleşimi
  const tanKutu = { sol: 0, ust: 26, boy: 200 };
  const isiKutu = { sol: 0, ust: 26, boy: 200 };

  function tekIzKaydet() {
    if (tekIzSayi < TEK_IZ_MAKS) {
      tekIzX[tekIzSayi] = yur.x[0];
      tekIzY[tekIzSayi] = yur.y[0];
      tekIzSayi++;
    } else {
      tekIzX.copyWithin(0, 1);
      tekIzY.copyWithin(0, 1);
      tekIzX[TEK_IZ_MAKS - 1] = yur.x[0];
      tekIzY[TEK_IZ_MAKS - 1] = yur.y[0];
    }
  }

  function grafikKaydet() {
    if (!temizBaslangic || geriSariyor) return;
    const t = yur.adimSayisi;
    // 2B'de tek eksen genişliği σ_x = √(⟨r²⟩ / 2) = √(2 D t)
    const sig = Math.sqrt(ortalamaKareUzaklik2B(yur) * 0.5);
    if (gSayi < GRAFIK_MAKS) {
      gT[gSayi] = t;
      gSig[gSayi] = sig;
      gSayi++;
    } else {
      gT.copyWithin(0, 1);
      gSig.copyWithin(0, 1);
      gT[GRAFIK_MAKS - 1] = t;
      gSig[GRAFIK_MAKS - 1] = sig;
    }
  }

  function baslangicKur() {
    geriSariyor = false;
    geriBtn.setAttribute('aria-pressed', 'false');
    geriNot.hidden = true;
    temizBaslangic = true;
    tohumSayac++;

    isi = isi2BKur(L, L, 1, D_KATSAYI, 'yalitilmis');
    // Merkezde aynı noktadan başlayan küçük sıcak nokta (toplam 150 birim)
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy <= 5) {
          isi.u[(MERKEZ + dy) * L + (MERKEZ + dx)] = 10;
        }
      }
    }

    yur = yuruyus2BKur(YURUYUSCU_SAY, L, L, MERKEZ, MERKEZ, tohumSayac, 240);
    // Aynı 5-hücrelik küçük lekeye dağıt (ısı denklemiyle birebir başlangıç)
    for (let i = 0; i < YURUYUSCU_SAY; i++) {
      const a = yur.rng() * Math.PI * 2;
      const r = Math.sqrt(yur.rng()) * 2.2;
      const ix = Math.round(MERKEZ + r * Math.cos(a));
      const iy = Math.round(MERKEZ + r * Math.sin(a));
      yur.x[i] = ix;
      yur.y[i] = iy;
      yur.x0[i] = MERKEZ;
      yur.y0[i] = MERKEZ;
    }

    tekIzSayi = 0;
    tekIzKaydet();
    gSayi = 0;
    grafikKaydet();
    hepsiniCiz();
  }

  function tekYuruyuscuYenile() {
    // Kalabalığa dokunmadan yalnız 0. yürüyüşçüyü başlangıç noktasına koy
    yur.x[0] = MERKEZ;
    yur.y[0] = MERKEZ;
    tekIzSayi = 0;
    tekIzKaydet();
    tanecikCiz();
  }

  // ================================================================ ÇİZİM
  function tanecikCiz() {
    const [w, h] = tuvalHazirla(tanecikTuval, tCtx);
    if (w < 80 || h < 80) return;

    const boy = Math.max(40, Math.min(w - 16, h - 34));
    tanKutu.boy = boy;
    tanKutu.sol = Math.round((w - boy) * 0.5);
    tanKutu.ust = Math.round(26 + (h - 34 - boy) * 0.5);

    // Hücre başına yürüyüşçü sayısını say
    sayim.fill(0);
    const { x, y, sayi } = yur;
    for (let i = 0; i < sayi; i++) {
      sayim[y[i] * L + x[i]]++;
    }

    const duvar = isi.duvar;
    const n = L * L;
    for (let i = 0; i < n; i++) {
      const p4 = i << 2;
      if (duvar[i] === 1) {
        tanPik[p4] = 122;
        tanPik[p4 + 1] = 136;
        tanPik[p4 + 2] = 156;
        tanPik[p4 + 3] = 255;
        continue;
      }
      const c = sayim[i];
      if (c === 0) {
        tanPik[p4] = 14;
        tanPik[p4 + 1] = 20;
        tanPik[p4 + 2] = 30;
        tanPik[p4 + 3] = 255;
      } else {
        // Yoğunluğu logaritmik ölçekle sıcak tona çevir
        const a = Math.min(1, Math.log1p(c * 1.4) / 3.4);
        tanPik[p4] = (24 + a * 230) | 0;
        tanPik[p4 + 1] = (32 + a * 165) | 0;
        tanPik[p4 + 2] = (46 + a * 45) | 0;
        tanPik[p4 + 3] = 255;
      }
    }
    tanAraCtx.putImageData(tanImg, 0, 0);

    tCtx.save();
    tCtx.imageSmoothingEnabled = false;
    tCtx.drawImage(tanAra, tanKutu.sol, tanKutu.ust, boy, boy);
    tCtx.strokeStyle = palet.cizgi;
    tCtx.lineWidth = 1;
    tCtx.strokeRect(tanKutu.sol + 0.5, tanKutu.ust + 0.5, boy - 1, boy - 1);

    // Parlak tek yürüyüşçünün izi
    if (tekIzSayi > 1) {
      const hOlcek = boy / L;
      tCtx.strokeStyle = '#7cf5b6';
      tCtx.lineWidth = 1.6;
      tCtx.beginPath();
      for (let i = 0; i < tekIzSayi; i++) {
        const px = tanKutu.sol + (tekIzX[i] + 0.5) * hOlcek;
        const py = tanKutu.ust + (tekIzY[i] + 0.5) * hOlcek;
        if (i === 0) tCtx.moveTo(px, py);
        else tCtx.lineTo(px, py);
      }
      tCtx.stroke();
      const ux = tanKutu.sol + (yur.x[0] + 0.5) * hOlcek;
      const uy = tanKutu.ust + (yur.y[0] + 0.5) * hOlcek;
      tCtx.fillStyle = '#ffffff';
      tCtx.beginPath();
      tCtx.arc(ux, uy, 3.5, 0, Math.PI * 2);
      tCtx.fill();
    }

    tCtx.font = YAZI;
    tCtx.textBaseline = 'top';
    tCtx.textAlign = 'left';
    tCtx.fillStyle = palet.metin;
    const baslik = geriSariyor
      ? w >= 380
        ? 'Tanecikler (GERİ SARILIYOR)'
        : 'Tanecikler (geri)'
      : w >= 360
        ? 'Tanecikler (3 000 yürüyüşçü)'
        : 'Tanecikler';
    tCtx.fillText(baslik, 10, 5);
    if (w >= 260) {
      tCtx.textAlign = 'right';
      tCtx.fillStyle = palet.soluk;
      tCtx.fillText(`adım = ${yur.adimSayisi}`, w - 10, 5);
    }
    tCtx.restore();
  }

  function isiCiz() {
    const [w, h] = tuvalHazirla(isiTuval, iCtx);
    if (w < 80 || h < 80) return;

    const boy = Math.max(40, Math.min(w - 16, h - 34));
    isiKutu.boy = boy;
    isiKutu.sol = Math.round((w - boy) * 0.5);
    isiKutu.ust = Math.round(26 + (h - 34 - boy) * 0.5);

    const { u, duvar } = isi;
    const n = L * L;
    for (let i = 0; i < n; i++) {
      const p4 = i << 2;
      if (duvar[i] === 1) {
        isiPik[p4] = 122;
        isiPik[p4 + 1] = 136;
        isiPik[p4 + 2] = 156;
        isiPik[p4 + 3] = 255;
        continue;
      }
      const v = u[i];
      if (v >= 0) {
        const a = Math.min(1, Math.log1p(v * 3.2) / 3.4);
        isiPik[p4] = (14 + a * 240) | 0;
        isiPik[p4 + 1] = (20 + a * 175) | 0;
        isiPik[p4 + 2] = (30 + a * 55) | 0;
      } else {
        const a = Math.min(1, Math.log1p(-v * 3.2) / 3.4);
        isiPik[p4] = (14 + a * 20) | 0;
        isiPik[p4 + 1] = (20 + a * 145) | 0;
        isiPik[p4 + 2] = (30 + a * 220) | 0;
      }
      isiPik[p4 + 3] = 255;
    }
    isiAraCtx.putImageData(isiImg, 0, 0);

    iCtx.save();
    iCtx.imageSmoothingEnabled = false;
    iCtx.drawImage(isiAra, isiKutu.sol, isiKutu.ust, boy, boy);
    iCtx.strokeStyle = palet.cizgi;
    iCtx.lineWidth = 1;
    iCtx.strokeRect(isiKutu.sol + 0.5, isiKutu.ust + 0.5, boy - 1, boy - 1);

    iCtx.font = YAZI;
    iCtx.textBaseline = 'top';
    iCtx.textAlign = 'left';
    iCtx.fillStyle = palet.metin;
    iCtx.fillText('Sıcaklık (∂u/∂t = D ∇²u)', 10, 5);
    iCtx.restore();
  }

  function grafikCiz() {
    const [w, h] = tuvalHazirla(grafikTuval, gCtx);
    if (w < 120 || h < 70) return;

    const tMaks = Math.max(120, Math.ceil((yur.adimSayisi + 20) / 40) * 40);
    const sigMaks = Math.max(10, Math.ceil(Math.sqrt(2 * D_KATSAYI * tMaks) * 1.25));
    eksen.x = [0, tMaks];
    eksen.y = [0, sigMaks];
    eksen.boyut(w, h);

    gCtx.save();
    gCtx.font = YAZI;
    gCtx.lineWidth = 1;

    // Eksen işaretleri (4 bölme)
    for (let i = 0; i <= 4; i++) {
      const v = (tMaks * i) / 4;
      const px = Math.round(eksen.px(v)) + 0.5;
      gCtx.strokeStyle = palet.cizgi;
      gCtx.globalAlpha = 0.4;
      gCtx.beginPath();
      gCtx.moveTo(px, eksen.ust);
      gCtx.lineTo(px, eksen.alt);
      gCtx.stroke();
      gCtx.globalAlpha = 1;
      gCtx.fillStyle = palet.soluk;
      gCtx.textAlign = i === 0 ? 'left' : i === 4 ? 'right' : 'center';
      gCtx.textBaseline = 'top';
      gCtx.fillText(String(Math.round(v)), px, eksen.alt + 5);
    }
    for (let i = 0; i <= 2; i++) {
      const v = (sigMaks * i) / 2;
      const py = Math.round(eksen.py(v)) + 0.5;
      gCtx.strokeStyle = palet.cizgi;
      gCtx.globalAlpha = 0.4;
      gCtx.beginPath();
      gCtx.moveTo(eksen.sol, py);
      gCtx.lineTo(eksen.sag, py);
      gCtx.stroke();
      gCtx.globalAlpha = 1;
      gCtx.fillStyle = palet.soluk;
      gCtx.textAlign = 'right';
      gCtx.textBaseline = 'middle';
      gCtx.fillText(trSayi(v, 0), eksen.sol - 6, py);
    }

    gCtx.strokeStyle = palet.soluk;
    gCtx.beginPath();
    gCtx.moveTo(eksen.sol, Math.round(eksen.alt) + 0.5);
    gCtx.lineTo(eksen.sag, Math.round(eksen.alt) + 0.5);
    gCtx.moveTo(Math.round(eksen.sol) + 0.5, eksen.ust);
    gCtx.lineTo(Math.round(eksen.sol) + 0.5, eksen.alt);
    gCtx.stroke();

    // Kuramsal √(2Dt) çizgisi
    gCtx.strokeStyle = palet.vurgu || '#66d9ef';
    gCtx.lineWidth = 2;
    gCtx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = (tMaks * i) / 120;
      const s = Math.sqrt(2 * D_KATSAYI * t);
      const px = eksen.px(t);
      const py = eksen.py(s);
      if (i === 0) gCtx.moveTo(px, py);
      else gCtx.lineTo(px, py);
    }
    gCtx.stroke();

    // Kalabalıktan ölçülen noktalar
    gCtx.fillStyle = palet.sicak || '#ffb86c';
    for (let i = 0; i < gSayi; i += 2) {
      gCtx.beginPath();
      gCtx.arc(eksen.px(gT[i]), eksen.py(gSig[i]), 2.6, 0, Math.PI * 2);
      gCtx.fill();
    }

    gCtx.fillStyle = palet.metin;
    gCtx.textAlign = 'left';
    gCtx.textBaseline = 'top';
    gCtx.fillText('Genişlik σ (hücre) · çizgi: √(2Dt)', eksen.sol + 4, 3);
    if (w >= 460) {
      gCtx.textAlign = 'right';
      gCtx.fillStyle = palet.soluk;
      gCtx.fillText('2 kat uzağa 4 kat sürede · adım (t)', eksen.sag, 3);
    }
    gCtx.restore();
  }

  function hepsiniCiz() {
    tanecikCiz();
    isiCiz();
    grafikCiz();
  }

  // ================================================================ DÖNGÜ
  let adimBirikim = 0;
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
      adimBirikim = Math.min(adimBirikim + gecen * ADIM_HZ, EN_COK_ADIM);
      let degisti = false;
      while (adimBirikim >= 1) {
        if (geriSariyor) {
          const oldu = yuruyus2BGeri(yur);
          if (!oldu) {
            geriSariyor = false;
            geriBtn.setAttribute('aria-pressed', 'false');
            geriNot.hidden = true;
            dongu.durdur();
            break;
          }
          if (tekIzSayi > 1) tekIzSayi--;
        } else {
          yuruyus2BAdim(yur, isi.duvar);
          // 1 yürüyüş adımı (D = 0,25, dt = 1) = 2× açık ısı adımı (dt = 0,5, r = 0,125 ≤ 0,2)
          isi2BAdim(isi, 0.5);
          isi2BAdim(isi, 0.5);
          tekIzKaydet();
          grafikKaydet();
        }
        adimBirikim -= 1;
        degisti = true;
      }
      if (degisti) hepsiniCiz();
    },
  });

  // ================================================================ FIRÇA ETKİLEŞİMİ
  let aktifPointerId: number | null = null;
  let aktifTuval: HTMLCanvasElement | null = null;

  function boyaUygula(e: PointerEvent, tuval: HTMLCanvasElement, kutu: { sol: number; ust: number; boy: number }) {
    if (geriSariyor) {
      geriSariyor = false;
      geriBtn.setAttribute('aria-pressed', 'false');
      geriNot.hidden = true;
    }
    const rect = tuval.getBoundingClientRect();
    const px = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * tuval.clientWidth : 0;
    const py = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * tuval.clientHeight : 0;
    const u = (px - kutu.sol) / Math.max(1, kutu.boy);
    const v = (py - kutu.ust) / Math.max(1, kutu.boy);
    if (u < 0 || u > 1 || v < 0 || v > 1) return;

    const gx = Math.floor(u * L);
    const gy = Math.floor(v * L);
    const r = firca === 'duvar' ? 2 : 3;

    let yerlestirilen = 0;
    for (let dy = -r; dy <= r; dy++) {
      const yy = gy + dy;
      if (yy < 1 || yy >= L - 1) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const xx = gx + dx;
        if (xx < 1 || xx >= L - 1) continue;
        const idx = yy * L + xx;
        if (firca === 'duvar') {
          isi.duvar[idx] = 1;
          isi.u[idx] = 0;
        } else if (firca === 'sil') {
          isi.duvar[idx] = 0;
        } else if (firca === 'sicak') {
          if (isi.duvar[idx] === 0) {
            isi.u[idx] = Math.min(12, isi.u[idx] + 3.0);
            temizBaslangic = false;
            yerlestirilen++;
          }
        } else if (firca === 'soguk') {
          if (isi.duvar[idx] === 0) {
            isi.u[idx] = Math.max(-12, isi.u[idx] - 3.0);
            temizBaslangic = false;
          }
        }
      }
    }

    // Sıcak boyayınca yürüyüşçülerin küçük bir dilimini oraya taşı ki iki tuval birlikte tepki versin
    if (firca === 'sicak' && yerlestirilen > 0) {
      const tasinacak = 45;
      const bas = (yur.adimSayisi * 37) % YURUYUSCU_SAY;
      for (let k = 0; k < tasinacak; k++) {
        const i = (bas + k) % YURUYUSCU_SAY;
        if (i === 0) continue; // parlak tek izi bozma
        if (isi.duvar[gy * L + gx] === 0) {
          yur.x[i] = gx;
          yur.y[i] = gy;
        }
      }
    }
    hepsiniCiz();
  }

  function kurBoya(tuval: HTMLCanvasElement, kutu: { sol: number; ust: number; boy: number }) {
    const down = (e: PointerEvent) => {
      if (aktifPointerId !== null) return;
      aktifPointerId = e.pointerId;
      aktifTuval = tuval;
      tuval.setPointerCapture(e.pointerId);
      boyaUygula(e, tuval, kutu);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== aktifPointerId || aktifTuval !== tuval) return;
      boyaUygula(e, tuval, kutu);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== aktifPointerId || aktifTuval !== tuval) return;
      aktifPointerId = null;
      aktifTuval = null;
      if (tuval.hasPointerCapture(e.pointerId)) tuval.releasePointerCapture(e.pointerId);
    };
    tuval.style.touchAction = 'none';
    tuval.addEventListener('pointerdown', down);
    tuval.addEventListener('pointermove', move);
    tuval.addEventListener('pointerup', up);
    tuval.addEventListener('pointercancel', up);
    return () => {
      tuval.removeEventListener('pointerdown', down);
      tuval.removeEventListener('pointermove', move);
      tuval.removeEventListener('pointerup', up);
      tuval.removeEventListener('pointercancel', up);
    };
  }

  const sokTanecik = kurBoya(tanecikTuval, tanKutu);
  const sokIsi = kurBoya(isiTuval, isiKutu);

  const oynaTikla = () => {
    if (document.documentElement.dataset.anim === 'kapali') return;
    dongu.degistir();
  };
  const geriTikla = () => {
    if (yur.gecmisDolu <= 0) return;
    geriSariyor = !geriSariyor;
    geriBtn.setAttribute('aria-pressed', String(geriSariyor));
    geriNot.hidden = !geriSariyor;
    if (geriSariyor && document.documentElement.dataset.anim !== 'kapali') dongu.baslat();
    tanecikCiz();
  };
  const tekTikla = () => tekYuruyuscuYenile();
  const sifirlaTikla = () => baslangicKur();

  oynaBtn.addEventListener('click', oynaTikla);
  geriBtn.addEventListener('click', geriTikla);
  tekBtn.addEventListener('click', tekTikla);
  sifirlaBtn.addEventListener('click', sifirlaTikla);

  const fircaDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of fircaBtnler) {
    const fn = () => {
      firca = btn.dataset.firca as FircaId;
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
    sokTanecik();
    sokIsi();
    oynaBtn.removeEventListener('click', oynaTikla);
    geriBtn.removeEventListener('click', geriTikla);
    tekBtn.removeEventListener('click', tekTikla);
    sifirlaBtn.removeEventListener('click', sifirlaTikla);
    for (const [b, fn] of fircaDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  baslangicKur();
}
