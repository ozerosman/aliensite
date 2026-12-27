// ATÖLYE sahnesi (v0.17, v0.37'de yeniden): sayfanın arkasındaki baskı devre. Canvas 2B.
//
// Gerçek kart gibi: zemin bakır dolgu, izlerin çevresinde bakırsız ara, açıkta kalan pedler altın, yazılar serigrafi.
// Soldaki U1, sağdaki U2'ye bir veri yolu ile bağlı. TX hattından sayfanın adı UART olarak akar (8N1; hat boşta 1'de),
// CLK hattında bit saati. Parlak parça 1, karanlık parça 0. U2 çerçeveyi alınca harfi altına yazar.
// Başka hiçbir şey kıpırdamaz. Kart bir kez ara tuvale çizilir; her karede yalnız iki hat yenilenir.
import { animAcik } from './ayarlar.js';
import { ayrilirkenYap } from './sayfa';
import { uartBitleri, uartCoz } from './atolye-hesap';

type N = [number, number];
interface Hat { n: N[]; b: number[]; L: number }
const hat = (n: N[]): Hat => {
  const b = [0];
  for (let i = 1; i < n.length; i++) b.push(b[i - 1] + Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1]));
  return { n, b, L: b[b.length - 1] };
};
const BIT = 15; // bir bitin iz üstündeki boyu (px)
const HIZ = 105; // px/sn

