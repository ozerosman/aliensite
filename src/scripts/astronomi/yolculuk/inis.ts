// İNİŞ EŞLEMESİ. Kaydırıcı 0..1: her katman eşit pay alır (ince kabuk da, kalın manto da çubukta aynı yer kaplar).
// Gerçek derinlik km olarak HUD'da yazılır; çubuk gerçek ölçekte değildir (çubukta yazılıdır).
import type { Katman, Profil } from './profil.ts';

export interface InisKonum {
  /** Dıştan içe sıra (0 = en dış katman). */
  sira: number;
  katman: Katman;
  /** Profildeki katman dizisindeki indeks (içten dışa). */
  indeks: number;
  /** Katman içinde 0 (dış sınır) .. 1 (iç sınır). */
  u: number;
  /** Yarıçap / R. */
  r: number;
  /** Derinlik (km). */
  derinlik: number;
}

export function inisKonumu(p: Profil, d: number): InisKonum {
  const n = p.katmanlar.length;
  const x = Math.min(Math.max(d, 0), 1 - 1e-9) * n;
  const sira = Math.floor(x);
  const u = x - sira;
  const indeks = n - 1 - sira;
  const k = p.katmanlar[indeks];
  const r = k.dis - u * (k.dis - k.ic);
  return { sira, katman: k, indeks, u, r, derinlik: (1 - r) * p.R };
}

/** Yarıçaptan çubuk konumuna (ters eşleme). */
export function cubukKonumu(p: Profil, r: number): number {
  const n = p.katmanlar.length;
  for (let i = 0; i < n; i++) {
    const k = p.katmanlar[n - 1 - i];
    if (r >= k.ic - 1e-12) return (i + (k.dis - r) / (k.dis - k.ic || 1)) / n;
  }
  return 1;
}

/** Bu katmanda ekranın yarı yüksekliği (R birimiyle): katman kalınlığına göre, `yakin` ile bölünür. */
export function gorusYuksekligi(k: Katman, yakin: number, enAz = 0.0012): number {
  const kalin = k.dis - k.ic;
  return Math.min(0.45, Math.max(0.55 * kalin, enAz)) / Math.max(1, yakin);
}
