// Ana sayfadaki istasyonların yörüngesi (v0.14): saf hesap, tarayıcıya bağlı değil (testi var).
// Yörünge ekranın ortasında, kara deliğin yatışıyla aynı açıda bir elips. İstasyon kartları
// kara deliğin diskinin (sığdığı elips) ve tanıtım yazısının üstüne binmez; sığmıyorsa `dar`
// döner ve kartlar sahnenin altına dizilir.

export interface YorungeAyar {
  /** Pencere genişliği ve yüksekliği (piksel). */
  g: number;
  y: number;
  kartG: number;
  kartY: number;
  /** Kameranın eğimi (derece): 80° kenardan, 0° tepeden. */
  egim: number;
  /** Kameranın ek dönüşü (derece); yörünge onunla birlikte döner. */
  ekAz: number;
  /** Tanıtım yazısının ekran ortasına göre sınırları (sol, sağ, alt); yoksa null. */
  metin?: { sol: number; sag: number; alt: number } | null;
}

export interface YorungeOlcu {
  dar: boolean;
  a: number;
  b: number;
  diskX: number;
  diskY: number;
}

const YATIS = (-7 * Math.PI) / 180; // kara deliğin yatış açısıyla aynı
const rad = (d: number) => (d * Math.PI) / 180;
const yumusak = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

export function yorungeOlcu(c: YorungeAyar): YorungeOlcu {
  const m = Math.min(c.g, c.y);
  const diskX = m * 0.48;
  const diskY = diskX * (0.22 + 0.78 * Math.abs(Math.cos(rad(c.egim))));
  const dar = c.g <= 900 || c.g / 2 - c.kartG / 2 - 8 < diskX + c.kartG / 2 + 6;
  const a = Math.min(m * (c.g < c.y ? 0.5 : 0.62), c.g / 2 - c.kartG / 2 - 10);
  const b = a * 1.15 * Math.cos(rad(c.egim));
  return { dar, a, b, diskX, diskY };
}

/** t: yörünge açısı (radyan). Dönen değer: kartın merkezinin ekran ortasına göre yeri ve "ön" ölçüsü (+1 bize yakın). */
export function istasyonKonumu(t0: number, c: YorungeAyar, o: YorungeOlcu = yorungeOlcu(c)): { x: number; y: number; on: number; soluk: number } {
  const t = t0 - rad(c.ekAz);
  const x0 = o.a * Math.cos(t);
  const y0 = o.b * Math.sin(t);
  let x = x0 * Math.cos(YATIS) - y0 * Math.sin(YATIS);
  let y = x0 * Math.sin(YATIS) + y0 * Math.cos(YATIS);
  // Disk elipsini kartın yarım boyuyla şişir; içindeyse dışarı it.
  const ex = o.diskX + c.kartG / 2 + 6;
  const ey = o.diskY + c.kartY / 2 + 6;
  const r2 = (x / ex) ** 2 + (y / ey) ** 2;
  if (r2 < 1) {
    const k = 1 / Math.sqrt(Math.max(r2, 1e-6));
    x *= k;
    y *= k;
  }
  // Tanıtım yazısının arkasından geçen kart soluklaşır (yazı okunur kalsın); sınırdan 30 px öteden başlar.
  let soluk = 1;
  if (c.metin) {
    const m = c.metin;
    const tasan = Math.min(x + c.kartG / 2 - m.sol, m.sag - (x - c.kartG / 2), m.alt - (y - c.kartY / 2) + 0, 60);
    soluk = 1 - 0.85 * yumusak((tasan + 30) / 60);
  }
  return { x, y, on: Math.sin(t), soluk };
}
