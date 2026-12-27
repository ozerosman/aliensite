// HİDROJEN VE TEK ELEKTRONLU İYONLARIN TAYF ŞERİDİ: elektron üst seviyeden düşer, foton şeride iner, çizgisi yanar. Üstte yayılma, altta soğurma aynı eksende.
import { animAcik } from '../ayarlar.js';
import { renk } from '../optik/optik';
import type { Kimya } from './tablo';
import { hidrojenNm, iyonNm } from './atom';
const N0 = 385, N1 = 715;
const css = (nm: number, a = 1) => { const v = renk(nm).map((q) => Math.round(255 * Math.min(1, Math.max(0, q)) ** (1 / 2.2))); return `rgba(${v.join(',')},${a})`; };
export function tayfKur(tuval: HTMLCanvasElement, k: Kimya) {
  const c = tuval.getContext('2d')!, yanan = new Map<string, { z: number; nm: number; t0: number }>(); let W = 0, H = 0, O = 1, kare = 0, foton: { z: number; nm: number; t: number; p: [number, number] } | null = null, acik = false, canli = true, aktifZ = 1;
  const g = () => ({ x: Math.max(W * 0.36, 622), w: Math.max(260, W * 0.99 - 190 - Math.max(W * 0.36, 622)), y: H - 158, h: 34 }), X = (nm: number) => g().x + ((nm - N0) / (N1 - N0)) * g().w, gorunen = (nm: number) => nm > N0 && nm < N1;
  const anahtar = (z: number, nm: number) => `${z}:${nm.toFixed(3)}`;
  function ciz(t: number) {
    kare = 0; const o = Math.min(devicePixelRatio || 1, 2); if (tuval.clientWidth !== W || tuval.clientHeight !== H || o !== O) { O = o; W = tuval.clientWidth; H = tuval.clientHeight; tuval.width = W * O; tuval.height = H * O; }
    c.setTransform(O, 0, 0, O, 0, 0); c.clearRect(0, 0, W, H); if (!acik) return; const { x, w, y, h } = g(), F = getComputedStyle(document.body).fontFamily; let surer = false;
    c.fillStyle = 'rgba(4,12,15,.8)'; c.fillRect(x - 150, y - 12, w + 170, 2 * h + 52);
    c.fillStyle = '#000'; c.fillRect(x, y, w, h); const gr = c.createLinearGradient(x, 0, x + w, 0); for (let i = 0; i <= 40; i++) gr.addColorStop(i / 40, css(N0 + ((N1 - N0) * i) / 40)); c.fillStyle = gr; c.fillRect(x, y + h + 4, w, h);
    // Önce başka iyonların çizgileri (silik, karşılaştırma için), sonra seçili iyonun parlak çizgileri
    for (const parlak of [false, true]) {
      for (const { z, nm, t0 } of yanan.values()) {
        if ((z === aktifZ) !== parlak) continue;
        const u = animAcik() ? Math.min(1, (t - t0) / 700) : 1, q = X(nm);
        if (u < 1) surer = true;
        if (parlak) {
          c.save(); c.shadowColor = css(nm); c.shadowBlur = 16 * u + 26 * (1 - u); c.fillStyle = css(nm, u); c.fillRect(q - 1.5, y, 3, h); c.fillRect(q - 1.5, y, 3, h); c.restore();
          c.fillStyle = `rgba(0,0,0,${u})`; c.fillRect(q - 1.5, y + h + 4, 3, h);
        } else {
          const silik = 0.34 * u;
          c.save(); c.shadowColor = css(nm, silik); c.shadowBlur = 5 * u; c.fillStyle = css(nm, silik); c.fillRect(q - 1, y, 2, h); c.restore();
          c.fillStyle = `rgba(0,0,0,${silik})`; c.fillRect(q - 1, y + h + 4, 2, h);
        }
      }
    }
    c.strokeStyle = 'rgba(150,200,200,.4)'; c.lineWidth = 1; c.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1); c.font = `500 15px ${F}`; c.fillStyle = '#c3dcdb'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('Yaydığı ışık', x - 14, y + h / 2); c.fillText('Yuttuğu ışık', x - 14, y + h * 1.5 + 4); c.textAlign = 'center'; for (let nm = 400; nm <= 700; nm += 50) { c.fillStyle = '#a9c9c8'; c.fillRect(X(nm) - 0.5, y + 2 * h + 6, 1, 6); c.fillText(nm === 700 ? '700 nm' : String(nm), X(nm), y + 2 * h + 24); }
    if (foton) { // tek yöne giden dalga paketi; mavi olan daha sık titreşir
      const u = Math.min(1, (t - foton.t) / 1100), gor = gorunen(foton.nm), B = gor ? [X(foton.nm), y] : [W + 90, H * 0.2], [ax, ay] = foton.p, L = Math.hypot(B[0] - ax, B[1] - ay), ux = (B[0] - ax) / L, uy = (B[1] - ay) / L, s = L * u, bo = 46, da = gor ? foton.nm / 48 : 5.5; c.strokeStyle = gor ? css(foton.nm) : '#c9b8ff'; c.lineWidth = 2.4; c.globalAlpha = gor ? 1 : 0.75; c.beginPath(); let bas = true;
      for (let q = Math.max(0, s - 2 * bo); q <= Math.min(L, s); q += 0.8) { const e = Math.exp(-(((q - s + bo) / (bo * 0.45)) ** 2)), v = 9 * e * Math.sin((q / da) * 2 * Math.PI), a = ax + ux * q - uy * v, b = ay + uy * q + ux * v; bas ? c.moveTo(a, b) : c.lineTo(a, b); bas = false; } c.stroke(); c.globalAlpha = 1;
      if (u >= 1) { if (gor) { const an = anahtar(foton.z, foton.nm); if (!yanan.has(an)) yanan.set(an, { z: foton.z, nm: foton.nm, t0: t }); } foton = null; } surer = true; }
    if (surer) iste();
  }
  const iste = () => { if (!kare && canli) kare = requestAnimationFrame(ciz); }, ro = new ResizeObserver(iste); ro.observe(tuval);
  return {
    goster(a: boolean) { if (a !== acik) { acik = a; iste(); } },
    /** Seçili tek elektronlu iyonu değiştirir; öbür iyonun çizgileri silik kalır. */
    iyon(z: number) { if (z !== aktifZ) { aktifZ = z; iste(); } },
    /** Şeritteki bütün çizgileri kaldırır. */
    temizle() { yanan.clear(); foton = null; iste(); },
    /** Elektron ust seviyesinden alt seviyeye düşer */
    birak(ust: number, alt: number, z = aktifZ) {
      const nm = z === 1 ? hidrojenNm(ust, alt) : iyonNm(z, ust, alt);
      if (!animAcik()) { if (gorunen(nm)) { const an = anahtar(z, nm); if (!yanan.has(an)) yanan.set(an, { z, nm, t0: -1e9 }); } iste(); }
      else { foton = { z, nm, t: performance.now(), p: k.merkez() }; iste(); }
      return nm;
    },
    say: (z = aktifZ) => { let n = 0; for (const v of yanan.values()) if (v.z === z) n++; return n; },
    kapat() { canli = false; cancelAnimationFrame(kare); ro.disconnect(); },
  };
}
