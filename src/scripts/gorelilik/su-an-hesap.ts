// "ŞU AN" HESAPLARI. Hız c = 1 biriminde ya da m/s; uzaklık ışık yılı.
export const C_MS = 299792458, ANDROMEDA_IY = 2.5e6;
/** Yanından v (m/s) ile geçen birinin "şu an"ı, D ışık yılı ötede duranınkinden kaç gün ileri: v D / c² */
export const kayma = (vMs: number, D = ANDROMEDA_IY) => (vMs / C_MS) * D * 365.25;
/** Vagonun ortasındaki lamba, peronda duran birine göre: ışığın arka ve ön duvara varışı. L: vagonun içeriden ölçülen boyu */
export function duvarlar(v: number, L = 2) { const y = (L / 2) * Math.sqrt(1 - v * v); return { yari: y, arka: y / (1 + v), on: y / (1 - v) }; }
export type Sira = 'gelecek' | 'gecmis' | 'baskasi';
/** (x, t) olayı şimdi-burada'ya göre nerede (c = 1) */
export const sira = (x: number, t: number): Sira => (t >= Math.abs(x) ? 'gelecek' : t <= -Math.abs(x) ? 'gecmis' : 'baskasi');
/** v ile giden birine göre olayın zamanı */
export const boost = (x: number, t: number, v: number) => (t - v * x) / Math.sqrt(1 - v * v);
