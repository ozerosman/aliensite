// FİŞİ ÇEKİLEN RADYO: hesap. Radyo kapalı, besleme hattında yalnız ışık (LED + seri direnç) var.
// Fiş takılıyken kondansatör V0'da durur. Çekilince LED'i kondansatör besler:
//   C dV/dt = −(V − Vf)/R   ⇒   V(t) = Vf + (V0 − Vf) e^(−t/RC)
// LED'in gerilimi sabit (Vf) alındı; gerçek diyotta akım sıfıra yaklaşırken Vf de biraz düşer.
export const LAMBA = { V0: 12, Vf: 1.9, R: 10e3, C: 206e-6, Rdol: 60 } as const;

export const akim = (V: number, R: number, Vf = LAMBA.Vf) => Math.max(0, (V - Vf) / R);
/** Bir adım: takılıysa kaynağa doğru dolar, değilse LED üstünden boşalır. Üstel çözüm kullanılır, adım boyundan bağımsız. C = 0: kondansatör sökülü. */
export function adim(V: number, dt: number, takili: boolean, R: number, C: number): number {
  if (takili) return C <= 0 ? LAMBA.V0 : LAMBA.V0 + (V - LAMBA.V0) * Math.exp(-dt / (LAMBA.Rdol * C));
  if (C <= 0) return 0;
  return V <= LAMBA.Vf ? V : LAMBA.Vf + (V - LAMBA.Vf) * Math.exp(-dt / (R * C));
}
/** Işık akımla orantılı; 0-1, en parlak hâl fişli ve 1 kΩ. Göz logaritmik algılar, o yüzden sahne küçük akımları da gösterir. */
export const parlaklik = (I: number) => Math.min(1, Math.pow(I / akim(LAMBA.V0, 1e3), 0.45));
/** Işığın akımı ilk değerinin p oranına düşene kadar geçen süre. */
export const sonmeSuresi = (R: number, C: number, p = 0.01) => -R * C * Math.log(p);
/** Süper kondansatör saati ne kadar yürütür: sabit akım, V1'den V2'ye. Kaçak akım hesapta yok. */
export const yedekSuresi = (C: number, V1: number, V2: number, I: number) => (C * (V1 - V2)) / I;
