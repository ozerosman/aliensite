// KATMAN SAHNELERİ yöneticisi: aktif cisim, sekme ve katmana göre doğru 2B sahneyi seçer, eskisini temizler.
import type { Profil } from './profil.ts';
import type { InisKonum } from './inis.ts';
import { depremSahnesi, dinamoSahnesi, levhaSahnesi, mantoSahnesi, tunelSahnesi } from './dunya-sahne.ts';
import { gazSiviSahnesi, seyrekCekirdekSahnesi, metalDinamoSahnesi, helyumSahnesi, marsSahnesi, marsDepremSahnesi, gazNeredenSahnesi } from './gezegen-sahne.ts';
import { karsilastirSahnesi } from './karsilastir-sahne.ts';
import { fotonSahnesi, helioSahnesi, ppSahnesi, tasinimSahnesi, yuzeySahnesi, type Sahne } from './gunes-sahne.ts';

export interface Baglam {
  cx: CanvasRenderingContext2D; ust: HTMLCanvasElement; kok: HTMLElement;
  readonly profil: Profil; readonly konum: InisKonum; readonly zaman: number; readonly yakin: number; readonly kayma: number; readonly H: number;
  readonly sekme: 'inis' | 'karsilastir' | 'nereden'; readonly cisim: string;
  w: number; h: number; dpr: number; dugmeler: HTMLElement; istek(): void;
}
export interface Sahneler {
  adim(dt: number, t: number): void;
  ciz(donuk: boolean): void;
  kontrast(): number;
  cisimDegisti(): void;
  sekmeDegisti(): void;
  yokEt(): void;
}

export function sahneKur(b: Baglam): Sahneler {
  let anahtar = '', s: Sahne | null = null, tunel: Sahne | null = null, tunelBtn: HTMLButtonElement | null = null;
  function tunelKapat() { tunel?.yokEt(); tunel = null; b.istek(); }
  function sec() {
    const a = `${b.sekme}|${b.sekme === 'karsilastir' ? '' : b.cisim}|${b.sekme === 'inis' ? b.konum.katman.ad : ''}`;
    if (a === anahtar) return;
    s?.yokEt(); s = null; tunel?.yokEt(); tunel = null; tunelBtn?.remove(); tunelBtn = null; anahtar = a;
    const m = b.konum.katman.malzeme;
    if (b.sekme === 'karsilastir') {
      s = karsilastirSahnesi(b);
    } else if (b.sekme === 'nereden' && b.cisim === 'gunes') {
      s = helioSahnesi(b);
    } else if (b.sekme === 'inis' && b.cisim === 'gunes') {
      s = m === 0 ? ppSahnesi() : m === 1 ? fotonSahnesi(b) : m === 2 ? tasinimSahnesi() : m === 3 ? yuzeySahnesi() : null;
    } else if (b.sekme === 'inis' && b.cisim !== 'gunes') {
      if (b.cisim === 'dunya') s = m === 7 ? levhaSahnesi() : m === 6 ? mantoSahnesi() : m === 5 ? dinamoSahnesi() : null;
      else if (b.cisim === 'mars') s = marsSahnesi(b);
      else if (b.cisim === 'jupiter' || b.cisim === 'saturn') s = m === 10 ? gazSiviSahnesi(b) : m === 8 ? seyrekCekirdekSahnesi(b) : m === 9 ? (b.cisim === 'saturn' ? helyumSahnesi(b) : metalDinamoSahnesi(b)) : null;
      tunelBtn = document.createElement('button'); tunelBtn.type = 'button'; tunelBtn.className = 'dugme'; tunelBtn.textContent = 'Tüneli düşür';
      tunelBtn.addEventListener('click', () => { if (tunel) { tunelKapat(); return; } tunel = tunelSahnesi(b, tunelKapat); });
      b.dugmeler.append(tunelBtn);
    } else if (b.sekme === 'nereden' && b.cisim === 'dunya') {
      s = depremSahnesi(b);
    } else if (b.sekme === 'nereden' && b.cisim === 'mars') {
      s = marsDepremSahnesi(b);
    } else if (b.sekme === 'nereden' && (b.cisim === 'jupiter' || b.cisim === 'saturn')) {
      s = gazNeredenSahnesi(b);
    }
  }
  return {
    adim(dt) { sec(); s?.adim(dt); tunel?.adim(dt); },
    ciz(donuk) { sec(); b.cx.save(); if (!tunel) s?.ciz(b, donuk); b.cx.restore(); if (tunel) { b.cx.save(); tunel.ciz(b, donuk); b.cx.restore(); } },
    kontrast: () => s?.kontrast ?? 1,
    cisimDegisti() { anahtar = '\0'; },
    sekmeDegisti() { anahtar = '\0'; },
    yokEt() { s?.yokEt(); tunel?.yokEt(); tunelBtn?.remove(); s = null; tunel = null; },
  };
}
