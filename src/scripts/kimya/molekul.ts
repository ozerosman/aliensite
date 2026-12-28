// Molekül geometrisi (VSEPR) saf hesabı: cift-itme.ts üstüne kurulur.
// Yalnız çift ağırlığı q > 1 bir model kabulüdür (varsayılan 1,15).
// 5 ve 6 çiftte yerel dengeye takılmamak için yalnız çiftlerin olası tüm konumları denenir,
// en düşük enerjili yerleşim seçilir.
import { acilar, adim, ciftAcisi, enerji, otur, type Nokta } from './cift-itme.ts';

export const VARSAYILAN_Q = 1.15;

export interface HazirMolekul {
  formul: string;
  ad: string;
  bag: number;
  yalniz: number;
  sekil: string;
}

export const HAZIR_MOLEKULLER: readonly HazirMolekul[] = [
  { formul: 'CO₂', ad: 'Karbondioksit', bag: 2, yalniz: 0, sekil: 'doğrusal' },
  { formul: 'BF₃', ad: 'Bor triflorür', bag: 3, yalniz: 0, sekil: 'düzlem üçgen' },
  { formul: 'SO₂', ad: 'Kükürt dioksit', bag: 2, yalniz: 1, sekil: 'bükük' },
  { formul: 'CH₄', ad: 'Metan', bag: 4, yalniz: 0, sekil: 'dörtyüzlü' },
  { formul: 'NH₃', ad: 'Amonyak', bag: 3, yalniz: 1, sekil: 'üçgen piramit' },
  { formul: 'H₂O', ad: 'Su', bag: 2, yalniz: 2, sekil: 'bükük' },
  { formul: 'PCl₅', ad: 'Fosfor pentaklorür', bag: 5, yalniz: 0, sekil: 'üçgen çift piramit' },
  { formul: 'SF₄', ad: 'Kükürt tetraflorür', bag: 4, yalniz: 1, sekil: 'tahterevalli' },
  { formul: 'ClF₃', ad: 'Klor triflorür', bag: 3, yalniz: 2, sekil: 'T biçimli' },
  { formul: 'XeF₂', ad: 'Ksenon diflorür', bag: 2, yalniz: 3, sekil: 'doğrusal' },
  { formul: 'SF₆', ad: 'Kükürt hekzaflorür', bag: 6, yalniz: 0, sekil: 'sekizyüzlü' },
  { formul: 'BrF₅', ad: 'Brom pentaflorür', bag: 5, yalniz: 1, sekil: 'kare piramit' },
  { formul: 'XeF₄', ad: 'Ksenon tetraflorür', bag: 4, yalniz: 2, sekil: 'kare düzlem' },
];

const SEKIL_TABLO: Readonly<Record<string, string>> = {
  '2/0': 'doğrusal',
  '3/0': 'düzlem üçgen',
  '2/1': 'bükük',
  '4/0': 'dörtyüzlü',
  '3/1': 'üçgen piramit',
  '2/2': 'bükük',
  '5/0': 'üçgen çift piramit',
  '4/1': 'tahterevalli',
  '3/2': 'T biçimli',
  '2/3': 'doğrusal',
  '6/0': 'sekizyüzlü',
  '5/1': 'kare piramit',
  '4/2': 'kare düzlem',
};

/** Bağ ve ortaklanmamış (yalnız) çift sayısından molekül geometrisinin adını verir. */
export function sekilAdi(bag: number, yalniz: number): string {
  const anahtar = `${bag}/${yalniz}`;
  if (anahtar in SEKIL_TABLO) return SEKIL_TABLO[anahtar];
  if (bag <= 0) return 'merkez atom';
  if (bag === 1) return 'tek bağ';
  return 'özel dizilim';
}

/** Verilen (bağ, yalnız) bileşimi hazır moleküllerden birine karşılık geliyorsa onu döndürür. */
export function molekulBul(bag: number, yalniz: number): HazirMolekul | undefined {
  return HAZIR_MOLEKULLER.find((m) => m.bag === bag && m.yalniz === yalniz);
}

/** n = 5 (üçgen çift piramit) ve n = 6 (sekizyüzlü) için başlangıç ideal iskeletleri. */
function iskelet(n: number): Nokta[] {
  if (n === 5) {
    const a = (2 * Math.PI) / 3;
    return [
      [0, 0, 1],
      [0, 0, -1],
      [1, 0, 0],
      [Math.cos(a), Math.sin(a), 0],
      [Math.cos(2 * a), Math.sin(2 * a), 0],
    ];
  }
  if (n === 6) {
    return [
      [0, 0, 1],
      [0, 0, -1],
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
    ];
  }
  return otur(n, undefined, 7);
}

/** [0..n-1] arasından k elemanlı tüm kombinasyonları üretir. */
function kombinasyonlar(n: number, k: number): number[][] {
  const sonuc: number[][] = [];
  const secili: number[] = [];
  function gez(bas: number) {
    if (secili.length === k) {
      sonuc.push([...secili]);
      return;
    }
    for (let i = bas; i <= n - (k - secili.length); i++) {
      secili.push(i);
      gez(i + 1);
      secili.pop();
    }
  }
  gez(0);
  return sonuc;
}

