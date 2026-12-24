// LED fiziği: çip malzemeleri, foton enerjisi, ileri gerilim ve seri direnç. Saf hesap; DOM ve Three yok.
//
// Sayılar 5 mm'lik, 20 mA'de çalışan tipik LED'lerin datasheet aralıklarından (tipik değerler, tek bir parça
// numarası değil). Gerçek parçada ±0,2 V fark olağandır; her çip için aralık da tutuluyor.

/** h·c, eV·nm cinsinden: E[eV] = 1239,84 / λ[nm]. */
export const HC_EV_NM = 1239.84198;
/** Oda sıcaklığında (300 K) kT/q, volt. */
export const VT = 0.025852;

export interface CipTipi {
  id: string;
  ad: string;
  /** Tepe dalga boyu (nm). Beyaz LED'de çipin (mavi) dalga boyu; ışığın geri kalanını fosfor yapar. */
  dalga: number;
  /** Çipin yarı iletken malzemesi. */
  malzeme: string;
  /** 20 mA'de tipik ileri gerilim (V) ve datasheet aralığı. */
  vf: number;
  vfAralik: [number, number];
  /** Ekranda çizilecek renk (sRGB; tek dalga boyu ekranda tam gösterilemez, görünüşe yakın seçildi). */
  renk: string;
  /** Göz görür mü? Kızılötesi görünmez; telefon kamerası görür. */
  gorunur: boolean;
  /** Beyaz: mavi çip + sarı fosfor. */
  fosfor?: boolean;
  /** Tek cümlelik not. */
  not: string;
}

export const CIPLER: CipTipi[] = [
  { id: 'ir', ad: 'Kızılötesi', dalga: 940, malzeme: 'GaAs / AlGaAs', vf: 1.3, vfAralik: [1.2, 1.5], renk: '#c9a8ff', gorunur: false,
    not: 'Göz görmez; kumandalarda kullanılır. Telefon kamerası mor-beyaz bir ışık olarak görür.' },
  { id: 'kirmizi', ad: 'Kırmızı', dalga: 630, malzeme: 'AlGaInP', vf: 2.0, vfAralik: [1.8, 2.2], renk: '#ff3b30', gorunur: true,
    not: 'En düşük gerilimli görünür renk: foton enerjisi en küçük.' },
  { id: 'turuncu', ad: 'Turuncu', dalga: 605, malzeme: 'AlGaInP', vf: 2.05, vfAralik: [1.9, 2.2], renk: '#ff8a1f', gorunur: true,
    not: 'Kırmızıyla aynı malzeme ailesi; bant aralığı biraz daha geniş.' },
  { id: 'sari', ad: 'Sarı', dalga: 590, malzeme: 'AlGaInP', vf: 2.1, vfAralik: [1.9, 2.3], renk: '#ffd21f', gorunur: true,
    not: 'Aynı AlGaInP ailesinin kısa dalga boylu ucu.' },
  { id: 'yesil-gap', ad: 'Yeşil (klasik)', dalga: 568, malzeme: 'GaP:N', vf: 2.2, vfAralik: [2.0, 2.4], renk: '#8dff3a', gorunur: true,
    not: 'Eski tip yeşil: sarıya yakın, düşük gerilimli.' },
  { id: 'yesil-ingan', ad: 'Yeşil (parlak)', dalga: 525, malzeme: 'InGaN', vf: 3.2, vfAralik: [2.9, 3.6], renk: '#19ff7a', gorunur: true,
    not: 'Aynı ad, başka malzeme: renk adı gerilimi söylemez, foton enerjisi ve malzeme söyler.' },
  { id: 'mavi', ad: 'Mavi', dalga: 470, malzeme: 'InGaN', vf: 3.2, vfAralik: [2.9, 3.5], renk: '#2f6bff', gorunur: true,
    not: 'Görünür renklerde foton enerjisi en yüksek olanlardan: yaklaşık 2,6 eV.' },
  { id: 'mor', ad: 'Mor / yakın morötesi', dalga: 395, malzeme: 'InGaN / GaN', vf: 3.4, vfAralik: [3.1, 3.8], renk: '#9b4dff', gorunur: true,
    not: 'Fotonu 3 eV üstünde: ışığı gözle çok zayıf, floresan boyaları parlatır.' },
  { id: 'beyaz', ad: 'Beyaz', dalga: 450, malzeme: 'InGaN + YAG:Ce fosfor', vf: 3.2, vfAralik: [2.9, 3.6], renk: '#f4f7ff', gorunur: true, fosfor: true,
    not: 'Çip mavi (450 nm) ışık verir; üstündeki sarı fosfor mavinin bir kısmını sarıya çevirir, ikisi beyaza karışır.' },
];

