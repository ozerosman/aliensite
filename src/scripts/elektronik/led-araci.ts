// LED ARACI (v0.17.0): renk ↔ ileri gerilim grafiği ve seri direnç hesabı. Biçim: components/elektronik/LedAraci.astro.
// Fizik: led-fizik.ts. Seçili çip, görüntüleyiciyle paylaşılır (paylasim.ts).
import { hudYaz } from '../gorsel/hud';
import { sozlukRenkleri } from '../gorsel/renkler';
import { ayrilirkenYap } from '../sayfa';
import {
  CIPLER, cipBul, fotonEnerjisi, ileriGerilim, seriDirenc, goreliParlaklik, AKIM_SINIR, type CipTipi,
} from './led-fizik.ts';
import { paylasimAl, paylasimKoy, paylasimDinle } from './paylasim.ts';

const AD = 'led-cip';
const ondalik = (x: number, n: number) => x.toFixed(n).replace('.', ',').replace('-', '−');

/** 470 → "470 Ω", 4700 → "4,7 kΩ" */
export function direncYaz(r: number): string {
  if (!Number.isFinite(r)) return '—';
  if (r >= 1e6) return `${ondalik(r / 1e6, r >= 1e7 ? 0 : 1).replace(/,0$/, '')} MΩ`;
  if (r >= 1e3) return `${ondalik(r / 1e3, r >= 1e4 ? 0 : 1).replace(/,0$/, '')} kΩ`;
  return `${ondalik(r, r >= 100 ? 0 : 1).replace(/,0$/, '')} Ω`;
}

