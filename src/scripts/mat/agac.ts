// İfade ağacı ve ayrıştırıcı (parser).
//
// "2*sin(x)^2 + 1" metni önce parçalara, sonra işlem önceliğine göre bir ağaca dönüşür:
//
//            +
//          /   \
//         *     1
//       /   \
//      2     ^
//          /   \
//      sin(x)   2
//
// Öncelik (yüksekten düşüğe): faktöriyel (!), üs (^, sağdan birleşir: 2^3^2 = 2^9),
// başta eksi (-x^2 = -(x^2)), çarpma ve bölme (yan yana yazma da çarpmadır: 2x, 3(x+1)),
// toplama ve çıkarma. Yöntem: Pratt ayrıştırma (her işlecin sola ve sağa "bağlanma gücü" var).
import { MatHata } from './hata.ts';
import { sozcukle, type Parca } from './sozcuk.ts';

interface Yer {
  bas: number;
  son: number;
  /** Kullanıcı bu kısmı parantez içinde yazdı mı. */
  parantez?: boolean;
}
export type Dugum =
  | ({ tur: 'sayi'; deger: number; metin: string } & Yer)
  | ({ tur: 'ad'; ad: string } & Yer)
  | ({ tur: 'tekli'; islec: '-' | '+'; arg: Dugum } & Yer)
  | ({ tur: 'ikili'; islec: '+' | '-' | '*' | '/' | '^'; sol: Dugum; sag: Dugum; ortuk?: boolean } & Yer)
  | ({ tur: 'faktoriyel'; arg: Dugum } & Yer)
  | ({ tur: 'cagri'; ad: string; adYeri: Yer; argumanlar: Dugum[] } & Yer)
  | ({ tur: 'liste'; ogeler: Dugum[] } & Yer);

/** Bağlanma güçleri: [sol, sağ]. Sağ güç soldan büyükse işleç soldan birleşir. */
const GUC: Record<string, [number, number]> = {
  '+': [10, 11],
  '-': [10, 11],
  '*': [20, 21],
  '/': [20, 21],
  '^': [31, 30], // sağdan birleşir
};
const TEKLI_GUC = 25;
const FAKTORIYEL_GUC = 40;

/**
 * İfadeyi ayrıştırır. `fonksiyonAdi(ad)`: bu ad bir fonksiyon mu? (sin(x) çağrı, x(x+1) çarpma)
 */
