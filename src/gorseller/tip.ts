// Türetme oynatıcısına takılan görsellerin ortak arayüzü.
// Yeni görsel: bu klasöre <ad>.ts dosyası, içinde `export const kur: GorselKur`.
// MDX'te <Turetme gorsel="<ad>"> yazınca oynatıcı dosyayı sadece o sayfada yükler.

export interface Gorsel {
  /**
   * n'inci adıma geç (0'dan sayılır). durum: <Adim durum={...}> ile verilen veri (yoksa undefined).
   * gecisli: false ise beklemeden son haline geç (sayfa açılışı, adrese göre atlama).
   */
  adimaGit(n: number, durum: unknown, gecisli: boolean): void;
  yokEt?(): void;
}

export type GorselKur = (kap: HTMLElement, ayar: { adimSayisi: number }) => Gorsel | Promise<Gorsel>;