export function ledAraciKur(kok: HTMLElement): void {
  const mod = kok.dataset.mod as 'renk' | 'direnc';
  const q = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s);
  const cipDugmeleri = [...kok.querySelectorAll<HTMLButtonElement>('[data-cip]')];
  const renk = () => sozlukRenkleri(kok);
  const metinRengi = () => getComputedStyle(kok).getPropertyValue('--metin').trim() || '#dde5f4';
  const solukRengi = () => getComputedStyle(kok).getPropertyValue('--soluk').trim() || '#8e9bb8';
  const cizgiRengi = () => getComputedStyle(kok).getPropertyValue('--cizgi').trim() || 'rgba(125,205,255,0.2)';

  const cipSec = () => cipBul(paylasimAl(AD, 'kirmizi'));
  for (const b of cipDugmeleri) b.addEventListener('click', () => paylasimKoy(AD, b.dataset.cip!));
  const birak = paylasimDinle(AD, () => guncelle());

  // ---------- Renk ve gerilim: dağılım grafiği ----------
  const grafik = q<HTMLCanvasElement>('[data-lr-grafik]');
  const X = [1.1, 3.4];
  const Y = [1.0, 4.0];
  let noktalar: { id: string; px: number; py: number }[] = [];

  function grafikCiz(secili: CipTipi) {
    if (!grafik) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = grafik.clientWidth;
    const h = grafik.clientHeight;
    if (!w || !h) return;
    if (grafik.width !== Math.round(w * dpr)) grafik.width = Math.round(w * dpr);
    if (grafik.height !== Math.round(h * dpr)) grafik.height = Math.round(h * dpr);
    const c = grafik.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const sol = 46;
    const ust = 14;
    const sag = 18;
    const alt = 40;
    const px = (x: number) => sol + ((x - X[0]) / (X[1] - X[0])) * (w - sol - sag);
    const py = (y: number) => h - alt - ((y - Y[0]) / (Y[1] - Y[0])) * (h - alt - ust);
    const R = renk();
    c.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
    // Izgara ve eksen yazıları
    c.strokeStyle = cizgiRengi();
    c.fillStyle = solukRengi();
    c.lineWidth = 1;
    c.textAlign = 'center';
    for (let x = 1.5; x <= 3.31; x += 0.5) {
      c.beginPath();
      c.moveTo(px(x), py(Y[0]));
      c.lineTo(px(x), py(Y[1]));
      c.stroke();
      c.fillText(ondalik(x, 1), px(x), h - alt + 15);
    }
    c.textAlign = 'right';
    for (let y = 1; y <= 4; y += 0.5) {
      c.beginPath();
      c.moveTo(px(X[0]), py(y));
      c.lineTo(px(X[1]), py(y));
      c.stroke();
      c.fillText(ondalik(y, 1), sol - 6, py(y) + 4);
    }
    c.textAlign = 'center';
    c.fillText('foton enerjisi E = hc/λ (eV)', (sol + w - sag) / 2, h - 8);
    c.save();
    c.translate(13, (ust + h - alt) / 2);
    c.rotate(-Math.PI / 2);
    c.fillText('ileri gerilim V_f (V)', 0, 0);
    c.restore();
    // V_f = E/e doğrusu
    c.strokeStyle = R.sonuc;
    c.globalAlpha = 0.65;
    c.setLineDash([6, 5]);
    c.beginPath();
    c.moveTo(px(X[0]), py(X[0]));
    c.lineTo(px(Y[1] > X[1] ? X[1] : Y[1]), py(Y[1] > X[1] ? X[1] : Y[1]));
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
    c.fillStyle = R.sonuc;
    c.textAlign = 'left';
    c.fillText('V_f = E/e', px(2.55) + 8, py(2.55) + 20);
    // Çipler: datasheet aralığı çizgisi + nokta
    noktalar = [];
    for (const cp of CIPLER) {
      const E = fotonEnerjisi(cp.dalga);
      c.strokeStyle = cp.renk;
      c.globalAlpha = cp.id === secili.id ? 0.9 : 0.5;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(px(E), py(cp.vfAralik[0]));
      c.lineTo(px(E), py(cp.vfAralik[1]));
      c.stroke();
      c.globalAlpha = 1;
      const sec = cp.id === secili.id;
      if (sec) {
        c.strokeStyle = R.secili;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(px(E), py(cp.vf), 10, 0, 2 * Math.PI);
        c.stroke();
      }
      c.fillStyle = cp.renk;
      c.strokeStyle = metinRengi();
      c.lineWidth = 1;
      c.beginPath();
      c.arc(px(E), py(cp.vf), sec ? 6 : 4.5, 0, 2 * Math.PI);
      c.fill();
      c.stroke();
      noktalar.push({ id: cp.id, px: px(E), py: py(cp.vf) });
      if (sec) {
        c.fillStyle = metinRengi();
        c.textAlign = px(E) > w - 90 ? 'right' : px(E) < sol + 60 ? 'left' : 'center';
        c.fillText(`${cp.ad} · ${cp.dalga} nm`, px(E), py(cp.vfAralik[1]) - 8);
      }
    }
  }
  grafik?.addEventListener('click', (e) => {
    const r = grafik.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    let en: { id: string; d: number } | null = null;
    for (const n of noktalar) {
      const d = Math.hypot(n.px - x, n.py - y);
      if (d < 24 && (!en || d < en.d)) en = { id: n.id, d };
    }
    if (en) paylasimKoy(AD, en.id);
  });
  const gozcu = grafik ? new ResizeObserver(() => grafikCiz(cipSec())) : null;
  if (grafik) gozcu!.observe(grafik);

  // ---------- Seri direnç ----------
  const vkGiris = q<HTMLInputElement>('[data-lr-vk-giris]');
  const iGiris = q<HTMLInputElement>('[data-lr-i-giris]');
  const ledTuval = q<HTMLCanvasElement>('[data-lr-led]');

  function ledCiz(cp: CipTipi, i: number) {
    if (!ledTuval) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = ledTuval.clientWidth || 220;
    const h = ledTuval.clientHeight || 140;
    if (ledTuval.width !== Math.round(w * dpr)) ledTuval.width = Math.round(w * dpr);
    if (ledTuval.height !== Math.round(h * dpr)) ledTuval.height = Math.round(h * dpr);
    const c = ledTuval.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const b = goreliParlaklik(i);
    const ort = { x: w / 2, y: h / 2 + 4 };
    const yanik = i > 1e-4 && cp.gorunur;
    // Işıma: akımla orantılı ışık (gerçek LED'de verim yüksek akımda biraz düşer; burada doğrusal)
    if (yanik) {
      const yar = 26 + 46 * Math.min(1.5, b);
      const g = c.createRadialGradient(ort.x, ort.y - 10, 4, ort.x, ort.y - 10, yar);
      g.addColorStop(0, cp.renk);
      g.addColorStop(0.25, cp.renk + 'aa');
      g.addColorStop(1, cp.renk + '00');
      c.globalAlpha = Math.min(1, 0.25 + 0.65 * Math.min(1.2, b));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 1;
    }
    // Gövde (5 mm, yan görünüş): yarım daire kubbe + silindir
    const r = 20;
    c.fillStyle = yanik ? cp.renk : 'rgba(150,170,210,0.35)';
    c.globalAlpha = yanik ? 0.35 + 0.45 * Math.min(1, b) : 1;
    c.beginPath();
    c.moveTo(ort.x - r, ort.y + 24);
    c.lineTo(ort.x - r, ort.y - 10);
    c.arc(ort.x, ort.y - 10, r, Math.PI, 0);
    c.lineTo(ort.x + r, ort.y + 24);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = metinRengi();
    c.lineWidth = 1.2;
    c.stroke();
    // Bacaklar
    c.beginPath();
    c.moveTo(ort.x - 7, ort.y + 24);
    c.lineTo(ort.x - 7, ort.y + 44);
    c.moveTo(ort.x + 7, ort.y + 24);
    c.lineTo(ort.x + 7, ort.y + 54);
    c.stroke();
    c.fillStyle = solukRengi();
    c.font = '10px "JetBrains Mono Variable", ui-monospace, monospace';
    c.textAlign = 'center';
    if (!cp.gorunur) c.fillText('göz görmez', ort.x, 14);
  }

  function direncGuncelle(cp: CipTipi) {
    if (!vkGiris || !iGiris) return;
    const vk = Number(vkGiris.value);
    const iMA = Number(iGiris.value);
    const i = iMA / 1000;
    q('[data-lr-vk]')!.textContent = `${ondalik(vk, 1)} V`;
    q('[data-lr-i]')!.textContent = `${ondalik(iMA, iMA % 1 ? 1 : 0)} mA`;
    const s = seriDirenc(vk, cp.vf, i);
    const uyari = q('[data-lr-uyari]')!;
    const parlak = q('[data-lr-parlak]')!;
    if (!s.gecerli) {
      hudYaz(kok, { vf: `${ondalik(s.vf, 2)} V`, r: '—', e12: '—', ig: '0 mA', pr: '—', pduyum: '—', pl: '—' });
      uyari.textContent = `Kaynak (${ondalik(vk, 1)} V) bu akımda LED'in ileri gerilimini (${ondalik(s.vf, 2)} V) aşmıyor; LED yanmaz. Kaynağı büyüt ya da akımı azalt.`;
      parlak.textContent = 'Parlaklık: yok';
      ledCiz(cp, 0);
      return;
    }
    const pSigar = s.pDirenc <= 0.25;
    hudYaz(kok, {
      vf: `${ondalik(s.vf, 2)} V`,
      r: direncYaz(s.r),
      e12: direncYaz(s.rE12),
      ig: `${ondalik(s.iGercek * 1000, 1)} mA`,
      pr: `${ondalik(s.pDirenc * 1000, 0)} mW`,
      pduyum: pSigar ? `yeter (%${Math.round((s.pDirenc / 0.25) * 100)})` : `yetmez (${ondalik(s.pDirenc / 0.25, 1)} kat)`,
      pl: `${ondalik(s.pLed * 1000, 0)} mW`,
    });
    const notlar: string[] = [];
    if (s.iGercek > AKIM_SINIR) notlar.push(`Gerçek akım ${ondalik(s.iGercek * 1000, 0)} mA: 5 mm LED'in tipik sürekli sınırının (≈ ${AKIM_SINIR * 1000} mA) üstünde.`);
    if (!pSigar) notlar.push('Direnç ¼ W anma gücünü aşıyor; daha büyük güçte bir direnç ya da daha küçük akım seç.');
    if (vk - s.vf < 0.5) notlar.push(`Kaynak ile LED arasında yalnız ${ondalik(vk - s.vf, 2)} V kaldı: V_f ±0,2 V oynayınca akım çok değişir; direnç bu durumda akımı iyi sınırlayamaz.`);
    uyari.textContent = notlar.length ? notlar.join(' ') : `Direnç hesabı ${direncYaz(s.r)}; E12'de bir üstü ${direncYaz(s.rE12)}, akım ${ondalik(s.iGercek * 1000, 1)} mA olur. Akımı kaynak değil direnç belirler.`;
    parlak.textContent = cp.gorunur ? `Göreli parlaklık: %${Math.round(goreliParlaklik(s.iGercek) * 100)} (20 mA = %100)` : 'Kızılötesi: göz görmez; kameralı telefon görür.';
    ledCiz(cp, s.iGercek);
  }
  vkGiris?.addEventListener('input', () => guncelle());
  iGiris?.addEventListener('input', () => guncelle());

  // ---------- Ortak ----------
  function guncelle() {
    const cp = cipSec();
    for (const b of cipDugmeleri) b.setAttribute('aria-pressed', String(b.dataset.cip === cp.id));
    if (mod === 'renk') {
      const E = fotonEnerjisi(cp.dalga);
      hudYaz(kok, {
        dalga: `${cp.dalga} nm`,
        enerji: `${ondalik(E, 2)} eV`,
        malzeme: cp.malzeme,
        vf: `${ondalik(cp.vf, 2)} V`,
        aralik: `${ondalik(cp.vfAralik[0], 1)} – ${ondalik(cp.vfAralik[1], 1)} V`,
        fark: `${cp.vf - E >= 0 ? '+' : '−'}${ondalik(Math.abs(cp.vf - E), 2)} V`,
      });
      const not = q('[data-lr-not]');
      if (not) not.textContent = cp.not;
      grafikCiz(cp);
    } else {
      direncGuncelle(cp);
    }
  }
  guncelle();

  ayrilirkenYap(() => {
    birak();
    gozcu?.disconnect();
  });
}
