// Sık kullanılan integraller kütüphanesinin saf hesap tarafı: bir kaydın frontmatter'ından
// kontrol aracını kurar. Kayıt: src/content/integraller/<id>.mdx. Örnek frontmatter:
//
//   integrand: exp(-a*x^2)       # x ve parametreler
//   alt: -inf                    # sınırlar parametre içerebilir; inf = ∞
//   ust: inf
//   kapali: sqrt(pi/a)           # formülün verdiği değer (karşılaştırılan)
//   parametreler:
//     - { ad: a, min: 0.2, max: 4, adim: 0.05, deger: 1 }
//   cizim: [-4, 4]               # sınır sonsuzsa grafikte gösterilen aralık
//   varyantlar:                  # isteğe bağlı: aynı kayıtta birkaç integral (seçiciyle)
//     - { ad: sin·sin, integrand: …, kapali: …, formul: … }
import { derle, MatHata, type Derlenmis } from '../mat/index.ts';
import { integral1, butceAc } from './integral.ts';

export interface KParametre {
  ad: string;
  min: number;
  max: number;
  adim?: number;
  deger: number;
  /** Ekranda görünen LaTeX adı (yazılmazsa ad). */
  tex?: string;
}

export interface KVaryant {
  ad: string;
  integrand: string;
  kapali: string;
  /** Bu varyantın LaTeX formülü (yazılmazsa kaydın formülü). */
  formul?: string;
}

export interface KVeri {
  integrand: string;
  alt: string;
  ust: string;
  kapali: string;
  parametreler: KParametre[];
  cizim?: [number, number];
  degisken?: string;
  varyantlar?: KVaryant[];
}

export interface KSonuc {
  formul: number;
  sayisal: number;
  hata: number;
  alt: number;
  ust: number;
}

export interface Kontrol {
  parametreler: KParametre[];
  degisken: string;
  /** İntegrali alınan fonksiyon (çizim için). */
  f(x: number, p: Record<string, number>): number;
  sinirlar(p: Record<string, number>): [number, number];
  hesapla(p: Record<string, number>): KSonuc;
  /** Grafik aralığı: sınırlar sonluysa onlar (biraz payla), değilse cizim. */
  cizimAraligi(p: Record<string, number>): [number, number];
}

/** Frontmatter'dan kontrol aracı. Hatalı ifade varsa kontrol yok, hatalar metin olarak döner. */
export function kontrolDerle(v: KVeri, varyant = 0): { kontrol?: Kontrol; hatalar: string[] } {
  const hatalar: string[] = [];
  const x = v.degisken ?? 'x';
  const pAd = v.parametreler.map((p) => p.ad);
  const vr = v.varyantlar?.[varyant];
  const d = (ne: string, kaynak: string, adlar: string[]): Derlenmis | null => {
    try {
      return derle(String(kaynak), { degiskenler: adlar });
    } catch (e) {
      if (!(e instanceof MatHata)) throw e;
      hatalar.push(`${ne}: ${e.goster()}`);
      return null;
    }
  };
  const fD = d('integrand', vr?.integrand ?? v.integrand, [x, ...pAd]);
  const aD = d('alt', v.alt, pAd);
  const uD = d('ust', v.ust, pAd);
  const kD = d('kapali', vr?.kapali ?? v.kapali, pAd);
  if (hatalar.length) return { hatalar };
  const deg: Record<string, number> = {};
  const f = (t: number, p: Record<string, number>) => {
    Object.assign(deg, p);
    deg[x] = t;
    return fD!.hesapla(deg) as number;
  };
  const sinirlar = (p: Record<string, number>): [number, number] => [aD!.hesapla(p) as number, uD!.hesapla(p) as number];
  return {
    hatalar,
    kontrol: {
      parametreler: v.parametreler,
      degisken: x,
      f,
      sinirlar,
      hesapla(p) {
        const [a, b] = sinirlar(p);
        const g = (t: number) => f(t, p);
        const s = integral1(g, a, b, { gTol: 1e-11, mTol: 1e-14, enCok: 3000, butce: butceAc(2e6) });
        return { formul: kD!.hesapla(p) as number, sayisal: s.deger, hata: s.hata, alt: a, ust: b };
      },
      cizimAraligi(p) {
        const [a, b] = sinirlar(p);
        const [c0, c1] = v.cizim ?? [-5, 5];
        const lo = Number.isFinite(a) ? a : c0;
        const hi = Number.isFinite(b) ? b : c1;
        const pay = Number.isFinite(a) && Number.isFinite(b) ? 0.08 * (hi - lo) : 0;
        return [Math.min(lo, hi) - pay, Math.max(lo, hi) + pay];
      },
    },
  };
}
