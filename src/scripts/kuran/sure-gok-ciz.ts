// SURE GÖKYÜZÜ ÇİZİCİSİ (v0.40): bir surenin andığı gök cisminin Mekke'den görünüşü. Canvas 2B, saf çizim; sayfaya bağlanmaz.
//
// Neyi çiziyor (hepsi hesaplanır):
//  - Konumlar astro.ts'den: Güneş, Ay (Meeus), yıldızlar (BSC5, presesyonlu). Kırılma (Bennett) ufka yakın cisimleri biraz yükseltir.
//  - Gökyüzü rengi: her piksel için (yükseklik, azimut) bulunur; Güneş'in ufuk yüksekliğine göre zenit/ufuk renkleri
//    ara değerlenir; Güneş yönünde alacakaranlık ışıması, karşı yönde Dünya'nın gölgesi ve "Venüs kuşağı" eklenir.
//  - Yıldızlar: gökyüzü karardıkça önce parlak olanlar görünür (sınır kadir, Güneş yüksekliğine bağlı); ufka yakın sönümlenir.
//  - Ufuk: iki katmanlı siluet; gerçek Mekke ufku DEĞİL, örnek bir ufuk. Üstüne düşen renk gökyüzünden gelir.
//  - Güneş ve Ay gerçek çaplarının CAP_BUYUTME katı çizilir (yoksa nokta kalırlar); sayfadaki not bunu söyler.
// Hiçbir yerde insan figürü yok; yalnız gök cisimleri, ufuk ve çizgiler.
import {
  DER, MEKKE, ekliptikten, egiklik, gokDurumu, julyenGun, mod360, sicaklikRengi, ufukKonumu, yildizUfuk, yuzyil, jdTT,
  type GokDurumu,
} from './astro.ts';
import yildizlar from '../../data/kuran/yildizlar.json' with { type: 'json' };

export const CAP_BUYUTME = 4;
type RGB = [number, number, number];
type Yildiz = [number, number, number, number | null, string | null];
const YILDIZLAR = yildizlar as unknown as Yildiz[];

/** Örnek bir günün yerel güneş saatinden evrensel zamanda Jülyen gün (Mekke'nin boylamı: 39,83° D = 2 sa 39 dk). */
export const jdYerel = (gun: [number, number, number], saat: number) =>
  julyenGun(gun[0], gun[1], gun[2], 'jul') + (saat - MEKKE.boylam / 15) / 24;

export type Iz =
  | { tur: 'gunesYolu'; gunler: [number, number, number][] }
  | { tur: 'ayDizisi'; ilk: [number, number, number]; sayi: number; saat: number }
  | { tur: 'ekliptik' }
  | { tur: 'yildizIzi'; yariSaat: number; esik: number };

export interface Durum {
  jd: number;
  /** Aynı günün gün başı (0 sa yerel) değil, yalnız iz çizimlerinin "bugün" için kullandığı örnek gün. */
  gun: [number, number, number];
  az0: number;
  al0: number;
  /** Yatay yarı görüş açısı (derece). */
  fov: number;
  goster: { gunes: boolean; ay: boolean; yildiz: boolean };
  /** Etiketle işaretlenecek cisim. */
  vurgu: 'gunes' | 'ay' | 'yildiz' | null;
  izler: Iz[];
}

