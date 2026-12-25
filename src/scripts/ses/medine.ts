// MEDİNE SOKAKLARI SESİ (v0.31.1). Kurucu ortaktır (sehir-ses.ts). Medine'nin farkı: hurma bahçesi katmanları
// (yaprak hışırtısı, kuş, kanal suyu) ve fon müziğinin daha parlak, daha sıcak dizisi: rast, G karar; bendir seyrek.
// Dönemin müziği değildir; belgesel havasında, bana ait bir kompozisyondur. Mescid-i Nebevî yakınında ve ayet kartında müzik susar.
import { sehirHavasi, sehirSesDurumu, type SehirSesDurumu } from './sehir-ses.ts';
import { RAST_G } from './belgesel.ts';

export type MedineSesDurumu = SehirSesDurumu;
export const medineSesDurumu = (d: MedineSesDurumu) => sehirSesDurumu('medine', d);
export const medine = sehirHavasi({ id: 'medine', ad: 'Medine sokakları', seviye: 0.5, bahce: true, muzik: RAST_G });
