// Anlatı oynatıcısına (<Anlati>) takılan görsellerin ortak arayüzü.
// Yeni görsel: bu klasöre <ad>.ts dosyası, içinde `export const kur: GorselKur`.
// MDX'te <Anlati gorsel="<ad>"> yazınca oynatıcı dosyayı sadece o sayfada yükler.

export interface Gorsel {
  /**
   * n'inci adıma geç (0'dan sayılır). durum: <Adim durum={...}> ile verilen veri (yoksa undefined).
   * gecisli: false ise beklemeden son haline geç (sayfa açılışı, adrese göre atlama).
   */
  adimaGit(n: number, durum: unknown, gecisli: boolean): void;
  /** Formülde bir parçanın üstüne gelindi (id) ya da çıkıldı (null): sahnede karşılığını parlat. İsteğe bağlı. */
  vurgula?(id: string | null): void;
  yokEt?(): void;
}

export interface GorselAyar {
  adimSayisi: number;
  /** Anlatının HUD kutularının konacağı yer (görsel isterse kullanır; boşsa gizli kalır). */
  hud: HTMLElement;
  /** Sahnede bir nesnenin üstüne gelince formüldeki parçayı parlatır (null: söndür). */
  parcaVurgula(id: string | null): void;
}

export type GorselKur = (kap: HTMLElement, ayar: GorselAyar) => Gorsel | Promise<Gorsel>;
