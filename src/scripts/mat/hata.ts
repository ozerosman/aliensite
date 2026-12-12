// Matematik motorunun hata türü. Her hata ifadenin hangi karakterlerinde olduğunu bilir;
// goster() ifadenin altına ^^^ çizerek yeri gösterir:
//
//   sin(x)) + 2
//         ^
//   Fazladan ')': bu parantezin açılışı yok.

export class MatHata extends Error {
  /** Hatanın başladığı karakter (0'dan sayılır). */
  bas: number;
  /** Hatanın bittiği karakter (dahil değil). */
  son: number;
  /** Hatanın bulunduğu ifade (yer göstermek için). */
  ifade: string;

  constructor(mesaj: string, bas = 0, son = bas + 1, ifade = '') {
    super(mesaj);
    this.name = 'MatHata';
    this.bas = bas;
    this.son = Math.max(son, bas + 1);
    this.ifade = ifade;
  }

  /** İfade + altında ^^^ + mesaj, üç satır. Kod bloğunda ya da <pre> içinde göster. */
  goster(): string {
    if (!this.ifade) return this.message;
    const isaret = ' '.repeat(this.bas) + '^'.repeat(Math.min(this.son, this.ifade.length + 1) - this.bas);
    return `${this.ifade}\n${isaret}\n${this.message}`;
  }
}

/** İki kelime arasındaki düzenleme uzaklığı (yazım hatasına öneri bulmak için). */
export function uzaklik(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Adaylar içinde en yakın kelime (en fazla 2 harf farkla); yoksa undefined. */
export function oner(kelime: string, adaylar: Iterable<string>): string | undefined {
  let enIyi: string | undefined;
  let enAz = 3;
  for (const a of adaylar) {
    const u = uzaklik(kelime.toLowerCase(), a.toLowerCase());
    if (u < enAz) [enIyi, enAz] = [a, u];
  }
  return enIyi;
}
