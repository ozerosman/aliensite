// Gezegen geçişi sahnesi: kenar kararmalı yıldız, sürüklenebilir gezegen ve dinamik ölçekli ışık eğrisi.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla } from '../sim';
import {
  HAZIR_GECISLER,
  R_GUNES_KM,
  akiKararmali,
  derinliktenK,
  gecisSuresiSaat,
  kenarParlakligi,
  type GecisOrnegi,
} from './gecis';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const K_MIN = 0.005;
const K_MAX = 0.22;
const X_SINIR = 1.55;

function trSayi(x: number, basamak = 1): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function trTam(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function kdanKaydirici(k: number): number {
  const kc = Math.max(K_MIN, Math.min(K_MAX, k));
  return Math.round((Math.log(kc / K_MIN) / Math.log(K_MAX / K_MIN)) * 1000);
}

function kaydiricidanK(val: number): number {
  return K_MIN * (K_MAX / K_MIN) ** (val / 1000);
}

export function kur(kok: HTMLElement): void {
  const yildizTuval = kok.querySelector<HTMLCanvasElement>('[data-yildiz]')!;
  const egriTuval = kok.querySelector<HTMLCanvasElement>('[data-egri]')!;
  const yCtx = yildizTuval.getContext('2d')!;
  const eCtx = egriTuval.getContext('2d')!;

  const boyInput = kok.querySelector<HTMLInputElement>('[data-giris="k"]')!;
  const boyOut = kok.querySelector<HTMLElement>('[data-cikti="k"]')!;
  const gecirBtn = kok.querySelector<HTMLButtonElement>('[data-is="gecir"]')!;
  const sonucEl = kok.querySelector<HTMLElement>('[data-sonuc]')!;
  const hazirBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hazir]')];

  let aktifHazir: GecisOrnegi | null = HAZIR_GECISLER[2]; // HD 209458 b ile başla (net geçiş + b != 0)
  let ryKm = aktifHazir.ryKm;
  let k = aktifHazir.rpKm / aktifHazir.ryKm;
  let b = aktifHazir.b;
  let u1 = aktifHazir.u1;
  let u2 = aktifHazir.u2;
  let gezegenX = -0.35; // yıldız yarıçapı cinsinden

  // Sürükleme durumu
  let yildizCx = 0;
  let yildizCy = 0;
  let yildizR = 100;
  let surukleniyor = false;
  let aktifIsaretci: number | null = null;
  let geciyor = false;

  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (dt) => {
      if (!geciyor) {
        dongu.durdur();
        return;
      }
      gezegenX += dt * 0.72;
      if (gezegenX >= X_SINIR) {
        gezegenX = X_SINIR;
        geciyor = false;
        dongu.durdur();
      }
      ciz();
    },
    degisince: (oynuyor) => {
      gecirBtn.textContent = oynuyor ? 'Dur' : 'Geçir';
      gecirBtn.setAttribute('aria-pressed', String(oynuyor));
    },
  });

  function hazirSec(id: string) {
    const ornek = HAZIR_GECISLER.find((g) => g.id === id);
    if (!ornek) return;
    aktifHazir = ornek;
    ryKm = ornek.ryKm;
    k = ornek.rpKm / ornek.ryKm;
    b = ornek.b;
    u1 = ornek.u1;
    u2 = ornek.u2;
    gezegenX = 0;
    geciyor = false;
    dongu.durdur();
    boyInput.value = String(kdanKaydirici(k));
    for (const btn of hazirBtnler) btn.setAttribute('aria-pressed', String(btn.dataset.hazir === id));
    guncelle();
  }

  function sonucYaz() {
    const enYakinZ = Math.abs(b);
    const enKucukAki = akiKararmali(k, enYakinZ, u1, u2);
    const dusus = 1 - enKucukAki;
    const gercekRp = k * ryKm;

    if (dusus <= 1e-9) {
      sonucEl.textContent = `Gezegen yıldızın önünden geçmiyor (b = ${trSayi(Math.abs(b), 2)}); eğride düşüş yok.`;
      return;
    }
    const tahminK = derinliktenK(enKucukAki);
    const tahminRp = tahminK * ryKm;
    const ppm = dusus * 1e6;
    const dususMetin = ppm < 1000 ? `milyonda ${trSayi(ppm, 0)}` : `%${trSayi(dusus * 100, 2)}`;
    const farkYuzde = ((tahminRp - gercekRp) / gercekRp) * 100;
    const isaret = farkYuzde >= 0 ? '+' : '';
    sonucEl.textContent =
      `Düşüşten (${dususMetin}) karekök alınca yarıçap ${trTam(tahminRp)} km, gerçek yarıçap ${trTam(gercekRp)} km ` +
      (enYakinZ > 1 - k ? '(gezegen yıldızı sıyırıp geçtiği için düşüş boyunu göstermiyor).' : `(fark ${isaret}%${trSayi(farkYuzde, 1)}, yıldızın kenarı ortasından sönük olduğu için).`);
  }

  function guncelle() {
    boyOut.textContent = `Rp/R* = ${trSayi(k, 4)}`;
    sonucYaz();
    ciz();
  }

  function ciz() {
    const r = renkler(kok);

    // 1. Yıldız ve gezegen sahnesi
    {
      const [w, h] = tuvalHazirla(yildizTuval, yCtx);
      yildizCx = w * 0.5;
      yildizCy = h * 0.5;
      yildizR = Math.min(w * 0.27, h * 0.42);

      // Uzay zemini
      yCtx.fillStyle = '#050811';
      yCtx.fillRect(0, 0, w, h);

      // Kenar kararmalı yıldız diski: I(mu) profilinden radyal gradyan
      const grad = yCtx.createRadialGradient(yildizCx, yildizCy, 0, yildizCx, yildizCy, yildizR);
      const durakSayisi = 16;
      for (let i = 0; i <= durakSayisi; i++) {
        const rr = i / durakSayisi;
        const mu = Math.sqrt(Math.max(0, 1 - rr * rr));
        const parlak = Math.max(0, Math.min(1, kenarParlakligi(mu, u1, u2)));
        // Fiziksel parlaklığa bağlı sıcak yıldız tonu
        const R = Math.round(255 * Math.pow(parlak, 0.55));
        const G = Math.round(234 * Math.pow(parlak, 0.78));
        const B = Math.round(176 * Math.pow(parlak, 1.25));
        grad.addColorStop(rr, `rgb(${R}, ${G}, ${B})`);
      }
      yCtx.fillStyle = grad;
      yCtx.beginPath();
      yCtx.arc(yildizCx, yildizCy, yildizR, 0, Math.PI * 2);
      yCtx.fill();

      // Geçiş çizgisi (b yüksekliğinde kesikli)
      const byPx = yildizCy + b * yildizR;
      yCtx.save();
      yCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      yCtx.setLineDash([5, 5]);
      yCtx.lineWidth = 1;
      yCtx.beginPath();
      yCtx.moveTo(yildizCx - X_SINIR * yildizR, byPx);
      yCtx.lineTo(yildizCx + X_SINIR * yildizR, byPx);
      yCtx.stroke();
      yCtx.setLineDash([]);

      // Gezegen diski
      const px = yildizCx + gezegenX * yildizR;
      const py = byPx;
      const rpPx = Math.max(1.2, k * yildizR);

      yCtx.fillStyle = '#04060c';
      yCtx.beginPath();
      yCtx.arc(px, py, rpPx, 0, Math.PI * 2);
      yCtx.fill();

      // Dışarıdayken veya çok küçükken tutulabilsin diye ince halka
      yCtx.strokeStyle = r.vurgu;
      yCtx.lineWidth = rpPx < 5 ? 1.5 : 1;
      yCtx.globalAlpha = rpPx < 5 ? 0.85 : 0.45;
      yCtx.beginPath();
      yCtx.arc(px, py, Math.max(rpPx + 0.5, 7), 0, Math.PI * 2);
      yCtx.stroke();
      yCtx.globalAlpha = 1;

      // Köşe bilgileri (>=14px, çakışmasız)
      yCtx.font = YAZI;
      yCtx.fillStyle = '#d7e3f4';
      yCtx.textAlign = 'left';
      const anlikZ = Math.hypot(gezegenX, b);
      const anlikAki = akiKararmali(k, anlikZ, u1, u2);
      yCtx.fillText(`b = ${trSayi(Math.abs(b), 2)}   akı = ${trSayi(anlikAki, 5)}`, 12, 22);

      yCtx.textAlign = 'right';
      if (aktifHazir) {
        const sure = gecisSuresiSaat(k * ryKm, ryKm, aktifHazir.aAb, aktifHazir.pGun, Math.abs(b));
        yCtx.fillText(sure > 0 ? `Süre: ${trSayi(sure, 2)} saat` : 'Geçiş yok', w - 12, 22);
      } else {
        yCtx.fillText('Gezegeni sürükle', w - 12, 22);
      }
      yCtx.restore();
    }

    // 2. Işık eğrisi
    {
      const [w, h] = tuvalHazirla(egriTuval, eCtx);
      const sol = 84;
      const sag = w - 16;
      const ust = 26;
      const alt = h - 26;
      const gW = Math.max(10, sag - sol);
      const gH = Math.max(10, alt - ust);

      // Eğri örnekleri
      const N = 180;
      let minAki = 1;
      const noktalar: { x: number; f: number }[] = [];
      for (let i = 0; i <= N; i++) {
        const x = -X_SINIR + (2 * X_SINIR * i) / N;
        const f = akiKararmali(k, Math.hypot(x, b), u1, u2);
        if (f < minAki) minAki = f;
        noktalar.push({ x, f });
      }
      const enBuyukDusus = Math.max(1 - minAki, k * k * 0.5, 1e-5);
      const yAlt = 1 - enBuyukDusus * 1.25;
      const yUst = 1 + enBuyukDusus * 0.15;

      const px = (x: number) => sol + ((x + X_SINIR) / (2 * X_SINIR)) * gW;
      const py = (f: number) => alt - ((f - yAlt) / (yUst - yAlt)) * gH;

      eCtx.save();
      eCtx.font = YAZI;

      // 1,0 taban çizgisi
      const y1 = Math.round(py(1)) + 0.5;
      eCtx.strokeStyle = r.cizgi;
      eCtx.lineWidth = 1;
      eCtx.beginPath();
      eCtx.moveTo(sol, y1);
      eCtx.lineTo(sag, y1);
      eCtx.stroke();

      // Düşüş ölçeği çizgisi (en derin nokta)
      const dipDusus = 1 - minAki;
      if (dipDusus > 1e-8) {
        const yDip = Math.round(py(minAki)) + 0.5;
        eCtx.strokeStyle = r.cizgi;
        eCtx.setLineDash([4, 4]);
        eCtx.beginPath();
        eCtx.moveTo(sol, yDip);
        eCtx.lineTo(sag, yDip);
        eCtx.stroke();
        eCtx.setLineDash([]);

        eCtx.fillStyle = r.soluk;
        eCtx.textAlign = 'right';
        const ppm = dipDusus * 1e6;
        const dipEtiket = ppm < 1000 ? `−${trSayi(ppm, 0)} ppm` : `−%${trSayi(dipDusus * 100, 2)}`;
        eCtx.fillText(dipEtiket, sol - 8, Math.min(alt, Math.max(ust + 22, yDip + 5)));
      }

      eCtx.fillStyle = r.soluk;
      eCtx.textAlign = 'right';
      eCtx.fillText('1,0', sol - 8, y1 + 5);

      // Eksen çerçevesi
      eCtx.strokeStyle = r.soluk;
      eCtx.beginPath();
      eCtx.moveTo(sol, ust);
      eCtx.lineTo(sol, alt);
      eCtx.lineTo(sag, alt);
      eCtx.stroke();

      // Başlık ve ölçek açıklaması
      eCtx.textAlign = 'left';
      const olcekPpm = dipDusus * 1e6;
      const olcekBilgi =
        dipDusus > 1e-8
          ? olcekPpm < 1000
            ? `Işık eğrisi · en derin düşüş milyonda ${trSayi(olcekPpm, 0)}`
            : `Işık eğrisi · en derin düşüş %${trSayi(dipDusus * 100, 2)}`
          : 'Işık eğrisi · geçiş yok';
      eCtx.fillText(olcekBilgi, sol, 17);

      // Tam eğri (soluk kılavuz)
      eCtx.strokeStyle = r.cizgi;
      eCtx.lineWidth = 1.5;
      eCtx.beginPath();
      for (let i = 0; i < noktalar.length; i++) {
        const x = px(noktalar[i].x);
        const y = py(noktalar[i].f);
        i === 0 ? eCtx.moveTo(x, y) : eCtx.lineTo(x, y);
      }
      eCtx.stroke();

      // Gezegenin şu ana kadar geçtiği kısım (parlak eğri)
      eCtx.strokeStyle = r.vurgu;
      eCtx.lineWidth = 2.5;
      eCtx.beginPath();
      let basladi = false;
      for (let i = 0; i < noktalar.length; i++) {
        if (noktalar[i].x > gezegenX) break;
        const x = px(noktalar[i].x);
        const y = py(noktalar[i].f);
        if (!basladi) {
          eCtx.moveTo(x, y);
          basladi = true;
        } else {
          eCtx.lineTo(x, y);
        }
      }
      const anlikF = akiKararmali(k, Math.hypot(gezegenX, b), u1, u2);
      if (basladi) eCtx.lineTo(px(gezegenX), py(anlikF));
      eCtx.stroke();

      // Anlık nokta
      eCtx.fillStyle = r.sicak || r.vurgu;
      eCtx.beginPath();
      eCtx.arc(px(gezegenX), py(anlikF), 5, 0, Math.PI * 2);
      eCtx.fill();

      // Yatay uç etiketleri
      eCtx.fillStyle = r.soluk;
      eCtx.textAlign = 'left';
      eCtx.fillText('Giriş', sol, h - 7);
      eCtx.textAlign = 'center';
      eCtx.fillText('Orta', sol + gW / 2, h - 7);
      eCtx.textAlign = 'right';
      eCtx.fillText('Çıkış', sag, h - 7);
      eCtx.restore();
    }
  }

  // Fare/dokunmatik sürükleme
  function tuvalKonum(e: PointerEvent): [number, number] {
    const rect = yildizTuval.getBoundingClientRect();
    const sx = rect.width > 0 ? yildizTuval.clientWidth / rect.width : 1;
    const sy = rect.height > 0 ? yildizTuval.clientHeight / rect.height : 1;
    return [(e.clientX - rect.left) * sx, (e.clientY - rect.top) * sy];
  }

  function konumaTasi(xPx: number, yPx: number) {
    gezegenX = Math.max(-X_SINIR, Math.min(X_SINIR, (xPx - yildizCx) / yildizR));
    b = Math.max(-1.2, Math.min(1.2, (yPx - yildizCy) / yildizR));
    sonucYaz();
    ciz();
  }

  function pointerDown(e: PointerEvent) {
    if (aktifIsaretci !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    aktifIsaretci = e.pointerId;
    surukleniyor = true;
    geciyor = false;
    dongu.durdur();
    yildizTuval.setPointerCapture(e.pointerId);
    const [x, y] = tuvalKonum(e);
    konumaTasi(x, y);
    e.preventDefault();
  }

  function pointerMove(e: PointerEvent) {
    if (!surukleniyor || aktifIsaretci !== e.pointerId) return;
    const [x, y] = tuvalKonum(e);
    konumaTasi(x, y);
  }

  function pointerUp(e: PointerEvent) {
    if (aktifIsaretci !== e.pointerId) return;
    aktifIsaretci = null;
    surukleniyor = false;
  }

  yildizTuval.style.touchAction = 'none';
  yildizTuval.addEventListener('pointerdown', pointerDown);
  yildizTuval.addEventListener('pointermove', pointerMove);
  yildizTuval.addEventListener('pointerup', pointerUp);
  yildizTuval.addEventListener('pointercancel', pointerUp);

  const boyDegisti = () => {
    k = kaydiricidanK(Number(boyInput.value));
    if (!aktifHazir) ryKm = R_GUNES_KM;
    for (const btn of hazirBtnler) btn.setAttribute('aria-pressed', 'false');
    aktifHazir = null;
    guncelle();
  };

  const gecirTikla = () => {
    if (geciyor) {
      geciyor = false;
      dongu.durdur();
      return;
    }
    if (!animAcik() || document.documentElement.dataset.anim === 'kapali') {
      gezegenX = 0;
      ciz();
      return;
    }
    if (gezegenX >= X_SINIR - 0.05) gezegenX = -X_SINIR;
    else gezegenX = -X_SINIR;
    geciyor = true;
    dongu.baslat();
  };

  const hazirDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of hazirBtnler) {
    const fn = () => hazirSec(btn.dataset.hazir!);
    btn.addEventListener('click', fn);
    hazirDinleyiciler.push([btn, fn]);
  }

  const yenidenCiz = () => ciz();
  boyInput.addEventListener('input', boyDegisti);
  gecirBtn.addEventListener('click', gecirTikla);
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', yenidenCiz);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    yildizTuval.removeEventListener('pointerdown', pointerDown);
    yildizTuval.removeEventListener('pointermove', pointerMove);
    yildizTuval.removeEventListener('pointerup', pointerUp);
    yildizTuval.removeEventListener('pointercancel', pointerUp);
    boyInput.removeEventListener('input', boyDegisti);
    gecirBtn.removeEventListener('click', gecirTikla);
    for (const [btn, fn] of hazirDinleyiciler) btn.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', yenidenCiz);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  boyInput.value = String(kdanKaydirici(k));
  guncelle();
}
