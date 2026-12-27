// Küçültülmüş araçlarda fare. CSS `zoom` ile küçültülen bir aracın içinde clientWidth küçülmemiş, getBoundingClientRect ve clientX küçülmüş
// değer verir; araçların kimi oranla, kimi doğrudan pikselle hesap yapar. İkisi de doğru çalışsın diye, [data-yzy-olcek] içindeki öğeler için
// hem kutu hem fare konumu aracın küçülmemiş ölçüsüne çevrilir. Yüzey kapanınca eski hâline döner.
type Kutu = { left: number; top: number };
let kurulu = false, asilCtm: typeof SVGGraphicsElement.prototype.getScreenCTM, asil: typeof Element.prototype.getBoundingClientRect, basili: HTMLElement | null = null; const alan: Record<string, PropertyDescriptor> = {};
const bul = (e: EventTarget | null) => (e instanceof Element ? (e.closest('[data-yzy-olcek]') as HTMLElement | null) : null);
/** Ekrandaki gerçek yeri (küçültme sayılmış hâli) */
export const gercekKutu = (e: Element): DOMRect => (kurulu ? asil : Element.prototype.getBoundingClientRect).call(e);
const cevir = (o: HTMLElement, v: number, eks: keyof Kutu) => { const f = asil.call(o)[eks]; return f + (v - f) / Number(o.dataset.yzyOlcek); };
export function olcekKur() {
  if (kurulu) return; kurulu = true; asil = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () { const r = asil.call(this), o = this.closest('[data-yzy-olcek]') as HTMLElement | null; if (!o) return r; const k = Number(o.dataset.yzyOlcek); return new DOMRect(cevir(o, r.left, 'left'), cevir(o, r.top, 'top'), r.width / k, r.height / k); };
  // SVG araçları (Laboratuvar) fareyi getScreenCTM ile çevirir: o da aynı küçülmemiş ölçüye geçer
  asilCtm = SVGGraphicsElement.prototype.getScreenCTM; SVGGraphicsElement.prototype.getScreenCTM = function () { const m = asilCtm.call(this), o = this.closest('[data-yzy-olcek]') as HTMLElement | null; if (!m || !o) return m; const k = Number(o.dataset.yzyOlcek); m.a /= k; m.b /= k; m.c /= k; m.d /= k; m.e = cevir(o, m.e, 'left'); m.f = cevir(o, m.f, 'top'); return m; };
  for (const [ad, eks] of [['clientX', 'left'], ['clientY', 'top'], ['x', 'left'], ['y', 'top']] as const) {
    const t = Object.getOwnPropertyDescriptor(MouseEvent.prototype, ad)!; alan[ad] = t;
    Object.defineProperty(MouseEvent.prototype, ad, { configurable: true, enumerable: true, get(this: MouseEvent) { const v = t.get!.call(this) as number, o = basili ?? bul(this.target); return o ? cevir(o, v, eks) : v; } });
  }
  document.addEventListener('pointerdown', bas, true); document.addEventListener('pointerup', birak); document.addEventListener('pointercancel', birak);
}
function bas(e: Event) { basili = bul(e.target); }
function birak() { queueMicrotask(() => (basili = null)); }
export function olcekSok() {
  if (!kurulu) return; kurulu = false; Element.prototype.getBoundingClientRect = asil; SVGGraphicsElement.prototype.getScreenCTM = asilCtm; for (const a in alan) Object.defineProperty(MouseEvent.prototype, a, alan[a]); basili = null;
  document.removeEventListener('pointerdown', bas, true); document.removeEventListener('pointerup', birak); document.removeEventListener('pointercancel', birak);
}
