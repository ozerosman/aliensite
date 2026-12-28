// Üç cisim (2–5 cisim) sahnesi: sürüklenen cisimler, çekilen hız okları, kütle kaydırıcısı,
// kütle merkezini izleyen ve açılan kamera, yakın geçişte otomatik yavaşlatma,
// "Az oynat" (1e-6 kayık kopya) ve altta logaritmik fark grafiği.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  enerji,
  hazirSistem,
  konumFarki,
  kutleMerkezi,
  sistemKopyala,
  sistemKur,
  zamanIlerle,
  type CisimBaslangic,
  type HazirSistemId,
  type UcCisimDurum,
} from './uc-cisim';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const IZ_MAKS = 240;
const FARK_MAKS = 400;
const SAPMA = 1e-6;
const CISIM_RENK = ['#ffd08a', '#66d9ef', '#ff7aa2', '#7cf5b6', '#bba6ff'];
const FARK_Y_ISARET = [-6, -3, 0];
const FARK_Y_ETIKET = ['10⁻⁶', '10⁻³', '1'];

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
  const sahneTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="sahne"]')!;
  const sCtx = sahneTuval.getContext('2d')!;
  const farkTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="fark"]')!;
  const fCtx = farkTuval.getContext('2d')!;
  const farkKap = kok.querySelector<HTMLElement>('[data-fark-kap]')!;

  const hazirBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hazir]')];
  const oynaBtn = kok.querySelector<HTMLButtonElement>('[data-is="oyna"]')!;
  const bastanBtn = kok.querySelector<HTMLButtonElement>('[data-is="bastan"]')!;
  const kopyaBtn = kok.querySelector<HTMLButtonElement>('[data-is="kopya"]')!;
  const ekleBtn = kok.querySelector<HTMLButtonElement>('[data-is="ekle"]')!;
  const silBtn = kok.querySelector<HTMLButtonElement>('[data-is="sil"]')!;

  const hizGirdi = kok.querySelector<HTMLInputElement>('[data-g="hiz"]')!;
  const hizCikti = kok.querySelector<HTMLOutputElement>('[data-o="hiz"]')!;
  const kutleGirdi = kok.querySelector<HTMLInputElement>('[data-g="kutle"]')!;
  const kutleCikti = kok.querySelector<HTMLOutputElement>('[data-o="kutle"]')!;
  const kutleAd = kok.querySelector<HTMLElement>('[data-s="secili"]')!;
  const enerjiSapmaEl = kok.querySelector<HTMLElement>('[data-s="dE"]')!;

  let palet: Renkler = renkler(kok);
  let hizCarpan = sinirliSayi(hizGirdi.value, 0.2, 4.0, 1.0);
  let kopyaAcik = false;
  let secili = 0;

  let baslangicListesi: CisimBaslangic[] = hazirSistem('sekiz');
  let durum: UcCisimDurum = sistemKur(baslangicListesi);
  let kopya: UcCisimDurum | null = null;

  // Önceden ayrılmış iz halka tamponları (en çok 5 cisim × IZ_MAKS)
  const izX = Array.from({ length: 5 }, () => new Float32Array(IZ_MAKS));
  const izY = Array.from({ length: 5 }, () => new Float32Array(IZ_MAKS));
  let izYaz = 0;
  let izDolu = 0;

  // Logaritmik fark grafiği tamponu
  const farkT = new Float32Array(FARK_MAKS);
  const farkLog = new Float32Array(FARK_MAKS);
  let farkSayi = 0;
  let sonrakiFarkT = 0;

  // Kamera (kütle merkezini izler, kaçan cisim olunca yumuşakça açılır)
  let camX = 0;
  let camY = 0;
  let camYari = 2.2;
  let yavasCarpan = 1;
  let aktifW = 400;
  let aktifH = 360;

  function izTemizle() {
    izYaz = 0;
    izDolu = 0;
    farkSayi = 0;
    sonrakiFarkT = 0;
  }

  function izKaydet() {
    for (let i = 0; i < durum.n; i++) {
      const o = i << 2;
      izX[i][izYaz] = durum.y[o];
      izY[i][izYaz] = durum.y[o + 1];
    }
    izYaz = (izYaz + 1) % IZ_MAKS;
    if (izDolu < IZ_MAKS) izDolu++;
  }

  function farkKaydet() {
    if (!kopyaAcik || !kopya) return;
    const f = Math.max(1e-8, konumFarki(durum, kopya));
    const lv = Math.log10(f);
    if (farkSayi < FARK_MAKS) {
      farkT[farkSayi] = durum.t;
      farkLog[farkSayi] = lv;
      farkSayi++;
    } else {
      farkT.copyWithin(0, 1);
      farkLog.copyWithin(0, 1);
      farkT[FARK_MAKS - 1] = durum.t;
      farkLog[FARK_MAKS - 1] = lv;
    }
  }

  function kameraHedefi(aninda = false) {
    const km = kutleMerkezi(durum);
    let maksR = 1.4;
    for (let i = 0; i < durum.n; i++) {
      const o = i << 2;
      const r = Math.hypot(durum.y[o] - km.x, durum.y[o + 1] - km.y);
      if (r > maksR) maksR = r;
    }
    const hedefYari = Math.min(28, Math.max(1.8, maksR * 1.38));
    if (aninda) {
      camX = km.x;
      camY = km.y;
      camYari = hedefYari;
    } else {
      camX += (km.x - camX) * 0.14;
      camY += (km.y - camY) * 0.14;
      // Uzaklaşma hızlı, geri daralma yavaş (kaçan olunca sarsılmasın)
      const k = hedefYari > camYari ? 0.12 : 0.03;
      camYari += (hedefYari - camYari) * k;
    }
  }

  function baslangicKaydet() {
    baslangicListesi = [];
    for (let i = 0; i < durum.n; i++) {
      const o = i << 2;
      baslangicListesi.push({
        m: durum.m[i],
        x: durum.y[o],
        y: durum.y[o + 1],
        vx: durum.y[o + 2],
        vy: durum.y[o + 3],
      });
    }
  }

  function enerjiBilgiYaz() {
    const dE = Math.abs(enerji(durum) - durum.e0);
    enerjiSapmaEl.textContent = dE < 1e-11 ? '< 10⁻¹¹' : dE.toExponential(1).replace('.', ',');
  }

  function denetimGuncelle() {
    if (secili >= durum.n) secili = durum.n - 1;
    kutleAd.textContent = `Cisim ${secili + 1}`;
    kutleGirdi.value = durum.m[secili].toFixed(2);
    kutleCikti.textContent = trSayi(durum.m[secili], 2);
    hizCikti.textContent = `${trSayi(hizCarpan, 1)}×`;
    ekleBtn.disabled = durum.n >= 5;
    silBtn.disabled = durum.n <= 2;
    farkKap.hidden = !kopyaAcik;
    kopyaBtn.setAttribute('aria-pressed', String(kopyaAcik));
    enerjiBilgiYaz();
  }

  function sistemiYenidenKur(liste: CisimBaslangic[]) {
    baslangicListesi = liste.map((c) => ({ ...c }));
    durum = sistemKur(baslangicListesi);
    kopya = kopyaAcik ? sistemKopyala(durum, SAPMA) : null;
    yavasCarpan = 1;
    izTemizle();
    izKaydet();
    farkKaydet();
    kameraHedefi(true);
    denetimGuncelle();
    hepsiniCiz();
  }

  function dunyadanPiksel(wx: number, wy: number): [number, number] {
    const olcek = Math.min(aktifW, aktifH) / (2 * camYari);
    return [aktifW * 0.5 + (wx - camX) * olcek, aktifH * 0.52 - (wy - camY) * olcek];
  }

  function pikseldenDunya(px: number, py: number): [number, number] {
    const olcek = Math.min(aktifW, aktifH) / (2 * camYari);
    return [camX + (px - aktifW * 0.5) / olcek, camY + (aktifH * 0.52 - py) / olcek];
  }

  function cisimYaricapPx(m: number): number {
    return Math.max(5.5, Math.min(18, 7.5 * Math.cbrt(Math.max(0.01, m))));
  }

  // ================================================================ ÇİZİM
  function sahneCiz() {
    const [w, h] = tuvalHazirla(sahneTuval, sCtx);
    if (w < 80 || h < 80) return;
    aktifW = w;
    aktifH = h;

    sCtx.fillStyle = '#070b14';
    sCtx.fillRect(0, 0, w, h);

    const olcek = Math.min(w, h) / (2 * camYari);
    const toPx = (wx: number) => w * 0.5 + (wx - camX) * olcek;
    const toPy = (wy: number) => h * 0.52 - (wy - camY) * olcek;

    sCtx.save();

    // Kütle merkezi işareti
    const km = kutleMerkezi(durum);
    const kmX = toPx(km.x);
    const kmY = toPy(km.y);
    sCtx.strokeStyle = 'rgba(160, 185, 220, 0.35)';
    sCtx.lineWidth = 1;
    sCtx.beginPath();
    sCtx.moveTo(kmX - 6, kmY);
    sCtx.lineTo(kmX + 6, kmY);
    sCtx.moveTo(kmX, kmY - 6);
    sCtx.lineTo(kmX, kmY + 6);
    sCtx.stroke();

    // Sönen izler
    if (izDolu > 1) {
      const bas = izDolu < IZ_MAKS ? 0 : izYaz;
      const parca = 6;
      for (let i = 0; i < durum.n; i++) {
        const renk = CISIM_RENK[i % CISIM_RENK.length];
        sCtx.strokeStyle = renk;
        sCtx.lineWidth = 1.6;
        for (let p = 0; p < parca; p++) {
          const k0 = Math.floor((p * (izDolu - 1)) / parca);
          const k1 = Math.floor(((p + 1) * (izDolu - 1)) / parca);
          if (k1 <= k0) continue;
          sCtx.globalAlpha = 0.08 + 0.62 * ((p + 1) / parca);
          sCtx.beginPath();
          for (let k = k0; k <= k1; k++) {
            const idx = (bas + k) % IZ_MAKS;
            const px = toPx(izX[i][idx]);
            const py = toPy(izY[i][idx]);
            if (k === k0) sCtx.moveTo(px, py);
            else sCtx.lineTo(px, py);
          }
          sCtx.stroke();
        }
      }
      sCtx.globalAlpha = 1;
    }

    // "Az oynat" soluk kopyası
    if (kopyaAcik && kopya) {
      for (let i = 0; i < kopya.n; i++) {
        const o = i << 2;
        const px = toPx(kopya.y[o]);
        const py = toPy(kopya.y[o + 1]);
        const r = cisimYaricapPx(kopya.m[i]);
        sCtx.strokeStyle = CISIM_RENK[i % CISIM_RENK.length];
        sCtx.globalAlpha = 0.45;
        sCtx.lineWidth = 1.6;
        sCtx.beginPath();
        sCtx.arc(px, py, r + 2, 0, Math.PI * 2);
        sCtx.stroke();
      }
      sCtx.globalAlpha = 1;
    }

    // Hız okları (durdurulmuşken ya da seçili cisimde net)
    const okOlcek = 0.55;
    for (let i = 0; i < durum.n; i++) {
      const o = i << 2;
      const px = toPx(durum.y[o]);
      const py = toPy(durum.y[o + 1]);
      const ux = toPx(durum.y[o] + durum.y[o + 2] * okOlcek);
      const uy = toPy(durum.y[o + 1] + durum.y[o + 3] * okOlcek);
      const renk = CISIM_RENK[i % CISIM_RENK.length];

      if (!dongu.oynuyor || i === secili) {
        sCtx.strokeStyle = renk;
        sCtx.globalAlpha = dongu.oynuyor ? 0.5 : 0.9;
        sCtx.lineWidth = 1.8;
        sCtx.beginPath();
        sCtx.moveTo(px, py);
        sCtx.lineTo(ux, uy);
        sCtx.stroke();
        // Ok ucu tutamacı
        sCtx.fillStyle = renk;
        sCtx.beginPath();
        sCtx.arc(ux, uy, 4, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.globalAlpha = 1;
      }

      // Cisim diski
      const r = cisimYaricapPx(durum.m[i]);
      sCtx.fillStyle = renk;
      sCtx.beginPath();
      sCtx.arc(px, py, r, 0, Math.PI * 2);
      sCtx.fill();
      if (i === secili) {
        sCtx.strokeStyle = '#ffffff';
        sCtx.lineWidth = 2;
        sCtx.beginPath();
        sCtx.arc(px, py, r + 3.5, 0, Math.PI * 2);
        sCtx.stroke();
      }
    }

    // Üst bilgi satırı (14 px)
    sCtx.font = YAZI;
    sCtx.textBaseline = 'top';
    sCtx.textAlign = 'left';
    sCtx.fillStyle = palet.metin || '#edf2fa';
    sCtx.fillText(`t = ${trSayi(durum.t, 2)}`, 10, 6);

    if (durum.carpisti) {
      sCtx.textAlign = 'right';
      sCtx.fillStyle = '#ff7aa2';
      sCtx.fillText(w >= 320 ? 'Çarpıştılar (adım < 10⁻⁹)' : 'Çarpıştılar', w - 10, 6);
    } else if (yavasCarpan < 0.92) {
      sCtx.textAlign = 'right';
      sCtx.fillStyle = palet.sicak || '#ffb86c';
      const kat = trSayi(1 / yavasCarpan, 1);
      sCtx.fillText(w >= 380 ? `Yakın geçiş — ${kat}× yavaşlatıldı` : `${kat}× yavaş`, w - 10, 6);
    } else if (w >= 440) {
      sCtx.textAlign = 'right';
      sCtx.fillStyle = palet.soluk || '#9eb0c8';
      sCtx.fillText('Cismi sürükle · Hız okunu ucundan çek', w - 10, 6);
    }

    sCtx.restore();
  }

  function farkCiz() {
    if (!kopyaAcik) return;
    const [w, h] = tuvalHazirla(farkTuval, fCtx);
    if (w < 100 || h < 50) return;

    const sol = 54;
    const sag = w - 12;
    const ust = 22;
    const alt = h - 18;
    const yMin = -7;
    const yMax = 2;
    const tMaks = Math.max(10, durum.t);

    const px = (t: number) => sol + (t / tMaks) * (sag - sol);
    const py = (lv: number) => alt - ((Math.max(yMin, Math.min(yMax, lv)) - yMin) / (yMax - yMin)) * (alt - ust);

    fCtx.save();
    fCtx.font = YAZI;
    fCtx.lineWidth = 1;

    for (let i = 0; i < FARK_Y_ISARET.length; i++) {
      const y = Math.round(py(FARK_Y_ISARET[i])) + 0.5;
      fCtx.strokeStyle = palet.cizgi;
      fCtx.globalAlpha = 0.45;
      fCtx.beginPath();
      fCtx.moveTo(sol, y);
      fCtx.lineTo(sag, y);
      fCtx.stroke();
      fCtx.globalAlpha = 1;
      fCtx.fillStyle = palet.soluk;
      fCtx.textAlign = 'right';
      fCtx.textBaseline = 'middle';
      fCtx.fillText(FARK_Y_ETIKET[i], sol - 6, y);
    }

    if (farkSayi > 1) {
      fCtx.strokeStyle = palet.sicak || '#ffb86c';
      fCtx.lineWidth = 2;
      fCtx.beginPath();
      for (let i = 0; i < farkSayi; i++) {
        const x = px(farkT[i]);
        const y = py(farkLog[i]);
        if (i === 0) fCtx.moveTo(x, y);
        else fCtx.lineTo(x, y);
      }
      fCtx.stroke();
    }

    fCtx.fillStyle = palet.metin;
    fCtx.textAlign = 'left';
    fCtx.textBaseline = 'top';
    fCtx.fillText(w >= 380 ? 'Kopya farkı (log₁₀ Δr · başlangıç 10⁻⁶)' : 'Kopya farkı (log₁₀ Δr)', sol + 4, 2);
    fCtx.restore();
  }

  function hepsiniCiz() {
    sahneCiz();
    farkCiz();
  }

  // ================================================================ DÖNGÜ
  // donguKur, degisince'yi kurulurken bir kez çağırır; o anda dongu daha atanmamıştır
  let hazir = false;
  const dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    degisince: (oynuyor) => {
      oynaBtn.textContent = oynuyor ? 'Durdur' : 'Oynat';
      oynaBtn.setAttribute('aria-pressed', String(oynuyor));
      if (hazir) sahneCiz();
    },
    adim: (gecen) => {
      if (document.documentElement.dataset.anim === 'kapali' || durum.carpisti) {
        dongu.durdur();
        return;
      }
      // Yakın geçişte görüntüyü kendiliğinden yavaşlat
      yavasCarpan = durum.enYakin < 0.45 ? Math.max(0.15, Math.min(1, durum.enYakin / 0.45)) : 1;
      const dtSim = Math.min(0.15, gecen * hizCarpan * yavasCarpan * 1.15);
      zamanIlerle(durum, dtSim, 1e-10, 4000);
      if (kopyaAcik && kopya && !kopya.carpisti) {
        zamanIlerle(kopya, dtSim, 1e-10, 4000);
      }
      izKaydet();
      if (durum.t >= sonrakiFarkT) {
        sonrakiFarkT = durum.t + 0.08;
        farkKaydet();
      }
      kameraHedefi(false);
      enerjiBilgiYaz();
      hepsiniCiz();
    },
  });
  hazir = true;

  // ================================================================ SÜRÜKLEME
  let aktifPointerId: number | null = null;
  let surukleMod: 'cisim' | 'hiz' = 'cisim';
  let surukleIdx = 0;

  function tuvalPx(e: PointerEvent): [number, number] {
    const rect = sahneTuval.getBoundingClientRect();
    return [
      rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * sahneTuval.clientWidth : 0,
      rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * sahneTuval.clientHeight : 0,
    ];
  }

  const pointerDown = (e: PointerEvent) => {
    if (aktifPointerId !== null) return;
    const [px, py] = tuvalPx(e);
    const okOlcek = 0.55;

    // 1) Önce hız okunun ucunu kontrol et
    for (let i = 0; i < durum.n; i++) {
      const o = i << 2;
      const [ux, uy] = dunyadanPiksel(durum.y[o] + durum.y[o + 2] * okOlcek, durum.y[o + 1] + durum.y[o + 3] * okOlcek);
      if (Math.hypot(px - ux, py - uy) < 14) {
        surukleMod = 'hiz';
        surukleIdx = i;
        secili = i;
        aktifPointerId = e.pointerId;
        sahneTuval.setPointerCapture(e.pointerId);
        dongu.durdur();
        denetimGuncelle();
        sahneCiz();
        return;
      }
    }

    // 2) Cisim gövdesini kontrol et
    for (let i = 0; i < durum.n; i++) {
      const o = i << 2;
      const [cx, cy] = dunyadanPiksel(durum.y[o], durum.y[o + 1]);
      if (Math.hypot(px - cx, py - cy) < Math.max(16, cisimYaricapPx(durum.m[i]) + 6)) {
        surukleMod = 'cisim';
        surukleIdx = i;
        secili = i;
        aktifPointerId = e.pointerId;
        sahneTuval.setPointerCapture(e.pointerId);
        dongu.durdur();
        denetimGuncelle();
        sahneCiz();
        return;
      }
    }
  };

  const pointerMove = (e: PointerEvent) => {
    if (e.pointerId !== aktifPointerId) return;
    const [px, py] = tuvalPx(e);
    const [wx, wy] = pikseldenDunya(px, py);
    const o = surukleIdx << 2;
    if (surukleMod === 'cisim') {
      // Başka bir cismin tam üstüne (sıfır uzaklığa) binmesini önle
      let nx = wx;
      let ny = wy;
      for (let i = 0; i < durum.n; i++) {
        if (i === surukleIdx) continue;
        const oi = i << 2;
        const dx = nx - durum.y[oi];
        const dy = ny - durum.y[oi + 1];
        const r = Math.hypot(dx, dy);
        if (r < 0.04) {
          const aci = r > 1e-6 ? Math.atan2(dy, dx) : 0;
          nx = durum.y[oi] + 0.04 * Math.cos(aci);
          ny = durum.y[oi + 1] + 0.04 * Math.sin(aci);
        }
      }
      durum.y[o] = nx;
      durum.y[o + 1] = ny;
    } else {
      durum.y[o + 2] = (wx - durum.y[o]) / 0.55;
      durum.y[o + 3] = (wy - durum.y[o + 1]) / 0.55;
    }
    durum.t = 0;
    durum.carpisti = false;
    durum.k1Hazir = false;
    durum.e0 = enerji(durum);
    baslangicKaydet();
    kopya = kopyaAcik ? sistemKopyala(durum, SAPMA) : null;
    izTemizle();
    izKaydet();
    farkKaydet();
    enerjiBilgiYaz();
    hepsiniCiz();
  };

  const pointerUp = (e: PointerEvent) => {
    if (e.pointerId !== aktifPointerId) return;
    aktifPointerId = null;
    if (sahneTuval.hasPointerCapture(e.pointerId)) sahneTuval.releasePointerCapture(e.pointerId);
  };

  sahneTuval.style.touchAction = 'none';
  sahneTuval.addEventListener('pointerdown', pointerDown);
  sahneTuval.addEventListener('pointermove', pointerMove);
  sahneTuval.addEventListener('pointerup', pointerUp);
  sahneTuval.addEventListener('pointercancel', pointerUp);

  // ================================================================ DÜĞMELER
  const oynaTikla = () => {
    if (document.documentElement.dataset.anim === 'kapali') return;
    if (durum.carpisti) {
      sistemiYenidenKur(baslangicListesi);
    }
    dongu.degistir();
  };
  const bastanTikla = () => sistemiYenidenKur(baslangicListesi);
  const kopyaTikla = () => {
    kopyaAcik = !kopyaAcik;
    sistemiYenidenKur(baslangicListesi);
  };
  const ekleTikla = () => {
    if (durum.n >= 5) return;
    const yeniListe = baslangicListesi.slice();
    const aci = yeniListe.length * 1.4;
    yeniListe.push({
      m: 0.5,
      x: 1.5 * Math.cos(aci),
      y: 1.5 * Math.sin(aci),
      vx: -0.6 * Math.sin(aci),
      vy: 0.6 * Math.cos(aci),
    });
    secili = yeniListe.length - 1;
    for (const b of hazirBtnler) b.setAttribute('aria-pressed', 'false');
    sistemiYenidenKur(yeniListe);
  };
  const silTikla = () => {
    if (durum.n <= 2) return;
    const yeniListe = baslangicListesi.filter((_, idx) => idx !== secili);
    secili = Math.min(secili, yeniListe.length - 1);
    for (const b of hazirBtnler) b.setAttribute('aria-pressed', 'false');
    sistemiYenidenKur(yeniListe);
  };
  const hizDegis = () => {
    hizCarpan = sinirliSayi(hizGirdi.value, 0.2, 4.0, 1.0);
    hizCikti.textContent = `${trSayi(hizCarpan, 1)}×`;
  };
  const kutleDegis = () => {
    const yeniM = sinirliSayi(kutleGirdi.value, 0.05, 6.0, 1.0);
    durum.m[secili] = yeniM;
    durum.t = 0;
    durum.carpisti = false;
    durum.k1Hazir = false;
    durum.e0 = enerji(durum);
    baslangicKaydet();
    kopya = kopyaAcik ? sistemKopyala(durum, SAPMA) : null;
    izTemizle();
    izKaydet();
    farkKaydet();
    denetimGuncelle();
    hepsiniCiz();
  };

  oynaBtn.addEventListener('click', oynaTikla);
  bastanBtn.addEventListener('click', bastanTikla);
  kopyaBtn.addEventListener('click', kopyaTikla);
  ekleBtn.addEventListener('click', ekleTikla);
  silBtn.addEventListener('click', silTikla);
  hizGirdi.addEventListener('input', hizDegis);
  kutleGirdi.addEventListener('input', kutleDegis);

  const hazirDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of hazirBtnler) {
    const fn = () => {
      const id = btn.dataset.hazir as HazirSistemId;
      for (const b of hazirBtnler) b.setAttribute('aria-pressed', String(b === btn));
      secili = 0;
      sistemiYenidenKur(hazirSistem(id));
    };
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
    sahneTuval.removeEventListener('pointerdown', pointerDown);
    sahneTuval.removeEventListener('pointermove', pointerMove);
    sahneTuval.removeEventListener('pointerup', pointerUp);
    sahneTuval.removeEventListener('pointercancel', pointerUp);
    oynaBtn.removeEventListener('click', oynaTikla);
    bastanBtn.removeEventListener('click', bastanTikla);
    kopyaBtn.removeEventListener('click', kopyaTikla);
    ekleBtn.removeEventListener('click', ekleTikla);
    silBtn.removeEventListener('click', silTikla);
    hizGirdi.removeEventListener('input', hizDegis);
    kutleGirdi.removeEventListener('input', kutleDegis);
    for (const [b, fn] of hazirDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  sistemiYenidenKur(hazirSistem('sekiz'));
}
