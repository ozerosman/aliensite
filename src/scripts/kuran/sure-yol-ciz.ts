// SURE YOL PANELİ ÇİZİMİ (v0.44): yolculuk surelerinin üstteki yol sahnesi. Saf işlevler: tuval dışında hiçbir şeye dokunmaz, testlidir.
//   Harita: kıyı çizgisi, şehirler, yollar (akan ışık ya da sabit çizgi), sıcaklık grafiği.
//   At sahnesi (Âdiyât): ağır çekim dörtnala, toz ve taşın taşa çarptığı an; adım evresi saf işlevlerden gelir.
// Veri koda gömülü değildir: sahne ayarları src/data/kuran/sure/NNN-yol.json, sıcaklıklar src/data/kuran/iklim.json.
import { DER, gokDurumu, julyenGun, gundenTarih } from './astro.ts';
import { gokRengi, type SemaOz } from './sure-gok-ciz.ts';

export type Kutu = [number, number, number, number]; // [boylam0, enlem0, boylam1, enlem1]
/** Kıyı verisinin sınırı: kamera bunun dışına çıkarsa harita kenarında düz bir çizgi görünür. */
export const VERI_SINIR: Kutu = [28, 6, 64, 42];

export interface YerV { id: string; ad: string; enlem: number; boylam: number; yaklasik?: boolean }
export interface YolV { id: string; ad: string; noktalar: string[]; ad2?: string }
export interface Istasyon {
  id: string; ad: string; enlem: number; boylam: number; yukseklik: number | null; ortalama: number[];
  rol: 'durak' | 'ornek-yayla' | 'ornek-kiyi'; not?: string;
}
export interface Kiyi { halkalar: [number, number][][] }

const kisit = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const yumusat = (t: number) => t * t * (3 - 2 * t);

// ───────────────────────── Harita matematiği ─────────────────────────

/** İstenen kutuyu içeren, piksel oranına (genişlik/yükseklik) uyan ve veri sınırı içinde kalan kutu. */
export function kameraSinirla(k: Kutu, oran: number, sinir: Kutu = VERI_SINIR): Kutu {
  const cx = (k[0] + k[2]) / 2, cy = (k[1] + k[3]) / 2;
  const cosL = Math.cos(cy * DER);
  let enSpan = Math.max(k[3] - k[1], ((k[2] - k[0]) * cosL) / oran);
  let boySpan = (enSpan * oran) / cosL;
  const enMax = sinir[3] - sinir[1], boyMax = sinir[2] - sinir[0];
  if (boySpan > boyMax) { boySpan = boyMax; enSpan = (boySpan * cosL) / oran; }
  if (enSpan > enMax) { enSpan = enMax; boySpan = (enSpan * oran) / cosL; }
  const x0 = kisit(cx - boySpan / 2, sinir[0], sinir[2] - boySpan);
  const y0 = kisit(cy - enSpan / 2, sinir[1], sinir[3] - enSpan);
  return [x0, y0, x0 + boySpan, y0 + enSpan];
}

export interface Dikdortgen { x: number; y: number; w: number; h: number }
export function izdusum(k: Kutu, r: Dikdortgen) {
  return (boylam: number, enlem: number): [number, number] => [r.x + ((boylam - k[0]) / (k[2] - k[0])) * r.w, r.y + ((k[3] - enlem) / (k[3] - k[1])) * r.h];
}

export const haversineKm = (a: [number, number], b: [number, number]) => {
  const R = 6371;
  const dLat = (b[1] - a[1]) * DER, dLon = (b[0] - a[0]) * DER;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * DER) * Math.cos(b[1] * DER) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};
/** Çok parçalı çizgi uzunluğu (km); noktalar [boylam, enlem]. */
export function yolUzunlugu(p: [number, number][]) {
  let s = 0;
  for (let i = 1; i < p.length; i++) s += haversineKm(p[i - 1], p[i]);
  return s;
}
/** Çizgi üstünde uzunluğun f oranındaki nokta ([boylam, enlem]). */
export function yoldaNokta(p: [number, number][], f: number): [number, number] {
  const top = yolUzunlugu(p);
  let kalan = kisit(f, 0, 1) * top;
  for (let i = 1; i < p.length; i++) {
    const d = haversineKm(p[i - 1], p[i]);
    if (kalan <= d || i === p.length - 1) {
      const u = d === 0 ? 0 : kisit(kalan / d, 0, 1);
      return [lerp(p[i - 1][0], p[i][0], u), lerp(p[i - 1][1], p[i][1], u)];
    }
    kalan -= d;
  }
  return p[p.length - 1];
}

/** Aralık–Şubat ve Haziran–Ağustos ortalaması (°C); ortalama: Ocak'tan Aralık'a 12 ay. */
export const mevsimOrtalamasi = (o: number[], mevsim: 'kis' | 'yaz') => (mevsim === 'kis' ? (o[11] + o[0] + o[1]) / 3 : (o[5] + o[6] + o[7]) / 3);

