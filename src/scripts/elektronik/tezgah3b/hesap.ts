// ELEKTRONİK TEZGÂHI, hesap (v0.80.0): diyot-lamba halkası, LED devresi, pasif ve aktif parçanın verdiği güç. Çizim yok; testli.
import { PARCALAR, gerilimBul } from '../diyot-fizik.ts';
import { AKIM_SINIR, akimBul, cipBul, ileriGerilim } from '../led-fizik.ts';

/** 9 V pil, 1N4007 ve lamba. Lamba 80 Ω kabul (sıcak telin direnci akımla değişir, burada sabit). */
export const LAMBA_R = 80, PIL_V = 9;
export function diyotLamba(pilDuz: boolean, diyotDuz: boolean) {
  if (pilDuz !== diyotDuz) return { i: 0, vd: PIL_V, vl: 0 }; // ters yönde sızan µA'ler lambayı yakmaz
  let a = 0, b = PIL_V / LAMBA_R; for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (gerilimBul(m, PARCALAR.redresor) + m * LAMBA_R > PIL_V) b = m; else a = m; }
  return { i: a, vd: PIL_V - a * LAMBA_R, vl: a * LAMBA_R };
}

/** LED'in ortalama 60 mA üstünde bozulması bir kabul; gerçekte ısı ve süre belirler. */
export const LED_YANMA = 0.06;
export const DIRENCLER = [0, 47, 150, 330, 1000, 10000];
export function ledDevre(v: number, r: number, cip: string) {
  const c = cipBul(cip), i = akimBul(v, r, c.vf), vf = i ? ileriGerilim(c.vf, i) : 0;
  return { i, vf: i ? vf : v, vr: i * r, hal: i < 5e-5 ? 'sonuk' : i > LED_YANMA ? 'yanar' : i > AKIM_SINIR ? 'fazla' : 'yaniyor' } as const;
}
/** Direncin renk bantları: iki basamak, çarpan */
export function bantlar(ohm: number): [number, number, number] { const u = Math.floor(Math.log10(ohm)) - 1, d = Math.round(ohm / 10 ** u); return [Math.floor(d / 10), d % 10, u]; }

/** PASİF Mİ AKTİF Mİ: 3 V'luk zayıf kaynak (iç direnci 2,2 kΩ) bir lambayı (3 V, 50 mA) yakmaya çalışıyor. Araya bir parça giriyor.
 *  Transistör (β = 200) lambanın gücünü ayrı 9 V pilden alır: taban kaynağa, toplayıcı pile, yayıcı lambaya bağlı. */
export const ZAYIF = { v: 3, r: 2200, lamba: 60, tam: 0.15, beta: 200, vbe: 0.7, besleme: 9 } as const;
export type AraParca = 'tel' | 'direnc' | 'kondansator' | 'bobin' | 'diyot' | 'transistor';
export function araGuc(p: AraParca) {
  const { v, r, lamba, beta, vbe } = ZAYIF;
  if (p === 'transistor') { const ib = (v - vbe) / (r + (beta + 1) * lamba), ie = (beta + 1) * ib; return { giren: v * ib, lamba: ie * ie * lamba, i: ie }; }
  const i = p === 'kondansator' ? 0 : p === 'diyot' ? (v - 0.6) / (r + lamba) : v / (r + lamba + (p === 'direnc' ? 330 : 0));
  return { giren: v * i, lamba: i * i * lamba, i };
}
