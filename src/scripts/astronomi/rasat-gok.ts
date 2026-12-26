// RASAT SAHNESİ, çizim (v0.41.0 · Astronomi'nin arka planı): dünyanın `konum`undaki gerçek gök.
// Yıldız, Ay ve gezegen yerleri hesaptan gelir; Samanyolu'nun ışığı model, ufuk çizgisi temsilî, şehir ışığı azaltılmıştır.
// Gök durağan bir tuvaldir ve dakikada bir yenilenir (gökyüzü dakikada 0,25° döner). İkinci tuvalde yalnız ufka yakın
// parlak yıldızlar titrer: ışıkları kalın havadan geçtiği için gerçekten en çok onlar titrer.
import * as G from './gokyuzu.ts';
import { anSec, bakisBul, cisimler, galaktik, hedefSec, sonum, havaKutlesi, type Cisim } from './rasat-an.ts';
import { type V3 } from './yorunge.ts';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';

const D = Math.PI / 180;
const YUK = 31, GOR = 76; // kamera yüksekliği ve dikey görüş (derece): ufuk ekranın altına yakın düşer
const RENKLER: [number, string][] = [[-0.1, '#aac4ff'], [0.15, '#cfdcff'], [0.45, '#f5f4ff'], [0.75, '#fff1d8'], [1.15, '#ffd9a6'], [9, '#ffb983']];
interface Veri { takim: string[]; yildiz: number[]; ad: Record<string, [string, string]>; cizgi: Record<string, number[][]> }
let veriSozu: Promise<Veri> | null = null;

/** Yumuşak gürültü: Samanyolu'nun lekeli dokusu için (0..1) */
const kar = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function gurultu(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (kar(i, j) * (1 - a) + kar(i + 1, j) * a) * (1 - b) + (kar(i, j + 1) * (1 - a) + kar(i + 1, j + 1) * a) * b;
}

