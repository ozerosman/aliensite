// KURAN DÜNYASININ GÖKYÜZÜ (v0.19): Mekke'den (21,42° K, 39,83° D) görünen gerçek gökyüzü. Canvas 2B.
//
// Neyi çiziyor (hepsi hesaplanır, rastgele yerleştirilen bir şey yok):
//  - Yıldızlar: Yale Parlak Yıldız Kataloğu (BSC5, J2000, V ≤ 4,5), presesyonla çizilen güne getirilir.
//    Özel hareket (yıldızların kendi hareketi) yok: 7. yüzyıl için en çok Arcturus ve Alfa Cen'de ~1° hata kalır.
//  - Güneş ve Ay: Meeus'un düşük hassasiyetli kuramı (astro.ts). Ay'ın aydınlık yanı Güneş'e doğru bakar
//    (büyük daire yönü), aydınlık oranı Güneş–Ay açısından gelir.
//  - Gün ışığı: Güneş'in ufuk yüksekliğine göre alacakaranlık (−18°'ye kadar). Gündüz gökyüzü okunur kalsın diye
//    karartılır ve yıldızlar gerçekte görünmeyecekleri halde silik çizilir; bunun notu sayfadaki gökyüzü şeridinde.
//  - Ay, evresi görülebilsin diye gerçek çapının AY_BUYUTME katı çizilir (gerçek çap ≈ 0,52°); şerit bunu söyler.
//  - Ufuk çizgisi, gerçek ufuk yüksekliği 0°'nin izdüşümüdür (eğri); zemin Hira'dan görünen gerçek arazidir (hira.ts, v0.43).
//    Arazi verisi gelene kadar kumul silueti durur.
//
// Zaman: varsayılan ziyaretçinin şu anı (saati Mekke'ye göre hesaplanır). `gokZamaniAyarla(jd)` ile bir olayın günü
// verilir; null verilince şimdiye döner. Harita bileşeni ile sahne aynı modülü paylaşır, olay kullanılmaz.
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { DER, MEKKE, evreAdi, gokDurumu, gunIsigi, sicaklikRengi, yildizUfuk, type GokDurumu } from './astro.ts';
import { araziCiz, bakisYukle, yonV, type Bakis } from './hira.ts';
import yildizlar from '../../data/kuran/yildizlar.json';

/** Ay'ın görünür çapı bu kat büyük çizilir. */
export const AY_BUYUTME = 3;

export interface GokOzeti {
  jd: number;
  /** true: ziyaretçinin şimdiki zamanı; false: bir olayın günü */
  simdi: boolean;
  durum: GokDurumu;
  evre: string;
  gunesYuksekligi: number;
  gundüz: boolean;
  /** Ay görüş penceresinde mi (pencere azimutu ve yüksekliğe göre) */
  ayGorunuyor: boolean;
  /** pencerenin ortası: azimut, yükseklik (derece) */
  merkez: [number, number];
}

type Dinleyici = (o: GokOzeti) => void;
const dinleyiciler = new Set<Dinleyici>();
let istenenJD: number | null = null;
let sonOzet: GokOzeti | null = null;
let yenile: (() => void) | null = null;

/** Gökyüzünü bir günün (evrensel zamanda Jülyen gün) görüntüsüne alır; null = şimdi. */
export function gokZamaniAyarla(jd: number | null) {
  istenenJD = jd;
  yenile?.();
}

/** Sahne her çizdiğinde özet gelir (aboneliği iptal eden fonksiyon döner). Abone olunca son özet hemen verilir. */
export function gokDinle(fn: Dinleyici): () => void {
  dinleyiciler.add(fn);
  if (sonOzet) fn(sonOzet);
  return () => dinleyiciler.delete(fn);
}

const jdSimdi = () => 2440587.5 + Date.now() / 86400000;

type Yildiz = [number, number, number, number | null, string | null];
const YILDIZLAR = yildizlar as unknown as Yildiz[];

