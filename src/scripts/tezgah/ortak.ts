// Matris, Fourier ve Lagrange araçlarının ortak arayüz yardımcıları: KaTeX, metin kaçırma,
// parametre kaydırıcıları, adreste sayı listesi.
import katex from 'katex';
import { formulAyari } from '../gorsel/formul';
import { latexYaz } from '../mat/index';

// v0.11: bütün araç formülleri renk sözlüğü makrolarını (\parca, \renk) tanır.
export const tex = (s: string, blok = false) => katex.renderToString(s, formulAyari(blok));
export const html = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const sayi = (x: number, b = 5) => (Number.isFinite(x) ? String(+x.toPrecision(b)).replace('-', '−') : Number.isNaN(x) ? '—' : x > 0 ? '∞' : '−∞');
export const sayiTexOnd = (x: number, b = 5) => (Number.isFinite(x) ? String(+x.toPrecision(b)) : '\\text{—}');
export const ALT = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d]);

export interface PKurucu {
  /** Parametre listesi değişince kaydırıcıları yeniden kurar (aynıysa dokunmaz). */
  kur(adlar: string[], deger: Record<string, number>): void;
  /** Değerler dışarıdan değişince (örnek yükleme) kutuları güncelle. */
  yaz(deger: Record<string, number>): void;
}

/**
 * Parametre kaydırıcıları: her ad için bir kaydırıcı ve sayı kutusu. Değişince `degisti(ad, değer)`.
 * Sayı kutusuna aralık dışı değer yazılırsa kaydırıcının aralığı genişler.
 */
export function parametreKurucu(yer: HTMLElement, degisti: (ad: string, v: number) => void): PKurucu {
  let kayit = '';
  yer.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    const p = t.dataset.pk ?? t.dataset.ps;
    if (!p || t.value === '' || !Number.isFinite(+t.value)) return;
    const v = +t.value;
    const r = yer.querySelector<HTMLInputElement>(`[data-pk="${CSS.escape(p)}"]`);
    const n = yer.querySelector<HTMLInputElement>(`[data-ps="${CSS.escape(p)}"]`);
    if (r) {
      if (v < +r.min) r.min = String(v);
      if (v > +r.max) r.max = String(v);
      if (t !== r) r.value = String(v);
    }
    if (n && t !== n) n.value = String(+v.toPrecision(5));
    degisti(p, v);
  });
  return {
    kur(adlar, deger) {
      if (adlar.join(',') === kayit) return;
      kayit = adlar.join(',');
      yer.innerHTML = adlar
        .map((p) => {
          const e = html(p);
          const v = deger[p] ?? 1;
          return `<label class="tz-param"><span class="tz-pad">${tex(latexYaz({ tur: 'ad', ad: p, bas: 0, son: 0 }))}</span>
          <input type="range" data-pk="${e}" min="${Math.min(-3, v)}" max="${Math.max(3, v)}" step="0.01" value="${v}" aria-label="${e} parametresi" />
          <input type="number" data-ps="${e}" step="0.01" value="${+v.toPrecision(5)}" aria-label="${e} değeri" /></label>`;
        })
        .join('');
    },
    yaz(deger) {
      for (const [p, v] of Object.entries(deger)) {
        const r = yer.querySelector<HTMLInputElement>(`[data-pk="${CSS.escape(p)}"]`);
        const n = yer.querySelector<HTMLInputElement>(`[data-ps="${CSS.escape(p)}"]`);
        if (r) {
          if (v < +r.min) r.min = String(v);
          if (v > +r.max) r.max = String(v);
          r.value = String(v);
        }
        if (n) n.value = String(+v.toPrecision(5));
      }
    },
  };
}

/** Bir hata nesnesinin ekranda gösterilecek metni. */
export const hataMetni = (e: unknown) => (e as { goster?: () => string }).goster?.() ?? String(e);

/** URL'de metin listesi: hücreler '|' ile ayrılır. */
export const listeYaz = (a: string[]) => a.join('|');
export const listeOku = (s: string | null | undefined) => (s === null || s === undefined ? null : s.split('|'));

/**
 * Panel HTML'indeki açıklama paragraflarını (<p class="not">…</p>) tek bir "?" düğmesinin arkasına toplar
 * (v0.14, v11 dili: uzun yazı panelde durmaz). Uyarılar (class="uyari") yerinde kalır.
 */
export function notlariYardimaAl(h: string, sinif = 'not'): string {
  const re = new RegExp(`<p class="${sinif}">[\\s\\S]*?</p>`, 'g');
  const notlar = h.match(re);
  if (!notlar) return h;
  return (
    h.replace(re, '') +
    `<details class="yardim"><summary aria-label="Bu ne diyor?" title="Bu ne diyor?">?</summary><div class="yardim-ic">${notlar.join('')}</div></details>`
  );
}
