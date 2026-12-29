// OSİLOSKOBUN "OTO" DÜĞMESİ (v0.85.0). Saf hesap: sinyale bakıp zaman/böl, volt/böl, konum ve tetiği seçer. Devreyi değiştirmez.
import { salinimPeriyodu } from './canli.ts';
import { kur, osiloskopCoz, type Masa, type Osk } from './devre.ts';
import { aralik } from './olcu.ts';

export const VDIV = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];
export const TDIV = [1e-6, 2e-6, 5e-6, 10e-6, 20e-6, 50e-6, 100e-6, 200e-6, 500e-6, 1e-3, 2e-3, 5e-3, 10e-3, 20e-3, 50e-3, 0.1, 0.2, 0.5];

/** Ekrana en az iki periyot sığar; eğri sekiz bölmenin en çok altısını kaplar ve ortalanır. */
export function otoAyar(m: Masa): Osk {
  const o: Osk = structuredClone(m.osk), K = kur(m), T = m.uretec.acik && K.uretecEl >= 0 ? 1 / m.uretec.f : salinimPeriyodu(K.devre) ?? 1e-3;
  o.mod = 'yt'; o.tdiv = TDIV.find((x) => x >= T / 5 * 0.999) ?? TDIV[TDIV.length - 1];
  const iz = osiloskopCoz({ ...m, osk: o }); if (!iz.t.length) return o;
  const A = { ch1: aralik(iz.ch1), ch2: aralik(iz.ch2) };
  for (const k of ['ch1', 'ch2'] as const) {
    if (!o[k].acik) continue;
    const [a, b] = A[k], alt = Math.min(0, a), ust = Math.max(0, b); // sıfır çizgisi de ekranda kalsın
    const tam = b - a > 0.15 * (ust - alt) ? ust - alt : Math.max(ust, -alt);
    o[k].vdiv = VDIV.find((x) => tam / x <= 6) ?? 10;
    o[k].konum = Math.min(8, Math.max(0, Math.round((4 - (alt + ust) / 2 / o[k].vdiv) * 4) / 4));
  }
  const acik = (['ch1', 'ch2'] as const).filter((k) => o[k].acik), kay = acik.find((k) => A[k][1] - A[k][0] > 0.02 * o[k].vdiv) ?? acik[0];
  if (kay) { o.tetikKaynak = kay; const s = (A[kay][0] + A[kay][1]) / 2; o.tetikSeviye = Number(s.toPrecision(2)); }
  return o;
}
