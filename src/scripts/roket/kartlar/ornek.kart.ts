// ÖRNEK KART PROFİLİ: genel adlar. Kendi kartın için bu dosyayı kopyala, adları ve ölçtüğün değerleri yaz;
// dosya kendiliğinden aviyonik panelindeki "Kart" seçicisine girer.
import type { KartProfili } from '../tanim.ts';

const kart: KartProfili = {
  id: 'ornek',
  ad: 'Örnek kart',
  bloklar: { jiro: 'JİROSKOP', ivme: 'İVMEÖLÇER', baro: 'BAROMETRE', gnss: 'GNSS', lazer: 'LAZER MESAFE', islemci: 'İŞLEMCİ', surucu: 'MOTOR SÜRÜCÜ' },
};
export default kart;
