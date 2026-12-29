// TRANSİSTÖR SAHNELERİ, hesap (v0.81.0). Parça modelleri transistor-fizik.ts'te. Çizim yok; testli.
import { BS250, N3904, N3906, N7000, bjtYuk, mosYuk } from '../transistor-fizik.ts';
/** BÜYÜT: 9 V, hoparlör ve ona seri direnç toplam 110 Ω. Zar itilince taban akımı 0 ile 1 mA arasında gezer. */
export const BUYUT = { v: 9, r: 110, ibMax: 1e-3, ibQ: 3e-4 } as const;
/** m: zarın yeri, −1…1. PNP'de sinyal yukarı gidince akım azalır. */
export function tabanAkimi(m: number, pnp = false) { const x = Math.max(-1, Math.min(1, pnp ? -m : m)), { ibQ, ibMax } = BUYUT; return x < 0 ? ibQ * (1 + x) : ibQ + (ibMax - ibQ) * x; }
export function buyut(ib: number, pnp = false) { const n = bjtYuk(pnp ? N3906 : N3904, ib, BUYUT.v, BUYUT.r); return { ic: Math.max(0, n.ic), vce: n.vce, kirpik: n.vce < 0.3, kat: ib > 1e-7 ? n.ic / ib : 0 }; }
/** Yayıcıdan çıkan bir elektronun tabanda kalma olasılığı: IB/(IB + IC) */
export const kalmaOlasiligi = (ib: number, ic: number) => (ib + ic > 0 ? ib / (ib + ic) : 0);
/** KAPI: 9 V, 100 Ω'luk pervane motoru. vg: kapının eksi uca göre gerilimi. P kanalda kaynak artı uçta. */
export const KAPI = { v: 9, r: 100 } as const;
export function kapi(vg: number, p = false) { const vgs = Math.max(0, p ? KAPI.v - vg : vg); return { vgs, ...mosYukSade(vgs, p) }; }
function mosYukSade(vgs: number, p: boolean) { const n = mosYuk(p ? BS250 : N7000, vgs, KAPI.v, KAPI.r); return { id: n.id, vds: n.vds }; }
/** Tabanı bırakılan NPN: dokunulurken 1 mA, bırakılınca 0 */
export const npnAnahtar = (dokunuyor: boolean) => (dokunuyor ? bjtYuk(N3904, 1e-3, KAPI.v, KAPI.r).ic : 0);
