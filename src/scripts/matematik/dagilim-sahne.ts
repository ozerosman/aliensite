// Zarlardan çan eğrisi sahnesi: atış sütunları, tam dağılım çizgisi ve parlak çan eğrisi.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, guzelAdim, renkler, tuvalHazirla } from '../sim';
import {
  HistogramSayac,
  cauchyYogunluk,
  duzgunToplamYogunluk,
  hileliZarTamDagilim,
  kuramsalIstatistik,
  normalYogunluk,
  zarTamDagilim,
  type AyrikDagilim,
  type KaynakId,
} from './dagilim';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';

function trSayi(x: number, basamak = 1): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function trTam(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function kur(kok: HTMLElement): void {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const ctx = tuval.getContext('2d')!;
  const nInput = kok.querySelector<HTMLInputElement>('[data-giris="n"]')!;
  const nOut = kok.querySelector<HTMLElement>('[data-cikti="n"]')!;
  const kaynakBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-kaynak]')];
  const hizBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hiz]')];
  const eksenBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-eksen]')];
  const oynatBtn = kok.querySelector<HTMLButtonElement>('[data-is="oynat"]')!;
  const sifirlaBtn = kok.querySelector<HTMLButtonElement>('[data-is="sifirla"]')!;
  const notEl = kok.querySelector<HTMLElement>('[data-not]')!;

  let kaynak: KaynakId = 'zar';
  let n = Number(nInput.value);
  let hiz = 100; // 1 | 100 | 10000
  let eksenModu: 'toplam' | 'z' = 'toplam';
  let tohum = 2026;
  let hist = new HistogramSayac(kaynak, n, tohum);
  let tamAyrik: AyrikDagilim | null = zarTamDagilim(n);
  let tekZaman = 0;

  function dagilimYenile(yeniTohum = false) {
    if (yeniTohum) tohum += 1;
    hist = new HistogramSayac(kaynak, n, tohum);
    if (kaynak === 'zar') tamAyrik = zarTamDagilim(n);
    else if (kaynak === 'hileli') tamAyrik = hileliZarTamDagilim(n);
    else tamAyrik = null;
    tekZaman = 0;

    // Cauchy'de standart sapma ekseni devre dışı
    for (const b of eksenBtnler) {
      if (b.dataset.eksen === 'z') b.disabled = kaynak === 'cauchy';
    }
    if (kaynak === 'cauchy' && eksenModu === 'z') {
      eksenModu = 'toplam';
      for (const b of eksenBtnler) b.setAttribute('aria-pressed', String(b.dataset.eksen === 'toplam'));
    }

    notGuncelle();
    ciz();
  }

  function notGuncelle() {
    if (kaynak === 'cauchy') {
      notEl.textContent = `Atış: ${trTam(hist.toplamOrnek)} · ` + 'Bu dağılımın varyansı yok; ne kadar çok sayının ortalamasını alırsan al daralmıyor.';
      return;
    }
    const ist = kuramsalIstatistik(kaynak, n)!;
    notEl.textContent =
      `Atış: ${trTam(hist.toplamOrnek)} · Kuramsal ortalama: ${trSayi(ist.ortalama, 2)} · Standart sapma: ${trSayi(ist.ss, 2)}`;
  }

  function ciz() {
    const r = renkler(kok);
    const [w, h] = tuvalHazirla(tuval, ctx);

    ctx.fillStyle = r.zemin || '#080d18';
    ctx.fillRect(0, 0, w, h);

    const sol = 20;
    const sag = w - 20;
    const ust = 38;
    const alt = h - 34;
    const gW = Math.max(10, sag - sol);
    const gH = Math.max(10, alt - ust);

    const ist = kuramsalIstatistik(kaynak, n);
    const zMod = eksenModu === 'z' && ist !== null;

    // Yatay aralık
    let xMin: number;
    let xMax: number;
    if (zMod && ist) {
      xMin = -4;
      xMax = 4;
    } else if (kaynak === 'cauchy') {
      xMin = hist.min;
      xMax = hist.max;
    } else if (hist.ayrik) {
      xMin = hist.min - 0.5;
      xMax = hist.max + 0.5;
    } else {
      xMin = hist.min;
      xMax = hist.max;
    }

    const degerX = (x: number) => (zMod && ist ? (x - ist.ortalama) / ist.ss : x);
    const px = (xv: number) => sol + ((xv - xMin) / (xMax - xMin)) * gW;

    // Düşey ölçek (yoğunluk cinsinden; z-modunda f_Z(z) = ss * f_X(ort + ss*z))
    const olcekY = zMod && ist ? ist.ss : 1;
    let yMax = 0.05;
    if (kaynak === 'cauchy') {
      yMax = cauchyYogunluk(0) * 1.25;
    } else if (ist) {
      const canTepe = normalYogunluk(ist.ortalama, ist.ortalama, ist.ss) * olcekY;
      yMax = Math.max(yMax, canTepe * 1.25);
      if (tamAyrik) {
        let tepe = 0;
        for (let i = 0; i < tamAyrik.olasilik.length; i++) {
          if (tamAyrik.olasilik[i] > tepe) tepe = tamAyrik.olasilik[i];
        }
        yMax = Math.max(yMax, tepe * olcekY * 1.2);
      } else if (kaynak === 'duzgun') {
        yMax = Math.max(yMax, duzgunToplamYogunluk(n * 0.5, n) * olcekY * 1.2);
      }
    }
    if (hist.toplamOrnek > 0) {
      const norm = hist.toplamOrnek * hist.kutuGenisligi;
      for (let i = 0; i < hist.kutuSayisi; i++) {
        const yog = (hist.sayaclar[i] / norm) * olcekY;
        if (yog * 1.1 > yMax) yMax = yog * 1.1;
      }
    }

    const py = (yog: number) => alt - (yog / yMax) * gH;

    ctx.save();
    ctx.font = YAZI;

    // 1. Histogram sütunları (atışlardan)
    if (hist.toplamOrnek > 0) {
      const norm = hist.toplamOrnek * hist.kutuGenisligi;
      for (let i = 0; i < hist.kutuSayisi; i++) {
        const say = hist.sayaclar[i];
        if (say <= 0) continue;
        const yog = (say / norm) * olcekY;
        const xSol = hist.ayrik ? hist.min + i - 0.5 : hist.min + i * hist.kutuGenisligi;
        const xSag = hist.ayrik ? hist.min + i + 0.5 : xSol + hist.kutuGenisligi;
        const p1 = px(degerX(xSol));
        const p2 = px(degerX(xSag));
        if (p2 < sol || p1 > sag) continue;

        const cSol = Math.max(sol, p1);
        const cSag = Math.min(sag, p2);
        const cw = Math.max(1, cSag - cSol - (cSag - cSol > 4 ? 1 : 0));
        const yUst = py(yog);
        const ch = Math.max(1, alt - yUst);

        ctx.fillStyle = i === hist.sonKutu && hiz === 1 ? r.sicak || r.vurgu : r.vurgu;
        ctx.globalAlpha = i === hist.sonKutu && hiz === 1 ? 0.72 : 0.42;
        ctx.fillRect(cSol, yUst, cw, ch);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = r.vurgu;
        ctx.lineWidth = 1;
        ctx.strokeRect(cSol + 0.5, yUst + 0.5, Math.max(0, cw - 1), Math.max(0, ch - 1));
      }
      ctx.globalAlpha = 1;
    }

    // 2. İnce çizgi: tam dağılım
    ctx.strokeStyle = r.metin;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (tamAyrik) {
      let basladi = false;
      for (let i = 0; i < tamAyrik.olasilik.length; i++) {
        const xv = degerX(tamAyrik.min + i);
        if (xv < xMin - 0.5 || xv > xMax + 0.5) continue;
        const x = px(xv);
        const y = py(tamAyrik.olasilik[i] * olcekY);
        if (!basladi) {
          ctx.moveTo(x, y);
          basladi = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    } else if (kaynak === 'duzgun') {
      const N = 220;
      for (let i = 0; i <= N; i++) {
        const xv = xMin + ((xMax - xMin) * i) / N;
        const hamX = zMod && ist ? ist.ortalama + xv * ist.ss : xv;
        const y = py(duzgunToplamYogunluk(hamX, n) * olcekY);
        i === 0 ? ctx.moveTo(px(xv), y) : ctx.lineTo(px(xv), y);
      }
      ctx.stroke();
    } else {
      // Cauchy tam yoğunluğu
      const N = 220;
      for (let i = 0; i <= N; i++) {
        const xv = xMin + ((xMax - xMin) * i) / N;
        const y = py(cauchyYogunluk(xv));
        i === 0 ? ctx.moveTo(px(xv), y) : ctx.lineTo(px(xv), y);
      }
      ctx.stroke();
    }

    // 3. Parlak eğri: çan eğrisi (Cauchy'de çizilmez)
    if (ist) {
      ctx.strokeStyle = r.sicak || '#f59e0b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      const N = 220;
      for (let i = 0; i <= N; i++) {
        const xv = xMin + ((xMax - xMin) * i) / N;
        const f = zMod ? normalYogunluk(xv, 0, 1) : normalYogunluk(xv, ist.ortalama, ist.ss);
        const y = py(f);
        i === 0 ? ctx.moveTo(px(xv), y) : ctx.lineTo(px(xv), y);
      }
      ctx.stroke();
    }

    // Yatay eksen çizgisi ve etiketler (>=14px, çakışmasız)
    ctx.strokeStyle = r.soluk;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sol, Math.round(alt) + 0.5);
    ctx.lineTo(sag, Math.round(alt) + 0.5);
    ctx.stroke();

    const adimX = zMod ? 1 : guzelAdim(xMax - xMin, 7);
    const bas = Math.max(0, -Math.floor(Math.log10(adimX)));
    ctx.fillStyle = r.soluk;
    ctx.textAlign = 'center';
    let sonEtiketX = -1e9;
    for (let v = Math.ceil(xMin / adimX) * adimX; v <= xMax + 1e-9; v += adimX) {
      const p = px(v);
      if (p < sol + 24 || p > sag - 24 || p - sonEtiketX < 46) continue;
      sonEtiketX = p;
      const etiket = zMod ? `${trSayi(v, 0)}σ` : trSayi(v, bas);
      ctx.fillText(etiket, p, h - 10);
    }

    // Üst açıklama satırı (üç katmanı ayırt etmek için)
    ctx.textAlign = 'left';
    let lx = sol;
    const oge = (renk: string, yazi: string, kutuMu = false) => {
      if (kutuMu) {
        ctx.fillStyle = renk;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(lx, 11, 14, 12);
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = renk;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(lx, 17);
        ctx.lineTo(lx + 16, 17);
        ctx.stroke();
      }
      ctx.fillStyle = r.soluk;
      ctx.fillText(yazi, lx + 21, 22);
      lx += 21 + ctx.measureText(yazi).width + 18;
    };
    oge(r.vurgu, 'Atışlar', true);
    oge(r.metin, 'Tam dağılım');
    if (ist) oge(r.sicak || '#f59e0b', 'Çan eğrisi');

    ctx.restore();
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (dt) => {
      if (hiz === 1) {
        tekZaman += dt;
        if (tekZaman < 0.14) return;
        tekZaman = 0;
        hist.ekle(1);
      } else if (hiz === 100) {
        hist.ekle(100);
      } else {
        hist.ekle(10_000);
      }
      notGuncelle();
      ciz();
    },
    degisince: (oynuyor) => {
      oynatBtn.textContent = oynuyor ? 'Dur' : 'Sürekli at';
      oynatBtn.setAttribute('aria-pressed', String(oynuyor));
    },
  });

  const nDegisti = () => {
    n = Number(nInput.value);
    nOut.textContent = String(n);
    dagilimYenile(false);
  };
  nInput.addEventListener('input', nDegisti);

  const kaynakDin: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of kaynakBtnler) {
    const fn = () => {
      kaynak = btn.dataset.kaynak as KaynakId;
      for (const b of kaynakBtnler) b.setAttribute('aria-pressed', String(b === btn));
      dagilimYenile(false);
    };
    btn.addEventListener('click', fn);
    kaynakDin.push([btn, fn]);
  }

  const hizDin: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of hizBtnler) {
    const fn = () => {
      hiz = Number(btn.dataset.hiz);
      for (const b of hizBtnler) b.setAttribute('aria-pressed', String(b === btn));
      // Hız düğmesine basınca o miktarda anında bir parti de ekle
      hist.ekle(hiz);
      notGuncelle();
      ciz();
    };
    btn.addEventListener('click', fn);
    hizDin.push([btn, fn]);
  }

  const eksenDin: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of eksenBtnler) {
    const fn = () => {
      if (btn.disabled) return;
      eksenModu = btn.dataset.eksen as 'toplam' | 'z';
      for (const b of eksenBtnler) b.setAttribute('aria-pressed', String(b === btn));
      ciz();
    };
    btn.addEventListener('click', fn);
    eksenDin.push([btn, fn]);
  }

  const oynatTikla = () => {
    if (!dongu.oynuyor && (!animAcik() || document.documentElement.dataset.anim === 'kapali')) {
      hist.ekle(hiz);
      notGuncelle();
      ciz();
      return;
    }
    dongu.degistir();
  };
  const sifirlaTikla = () => {
    dongu.durdur();
    dagilimYenile(true);
  };
  const yenidenCiz = () => ciz();

  oynatBtn.addEventListener('click', oynatTikla);
  sifirlaBtn.addEventListener('click', sifirlaTikla);
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', yenidenCiz);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    nInput.removeEventListener('input', nDegisti);
    for (const [b, fn] of kaynakDin) b.removeEventListener('click', fn);
    for (const [b, fn] of hizDin) b.removeEventListener('click', fn);
    for (const [b, fn] of eksenDin) b.removeEventListener('click', fn);
    oynatBtn.removeEventListener('click', oynatTikla);
    sifirlaBtn.removeEventListener('click', sifirlaTikla);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', yenidenCiz);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  nOut.textContent = String(n);
  dagilimYenile(false);
}
