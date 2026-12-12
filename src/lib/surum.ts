// Sürüm kayıtları yardımcıları. Köşedeki etiket ve Güncellemeler sayfası bunları kullanır.
import { getCollection, type CollectionEntry } from 'astro:content';
import { surumKarsilastir } from './surum-kontrol.mjs';

export type Guncelleme = CollectionEntry<'guncellemeler'>;

let onbellek: Promise<Guncelleme[]> | undefined;

/** Bütün sürüm kayıtları, en yeni en üstte. */
export function guncellemeler(): Promise<Guncelleme[]> {
  onbellek ??= getCollection('guncellemeler').then((g) =>
    [...g].sort((a, b) => surumKarsilastir(b.data.surum, a.data.surum)),
  );
  return onbellek;
}

/** En yeni sürüm, ör. "0.2.0". */
export async function enYeniSurum(): Promise<string> {
  return (await guncellemeler())[0]?.data.surum ?? '0.0.0';
}

/** 12 Aralık 2026 */
export const tarihYaz = (t: Date) =>
  t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });
