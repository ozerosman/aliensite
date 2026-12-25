// Teleskop sayfalarının ortak parçası (v0.32.0): seçili alet adreste (?alet=nexstar127) taşınır,
// üç sayfa (iç kesit, göz merceği, bu gece) aynı aleti paylaşır.
import { ALETLER, aletBul, type Alet } from './teleskop-optik';

export const ALET_ANAHTAR = 'alet';

/** Adresteki aleti okur; yoksa ya da tanınmıyorsa NexStar 127 SLT. */
export function aletOku(arama: string = typeof location === 'undefined' ? '' : location.search): Alet {
  const id = new URLSearchParams(arama).get(ALET_ANAHTAR);
  return aletBul(id ?? ALETLER[0].id);
}

/** Aleti adrese yazar (geçmişe yeni kayıt eklemeden) ve sayfadaki teleskop bağlantılarını günceller. */
export function aletYaz(id: string): void {
  const u = new URL(location.href);
  u.searchParams.set(ALET_ANAHTAR, id);
  history.replaceState(history.state, '', u);
  document.querySelectorAll<HTMLAnchorElement>('a[data-alet-bag]').forEach((a) => {
    const h = new URL(a.getAttribute('href') ?? '', location.href);
    h.searchParams.set(ALET_ANAHTAR, id);
    a.setAttribute('href', h.pathname + h.search + h.hash);
  });
}

/** Ondalıklı sayıyı Türkçe virgülle yazar. */
export const tr = (x: number, b = 3) => (Number.isFinite(x) ? String(+x.toPrecision(b)).replace('.', ',').replace('-', '−') : '—');

/** Adresteki herhangi bir anahtarı günceller (geçmişe kayıt eklemeden). */
export function adresYaz(anahtar: string, deger: string | null): void {
  const u = new URL(location.href);
  if (deger == null) u.searchParams.delete(anahtar); else u.searchParams.set(anahtar, deger);
  history.replaceState(history.state, '', u);
}
export const adresOku = (anahtar: string): string | null => new URLSearchParams(location.search).get(anahtar);
