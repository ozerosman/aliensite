// Dalga optiği araçlarının hazır kurulumları (v0.29.0). Şeritteki düğmeler buradan üretilir.
export interface YarikAyar { N: number; d: number; a: number; nm: number; isik: 'tek' | 'beyaz'; foton: boolean; belli: boolean; mercek: boolean; /** foton/s */ hiz: number }
const Y: YarikAyar = { N: 2, d: 3, a: 0.6, nm: 600, isik: 'tek', foton: false, belli: false, mercek: false, hiz: 300 };
export const YARIK_KURULUM: { id: string; kisa: string; p: YarikAyar }[] = [
  { id: 'cift', kisa: 'Çift yarık', p: Y },
  { id: 'tek', kisa: 'Tek yarık', p: { ...Y, N: 1, a: 1.6 } },
  { id: 'dort', kisa: 'Dört yarık', p: { ...Y, N: 4, d: 2, mercek: true } },
  { id: 'ag', kisa: 'Kırınım ağı', p: { ...Y, N: 8, d: 1.3, a: 0.4, nm: 532, mercek: true } },
  { id: 'beyaz', kisa: 'Beyaz ışık', p: { ...Y, N: 8, d: 1.3, a: 0.4, isik: 'beyaz', mercek: true } },
  { id: 'foton', kisa: 'Tek tek foton', p: { ...Y, foton: true } },
  { id: 'belli', kisa: 'Hangi yarıktan?', p: { ...Y, foton: true, belli: true } },
];
export interface GirisimAyar { nm: number; /** tayf genişliği, nm */ dnm: number; /** kaba ayar, −1..1 (sinh ölçek) */ kaba: number; /** ince ayar, nm */ ince: number; /** ayna eğimi, mrad */ egim: number; isik: 'lazer' | 'led' | 'beyaz'; dalga: boolean }
const G: GirisimAyar = { nm: 633, dnm: 0.002, kaba: 0, ince: 0, egim: 0, isik: 'lazer', dalga: false };
export const GIRISIM_KURULUM: { id: string; kisa: string; p: GirisimAyar }[] = [
  { id: 'esit', kisa: 'Eşit kollar', p: G },
  { id: 'ceyrek', kisa: 'Çeyrek dalga', p: { ...G, ince: 158 } },
  { id: 'halka', kisa: 'Halkalar', p: { ...G, kaba: 0.98 } },
  { id: 'egik', kisa: 'Eğik ayna', p: { ...G, egim: 0.22 } },
  { id: 'led', kisa: 'LED', p: { ...G, dnm: 20, isik: 'led', egim: 0.35 } },
  { id: 'beyaz', kisa: 'Beyaz ışık', p: { ...G, nm: 550, dnm: 300, isik: 'beyaz', egim: 0.2 } },
  { id: 'dalga', kisa: 'Kütleçekim dalgası', p: { ...G, nm: 1064, dalga: true } },
];
/** Kaba ayar kaydırıcısı: sıfırın yakınında ince, uçta ±2,4 mm (sonuç µm) */
export const kabaUm = (u: number) => 0.6 * Math.sinh(9 * u);