const kisit = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const duzgun = (x: number) => {
  const t = kisit(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const karis = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (c: number[], alfa = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alfa})`;

/** Bennett kırılması (derece): ufka yakın cisimler yüksekte görünür. Ufkun çok altında 0. */
export function kirilma(h: number): number {
  const f = (x: number) => 1 / Math.tan((x + 7.31 / (x + 4.4)) * DER) / 60;
  if (h >= -1) return f(h);
  return f(-1) * kisit((h + 3) / 2, 0, 1);
}
const gorunen = (h: number) => h + kirilma(h);

// ---------------------------------------------------------------------------------------------------------------
// Gökyüzü rengi

interface Anahtar { h: number; zenit: RGB; ufuk: RGB }
const ANAHTAR: Anahtar[] = [
  { h: -20, zenit: [5, 7, 16], ufuk: [13, 17, 32] },
  { h: -15, zenit: [7, 10, 26], ufuk: [28, 29, 60] },
  { h: -12, zenit: [11, 17, 44], ufuk: [52, 50, 88] },
  { h: -8, zenit: [20, 34, 78], ufuk: [98, 84, 120] },
  { h: -4, zenit: [34, 60, 116], ufuk: [172, 128, 136] },
  { h: -1, zenit: [52, 88, 150], ufuk: [216, 162, 142] },
  { h: 3, zenit: [64, 108, 172], ufuk: [198, 190, 190] },
  { h: 10, zenit: [70, 124, 190], ufuk: [176, 200, 222] },
  { h: 40, zenit: [62, 118, 194], ufuk: [170, 204, 232] },
];
function anahtarla(h: number): { zenit: RGB; ufuk: RGB } {
  if (h <= ANAHTAR[0].h) return ANAHTAR[0];
  for (let i = 1; i < ANAHTAR.length; i++) {
    if (h <= ANAHTAR[i].h) {
      const a = ANAHTAR[i - 1], b = ANAHTAR[i];
      const t = duzgun((h - a.h) / (b.h - a.h));
      return { zenit: karis(a.zenit, b.zenit, t), ufuk: karis(a.ufuk, b.ufuk, t) };
    }
  }
  return ANAHTAR[ANAHTAR.length - 1];
}
/** Güneş yönündeki ışımanın rengi ve şiddeti, Güneş'in yüksekliğine göre. */
function isimaOzellik(h: number): { renk: RGB; siddet: number } {
  const siddet = Math.exp(-(((h + 1) / 5.5) ** 2));
  const renk = h > 6 ? karis([255, 214, 150], [255, 240, 214], duzgun((h - 6) / 14))
    : h > 0 ? karis([255, 168, 100], [255, 214, 150], duzgun(h / 6))
    : h > -6 ? karis([240, 118, 92], [255, 168, 100], duzgun((h + 6) / 6))
    : karis([84, 48, 96], [240, 118, 92], duzgun((h + 14) / 8));
  return { renk, siddet };
}

export interface SemaOz {
  hS: number; azS: number; hA: number; azA: number; aydinlik: number;
}
const aci = (a1: number, z1: number, a2: number, z2: number) =>
  Math.acos(kisit(Math.sin(a1 * DER) * Math.sin(a2 * DER) + Math.cos(a1 * DER) * Math.cos(a2 * DER) * Math.cos((z1 - z2) * DER), -1, 1)) / DER;

/** (yükseklik, azimut) yönündeki gökyüzü rengi. Saf işlev: testlidir. */
export function gokRengi(alt: number, az: number, o: SemaOz): RGB {
  const { zenit, ufuk } = anahtarla(o.hS);
  const t = Math.pow(1 - kisit(alt, 0, 90) / 90, 1.9);
  let c: RGB = karis(zenit, ufuk, t);
  const dS = aci(alt, az, o.hS, o.azS);
  // Güneş yönündeki geniş ışıma ve (gündüz) Güneş çevresindeki hâle
  const isima = isimaOzellik(o.hS);
  const ufukYakin = Math.pow(1 - kisit(alt, 0, 60) / 60, 1.4);
  const genis = isima.siddet * Math.exp(-((dS / 42) ** 2)) * (0.15 + 0.85 * ufukYakin) * 0.78;
  c = karis(c, isima.renk, kisit(genis, 0, 0.85));
  if (o.hS > -4) {
    const hale = Math.exp(-((dS / 9) ** 2)) * kisit((o.hS + 4) / 10, 0, 1);
    c = karis(c, [255, 240, 214], kisit(hale * 0.55, 0, 0.6));
  }
  // Karşı yönde Dünya'nın gölgesi (alçakta koyu mavi-gri) ve üstünde Venüs kuşağı (pembe)
  const karsi = kisit((dS - 95) / 60, 0, 1);
  const gb = duzgun((o.hS + 9) / 5) * (1 - duzgun((o.hS + 1) / 3)); // yalnız −9° ile 0° arasında belirgin
  if (karsi > 0 && gb > 0) {
    const golge = (1 - duzgun(alt / 6)) * karsi * gb;
    c = karis(c, [40, 50, 92], kisit(golge * 0.55, 0, 0.6));
    const kusak = Math.exp(-(((alt - 9) / 5) ** 2)) * karsi * gb;
    c = karis(c, [206, 150, 170], kisit(kusak * 0.34, 0, 0.4));
  }
  // Ay ışığı: Ay çevresinde hâle, gece genel aydınlanma
  if (o.hA > -2 && o.hS < -6) {
    const dA = aci(alt, az, o.hA, o.azA);
    const yuk = Math.sin(kisit(o.hA, 0, 90) * DER);
    const gecik = kisit((-o.hS - 6) / 8, 0, 1);
    c = karis(c, [186, 196, 226], kisit(Math.exp(-((dA / 7) ** 2)) * 0.34 * o.aydinlik * gecik, 0, 0.4));
    c = karis(c, [34, 44, 82], kisit(0.2 * o.aydinlik * yuk * gecik, 0, 0.25));
  }
  return c;
}

/** Görülebilen en sönük yıldız kadiri: Güneş battıkça sönükler de açılır; Ay'ın parıltısı sınırı yükseltir. */
export function sinirKadir(hS: number, hA = -90, aydinlik = 0): number {
  const N: [number, number][] = [[0, -3], [-3, -0.5], [-5, 1], [-8, 2], [-10, 3], [-13, 4], [-16, 4.8], [-18, 5.3]];
  let k = hS >= 0 ? -3 : N[N.length - 1][1];
  for (let i = 1; i < N.length; i++) {
    if (hS >= N[i][0]) {
      const t = (hS - N[i][0]) / (N[i - 1][0] - N[i][0]);
      k = N[i][1] + (N[i - 1][1] - N[i][1]) * t;
      break;
    }
  }
  if (hA > 0) k -= 1.4 * aydinlik * Math.sin(kisit(hA, 0, 90) * DER);
  return k;
}

// ---------------------------------------------------------------------------------------------------------------
// Ufuk: örnek, gerçek olmayan iki katmanlı siluet (derece cinsinden ufuk üstü yükseklik)
export const uzakSirt = (az: number) =>
  Math.max(0.25, 1.7 + 1.1 * Math.sin(az * DER * 2.3 + 0.7) + 0.7 * Math.sin(az * DER * 5.1 + 2.0) + 0.45 * Math.abs(Math.sin(az * DER * 11 + 0.3)) + 0.25 * Math.sin(az * DER * 23 + 1.7));
export const yakinKumul = (az: number) =>
  Math.max(0.05, 0.4 + 0.3 * Math.sin(az * DER * 3 + 1.1) + 0.2 * Math.sin(az * DER * 8 + 0.4) + 0.1 * Math.sin(az * DER * 17 + 2.3));

// ---------------------------------------------------------------------------------------------------------------
// Projeksiyon: (az0, al0) merkezli stereografik; yatay yarı açı fov
export type Izdusum = (alt: number, az: number) => [number, number] | null;
function izdusumKur(az0: number, al0: number, fov: number, w: number, h: number) {
  const cx = w / 2, cy = h * 0.5;
  const K = w / 2 / (2 * Math.tan((fov * DER) / 2));
  const s0 = Math.sin(al0 * DER), c0 = Math.cos(al0 * DER);
  const ileri: Izdusum = (alt, az) => {
    const a = alt * DER, d = (az - az0) * DER;
    const cosC = s0 * Math.sin(a) + c0 * Math.cos(a) * Math.cos(d);
    if (cosC < -0.9) return null;
    const ks = 2 / (1 + cosC);
    return [cx + K * ks * Math.cos(a) * Math.sin(d), cy - K * ks * (c0 * Math.sin(a) - s0 * Math.cos(a) * Math.cos(d))];
  };
  /** Ekran noktası → (yükseklik, azimut). */
  const geri = (px: number, py: number): [number, number] => {
    const x = (px - cx) / K, y = (cy - py) / K;
    const rho = Math.hypot(x, y);
    if (rho < 1e-9) return [al0, az0];
    const c = 2 * Math.atan(rho / 2);
    const sc = Math.sin(c), cc = Math.cos(c);
    const alt = Math.asin(kisit(cc * s0 + (y * sc * c0) / rho, -1, 1)) / DER;
    const az = az0 + Math.atan2(x * sc, rho * c0 * cc - y * s0 * sc) / DER;
    return [alt, az];
  };
  const pikselDerece = (K * DER) * 1; // merkezde yaklaşık piksel/derece
  return { ileri, geri, K, pikselDerece };
}

// ---------------------------------------------------------------------------------------------------------------
export interface Bilgi {
  durum: GokDurumu;
  gunesGor: number;
  ayGor: number;
}

export interface Onbellek {
  sema?: HTMLCanvasElement;
}

/** Bir kareyi çizer ve Güneş/Ay'ın görünür yüksekliklerini döndürür. */
export function ciz(ctx: CanvasRenderingContext2D, w: number, h: number, st: Durum, ob: Onbellek): Bilgi {
  const d = gokDurumu(st.jd, MEKKE);
  const hS = d.gunes.yukseklik;
  const oz: SemaOz = { hS, azS: d.gunes.azimut, hA: d.ay.yukseklik, azA: d.ay.azimut, aydinlik: d.aydinlik };
  const P = izdusumKur(st.az0, st.al0, st.fov, w, h);
  const pd = P.pikselDerece;

  // 1) Gökyüzü: düşük çözünürlüklü piksel dizisi, ölçeklenerek çizilir; küçük bir ayrık gürültü bantlaşmayı önler
  const hucre = 4;
  const lw = Math.ceil(w / hucre) + 1, lh = Math.ceil(h / hucre) + 1;
  if (!ob.sema) ob.sema = document.createElement('canvas');
  if (ob.sema.width !== lw || ob.sema.height !== lh) { ob.sema.width = lw; ob.sema.height = lh; }
  const sc = ob.sema.getContext('2d')!;
  const im = sc.createImageData(lw, lh);
  for (let j = 0; j < lh; j++) {
    for (let i = 0; i < lw; i++) {
      const [alt, az] = P.geri(i * hucre, j * hucre);
      const c = gokRengi(Math.max(alt, 0), az, oz);
      const g = (((i * 73856093) ^ (j * 19349663)) & 255) / 255 - 0.5;
      const o = (j * lw + i) * 4;
      im.data[o] = c[0] + g * 1.8; im.data[o + 1] = c[1] + g * 1.8; im.data[o + 2] = c[2] + g * 1.8; im.data[o + 3] = 255;
    }
  }
  sc.putImageData(im, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(ob.sema, 0, 0, lw * hucre, lh * hucre);

  // 2) Yıldızlar
  if (st.goster.yildiz) {
    const lim = sinirKadir(hS, d.ay.yukseklik, d.aydinlik);
    for (const [ra, dec, v, k] of YILDIZLAR) {
      const vis0 = kisit((lim - v) * 1.3 + 0.2, 0, 1);
      if (vis0 <= 0) continue;
      const u = yildizUfuk(ra, dec, d.t, d.yildizZamani, MEKKE.enlem);
      if (u.yukseklik < -0.5) continue;
      const p = P.ileri(gorunen(u.yukseklik), u.azimut);
      if (!p || p[0] < -8 || p[0] > w + 8 || p[1] < -8 || p[1] > h + 8) continue;
      const sonum = Math.pow(kisit(u.yukseklik / 12, 0, 1), 0.8);
      const vis = vis0 * sonum;
      if (vis <= 0.02) continue;
      const r = 0.6 + Math.max(0, 4.6 - v) * 0.42;
      const renk = k ? sicaklikRengi(k) : [255, 255, 255];
      const c = karis([255, 255, 255], renk as RGB, 0.55);
      if (v < 1.6) {
        const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 5);
        g.addColorStop(0, rgb(c, 0.32 * vis)); g.addColorStop(1, rgb(c, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r * 5, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = rgb(c, kisit(0.35 + (4.6 - v) * 0.2, 0.3, 1) * vis);
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
    }
  }

  // 3) İzler (çizgiler)
  for (const iz of st.izler) izCiz(ctx, P, st, d, iz, w);

  // 4) Güneş ve Ay
  const gunesGor = gorunen(hS);
  const ayGor = gorunen(d.ay.yukseklik);
  if (st.goster.gunes && gunesGor > -2) gunesCiz(ctx, P, d, gunesGor, pd);
  if (st.goster.ay && ayGor > -2) ayCiz(ctx, P, d, ayGor, d.ay.azimut, pd * 0.26 * CAP_BUYUTME, d.aydinlik);

  // 5) Zemin
  zeminCiz(ctx, P, st, oz, w, h);

  // 6) Etiket: cismin yanına kısa yazı
  if (st.vurgu) etiketCiz(ctx, P, st, d, w, h);
  return { durum: d, gunesGor, ayGor };
}

function gunesCiz(ctx: CanvasRenderingContext2D, P: ReturnType<typeof izdusumKur>, d: GokDurumu, alt: number, pd: number) {
  const p = P.ileri(alt, d.gunes.azimut);
  if (!p) return;
  const r = Math.max(4, 0.27 * CAP_BUYUTME * pd);
  const t = duzgun(alt / 30);
  const renk = karis(karis([255, 120, 50], [255, 200, 120], duzgun(alt / 6)), [255, 246, 228], t);
  const gr = r * (alt > 0 ? 9 : 6) * (0.7 + 0.3 * (1 - t));
  const g = ctx.createRadialGradient(p[0], p[1], r * 0.6, p[0], p[1], gr);
  g.addColorStop(0, rgb(renk, alt > 0 ? 0.55 : 0.4));
  g.addColorStop(1, rgb(renk, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], gr, 0, 6.2832); ctx.fill();
  ctx.fillStyle = rgb(renk, 1);
  ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
}

/** Ay'ın aydınlık yanı Güneş'e dönük; evre, aydınlık orandan. r piksel yarıçapı. */
function ayCiz(ctx: CanvasRenderingContext2D, P: ReturnType<typeof izdusumKur>, d: GokDurumu, alt: number, az: number, r: number, aydinlik: number, ozel?: GokDurumu) {
  const dd = ozel ?? d;
  const p = P.ileri(alt, az);
  if (!p) return;
  r = Math.max(5, r);
  const kuy = (a: number, z: number): [number, number, number] => [Math.cos(a * DER) * Math.sin(z * DER), Math.cos(a * DER) * Math.cos(z * DER), Math.sin(a * DER)];
  const m = kuy(dd.ay.yukseklik, dd.ay.azimut), s = kuy(dd.gunes.yukseklik, dd.gunes.azimut);
  const nk = m[0] * s[0] + m[1] * s[1] + m[2] * s[2];
  const t = [s[0] - nk * m[0], s[1] - nk * m[1], s[2] - nk * m[2]];
  const tb = Math.hypot(t[0], t[1], t[2]) || 1;
  const eps = 0.6 * DER;
  const m2 = [m[0] + (eps * t[0]) / tb, m[1] + (eps * t[1]) / tb, m[2] + (eps * t[2]) / tb];
  const nb = Math.hypot(m2[0], m2[1], m2[2]);
  const p2 = P.ileri(Math.asin(m2[2] / nb) / DER, Math.atan2(m2[0], m2[1]) / DER);
  if (!p2) return;
  const a = Math.atan2(p2[1] - p[1], p2[0] - p[0]);
  const cosI = 2 * aydinlik - 1;
  const g = ctx.createRadialGradient(p[0], p[1], r * 0.9, p[0], p[1], r * 3.2);
  g.addColorStop(0, `rgba(210,218,240,${0.16 * (0.3 + aydinlik)})`); g.addColorStop(1, 'rgba(210,218,240,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r * 3.2, 0, 6.2832); ctx.fill();
  ctx.save();
  ctx.translate(p[0], p[1]); ctx.rotate(a);
  // Dünya ışığı: yalnız gök karardıkça seçilir. Aydınlık gökte Ay'ın karanlık yanı gökten koyu görünemez (hava önümüzde).
  ctx.fillStyle = `rgba(110,118,146,${0.2 * kisit((-3 - dd.gunes.yukseklik) / 6, 0, 1)})`;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
  ctx.fillStyle = 'rgba(246,240,224,0.97)';
  ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
  const e = Math.max(0.0001, Math.abs(cosI)) * r;
  if (cosI >= 0) ctx.ellipse(0, 0, e, r, 0, Math.PI / 2, (3 * Math.PI) / 2, false);
  else ctx.ellipse(0, 0, e, r, 0, Math.PI / 2, -Math.PI / 2, true);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function zeminCiz(ctx: CanvasRenderingContext2D, P: ReturnType<typeof izdusumKur>, st: Durum, oz: SemaOz, w: number, h: number) {
  const lit = Math.pow(kisit((oz.hS + 5) / 14, 0, 1), 1.2);
  const ayIsik = oz.hA > 0 && oz.hS < -8 ? 0.25 * oz.aydinlik * Math.sin(kisit(oz.hA, 0, 90) * DER) : 0;
  const kum: RGB = karis([4, 5, 9], [156, 128, 94], lit);
  const yakin: RGB = karis(kum, [60, 66, 92], ayIsik);
  const ufukRengi = gokRengi(1.5, st.az0, oz);
  const uzak: RGB = karis(yakin, ufukRengi, 0.58);
  // Zemin her ekran sütunu için ayrı hesaplanır: o sütunun baktığı azimutta sırtın ekrandaki yüksekliği.
  // (Geniş görüş alanında ufuk noktalarını azimut sırasıyla birleştirmek, kameranın arkasına düşen noktalarda bozulur.)
  const sirt = (fn: (az: number) => number, renk: RGB, alt: RGB) => {
    const adim = 6, n = Math.ceil(w / adim);
    const ys: number[] = [];
    for (let i = 0; i <= n; i++) {
      const x = Math.min(w, i * adim);
      let y = h * 0.8;
      for (let k = 0; k < 4; k++) {
        const [, az] = P.geri(x, kisit(y, -2000, 2000));
        const p = P.ileri(fn(az), az);
        if (!p) break;
        y = p[1];
      }
      ys.push(kisit(y, -50, h + 50));
    }
    if (ys.every((y) => y >= h + 49)) return; // sırt kadrajın altında kalıyor
    ctx.beginPath();
    ctx.moveTo(0, ys[0]);
    for (let i = 1; i <= n; i++) ctx.lineTo(Math.min(w, i * adim), ys[i]);
    ctx.lineTo(w, h + 60); ctx.lineTo(0, h + 60); ctx.closePath();
    const g = ctx.createLinearGradient(0, Math.min(...ys), 0, h);
    g.addColorStop(0, rgb(renk)); g.addColorStop(1, rgb(alt));
    ctx.fillStyle = g; ctx.fill();
  };
  sirt(uzakSirt, uzak, karis(uzak, [0, 0, 0], 0.5));
  sirt(yakinKumul, yakin, karis(yakin, [0, 0, 0], 0.55));
}

function izCiz(ctx: CanvasRenderingContext2D, P: ReturnType<typeof izdusumKur>, st: Durum, d: GokDurumu, iz: Iz, w: number) {
  ctx.save();
  ctx.lineWidth = 1.2;
  ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
  if (iz.tur === 'gunesYolu') {
    for (const g of iz.gunler) {
      const bugun = g[0] === st.gun[0] && g[1] === st.gun[1] && g[2] === st.gun[2];
      ctx.strokeStyle = bugun ? 'rgba(255,214,150,0.85)' : 'rgba(255,214,150,0.38)';
      ctx.setLineDash(bugun ? [] : [5, 5]);
      ctx.beginPath();
      let on = false;
      for (let sa = 4; sa <= 20; sa += 1 / 12) {
        const x = gokDurumu(jdYerel(g, sa), MEKKE).gunes;
        const p = x.yukseklik > -1 ? P.ileri(gorunen(x.yukseklik), x.azimut) : null;
        if (!p) { on = false; continue; }
        if (!on) { ctx.moveTo(p[0], p[1]); on = true; } else ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();
      if (bugun) {
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,224,170,0.9)';
        for (let sa = 6; sa <= 18; sa += 1) {
          const x = gokDurumu(jdYerel(g, sa), MEKKE).gunes;
          const p = x.yukseklik > 1 ? P.ileri(gorunen(x.yukseklik), x.azimut) : null;
          if (!p) continue;
          ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, 6.2832); ctx.fill();
          ctx.fillText(String(sa).padStart(2, '0'), p[0] + 5, p[1] - 6);
        }
      }
    }
  } else if (iz.tur === 'ayDizisi') {
    ctx.strokeStyle = 'rgba(200,210,235,0.3)';
    ctx.beginPath();
    let on = false;
    const noktalar: { p: [number, number]; dd: GokDurumu; g: number; alt: number }[] = [];
    for (let i = 0; i < iz.sayi; i++) {
      const g: [number, number, number] = [iz.ilk[0], iz.ilk[1], iz.ilk[2] + i];
      const dd = gokDurumu(jdYerel(g, iz.saat), MEKKE);
      const alt = gorunen(dd.ay.yukseklik);
      const p = alt > 0 ? P.ileri(alt, dd.ay.azimut) : null;
      if (!p) { on = false; continue; }
      noktalar.push({ p, dd, g: g[2], alt });
      if (!on) { ctx.moveTo(p[0], p[1]); on = true; } else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(200,210,235,0.7)';
    for (const n of noktalar) {
      ayCiz(ctx, P, n.dd, n.alt, n.dd.ay.azimut, 7, n.dd.aydinlik, n.dd);
      ctx.fillText(String(n.g), n.p[0] - 5, n.p[1] + 21);
    }
  } else if (iz.tur === 'ekliptik') {
    ctx.strokeStyle = 'rgba(120,150,230,0.9)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    const eps = egiklik(yuzyil(jdTT(st.jd)));
    ctx.beginPath();
    let on = false;
    for (let l = 0; l < 360; l += 2) {
      const e = ekliptikten(l, 0, eps);
      const u = ufukKonumu(e.ra, e.dec, d.yildizZamani, MEKKE.enlem);
      const p = u.yukseklik > 0 ? P.ileri(u.yukseklik, u.azimut) : null;
      if (!p) { on = false; continue; }
      if (!on) { ctx.moveTo(p[0], p[1]); on = true; } else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke();
  } else if (iz.tur === 'yildizIzi') {
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    const adim = 0.25;
    for (const [ra, dec, v, k] of YILDIZLAR) {
      if (v > iz.esik) continue;
      const renk = k ? sicaklikRengi(k) : [255, 255, 255];
      ctx.strokeStyle = rgb(karis([255, 255, 255], renk as RGB, 0.5), 0.6);
      ctx.beginPath();
      let on = false;
      for (let s = -iz.yariSaat; s <= iz.yariSaat + 1e-9; s += adim) {
        const dd = gokDurumu(st.jd + s / 24, MEKKE);
        const u = yildizUfuk(ra, dec, dd.t, dd.yildizZamani, MEKKE.enlem);
        const p = u.yukseklik > 0 ? P.ileri(gorunen(u.yukseklik), u.azimut) : null;
        if (!p) { on = false; continue; }
        if (!on) { ctx.moveTo(p[0], p[1]); on = true; } else ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();
    }
    for (const [ad, renk] of [['gunes', 'rgba(255,214,150,0.8)'], ['ay', 'rgba(220,226,244,0.8)']] as const) {
      ctx.strokeStyle = renk;
      ctx.beginPath();
      let on = false;
      for (let s = -iz.yariSaat; s <= iz.yariSaat + 1e-9; s += adim) {
        const dd = gokDurumu(st.jd + s / 24, MEKKE);
        const o = ad === 'gunes' ? dd.gunes : dd.ay;
        const p = o.yukseklik > 0 ? P.ileri(gorunen(o.yukseklik), o.azimut) : null;
        if (!p) { on = false; continue; }
        if (!on) { ctx.moveTo(p[0], p[1]); on = true; } else ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** En parlak, ufkun yeterince üstündeki yıldızın indeksi (Târık sahnesinde "örnek yıldız"). */
export function ornekYildiz(d: GokDurumu, enAz = 15): number {
  let en = -1, kadir = 99;
  YILDIZLAR.forEach(([ra, dec, v], i) => {
    if (v >= kadir) return;
    const u = yildizUfuk(ra, dec, d.t, d.yildizZamani, MEKKE.enlem);
    if (u.yukseklik >= enAz) { en = i; kadir = v; }
  });
  return en;
}
let ornekIndeks = -1;
export function ornekYildizSabitle(d: GokDurumu) { ornekIndeks = ornekYildiz(d); }

function etiketCiz(ctx: CanvasRenderingContext2D, P: ReturnType<typeof izdusumKur>, st: Durum, d: GokDurumu, w: number, h: number) {
  ctx.save();
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  let ad = '', nokta: [number, number] | null = null, ofset = 0;
  if (st.vurgu === 'gunes') { ad = 'Güneş'; nokta = P.ileri(gorunen(d.gunes.yukseklik), d.gunes.azimut); ofset = 22; }
  else if (st.vurgu === 'ay') { ad = 'Ay'; nokta = P.ileri(gorunen(d.ay.yukseklik), d.ay.azimut); ofset = 22; }
  else if (st.vurgu === 'yildiz') {
    if (ornekIndeks < 0) ornekYildizSabitle(d);
    const y = YILDIZLAR[ornekIndeks];
    if (y) {
      const u = yildizUfuk(y[0], y[1], d.t, d.yildizZamani, MEKKE.enlem);
      const vis = kisit((sinirKadir(d.gunes.yukseklik) - y[2]) * 1.3 + 0.2, 0, 1);
      if (u.yukseklik > 0) { nokta = P.ileri(gorunen(u.yukseklik), u.azimut); ad = vis > 0.3 ? 'örnek yıldız' : 'örnek yıldız (gündüz görünmüyor)'; ofset = 10; }
    }
  }
  if (nokta && nokta[0] > 0 && nokta[0] < w - 40 && nokta[1] > 8 && nokta[1] < h - 8) {
    ctx.fillStyle = 'rgba(236,240,250,0.92)';
    ctx.fillText(ad, nokta[0] + ofset, nokta[1]);
  }
  ctx.restore();
}

/** Yıldız seçimini yeni bir gün/saat için sıfırlar. */
export function ornekYildizSifirla() { ornekIndeks = -1; }

export const _test = { izdusumKur, mod360 };