/** Verilen başlangıç yerleşimini `adim` ile yerel minimuma oturtur. */
function gevset(baslangic: readonly Nokta[], agirlik: readonly number[]): { noktalar: Nokta[]; E: number } {
  let P = baslangic.map((p) => [...p] as Nokta);
  let E = enerji(P, agirlik);
  let dt = 0.25;
  for (let i = 0; i < 600; i++) {
    const yeni = adim(P, agirlik, dt);
    const yeniE = enerji(yeni, agirlik);
    const fark = E - yeniE;
    P = yeni;
    E = yeniE;
    if (fark < 1e-13) break;
    dt = Math.min(1.2, dt * 1.05);
  }
  return { noktalar: P, E };
}

export interface YerlesimSonuc {
  /** İlk `bag` eleman bağ çifti (ağırlık 1), sonraki `yalniz` eleman yalnız çift (ağırlık q). */
  noktalar: Nokta[];
  /** Her noktanın itme ağırlığı (bağ: 1, yalnız çift: q). */
  agirlik: number[];
  /** Bağ çiftleri arasındaki bütün açılar (derece, küçükten büyüğe). */
  bagAcilari: number[];
  /** Yalnız çiftler arasındaki bütün açılar (derece, küçükten büyüğe). */
  yalnizAcilari: number[];
  /** Toplam itme enerjisi. */
  enerji: number;
}

/**
 * Verilen bağ ve yalnız çift sayıları için en düşük enerjili 3B yerleşimi hesaplar.
 * İlk `bag` nokta bağ çifti, sonraki `yalniz` nokta ortaklanmamış (yalnız) çifttir.
 * 5 ve 6 çiftte yalnız çiftlerin olası tüm yerleştirmeleri denenir, en düşük enerjili seçilir.
 */
export function yerlestir(bag: number, yalniz: number, q = VARSAYILAN_Q, tohum = 11): YerlesimSonuc {
  const b = Math.max(0, Math.min(6, Math.round(bag)));
  const y = Math.max(0, Math.min(6 - b, Math.round(yalniz)));
  const n = b + y;
  const agirlik: number[] = [
    ...Array<number>(b).fill(1),
    ...Array<number>(y).fill(Math.max(1, q)),
  ];

  if (n === 0) {
    return { noktalar: [], agirlik: [], bagAcilari: [], yalnizAcilari: [], enerji: 0 };
  }
  if (n === 1) {
    return { noktalar: [[0, 0, 1]], agirlik, bagAcilari: [], yalnizAcilari: [], enerji: 0 };
  }

  let enIyiP: Nokta[] = [];
  let enIyiE = Infinity;

  if ((n === 5 || n === 6) && y > 0 && b > 0) {
    // Olası tüm (n seç y) yalnız çift konumlarını dene, her birini gevşet, en düşük enerjiliyi seç
    const baz = iskelet(n);
    const secimler = kombinasyonlar(n, y);
    for (const yalnizIndeksler of secimler) {
      const ySet = new Set(yalnizIndeksler);
      const aday: Nokta[] = [];
      for (let i = 0; i < n; i++) {
        if (!ySet.has(i)) aday.push(baz[i]);
      }
      for (const yi of yalnizIndeksler) {
        aday.push(baz[yi]);
      }
      // Simetri kırılması için çok küçük deterministik dürtme + gevşetme
      const durtulmus: Nokta[] = aday.map((p, idx) => [
        p[0] + 1e-4 * Math.sin(idx * 2.1 + 0.3),
        p[1] + 1e-4 * Math.cos(idx * 3.7 + 0.7),
        p[2] + 1e-4 * Math.sin(idx * 1.3 + 1.1),
      ]);
      const r = gevset(durtulmus, agirlik);
      if (r.E < enIyiE) {
        enIyiE = r.E;
        enIyiP = r.noktalar;
      }
    }
  } else {
    enIyiP = otur(n, agirlik, tohum);
    enIyiE = enerji(enIyiP, agirlik);
  }

  const bagNoktalar = enIyiP.slice(0, b);
  const yalnizNoktalar = enIyiP.slice(b);
  return {
    noktalar: enIyiP,
    agirlik,
    bagAcilari: acilar(bagNoktalar),
    yalnizAcilari: acilar(yalnizNoktalar),
    enerji: enIyiE,
  };
}

/**
 * Bağ noktaları arasında gösterilecek en küçük (temsili) açı çiftinin indekslerini ve açısını döndürür.
 * En az 2 bağ yoksa null döner.
 */
export function temsilciBagAcisi(
  noktalar: readonly Nokta[],
  bagSayisi: number,
): { i: number; j: number; aci: number } | null {
  if (bagSayisi < 2) return null;
  let enIyiI = 0;
  let enIyiJ = 1;
  let enKucuk = ciftAcisi(noktalar[0], noktalar[1]);
  for (let i = 0; i < bagSayisi; i++) {
    for (let j = i + 1; j < bagSayisi; j++) {
      const a = ciftAcisi(noktalar[i], noktalar[j]);
      if (a < enKucuk) {
        enKucuk = a;
        enIyiI = i;
        enIyiJ = j;
      }
    }
  }
  return { i: enIyiI, j: enIyiJ, aci: enKucuk };
}
