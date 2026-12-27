// Çarpışan moleküller sahnesi: 2B gaz kutusu, hız dağılımı ve kalan A grafiği.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla } from '../sim';
import { GazKutusu, beklenenGecisOrani, hizYogunlugu } from './gaz';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const SABIT_DT = 0.04;
const ZAMAN_HIZI = 3.5; // görsel akış için kutu zamanı / gerçek saniye
const EN_COK_GECMIS = 300;

function trSayi(x: number, basamak = 1): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

export function kur(kok: HTMLElement): void {
  const kutuTuval = kok.querySelector<HTMLCanvasElement>('[data-kutu]')!;
  const hizTuval = kok.querySelector<HTMLCanvasElement>('[data-hiz]')!;
  const kalanTuval = kok.querySelector<HTMLCanvasElement>('[data-kalan]')!;
  const kCtx = kutuTuval.getContext('2d')!;
  const hCtx = hizTuval.getContext('2d')!;
  const aCtx = kalanTuval.getContext('2d')!;

  const sicInput = kok.querySelector<HTMLInputElement>('[data-giris="T"]')!;
  const esikInput = kok.querySelector<HTMLInputElement>('[data-giris="Ea"]')!;
  const sicOut = kok.querySelector<HTMLElement>('[data-cikti="T"]')!;
  const esikOut = kok.querySelector<HTMLElement>('[data-cikti="Ea"]')!;
  const sonucEl = kok.querySelector<HTMLElement>('[data-sonuc]')!;
  const durBtn = kok.querySelector<HTMLButtonElement>('[data-is="dur"]')!;
  const bastanBtn = kok.querySelector<HTMLButtonElement>('[data-is="bastan"]')!;

  // kutu tuvalin oranında: iki yönde ölçek aynı, toplar gerçekten değince çarpışır
  const kutuEni = () => 78 * Math.min(2.4, Math.max(1, kutuTuval.clientWidth / Math.max(1, kutuTuval.clientHeight)));
  let tohum = 101;
  let gaz = new GazKutusu({
    sayi: 400,
    genislik: kutuEni(),
    yukseklik: 78,
    yaricap: 0.9,
    sicaklik: Number(sicInput.value),
    esik: Number(esikInput.value),
    tohum,
    duvar: true,
    tepkimeAcik: true,
  });
  let birikim = 0;
  let sonrakiKayit = 0;
  let kalanGecmis: { t: number; a: number }[] = [{ t: 0, a: gaz.kalanA }];

  function etiketleriGuncelle() {
    sicOut.textContent = trSayi(Number(sicInput.value), 1);
    esikOut.textContent = trSayi(Number(esikInput.value), 1);
  }

  function sonucYaz() {
    const p = gaz.sonPencere();
    if (p.toplam === 0) {
      sonucEl.textContent = 'Henüz çarpışma yok.';
      return;
    }
    const beklenen = Math.round(p.toplam * beklenenGecisOrani(gaz.esik, gaz.sicaklik()));
    sonucEl.textContent = `Son ${p.toplam} çarpışmada eşiği geçen: ${p.gecen}. Formülün beklediği: ${beklenen}.`;
  }

  function bastanKur() {
    tohum += 1;
    gaz = new GazKutusu({
      sayi: 400,
      genislik: kutuEni(),
      yukseklik: 78,
      yaricap: 0.9,
      sicaklik: Number(sicInput.value),
      esik: Number(esikInput.value),
      tohum,
      duvar: true,
      tepkimeAcik: true,
    });
    birikim = 0;
    sonrakiKayit = 0;
    kalanGecmis = [{ t: 0, a: gaz.kalanA }];
    sonucYaz();
    ciz();
  }

  function ciz() {
    const r = renkler(kok);
    const renkA = r.vurgu || '#5fe0e0';
    const renkB = '#55d4e6';

    // 1. Molekül kutusu
    {
      const [w, h] = tuvalHazirla(kutuTuval, kCtx);
      const sx = w / gaz.genislik;
      const sy = h / gaz.yukseklik;
      const rPx = Math.max(2.2, gaz.r * Math.min(sx, sy));

      // Eşiği geçen çarpışma parlamaları
      for (const p of gaz.parlamalar) {
        const px = p.x * sx;
        const py = p.y * sy;
        const cap = rPx * (1.8 + (1 - p.omur) * 3.2);
        kCtx.save();
        kCtx.globalAlpha = Math.max(0, p.omur * 0.85);
        kCtx.strokeStyle = renkB;
        kCtx.lineWidth = 2;
        kCtx.beginPath();
        kCtx.arc(px, py, cap, 0, Math.PI * 2);
        kCtx.stroke();
        kCtx.restore();
      }

      // A molekülleri
      kCtx.fillStyle = renkA;
      kCtx.beginPath();
      for (let i = 0; i < gaz.n; i++) {
        if (gaz.tur[i] !== 0) continue;
        const px = gaz.x[i] * sx;
        const py = gaz.y[i] * sy;
        kCtx.moveTo(px + rPx, py);
        kCtx.arc(px, py, rPx, 0, Math.PI * 2);
      }
      kCtx.fill();

      // B molekülleri
      kCtx.fillStyle = renkB;
      kCtx.beginPath();
      for (let i = 0; i < gaz.n; i++) {
        if (gaz.tur[i] !== 1) continue;
        const px = gaz.x[i] * sx;
        const py = gaz.y[i] * sy;
        kCtx.moveTo(px + rPx, py);
        kCtx.arc(px, py, rPx, 0, Math.PI * 2);
      }
      kCtx.fill();

      // Üst köşe sayaç (14px)
      kCtx.save();
      kCtx.font = YAZI;
      kCtx.fillStyle = 'rgba(4,12,15,0.82)';
      kCtx.fillRect(4, 5, 150, 24);
      kCtx.fillStyle = r.metin;
      kCtx.textAlign = 'left';
      kCtx.fillText(`A: ${gaz.kalanA}   B: ${gaz.n - gaz.kalanA}`, 10, 22);
      kCtx.restore();
    }

    // 2. Hız dağılımı (çubuklar kutudan, çizgi formülden)
    {
      const [w, h] = tuvalHazirla(hizTuval, hCtx);
      const T = gaz.sicaklik();
      const vMax = Math.max(4, Math.ceil(Math.sqrt(T) * 4.2));
      const kutuSayisi = 20;
      const hist = gaz.hizHistogrami(vMax, kutuSayisi);
      const tepeForm = hizYogunlugu(Math.sqrt(T), T);
      let yMax = Math.max(tepeForm * 1.25, 0.2);
      for (let i = 0; i < hist.length; i++) if (hist[i] * 1.1 > yMax) yMax = hist[i] * 1.1;

      const sol = 16;
      const sag = w - 12;
      const ust = 26;
      const alt = h - 26;
      const gW = Math.max(10, sag - sol);
      const gH = Math.max(10, alt - ust);

      hCtx.save();
      hCtx.font = YAZI;
      hCtx.fillStyle = r.soluk;
      hCtx.textAlign = 'left';
      hCtx.fillText('Hız dağılımı', sol, 17);

      // Çubuklar
      const cubukW = gW / kutuSayisi;
      hCtx.fillStyle = renkA;
      hCtx.globalAlpha = 0.5;
      for (let i = 0; i < kutuSayisi; i++) {
        const bh = (hist[i] / yMax) * gH;
        hCtx.fillRect(sol + i * cubukW + 1, alt - bh, Math.max(1, cubukW - 2), bh);
      }
      hCtx.globalAlpha = 1;

      // Kuramsal eğri f(v) = (v/T) exp(-v² / 2T)
      hCtx.strokeStyle = renkB;
      hCtx.lineWidth = 2;
      hCtx.beginPath();
      const adimlar = 120;
      for (let i = 0; i <= adimlar; i++) {
        const v = (vMax * i) / adimlar;
        const f = hizYogunlugu(v, T);
        const x = sol + (v / vMax) * gW;
        const y = alt - (f / yMax) * gH;
        i === 0 ? hCtx.moveTo(x, y) : hCtx.lineTo(x, y);
      }
      hCtx.stroke();

      // Eksen çizgisi ve uç değerleri
      hCtx.strokeStyle = r.cizgi;
      hCtx.lineWidth = 1;
      hCtx.beginPath();
      hCtx.moveTo(sol, alt + 0.5);
      hCtx.lineTo(sag, alt + 0.5);
      hCtx.stroke();

      hCtx.fillStyle = r.soluk;
      hCtx.textAlign = 'left';
      hCtx.fillText('0', sol, h - 7);
      hCtx.textAlign = 'right';
      hCtx.fillText(`v = ${trSayi(vMax, 0)}`, sag, h - 7);
      hCtx.restore();
    }

    // 3. Kalan A'nın zamana göre grafiği
    {
      const [w, h] = tuvalHazirla(kalanTuval, aCtx);
      const sol = 44;
      const sag = w - 12;
      const ust = 26;
      const alt = h - 26;
      const gW = Math.max(10, sag - sol);
      const gH = Math.max(10, alt - ust);

      aCtx.save();
      aCtx.font = YAZI;
      aCtx.fillStyle = r.soluk;
      aCtx.textAlign = 'left';
      aCtx.fillText('Kalan A', sol, 17);

      // Eksenler
      aCtx.strokeStyle = r.cizgi;
      aCtx.lineWidth = 1;
      aCtx.beginPath();
      aCtx.moveTo(sol, ust);
      aCtx.lineTo(sol, alt);
      aCtx.lineTo(sag, alt);
      aCtx.stroke();

      aCtx.fillStyle = r.soluk;
      aCtx.textAlign = 'right';
      aCtx.fillText(String(gaz.n), sol - 6, ust + 11);
      aCtx.fillText('0', sol - 6, alt + 4);

      const tMax = Math.max(20, gaz.zaman);
      if (kalanGecmis.length > 1) {
        aCtx.strokeStyle = renkA;
        aCtx.lineWidth = 2;
        aCtx.beginPath();
        for (let i = 0; i < kalanGecmis.length; i++) {
          const x = sol + (kalanGecmis[i].t / tMax) * gW;
          const y = alt - (kalanGecmis[i].a / gaz.n) * gH;
          i === 0 ? aCtx.moveTo(x, y) : aCtx.lineTo(x, y);
        }
        aCtx.stroke();
      }

      aCtx.textAlign = 'right';
      aCtx.fillText(`t = ${trSayi(gaz.zaman, 0)}`, sag, h - 7);
      aCtx.restore();
    }
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    adim: (dt) => {
      birikim += dt * ZAMAN_HIZI;
      let adimSay = 0;
      while (birikim >= SABIT_DT && adimSay < 10) {
        gaz.adim(SABIT_DT, true);
        birikim -= SABIT_DT;
        adimSay++;
      }
      if (gaz.zaman >= sonrakiKayit) {
        sonrakiKayit = gaz.zaman + 0.5;
        kalanGecmis.push({ t: gaz.zaman, a: gaz.kalanA });
        if (kalanGecmis.length > EN_COK_GECMIS) {
          // Seyrelt: her ikinci noktayı tut
          kalanGecmis = kalanGecmis.filter((_, i) => i % 2 === 0 || i === kalanGecmis.length - 1);
        }
      }
      sonucYaz();
      ciz();
    },
    degisince: (oynuyor) => {
      durBtn.textContent = oynuyor ? 'Dur' : 'Devam';
      durBtn.setAttribute('aria-pressed', String(!oynuyor));
    },
  });

  const sicDegisti = () => {
    etiketleriGuncelle();
    gaz.sicaklikYap(Number(sicInput.value));
    gaz.pencereSifirla();
    sonucYaz();
    ciz();
  };
  const esikDegisti = () => {
    etiketleriGuncelle();
    gaz.esik = Number(esikInput.value);
    gaz.pencereSifirla();
    sonucYaz();
    ciz();
  };
  const durTikla = () => {
    if (!dongu.oynuyor && document.documentElement.dataset.anim === 'kapali') return;
    dongu.degistir();
  };
  const yenidenCiz = () => ciz();

  sicInput.addEventListener('input', sicDegisti);
  esikInput.addEventListener('input', esikDegisti);
  durBtn.addEventListener('click', durTikla);
  bastanBtn.addEventListener('click', bastanKur);
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', yenidenCiz);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    sicInput.removeEventListener('input', sicDegisti);
    esikInput.removeEventListener('input', esikDegisti);
    durBtn.removeEventListener('click', durTikla);
    bastanBtn.removeEventListener('click', bastanKur);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', yenidenCiz);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  etiketleriGuncelle();
  sonucYaz();
  ciz();
}
