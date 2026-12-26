// FİZİK'İN ARKA PLANI (v0.42.0): gece laboratuvarında Michelson girişimölçeri.
// Düzenek hazır resimdir (araclar/girisim-arka); duvardaki halkalar burada hesaplanıp çizilir.
// Sayfayı kaydırmak oynayan aynayı iter: 1 piksel 0,6 nm. Ayna yarım dalga boyu (316,4 nm) gidince merkezden bir halka doğar.
// Kendi kendine dönen bir döngü yok: yalnız kaydırınca ya da boyut değişince çizilir.
import { ayrilirkenYap } from './sayfa';
import { renk } from './optik/optik';
import { halkaSayisi, NM_PIKSEL, siddet } from './fizik-halka.ts';

interface Resim { nm: number; merkez: number[]; uzun: number[]; kisa: number[]; cikis: number[] }

export function girisimKur(kok: HTMLElement) {
  const R: Resim = JSON.parse(kok.dataset.resim!), tv = kok.querySelector('canvas')!, c = tv.getContext('2d')!, bilgi = kok.querySelector<HTMLElement>('[data-bilgi]')!;
  const N = 320, dt = document.createElement('canvas'); dt.width = dt.height = N;
  const dc = dt.getContext('2d')!, im = dc.createImageData(N, N), rk = renk(R.nm).map((v) => 0.1 + 0.9 * v);
  let kare = 0;
  function ciz() {
    kare = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    if (tv.width !== Math.round(W * dpr) || tv.height !== Math.round(H * dpr)) { tv.width = Math.round(W * dpr); tv.height = Math.round(H * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    // Resim `object-fit: cover`, alta yaslı: aynı dönüşümle ekrana
    const o = Math.max(W / 16, H / 9), gx = (W - 16 * o) / 2, gy = H - 9 * o, e = (p: number[]): [number, number] => [gx + p[0] * 16 * o, gy + p[1] * 9 * o];
    const d = scrollY * NM_PIKSEL, m = e(R.merkez), u = e(R.uzun), k = e(R.kisa), s = e(R.cikis);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N) * 2 - 1, y = ((j + 0.5) / N) * 2 - 1, r2 = x * x + y * y, q = 4 * (i + N * j);
      const zarf = r2 < 1 ? Math.exp(-2.6 * r2) * (1 - r2) ** 0.5 : 0, I = zarf * siddet(Math.sqrt(r2), d, R.nm);
      im.data[q] = 255 * Math.min(1, rk[0] * 1.1); im.data[q + 1] = 255 * (rk[1] * 0.6 + 0.12 * I); im.data[q + 2] = 255 * (rk[2] * 0.6 + 0.1 * I); im.data[q + 3] = 255 * I;
    }
    dc.putImageData(im, 0, 0);
    // Açılan demet: eğik aynadan duvardaki lekeye giden soluk koni (havadaki tozdan saçılan ışık)
    const a = Math.atan2(m[1] - s[1], m[0] - s[0]), yr = Math.hypot(k[0] - m[0], k[1] - m[1]) * 0.7, n: [number, number] = [-Math.sin(a) * yr, Math.cos(a) * yr], g = c.createLinearGradient(...s, ...m);
    g.addColorStop(0, 'rgba(255,70,45,0.34)'); g.addColorStop(0.35, 'rgba(255,60,40,0.08)'); g.addColorStop(1, 'rgba(255,60,40,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(s[0] - n[0] * 0.03, s[1] - n[1] * 0.03); c.lineTo(m[0] - n[0], m[1] - n[1]); c.lineTo(m[0] + n[0], m[1] + n[1]); c.lineTo(s[0] + n[0] * 0.03, s[1] + n[1] * 0.03); c.closePath(); c.fill();
    c.save(); c.transform(u[0] - m[0], u[1] - m[1], k[0] - m[0], k[1] - m[1], m[0], m[1]); c.imageSmoothingQuality = 'high'; c.globalAlpha = 0.62; c.drawImage(dt, -1, -1, 2, 2); c.restore();
    const f = (x: number, b: number) => x.toFixed(b).replace('.', ',');
    bilgi.textContent = d < 1 ? `Michelson girişimölçeri · He–Ne ${f(R.nm, 1)} nm · kaydır, ayna kaysın` : `ayna ${d < 1000 ? `${f(d, 0)} nm` : `${f(d / 1000, 2)} µm`} kaydı · ${f(halkaSayisi(d, R.nm), 1)} halka doğdu`;
  }
  const iste = () => { if (!kare) kare = requestAnimationFrame(ciz); };
  addEventListener('scroll', iste, { passive: true }); addEventListener('resize', iste);
  ayrilirkenYap(() => { cancelAnimationFrame(kare); removeEventListener('scroll', iste); removeEventListener('resize', iste); });
  ciz();
}
