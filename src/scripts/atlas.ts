// ATLAS, çizim: kaydırınca t ilerler (1000 piksel = 0,5), tepeler yer değiştirir. Kendi kendine dönen döngü yok; yalnız kaydırma, fare ve boyutla çizilir.
import { cikis, esyukselti, f, grad } from './atlas-harita.ts';
import { ayrilirkenYap } from './sayfa';

export function atlasKur(kok: HTMLElement) {
  const tv = kok.querySelector('canvas')!, c = tv.getContext('2d')!, bilgi = kok.querySelector<HTMLElement>('[data-bilgi]')!, zemin = document.createElement('canvas'), z = zemin.getContext('2d')!;
  let kare = 0, fare: [number, number] | null = null, haritaT = NaN, bW = 0, bH = 0;
  const DN = 14, NX = 150;
  function ciz() {
    kare = 0; const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, t = scrollY / 2000, o = W / 5.4, X = (x: number) => W / 2 + x * o, Y = (y: number) => H * 0.52 - y * o;
    if (tv.width !== Math.round(W * dpr) || tv.height !== Math.round(H * dpr)) { tv.width = zemin.width = Math.round(W * dpr); tv.height = zemin.height = Math.round(H * dpr); haritaT = NaN; }
    const cs = getComputedStyle(document.documentElement), cizgi = cs.getPropertyValue('--vurgu').trim(), altin = cs.getPropertyValue('--sicak').trim();
    if (haritaT !== t || bW !== W || bH !== H) {
      haritaT = t; bW = W; bH = H; const h = W / (NX - 1), ny = Math.ceil(H / h) + 1, a = new Float32Array(NX * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < NX; i++) a[j * NX + i] = f((i * h - W / 2) / o, (H * 0.52 - j * h) / o, t);
      z.setTransform(dpr, 0, 0, dpr, 0, 0); z.clearRect(0, 0, W, H); z.lineCap = 'round';
      // yükselti tonu: tepeler açık, çukurlar koyu
      const im = z.createImageData(NX, ny), k2 = document.createElement('canvas'); k2.width = NX; k2.height = ny; for (let i = 0; i < a.length; i++) { const v = a[i]; im.data[4 * i] = v > 0 ? 120 : 0; im.data[4 * i + 1] = v > 0 ? 170 : 0; im.data[4 * i + 2] = v > 0 ? 255 : 10; im.data[4 * i + 3] = Math.min(60, Math.abs(v) * (v > 0 ? 34 : 70)); }
      k2.getContext('2d')!.putImageData(im, 0, 0); z.imageSmoothingQuality = 'high'; z.drawImage(k2, 0, 0, W, (ny - 1) * h + h);
      for (let n = -DN; n <= DN; n++) {
        const p = esyukselti(a, NX, ny, n / DN + 0.0001), kalin = n % 4 === 0; z.strokeStyle = cizgi; z.globalAlpha = kalin ? 0.34 : 0.15; z.lineWidth = kalin ? 1.3 : 1; z.beginPath();
        for (let i = 0; i < p.length; i += 4) { z.moveTo(p[i] * h, p[i + 1] * h); z.lineTo(p[i + 2] * h, p[i + 3] * h); } z.stroke();
      }
      z.globalAlpha = 1;
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, tv.width, tv.height); c.drawImage(zemin, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!fare) { bilgi.style.visibility = 'hidden'; return; } bilgi.style.visibility = ''; // yol yalnız fare varken
    const [mx, my] = fare ? [(fare[0] - W / 2) / o, (H * 0.52 - fare[1]) / o] : [0, 0], yolu = cikis(mx, my, t), son = yolu[yolu.length - 1], g = grad(mx, my, t);
    c.strokeStyle = altin; c.globalAlpha = 0.75; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath(); yolu.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.stroke();
    c.fillStyle = altin; c.globalAlpha = 1; c.beginPath(); c.arc(X(mx), Y(my), 3, 0, 7); c.fill(); c.beginPath(); c.moveTo(X(son[0]), Y(son[1]) - 6); c.lineTo(X(son[0]) + 5, Y(son[1]) + 4); c.lineTo(X(son[0]) - 5, Y(son[1]) + 4); c.fill();
    const s = (v: number) => v.toFixed(2).replace('.', ',').replace('-', '−'); bilgi.textContent = `f = ${s(f(mx, my, t))} · eğim ${s(Math.hypot(...g))}`;
  }
  const iste = () => { if (!kare) kare = requestAnimationFrame(ciz); }, hareket = (e: PointerEvent) => { if (e.pointerType === 'mouse') { fare = [e.clientX, e.clientY]; iste(); } };
  addEventListener('scroll', iste, { passive: true }); addEventListener('resize', iste); addEventListener('pointermove', hareket, { passive: true });
  const palet = new MutationObserver(() => { haritaT = NaN; iste(); }); palet.observe(document.documentElement, { attributes: true, attributeFilter: ['data-palet'] });
  ayrilirkenYap(() => { cancelAnimationFrame(kare); palet.disconnect(); removeEventListener('scroll', iste); removeEventListener('resize', iste); removeEventListener('pointermove', hareket); });
  ciz();
}
