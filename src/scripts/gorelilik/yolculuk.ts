// İVMELİ YOLCULUK: sabit öz ivmeyle yıldızlara yolculuk çizimi ve denetimi.
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { guzelAdim, renkler, tuvalHazirla, YAZI_HUD } from '../sim/grafik';
import { HEDEFLER, durum, hizMetni, ivmeG, trSayi, yolculukOzeti, type Hedef } from './ivmeli';

const MAVI = '#8fb8ff';
const ALTIN = '#f0bd6a';
const MERCAN = '#ff8f6b';
const SOLUK = '#9aa6c0';
const YOL_SURE_SN = 12; // Tam yolculuğun oynatma süresi (saniye)

function yilBicim(yil: number): string {
  if (yil >= 10_000) return `${trSayi(Math.round(yil), 0)} yıl`;
  if (yil >= 100) return `${trSayi(yil, 1)} yıl`;
  if (yil >= 10) return `${trSayi(yil, 2)} yıl`;
  return `${trSayi(yil, 3)} yıl`;
}

function uzaklikBicim(d: number): string {
  if (d >= 100) return trSayi(Math.round(d), 0);
  if (Number.isInteger(d)) return trSayi(d, 0);
  return trSayi(d, 2);
}

function gamaBicim(g: number): string {
  if (g >= 1000) return trSayi(Math.round(g), 0);
  if (g >= 10) return trSayi(g, 2);
  return trSayi(g, 3);
}

