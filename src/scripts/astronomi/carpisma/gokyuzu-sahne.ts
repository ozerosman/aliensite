// O GECE GÖKYÜZÜ: altı an. Her parçacık gökte bir nokta; parlaklık ~ 1/(d² + d0²) (d0 = 3 kpc: yakın parçacığı aşırı parlatmasın), yayılma = parçacığın gerçek boyu (0,5 kpc / d).
// Bu bir "yıldız sayımı" değildir: 12 000 deneme parçacığı disklerin ışığını temsil eder; parlaklık ölçeği keyfidir, yalnız ŞEKİL ve AÇISAL BOY anlamlıdır.
import { ayrilirkenYap } from '../../sayfa';
import { OLCUMLER } from './yerel-grup';
import { GOK_VARSAYILAN, gokKosAkis, hammer, azimutal, yonler, acisalCap, ortancaBaslangic, type GokSonuc, type GokKare } from './gokyuzu';

const ANLAR = [0, 2000, 3500, 4000, 5000, 7000]; // Myr, bugünden
const DER = Math.PI / 180;

export function kur(kok: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const sec = q<HTMLSelectElement>('[data-olcum]'), hesapYazi = q<HTMLElement>('[data-hesap]'), anlarEl = q<HTMLElement>('.gk-anlar');
  const tum = q<HTMLCanvasElement>('[data-tum]'), yakin = q<HTMLCanvasElement>('[data-yakin]'), yakinYazi = q<HTMLElement>('[data-yakin-yazi]'), alt = q<HTMLElement>('[data-alt]');
  let sonuc: GokSonuc | null = null, sec_an = 0, kimlik = 0;
  const f0 = (x: number) => x.toFixed(0), f1 = (x: number) => x.toFixed(1).replace('.', ',');
  const gyr = (ms: number) => ms === 0 ? 'Bugün' : `${(ms / 1000).toString().replace('.', ',')} milyar yıl sonra`;

  ANLAR.forEach((ms, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dugme'; b.textContent = gyr(ms); b.setAttribute('aria-pressed', String(i === 0));
    b.addEventListener('click', () => { sec_an = i; anlarEl.querySelectorAll('button').forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); ciz(); });
    anlarEl.appendChild(b);
  });

  function hesapla() {
    const k = ++kimlik; sonuc = null; hesapYazi.textContent = 'hesaplanıyor %0';
    const g = gokKosAkis(ortancaBaslangic(OLCUMLER[sec.value]), { ...GOK_VARSAYILAN, zamanlar: ANLAR });
    const tikla = () => {
      if (k !== kimlik) return;
      const t0 = performance.now();
      for (;;) {
        const s = g.next();
        if (s.done) { sonuc = s.value; hesapYazi.textContent = ''; ciz(); return; }
        hesapYazi.textContent = `hesaplanıyor %${f0(100 * s.value)}`;
        if (performance.now() - t0 > 12) break;
      }
      setTimeout(tikla, 0);
    };
    setTimeout(tikla, 0);
  }

  /** RGB ışık biriktir, asinh ile 0–255'e çevir. W×H piksel. */
  function boya(c: HTMLCanvasElement, W: number, H: number, ekle: (kar: (px: number, py: number, sg: number, r: number, g: number, b: number) => void) => void, arkaplan: (x: number, y: number) => boolean) {
    const A = new Float32Array(3 * W * H);
    const kar = (px: number, py: number, sg: number, r: number, g: number, b: number) => {
      const R = Math.ceil(3 * sg), x0 = Math.max(0, Math.floor(px - R)), x1 = Math.min(W - 1, Math.ceil(px + R)), y0 = Math.max(0, Math.floor(py - R)), y1 = Math.min(H - 1, Math.ceil(py + R));
      const k = 1 / (2 * sg * sg), n = 1 / (2 * Math.PI * sg * sg);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const w = Math.exp(-((x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2) * k) * n, o = 3 * (y * W + x);
        A[o] += w * r; A[o + 1] += w * g; A[o + 2] += w * b;
      }
    };
    ekle(kar);
    // Beyaz noktayı parlaklığın %99,7'sine koy, asinh ile aç, gamma ile karanlığı koru
    const L = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = Math.max(A[3 * i], A[3 * i + 1], A[3 * i + 2]);
    const sirali = Float32Array.from(L).sort(); const mx = Math.max(sirali[Math.floor(0.997 * (sirali.length - 1))], 1e-12);
    const a = 25 / mx, nor = Math.asinh(a * mx);
    const ctx = c.getContext('2d')!; c.width = W; c.height = H;
    const im = ctx.createImageData(W, H);
    const k = (v: number) => Math.min(255, 255 * Math.pow(Math.asinh(a * v) / nor, 1.6));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = 3 * (y * W + x), p = 4 * (y * W + x), ic = arkaplan(x, y);
      if (ic) { im.data[p] = k(A[o]); im.data[p + 1] = k(A[o + 1]); im.data[p + 2] = k(A[o + 2]); } else { im.data[p] = 2; im.data[p + 1] = 3; im.data[p + 2] = 10; }
      im.data[p + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    return ctx;
  }

  const MW_R = [0.75, 0.85, 1.0], M31_R = [1.0, 0.8, 0.55];
  function ciz() {
    if (!sonuc) return;
    const kare: GokKare = sonuc.kareler[sec_an];
    const { l, b, d } = yonler(kare);
    const nMW = sonuc.ayar.nMW, N = l.length;
    const d0 = 3; // kpc: yakın parçacık, gerçekte milyarlarca yıldızı temsil eder; tek bir noktayı aşırı parlatmasın
    // Andromeda'nın yönü: çekirdeğinin Güneş'ten görünen yönü
    const dxm = kare.m31[0] - kare.gunes[0], dym = kare.m31[1] - kare.gunes[1], dzm = kare.m31[2] - kare.gunes[2];
    const rm = Math.hypot(dxm, dym, dzm), lm = ((Math.atan2(dym, dxm) / DER) + 360) % 360, bm = Math.asin(dzm / rm) / DER;
    const W1 = 720, H1 = 360;
    // Tüm gökyüzü: Hammer–Aitoff, x ∈ [−2√2, 2√2], y ∈ [−√2, √2]
    const sx = W1 / (4 * Math.SQRT2);
    const ctx1 = boya(tum, W1, H1, (kar) => {
      for (let i = 0; i < N - 1; i++) {
        const [hx, hy] = hammer(l[i], b[i]);
        const flux = 1 / (d[i] * d[i] + d0 * d0), sg = Math.max(i < nMW ? 2.5 : 1.0, Math.min(5, Math.atan(0.5 / d[i]) / DER) * (W1 / 360) * 1.2);
        const c = i < nMW ? MW_R : M31_R;
        kar(W1 / 2 + hx * sx, H1 / 2 - hy * sx, sg, flux * c[0], flux * c[1], flux * c[2]);
      }
    }, (x, y) => { const X = (x + 0.5 - W1 / 2) / sx, Y = (H1 / 2 - (y + 0.5)) / sx; return (X * X) / 8 + (Y * Y) / 2 <= 1; });
    ctx1.fillStyle = '#a3b0cd'; ctx1.font = '11px ui-monospace, monospace';
    const [mx, my] = hammer(lm, bm); ctx1.strokeStyle = '#ffb27a'; ctx1.beginPath(); ctx1.arc(W1 / 2 + mx * sx, H1 / 2 - my * sx, 14, 0, 7); ctx1.stroke(); ctx1.fillStyle = '#ffb27a'; ctx1.fillText('Andromeda', W1 / 2 + mx * sx + 18, H1 / 2 - my * sx + 4);
    // Yakın görünüm: Andromeda yönünde azimutal eşit uzaklık, yarım genişlik = max(8°, 1,6 × açısal çap)
    const cap = acisalCap(sonuc.ayar.rM31, rm), yari = Math.max(8, 1.6 * cap);
    const W2 = 480, H2 = 480, s2 = W2 / (2 * yari);
    boya(yakin, W2, H2, (kar) => {
      for (let i = 0; i < N - 1; i++) {
        const [ax, ay] = azimutal(l[i], b[i], lm, bm);
        if (Math.abs(ax) > yari * 1.2 || Math.abs(ay) > yari * 1.2) continue;
        const flux = 1 / (d[i] * d[i] + d0 * d0), sg = Math.max(i < nMW ? 0.04 * s2 * 5 : 1.2, Math.min(5, Math.atan(0.5 / d[i]) / DER) * s2 * 1.2);
        const c = i < nMW ? MW_R : M31_R;
        kar(W2 / 2 + ax * s2, H2 / 2 - ay * s2, sg, flux * c[0], flux * c[1], flux * c[2]);
      }
    }, () => true);
    yakinYazi.textContent = `Andromeda yönünde ${f0(2 * yari)}° genişliğinde pencere (Ay yaklaşık 0,5°)`;
    alt.textContent = `${gyr(ANLAR[sec_an])}: Samanyolu ile Andromeda arası ${f0(kare.ayrim)} kpc, Andromeda’nın diski (çap ${f0(2 * sonuc.ayar.rM31)} kpc) gökte yaklaşık ${f1(cap)}° genişliğinde. Parlaklık ölçeği keyfidir; şekil ve açısal boy hesaptan gelir.`;
  }

  sec.addEventListener('change', hesapla);
  hesapla();
  ayrilirkenYap(() => { kimlik++; });
}
