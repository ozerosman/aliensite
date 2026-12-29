// BREADBOARD GEOMETRİSİ VE İÇ BAĞLANTILAR (v0.38.0). Yarım boy: 30 sütun, a–e / f–j, dört güç rayı.
// Bir delik "7a", "13e" gibi yazılır; güç rayı delikleri "19T-" (üst eksi), "3B+" (alt artı).

export const KOLON = 30;
/** 3B masada seçilen tahta: yarım (30 sütun), tam (63), iki tam tahta alt alta. İkinci tahtanın sütunları 101'den başlar: "112a" = 2. tahta, 12a. */
export type Boy = 'yarim' | 'tam' | 'cift';
export const TAM = 63, IKINCI = 100;
export const boyKolon = (b?: Boy) => (b === 'tam' || b === 'cift' ? TAM : KOLON);
/** Rayda 5'erli gruplar, her 6. sütunda boşluk; tam tahtada 10 grup (50 delik). */
const rayda = (c: number) => (c - 1) % 6 !== 5 && c < 60;
export const SIRALAR = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'] as const;
export const RAYLAR = ['T+', 'T-', 'B+', 'B-'] as const;
/** Rayda 25 delik: 5'erli gruplar, her 6. sütunda boşluk. */
export const RAY_KOLONLARI: number[] = Array.from({ length: 29 }, (_, i) => i + 1).filter((c) => (c - 1) % 6 !== 5);

// ---- çizim ölçüleri (SVG birimi; 1 delik aralığı = P). Tahta sol-üst köşesi (BX, Y0).
export const P = 22;
export const X1 = 348;
export const Y0 = 130;
export const BX = X1 - 48;
export const BW = 29 * P + 96;
export const BH = 22.2 * P;
/** Satırların tahta üstündeki yeri (delik aralığı biriminde). */
export const SATIR_U: Record<string, number> = { a: 5, b: 6, c: 7, d: 8, e: 9, f: 12, g: 13, h: 14, i: 15, j: 16, 'T+': 1.6, 'T-': 2.6, 'B+': 19.4, 'B-': 20.4 };
export const OLUK_U = 10.5;

export interface Delik { c: number; k: string }

export function ayir(d: string): Delik | null {
  const m = /^(\d{1,3})([a-j]|[TB][+-])$/.exec(d);
  if (!m) return null;
  const c = Number(m[1]), k = m[2], y = c > IKINCI ? c - IKINCI : c;
  if (y < 1 || y > TAM) return null;
  if (k.length === 2 && !rayda(y)) return null;
  return { c, k };
}
/** Delik var mı ve seçili boydaki tahtada mı (boy verilmezse yarım tahta) */
export function gecerli(d: string, boy?: Boy): boolean { const a = ayir(d); return !!a && (a.c > IKINCI ? boy === 'cift' : a.c <= boyKolon(boy)); }
export const rayMi = (d: string) => /[TB][+-]$/.test(d);

export function xy(d: string): [number, number] {
  const h = ayir(d)!;
  return [X1 + (h.c - 1) * P, Y0 + SATIR_U[h.k] * P];
}
export const kolonX = (c: number) => X1 + (c - 1) * P;
export const satirY = (k: string) => Y0 + SATIR_U[k] * P;

/** Delik, hangi iletken şeride bağlı: sütunda a–e bir şerit, f–j başka bir şerit; rayda bütün satır tek şerit. */
export function seritId(d: string): string {
  const h = ayir(d)!;
  if (h.k.length === 2) return `r${h.c > IKINCI ? '2' : ''}${h.k}`;
  return (h.k <= 'e' ? 'u' : 'l') + h.c;
}

/** Aynı şeritteki bütün delikler. */
export function seritDelikleri(d: string, boy?: Boy): string[] {
  const h = ayir(d)!;
  if (h.k.length === 2) { const t = h.c > IKINCI ? IKINCI : 0; return Array.from({ length: boyKolon(boy) }, (_, i) => i + 1).filter(rayda).map((c) => `${c + t}${h.k}`); }
  const rows = h.k <= 'e' ? SIRALAR.slice(0, 5) : SIRALAR.slice(5);
  return rows.map((r) => `${h.c}${r}`);
}

export function tumDelikler(boy?: Boy): string[] {
  const o: string[] = [], n = boyKolon(boy);
  for (const t of boy === 'cift' ? [0, IKINCI] : [0]) {
    for (const k of SIRALAR) for (let c = 1; c <= n; c++) o.push(`${c + t}${k}`);
    for (const k of RAYLAR) for (let c = 1; c <= n; c++) if (rayda(c)) o.push(`${c + t}${k}`);
  }
  return o;
}

/** İşaretçi konumuna (SVG birimi) en yakın delik; en çok yarım aralık uzaklıkta. */
export function enYakinDelik(x: number, y: number, esik = 0.6 * P): string | null {
  const c = Math.round((x - X1) / P) + 1;
  let best: string | null = null, bd = Infinity;
  for (const cc of [c - 1, c, c + 1]) {
    if (cc < 1 || cc > KOLON) continue;
    for (const k of [...SIRALAR, ...RAYLAR]) {
      const d = `${cc}${k}`;
      if (!gecerli(d)) continue;
      const [px, py] = xy(d);
      const u = Math.hypot(px - x, py - y);
      if (u < bd) { bd = u; best = d; }
    }
  }
  return bd <= esik ? best : null;
}
