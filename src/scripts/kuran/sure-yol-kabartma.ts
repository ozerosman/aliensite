// Sure yolu haritasının kabartması: gerçek yükseklik (public/kuran/arazi/taban.png, NOAA ETOPO5) bir kez boyanır, sonra her karede görüntü olarak çizilir.
// Işık kuzeybatıdan gelir (harita geleneği, saat değil); tonlar gece paneline göre koyu.
import { demKur, demOrnekle, yukseklikRengi, type Sinir } from './arazi.ts';

export const KABARTMA_SINIR: Sinir = [28, 6, 64, 42];
export async function kabartmaKur(url: string): Promise<HTMLCanvasElement | null> {
  try {
    const bmp = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const k = document.createElement('canvas'); k.width = bmp.width; k.height = bmp.height; const x = k.getContext('2d', { willReadFrequently: true })!; x.drawImage(bmp, 0, 0);
    const d = demKur(KABARTMA_SINIR, k.width, k.height, x.getImageData(0, 0, k.width, k.height).data);
    const N = 1000, t = document.createElement('canvas'); t.width = t.height = N; const c = t.getContext('2d')!, g = c.createImageData(N, N), adim = 36 / N;
    const yuk = (b: number, e: number) => Math.max(0, demOrnekle(d, b, e)?.yuk ?? 0);
    for (let j = 0; j < N; j++) { if (j % 40 === 39) await new Promise((r) => setTimeout(r)); for (let i = 0; i < N; i++) {
      const b = 28 + (i + 0.5) * adim, e = 42 - (j + 0.5) * adim, h = yuk(b, e), eg = demOrnekle(d, b, e)?.egim ?? 0;
      const dx = yuk(b + 0.05, e) - yuk(b - 0.05, e), dy = yuk(b, e + 0.05) - yuk(b, e - 0.05);
      const isik = Math.max(0.35, Math.min(1.7, 1 + (dy - dx) / 420)), r = yukseklikRengi(h, eg * 0.4), o = (j * N + i) * 4;
      g.data[o] = r[0] * 0.36 * isik; g.data[o + 1] = r[1] * 0.37 * isik; g.data[o + 2] = r[2] * 0.46 * isik; g.data[o + 3] = 255;
    } }
    c.putImageData(g, 0, 0); return t;
  } catch { return null; } // yoksa düz kara çizilir
}
