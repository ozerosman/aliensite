// EYLEYİCİ AİLESİNİN PARÇA TANIMLARI (v0.55.0, veri). Geometri: eyleyici.aile.ts. Fizik: eyleyici-fizik.ts.
// Renk dili: sargı teli ve akım noktaları = aki (cyan), manyetik alan çizgisi ve demir yol = rotasyonel (∮B·dl = μ0 I: alan akımı sarar),
// hareket eden ve işi yapan parça (armatür, rotor, koni) = sonuc (sıcak), gövde ve yalıtkan = kisit.
import type { BilesenTanimi, KaydiriciTanimi } from './tanim.ts';
import * as F from './eyleyici-fizik.ts';

const KALAY = { renk: '#cfd6e6', metalik: 1, puruz: 0.3 };
const BAKIR = { renk: '#c9824b', metalik: 1, puruz: 0.35 };
const DEMIR = { renk: '#8d95a3', metalik: 0.9, puruz: 0.4, opaklik: 0.55 };
const VOLT = (v: number) => `${F.ondalik(v, 1)} V`;

// ---------------------------------------------------------------- Röle
export const ROLE_SLOW = 1000; // ekranda 1 s = gerçekte 1 ms
export const ROLE_TKAPA = 6e-3;
export const ROLE_TSON = 13e-3;
const gerilimKaydirici: KaydiriciTanimi = { id: 'gerilim', ad: 'Bobin gerilimi', min: 3, max: 7, adim: 0.1, varsayilan: 5, yaz: VOLT };
const role: BilesenTanimi = {
  id: 'role', ad: 'Röle', olcek: { mm: 5, yazi: '5 mm' },
  kamera: { konum: [20, -38, 26], hedef: [0, 0, 6], yakinlik: [12, 110] }, gorunum: 'tezgah', tabla: { z: -3.3, en: 64, boy: 46 },
  hudHep: true, canliHud: true, isik: 0.7,
  kaynak: `${F.ROLE.ad}: bobin 5 V, 70 Ω (±%10), 71,4 mA; çekme ≤ %75 (3,75 V), bırakma ≥ %10 (0,5 V); çalışma ≤ 10 ms, bırakma ≤ 5 ms; kontak 10 A / 250 VAC ya da 30 VDC. Datasheet'te olmayan değerler tipiktir: endüktans (armatür açıkken 0,058 H, kapalıyken 0,128 H; benzer 60 Ω'luk bir rölenin kataloğundaki orandan ölçekledim) ve armatürün yol süresi (2,5 ms çekerken, 0,9 ms bırakırken). Çizilen sarım sayısı gerçeğin çok altında (gerçekte binlerce), bacak yerleşimi şematik. Ekran gerçek zamandan 1000 kat yavaş: ekranda 1 saniye = 1 ms.`,
  neden: 'Alan demirde, havada değil: çekirdek, boyunduruk ve armatür kapalı bir demir yol kuruyor. Armatür açıkken yolun içinde bir hava aralığı var ve alanı o aralık zorluyor; kapanınca aralık yok olup aynı akımda akı ve endüktans iki katından fazla artıyor. Bu yüzden çekmek için gereken akım, tutmak için gerekenden büyük; bırakma gerilimi (%10) çekme geriliminden (%75) çok düşük.',
  parcalar: [
    { id: 'kapak', ad: 'Plastik kapak (cover)', cumle: 'İçindekileri tozdan ve elden korur, kontakları ve bobini bir kutuda tutar.', renk: 'kisit', malzeme: { renk: '#4a82c8', puruz: 0.25, opaklik: 0.34 }, acilma: { yon: [0, 0, 1], mesafe: 24, opaklikAcik: 0.05 }, etiket: { nokta: [-9.6, 0, 13], ofset: [-8, -3, 5] } },
    { id: 'taban', ad: 'Taban (base)', cumle: 'Bacakları ve iç parçaları taşıyan kalıp. Bobin tarafı ile kontak tarafı birbirinden bu taban üzerinde ayrılıyor.', renk: 'kisit', malzeme: { renk: '#23262b', puruz: 0.6 }, etiket: { nokta: [-9, -7.8, 0.2], ofset: [-6, -8, -2] } },
    { id: 'sargi', ad: 'Bobin sargısı (coil)', cumle: 'İnce emaye bakır tel, 70 Ω. 5 V verince 71,4 mA geçiyor ve çekirdekte alan kuruluyor. Sargı çekirdeğin çevresinde dönüyor, alan da sargıyı çevreleyecek biçimde demirin içinde.', renk: 'aki', malzeme: BAKIR, acilma: { yon: [0, 0, 1], mesafe: 14 }, etiket: { nokta: [-3, -3.4, 5.5], ofset: [-6, -10, 4] }, bakis: { hedef: [-2.5, 0, 5], uzaklik: 26 } },
    { id: 'cekirdek', ad: 'Çekirdek ve boyunduruk (core, yoke)', cumle: 'Yumuşak demir: alanı bir yola topluyor. Çekirdek bobinin içinden geçiyor, boyunduruk alanı tabanın altından geri getiriyor, armatür halkayı kapatıyor.', renk: 'rotasyonel', malzeme: DEMIR, etiket: { nokta: [-8.4, 3, 7], ofset: [-6, 6, 5] } },
    { id: 'armatur', ad: 'Armatür (armature)', cumle: 'Menteşeli demir plaka. Alan onu çekirdeğin ucuna çekiyor; plaka menteşesinde döndüğü için tepesindeki kart kontak yaprağını da yürütüyor.', renk: 'sonuc', malzeme: { renk: '#a9b0bd', metalik: 0.9, puruz: 0.35, opaklik: 0.6 }, etiket: { nokta: [3.8, 3.5, 8], ofset: [3, 8, 4] }, bakis: { hedef: [4.5, 0, 5], uzaklik: 22 } },
    { id: 'yaprak', ad: 'Ortak kontak yaprağı (COM blade)', cumle: 'Esnek bakır-bronz yaprak. Armatür çekmezken yayı kendisi NC kontağına bastırıyor; armatür çekince NO kontağına geçiyor. Bırakınca armatürü geri açan kuvvet de bu yayın kuvveti.', renk: 'aki', malzeme: KALAY, etiket: { nokta: [6.3, 2, 6.5], ofset: [3.5, 7, 3] }, bakis: { hedef: [7, 0, 6], uzaklik: 18 } },
    { id: 'no', ad: 'NO kontağı (normally open)', cumle: 'Normalde açık: bobin enerjisizken yaprakla arasında boşluk var. Armatür çekince yaprak buna dokunuyor ve yük devresi kapanıyor.', renk: 'aki', malzeme: KALAY, etiket: { nokta: [5.3, -2, 7], ofset: [-1, -8, 4] } },
    { id: 'nc', ad: 'NC kontağı (normally closed)', cumle: 'Normalde kapalı: bobin enerjisizken yaprak buna basıyor ve akım geçiyor. Bobin enerjilenince yaprak ondan ayrılıyor.', renk: 'aki', malzeme: KALAY, etiket: { nokta: [9, 2, 7], ofset: [3, 8, 4] } },
    { id: 'pinler', ad: 'Bacaklar (pins)', cumle: 'Beş bacak: A1 ve A2 bobin uçları, COM ortak, NO ve NC iki kontak. Bobin ile kontak arasında elektriksel bağ yok, aralarını yalnızca manyetik alan geçiyor.', renk: 'aki', malzeme: KALAY, etiket: { nokta: [-7.8, -4.9, -2.5], ofset: [-6, -2, -2] } },
  ],
  secenekler: [
    { id: 'devre', ad: 'Bobine paralel', secenekler: F.ROLE_DEVRELER.map((d) => ({ id: d.id, ad: d.ad })), varsayilan: 'diyot' },
  ],
  kaydiricilar: [gerilimKaydirici],
  calistir: {
    ac: 'Bobini sür', kapat: 'Durdur',
    cumle: 'Anahtar kapanınca bobin akımı RL yükselişiyle büyüyor, akım çekme eşiğini geçince armatür kapanıyor ve armatür hareket ederken akımda çentik açılıyor. 6 ms sonra anahtar açılıyor: bobinin akımı birden kesilemez, diyot varsa bobinde dönüyor ve armatür biraz geç bırakıyor.',
    hud: {
      baslik: 'Bu röle',
      satirlar: [
        { ad: 'Geçen süre (gerçek)', id: 'sure' }, { ad: 'Bobin akımı', id: 'i' }, { ad: 'Armatür', id: 'durum' }, { ad: 'Bağıl akı', id: 'aki' },
        { ad: 'Düğüm gerilimi', id: 'dugum', sonuc: true }, { ad: 'Yük kontağı', id: 'kontak' }, { ad: 'Çalışma süresi', id: 'calisma', sonuc: true }, { ad: 'Bırakma süresi', id: 'birakma', sonuc: true },
      ],
    },
  },
};

export const EYLEYICI_AILESI: BilesenTanimi[] = [role];
