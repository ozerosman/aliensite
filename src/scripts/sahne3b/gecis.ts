// Yumuşak geçişler (tween): bir değeri belli sürede başlangıçtan hedefe taşır.
// Kamera hareketi ve nesnelerin belirip kaybolması bunu kullanır. Animasyonlar kapalıysa
// (Ayar paneli) geçiş anında biter.
import { animAcik } from '../ayarlar.js';

/** Yavaş başla, hızlan, yavaş dur (kübik). */
export const yumusak = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export interface Gecis {
  /** Her karede çağrılır; geçiş bittiyse false döner. */
  ilerle(simdi: number): boolean;
  /** Geçişi hemen sonuna götürür. */
  bitir(): void;
}

/** Geçişlerin süresini çarpar. 9:16 kayıt geçişleri kısaltmak için 0.7 yapar, bitince 1'e döner. */
export const gecisAyari = { carpan: 1 };

/** sure saniyede 0'dan 1'e giden u değeriyle `adim(u)` çağırır. */
export function gecisYap(sure: number, adim: (u: number) => void, egri = yumusak): Gecis {
  const bas = performance.now();
  const s = animAcik() ? sure * 1000 * gecisAyari.carpan : 0;
  let bitti = false;
  return {
    ilerle(simdi) {
      if (bitti) return false;
      const u = s <= 0 ? 1 : Math.min(1, Math.max(0, (simdi - bas) / s));
      adim(egri(u));
      if (u >= 1) bitti = true;
      return !bitti;
    },
    bitir() {
      if (!bitti) adim(1);
      bitti = true;
    },
  };
}
