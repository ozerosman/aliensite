// Görüntüleyicide bulunan bileşenlerin kaydı (yalnız veri). Yeni bileşen: tanımı buraya ekle,
// modelinin yükleyicisini goruntuleyici.ts'teki MODELLER'e yaz. Sunucu tarafında (Astro) okunur; Three.js içermez.
import type { BilesenTanimi } from './tanim.ts';
import { ledTanim } from './led.tanim.ts';

export const BILESENLER: Record<string, BilesenTanimi> = {
  [ledTanim.id]: ledTanim,
};

export function bilesenBul(id: string): BilesenTanimi {
  const b = BILESENLER[id];
  if (!b) throw new Error(`Elektronik bileşen yok: "${id}". src/scripts/elektronik/bilesenler.ts'e ekle.`);
  return b;
}
