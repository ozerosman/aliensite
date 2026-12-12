// Fare ve dokunmatik sürükleme, tek arayüzle (Pointer Events).
// Koordinatlar elemanın sol üst köşesine göre CSS pikselidir.

export interface SurukleOlaylari {
  /** Basıldığında. false döndürürse o basış sürüklemeye dönüşmez (ör. boş yere tıklandı). */
  basla?: (x: number, y: number, olay: PointerEvent) => boolean | void;
  /** Basılıyken hareket. dx, dy: bir önceki olaydan bu yana kayma. */
  hareket?: (x: number, y: number, dx: number, dy: number, olay: PointerEvent) => void;
  bitir?: (x: number, y: number, olay: PointerEvent) => void;
  /** Basılı değilken fare gezinmesi (imleç şekli, vurgulama için). */
  gezin?: (x: number, y: number, olay: PointerEvent) => void;
}

/**
 * Elemanı sürüklenebilir yapar. Dokunmatikte sayfa kaymasını sadece eleman üstünde engeller
 * (touch-action: none). Dönen işlev bağları kaldırır.
 */
export function surukle(el: HTMLElement, o: SurukleOlaylari): () => void {
  let basili: number | null = null;
  let sx = 0;
  let sy = 0;
  el.style.touchAction = 'none';

  const konum = (e: PointerEvent): [number, number] => {
    const r = el.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const asagi = (e: PointerEvent) => {
    if (basili !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const [x, y] = konum(e);
    if (o.basla?.(x, y, e) === false) return;
    basili = e.pointerId;
    sx = x;
    sy = y;
    el.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const hareket = (e: PointerEvent) => {
    const [x, y] = konum(e);
    if (basili === e.pointerId) {
      o.hareket?.(x, y, x - sx, y - sy, e);
      sx = x;
      sy = y;
    } else if (basili === null) o.gezin?.(x, y, e);
  };
  const yukari = (e: PointerEvent) => {
    if (basili !== e.pointerId) return;
    basili = null;
    const [x, y] = konum(e);
    o.bitir?.(x, y, e);
  };
  el.addEventListener('pointerdown', asagi);
  el.addEventListener('pointermove', hareket);
  el.addEventListener('pointerup', yukari);
  el.addEventListener('pointercancel', yukari);
  return () => {
    el.removeEventListener('pointerdown', asagi);
    el.removeEventListener('pointermove', hareket);
    el.removeEventListener('pointerup', yukari);
    el.removeEventListener('pointercancel', yukari);
  };
}