export async function rasatKur(kok: HTMLElement): Promise<void> {
  const yer = { enlem: Number(kok.dataset.enlem), boylam: Number(kok.dataset.boylam) }, dilim = 'Europe/Istanbul';
  const tv = kok.querySelector<HTMLCanvasElement>('[data-gok]')!, tt = kok.querySelector<HTMLCanvasElement>('[data-titrek]')!;
  const c = tv.getContext('2d')!, ct = tt.getContext('2d')!;
  const bilgi = kok.querySelector<HTMLElement>('[data-bilgi]')!;
  let oldu = false, zaman = 0, kare = 0;
  ayrilirkenYap(() => { oldu = true; clearTimeout(zaman); cancelAnimationFrame(kare); });
  let ham: Veri;
  try { ham = await (veriSozu ??= fetch(kok.dataset.veri!).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })); } catch { veriSozu = null; return; }
  if (oldu) return;
  const Y: { v: V3; m: number; renk: string; ad: string }[] = [];
  for (let i = 0; i * 6 < ham.yildiz.length; i++) {
    const [ra, dec, m, ci] = ham.yildiz.slice(6 * i, 6 * i + 4);
    Y.push({ v: G.yon(ra / 1000, dec / 1000), m: m / 100, renk: RENKLER.find((r) => ci / 100 < r[0])![1], ad: ham.ad[i]?.[0] ?? '' });
  }

  let titrekler: { x: number; y: number; r: number; renk: string; g: number; f: number }[] = [];
  let W = 0, H = 0, dpr = 1, sonGun = 0;
  const boyu = (m: number) => Math.max(0.62, 0.95 * Math.pow(1.38, 3.4 - m));
  const nokta = (x: CanvasRenderingContext2D, px: number, py: number, r: number, renk: string, a: number) => {
    x.globalAlpha = a; x.fillStyle = renk; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    if (r > 1.7) { x.globalAlpha = a * 0.14; x.beginPath(); x.arc(px, py, r * 2.6, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  };

  function ciz() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    for (const t of [tv, tt]) { t.width = Math.round(W * dpr); t.height = Math.round(H * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); ct.setTransform(dpr, 0, 0, dpr, 0, 0);
    const an = anSec(Date.now(), yer), M = G.gokMatrisi(an.ms, yer), C = cisimler(an.ms, yer);
    const parlak: Cisim[] = [];
    for (let i = 0; i < 40; i++) if (Y[i]?.ad) parlak.push({ id: `y${i}`, ad: Y[i].ad, v: G.carp(M, Y[i].v), kadir: Y[i].m, renk: Y[i].renk });
    const S = H / 2 / (2 * Math.tan((GOR * D) / 4)), cx = W / 2, cy = H / 2;
    // Hedef, metnin sağındaki boşlukta durur; o düşeyde üst çubuğun altında ve teleskobun üstünde kalan cisimler arasından seçilir
    const xs = (0.45 * W) / S, yer2 = (o: Cisim) => { const p = G.stereo(G.carp(G.kamera(bakisBul(o.v, YUK, xs), YUK), o.v)); return p ? cy - p[1] * S : -1; };
    const hedef = hedefSec(C.liste, parlak, (o) => { const h = G.yukseklik(o.v); if (h < 8 || h > 70) return false; const y = yer2(o); return y > 105 && y < H * 0.7; });
    const az = hedef ? bakisBul(hedef.v, YUK, xs) : 180, K = G.kamera(az, YUK);
    const ekr = (v: V3): [number, number] | null => { const p = G.stereo(G.carp(K, v)); return p && [cx + p[0] * S, cy - p[1] * S]; };
    // Ekrandaki noktadan göğe: kameranın ve ufkun dönüşü tersine
    const ters = (A: G.M3, v: V3): V3 => [A[0][0] * v[0] + A[1][0] * v[1] + A[2][0] * v[2], A[0][1] * v[0] + A[1][1] * v[1] + A[2][1] * v[2], A[0][2] * v[0] + A[1][2] * v[1] + A[2][2] * v[2]];
    const ay = C.liste[0], ayYuk = G.yukseklik(ay.v), ayIsik = ayYuk > 0 ? C.ayAydin * Math.min(1, ayYuk / 25) : 0;

    // Zemin, Samanyolu, ufuktaki şehir ışığı ve Ay ışığı: küçük tuvalde piksel piksel, sonra büyütülür
    const kw = 240, kh = Math.max(80, Math.round((kw * H) / W)), im = new ImageData(kw, kh);
    for (let j = 0; j < kh; j++) for (let i = 0; i < kw; i++) {
      const u = ters(K, G.stereoTers((((i + 0.5) / kw) * W - cx) / S, (cy - ((j + 0.5) / kh) * H) / S)), yk = G.yukseklik(u), k = 4 * (i + kw * j);
      const [l, b] = galaktik(ters(M, u));
      const doku = 0.55 * gurultu(l / 7 + 40, b / 4 + 40) + 0.45 * gurultu(l / 2.6 + 90, b / 1.8 + 90);
      const bant = Math.exp(-((b / 9) ** 2)) * (0.42 + 0.58 * Math.exp(-((l / 55) ** 2))) * (0.45 + 0.9 * doku);
      const sm = Math.max(0, bant) * Math.exp(-0.9 * Math.max(0, havaKutlesi(yk) - 1) * 0.25) * (1 - 0.8 * ayIsik) * 62;
      const sehir = Math.exp(-Math.max(0, yk) / 7), ayYak = ayIsik * (10 + 26 * Math.exp(-(Math.acos(Math.min(1, G.nokta(u, ay.v))) / D) / 16));
      im.data[k] = 5 + 34 * sehir + sm * 0.95 + ayYak * 0.62; im.data[k + 1] = 8 + 24 * sehir + sm * 0.98 + ayYak * 0.78; im.data[k + 2] = 20 + 22 * sehir + sm * 1.18 + ayYak * 1.15; im.data[k + 3] = 255;
    }
    const kt = document.createElement('canvas'); kt.width = kw; kt.height = kh; kt.getContext('2d')!.putImageData(im, 0, 0);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(kt, 0, 0, W, H);

    // Yıldızlar ve çok soluk takımyıldızı çizgileri
    const ek = Y.map((y) => { const u = G.carp(M, y.v), p = u[2] > 0 ? ekr(u) : null; return p && p[0] > -40 && p[0] < W + 40 && p[1] > -40 ? { x: p[0], y: p[1], h: G.yukseklik(u) } : null; });
    c.strokeStyle = '#8fb0ff'; c.globalAlpha = 0.13; c.lineWidth = 1; c.beginPath();
    for (const t of ham.takim) for (const p of ham.cizgi[t]) for (let i = 1; i < p.length; i++) { const a = ek[p[i - 1]], b = ek[p[i]]; if (a && b) { c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); } }
    c.stroke(); c.globalAlpha = 1;
    const sinir = 6.4 - 1.5 * ayIsik; titrekler = [];
    Y.forEach((y, i) => {
      const p = ek[i]; if (!p) return;
      const m = y.m + sonum(p.h); if (m > sinir) return;
      const a = Math.min(1, 0.3 + 0.27 * (sinir - m));
      if (m < 3 && p.h < 40) titrekler.push({ x: p.x, y: p.y, r: boyu(m), renk: y.renk, g: Math.min(0.5, 0.07 * havaKutlesi(p.h)), f: i * 1.7 });
      else nokta(c, p.x, p.y, boyu(m), y.renk, a);
    });

    // Gezegenler (titremez: ekranda nokta olsalar da gerçekte küçük birer disktirler) ve Ay
    c.font = '11px "JetBrains Mono Variable", ui-monospace, monospace'; c.textAlign = 'center';
    for (const g of C.liste.slice(1)) { const h = G.yukseklik(g.v), p = h > 1 ? ekr(g.v) : null; if (!p || g.kadir + sonum(h) > sinir) continue; nokta(c, p[0], p[1], Math.min(4.2, boyu(g.kadir + sonum(h))), g.renk, 1); c.fillStyle = 'rgba(200,212,240,0.7)'; c.fillText(g.ad, p[0], p[1] + 20); }
    const ap = ayYuk > 0 ? ekr(ay.v) : null;
    if (ap) {
      const r = Math.max(11, 0.26 * D * S * 2.2), k = G.nokta(ay.v, C.gunes), e = 1e-3; // görünsün diye yaklaşık iki kat büyük
      const y2 = ekr(G.birim([0, 1, 2].map((j) => ay.v[j] + e * (C.gunes[j] - k * ay.v[j])) as V3))!;
      c.save(); c.translate(ap[0], ap[1]); c.rotate(Math.atan2(y2[1] - ap[1], y2[0] - ap[0]));
      c.fillStyle = 'rgba(60,70,98,0.55)'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.fillStyle = '#f1ede0'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0); c.fill(); c.restore();
    }
    yerCiz(hedef ? ekr(hedef.v) : null, ekr, az);

    const saat = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: dilim }).format(an.ms).replace(':', '.');
    bilgi.textContent = `${kok.dataset.ad} göğü · ${an.simdi ? `şimdi, ${saat}` : `bu akşam ${saat}`}${hedef ? ` · teleskop ${hedef.ad === 'Ay' ? "Ay'a" : `hedefi: ${hedef.ad}`}${hedef.ad === 'Ay' ? ' bakıyor' : ''}` : ''}`;
    bilgi.hidden = false;
    sonGun = Date.now();
    titret(0);
  }

  /** Ufuk (temsilî tepeler) ve üç ayaktaki teleskop; tüpün doğrultusu hedefin ekrandaki yönüdür. */
  function yerCiz(hedef: [number, number] | null, ekr: (v: V3) => [number, number] | null, az: number) {
    c.fillStyle = '#04060d'; c.beginPath(); c.moveTo(-5, H + 5);
    for (let i = 0; i <= 120; i++) {
      const a = az - 85 + (170 * i) / 120, t = 0.9 + 1.1 * Math.sin(a * 0.11 + 1) * Math.sin(a * 0.047) + 0.35 * Math.sin(a * 0.31 + 2) + 0.18 * Math.sin(a * 0.83);
      const h = Math.max(0.1, t) * D, p = ekr([Math.sin(a * D) * Math.cos(h), Math.cos(a * D) * Math.cos(h), Math.sin(h)]);
      if (p) c.lineTo(p[0], p[1]);
    }
    c.lineTo(W + 5, H + 5); c.closePath(); c.fill();
    if (W < 900) return;
    const b = Math.min(150, H * 0.17), x = W * 0.905, ay = H - 46, om = ay - b * 0.95; // om: tüpün döndüğü yer
    const aci = hedef ? Math.atan2(hedef[1] - om, hedef[0] - x) : -Math.PI / 3, kenar = 'rgba(150,175,230,0.5)';
    c.lineCap = 'round'; c.lineJoin = 'round';
    const cizgi = (x1: number, y1: number, x2: number, y2: number, k: number) => { c.strokeStyle = kenar; c.lineWidth = k + 1.6; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = '#080c18'; c.lineWidth = k; c.stroke(); };
    cizgi(x, om + b * 0.36, x - b * 0.36, ay, b * 0.035); cizgi(x, om + b * 0.36, x + b * 0.36, ay, b * 0.035); cizgi(x, om + b * 0.36, x + b * 0.05, ay, b * 0.035);
    cizgi(x, om + b * 0.08, x, om + b * 0.38, b * 0.11); // tek kol ve taban
    c.save(); c.translate(x, om); c.rotate(aci);
    c.fillStyle = '#080c18'; c.strokeStyle = kenar; c.lineWidth = 1.2;
    const L = b * 0.36, R = b * 0.125; // kısa ve kalın Maksutov tüpü (127 mm açıklık, yaklaşık 36 cm boy)
    c.beginPath(); c.roundRect(-L * 0.5, -R, L, 2 * R, 3); c.fill(); c.stroke();
    c.beginPath(); c.rect(L * 0.42, -R * 1.1, L * 0.1, 2.2 * R); c.fill(); c.stroke();
    c.beginPath(); c.rect(-L * 0.5 - b * 0.07, -b * 0.022, b * 0.07, b * 0.044); c.fill(); c.stroke();
    c.beginPath(); c.rect(-L * 0.5 - b * 0.085, -b * 0.1, b * 0.045, b * 0.09); c.fill(); c.stroke(); // dik ayna ve göz merceği
    c.restore();
  }

  function titret(t: number) {
    ct.clearRect(0, 0, W, H);
    for (const y of titrekler) { const p = t ? 0.6 * Math.sin(t * 7.3 + y.f) + 0.4 * Math.sin(t * 12.7 + 2.1 * y.f) : 0; nokta(ct, y.x, y.y, y.r * (1 + 0.4 * y.g * p), y.renk, Math.max(0.15, 0.95 - y.g + y.g * p)); }
  }
  // Döngü: titreme saniyede 12 kare; gök dakikada bir. Animasyon kapalıysa ya da sekme gizliyse durur.
  function dongu() {
    clearTimeout(zaman);
    if (oldu || document.hidden) return;
    if (Date.now() - sonGun > 60e3) ciz();
    if (!animAcik()) { titret(0); zaman = window.setTimeout(dongu, 60e3); return; }
    titret(performance.now() / 1000);
    zaman = window.setTimeout(() => { kare = requestAnimationFrame(dongu); }, 80);
  }
  let boyutBek = 0;
  const boyut = () => { clearTimeout(boyutBek); boyutBek = window.setTimeout(() => { if (!oldu) ciz(); }, 150); };
  addEventListener('resize', boyut);
  document.addEventListener('visibilitychange', dongu);
  ayarDegisince(dongu);
  ayrilirkenYap(() => { clearTimeout(boyutBek); removeEventListener('resize', boyut); document.removeEventListener('visibilitychange', dongu); removeEventListener('uzayli:ayar', dongu); });
  ciz(); dongu();
}
