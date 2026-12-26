// ÖRNEK ARAÇ: dikey iniş roketi. BÜTÜN DEĞERLER ÖRNEKTİR; hiçbir gerçek takımın roketi, motoru ya da kartı değildir.
import type { AracTanimi } from '../tanim.ts';

const arac: AracTanimi = {
  id: 'ornek-dikey-inis',
  ad: 'Örnek dikey iniş roketi',
  ornek: true,
  not: 'Örnek değerler: takımın roketi değil.',
  kontrolTuru: 'gimbal',
  inisTuru: 'motorlu',
  govde: { boy: 1.6, cap: 0.16, kuruKutle: 8, kuruKm: 0.8, cp: 0.95, eksenCdA: 0.012, yanCdA: 0.26, bacakBoy: 0.06, bacakAciklik: 0.3 },
  yakit: { kutle: 4, tankBas: 0.1, tankBoy: 0.6 },
  motor: { tip: 'kisilabilir', itkiMaks: 200, kismaAlt: 0.4, isp: 150, konum: 0, tau: 0.05, oluZaman: 0.025, gecikenTau: 0.15, gecikenOluZaman: 0.12 },
  gimbal: { maks: (8 * Math.PI) / 180, hiz: (100 * Math.PI) / 180, tau: 0.04 },
  sensorler: {
    ivme: { hz: 1000, sigma: 0.05, sapma: 0.15, gecikme: 0, yol: 0.0003 },
    jiro: { hz: 1000, sigma: 0.003, sapma: (0.3 * Math.PI) / 180, gecikme: 0, yol: 0.0003 },
    baro: { hz: 25, sigma: 0.35, sapma: 0.5, gecikme: 0.052, yol: 0.0003 },
    gnss: { hz: 5, sigma: 1.2, sigmaHiz: 0.12, sapma: 0, gecikme: 0.15, yol: 0.0005 },
    lazer: { hz: 40, sigma: 0.03, sapma: 0, gecikme: 0.008, yol: 0.0003, menzil: 20 },
  },
  aviyonik: { donguler: [0.01, 0.005, 0.02, 0.05], islem: { oku: 0.0002, suz: 0.0008, kontrol: 0.0003, yaz: 0.0001 }, surucu: 0.0011 },
  kart: {
    id: 'ornek',
    ad: 'Örnek kart',
    bloklar: { jiro: 'JİROSKOP', ivme: 'İVMEÖLÇER', baro: 'BAROMETRE', gnss: 'GNSS', lazer: 'LAZER MESAFE', islemci: 'İŞLEMCİ', surucu: 'MOTOR SÜRÜCÜ' },
  },
  senaryolar: [
    { id: 'sakin', ad: 'Sakin', aciklama: 'Hafif rüzgâr, dik başlangıç.', irtifa: 150, hizZ: -10, hizX: 0, egim: 0, konumX: 0, ruzgarOrt: 1.5, ruzgarHamle: 1.5, ruzgarYon: 1, tohum: 7 },
    { id: 'ruzgarli', ad: 'Rüzgârlı', aciklama: 'Ortalama 6 m/s, hamleli; yükseklikle artıyor.', irtifa: 150, hizZ: -10, hizX: 0, egim: 0, konumX: 0, ruzgarOrt: 6, ruzgarHamle: 3.5, ruzgarYon: 1, tohum: 21 },
    { id: 'egik', ad: 'Eğik ve hızlı', aciklama: '9° eğik, 40 m yana kaymış, 14 m/s ile iniyor.', irtifa: 150, hizZ: -14, hizX: 2.5, egim: (9 * Math.PI) / 180, konumX: -40, ruzgarOrt: 3, ruzgarHamle: 2, ruzgarYon: 1, tohum: 42 },
  ],
  inis: { maxDikey: 2, maxYatay: 1, maxEgim: (10 * Math.PI) / 180 },
  profil: { vSeyir: 8, vTemas: 0.8, aFren: 0.35 },
};
export default arac;
