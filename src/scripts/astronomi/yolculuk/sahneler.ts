// KATMAN SAHNELERİ: malzeme sahnesinin üstüne çizilen 2B hareket çizimleri (pp zinciri, foton yürüyüşü, hücre okları, manyetik halkalar,
// manto taşınımı, dış çekirdek akışı, deprem, helyosismoloji, tüneli düşür). Şimdilik boş iskelet; sahneler tek tek eklenir.
import type { Profil } from './profil.ts';
import type { InisKonum } from './inis.ts';

export interface Baglam {
  cx: CanvasRenderingContext2D; ust: HTMLCanvasElement; kok: HTMLElement;
  readonly profil: Profil; readonly konum: InisKonum; readonly zaman: number; readonly yakin: number; readonly H: number;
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

export function sahneKur(_b: Baglam): Sahneler {
  return { adim() {}, ciz() {}, kontrast: () => 1, cisimDegisti() {}, sekmeDegisti() {}, yokEt() {} };
}