export const cipBul = (id: string): CipTipi => CIPLER.find((c) => c.id === id) ?? CIPLER[1];

/** Foton enerjisi (eV): E = hc/λ. */
export const fotonEnerjisi = (nm: number): number => HC_EV_NM / nm;

/**
 * İleri gerilimin akıma bağlılığı (tipik modelleme): V(I) = V20 + n·kT/q·ln(I/20 mA) + R_s·(I − 20 mA).
 * n ≈ 2 (ideallik çarpanı) ve R_s ≈ 5 Ω alınır; her ikisi de parçadan parçaya değişir. i amper, dönen volt.
 * 0'a yakın akımda formül −∞'a gitmesin diye en az 10 µA kullanılır.
 */
export function ileriGerilim(vf20: number, i: number, n = 2, rs = 5): number {
  const a = Math.max(i, 1e-5);
  return vf20 + n * VT * Math.log(a / 0.02) + rs * (a - 0.02);
}

export const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];

/** r'den büyük ya da ona eşit en küçük E12 değeri (akım hedeften fazla olmasın diye yukarı yuvarlanır). */
export function e12Ust(r: number): number {
  if (!(r > 0)) return NaN;
  const us = Math.floor(Math.log10(r) + 1e-9);
  const m = r / 10 ** us;
  for (const d of E12) if (d >= m * (1 - 1e-9)) return +(d * 10 ** us).toPrecision(3);
  return +(E12[0] * 10 ** (us + 1)).toPrecision(3);
}

export interface DirencSonucu {
  gecerli: boolean;
  /** O akımda LED'in uçlarındaki gerilim. */
  vf: number;
  /** Hesaplanan direnç (Ω): R = (V_kaynak − V_f) / I. */
  r: number;
  /** Direncin seçilen standart (E12) değeri ve onunla gerçekte akan akım. */
  rE12: number;
  iGercek: number;
  /** Dirençte harcanan güç (W) ve LED'de harcanan güç (W), standart değerle. */
  pDirenc: number;
  pLed: number;
}

/** Verilen kaynak, çip ve hedef akım (A) için seri direnç. */
export function seriDirenc(kaynak: number, vf20: number, i: number): DirencSonucu {
  const vf = ileriGerilim(vf20, i);
  if (!(kaynak > vf) || !(i > 0)) {
    return { gecerli: false, vf, r: NaN, rE12: NaN, iGercek: 0, pDirenc: 0, pLed: 0 };
  }
  const r = (kaynak - vf) / i;
  const rE12 = e12Ust(r);
  const iG = akimBul(kaynak, rE12, vf20);
  return { gecerli: true, vf, r, rE12, iGercek: iG, pDirenc: iG * iG * rE12, pLed: iG * ileriGerilim(vf20, iG) };
}

/** Kaynak ve seri direnç verilince devreden geçen akım (A): V_kaynak = V_f(I) + I·R. Çözüm ikiye bölme ile. */
export function akimBul(kaynak: number, r: number, vf20: number): number {
  const f = (i: number) => ileriGerilim(vf20, i) + i * r - kaynak;
  let lo = 1e-5;
  let hi = Math.max(1, kaynak / Math.max(r, 1e-3));
  if (f(lo) > 0) return 0; // kaynak LED'i bile yakamıyor
  for (let k = 0; k < 80; k++) {
    const m = (lo + hi) / 2;
    if (f(m) > 0) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
}

/** Göreli ışık çıkışı: 20 mA'de 1. Yaklaşık doğrusal; yüksek akımda verim düşer, burada modellenmedi. */
export const goreliParlaklik = (i: number): number => i / 0.02;

/** 5 mm LED'de tipik sürekli akım sınırı (A): ~30 mA. Anma (çalışma) akımı 20 mA. */
export const AKIM_ANMA = 0.02;
export const AKIM_SINIR = 0.03;