// ───────────────────────── Harita çizimi ─────────────────────────

export interface YolDurum {
  id: string;
  noktalar: [number, number][];
  /** 'akis': üstünde ışık akar; 'sabit': yalnız çizgi. */
  stil: 'akis' | 'sabit';
  /** 0–1 parlaklık: bu sahnede öne çıkan yol 1, geri kalan düşük. */
  parlak: number;
  renk: string;
  ad: string;
}
export interface HaritaDurum {
  kamera: Kutu;
  yerler: { id: string; ad: string; enlem: number; boylam: number; yaklasik?: boolean; vurgu?: boolean; not?: string }[];
  yollar: YolDurum[];
  /** Haritada işaretlenen sıcaklık örnek istasyonları (yolun durağı değil; ayrı işaretle çizilir). */
  ornekler: { ad: string; enlem: number; boylam: number }[];
  zaman: number;
  /** Yükseklikten boyanmış kara (28–64° D, 6–42° K); yoksa kara düz */
  kabartma?: HTMLCanvasElement | null;
  etiketler: { enlem: number; boylam: number; yazi: string }[];
  yazi?: string;
}

const KARA = '#1a2236', DENIZ = '#0a1020', KIYI = 'rgba(160,185,230,0.35)';

export function haritaCiz(c: CanvasRenderingContext2D, r: Dikdortgen, d: HaritaDurum, kiyi: Kiyi) {
  const p = izdusum(d.kamera, r);
  c.save();
  c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip();
  c.fillStyle = DENIZ; c.fillRect(r.x, r.y, r.w, r.h);
  if (d.kabartma) { // kabartma yalnız karada: kıyı çokgenleriyle kırpılır
    c.save(); c.beginPath();
    for (const halka of kiyi.halkalar) halka.forEach(([bx, by], i) => { const [x, y] = p(bx, by); i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.clip(); const [x0, y0] = p(28, 42), [x1, y1] = p(64, 6); c.imageSmoothingQuality = 'high'; c.drawImage(d.kabartma, x0, y0, x1 - x0, y1 - y0); c.restore();
  }
  c.fillStyle = d.kabartma ? 'rgba(0,0,0,0)' : KARA; c.strokeStyle = KIYI; c.lineWidth = 1;
  for (const halka of kiyi.halkalar) {
    let gorunur = false;
    for (const [bx, by] of halka) if (bx >= d.kamera[0] - 2 && bx <= d.kamera[2] + 2 && by >= d.kamera[1] - 2 && by <= d.kamera[3] + 2) { gorunur = true; break; }
    if (!gorunur) continue;
    c.beginPath();
    halka.forEach(([bx, by], i) => { const [x, y] = p(bx, by); i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.closePath(); c.fill();
    // Veri penceresinin kenarındaki düz kesitler kıyı gibi çizilmesin: yalnız kıyı parçaları çizgi alır
    c.beginPath();
    let acik = false;
    for (let i = 0; i < halka.length; i++) {
      const a = halka[i], b = halka[(i + 1) % halka.length];
      const kenar = (a[0] === VERI_SINIR[0] && b[0] === VERI_SINIR[0]) || (a[0] === VERI_SINIR[2] && b[0] === VERI_SINIR[2]) || (a[1] === VERI_SINIR[1] && b[1] === VERI_SINIR[1]) || (a[1] === VERI_SINIR[3] && b[1] === VERI_SINIR[3]);
      if (kenar) { acik = false; continue; }
      const [x1, y1] = p(a[0], a[1]), [x2, y2] = p(b[0], b[1]);
      if (!acik) { c.moveTo(x1, y1); acik = true; }
      c.lineTo(x2, y2);
    }
    c.stroke();
  }
  // Yollar
  for (const y of d.yollar) {
    const pts = y.noktalar.map(([bx, by]) => p(bx, by));
    c.lineWidth = 2; c.setLineDash([]);
    c.strokeStyle = y.renk; c.globalAlpha = 0.18 + 0.6 * y.parlak;
    c.beginPath(); pts.forEach(([x, yy], i) => (i ? c.lineTo(x, yy) : c.moveTo(x, yy))); c.stroke();
    c.globalAlpha = 1;
    if (y.stil === 'akis' && y.parlak > 0.05) {
      const n = 5;
      for (let k = 0; k < n; k++) {
        const f = (((d.zaman * 0.07 + k / n) % 1) + 1) % 1;
        const [bx, by] = yoldaNokta(y.noktalar, f);
        const [x, yy] = p(bx, by);
        const g = c.createRadialGradient(x, yy, 0, x, yy, 16);
        g.addColorStop(0, 'rgba(255,240,200,' + (0.95 * y.parlak).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,200,120,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, yy, 16, 0, 7); c.fill();
      }
    }
  }
  // Etiket çakışması: şehir etiketleri sabit; örnek istasyon etiketi dört köşeden boş olana konur
  const kutular: [number, number, number, number][] = [];
  c.font = '12px system-ui, sans-serif';
  for (const y of d.yerler) {
    const [x, yy] = p(y.boylam, y.enlem);
    const gen = c.measureText(y.ad + (y.yaklasik ? ' (yaklaşık)' : '')).width;
    kutular.push([x + 8, yy - 15, x + 8 + gen, yy - 1]);
  }
  const kesisir = (a: [number, number, number, number], b: [number, number, number, number]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  // Örnek istasyonlar (yolun durağı değil): baklava işareti, ayrı renk
  for (const o of d.ornekler) {
    const [x, y] = p(o.boylam, o.enlem);
    c.fillStyle = '#4fd1c5'; c.strokeStyle = '#06201e'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 5); c.lineTo(x - 5, y); c.closePath(); c.fill(); c.stroke();
    c.font = '11px system-ui, sans-serif';
    const gen = c.measureText(o.ad).width;
    const adaylar: [number, number, 'left' | 'right'][] = [[-8, 5, 'right'], [8, 5, 'left'], [-8, -9, 'right'], [8, -9, 'left'], [-8, 17, 'right'], [8, 17, 'left']];
    let sec = adaylar[0];
    for (const a of adaylar) {
      const x0 = a[2] === 'right' ? x + a[0] - gen : x + a[0];
      const kutu: [number, number, number, number] = [x0, y + a[1] - 7, x0 + gen, y + a[1] + 7];
      if (!kutular.some((k) => kesisir(k, kutu))) { sec = a; break; }
    }
    const x0 = sec[2] === 'right' ? x + sec[0] - gen : x + sec[0];
    kutular.push([x0, y + sec[1] - 7, x0 + gen, y + sec[1] + 7]);
    c.fillStyle = '#7fe3d9'; c.textAlign = sec[2]; c.textBaseline = 'middle';
    c.fillText(o.ad, x + sec[0], y + sec[1]);
  }
  // Yol durakları: dolu daire
  for (const y of d.yerler) {
    const [x, yy] = p(y.boylam, y.enlem);
    c.fillStyle = y.vurgu ? '#ffd27a' : '#e6ecfa'; c.strokeStyle = '#070b16'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(x, yy, y.vurgu ? 5.5 : 4, 0, 7); c.fill(); c.stroke();
    c.font = '12px system-ui, sans-serif'; c.fillStyle = '#eef2fb'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(y.ad + (y.yaklasik ? ' (yaklaşık)' : ''), x + 8, yy - 8);
  }
  for (const e of d.etiketler) {
    const [x, y] = p(e.boylam, e.enlem);
    c.font = '11px system-ui, sans-serif'; c.fillStyle = 'rgba(236,240,250,0.9)'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(e.yazi, x + 8, y + 10);
  }
  c.restore();
}

// ───────────────────────── Sıcaklık grafiği ─────────────────────────

export interface GrafikDurum {
  istasyonlar: Istasyon[];
  uyari: string;
  donem: string;
  /** 0 kış, 1 yaz: vurgulanan sütun. */
  mevsim: number;
  /** Sana'a ve Ulâ için "bulamadım" satırları. */
  bulunamayan: { ad: string; neden: string }[];
  /** Öğle Güneşi yüksekliği (derece), yer adı → [kış, yaz]; yoksa boş. */
  gunes?: Record<string, [number, number]>;
}

const KIS = '#6aa6ff', YAZ = '#ffb255';

export function grafikCiz(c: CanvasRenderingContext2D, r: Dikdortgen, d: GrafikDurum) {
  c.save();
  c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip();
  c.fillStyle = '#0b1120'; c.fillRect(r.x, r.y, r.w, r.h);
  c.strokeStyle = 'rgba(160,185,230,0.25)'; c.beginPath(); c.moveTo(r.x + 0.5, r.y); c.lineTo(r.x + 0.5, r.y + r.h); c.stroke();
  const pad = 14;
  let y = r.y + 16;
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.font = '600 12px system-ui, sans-serif'; c.fillStyle = '#eef2fb';
  c.fillText(`Ortalama sıcaklık (°C), ${d.donem} normali`, r.x + pad, y);
  // Gösterge, başlığın sağında
  const gx = r.x + r.w - pad - 190;
  c.font = '11px system-ui, sans-serif';
  c.fillStyle = KIS; c.fillRect(gx, y - 8, 10, 8); c.fillStyle = '#c9d4ee'; c.fillText('Aralık–Şubat', gx + 14, y);
  c.fillStyle = YAZ; c.fillRect(gx + 88, y - 8, 10, 8); c.fillStyle = '#c9d4ee'; c.fillText('Haz.–Ağu.', gx + 102, y);
  y += 14;
  c.fillStyle = '#ffd27a';
  for (const s of sar(c, d.uyari, r.w - 2 * pad)) { c.fillText(s, r.x + pad, y); y += 13; }
  y += 2;
  const adW = 142, barX = r.x + pad + adW, barW = r.w - 2 * pad - adW - 70;
  const olcek = (t: number) => (kisit(t, 0, 40) / 40) * barW;
  const satir = (ist: Istasyon, ek: boolean) => {
    const kis = mevsimOrtalamasi(ist.ortalama, 'kis'), yaz = mevsimOrtalamasi(ist.ortalama, 'yaz');
    const ad = (ek ? '◇ ' : '') + ist.ad;
    c.font = '12px system-ui, sans-serif'; c.fillStyle = ek ? '#7fe3d9' : '#eef2fb'; c.textAlign = 'left';
    c.fillText(ad, r.x + pad, y + 10);
    const adGen = c.measureText(ad).width;
    c.font = '9.5px system-ui, sans-serif'; c.fillStyle = '#8c98b5';
    c.fillText(ist.yukseklik !== null ? `${ist.yukseklik} m` : 'yükseklik JMA’da yok', r.x + pad + adGen + 5, y + 10);
    c.globalAlpha = 0.45 + 0.55 * (1 - d.mevsim); c.fillStyle = KIS; c.fillRect(barX, y, olcek(kis), 5);
    c.globalAlpha = 0.45 + 0.55 * d.mevsim; c.fillStyle = YAZ; c.fillRect(barX, y + 6, olcek(yaz), 5);
    c.globalAlpha = 1;
    c.font = '10.5px system-ui, sans-serif'; c.fillStyle = '#c9d4ee';
    c.fillText(`${f1(kis)} · ${f1(yaz)}`, barX + barW + 6, y + 10);
    let h = 15;
    if (ek && ist.not) {
      c.font = '10px system-ui, sans-serif'; c.fillStyle = '#8c98b5';
      for (const ln of sar(c, ist.not, r.w - 2 * pad - 10)) { c.fillText(ln, r.x + pad + 8, y + h + 7); h += 11; }
    }
    y += h + 4;
  };
  const baslik = (s: string) => { c.font = '600 10.5px system-ui, sans-serif'; c.fillStyle = '#9fb1d8'; c.textAlign = 'left'; c.fillText(s, r.x + pad, y + 10); y += 14; };
  baslik('Yolun durakları');
  for (const i of d.istasyonlar.filter((s) => s.rol === 'durak')) satir(i, false);
  for (const b of d.bulunamayan) {
    c.font = '11px system-ui, sans-serif'; c.fillStyle = '#c9d4ee'; c.textAlign = 'left';
    c.fillText(`${b.ad}: ${b.neden}`, r.x + pad, y + 10); y += 14;
  }
  baslik('Yolun üstünde değil, yükseklik ve deniz için örnekler');
  for (const i of d.istasyonlar.filter((s) => s.rol !== 'durak')) satir(i, true);
  c.restore();
}

const f1 = (x: number) => x.toFixed(1).replace('.', ',');
/** Metni verilen genişliğe sığacak satırlara böler. */
export function sar(c: CanvasRenderingContext2D, s: string, w: number): string[] {
  const k = s.split(' ');
  const out: string[] = [];
  let cur = '';
  for (const x of k) {
    const dene = cur ? cur + ' ' + x : x;
    if (c.measureText(dene).width > w && cur) { out.push(cur); cur = x; } else cur = dene;
  }
  if (cur) out.push(cur);
  return out;
}

// ───────────────────────── At sahnesi (Âdiyât) ─────────────────────────

/** Bir adım (dörtnala çevrimi) süresi: sahne zamanı, saniye; gerçek hızın yavaşlatılmış hâlidir. */
export const ADIM_SURESI = 4;
/** Her ayağın çevrimdeki başlangıç evresi: arka iz, arka öncü, ön iz, ön öncü (enine dörtnala). */
export const AYAK_EVRESI = [0.0, 0.1, 0.22, 0.32] as const;
export const AYAK_ADI = ['arka (iz)', 'arka (öncü)', 'ön (iz)', 'ön (öncü)'] as const;
const YER_SURESI = 0.3; // bir ayağın yerde kalma oranı
const ADIM_BOYU = 1.8;  // bir çevrimde gövdenin aldığı yol (gövde boyu birimiyle)
const KALCA_Y = 0.62, UST = 0.3, ALT = 0.32;
const KALCA_X = [-0.55, -0.55, 0.55, 0.55];

export interface AyakPozu { x: number; y: number; diz: [number, number]; kalca: [number, number]; temas: boolean; evre: number }
export interface AtPozu { govde: [number, number]; ayaklar: AyakPozu[]; askida: boolean }

const mod1 = (x: number) => ((x % 1) + 1) % 1;

/** Çevrim evresi (0–1) için at pozu. Birimler gövde boyu; y yukarı, yer y = 0, gövde x = 0'da. Saf işlev. */
export function atPozu(phi: number): AtPozu {
  const bob = 0.05 * Math.cos(2 * Math.PI * (phi - 0.8));
  const govde: [number, number] = [0, KALCA_Y + 0.1 + bob];
  const A = (ADIM_BOYU * YER_SURESI) / 2;
  const ayaklar: AyakPozu[] = [];
  for (let i = 0; i < 4; i++) {
    const ph = mod1(phi - AYAK_EVRESI[i]);
    const hx = KALCA_X[i], hy = govde[1] - 0.12;
    let fx: number, fy: number;
    if (ph < YER_SURESI) { fx = hx + A - (2 * A * ph) / YER_SURESI; fy = 0; }
    else {
      const s = (ph - YER_SURESI) / (1 - YER_SURESI);
      fx = hx - A + 2 * A * yumusat(s);
      fy = 0.24 * Math.sin(Math.PI * s);
    }
    const bukum = i < 2 ? -1 : 1; // arka bacakta diz geriye, ön bacakta ileriye açılır
    const diz = ikDiz([hx, hy], [fx, fy], UST, ALT, bukum);
    ayaklar.push({ x: fx, y: fy, diz, kalca: [hx, hy], temas: ph < YER_SURESI, evre: ph });
  }
  return { govde, ayaklar, askida: ayaklar.every((a) => !a.temas) };
}

function ikDiz(k: [number, number], f: [number, number], l1: number, l2: number, isaret: number): [number, number] {
  const dx = f[0] - k[0], dy = f[1] - k[1];
  let d = Math.hypot(dx, dy);
  d = kisit(d, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const a = Math.atan2(dy, dx);
  const cosB = kisit((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const b = Math.acos(cosB);
  const t = a + isaret * b;
  return [k[0] + l1 * Math.cos(t), k[1] + l1 * Math.sin(t)];
}

export interface AtDurum {
  /** Sahne zamanı (s); adım = t / ADIM_SURESI. */
  t: number;
  /** Güneşin ufuk üstü yüksekliği (derece): gökyüzü rengini belirler. */
  hS: number;
  /** 0–1: toz yoğunluğu. */
  toz: number;
  kivilcim: boolean;
  /** Ayakların yere basma sırası numaraları. */
  numara: boolean;
  /** Toz çökme: 1 = toz bulutu yerinde kalır, 0 = yerleşmiş. */
  cokme: number;
}

/** Bir çevrimdeki kıvılcım anında iki taşın buluşma noktası (gövde boyu birimiyle, yer çerçevesinde, vuran ayağa göre). */
export const TAS = { ux: 0.55, w: 1.3, g: 9, tau: 0.16 };

/** Arka öncü ayağın bastığı andan τ süre sonra taş çifti buluşur. Konumlar vuruş noktasına göre (yer çerçevesinde), ağır çekim süresi içinde. */
export function tasCifti(yas: number) {
  const { ux, w, g } = TAS;
  const tau = TAS.tau * ADIM_SURESI;
  // Sahnede yavaş çekim ekseni: g'yi de sahne zamanına ölçekle (gerçek hızın yavaşlatılması)
  const ge = g / (ADIM_SURESI * ADIM_SURESI);
  const wv = w / ADIM_SURESI;
  const uv = ux / ADIM_SURESI;
  // Buluşma noktası M = (0.35, h) vuruş noktasından; iki taş zıt yatay hızla M'ye gelir
  const mx = 0.35, my = wv * tau - 0.5 * ge * tau * tau + 0.02;
  const y0 = my - (wv * tau - 0.5 * ge * tau * tau);
  const konum = (isaret: number) => [mx - isaret * uv * tau + isaret * uv * yas, y0 + wv * yas - 0.5 * ge * yas * yas] as [number, number];
  return { a: konum(1), b: konum(-1), carpisma: yas >= tau, tau };
}

export function atCiz(c: CanvasRenderingContext2D, w: number, h: number, d: AtDurum) {
  // Gökyüzü: aynı renk işlevi, Güneş yüksekliğine göre
  const oz: SemaOz = { hS: d.hS, azS: 90, hA: -30, azA: 270, aydinlik: 0 };
  const g = c.createLinearGradient(0, 0, 0, h * 0.74);
  for (const [s, alt] of [[0, 70], [0.55, 25], [1, 2]] as [number, number][]) {
    const [r, gg, b] = gokRengi(alt, 90, oz);
    g.addColorStop(s, `rgb(${r | 0},${gg | 0},${b | 0})`);
  }
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const yer = h * 0.8;
  c.fillStyle = '#2a2420'; c.fillRect(0, yer, w, h - yer);
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, yer, w, 3);
  const s = Math.min(h * 0.42, w * 0.2);
  const xB = w * 0.42;
  const donem = d.t / ADIM_SURESI;
  const adimNo = Math.floor(donem), phi = mod1(donem);
  const poz = atPozu(phi);
  const v = ADIM_BOYU / ADIM_SURESI; // gövde hızı (birim/s)
  const px = (xg: number) => xB + xg * s;
  const py = (yg: number) => yer - yg * s;
  // Yer taşları: gövdeye göre geriye akar (zemin doku işareti, hız hissi)
  c.fillStyle = 'rgba(70,60,52,0.9)';
  for (let k = -10; k < 22; k++) {
    const gx = ((k * 0.43 - v * d.t) % 9.4 + 9.4) % 9.4 - 4.5;
    c.beginPath(); c.ellipse(px(gx), yer + 5 + ((k * 7) % 5), 5 + (k % 3), 2, 0, 0, 7); c.fill();
  }
  // Toz: ayak yere ilk bastığı yerde doğar, zeminle birlikte geriye kalır, yükselir, solar
  const olay: { ts: number; i: number }[] = [];
  for (let m = adimNo - 2; m <= adimNo; m++) for (let i = 0; i < 4; i++) olay.push({ ts: (m + AYAK_EVRESI[i]) * ADIM_SURESI, i });
  const omur = 2.6 + 3.2 * d.cokme;
  for (const o of olay) {
    const yas = d.t - o.ts;
    if (yas < 0 || yas > omur) continue;
    const ph0 = atPozuBaslangic(o.i);
    const xg = ph0.x - v * yas; // gövde çerçevesinde: zemine yapışık, geriye kayar
    const n = 7;
    for (let k = 0; k < n; k++) {
      const rnd = ((Math.sin((o.ts * 12.9898 + k * 78.233 + o.i) * 43758.5453) % 1) + 1) % 1;
      const yk = yas / omur;
      const x = xg - 0.12 * yas * (0.4 + rnd) - 0.05 * k * yk;
      const y = 0.03 + (0.12 + 0.2 * rnd) * yas * (1 - 0.5 * yk) + 0.05 * rnd;
      const r = (6 + 12 * rnd) * (0.6 + yk * 1.4);
      c.fillStyle = `rgba(205,180,140,${(0.28 * d.toz * (1 - yk) ** 1.5).toFixed(3)})`;
      c.beginPath(); c.arc(px(x), py(y), r, 0, 7); c.fill();
    }
  }
  // Taş ve kıvılcım: arka öncü ayağın (i=1) bastığı yerde
  if (d.kivilcim) {
    for (let m = adimNo - 1; m <= adimNo; m++) {
      const ts = (m + AYAK_EVRESI[1]) * ADIM_SURESI, yas = d.t - ts;
      const tc = tasCifti(yas);
      if (yas < 0 || yas > tc.tau + 0.5) continue;
      const x0 = atPozuBaslangic(1).x - v * yas; // vuruş noktası zeminde geriye kayar
      const tas = [tc.a, tc.b];
      c.fillStyle = '#b3a28c';
      if (!tc.carpisma || yas < tc.tau + 0.02) for (const t of tas) { c.beginPath(); c.arc(px(x0 + t[0]), py(t[1]), 4.5, 0, 7); c.fill(); }
      const k = yas - tc.tau;
      if (k >= 0 && k < 0.45) {
        const a = 1 - k / 0.45;
        const [mx, my] = [x0 + (tc.a[0] + tc.b[0]) / 2, (tc.a[1] + tc.b[1]) / 2];
        c.strokeStyle = `rgba(255,214,120,${a.toFixed(3)})`; c.lineWidth = 1.5;
        for (let j = 0; j < 9; j++) {
          const th = (j / 9) * 6.283 + m, L = (0.05 + 0.25 * k) * (0.6 + ((j * 37) % 7) / 10);
          c.beginPath(); c.moveTo(px(mx), py(my)); c.lineTo(px(mx + Math.cos(th) * L), py(my + Math.sin(th) * L)); c.stroke();
        }
        c.fillStyle = `rgba(255,236,170,${a.toFixed(3)})`; c.beginPath(); c.arc(px(mx), py(my), 3, 0, 7); c.fill();
      }
    }
  }
  // At silueti: gövde, boyun ve baş tek eğri; bacaklar kalçadan toynağa incelir. Uzak yandaki iki bacak biraz açık.
  const gy = poz.govde[1], P = (x: number, y: number): [number, number] => [px(x), py(gy + y)], sal = 0.03 * Math.sin(2 * Math.PI * (phi + 0.15));
  const KOYU = '#17141a', UZAK = '#2b262e';
  const bacak = (a: AyakPozu, on: boolean, renk: string) => {
    const n: [number, number][] = [a.kalca, a.diz, [a.x, a.y + 0.05]], dx = n[2][0] - n[1][0], dy = n[2][1] - n[1][1], bl = Math.hypot(dx, dy) || 1;
    // bilek: dizden toynağa giden yolun sonuna doğru; toynak havadayken geriye kıvrılır
    const kiv = a.temas ? 0 : 0.045 * Math.sin(Math.PI * Math.min(1, a.y / 0.2)), bilek: [number, number] = [n[1][0] + dx * 0.8 - (dy / bl) * -kiv, n[1][1] + dy * 0.8 + (dx / bl) * kiv];
    const y: [number, number][] = [[n[0][0], n[0][1] + 0.07], [(n[0][0] + n[1][0]) / 2, (n[0][1] + n[1][1]) / 2], n[1], [n[1][0] + dx * 0.4, n[1][1] + dy * 0.4], bilek, n[2]];
    const g = on ? [0.115, 0.075, 0.046, 0.029, 0.032, 0.03] : [0.175, 0.11, 0.05, 0.031, 0.034, 0.031];
    const sol: [number, number][] = [], sag: [number, number][] = [];
    y.forEach((q, i) => { const o = y[Math.max(0, i - 1)], e = y[Math.min(y.length - 1, i + 1)], tx = e[0] - o[0], ty = e[1] - o[1], L = Math.hypot(tx, ty) || 1; sol.push([q[0] - (ty / L) * g[i], q[1] + (tx / L) * g[i]]); sag.unshift([q[0] + (ty / L) * g[i], q[1] - (tx / L) * g[i]]); });
    const cev = [...sol, ...sag]; c.fillStyle = renk; c.beginPath();
    cev.forEach((q, i) => { const e = cev[(i + 1) % cev.length], mx = (q[0] + e[0]) / 2, my = (q[1] + e[1]) / 2; i ? c.quadraticCurveTo(px(q[0]), py(q[1]), px(mx), py(my)) : c.moveTo(px(mx), py(my)); });
    c.closePath(); c.fill();
    // toynak
    const eg = a.temas ? 0 : -0.55 * Math.min(1, a.y / 0.15); c.save(); c.translate(px(a.x), py(a.y + 0.05)); c.rotate(-eg); c.beginPath(); c.moveTo(-0.03 * s, -0.012 * s); c.lineTo(0.032 * s, -0.012 * s); c.lineTo(0.062 * s, 0.05 * s); c.lineTo(-0.04 * s, 0.05 * s); c.closePath(); c.fill(); c.restore();
  };
  c.lineCap = 'round'; c.lineJoin = 'round';
  bacak(poz.ayaklar[0], false, UZAK); bacak(poz.ayaklar[2], true, UZAK);
  // kuyruk: kıl demeti, koşunun rüzgârıyla geriye
  c.strokeStyle = KOYU;
  for (let k = 0; k < 16; k++) { const f = k / 15, sl = 0.05 * Math.sin(2 * Math.PI * phi - 1.5 * f); c.lineWidth = (0.034 - 0.016 * f) * s; c.beginPath(); c.moveTo(...P(-0.74, 0.12)); c.bezierCurveTo(...P(-0.95, 0.24 - 0.05 * f), ...P(-1.15, 0.16 - 0.16 * f + sl), ...P(-1.38 + 0.16 * f, -0.04 - 0.26 * f + 1.4 * sl)); c.stroke(); }
  const B = sal, eg = (x0: number, y0: number, x1: number, y1: number, x: number, y: number) => c.bezierCurveTo(...P(x0, y0), ...P(x1, y1), ...P(x, y));
  c.fillStyle = KOYU; c.beginPath(); c.moveTo(...P(-0.76, 0.1));
  eg(-0.7, 0.23, -0.52, 0.25, -0.38, 0.21); eg(-0.2, 0.17, 0.02, 0.14, 0.2, 0.18); eg(0.33, 0.23, 0.42, 0.25, 0.5, 0.27); // sağrı, bel, cidago
  eg(0.66, 0.4, 0.8, 0.55 + B, 0.98, 0.65 + B); // yele çizgisi
  eg(1.02, 0.68 + B, 1.07, 0.67 + B, 1.1, 0.62 + B); eg(1.2, 0.53 + B, 1.29, 0.42 + B, 1.38, 0.31 + B); eg(1.41, 0.27 + B, 1.4, 0.22 + B, 1.35, 0.21 + B); // alın, burun
  eg(1.3, 0.2 + B, 1.28, 0.24 + B, 1.23, 0.26 + B); eg(1.17, 0.28 + B, 1.12, 0.29 + B, 1.07, 0.33 + B); eg(1.0, 0.38 + B, 0.97, 0.4 + B, 0.95, 0.36 + B); // ağız, çene, gırtlak
  eg(0.87, 0.24 + B * 0.6, 0.8, 0.12, 0.74, 0.0); eg(0.72, -0.12, 0.62, -0.21, 0.46, -0.23); // göğüs
  eg(0.2, -0.27, -0.1, -0.23, -0.3, -0.15); eg(-0.42, -0.1, -0.55, -0.12, -0.68, -0.1); eg(-0.78, -0.06, -0.81, 0.02, -0.76, 0.1); c.closePath(); c.fill();
  for (const [kx, r] of [[1.0, UZAK], [1.035, KOYU]] as [number, string][]) { c.fillStyle = r; c.beginPath(); c.moveTo(...P(kx - 0.035, 0.63 + B)); eg(kx - 0.05, 0.71 + B, kx - 0.02, 0.77 + B, kx + 0.005, 0.79 + B); eg(kx + 0.04, 0.74 + B, kx + 0.045, 0.68 + B, kx + 0.03, 0.62 + B); c.fill(); } // kulaklar
  // yele: ense boyunca, geriye savrulan kıllar
  c.strokeStyle = KOYU; for (let k = 0; k < 22; k++) { const f = k / 21, x = 0.5 + 0.5 * f, y = 0.27 + 0.38 * f ** 0.92 + B * f, dal = 0.035 * Math.sin(2 * Math.PI * phi + 5 * f); c.lineWidth = 0.022 * s; c.beginPath(); c.moveTo(...P(x, y - 0.02)); c.quadraticCurveTo(...P(x - 0.08, y + 0.07 + dal), ...P(x - 0.2, y + 0.035 + 1.6 * dal)); c.stroke(); }
  bacak(poz.ayaklar[1], false, KOYU); bacak(poz.ayaklar[3], true, KOYU);
  // Ayakların yere basma numaraları
  if (d.numara) {
    c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) {
      const yas = (phi - AYAK_EVRESI[i] + 1) % 1;
      if (yas < 0.22) {
        const a = poz.ayaklar[i];
        c.fillStyle = `rgba(255,236,170,${(1 - yas / 0.22).toFixed(3)})`;
        c.fillText(String(i + 1), px(a.x), yer + 18);
      }
    }
  }
  c.font = '11px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,0.8)'; c.textAlign = 'right'; c.textBaseline = 'top';
  c.fillText('çizim at yorumuna göre', w - 12, 10);
}

/** Bir ayağın yere ilk bastığı andaki x konumu (gövde çerçevesinde, o anın pozu). */
function atPozuBaslangic(i: number) {
  return atPozu(AYAK_EVRESI[i]).ayaklar[i];
}

// ───────────────────────── Güneş yüksekliği (yolun mevsim okuması) ─────────────────────────

/** Verilen Jülyen yılın gündönümleri: Güneş'in sapmasının en küçük ve en büyük olduğu günler. */
export function gunDonumleri(yil: number): { kis: [number, number, number]; yaz: [number, number, number] } {
  const jd0 = julyenGun(yil, 1, 1, 'jul');
  let kis = 0, yaz = 0, dk = 99, dy = -99;
  for (let g = 0; g < 366; g++) {
    const dec = gokDurumu(jd0 + g, { enlem: 21.4, boylam: 39.8 }).gunes.dec;
    if (dec < dk) { dk = dec; kis = g; }
    if (dec > dy) { dy = dec; yaz = g; }
  }
  const t = (g: number): [number, number, number] => { const x = gundenTarih(jd0 + g); return [x.yil, x.ay, x.gun]; };
  return { kis: t(kis), yaz: t(yaz) };
}

/** O günün öğle Güneşi yüksekliği (derece) ve gündüz uzunluğu (saat), yerel güneş zamanıyla taranarak. */
export function gunBilgisi(enlem: number, boylam: number, gun: [number, number, number]) {
  const jd0 = julyenGun(gun[0], gun[1], gun[2], 'jul');
  let en = -90, gunduz = 0;
  for (let dk = 0; dk < 1440; dk += 5) {
    const h = gokDurumu(jd0 - 0.5 + dk / 1440 - boylam / 360, { enlem, boylam }).gunes.yukseklik;
    if (h > en) en = h;
    if (h > 0) gunduz += 5;
  }
  return { ogle: en, gunduz: gunduz / 60 };
}

/** Harita sahnesinin kamerası: mevsim kaydırıcısı (0 kış, 1 yaz) kış ve yaz kutuları arasında kayar. Saf işlev: testlidir. */
export function sahneKamerasi(s: { kamera?: Kutu; kameraYaz?: Kutu }, mevsim: number): Kutu {
  const a = s.kamera!;
  const b = s.kameraYaz;
  if (!b) return a;
  return [0, 1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * mevsim) as Kutu;
}

/** Mevsim kaydırıcısına göre iki yolun parlaklığı: kış güney (Yemen), yaz kuzey (Şam). Saf işlev. */
export function mevsimParlakligi(mevsim: number): { guney: number; kuzey: number } {
  return { guney: Math.max(0.1, 1 - mevsim), kuzey: Math.max(0.1, mevsim) };
}
