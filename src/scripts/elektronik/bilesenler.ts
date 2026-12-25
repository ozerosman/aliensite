// Görüntüleyicide bulunan bileşenlerin kaydı (yalnız veri). Yeni bileşen: tanımı buraya ekle,
// modelinin yükleyicisini goruntuleyici.ts'teki MODELLER'e yaz. Sunucu tarafında (Astro) okunur; Three.js içermez.
import type { BilesenTanimi } from './tanim.ts';
import { ledTanim } from './led.tanim.ts';
import { DIRENC_AILESI } from './direnc.tanim.ts';
import { KONDANSATOR_AILESI } from './kondansator.tanim.ts';
import { BOBIN_AILESI } from './bobin.tanim.ts';

export const BILESENLER: Record<string, BilesenTanimi> = {
  [ledTanim.id]: ledTanim,
  ...Object.fromEntries(DIRENC_AILESI.map((t) => [t.id, t])),
  ...Object.fromEntries(KONDANSATOR_AILESI.map((t) => [t.id, t])),
  ...Object.fromEntries(BOBIN_AILESI.map((t) => [t.id, t])),
};

export function bilesenBul(id: string): BilesenTanimi {
  const b = BILESENLER[id];
  if (!b) throw new Error(`Elektronik bileşen yok: "${id}". src/scripts/elektronik/bilesenler.ts'e ekle.`);
  return b;
}
