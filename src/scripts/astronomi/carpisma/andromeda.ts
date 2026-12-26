// ANDROMEDA VE BİZ: iki pencere, aynı zaman çubuğu. Her pencere bir ölçümden 50 başlangıç çeker ve 50 yörüngeyi çizer.
// Sayaç bizim iki-cisim hesabımızın sonucudur. Makalelerin kendi olasılıkları ayrı satırda, kendi yöntemleriyle verilmiştir.
import { animAcik } from '../../ayarlar.js';
import { ayrilirkenYap } from '../../sayfa';
import { donguKur } from '../../sim/dongu';
import { OLCUMLER, topluluk, YORUNGE_VARSAYILAN, type ToplulukSonuc } from './yerel-grup';

const N = 50, TOHUM = 5, SURE = YORUNGE_VARSAYILAN.sure, ESIK = YORUNGE_VARSAYILAN.esik, ARALIK = YORUNGE_VARSAYILAN.kayitAralik;

/** Makalelerin kendi yöntemleriyle bulduğu sayılar; bizimkinden ayrı gösterilir. Yalnız okuduğumuz sayılar. */
const YAYIN: Record<string, string> = {
  gaiaDR4: 'Sawala vd. 2026 (arXiv:2612.07969, ön baskı): bu başlık değeri yaklaşık 181 km/s yana hız veriyor. Makalenin kendi birleşme olasılığını burada vermiyoruz; yukarıdaki sayı yalnız bizim hesabımız. Hakem durumunu bilmiyoruz.',
  yildizDR4: 'Wu vd. 2026 (arXiv:2612.10982, ön baskı): kendi hesabında %94,3 (10 000 örnekten 9431; M33 ölçümü de içinde). Hakem durumunu bilmiyoruz.',
  salomon2021: 'Sawala vd. 2025 (Nature Astronomy): aynı türden iki-cisim hesabıyla yaklaşık %44. M33 ve LMC’yi de katan tam hesabını ayrıca yayımlıyor; biz onları katmıyoruz.',
  hstGaia: 'Aynı makalede iki-cisim hesabıyla yaklaşık %40 (HST + Gaia DR2).',
};

interface Pen { kok: HTMLElement; secim: HTMLSelectElement; cizim: HTMLCanvasElement; say: HTMLElement; not: HTMLElement; yayin: HTMLElement; veri: ToplulukSonuc | null; }