export function ayristir(ifade: string, fonksiyonAdi: (ad: string) => boolean = () => true): Dugum {
  const p = sozcukle(ifade);
  let i = 0;
  const bak = () => p[i];
  const ilerle = () => p[i++];
  const hata = (mesaj: string, bas: number, son?: number): never => {
    throw new MatHata(mesaj, bas, son, ifade);
  };

  function bekle(tur: Parca['tur'], acilis: Parca, ad: string) {
    const t = bak();
    if (t.tur === tur) return ilerle();
    if (t.tur === 'son') hata(`Kapanmamış ${ad}: '${acilis.metin}' burada açıldı ama kapanmadı.`, acilis.bas, acilis.son);
    return hata(`Burada '${tur === 'kapa' ? ')' : ']'}' ya da ',' bekleniyordu.`, t.bas, t.son);
  }

  /** Değer başlatabilen parça mı? (yan yana yazılan çarpma için) */
  const degerBaslar = (t: Parca) => t.tur === 'sayi' || t.tur === 'ad' || t.tur === 'ac' || t.tur === 'kac';

  function onek(): Dugum {
    const t = ilerle();
    switch (t.tur) {
      case 'sayi':
        return { tur: 'sayi', deger: t.deger!, metin: t.metin, bas: t.bas, son: t.son };
      case 'ad': {
        const n = bak();
        // sin(x) çağrıdır; x(x+1) ise x çarpı (x+1). Fonksiyon adı değilse ve tek harfse çarpma sayılır.
        if (n.tur === 'ac' && !n.boslukOnce && (fonksiyonAdi(t.metin) || t.metin.length > 1)) {
          const ac = ilerle();
          const argumanlar: Dugum[] = [];
          if (bak().tur !== 'kapa') {
            do argumanlar.push(ifadeOku(0));
            while (bak().tur === 'virgul' && ilerle());
          }
          const kapa = bekle('kapa', ac, 'parantez');
          return { tur: 'cagri', ad: t.metin, adYeri: { bas: t.bas, son: t.son }, argumanlar, bas: t.bas, son: kapa.son };
        }
        return { tur: 'ad', ad: t.metin, bas: t.bas, son: t.son };
      }
      case 'islec':
        if (t.metin === '-' || t.metin === '+') {
          if (bak().tur === 'son') hata(`'${t.metin}' işaretinden sonra bir değer bekleniyordu.`, t.bas, t.son);
          const arg = ifadeOku(TEKLI_GUC);
          return { tur: 'tekli', islec: t.metin, arg, bas: t.bas, son: arg.son };
        }
        return hata(`'${t.metin}' işaretinden önce bir değer olmalı.`, t.bas, t.son);
      case 'ac': {
        if (bak().tur === 'kapa') hata('Parantezin içi boş.', t.bas, bak().son);
        const ic = ifadeOku(0);
        const kapa = bekle('kapa', t, 'parantez');
        // Parantez ağaçta ayrı düğüm değil; sadece yeri genişler (hata gösterirken parantez dahil olsun).
        return { ...ic, bas: t.bas, son: kapa.son, parantez: true } as Dugum;
      }
      case 'kac': {
        const ogeler: Dugum[] = [];
        if (bak().tur !== 'kkapa') {
          do ogeler.push(ifadeOku(0));
          while (bak().tur === 'virgul' && ilerle());
        }
        const kapa = bekle('kkapa', t, 'köşeli parantez');
        return { tur: 'liste', ogeler, bas: t.bas, son: kapa.son };
      }
      case 'kapa':
        return hata("Fazladan ')': bu parantezin açılışı yok.", t.bas, t.son);
      case 'kkapa':
        return hata("Fazladan ']': bu köşeli parantezin açılışı yok.", t.bas, t.son);
      case 'virgul':
        return hata("Burada ',' olmamalı.", t.bas, t.son);
      case 'son':
        return hata(ifade.trim() ? 'İfade burada yarım kaldı; bir sayı, değişken ya da parantez bekleniyordu.' : 'İfade boş.', t.bas, t.son);
    }
  }

  function ifadeOku(enAzGuc: number): Dugum {
    let sol = onek();
    for (;;) {
      const t = bak();
      if (t.tur === 'islec' && t.metin === '!') {
        if (FAKTORIYEL_GUC < enAzGuc) break;
        ilerle();
        sol = { tur: 'faktoriyel', arg: sol, bas: sol.bas, son: t.son };
        continue;
      }
      let islec: string;
      let ortuk = false;
      if (t.tur === 'islec') islec = t.metin;
      else if (degerBaslar(t)) {
        islec = '*'; // yan yana yazma: 2x, 3(x+1), (a+b)(a-b)
        ortuk = true;
      } else break;
      const [solGuc, sagGuc] = GUC[islec];
      if (solGuc < enAzGuc) break;
      if (!ortuk) ilerle();
      if (bak().tur === 'son') hata(`'${islec}' işaretinden sonra bir değer bekleniyordu.`, t.bas, t.son);
      const sag = ifadeOku(sagGuc);
      sol = { tur: 'ikili', islec: islec as '+', sol, sag, ortuk: ortuk || undefined, bas: sol.bas, son: sag.son };
    }
    return sol;
  }

  const kok = ifadeOku(0);
  const t = bak();
  if (t.tur !== 'son') {
    if (t.tur === 'kapa') hata("Fazladan ')': bu parantezin açılışı yok.", t.bas, t.son);
    hata(`Burada '${t.metin}' beklenmiyordu.`, t.bas, t.son);
  }
  return kok;
}

/** Ağaçtaki bütün değişken adları (fonksiyon adları hariç). */
export function adlar(d: Dugum, kume = new Set<string>()): Set<string> {
  switch (d.tur) {
    case 'ad':
      kume.add(d.ad);
      break;
    case 'tekli':
    case 'faktoriyel':
      adlar(d.arg, kume);
      break;
    case 'ikili':
      adlar(d.sol, kume);
      adlar(d.sag, kume);
      break;
    case 'cagri':
      d.argumanlar.forEach((a) => adlar(a, kume));
      break;
    case 'liste':
      d.ogeler.forEach((a) => adlar(a, kume));
      break;
  }
  return kume;
}
