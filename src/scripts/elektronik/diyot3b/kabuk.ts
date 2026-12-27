// Sahnelerin ortak kart/iğne kabuğu: iğneler, kontrol grupları, kaydırıcı.
import type { Ortak, Durak } from './ortak';

export function kabuk(kok: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const oge = {
    baslik: q('[data-baslik]'), gorev: q('[data-gorev]'), olcu: q('[data-olcu]'), kose: q<HTMLCanvasElement>('[data-kose]'),
    pills: Array.from(kok.querySelectorAll<HTMLButtonElement>('[data-durak]')), kont: Array.from(kok.querySelectorAll<HTMLElement>('[data-kont]')),
    basla: q<HTMLButtonElement>('[data-basla]'), tut: q<HTMLButtonElement>('[data-tut]'), devral: q<HTMLButtonElement>('[data-devral]'), tekrar: q<HTMLButtonElement>('[data-tekrar]'), in: q<HTMLButtonElement>('[data-in]'),
    ek: q<HTMLButtonElement>('[data-ek]'), gEtiketli: q<HTMLElement>('[data-g-etiketli]'), gEtiket: q<HTMLElement>('[data-g-etiket]'), gSlider: q<HTMLInputElement>('[data-g-slider]'), gYaz: q<HTMLElement>('[data-g-yaz]'),
  };
  oge.tut.hidden = true;
  return {
    oge,
    /** iğneleri ve kontrol gruplarını günceller; 1. ve 2. durağın içeriğini sahne doldurur */
    iskelet(o: Ortak, bitti: { g: boolean; d: boolean }) {
      const d = o.durak; kok.dataset.durak = String(d);
      oge.pills.forEach((b, i) => { const n = (i + 1) as Durak; b.setAttribute('aria-current', String(n === d)); b.classList.toggle('bitti', (n === 1 && bitti.g) || (n === 2 && bitti.d) || (n === 3 && bitti.d && o.u > 0.99)); b.disabled = o.c.kilit(n); });
      oge.kont.forEach((k) => (k.hidden = k.dataset.kont !== String(d)));
    },
    gagir(etiket: string, min: number, max: number, deger: number, bicim: (v: number) => string, degisti: (v: number) => void) {
      oge.gEtiketli.hidden = false; oge.gEtiket.textContent = etiket; oge.gSlider.min = String(min); oge.gSlider.max = String(max); oge.gSlider.step = String((max - min) / 1000); oge.gSlider.value = String(deger);
      oge.gSlider.setAttribute('aria-label', etiket);
      const g = () => { const v = +oge.gSlider.value; oge.gYaz.textContent = bicim(v); degisti(v); };
      oge.gSlider.addEventListener('input', g); g();
      return { koy(v: number) { oge.gSlider.value = String(v); oge.gYaz.textContent = bicim(v); } };
    },
  };
}
