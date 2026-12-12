// Sözcük çözümleyici (lexer): ifade metnini parçalara (sayı, ad, işleç, parantez) böler.
// Her parça metindeki yerini (bas, son) taşır; hatalar bu yerle gösterilir.
import { MatHata } from './hata.ts';

export type ParcaTur = 'sayi' | 'ad' | 'islec' | 'ac' | 'kapa' | 'kac' | 'kkapa' | 'virgul' | 'son';

export interface Parca {
  tur: ParcaTur;
  /** Parçanın metni ('sin', '3.5', '+'); sayılarda değer ayrıca `deger`de. */
  metin: string;
  deger?: number;
  bas: number;
  son: number;
  /** Parçadan önce boşluk var mı (sin x ile sin(x) ayrımı için). */
  boslukOnce: boolean;
}

// Aynı anlama gelen farklı yazımlar tek biçime çevrilir.
const ESDEGER: Record<string, string> = {
  '−': '-', // Unicode eksi
  '–': '-',
  '·': '*',
  '×': '*',
  '÷': '/',
};

const SAYI = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;
const AD = /^[\p{L}_][\p{L}\p{N}_]*'*/u;

export function sozcukle(ifade: string): Parca[] {
  const parcalar: Parca[] = [];
  let i = 0;
  let bosluk = false;
  while (i < ifade.length) {
    const k = ifade[i];
    if (/\s/.test(k)) {
      i++;
      bosluk = true;
      continue;
    }
    const kalan = ifade.slice(i);
    const ekle = (tur: ParcaTur, metin: string, uzunluk = metin.length, deger?: number) => {
      parcalar.push({ tur, metin, deger, bas: i, son: i + uzunluk, boslukOnce: bosluk });
      i += uzunluk;
      bosluk = false;
    };

    let m = kalan.match(SAYI);
    if (m) {
      // "2e" gibi yarım üslü yazımı yakala: 2e3 sayıdır, 2e ise 2·e (Euler sayısı) olsun.
      ekle('sayi', m[0], m[0].length, Number(m[0]));
      continue;
    }
    m = kalan.match(AD);
    if (m) {
      ekle('ad', m[0]);
      continue;
    }
    if (kalan.startsWith('**')) {
      ekle('islec', '^', 2);
      continue;
    }
    const tek = ESDEGER[k] ?? k;
    if ('+-*/^!'.includes(tek)) ekle('islec', tek, 1);
    else if (tek === '(') ekle('ac', '(');
    else if (tek === ')') ekle('kapa', ')');
    else if (tek === '[') ekle('kac', '[');
    else if (tek === ']') ekle('kkapa', ']');
    else if (tek === ',' || tek === ';') ekle('virgul', ',');
    else throw new MatHata(`Bu karakteri tanımıyorum: '${k}'.`, i, i + 1, ifade);
  }
  parcalar.push({ tur: 'son', metin: '', bas: ifade.length, son: ifade.length + 1, boslukOnce: bosluk });
  return parcalar;
}