export function kur(kok: HTMLElement) {
  const $ = <E extends Element = HTMLElement>(s: string) => kok.querySelector<E>(s)!;
  const tv = $<HTMLCanvasElement>('[data-tuval]');
  const c = tv.getContext('2d')!;
  const tauKay = $<HTMLInputElement>('[data-tau]');
  const ivmeKay = $<HTMLInputElement>('[data-ivme]');
  const baslatDugme = $<HTMLButtonElement>('[data-baslat]');
  const durDugme = $<HTMLButtonElement>('[data-dur]');
  const gezginEl = $('[data-gezgin]');
  const gezginTopEl = $('[data-gezgin-toplam]');
  const dunyaEl = $('[data-dunya]');
  const dunyaTopEl = $('[data-dunya-toplam]');
  const hizEl = $('[data-hiz]');
  const gamaEl = $('[data-gama]');
  const tauYazEl = $('[data-tau-yaz]');
  const ivmeYazEl = $('[data-ivme-yaz]');

  const D: { hedef: Hedef; gKat: number; tau: number } = {
    hedef: HEDEFLER.find((h) => h.id === 'galaksi-merkezi') ?? HEDEFLER[0],
    gKat: 1,
    tau: 0,
  };

  const aYil = () => ivmeG(D.gKat);
  const ozet = () => yolculukOzeti(D.hedef.uzaklik, aYil());

  function roketCiz(x: number, y: number, burunYon: 1 | -1, alevAcik: boolean) {
    c.save();
    c.translate(x, y);
    // burunYon: +1 sağa bakıyor (hızlanma), −1 sola bakıyor (döndü, yavaşlama)
    c.scale(1.6 * burunYon, 1.6);

    if (alevAcik) {
      // Alev hep itişin tersine: burun +x yönündeyse itiş +x, alev −x yönünde
      const alevBoy = 12 + Math.min(24, D.gKat * 8);
      const grad = c.createLinearGradient(-11, 0, -11 - alevBoy, 0);
      grad.addColorStop(0, '#fff3c4');
      grad.addColorStop(0.45, ALTIN);
      grad.addColorStop(1, 'rgba(255, 110, 64, 0)');
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(-11, -4.5);
      c.lineTo(-11 - alevBoy, 0);
      c.lineTo(-11, 4.5);
      c.closePath();
      c.fill();
    }

    // Kanatçıklar
    c.fillStyle = MERCAN;
    c.beginPath();
    c.moveTo(-11, -4);
    c.lineTo(-14, -9);
    c.lineTo(-5, -4);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(-11, 4);
    c.lineTo(-14, 9);
    c.lineTo(-5, 4);
    c.closePath();
    c.fill();

    // Gövde ve burun
    c.fillStyle = '#e7edf8';
    c.beginPath();
    c.moveTo(14, 0);
    c.lineTo(5, -5.5);
    c.lineTo(-11, -4.5);
    c.lineTo(-11, 4.5);
    c.lineTo(5, 5.5);
    c.closePath();
    c.fill();

    // Pencere
    c.fillStyle = MAVI;
    c.beginPath();
    c.arc(2, 0, 2.2, 0, Math.PI * 2);
    c.fill();

    c.restore();
  }

  function ciz() {
    const [W, Hh] = tuvalHazirla(tv, c);
    if (!W) return;
    const pal = renkler(kok);
    const d = D.hedef.uzaklik;
    const oz = ozet();
    const an = durum(D.tau, d, aYil());

    const sol = 46;
    const sag = W - 46;
    const gen = Math.max(1, sag - sol);
    const yYol = Math.round(Hh * 0.46) + 0.5;
    const yEksen = Math.round(Hh * 0.72) + 0.5;
    const px = (x: number) => sol + (x / d) * gen;
    const xOrta = px(d / 2);
    const xRoket = px(an.x);

    c.font = YAZI_HUD.replace(/[\d.]+px/, '14px');
    c.textBaseline = 'middle';

    // Dönme noktası işareti (d/2)
    c.save();
    c.strokeStyle = 'rgba(240, 189, 106, 0.5)';
    c.lineWidth = 1.2;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(Math.round(xOrta) + 0.5, 28);
    c.lineTo(Math.round(xOrta) + 0.5, yEksen);
    c.stroke();
    c.restore();

    c.fillStyle = ALTIN;
    c.textAlign = 'center';
    c.fillText('Dönme noktası (yarı yol)', xOrta, 18);

    // Ana yol çizgisi
    c.strokeStyle = pal.cizgi || 'rgba(154, 166, 192, 0.35)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(sol, yYol);
    c.lineTo(sag, yYol);
    c.stroke();

    // Katedilen yol
    c.strokeStyle = an.itis > 0 ? MAVI : MERCAN;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(sol, yYol);
    c.lineTo(xRoket, yYol);
    c.stroke();

    // Gezginin saatinde eşit süreler: uçlarda sık, ortada seyrek
    const ara = guzelAdim(oz.gezgin, 20);
    c.strokeStyle = ALTIN;
    c.lineWidth = 2;
    for (let s = ara; s < oz.gezgin; s += ara) {
      const p = px(durum(s, d, aYil()).x);
      c.globalAlpha = s <= D.tau ? 1 : 0.4;
      c.beginPath();
      c.moveTo(p, yYol - 13);
      c.lineTo(p, yYol + 13);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.textAlign = 'left';
    c.fillStyle = ALTIN;
    c.fillText(`Her altın çizgi: gezginin saatinde ${trSayi(ara, ara < 1 ? 1 : 0)} yıl`, sol, 18);

    // Dünya ve hedef noktaları
    c.fillStyle = MAVI;
    c.beginPath();
    c.arc(sol, yYol, 5.5, 0, Math.PI * 2);
    c.fill();
    c.textAlign = 'left';
    c.fillStyle = '#e7edf8';
    c.fillText('Dünya', sol, yYol - 30);

    c.fillStyle = ALTIN;
    c.beginPath();
    c.arc(sag, yYol, 5.5, 0, Math.PI * 2);
    c.fill();
    c.textAlign = 'right';
    c.fillStyle = '#ffe3a6';
    c.fillText(D.hedef.ad, sag, yYol - 30);
    c.fillStyle = SOLUK;
    c.fillText(`≈ ${uzaklikBicim(d)} ışık yılı`, sag, yYol - 49);

    // Dönme noktası elması
    c.fillStyle = ALTIN;
    c.beginPath();
    c.moveTo(xOrta, yYol - 5);
    c.lineTo(xOrta + 5, yYol);
    c.lineTo(xOrta, yYol + 5);
    c.lineTo(xOrta - 5, yYol);
    c.closePath();
    c.fill();

    // Roket ve itiş alevi
    const ucus = D.tau > 0 && D.tau < oz.gezgin;
    const alevAcik = ucus || (dongu.oynuyor && D.tau < oz.gezgin);
    roketCiz(xRoket, yYol, an.itis, alevAcik);

    // Roket durumu etiketi
    let durumYazi = 'Hazır';
    if (D.tau >= oz.gezgin - 1e-9) durumYazi = 'Hedefe vardı';
    else if (ucus || dongu.oynuyor) durumYazi = an.itis > 0 ? 'Hızlanıyor' : 'Döndü, yavaşlıyor';
    c.textAlign = 'center';
    c.fillStyle = an.itis > 0 ? MAVI : MERCAN;
    const etiketX = Math.max(sol + 60, Math.min(sag - 60, xRoket));
    c.fillText(durumYazi, etiketX, yYol + 38);

    // Işık yılı ekseni (hedefe göre ölçeklenir)
    c.strokeStyle = SOLUK;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(sol, yEksen);
    c.lineTo(sag, yEksen);
    c.stroke();

    const adim = guzelAdim(d, Math.max(3, Math.min(6, Math.floor(gen / 110))));
    const kesirBasamak = adim < 1 ? Math.max(0, -Math.floor(Math.log10(adim))) : 0;
    c.fillStyle = SOLUK;
    c.textAlign = 'center';
    for (let v = 0; v <= d + 1e-9; v += adim) {
      const p = px(v);
      if (v > 0 && Math.abs(sag - p) < 90) continue;
      c.beginPath();
      c.moveTo(Math.round(p) + 0.5, yEksen - 4);
      c.lineTo(Math.round(p) + 0.5, yEksen + 4);
      c.stroke();
      c.fillText(trSayi(v, kesirBasamak), p, yEksen + 18);
    }
    // Hedef uç işareti
    c.beginPath();
    c.moveTo(Math.round(sag) + 0.5, yEksen - 4);
    c.lineTo(Math.round(sag) + 0.5, yEksen + 4);
    c.stroke();
    c.textAlign = 'right';
    c.fillText(uzaklikBicim(d), sag, yEksen + 18);

    c.textAlign = 'center';
    c.fillStyle = SOLUK;
    c.fillText('yaklaşık uzaklık (ışık yılı)', (sol + sag) / 2, Hh - 14);
  }

  function yaz() {
    const oz = ozet();
    const an = durum(D.tau, D.hedef.uzaklik, aYil());
    gezginEl.textContent = yilBicim(an.tau);
    gezginTopEl.textContent = `toplam ${yilBicim(oz.gezgin)}`;
    dunyaEl.textContent = yilBicim(an.t);
    dunyaTopEl.textContent = `toplam ${yilBicim(oz.dunya)}`;
    hizEl.textContent = hizMetni(an.v, an.birEksiV);
    gamaEl.textContent = `γ = ${gamaBicim(an.gama)} (en büyük ${gamaBicim(oz.enBuyukGama)})`;

    const oran = oz.gezgin > 0 ? Math.round((D.tau / oz.gezgin) * 1000) : 0;
    tauKay.value = String(oran);
    tauYazEl.textContent = `Gezginin saati: ${yilBicim(an.tau)} / ${yilBicim(oz.gezgin)} · yol: ${uzaklikBicim(an.x)} ışık yılı`;
    ivmeYazEl.textContent = `Öz ivme: ${trSayi(D.gKat, 1)} g (${trSayi(aYil(), 3)} 1/yıl)`;

    kok.querySelectorAll<HTMLElement>('[data-hedef]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.hedef === D.hedef.id));
    });
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    degisince: (oynuyor) => {
      baslatDugme.setAttribute('aria-pressed', String(oynuyor));
      durDugme.setAttribute('aria-pressed', String(!oynuyor));
    },
    adim: (dt) => {
      if (!animAcik()) {
        dongu.durdur();
        return;
      }
      const oz = ozet();
      const dTau = (oz.gezgin / YOL_SURE_SN) * dt;
      D.tau = Math.min(oz.gezgin, D.tau + dTau);
      yaz();
      ciz();
      if (D.tau >= oz.gezgin) dongu.durdur();
    },
  });

  kok.addEventListener('click', (o) => {
    const hedefDugme = (o.target as HTMLElement).closest<HTMLElement>('[data-hedef]');
    if (hedefDugme) {
      const bulunan = HEDEFLER.find((h) => h.id === hedefDugme.dataset.hedef);
      if (bulunan) {
        dongu.durdur();
        D.hedef = bulunan;
        D.tau = 0;
        yaz();
        ciz();
      }
      return;
    }
    if ((o.target as HTMLElement).closest('[data-baslat]')) {
      if (!animAcik()) return;
      const oz = ozet();
      if (D.tau >= oz.gezgin - 1e-9) D.tau = 0;
      dongu.baslat();
      yaz();
      ciz();
      return;
    }
    if ((o.target as HTMLElement).closest('[data-dur]')) {
      dongu.durdur();
      ciz();
    }
  });

  kok.addEventListener('input', (o) => {
    if (o.target === tauKay) {
      dongu.durdur();
      const oz = ozet();
      D.tau = (Number(tauKay.value) / 1000) * oz.gezgin;
      yaz();
      ciz();
    } else if (o.target === ivmeKay) {
      const eskiOz = ozet();
      const oran = eskiOz.gezgin > 0 ? D.tau / eskiOz.gezgin : 0;
      D.gKat = Number(ivmeKay.value);
      const yeniOz = ozet();
      D.tau = oran * yeniOz.gezgin;
      yaz();
      ciz();
    }
  });

  const paletYenile = () => ciz();
  window.addEventListener('uzayli:palet', paletYenile);
  const boy = new ResizeObserver(() => ciz());
  boy.observe(tv);
  ayrilirkenYap(() => {
    dongu.durdur();
    boy.disconnect();
    window.removeEventListener('uzayli:palet', paletYenile);
  });

  ivmeKay.value = String(D.gKat);
  yaz();
  ciz();
}
