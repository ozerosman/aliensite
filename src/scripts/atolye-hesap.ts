// ATÖLYE'nin saf hesapları (v0.37): seri haberleşme (UART) ve liste kartlarındaki dalların akımı. Testler: tests/atolye.test.ts.

/**
 * Metni UART 8N1 çerçevelerine çevirir: başlangıç biti 0, sekiz veri biti (en düşük ağırlıklı önce), bitiş biti 1.
 * Hat boşta 1'de durur; sona `bos` tane boş bit eklenir.
 */
export function uartBitleri(metin: string, bos = 24): number[] {
  const b: number[] = [];
  for (const bayt of new TextEncoder().encode(metin)) {
    b.push(0);
    for (let i = 0; i < 8; i++) b.push((bayt >> i) & 1);
    b.push(1);
  }
  for (let i = 0; i < bos; i++) b.push(1);
  return b;
}

/** Alıcının işi: 1'den 0'a düşünce çerçeve başlar, on bit sonra bayt hazırdır. Yarım kalan çerçeve okunmaz. */
export function uartCoz(bitler: number[]): string {
  const baytlar: number[] = [];
  for (let i = 0; i + 9 < bitler.length; ) {
    if (bitler[i] === 1) { i++; continue; }
    let v = 0;
    for (let k = 0; k < 8; k++) v |= bitler[i + 1 + k] << k;
    baytlar.push(v);
    i += 10;
  }
  // stream: Türkçe harfler iki bayt; ikinci bayt gelmeden harf yazılmaz
  return new TextDecoder().decode(new Uint8Array(baytlar), { stream: true });
}

/** Kartlardaki dallar: 5 V, 220 Ω seri direnç ve parçanın kendisi. */
export const DAL = { V: 5, Rs: 220, R: 330, Vf: 2, C: 4.7e-6, L: 0.22, RL: 0, VceSat: 0.2 };
export type DalTuru = 'direnc' | 'led' | 'kondansator' | 'bobin' | 'transistor';
/** Zaman sabiti (sn): kondansatörde R·C, bobinde L/R; ikisi de yaklaşık 1 ms. Ötekilerde 0. */
export const dalTau = (t: DalTuru) => (t === 'kondansator' ? DAL.Rs * DAL.C : t === 'bobin' ? DAL.L / (DAL.Rs + DAL.RL) : 0);

/**
 * Bir adım. `d`: kondansatörde gerilim (V), bobinde akım (A); ötekilerde kullanılmaz.
 * Anahtar kapalıyken dal 5 V'a, açıkken toprağa bağlı: kondansatör geri boşalır, bobinin akımı sönümlenir.
 */
export function dalAdim(t: DalTuru, d: number, bagli: boolean, dt: number): { d: number; i: number } {
  const V = bagli ? DAL.V : 0;
  const e = dalTau(t) ? Math.exp(-dt / dalTau(t)) : 0;
  if (t === 'kondansator') { const v = V + (d - V) * e; return { d: v, i: (V - v) / DAL.Rs }; }
  if (t === 'bobin') { const son = V / (DAL.Rs + DAL.RL); const i = son + (d - son) * e; return { d: i, i }; }
  if (t === 'led') return { d, i: Math.max(0, V - DAL.Vf) / DAL.Rs };
  if (t === 'transistor') return { d, i: Math.max(0, V - DAL.VceSat) / DAL.Rs };
  return { d, i: V / (DAL.Rs + DAL.R) };
}
