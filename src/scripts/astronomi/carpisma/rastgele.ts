// Tohumlu rastgele sayı üreteci: aynı tohum aynı diziyi verir, böylece benzetme her çalıştırmada aynı çıkar.

/** mulberry32: 32 bitlik küçük, hızlı üreteç; [0, 1) aralığında sayı verir. */
export function rastgele(tohum: number): () => number {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standart normal dağılımdan sayı (Box–Muller). */
export function normal(r: () => number): number {
  const u = Math.max(r(), 1e-12), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
