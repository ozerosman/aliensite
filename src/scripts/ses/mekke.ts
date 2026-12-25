// MEKKE SOKAKLARI SESİ (v0.31). Kurucu ortaktır (sehir-ses.ts); Mekke'nin farkı: bahçe yok, fon müziği hicaz dizisinde.
import { sehirHavasi, sehirSesDurumu, type SehirSesDurumu } from './sehir-ses.ts';

export type MekkeSesDurumu = SehirSesDurumu;
export const mekkeSesDurumu = (d: MekkeSesDurumu) => sehirSesDurumu('mekke', d);
export const mekke = sehirHavasi({ id: 'mekke', ad: 'Mekke sokakları', seviye: 0.5 });
