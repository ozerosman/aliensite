// ARACI EKRANA SIĞDIRMA (v0.63'te yüzeyin içindeydi, v0.65'te ayrıldı): yüzeydeki adalar ve tezgâhın araç sayfaları kullanır.
export interface Sigan { arac?: HTMLElement; /** Sahne tuvalinin boyu kısaltılınca bozulan araç */ kismaz?: boolean; kisik?: HTMLElement; tuval?: HTMLCanvasElement }
/** Uzun araca yan yana düzen: 1 araç iki sütun, 2 yandaki uzun panel iki sütun. Uygulanamıyorsa false. */
export function duzen(a: Sigan, m: number): boolean {
  const n = a.arac!; n.classList.remove('yzy-iki'); n.querySelectorAll('.yzy-panel2, .yzy-govde2').forEach((x) => x.classList.remove('yzy-panel2', 'yzy-govde2')); if (!m) return true; if (n.matches('.vahiy, .lb') || n.querySelector('[data-seriler]')) return false; // bölünmez: tek parça geniş sahne
  if (m === 1) { if (n.children.length < 3) return false; n.classList.add('yzy-iki'); return true; }
  let en: HTMLElement | null = null; for (const g of [n, ...n.querySelectorAll<HTMLElement>(':scope > *, :scope > * > *')]) { if (getComputedStyle(g).display !== 'grid') continue; for (const c of [...g.children] as HTMLElement[]) { const k = [...g.children].filter((x) => x !== c && Math.abs((x as HTMLElement).offsetTop - c.offsetTop) < 8) as HTMLElement[]; if (k.length && c.children.length > 1 && c.offsetHeight > 500 && k.every((x) => x.offsetHeight < c.offsetHeight * 0.8) && (!en || c.offsetHeight > en.offsetHeight)) en = c; } }
  if (!en) return false; en.classList.add('yzy-panel2'); en.parentElement!.classList.add('yzy-govde2'); return true;
}
// Uzun araç: önce sahne tuvalinin boyu kısalır (yazılar küçülmesin), yetmezse araç bütünüyle küçülür.
export const genislet = (a: Sigan) => { if (a.kisik) { for (const n of ['height', 'min-height', 'max-height', 'aspect-ratio']) a.kisik.style.removeProperty(n); a.kisik = undefined; } };
function tuvalKis(a: Sigan, fazla: number, buyut = false) {
  if ((buyut ? Math.abs(fazla) < 24 : fazla < 8) || a.kismaz || !a.arac) return; const t = [...a.arac.querySelectorAll('canvas')].filter((c) => c.offsetWidth > 420 && c.offsetHeight > 330).sort((x, y) => y.offsetWidth * y.offsetHeight - x.offsetWidth * x.offsetHeight)[0]; if (!t) return;
  let k: HTMLElement = t; while (k.parentElement && k.parentElement !== a.arac && k.parentElement.offsetHeight <= t.offsetHeight + 6) k = k.parentElement; if (k === t || k.style.height) return;
  const once = a.arac.offsetHeight; k.style.setProperty('height', `${Math.max(330, Math.min(k.offsetHeight - fazla, fazla < 0 ? t.offsetWidth * 0.8 : 1e5))}px`, 'important'); k.style.setProperty('min-height', '0', 'important'); k.style.setProperty('max-height', 'none', 'important'); k.style.setProperty('aspect-ratio', 'auto', 'important'); a.kisik = k; a.tuval = t; if (Math.abs(once - a.arac.offsetHeight) < 6) genislet(a);
}
/** Tuval yeni boya gerçekten uydu mu? Uymadıysa (taşıyor ya da basık) eski boyuna döner. */
export function dene(a: Sigan, yeniden: () => void) { const t = a.tuval, k = a.kisik; if (!t || !k || document.fullscreenElement || !t.offsetHeight) return; const o = t.width / t.height / (t.offsetWidth / t.offsetHeight); if (t.offsetHeight > k.offsetHeight + 4 || Math.abs(o - 1) > 0.07) { a.kismaz = true; genislet(a); yeniden(); } }
/** Aracı en × yer kutusuna sığdırır: tuvali kısaltır, gerekirse yan yana düzen seçer, en son küçültür (alt sınır 0,66). */
export function sigdir(a: Sigan, kap: HTMLElement, en: number, yer: number, buyut = false): number {
  kap.style.zoom = kap.style.width = ''; delete kap.dataset.yzyOlcek; genislet(a); duzen(a, 0); tuvalKis(a, kap.offsetHeight - yer, buyut);
  // Bu düzende araç en çok ne kadar büyük durabilir? Geniş kâğıda çizip küçültmek yan yana daha çok şey sığdırır.
  const bul = () => { for (let q = 1; q >= 0.66; q -= 0.02) { kap.style.width = q > 0.985 ? '' : `${Math.min(2050, en / q)}px`; if (kap.offsetHeight * q <= yer + 1) return q; } return 0.66 - Math.max(0, kap.offsetHeight * 0.66 - yer) / 2e3; };
  let k = bul(), m = 0; if (k < 0.75) for (const t of [1, 2]) { if (!duzen(a, t)) continue; const q = bul(); if (q > k + (buyut ? 0.09 : 0.05)) { k = q; m = t; } }
  duzen(a, m); if (m) genislet(a); k = Math.max(0.66, Math.round(k * 100) / 100); if (k > 0.985) k = 1; kap.style.width = k === 1 ? '' : `${Math.min(2050, en / k)}px`;
  // Kısa araç: altı boş kalmasın diye yazısıyla birlikte büyür
  if (buyut && k === 1 && kap.offsetHeight < yer * 0.93) for (let q = 1.3; q > 1.03; q -= 0.03) { kap.style.width = `${en / q}px`; if (kap.offsetHeight * q <= yer) { k = Math.round(q * 100) / 100; break; } kap.style.width = ''; }
  if (k !== 1) { kap.dataset.yzyOlcek = String(k); kap.style.zoom = String(k); } return k;
}
