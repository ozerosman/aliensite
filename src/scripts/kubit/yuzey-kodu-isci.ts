// YÜZEY KODU Web Worker'ı: d = 3, 5, 7, 9 için mantıksal hata - fiziksel hata eğrilerini
// ana iş parçacığını kilitlemeden hesaplar (2B hatasız ölçüm ve 3B hatalı ölçüm kipleri).
import {
  d3TamMantiksalHata,
  monteCarlo2B,
  monteCarlo3B,
  yuzeyKoduKur,
  type YuzeyKoduYapi,
} from './yuzey-kodu';

export type EslestirmeKipi = '2b' | '3b';

export interface IsciIstek {
  tip: 'hesapla';
  isId: number;
  kip: EslestirmeKipi;
}

export interface EgriSonuc {
  d: number;
  pDegerler: number[];
  hataOranlari: number[];
}

export interface IsciYanit {
  tip: 'egri' | 'bitti';
  isId: number;
  kip: EslestirmeKipi;
  egri?: EgriSonuc;
}

const P_2B = [0.01, 0.025, 0.04, 0.055, 0.07, 0.085, 0.095, 0.103, 0.112, 0.125, 0.145, 0.17];
const P_3B = [0.005, 0.01, 0.015, 0.02, 0.024, 0.028, 0.032, 0.036, 0.042, 0.05];

const yapilar: Record<number, YuzeyKoduYapi> = {
  3: yuzeyKoduKur(3),
  5: yuzeyKoduKur(5),
  7: yuzeyKoduKur(7),
  9: yuzeyKoduKur(9),
};

const onbellek = new Map<string, EgriSonuc[]>();

self.onmessage = (e: MessageEvent<IsciIstek>) => {
  const m = e.data;
  if (m.tip !== 'hesapla') return;

  const hazir = onbellek.get(m.kip);
  if (hazir) {
    for (const egri of hazir) {
      const yanit: IsciYanit = { tip: 'egri', isId: m.isId, kip: m.kip, egri };
      self.postMessage(yanit);
    }
    self.postMessage({ tip: 'bitti', isId: m.isId, kip: m.kip } satisfies IsciYanit);
    return;
  }

  const pListe = m.kip === '2b' ? P_2B : P_3B;
  const ds = [3, 5, 7, 9];
  const biriken: EgriSonuc[] = [];

  for (const d of ds) {
    const yapi = yapilar[d];
    const oranlar: number[] = [];
    for (let i = 0; i < pListe.length; i++) {
      const p = pListe[i];
      if (m.kip === '2b') {
        if (d === 3) {
          oranlar.push(d3TamMantiksalHata(p));
        } else {
          const deneme = d === 9 ? 1600 : d === 7 ? 2400 : 3200;
          oranlar.push(monteCarlo2B(yapi, p, deneme, 3800 + d * 100 + i));
        }
      } else {
        const deneme = d === 9 ? 450 : d === 7 ? 700 : d === 5 ? 1100 : 1600;
        oranlar.push(monteCarlo3B(yapi, p, deneme, 4800 + d * 100 + i));
      }
    }
    const egri: EgriSonuc = { d, pDegerler: pListe.slice(), hataOranlari: oranlar };
    biriken.push(egri);
    const yanit: IsciYanit = { tip: 'egri', isId: m.isId, kip: m.kip, egri };
    self.postMessage(yanit);
  }

  onbellek.set(m.kip, biriken);
  self.postMessage({ tip: 'bitti', isId: m.isId, kip: m.kip } satisfies IsciYanit);
};
