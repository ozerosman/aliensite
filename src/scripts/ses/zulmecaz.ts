// ZÜLMECÂZ PANAYIRI SESİ (v0.31.2). Kurucu ortaktır (sehir-ses.ts). Panayırın farkı: def ve bendir öndedir, ateş başlarında odun çıtırtısı,
// şiir dinleme halkalarının yakınında çevre sessizleşir (oturanların soluğu, kumaş hışırtısı). Söz yok, ezgi temsilî, tilavet ve ezan yok.
// Çalgılar dönemden (def, bendir, ney); ritim ve ezgi bana aittir, o dönemden nota kalmadı.
import { sehirHavasi, sehirSesDurumu, type SehirSesDurumu } from './sehir-ses.ts';
import { RAST_G, type BelgeselAgirlik } from './belgesel.ts';

export type ZulmecazSesDurumu = SehirSesDurumu;
export const zulmecazSesDurumu = (d: ZulmecazSesDurumu) => sehirSesDurumu('zulmecaz', d);

const sm = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** Gündüz bendir önde; gecede ateş başında yumuşar; halkaya yaklaşınca müzik kısılır (herkes dinler). */
function zulmecazAgirlik(d: SehirSesDurumu): BelgeselAgirlik {
  const halka = sm(d.halka ?? 0);
  const gece = d.gece;
  const k = 1 - 0.85 * halka;
  return { dem: 0.2 * k, yay: 0.05 * k, ney: (0.3 + 0.2 * gece) * k, bendir: (0.95 - 0.3 * gece) * k, usta: (1 - d.ayet) };
}

export const zulmecaz = sehirHavasi({
  id: 'zulmecaz',
  ad: 'Zülmecâz panayırı',
  seviye: 0.5,
  panayir: true,
  defGuc: 0.8,
  defAralik: [7, 14],
  muzik: { ...RAST_G, bendirAralik: [4, 8] },
  muzikAgirlik: zulmecazAgirlik,
});
