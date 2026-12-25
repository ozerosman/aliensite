// KİL TABLET (v0.30, Kadim Dünya: Sümer). Kil yüzeyi bir yükseklik haritasıdır; kamışın ucu bir çivi oyuğu bırakır; yüzey yatık ışıkla gölgelenir.
// DOM'a dokunmaz; tuval çizimi bileşende. Birimler: 1 piksel = 0,1 mm (ÖLCEK_MM).
//
// Çivinin biçimi iki açıdan çıkar (tam hesap, süs değil):
//   D  = basma derinliği (mm)
//   α  = kamışın öndeki yüzünün kil yüzeyiyle yaptığı açı  → kuyruk uzunluğu  L = D / tan α   (dik basarsan kısa, yatık basarsan uzun)
//   β  = kamış ucunun yarı açısı (ucun keskinliği)          → baş genişliği   W = 2 D tan β   (derin basarsan baş genişler)
// Oyuk, başta en derin ve kuyruğa doğru kama biçiminde incelir; kenarında yer değiştiren kilin hafif bir dudağı kalır.
// Gerçek kilin plastik akışı yok: oyuk + dudak yeter modeli. Işık yönü sabit (kuzeybatı), yalnız yüksekliği değişir.

export const ÖLCEK_MM = 0.1;

export interface CiviParam {
  /** Basma derinliği, mm. */
  D: number;
  /** Öndeki yüzün yüzeyle açısı, derece (10–80). */
  alfa: number;
  /** Ucun yarı açısı, derece (15–60). */
  beta: number;
}

export interface CiviOlcusu {
  /** Baş genişliği ve kuyruk uzunluğu, mm. */
  W: number;
  L: number;
}

const RAD = Math.PI / 180;

/** Köşe çivisi (10): iki çivinin kuyrukları sivri uçta birleşir; kol uzunluğu kuyruk boyunun bu kadarı, kollar arası yarı açı bu kadar derece. */
export const KOSE_KOL = 0.8;
export const KOSE_ACI = 26;

export function civiOlcusu(p: CiviParam): CiviOlcusu {
  return { W: 2 * p.D * Math.tan(p.beta * RAD), L: p.D / Math.tan(p.alfa * RAD) };
}

