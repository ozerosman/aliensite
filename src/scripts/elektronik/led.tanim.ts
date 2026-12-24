// 5 mm LED'in parça tanımı (veri). Geometri: led.model.ts. Ölçüler: led-geo.ts.
import type { BilesenTanimi } from './tanim.ts';
import { CIPLER } from './led-fizik.ts';
import { LED } from './led-geo.ts';

const x = LED.bacak;

export const ledTanim: BilesenTanimi = {
  id: 'led',
  ad: '5 mm LED',
  olcek: { mm: 5, yazi: '5 mm' },
  kamera: { konum: [8, -21, 9], hedef: [0, 0, 3.6], yakinlik: [6, 60] },
  kaynak: '5 mm LED, tipik değerler (20 mA, oda sıcaklığı). Çanak ve çipin iç ölçüleri paketten pakete değişir.',
  parcalar: [
    {
      id: 'epoksi-on',
      ad: 'Epoksi gövde ve mercek (epoxy lens)',
      cumle: 'Çipi korur ve ışığı mercek gibi toplar: yuvarlak uç ışığı dar bir koniye sıkıştırır; alt kenardaki düz kesik katot tarafını gösterir.',
      renk: 'kisit',
      malzeme: { renk: '#dfe8ff', puruz: 0.12, opaklik: 0.3 },
      acilma: { yon: [0, -1, 0], mesafe: 7, opaklikAcik: 0.07 },
      etiket: { nokta: [-1.7, 0, 7.6], ofset: [3.4, 0, 0.6] },
    },
    {
      id: 'epoksi-arka',
      ad: 'Epoksi gövde, arka yarısı',
      cumle: 'Gövdenin arka yarısı: kesit düzleminden ayrılınca iç yapı görünür.',
      renk: 'kisit',
      malzeme: { renk: '#dfe8ff', puruz: 0.12, opaklik: 0.3 },
      acilma: { yon: [0, 1, 0], mesafe: 7, opaklikAcik: 0.2 },
    },
    {
      id: 'canak',
      ad: 'Yansıtıcı çanak (reflector cup)',
      cumle: 'Çipin yanlara ve aşağı yaydığı ışığı gümüş kaplı duvarıyla yukarı, mercek yönüne döndürür; katot bacağının ucudur.',
      renk: 'gradyan',
      malzeme: { renk: '#cfd6e6', metalik: 1, puruz: 0.18 },
      etiket: { nokta: [-0.8, 0, 3.95], ofset: [-4.4, 0, 0.1] },
      bakis: { hedef: [0, 0, 3.9], uzaklik: 9 },
    },
    {
      id: 'cip',
      ad: 'Yarı iletken çip (die)',
      cumle: 'p-n birleşimi burada: elektron ve delik birleşirken enerji farkı foton olarak çıkar; renk malzemenin bant aralığına bağlı.',
      renk: 'sonuc',
      malzeme: { renk: '#ffcf5a', metalik: 0.2, puruz: 0.35 },
      etiket: { nokta: [0.1, 0, 3.72], ofset: [3.9, 0, -1.6] },
      bakis: { hedef: [0, 0, 3.8], uzaklik: 5.5, yukselti: 60 },
    },
    {
      id: 'tel',
      ad: 'Altın bağlantı teli (bond wire)',
      cumle: 'Anot bacağından çipin üst yüzüne akımı taşır; gerçekte yaklaşık 25 µm kalınlığında, burada görünsün diye kalın çizildi.',
      renk: 'aki',
      malzeme: { renk: '#ffd45e', metalik: 1, puruz: 0.25 },
      etiket: { nokta: [0.95, 0, 4.75], ofset: [3.6, 0, 1.4] },
      bakis: { hedef: [0.6, 0, 4.2], uzaklik: 6 },
    },
    {
      id: 'anot',
      ad: 'Anot bacağı (anode, uzun bacak)',
      cumle: 'Akımın girdiği uç; uzun bacak olduğu için paketi bacaklarından tanırsın. Pozitif tarafa bağlanır.',
      renk: 'aki',
      malzeme: { renk: '#cfd6e6', metalik: 1, puruz: 0.3 },
      etiket: { nokta: [x.anotX, 0, -0.8], ofset: [3.4, 0, -0.2] },
    },
    {
      id: 'katot',
      ad: 'Katot bacağı (cathode, kısa bacak)',
      cumle: 'Akımın çıktığı uç; kısa bacak ve gövdedeki düz kenar bu tarafta. Çanağı taşır, eksi tarafa bağlanır.',
      renk: 'aki',
      malzeme: { renk: '#cfd6e6', metalik: 1, puruz: 0.3 },
      etiket: { nokta: [x.katotX, 0, -0.8], ofset: [-3.6, 0, -0.2] },
    },
  ],
  secenekler: [
    {
      id: 'renk',
      ad: 'Renk',
      secenekler: CIPLER.map((c) => ({ id: c.id, ad: c.ad })),
      varsayilan: 'kirmizi',
      paylasim: 'led-cip',
    },
    {
      id: 'uc',
      ad: 'Uç biçimi',
      secenekler: [
        { id: 'yuvarlak', ad: 'Yuvarlak' },
        { id: 'duz', ad: 'Düz' },
      ],
      varsayilan: 'yuvarlak',
    },
    {
      id: 'yon',
      ad: 'Bağlantı',
      secenekler: [
        { id: 'ileri', ad: 'İleri yön' },
        { id: 'ters', ad: 'Ters yön' },
      ],
      varsayilan: 'ileri',
    },
  ],
  calistir: {
    ac: 'Çalıştır',
    kapat: 'Durdur',
    cumleTers: 'Ters yönde p-n eklem akımı neredeyse hiç geçirmiyor (pA–nA mertebesi): elektron ve delik eklemden uzaklaşıyor, birleşme olmuyor, ışık yok. Gerilim çok büyürse eklem bozulur.',
    cumle: 'Akım anottan girip telden çipe iniyor; ışık çipin içindeki p-n birleşiminde doğuyor, çanaktan yansıyıp mercekten çıkıyor.',
    hud: {
      baslik: 'Çalışırken',
      satirlar: [
        { ad: 'Akım', id: 'akim' },
        { ad: 'İleri gerilim', id: 'vf' },
        { ad: 'Foton', id: 'foton' },
        { ad: 'Görüş açısı', id: 'aci' },
        { ad: 'Işığın çıkan payı', id: 'verim' },
      ],
    },
  },
};