/** Gökyüzü penceresinin izdüşümü: (azimut0, yükseklik0) merkezli stereografik; yatay yarı açı ≈ 80° olacak ölçek. */
function izdusum(az0: number, al0: number, w: number, h: number) {
  const cx = w / 2;
  const cy = h * 0.52;
  const yari = 2 * Math.tan((80 * DER) / 2);
  const K = Math.min(w / 2 / yari, h * 0.9);
  const s0 = Math.sin(al0 * DER);
  const c0 = Math.cos(al0 * DER);
  const f = (alt: number, az: number): [number, number, number] | null => {
    const a = alt * DER;
    const d = (az - az0) * DER;
    const cosC = s0 * Math.sin(a) + c0 * Math.cos(a) * Math.cos(d);
    if (cosC < -0.97) return null;
    const ks = 2 / (1 + cosC);
    const x = Math.cos(a) * Math.sin(d);
    const y = c0 * Math.sin(a) - s0 * Math.cos(a) * Math.cos(d);
    return [cx + K * ks * x, cy - K * ks * y, cosC];
  };
  return Object.assign(f, { K, cx, cy });
}

/** Kumul siluetinin ufuk üstü yüksekliği (derece), azimuta göre: birkaç sinüsün toplamı, 0–1,6°. */
const kumul = (az: number) =>
  0.8 + 0.35 * Math.sin(az * DER * 3 + 1.1) + 0.28 * Math.sin(az * DER * 7 + 0.4) + 0.17 * Math.sin(az * DER * 13 + 2.3);

