// Elektrostatik sahnelerinin adları, formülleri ve hazır uzaklıkları (r, yarı uzunluk ya da yarıçap cinsinden).
import type { Konu } from './emt';
export interface KonuBilgi { baslik: string; formul: string[]; boyAd: string; parcaAd: string; yerler: { ad: string; r: number }[]; bas: number; /** Başlangıçtaki parça sayısı */ N: number; kamera: [number, number, number] }
export const KONULAR: Record<Konu, KonuBilgi> = {
  cizgi: {
    baslik: 'SONLU ÇİZGİ YÜKÜ', boyAd: 'a', parcaAd: 'çubuk parçası', bas: 0.9, N: 16, kamera: [1.6, -8.6, 2.6],
    formul: ['E(r) = \\dfrac{kQ}{r\\sqrt{r^2 + a^2}}\\quad (x = 0)', 'dE = \\dfrac{k\\,dq}{d^2}'],
    yerler: [{ ad: 'Çok yakın', r: 0.05 }, { ad: 'r = a', r: 1 }, { ad: 'Çok uzak', r: 12 }],
  },
  disk: {
    baslik: 'YÜKLÜ DİSK', boyAd: 'R', parcaAd: 'halka', bas: 0.9, N: 16, kamera: [2.2, -8.2, 3.8],
    formul: ['E(r) = \\dfrac{\\sigma}{2\\varepsilon_0}\\left(1 - \\dfrac{r}{\\sqrt{r^2 + R^2}}\\right)', 'dE = \\dfrac{k\\,dq\\; r}{(s^2 + r^2)^{3/2}}'],
    yerler: [{ ad: 'Çok yakın', r: 0.04 }, { ad: 'r = R', r: 1 }, { ad: 'Çok uzak', r: 12 }],
  },
  kure: {
    baslik: 'DOLU YÜKLÜ KÜRE', boyAd: 'R', parcaAd: 'dilim', bas: 1.6, N: 30, kamera: [2.0, -8.4, 3.0],
    formul: ['E(r) = \\dfrac{kQ\\,r}{R^3}\\quad (r < R)', 'E(r) = \\dfrac{kQ}{r^2}\\quad (r > R)'],
    yerler: [{ ad: 'Merkeze yakın', r: 0.05 }, { ad: 'Yarı yolda', r: 0.5 }, { ad: 'Yüzey', r: 1 }, { ad: 'Çok uzak', r: 12 }],
  },
};
