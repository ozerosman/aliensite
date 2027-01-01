// Köşedeki küçük takvim yaprağı: bugünü gösterir, tıklanınca kozmik takvimi bulunduğun sayfanın üstünde açar. Üç boyutlu sahne ancak o zaman yüklenir.
import { ayrilirkenYap } from './sayfa';
const AY = ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'];
export function koseTakvimKur() {
  const b = document.querySelector<HTMLButtonElement>('[data-kose-takvim]'); if (!b || b.dataset.hazir !== undefined) return; b.dataset.hazir = '';
  const d = new Date(); b.querySelector('span')!.textContent = AY[d.getMonth()]; b.querySelector('b')!.textContent = String(d.getDate()); let kapat: (() => void) | null = null, mesgul = false;
  b.addEventListener('click', async () => {
    if (mesgul) return; mesgul = true; const k = document.createElement('dialog'); k.className = 'kt-kutu'; k.setAttribute('aria-label', 'Kozmik takvim'); const ic = document.createElement('div'); ic.className = 'kt'; const x = document.createElement('button'); x.type = 'button'; x.className = 'kt-kapat'; x.textContent = '×'; x.setAttribute('aria-label', 'Takvimi kapat'); k.append(ic, x); document.body.append(k); k.showModal(); document.documentElement.toggleAttribute('data-takvim-acik', true);
    let t: { birak(): void; geri(): boolean } | null = null, bitti = false; kapat = () => { if (bitti) return; bitti = true; t?.birak(); k.close(); k.remove(); mesgul = false; kapat = null; document.documentElement.removeAttribute('data-takvim-acik'); b.focus({ preventScroll: true }); };
    x.addEventListener('click', () => kapat?.()); k.addEventListener('cancel', (e) => { e.preventDefault(); if (!t?.geri()) kapat?.(); }); k.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!t?.geri()) kapat?.(); } });
    try { const { kur } = await import('./astronomi/kozmik-takvim'); if (!bitti) t = kur(ic); } catch (e) { console.error(e); ic.textContent = 'Takvim yüklenemedi.'; }
  });
  ayrilirkenYap(() => kapat?.());
}