/** Renk karışımı: a ve b [r,g,b], t 0–1. */
const karis = (a: number[], b: number[], t: number): number[] => a.map((v, i) => v + (b[i] - v) * t);
const rgb = (c: number[], alfa = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alfa})`;

export function gokKur(tuval: HTMLCanvasElement) {
  const x = tuval.getContext('2d');
  if (!x) return;
  const ctx = x;

  let cikti = false;
  let zamanlayici = 0;
  let sonCizilen = -1;
  let arazi: Bakis | null = null;
  if (tuval.dataset.arazi) void bakisYukle(tuval.dataset.arazi).then((b) => { arazi = b; if (b) ciz(); });

  function ciz(solukla = false) {
    if (cikti || document.hidden) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = tuval.clientWidth;
    const h = tuval.clientHeight;
    if (!w || !h) return;
    if (tuval.width !== Math.round(w * dpr) || tuval.height !== Math.round(h * dpr)) {
      tuval.width = Math.round(w * dpr);
      tuval.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const simdi = istenenJD === null;
    const jd = istenenJD ?? jdSimdi();
    const d = gokDurumu(jd, MEKKE);
    const gy = d.gunes.yukseklik;
    const isik = gunIsigi(gy);
    // Pencere: güneyde; Ay ufkun üstündeyse Ay'a doğru en çok 50° kayar (kayma Ay'ın yüksekliğiyle yumuşakça artar,
    // böylece Ay doğarken görüntü sıçramaz). Gökyüzünün kendisi gerçek konumlarla çizilir, yalnız pencere kayar.
    const ag = Math.max(0, Math.min(1, (d.ay.yukseklik + 2) / 10));
    const ayFark = ((d.ay.azimut - 180 + 540) % 360) - 180;
    const az0 = 180 + ag * ag * (3 - 2 * ag) * Math.max(-50, Math.min(50, ayFark));
    const al0 = 21; // ufuk ekranın altına yakın, Hira'nın önündeki vadi görünsün
    const proj = izdusum(az0, al0, w, h);

    // 1) Gökyüzü: gece zemini → alacakaranlıkta lacivert/turuncu ufuk → gündüz (karartılmış mavi)
    const gece = [7, 9, 19];
    const alacak = [34, 36, 78];
    const gunduz = [58, 92, 140];
    const gunMiktari = Math.max(0, Math.min(1, (gy + 6) / 18)); // −6° ile +12° arası gündüze geçiş
    let ust = karis(gece, alacak, isik);
    ust = karis(ust, gunduz, gunMiktari * 0.55);
    let alt = karis(gece, [24, 20, 36], isik * 0.5);
    alt = karis(alt, [160, 110, 90], Math.max(0, Math.min(1, (gy + 12) / 14)) * 0.5 * (1 - gunMiktari * 0.4));
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, rgb(ust));
    gr.addColorStop(Math.max(0.3, Math.min(1, (proj(0, az0)?.[1] ?? h) / h)), rgb(alt));
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);

    // Güneş yönünün ufuktaki parıltısı (Güneş ufka yakınken)
    const gp = proj(Math.max(gy, -25), d.gunes.azimut);
    if (gp && gy > -18 && gy < 12) {
      const sey = Math.max(0, Math.min(1, (gy + 18) / 18)) * (gy > 0 ? Math.max(0, 1 - gy / 12) : 1);
      const r = Math.max(w, h) * 0.55;
      const g2 = ctx.createRadialGradient(gp[0], gp[1], 0, gp[0], gp[1], r);
      g2.addColorStop(0, `rgba(255,170,90,${0.28 * sey})`);
      g2.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);
    }

    // 2) Yıldızlar (gündüz silik; ufka yaklaştıkça sönükleşme = atmosferde sönüm)
    const yildizGorunurluk = Math.max(0.1, 1 - isik);
    for (const [ra, dec, v, k] of YILDIZLAR) {
      const u = yildizUfuk(ra, dec, d.t, d.yildizZamani, MEKKE.enlem);
      if (u.yukseklik < 0) continue;
      const p = proj(u.yukseklik, u.azimut);
      if (!p || p[0] < -10 || p[0] > w + 10 || p[1] < -10 || p[1] > h + 10) continue;
      const parlak = Math.max(0, Math.min(1, 0.5 + (4.5 - v) * 0.2));
      const soner = Math.max(0.25, Math.min(1, u.yukseklik / 14));
      const r = 0.7 + Math.max(0, 4.5 - v) * 0.5;
      const renk = k ? sicaklikRengi(k) : [255, 255, 255];
      ctx.fillStyle = rgb(karis([255, 255, 255], renk, 0.55), parlak * soner * yildizGorunurluk);
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, 6.2832);
      ctx.fill();
    }

    // 3) Ay
    const ayP = proj(d.ay.yukseklik, d.ay.azimut);
    let ayGorunuyor = false;
    if (d.ay.yukseklik > -1 && ayP && ayP[0] > 0 && ayP[0] < w && ayP[1] > 0 && ayP[1] < h) {
      ayGorunuyor = true;
      ayciz(ctx, proj, d, ayP);
    }

    // 4) Zemin: Hira'dan görünen arazi
    if (arazi) araziCiz(ctx, arazi, w, h, { gunes: yonV(gy, d.gunes.azimut), gunesYuk: gy, ay: yonV(d.ay.yukseklik, d.ay.azimut), ayYuk: d.ay.yukseklik, ayAydin: d.aydinlik, ufuk: alt, gok: karis([13, 16, 30], karis(ust, [150, 160, 180], 0.35), Math.max(isik * 0.6, gunMiktari)) }, { jd, az0, al0, K: proj.K, cx: proj.cx, cy: proj.cy, proj });
    else {
    // Veri gelene kadar: ufkun gerçek izdüşümü (yüksekliği 0° olan noktalar, kumul yüksekliğiyle) ve altı
    ctx.beginPath();
    let ilk = true;
    let xIlk = 0;
    let xSon = 0;
    for (let da = -125; da <= 125; da += 1.5) {
      const az = az0 + da;
      const p = proj(kumul(az), az);
      if (!p) continue;
      if (ilk) {
        ctx.moveTo(p[0], p[1]);
        xIlk = p[0];
        ilk = false;
      } else ctx.lineTo(p[0], p[1]);
      xSon = p[0];
    }
    ctx.lineTo(xSon, h + 4000);
    ctx.lineTo(xIlk, h + 4000);
    ctx.closePath();
    const zemin = karis([4, 4, 8], [40, 30, 24], Math.max(0, Math.min(1, (gy + 8) / 20)));
    const zg = ctx.createLinearGradient(0, h * 0.7, 0, h);
    zg.addColorStop(0, rgb(zemin));
    zg.addColorStop(1, rgb(karis(zemin, [0, 0, 0], 0.5)));
    ctx.fillStyle = zg;
    ctx.fill();
    }

    const ozet: GokOzeti = {
      jd,
      simdi,
      durum: d,
      evre: evreAdi(d.elongasyon),
      gunesYuksekligi: gy,
      gundüz: gy > -0.833,
      ayGorunuyor,
      merkez: [az0, al0],
    };
    sonOzet = ozet;
    for (const f of dinleyiciler) f(ozet);

    tuval.style.opacity = solukla ? '0.2' : '1';
    sonCizilen = jd;
  }

  /** Ay: gerçek çapın AY_BUYUTME katı; aydınlık yan, Güneş'e giden büyük daire yönünde. */
  function ayciz(c: CanvasRenderingContext2D, proj: ReturnType<typeof izdusum>, d: GokDurumu, p: [number, number, number]) {
    const kuy = (alt: number, az: number): [number, number, number] => {
      const a = alt * DER;
      const z = az * DER;
      return [Math.cos(a) * Math.sin(z), Math.cos(a) * Math.cos(z), Math.sin(a)]; // (D, K, Yukarı)
    };
    const m = kuy(d.ay.yukseklik, d.ay.azimut);
    const s = kuy(d.gunes.yukseklik, d.gunes.azimut);
    const nokta = m[0] * s[0] + m[1] * s[1] + m[2] * s[2];
    const t = [s[0] - nokta * m[0], s[1] - nokta * m[1], s[2] - nokta * m[2]];
    const tb = Math.hypot(t[0], t[1], t[2]) || 1;
    const eps = 0.6 * DER;
    const m2 = [m[0] + (eps * t[0]) / tb, m[1] + (eps * t[1]) / tb, m[2] + (eps * t[2]) / tb];
    const nb = Math.hypot(m2[0], m2[1], m2[2]);
    const alt2 = Math.asin(m2[2] / nb) / DER;
    const az2 = Math.atan2(m2[0], m2[1]) / DER;
    const p2 = proj(alt2, az2);
    if (!p2) return;
    const aci = Math.atan2(p2[1] - p[1], p2[0] - p[0]);
    // piksel/derece: yakın bir noktadan ölçülür
    const pk = proj(d.ay.yukseklik + 1, d.ay.azimut);
    const pikselDerece = pk ? Math.hypot(pk[0] - p[0], pk[1] - p[1]) : 14;
    const r = Math.max(5, (0.26 * AY_BUYUTME) * pikselDerece);
    const cosI = 2 * d.aydinlik - 1; // faz açısının kosinüsü: 1 dolunay, −1 yeni ay

    c.save();
    c.translate(p[0], p[1]);
    c.rotate(aci);
    c.fillStyle = 'rgba(120,125,150,0.14)'; // dünya ışığı (earthshine): gölgeli yan çok soluk
    c.beginPath();
    c.arc(0, 0, r, 0, 6.2832);
    c.fill();
    c.fillStyle = 'rgba(244,238,222,0.96)';
    c.beginPath();
    c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    const a = Math.max(0.0001, Math.abs(cosI)) * r;
    if (cosI >= 0) c.ellipse(0, 0, a, r, 0, Math.PI / 2, (3 * Math.PI) / 2, false);
    else c.ellipse(0, 0, a, r, 0, Math.PI / 2, -Math.PI / 2, true);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Zaman döngüsü: göğün dönüşü çok yavaş (15°/saat); on saniyede bir yenilemek yeter.
  function zamanla() {
    window.clearTimeout(zamanlayici);
    if (cikti) return;
    if (istenenJD === null && animAcik()) zamanlayici = window.setTimeout(() => (ciz(), zamanla()), 10000);
  }

  tuval.style.transition = 'opacity 0.35s ease';
  yenile = () => {
    // olay değişince kısa bir sönme: yıl atlayan göğün sıçraması "kesme" gibi görünmesin
    if (sonCizilen > 0 && animAcik()) {
      tuval.style.opacity = '0.2';
      window.setTimeout(() => {
        ciz();
        zamanla();
      }, 220);
    } else {
      ciz();
      zamanla();
    }
  };

  const yenidenCiz = () => ciz();
  const gorunurluk = () => {
    if (!document.hidden) {
      ciz();
      zamanla();
    } else window.clearTimeout(zamanlayici);
  };
  window.addEventListener('resize', yenidenCiz);
  document.addEventListener('visibilitychange', gorunurluk);
  const ayarlaTepki = () => zamanla();
  window.addEventListener('uzayli:ayar', ayarlaTepki);

  ciz();
  zamanla();

  ayrilirkenYap(() => {
    cikti = true;
    window.clearTimeout(zamanlayici);
    window.removeEventListener('resize', yenidenCiz);
    document.removeEventListener('visibilitychange', gorunurluk);
    window.removeEventListener('uzayli:ayar', ayarlaTepki);
    if (yenile) yenile = null;
  });
}
