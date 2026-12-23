// Lazer sahnelerinin tanımları (v0.16): başlık, giriş cümlesi, kaydırıcılar, kipler (sekmeler) ve düğmeler.
// LazerSahne.astro işaretlemeyi buradan üretir, sahne betikleri aynı adlarla okur. Sahnenin kendisi
// (çizim ve fizik) src/scripts/lazer/<sahne>.ts içinde.
//
// Kaydırıcı: `ad` kodda okunan ad; `log` ise giriş değeri log10'dur (kod 10^değeri okur).
// `modlar` verilirse kaydırıcı yalnız o kiplerde görünür.

export interface Kaydirici {
  ad: string;
  etiket: string;
  min: number;
  max: number;
  adim: number;
  /** Başlangıç değeri (log ise gerçek değer; kod log10'a çevirir). */
  deger: number;
  log?: boolean;
  modlar?: string[];
}

export interface Kip {
  id: string;
  etiket: string;
  /** Kip seçilince görselin üstünde duran tek cümle. */
  cumle: string;
}

export interface Dugme {
  ad: string;
  etiket: string;
}

export interface SahneTanim {
  id: string;
  /** Sahnenin köşedeki küçük başlığı. */
  baslik: string;
  /** Kipsiz sahnelerde görselin üstündeki cümle. */
  cumle?: string;
  kipler?: Kip[];
  kaydiricilar: Kaydirici[];
  dugmeler?: Dugme[];
  /** Ön ayar seçici gösterilsin mi (varsayılan evet). */
  onAyar?: boolean;
  /** Sahnenin altındaki ince açıklama (kaynak ya da varsayım notu). */
  not?: string;
}

