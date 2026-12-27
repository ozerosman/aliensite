// PASİF KOMPONENT AİLELERİ (v0.17). Giriş sayfasındaki kartların verisi.
// Bir karta ait sayfa (elektronik/temel-komponentler/<id>) varsa kart bağlantı olur; yoksa "yakında" yazar.
// Yeni aile eklemek için buraya bir satır, ona ait sayfa için bir MDX dosyası yeter.
export interface Aile {
  id: string;
  ad: string;
  /** Kartta görünen tek cümle */
  cumle: string;
  /** Hangi sürümde gelecek (sayfa yokken görünür) */
  surum: string;
}

export const AILELER: Aile[] = [
  { id: 'led', ad: 'LED', cumle: 'Akım geçince p-n eklemde ışık doğuyor.', surum: 'v0.17.0' },
  { id: 'direnc', ad: 'Direnç', cumle: 'Akıma karşı koyar: V = IR. Karbon filmden varistöre sekiz üye.', surum: 'v0.17.1' },
  { id: 'kondansator', ad: 'Kondansatör', cumle: 'İki levha arasında yük biriktirir.', surum: 'v0.34.0' },
  { id: 'bobin', ad: 'Bobin ve trafo', cumle: 'Akımın değişimine manyetik alanla karşılık verir.', surum: 'v0.34.1' },
  { id: 'role-buzzer-hoparlor', ad: 'Röle, buzzer, hoparlör', cumle: 'Elektrik enerjisini harekete ve sese çevirir.', surum: 'v0.55.0' },
  { id: 'kristal', ad: 'Kristal', cumle: 'Kuvars kristali, saat darbesinin frekansını belirler.', surum: 'v0.59.0' },
  { id: 'diyot', ad: 'Diyotlar', cumle: 'Akımı tek yönde geçirir: doğrultucu, köprü, Zener, Schottky, TVS.', surum: 'v0.52.0' },
  { id: 'sigorta-ve-anahtar', ad: 'Sigorta ve anahtarlar', cumle: 'Devreyi açar, kapatır ya da aşırı akımda keser.', surum: 'v0.59.0' },
];
