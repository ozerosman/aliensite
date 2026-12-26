// Gerçek çiftler için hazır ayarlar. Her sayı kaynağıyla birlikte yazılır; kaynakta olmayan sayıyı biz seçtiysek öyle söylenir.
// Bakış açısı (bakis) kaynaktaki bakış açılarının dönüşüm kuralını doğrulayamadığımız için BİZİM seçimimiz: gerçek şekille
// karşılaştıramadığımızdan "eşleşti" demiyoruz; kullanıcı sahneyi sürükleyerek kendi bakışını bulabilir.

export interface OnAyar {
  id: string;
  ad: string;
  m1: number;
  q: number;
  /** yakın nokta uzaklığı, kpc */
  rp: number;
  egim: [number, number];
  dugum: [number, number];
  yaricap: number;
  /** benzetilecek süre (yakın geçişten sonra), Myr */
  sonra: number;
  /** kaynakta verilen "şimdiki an": yakın geçişten kaç Myr sonra */
  an: number;
  /** Euler açıları (derece, XYZ): sahnenin başlangıç bakışı. Bizim seçimimiz. */
  bakis: [number, number, number];
  mesafe: number;
  kaynak: string;
}

export const ONAYARLAR: OnAyar[] = [
  {
    id: 'fareler',
    ad: 'Fareler (NGC 4676)',
    m1: 1e11, q: 1, rp: 8.9,
    egim: [25, 40], dugum: [330, 60],
    yaricap: 15, sonra: 300, an: 170,
    bakis: [-60, 0, 0], mesafe: 150,
    kaynak: 'Barnes 2004, MNRAS 350, 798 (arXiv:astro-ph/0402248): iki eş kütleli disk, parabolik yörünge, yakın nokta 8,9 kpc, NGC 4676A için (i, ω) = (25°, 330°), B için (40°, 60°), yakın geçişten 170 Myr sonrası. Disk yarıçapını (15 kpc), parçacık sayısını ve bakış açısını biz seçtik.',
  },
  {
    id: 'antenler',
    ad: 'Antenler (NGC 4038/39)',
    m1: 1e11, q: 1, rp: 5,
    egim: [65, 70], dugum: [345, 95],
    yaricap: 12, sonra: 420, an: 260,
    bakis: [-60, 0, 0], mesafe: 130,
    kaynak: 'Barnes ve Mortazavi 2013, Identikit 2 (arXiv:1305.5865): eş kütleli, parabolik, ileri dönüşlü çarpışma, yakın nokta ≈ 5 kpc, NGC 4038 için (i, ω) = (65°, 345°), NGC 4039 için (70°, 95°), yakın geçişten 260 Myr sonrası. Disk yarıçapını (12 kpc), parçacık sayısını ve bakış açısını biz seçtik.',
  },
];