/** Küçük, tohumlu rastgele sayı üreteci (kil taneciği için). */
function tohumlu(t: number) {
  let s = t >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Vurus {
  /** Başın merkezi, piksel. */
  x: number;
  y: number;
  /** Kuyruğun yönü, radyan (başın merkezinden kuyruk ucuna). */
  yon: number;
  p: CiviParam;
}

export class Kil {
  readonly g: number;
  readonly y: number;
  /** Yükseklik, piksel birimi (0,1 mm): 0 = bozulmamış yüzey, negatif = oyuk. */
  readonly h: Float32Array;
  private readonly taban: Float32Array;
  readonly vuruslar: Vurus[] = [];

  constructor(g: number, y: number, tohum = 7289, tane = 0.18) {
    this.g = g;
    this.y = y;
    this.h = new Float32Array(g * y);
    this.taban = new Float32Array(g * y);
    // Kil tanesi: iki ölçekte düz değer gürültüsü (yüzey hafif pürüzlü; yatık ışıkta bile belli belirsiz)
    const r = tohumlu(tohum);
    const kaba = new Float32Array(g * y);
    for (let i = 0; i < kaba.length; i++) kaba[i] = r() - 0.5;
    for (let j = 0; j < y; j++) {
      for (let i = 0; i < g; i++) {
        const a = kaba[j * g + i];
        const b = kaba[((j + 1) % y) * g + ((i + 1) % g)];
        const c = kaba[((j + 2) % y) * g + ((i + 3) % g)];
        this.taban[j * g + i] = tane * (0.5 * a + 0.3 * b + 0.2 * c);
      }
    }
    this.temizle();
  }

  temizle() {
    this.vuruslar.length = 0;
    this.h.set(this.taban);
  }

  /** Bir çivi bas. Dönen: oyuğun sınırlayıcı kutusu (yeniden ışıklandırma için). */
  bas(v: Vurus): { x0: number; y0: number; x1: number; y1: number } {
    this.vuruslar.push(v);
    return this.uygula(v);
  }

  geriAl(): boolean {
    if (!this.vuruslar.length) return false;
    this.vuruslar.pop();
    const hepsi = this.vuruslar.slice();
    this.temizle();
    for (const v of hepsi) this.bas(v);
    return true;
  }

  private uygula(v: Vurus) {
    const { W, L } = civiOlcusu(v.p);
    const Wp = W / ÖLCEK_MM, Lp = L / ÖLCEK_MM, Dp = v.p.D / ÖLCEK_MM;
    const cx = Math.cos(v.yon), sy = Math.sin(v.yon);
    const marj = Wp * 0.8 + 4;
    const yaricap = Math.hypot(Lp, Wp / 2) + marj;
    const x0 = Math.max(0, Math.floor(v.x - yaricap)), x1 = Math.min(this.g - 1, Math.ceil(v.x + yaricap));
    const y0 = Math.max(0, Math.floor(v.y - yaricap)), y1 = Math.min(this.y - 1, Math.ceil(v.y + yaricap));
    const dudak = 0.14 * Dp;
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const dx = i - v.x, dy = j - v.y;
        const s = dx * cx + dy * sy; // kuyruk ekseni boyunca
        const t = -dx * sy + dy * cx; // eksene dik
        if (s < -marj || s > Lp + marj) continue;
        const k = s <= 0 ? 0 : s / Lp; // 0 baş, 1 kuyruk ucu
        const yarim = (Wp / 2) * (1 - Math.min(1, Math.max(0, k)));
        const at = Math.abs(t);
        const idx = j * this.g + i;
        if (s >= 0 && s <= Lp && at <= yarim && yarim > 0) {
          const derin = Dp * (1 - k) * (1 - at / yarim);
          this.h[idx] = Math.min(this.h[idx], this.taban[idx] - derin);
        } else if (s >= -1.5 && s <= Lp && yarim > 0 && at > yarim && at < yarim * 1.45 + 1.5) {
          // oyuğun kenarında yer değiştiren kil: dudak
          const f = 1 - (at - yarim) / (yarim * 0.45 + 1.5);
          const baskiK = 1 - Math.min(1, k);
          this.h[idx] = Math.max(this.h[idx], Math.min(this.h[idx] + 0, this.taban[idx] + dudak * f * baskiK));
        }
      }
    }
    return { x0, y0, x1, y1 };
  }
}

/**
 * Lambert gölgelendirme. Işık yüksekliği `yuk` (derece, 90 = tam tepeden), yönü `yon` (derece, 0 = doğudan, saat yönünün tersine; 135 = kuzeybatıdan).
 * Düz yüzeyin parlaklığı sin(yuk): tepeden bakınca yüzey de oyuk da hemen hemen aynı görünür, ışık yattıkça yamaçlar belirir.
 * out: RGBA. rgb: kilin taban rengi.
 */
const DOLAYLI = 0.36;
export function golgele(
  kil: Kil,
  yuk: number,
  yon: number,
  out: Uint8ClampedArray,
  rgb: [number, number, number] = [200, 172, 120],
  kutu?: { x0: number; y0: number; x1: number; y1: number },
  yukseklikCarpani = 1,
) {
  const { g, y, h } = kil;
  const el = yuk * RAD, az = yon * RAD;
  // Işık vektörü (yüzeyden ışığa): x doğu, y kuzey (ekranda yukarı), z yukarı. Ekran y aşağı olduğundan y bileşeni ters.
  const lx = Math.cos(el) * Math.cos(az), ly = -Math.cos(el) * Math.sin(az), lz = Math.sin(el);
  const x0 = kutu ? Math.max(1, kutu.x0) : 1, x1 = kutu ? Math.min(g - 2, kutu.x1) : g - 2;
  const y0 = kutu ? Math.max(1, kutu.y0) : 1, y1 = kutu ? Math.min(y - 2, kutu.y1) : y - 2;
  const duz = Math.sin(el);
  for (let j = y0; j <= y1; j++) {
    for (let i = x0; i <= x1; i++) {
      const dzx = ((h[j * g + i + 1] - h[j * g + i - 1]) / 2) * yukseklikCarpani;
      const dzy = ((h[(j + 1) * g + i] - h[(j - 1) * g + i]) / 2) * yukseklikCarpani;
      // yüzey normali (-dz/dx, -dz/dy, 1) / norm
      const n = Math.hypot(dzx, dzy, 1);
      const nl = (-dzx * lx - dzy * ly + lz) / n;
      // Aydınlatılmamış (gölge) yüzler 0'a kırpılır; düz yüzeyin parlaklığına bölünür ki ışık yüksekliği genel parlaklığı değiştirmesin.
      // Gölgede kalan yüz tam siyaha inmez: gökyüzünden ve komşu kilden dolaylı ışık gelir (taban 0,36). Düz yüzey yine tam 1.
      const dogrudan = Math.max(0, nl) / Math.max(0.2, duz);
      const k = DOLAYLI + (1 - DOLAYLI) * dogrudan;
      const o = (j * g + i) * 4;
      out[o] = Math.min(255, rgb[0] * k);
      out[o + 1] = Math.min(255, rgb[1] * k);
      out[o + 2] = Math.min(255, rgb[2] * k);
      out[o + 3] = 255;
    }
  }
}

