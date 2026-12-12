// Araç kabuğunun (Arac.astro) betik tarafı: aracın o anki girdisini adrese yazmak ve okumak.
//
// Araç kendi sayfasında (/tezgah/<arac>/) açıksa girdi sayfanın adresine yazılır: bağlantıyı
// kopyalayan aynı görünümü açar. Bir ders sayfasına gömülüyse adres değişmez (o sayfada başka
// araçlar ve türetmeler de var); girdi "Tek başına aç" bağlantısına yazılır, tıklayınca taşınır.

export interface KabukDurum {
  /** Araç kendi sayfasında mı? */
  tekBasina: boolean;
  /** Adresteki girdi (sadece tek başınayken; gömülüyken null). */
  oku(): URLSearchParams | null;
  /** O anki girdiyi adrese (ya da "Tek başına aç" bağlantısına) yazar. */
  yaz(p: URLSearchParams): void;
}

export function kabuk(kok: HTMLElement): KabukDurum {
  const k = kok.closest<HTMLElement>('[data-arac]');
  const tekBasina = !!k?.hasAttribute('data-tek');
  const bag = k?.querySelector<HTMLAnchorElement>('[data-tek-basina]');
  const temel = bag?.getAttribute('href')?.split('?')[0] ?? '';
  // Sürüklerken her karede yazmamak için kısa bir bekleme (tarayıcılar sık adres değişimini kısıyor)
  let zaman = 0;
  return {
    tekBasina,
    oku: () => (tekBasina ? new URLSearchParams(location.search) : null),
    yaz(p) {
      clearTimeout(zaman);
      zaman = window.setTimeout(() => {
        const q = p.toString();
        if (tekBasina) history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash);
        else if (bag) bag.href = temel + (q ? '?' + q : '');
      }, 200);
    },
  };
}

/** "1.2,-0.5,3" → [1.2, -0.5, 3]; bozuksa null. */
export function sayilarOku(s: string | null | undefined, adet = 3): number[] | null {
  if (!s) return null;
  const a = s.split(',').map(Number);
  return a.length === adet && a.every(Number.isFinite) ? a : null;
}

/** Sayıları adrese kısa yaz: 3 basamak, sondaki sıfırlar atılır. */
export const sayilarYaz = (a: number[]) => a.map((x) => +x.toFixed(3)).join(',');
