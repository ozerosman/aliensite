// Ana sayfadaki "Bugünün sorusu" kartı (v0.15). Hangi sorunun bugün olduğunu İstanbul gününe göre seçer
// (src/lib/dusunce.ts) ve kartın tek satırını doldurur. Veri yoksa ya da havuz boşsa kart gizli kalır.
import { sayfada } from './sayfa';
import { istanbulGunu, gunOku, gununSorusu } from '../lib/dusunce';

sayfada(() => {
  const kart = document.getElementById('bugun-kart') as HTMLElement | null;
  const veriEl = document.getElementById('bugun-veri');
  if (!kart || !veriEl) return;
  try {
    const veri = JSON.parse(veriEl.textContent || '{}') as { baslangic: string; sorular: { id: string; haftalik: boolean; sira: number; metin: string }[] };
    if (!veri.sorular?.length) return;
    const soru = gununSorusu(veri.sorular, istanbulGunu(new Date()), gunOku(veri.baslangic));
    kart.querySelector('[data-bugun-metin]')!.textContent = soru.metin.replace(/\s+/g, ' ');
    kart.querySelector('[data-bugun-etiket]')!.textContent = soru.haftalik ? 'HAFTANIN SORUSU' : 'BUGÜNÜN SORUSU';
    kart.hidden = false;
  } catch (e) {
    console.error(e);
  }
});
