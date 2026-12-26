// KATMAN SAHNELERİ yöneticisi: aktif cisim, sekme ve katmana göre doğru 2B sahneyi seçer, eskisini temizler.
import type { Profil } from './profil.ts';
import type { InisKonum } from './inis.ts';
import { fotonSahnesi, ppSahnesi, tasinimSahnesi, yuzeySahnesi, type Sahne } from './gunes-sahne.ts';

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
  let anahtar = '', s: Sahne | null = null;
  function sec() {
    const a = b.sekme === 'inis' ? `${b.cisim}|${b.konum.katman.ad}` : '';
    if (a === anahtar) return;
    s?.yokEt(); s = null; anahtar = a;
    if (b.sekme !== 'inis') return;
    if (b.cisim === 'gunes') {
      const m = b.konum.katman.malzeme;
      s = m === 0 ? ppSahnesi() : m === 1 ? fotonSahnesi(b) : m === 2 ? tasinimSahnesi() : m === 3 ? yuzeySahnesi() : null;
    }
  }
  return {
    adim(dt) { sec(); s?.adim(dt); },
    ciz(donuk) { sec(); b.cx.save(); s?.ciz(b, donuk); b.cx.restore(); },
    kontrast: () => s?.kontrast ?? 1,
    cisimDegisti() { anahtar = '\0'; },
    sekmeDegisti() { anahtar = '\0'; },
    yokEt() { s?.yokEt(); s = null; },
  };
}
