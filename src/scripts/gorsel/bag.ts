// FORMÜL–SAHNE BAĞI (v0.11). Bir kapsamın (data-bag taşıyan öğe: araç kabuğu ya da anlatı)
// içindeki formül parçaları ile sahne nesneleri aynı kimlikle konuşur:
//   - formülde bir parçanın üstüne gelince kapsama "parca" olayı yayılır → sahne parlatır;
//   - sahnede bir nesnenin üstüne gelince sahne parcaVurgula() çağırır → formülde parça parlar.
// Bir sayfada birden fazla araç olabilir; her biri kendi kapsamında kalır.

export interface ParcaOlayi {
  id: string | null;
}

/** Kapsamdaki bütün formül parçalarını dinler (sonradan eklenen parçalar dahil). */
export function parcaBagla(kapsam: HTMLElement): void {
  if (kapsam.dataset.bagKuruldu) return;
  kapsam.dataset.bagKuruldu = '1';
  let simdiki: string | null = null;
  const yay = (id: string | null) => {
    if (id === simdiki) return;
    simdiki = id;
    parcaVurgula(kapsam, id);
    kapsam.dispatchEvent(new CustomEvent<ParcaOlayi>('parca', { detail: { id } }));
  };
  const parcaOf = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>('[data-parca]') ?? null;
  kapsam.addEventListener('pointerover', (e) => {
    const p = parcaOf(e);
    if (p) yay(p.dataset.parca ?? null);
  });
  kapsam.addEventListener('pointerout', (e) => {
    const p = parcaOf(e);
    const giden = (e as PointerEvent).relatedTarget as Element | null;
    if (p && !p.contains(giden)) yay(null);
  });
  // Dokunmatik: parçaya dokununca aç / kapat
  kapsam.addEventListener('click', (e) => {
    const p = parcaOf(e);
    if (p && (e as PointerEvent).pointerType !== 'mouse') yay(simdiki === p.dataset.parca ? null : p.dataset.parca ?? null);
  });
}

/** Formülde kimliği id olan parçaları parlatır (null: hepsini söndür). */
export function parcaVurgula(kapsam: HTMLElement, id: string | null): void {
  kapsam.querySelectorAll<HTMLElement>('[data-parca]').forEach((p) => p.classList.toggle('parlak', id !== null && p.dataset.parca === id));
}

/** Formülden gelen vurguyu dinler. Dönüş: dinlemeyi bırakan işlev. */
export function parcaDinle(kapsam: HTMLElement, fn: (id: string | null) => void): () => void {
  const h = (e: Event) => fn((e as CustomEvent<ParcaOlayi>).detail.id);
  kapsam.addEventListener('parca', h);
  return () => kapsam.removeEventListener('parca', h);
}

/** Bir öğenin bağ kapsamı (en yakın data-bag; yoksa kendisi). */
export const bagKapsami = (el: HTMLElement): HTMLElement => el.closest<HTMLElement>('[data-bag]') ?? el;