export const SAHNELER: Record<string, SahneTanim> = {
  hikaye: {
    id: 'hikaye',
    baslik: 'SAHNE · LAZERİN HİKÂYESİ',
    kipler: [
      { id: 'atom', etiket: '1 · Atom', cumle: 'Her atom iki enerji düzeyinden birinde durur: alt düzey (gri) ya da üst düzey (turuncu).' },
      { id: 'sogurma', etiket: '2 · Soğurma', cumle: 'Bir foton alt düzeydeki bir atoma çarparsa atom fotonu yutar ve üst düzeye çıkar; ışık söner.' },
      { id: 'salim', etiket: '3 · Uyarılmış salım', cumle: 'Bir foton üst düzeydeki bir atoma çarparsa atom aynı yönde ve aynı fazda ikinci bir foton verip alt düzeye iner.' },
      { id: 'tersleme', etiket: '4 · Tersleme', cumle: 'Üst düzeydeki atomlar alttakilerden çoksa (üst oran %50’nin üstündeyse) ışık büyür, altındaysa söner. Buna nüfus terslemesi (population inversion) diyoruz.' },
      { id: 'sigma', etiket: '5 · σ', cumle: 'Her atomun foton için bir hedef alanı var: kesit alanı σ (cross section). Foton bu alana girerse atomla etkileşir.' },
      { id: 'dnu', etiket: '6 · Δν', cumle: 'Atomlar tek bir frekansa değil bir frekans eğrisine tepki verir; eğrinin genişliği Δν (çizgi genişliği). Foton eğrinin tepesindeyse hedef büyük, kenara kaçtıkça küçülür.' },
    ],
    kaydiricilar: [
      { ad: 'ust', etiket: 'Üst düzeydeki atomlar', min: 0, max: 100, adim: 1, deger: 30, modlar: ['atom', 'sogurma', 'salim', 'tersleme', 'sigma', 'dnu'] },
      { ad: 'sigma', etiket: 'Hedef alanı σ', min: 0.3, max: 2.5, adim: 0.05, deger: 1, modlar: ['sigma', 'dnu'] },
      { ad: 'sapma', etiket: 'Foton frekansı (ν − ν₀)', min: -2, max: 2, adim: 0.05, deger: 0, modlar: ['dnu'] },
      { ad: 'dnu', etiket: 'Çizgi genişliği Δν', min: 0.4, max: 3, adim: 0.05, deger: 1, modlar: ['dnu'] },
    ],
    dugmeler: [{ ad: 'bastan', etiket: 'Baştan' }],
    not: 'Şematik: atom sayısı ve boyutlar ölçeksiz; ışığın ortamdan geçiş süresi 10 cm’lik bir ortam için.',
  },

  buyume: {
    id: 'buyume',
    baslik: 'SAHNE · KAZANÇ VE ÜSTEL BÜYÜME',
    cumle: 'Işık kazanç ortamında ilerledikçe uyarılmış salımla çoğalıyor: I = I₀·e^(g·z). Şiddet doyum şiddeti I_sat’a yaklaşınca büyüme yavaşlıyor.',
    kaydiricilar: [
      { ad: 'x', etiket: 'Nüfus terslemesi ΔN', min: 0.1, max: 3, adim: 0.05, deger: 1.25 },
      { ad: 'L', etiket: 'Kazanç yolunun uzunluğu', min: 0.01, max: 200, adim: 0.01, deger: 10, log: true },
    ],
    not: 'ΔN, Tablo 7-2’deki g_th ile hesaplanan terslemenin katı olarak verildi. Başlangıç şiddeti I₀ = I_sat / [16 (L/d_a)²], L/d_a = 100 alındı. Ortam ölçeksiz çizildi.',
  },

  ayna: {
    id: 'ayna',
    baslik: 'SAHNE · AYNALAR VE EŞİK',
    kipler: [
      { id: 'aynasiz', etiket: 'Aynasız', cumle: 'Aynasız lazerde ışık ortamdan tek kez geçer; çıkışta I_sat’a ulaşması için g·L ≈ 12 ± 5 gerekir.' },
      { id: 'tek', etiket: 'Tek ayna', cumle: 'Tek aynayla ışık ortamdan iki kez geçer (yol 2L); koşul g·2L ≈ 12 ± 5 olur.' },
      { id: 'iki', etiket: 'İki ayna', cumle: 'İki aynada ışık gidip gelir; her turda kazanç kayba eşit olduğunda lazer eşiğe gelir: R₁R₂(1−a₁)(1−a₂)·e^((g−α)·2L) = 1.' },
    ],
    kaydiricilar: [
      { ad: 'g', etiket: 'Kazanç g', min: 0.01, max: 1000, adim: 0.01, deger: 1, log: true },
      { ad: 'L', etiket: 'Ortam uzunluğu L', min: 0.02, max: 3, adim: 0.01, deger: 0.2, log: true },
      { ad: 'R1', etiket: 'Ayna R₁', min: 0.8, max: 1, adim: 0.001, deger: 0.99, modlar: ['iki'] },
      { ad: 'R2', etiket: 'Ayna R₂', min: 0.8, max: 1, adim: 0.001, deger: 0.95, modlar: ['iki'] },
      { ad: 'a1', etiket: 'Yüzey kaybı a₁', min: 0, max: 0.05, adim: 0.001, deger: 0.005, modlar: ['iki'] },
      { ad: 'a2', etiket: 'Yüzey kaybı a₂', min: 0, max: 0.05, adim: 0.001, deger: 0.005, modlar: ['iki'] },
      { ad: 'alfa', etiket: 'Ortam soğurması α', min: 0, max: 0.5, adim: 0.005, deger: 0, modlar: ['iki'] },
    ],
    dugmeler: [
      { ad: 'hizli', etiket: 'Hızlı sar' },
      { ad: 'bastan', etiket: 'Baştan' },
    ],
    not: 'Tek aynada ayna ideal (R = 1) alındı. “LAZER” ışığı kazanç kaybı geçtiği an yanıyor; eşik değeri g_eşik olarak sağdaki kutuda.',
  },

  sisman: {
    id: 'sisman',
    baslik: 'SAHNE · ŞİŞMAN KISA, SISKA UZUN',
    cumle: 'Kendiliğinden salınan ışık her yöne gider; yalnız ortamın boyunca giden ışınlar yeterince kazanç görür. Ortam ne kadar ince ve uzunsa demet o kadar dar çıkar.',
    kaydiricilar: [{ ad: 'oran', etiket: 'L_sat / d_a', min: 1, max: 1000, adim: 0.01, deger: 100, log: true }],
    not: 'Gri çizgiler yana kaçan, mavi çizgiler ortamın boyunca giden ışınlar. Işınlar rastgele seçildi; gerçek oranlar HUD’da.',
  },

  doyum: {
    id: 'doyum',
    baslik: 'SAHNE · DOYUMA ULAŞMA SÜRESİ',
    cumle: 'Çok geçişli kovukta ışık her geçişte g·L kadar büyür; I_sat’a ulaşmak için m = 12 / (g_th L) geçiş gerekir. Kazanç bu süre boyunca durmalı.',
    kaydiricilar: [
      { ad: 'x', etiket: 'Kazanç g / g_th (tablo)', min: 0.3, max: 3, adim: 0.05, deger: 1 },
      { ad: 'd', etiket: 'Ayna aralığı d', min: 0.02, max: 5, adim: 0.01, deger: 0.2, log: true },
      { ad: 'hedef', etiket: 'Hedef g·m·L', min: 7, max: 17, adim: 0.5, deger: 12 },
      { ad: 'tp', etiket: 'Kazanç süresi (darbeli pompa)', min: 1e-9, max: 1e-5, adim: 0.01, deger: 3e-8, log: true },
    ],
    dugmeler: [{ ad: 'bastan', etiket: 'Baştan' }],
    not: 'Aynalardaki kayıplar bu sahnede yok sayıldı (notlardaki gibi). Kazanç süresi, pompanın kazancı açık tuttuğu süre; bitince ışık büyümeyi bırakıyor.',
  },
};