export function atolyeKur(tuval: HTMLCanvasElement): void {
  const c0 = tuval.getContext('2d');
  if (!c0) return;
  const c = c0;
  const metin = tuval.dataset.metin || 'UZAYLI';
  const bitler = uartBitleri(metin);
  let w = 0, h = 0, dpr = 1, zaman = bitler.length * BIT / HIZ * 0.4, kare = 0, onceki = 0, gorunur = true;
  let sabit: HTMLCanvasElement | null = null;
  let tx = hat([[0, 0], [1, 0]]), clk = tx;
  let u1: N = [0, 0], u2: N = [0, 0];
  const G = 46; // entegre gövdesinin yarısı
  const P = 9; // bacak aralığı
  let r = { maske: '#06271b', bakir: '#0c3a28', bosluk: '#042016', altin: '#d9a94f', yazi: '#eaf2ea', isik: '#f0c36a' };

  function renkler() {
    const s = getComputedStyle(document.documentElement);
    const o = (a: string, v: string) => s.getPropertyValue(a).trim() || v;
    r = { maske: o('--kart-maske', r.maske), bakir: o('--kart-bakir', r.bakir), bosluk: o('--kart-bosluk', r.bosluk), altin: o('--kart-altin', r.altin), yazi: o('--metin', r.yazi), isik: o('--vurgu', r.isik) };
  }

  /** İki yatay uç arasında 45° dönüşlü iz; k: demetteki sıra (paralel hatların arası her yerde aynı kalsın). */
  function izYatay(a: N, b: N, xk: number): N[] {
    const dy = b[1] - a[1];
    return [a, [xk, a[1]], [xk + Math.abs(dy), b[1]], b];
  }

  function kartCiz() {
    sabit = document.createElement('canvas');
    sabit.width = Math.round(w * dpr); sabit.height = Math.round(h * dpr);
    const s = sabit.getContext('2d')!;
    s.scale(dpr, dpr);
    s.lineJoin = 'round'; s.lineCap = 'round';
    const kenar = Math.max(70, Math.min(110, w * 0.055));
    u1 = [kenar, Math.round(h * 0.34)];
    u2 = [w - kenar, Math.round(h * 0.7)];
    // Bakır dolgu
    s.fillStyle = r.bakir; s.fillRect(0, 0, w, h);
    const izler: { n: N[]; k: number }[] = [];
    const pedler: { n: N; d: number }[] = [];
    // Veri yolu: U1'in sağ bacaklarından U2'nin sol bacaklarına sekiz hat
    const yol: N[][] = [];
    for (let i = 0; i < 8; i++) {
      const y = (i - 3.5) * P;
      const dy = u2[1] - u1[1];
      // 45° dönüşte aralık korunur: dönüş noktası her hatta (√2−1)·P kadar kayar
      const n = izYatay([u1[0] + G + 9, u1[1] + y], [u2[0] - G - 9, u2[1] + y], w * 0.5 - dy / 2 - y * 0.414);
      yol.push(n); izler.push({ n, k: 2.4 });
    }
    tx = hat(yol[2]); clk = hat(yol[5]);
    // Öteki bacaklar: kenar boyunca yukarı ve aşağı giden demetler, via'da biter
    const demet = (u: N, yon: 1 | -1, son: number, kay: number) => {
      for (let i = 0; i < 8; i++) {
        const x = u[0] + (i - 3.5) * P;
        const bas: N = [x, u[1] + yon * (G + 9)];
        const don = bas[1] + yon * (24 + (kay < 0 ? i : 7 - i) * P * 0.414);
        const x2 = x + kay;
        const y3 = son + (i % 2) * 16 * -yon;
        const n: N[] = [bas, [x, don], [x2, don + yon * Math.abs(kay)], [x2, y3]];
        izler.push({ n, k: i === 0 || i === 7 ? 4 : 2.2 }); pedler.push({ n: [x2, y3], d: 3.6 });
      }
    };
    demet(u1, -1, 84, -18); demet(u1, 1, h - 74, 22);
    demet(u2, -1, 100, 18); demet(u2, 1, h - 60, -14);
    // Dış yan bacaklar: kart kenarındaki konnektöre
    for (const [u, y] of [[u1, -1], [u2, 1]] as [N, 1 | -1][]) for (let i = 0; i < 8; i++) {
      const yy = u[1] + (i - 3.5) * P;
      izler.push({ n: [[u[0] + y * (G + 9), yy], [y < 0 ? 0 : w, yy]], k: 2.2 });
    }
    // Önce bakırsız aralar, sonra izler: kesişen yok, hepsi tek katta
    s.strokeStyle = r.bosluk;
    for (const z of izler) { s.lineWidth = z.k + 5; s.beginPath(); z.n.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); s.stroke(); }
    s.fillStyle = r.bosluk;
    for (const p of pedler) { s.beginPath(); s.arc(p.n[0], p.n[1], p.d + 3.4, 0, 7); s.fill(); }
    for (const u of [u1, u2]) { s.beginPath(); s.roundRect(u[0] - G - 15, u[1] - G - 15, 2 * G + 30, 2 * G + 30, 6); s.fill(); }
    s.strokeStyle = `color-mix(in srgb, ${r.bakir} 62%, #3f9a6c)`;
    for (const z of izler) { s.lineWidth = z.k; s.beginPath(); z.n.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); s.stroke(); }
    for (const p of pedler) {
      s.fillStyle = r.altin; s.beginPath(); s.arc(p.n[0], p.n[1], p.d, 0, 7); s.fill();
      s.fillStyle = '#02100b'; s.beginPath(); s.arc(p.n[0], p.n[1], p.d * 0.45, 0, 7); s.fill();
    }
    // Dikiş via'ları: üst ve alt toprak dolgusunu birbirine bağlar; izlerin geçtiği yere konmaz
    const bosMu = (x: number, y: number) => {
      for (const u of [u1, u2]) if (Math.abs(x - u[0]) < G + 24 && Math.abs(y - u[1]) < G + 24) return false;
      for (const z of izler) for (let i = 1; i < z.n.length; i++) {
        const [ax, ay] = z.n[i - 1], [bx, by] = z.n[i];
        const L2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2));
        if (Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < 12) return false;
      }
      return true;
    };
    for (let y = 40; y < h; y += 64) for (let x = 32; x < w; x += 64) {
      if (!bosMu(x, y)) continue;
      s.fillStyle = r.altin; s.globalAlpha = 0.5; s.beginPath(); s.arc(x, y, 2.4, 0, 7); s.fill();
      s.globalAlpha = 1; s.fillStyle = '#02100b'; s.beginPath(); s.arc(x, y, 1.1, 0, 7); s.fill();
    }
    // Entegreler: ped, bacak, gövde
    for (const [ad, u] of [['U1', u1], ['U2', u2]] as [string, N][]) {
      for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) {
        s.save(); s.translate(u[0], u[1]); s.rotate((k * Math.PI) / 2);
        const x = (i - 3.5) * P;
        s.fillStyle = r.altin; s.fillRect(x - 2.6, G + 1, 5.2, 11);
        s.fillStyle = '#c9ced2'; s.fillRect(x - 1.7, G - 2, 3.4, 9);
        s.restore();
      }
      const g = s.createLinearGradient(u[0] - G, u[1] - G, u[0] + G, u[1] + G);
      g.addColorStop(0, '#2b2f31'); g.addColorStop(0.5, '#191c1d'); g.addColorStop(1, '#101213');
      s.fillStyle = g; s.beginPath(); s.roundRect(u[0] - G, u[1] - G, 2 * G, 2 * G, 3); s.fill();
      s.strokeStyle = 'rgba(255,255,255,0.13)'; s.lineWidth = 1; s.stroke();
      s.fillStyle = '#0a0c0c'; s.beginPath(); s.arc(u[0] - G + 11, u[1] - G + 11, 4, 0, 7); s.fill();
      s.fillStyle = 'rgba(234,242,234,0.72)'; s.textAlign = 'center';
      s.font = '600 11px "JetBrains Mono Variable", monospace'; s.fillText(ad === 'U1' ? 'VERİCİ' : 'ALICI', u[0], u[1] + 1);
      s.font = '9px "JetBrains Mono Variable", monospace'; s.fillText('UART 8N1', u[0], u[1] + 15);
      s.fillStyle = r.yazi; s.globalAlpha = 0.8; s.font = '600 11px "JetBrains Mono Variable", monospace';
      s.fillText(ad, u[0] + G + 22, u[1] - G - 14); s.globalAlpha = 1;
    }
  }

  const nokta = (z: Hat, s: number): N => {
    let i = 1; while (i < z.b.length - 1 && z.b[i] < s) i++;
    const t = (s - z.b[i - 1]) / (z.b[i] - z.b[i - 1] || 1);
    return [z.n[i - 1][0] + (z.n[i][0] - z.n[i - 1][0]) * t, z.n[i - 1][1] + (z.n[i][1] - z.n[i - 1][1]) * t];
  };
  /** Hattın s0–s1 arası (köşeler dahil) yola eklenir. */
  function dilim(z: Hat, s0: number, s1: number) {
    c.moveTo(...nokta(z, s0));
    for (let i = 1; i < z.b.length - 1; i++) if (z.b[i] > s0 && z.b[i] < s1) c.lineTo(...z.n[i]);
    c.lineTo(...nokta(z, s1));
  }
  const bitAl = (n: number) => (n < 0 ? 1 : bitler[n % bitler.length]);
  function dalga(z: Hat, bit: (n: number) => number) {
    // s noktasındaki bit, s/HIZ kadar önce yola çıkan bittir
    const x = zaman * HIZ;
    c.beginPath();
    for (let n = Math.floor((x - z.L) / BIT); n <= Math.floor(x / BIT); n++) {
      if (!bit(n)) continue;
      const s0 = Math.max(0, x - (n + 1) * BIT), s1 = Math.min(z.L, x - n * BIT);
      if (s1 > s0) dilim(z, s0, s1);
    }
    c.strokeStyle = r.isik;
    c.globalAlpha = 0.2; c.lineWidth = 7; c.stroke();
    c.globalAlpha = 0.95; c.lineWidth = 2.2; c.stroke();
    c.globalAlpha = 1;
  }
  function ciz() {
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (sabit) c.drawImage(sabit, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineCap = 'butt'; c.lineJoin = 'round';
    dalga(tx, bitAl);
    dalga(clk, (n) => ((n % 2) + 2) % 2);
    // Alıcı: hattın ucuna ulaşan bitlerden çözülen metin
    const varan = Math.floor((zaman * HIZ - tx.L) / BIT);
    const okunan = varan < 0 ? '' : uartCoz(bitler.slice(0, (varan % bitler.length) + 1));
    c.fillStyle = r.yazi; c.font = '600 12px "JetBrains Mono Variable", monospace'; c.textAlign = 'right';
    const y = u2[1] + G + 32;
    const g = c.measureText(okunan.slice(-16) + '_').width;
    c.save(); c.fillStyle = 'rgba(2,14,10,0.82)'; c.fillRect(w - 14 - g - 8, y - 14, g + 16, 20); c.restore();
    c.fillText(okunan.slice(-16) + '_', w - 14, y);
  }

  function boyutla() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    tuval.width = Math.round(w * dpr); tuval.height = Math.round(h * dpr);
    renkler(); kartCiz(); ciz();
  }
  function dongu(t: number) {
    kare = requestAnimationFrame(dongu);
    if (t - onceki < 30) return; // saniyede ~30 kare yeter
    zaman += Math.min(0.1, onceki ? (t - onceki) / 1000 : 0);
    onceki = t;
    ciz();
  }
  const durdur = () => { if (kare) cancelAnimationFrame(kare); kare = 0; };
  const uyan = () => {
    if (animAcik() && !document.hidden && gorunur && !('onSahne' in document.documentElement.dataset)) { if (!kare) { onceki = 0; kare = requestAnimationFrame(dongu); } }
    else { durdur(); ciz(); }
  };
  boyutla();
  void document.fonts?.ready.then(() => tuval.isConnected && boyutla());
  window.addEventListener('resize', boyutla);
  document.addEventListener('visibilitychange', uyan);
  window.addEventListener('uzayli:ayar', uyan);
  window.addEventListener('uzayli:on-sahne', uyan);
  const g = new IntersectionObserver((e) => { gorunur = e[e.length - 1]?.isIntersecting ?? true; uyan(); });
  g.observe(tuval);
  uyan();
  ayrilirkenYap(() => {
    durdur(); g.disconnect();
    window.removeEventListener('resize', boyutla);
    document.removeEventListener('visibilitychange', uyan);
    window.removeEventListener('uzayli:ayar', uyan);
    window.removeEventListener('uzayli:on-sahne', uyan);
  });
}