/** Parlaklığın standart sapması (okunabilirlik göstergesi): tablet düz ışıkta ~0, yatık ışıkta büyük. */
export function kontrast(out: Uint8ClampedArray): number {
  let s = 0, s2 = 0;
  const n = out.length / 4;
  for (let i = 0; i < out.length; i += 4) {
    const v = out[i] / 255;
    s += v;
    s2 += v * v;
  }
  const m = s / n;
  return Math.sqrt(Math.max(0, s2 / n - m * m));
}

// ---------- Otomatik yazım: bir basamağı kile bas ----------

import { isaretDuzeni, satirDuzeni } from './altmis.ts';

export interface Konum {
  x: number;
  y: number;
  yon: number;
}

/**
 * Bir basamağın (1–59) çivilerinin başlarının yeri ve kuyruk yönü. (ox, oy): bloğun sol üstü; L, W: çivinin kuyruk uzunluğu ve baş genişliği (piksel).
 * Dik çivi: baş üstte, kuyruk aşağı (yön = 90°, ekranda aşağı). Köşe çivisi: iki çivinin kuyruğu sol uçta birleşir.
 * Dönen g ve y bloğun genişliği ve yüksekliği (piksel).
 */
export function basamakKonumlari(b: number, ox: number, oy: number, L: number, W: number, bosluk = 8): { konumlar: Konum[]; g: number; y: number } {
  const { on, satirlar } = isaretDuzeni(b);
  const konumlar: Konum[] = [];
  const aci = KOSE_ACI * RAD;
  const kol = L * KOSE_KOL;
  const onSat = satirDuzeni(on);
  const hOn = 2 * kol * Math.sin(aci) + W * 0.5 + bosluk;
  const wOn = kol * Math.cos(aci) + W * 0.5 + bosluk;
  onSat.forEach((n, r) => {
    for (let i = 0; i < n; i++) {
      const ux = ox + i * wOn; // sivri uç
      const uy = oy + r * hOn + hOn / 2;
      for (const yo of [-1, 1]) {
        const hx = ux + kol * Math.cos(aci), hy = uy + yo * kol * Math.sin(aci);
        konumlar.push({ x: hx, y: hy, yon: Math.atan2(uy - hy, ux - hx) });
      }
    }
  });
  const xOn = onSat.length ? Math.max(...onSat) * wOn + W * 0.5 : 0;
  const yOn = onSat.length * hOn;
  const bx = ox + xOn + (on > 0 && satirlar.length > 0 ? W * 0.8 : 0) + W * 0.5;
  const wBir = W + bosluk;
  const hBir = L + bosluk + 4;
  satirlar.forEach((n, r) => {
    for (let i = 0; i < n; i++) konumlar.push({ x: bx + i * wBir, y: oy + r * hBir + 2, yon: Math.PI / 2 });
  });
  const xBir = satirlar.length ? Math.max(...satirlar) * wBir : 0;
  return { konumlar, g: (on > 0 && satirlar.length > 0 ? xOn + W * 0.8 : xOn) + xBir, y: Math.max(yOn, satirlar.length * hBir) };
}
