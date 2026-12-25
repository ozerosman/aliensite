// KURAN · ŞEHİR YÜRÜYÜŞÜ · HAREKET (v0.31). Saf modül: klavye girdisinden konum, zemine yapışma, eğim sınırı, engeller.
// Yerel koordinat zemin.ts ile aynı: x doğu, y kuzey (metre). Bakış açısı yaw: kuzeyden doğuya derece.
import { DER } from '../astro.ts';
import type { Zemin } from './zemin.ts';

export interface YurumeDurumu {
  x: number;
  y: number;
  /** bakış yönü, kuzeyden doğuya derece */
  yaw: number;
  /** yukarı/aşağı bakış (derece, +yukarı) */
  pitch: number;
  /** zeminden göz yüksekliği (m) */
  goz: number;
}
export interface YurumeGirdi {
  ileri: number; // −1…1
  sag: number; // −1…1
  hiz: 'yuru' | 'kos' | 'hizli';
}
export const HIZLAR = { yuru: 2.2, kos: 7, hizli: 28 } as const;
/** En fazla tırmanılabilir eğim (yükseklik/yatay). 0,85 ≈ 40°: daha dik yamaçta kayılır, tırmanılmaz. */
export const EN_DIK = 0.85;
export const GOZ_YUKSEKLIGI = 1.6;

/** Dönmüş dikdörtgen engel (Kâbe gibi) ya da daire (kuyu gibi). Merkez, yarım boyutlar (m), yön: kuzeyden doğuya derece. */
export type Engel = { tur: 'kutu'; x: number; y: number; yariX: number; yariY: number; yon: number } | { tur: 'daire'; x: number; y: number; r: number };

/** Noktayı engelden dışarı iter; içindeyse yeni (x, y), değilse aynısı. pay: kişinin yarıçapı. */
export function engeldenCikar(x: number, y: number, e: Engel, pay = 0.45): [number, number] {
  if (e.tur === 'daire') {
    const dx = x - e.x;
    const dy = y - e.y;
    const d = Math.hypot(dx, dy);
    const lim = e.r + pay;
    if (d >= lim) return [x, y];
    if (d < 1e-9) return [e.x + lim, e.y];
    return [e.x + (dx / d) * lim, e.y + (dy / d) * lim];
  }
  // Kutunun kendi eksenlerine dön: u = yön ekseni (kuzeyden doğuya), v = ona dik.
  const c = Math.cos(e.yon * DER);
  const s = Math.sin(e.yon * DER);
  const dx = x - e.x;
  const dy = y - e.y;
  // yön ekseni birim vektörü (sin yon, cos yon); dik eksen (cos yon, −sin yon)
  const u = dx * s + dy * c;
  const v = dx * c - dy * s;
  const hx = e.yariX + pay;
  const hy = e.yariY + pay;
  if (Math.abs(u) >= hy || Math.abs(v) >= hx) return [x, y];
  // v ekseni yariX, u ekseni yariY ile sınırlı: en az iten yönden çık
  const itV = hx - Math.abs(v);
  const itU = hy - Math.abs(u);
  let nu = u;
  let nv = v;
  if (itV < itU) nv = Math.sign(v || 1) * hx;
  else nu = Math.sign(u || 1) * hy;
  return [e.x + nu * s + nv * c, e.y + nu * c - nv * s];
}

/** dt saniye ilerler: eğimden fazla dik yer tırmanılmaz (teğet boyunca kayılır), engellerden çıkarılır, kutu sınırında durur. */
export function adimla(d: YurumeDurumu, g: YurumeGirdi, dt: number, zemin: Zemin, engeller: Engel[] = []): YurumeDurumu {
  const hiz = HIZLAR[g.hiz];
  const yaw = d.yaw * DER;
  // ileri = (sin yaw, cos yaw); sağ = (cos yaw, −sin yaw)
  let vx = Math.sin(yaw) * g.ileri + Math.cos(yaw) * g.sag;
  let vy = Math.cos(yaw) * g.ileri - Math.sin(yaw) * g.sag;
  const n = Math.hypot(vx, vy);
  if (n > 1) {
    vx /= n;
    vy /= n;
  }
  let nx = d.x + vx * hiz * dt;
  let ny = d.y + vy * hiz * dt;
  if (vx || vy) {
    const yatay = Math.hypot(nx - d.x, ny - d.y);
    const dz = zemin.govde(nx, ny) - zemin.govde(d.x, d.y);
    if (yatay > 1e-9 && dz / yatay > EN_DIK) {
      // çok dik yukarı: yalnız yatay (kontur) bileşenini sürdür
      const [gx, gy] = [zemin.govde(d.x + 1, d.y) - zemin.govde(d.x - 1, d.y), zemin.govde(d.x, d.y + 1) - zemin.govde(d.x, d.y - 1)];
      const gn = Math.hypot(gx, gy) || 1;
      const ux = gx / gn;
      const uy = gy / gn;
      const dik = (nx - d.x) * ux + (ny - d.y) * uy;
      if (dik > 0) {
        nx -= ux * dik;
        ny -= uy * dik;
      }
    }
  }
  for (const e of engeller) [nx, ny] = engeldenCikar(nx, ny, e);
  const [x0, y0, x1, y1] = zemin.sinir;
  nx = Math.max(x0 + 5, Math.min(x1 - 5, nx));
  ny = Math.max(y0 + 5, Math.min(y1 - 5, ny));
  return { ...d, x: nx, y: ny };
}