export function kur(kok: HTMLElement) {
  const pens: Pen[] = Array.from(kok.querySelectorAll<HTMLElement>('[data-pen]')).map((p) => ({
    kok: p, secim: p.querySelector('[data-olcum]')!, cizim: p.querySelector('[data-cizim]')!, say: p.querySelector('[data-say]')!, not: p.querySelector('[data-not]')!, yayin: p.querySelector('[data-yayin]')!, veri: null,
  }));
  const zaman = kok.querySelector<HTMLInputElement>('[data-zaman]')!, zYazi = kok.querySelector<HTMLElement>('[data-zaman-yazi]')!;
  const oynat = kok.querySelector<HTMLButtonElement>('[data-oynat]')!;
  const kutleD = kok.querySelector<HTMLButtonElement>('[data-kutle]')!, binD = kok.querySelector<HTMLButtonElement>('[data-bin]')!, binS = kok.querySelector<HTMLElement>('[data-bin-sonuc]')!;
  let t = 0, kutle = true, oynuyor = false, kirli = true;
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const f1 = (x: number) => x.toFixed(1).replace('.', ',');
  const yuzde = (x: number) => `%${(100 * x).toFixed(x > 0 && x < 0.1 ? 1 : 0).replace('.', ',')}`;

  function hesapla(p: Pen) {
    const o = OLCUMLER[p.secim.value];
    p.veri = topluluk(o, N, TOHUM, { kutleBelirsiz: kutle });
    const vt = Array.from(p.veri.vt).sort((a, b) => a - b);
    p.not.textContent = `Aynı ölçümden çekilen 50 başlangıcın yana hızı (Samanyolu merkezine göre): en küçüğü ${f1(vt[0])}, ortancası ${f1(vt[N >> 1])}, en büyüğü ${f1(vt[N - 1])} km/s. Uzaklık ${o.D} kpc, ışın hızı ${o.vr} km/s.`;
    p.yayin.textContent = YAYIN[p.secim.value] ?? '';
    kirli = true;
  }

  function ciz(p: Pen) {
    const c = p.cizim, dpr = Math.min(devicePixelRatio || 1, 2);
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const sol = 44, alt = 26, ust = 10, sag = 10;
    const maxR = 1200;
    const X = (ms: number) => sol + ((w - sol - sag) * ms) / SURE, Y = (r: number) => h - alt - ((h - alt - ust) * Math.min(r, maxR)) / maxR;
    g.font = '11px ui-monospace, monospace'; g.fillStyle = '#a3b0cd'; g.strokeStyle = 'rgba(150,178,240,.2)'; g.lineWidth = 1;
    for (let r = 0; r <= maxR; r += 400) { g.beginPath(); g.moveTo(sol, Y(r)); g.lineTo(w - sag, Y(r)); g.stroke(); g.textAlign = 'right'; g.fillText(`${r}`, sol - 5, Y(r) + 4); }
    g.textAlign = 'center';
    for (let ms = 0; ms <= SURE; ms += 2000) { g.fillText(`${ms / 1000}`, X(ms), h - 8); }
    g.textAlign = 'left'; g.fillText('kpc', 4, h - 8); g.textAlign = 'center'; g.fillText('milyar yıl', X(9000), h - 8);
    // birleşme eşiği
    g.strokeStyle = 'rgba(255,178,122,.7)'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(sol, Y(ESIK)); g.lineTo(w - sag, Y(ESIK)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ffb27a'; g.textAlign = 'left'; g.fillText(`birleşme eşiği ${ESIK} kpc`, sol + 6, Y(ESIK) - 4);
    const v = p.veri; if (!v) return;
    let simdiBirlesen = 0;
    for (let i = 0; i < v.n; i++) {
      const a = v.ayrim[i], tb = v.tBirlesme[i];
      const son = tb !== null ? Math.min(Math.floor(tb / ARALIK), a.length - 1) : a.length - 1;
      g.strokeStyle = tb !== null ? 'rgba(255,178,122,.5)' : 'rgba(143,168,255,.5)'; g.lineWidth = 1;
      g.beginPath();
      for (let k = 0; k <= son && a[k] <= maxR; k++) { const x = X(k * ARALIK), y = Y(a[k]); if (k === 0) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
      if (tb !== null && tb <= t) simdiBirlesen++;
    }
    // zaman imleci
    g.strokeStyle = '#9cc4ff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(t), ust); g.lineTo(X(t), h - alt); g.stroke();
    p.say.innerHTML = `Bizim hesabımız: ${N} başlangıçtan <b>${v.birlesen}</b> tanesi ${SURE / 1000} milyar yıl içinde birleşti. Bu ana kadar birleşen: <b>${simdiBirlesen}</b>.`;
  }

  function hepsi() { for (const p of pens) ciz(p); kirli = false; }
  function zamanYaz() { zaman.value = String(t); zYazi.textContent = `${(t / 1000).toFixed(2).replace('.', ',')} milyar yıl sonra (bugünden)`; }

  const dongu = donguKur({
    eleman: kok, otomatik: animAcik() && !azHareket,
    adim: (dt) => { if (oynuyor) { t += dt * 800; if (t >= SURE) { t = SURE; oynuyor = false; oynat.textContent = 'Oynat'; oynat.setAttribute('aria-pressed', 'false'); } zamanYaz(); kirli = true; } if (kirli) hepsi(); },
  });
  const iste = () => { kirli = true; if (!dongu.oynuyor) requestAnimationFrame(() => { if (kirli) hepsi(); }); };

  zaman.addEventListener('input', () => { t = +zaman.value; oynuyor = false; oynat.textContent = 'Oynat'; oynat.setAttribute('aria-pressed', 'false'); zamanYaz(); iste(); });
  oynat.addEventListener('click', () => {
    if (!oynuyor && t >= SURE) t = 0;
    oynuyor = !oynuyor; oynat.textContent = oynuyor ? 'Durdur' : 'Oynat'; oynat.setAttribute('aria-pressed', String(oynuyor));
    if (oynuyor && !dongu.oynuyor) dongu.baslat(); iste();
  });
  for (const p of pens) p.secim.addEventListener('change', () => { hesapla(p); iste(); });
  kutleD.addEventListener('click', () => { kutle = !kutle; kutleD.setAttribute('aria-pressed', String(kutle)); kutleD.textContent = kutle ? 'Kütle belirsizliği açık' : 'Kütle belirsizliği kapalı (ortanca kütleler)'; for (const p of pens) hesapla(p); iste(); });
  binD.addEventListener('click', () => {
    binD.disabled = true; binS.textContent = 'sayılıyor…';
    setTimeout(() => {
      const satirlar = pens.map((p) => {
        const o = OLCUMLER[p.secim.value];
        const a = topluluk(o, 1000, TOHUM + 1, { kutleBelirsiz: false, kayit: false }), b = topluluk(o, 1000, TOHUM + 1, { kutleBelirsiz: true, kayit: false });
        return `${o.ad}: kütleler ortanca ${yuzde(a.oran)}, kütleler belirsiz ${yuzde(b.oran)}`;
      });
      binS.textContent = `1000 başlangıçta (bizim hesabımız) → ${satirlar.join(' · ')}`;
      binD.disabled = false;
    }, 30);
  });

  const ro = new ResizeObserver(() => iste()); pens.forEach((p) => ro.observe(p.cizim));
  for (const p of pens) hesapla(p);
  zamanYaz(); hepsi();
  ayrilirkenYap(() => { dongu.durdur(); ro.disconnect(); });
}
