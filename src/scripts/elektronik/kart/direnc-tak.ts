// DOĞRU DİRENCİ TAK (saf hesap): 12 V, kırmızı LED (1,9 V), seri direnç. LED sınırı ve yanma süresi temsilî: 5 mm LED'ler sürekli 20 mA civarı içindir.
import { akim, LAMBA } from './lamba.ts';
export const SECENEK = [1e6, 100, 1e4, 1e3];
export const LED_SINIR = 0.04;
/** LED kaç saniyede yanar? Sınırın altında hiç. */
export const yanmaSuresi = (I: number) => (I <= LED_SINIR ? Infinity : 0.9 * (LED_SINIR / I) ** 2 + 0.7);
export type Sonuc = 'yandi' | 'iyi' | 'los' | 'sonuk';
export function sonuc(R: number): Sonuc { const I = akim(LAMBA.V0, R); return I > LED_SINIR ? 'yandi' : I > 4e-3 ? 'iyi' : I > 1e-4 ? 'los' : 'sonuk'; }
export const guc = (R: number) => akim(LAMBA.V0, R) ** 2 * R;
