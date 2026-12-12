// Türetme görsellerinin ortak kalıbı: adlı nesne grupları + her adımda hangilerinin görüneceği
// ve kameranın nereye gideceği. Yeni görsel yazarken:
//
//   const { grup, adimci } = adimliSahne(s);
//   grup('nokta', nokta(P, renk), etiket('P', P));
//   return adimci([['nokta'], ['nokta', 'kenar']], [KAMERA0, KAMERA1]);
import { THREE, type Sahne3B } from '../scripts/sahne3b';
import type { Gorsel } from './tip';

export type Konum = [number, number, number];
export interface Kamera {
  konum: Konum;
  hedef: Konum;
}

export const dizi = (v: THREE.Vector3): Konum => [v.x, v.y, v.z];

/** hedef noktaya, yon doğrultusundan, uzaklik kadar geriden bakan kamera. */
export function bak(hedef: THREE.Vector3, yon: THREE.Vector3, uzaklik: number): Kamera {
  return { konum: dizi(hedef.clone().add(yon.clone().normalize().multiplyScalar(uzaklik))), hedef: dizi(hedef) };
}

/** Doğrusal birleşim: lin([2, a], [-1, b]) = 2a − b. */
export const lin = (...p: [number, THREE.Vector3][]) => p.reduce((t, [k, v]) => t.add(v.clone().multiplyScalar(k)), new THREE.Vector3());

export const yarim = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(b).multiplyScalar(0.5);

/** f(t), t ∈ [0, 1] eğrisinden n+1 nokta. */
export const egriNoktalari = (f: (t: number) => THREE.Vector3, n = 32) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

export function adimliSahne(s: Sahne3B) {
  const N: Record<string, THREE.Object3D> = {};
  /** Adlı, başta gizli bir grup ekler. Aynı ad tekrar verilirse gruba ekler. */
  function grup(ad: string, ...o: THREE.Object3D[]) {
    let g = N[ad];
    if (!g) {
      g = new THREE.Group();
      g.visible = false;
      g.userData.opaklik = 0;
      s.sahne.add(g);
      N[ad] = g;
    }
    g.add(...o);
    return g;
  }
  /** GORUNEN[n]: n'inci adımda görünen grupların adları; KAMERA[n]: o adımın kamerası. */
  function adimci(GORUNEN: string[][], KAMERA: Kamera[]): Gorsel {
    return {
      adimaGit(n, _durum, gecisli) {
        const gorunen = new Set(GORUNEN[Math.min(n, GORUNEN.length - 1)]);
        for (const [ad, o] of Object.entries(N)) {
          const ister = gorunen.has(ad);
          if (ister !== (o.userData.opaklik > 0) || (ister && !o.visible)) s.gorunurluk(o, ister ? 1 : 0, gecisli ? 0.6 : 0);
        }
        const k = KAMERA[Math.min(n, KAMERA.length - 1)];
        s.kameraGit(k.konum, k.hedef, gecisli ? 1 : 0);
      },
      yokEt: () => s.yokEt(),
    };
  }
  return { N, grup, adimci };
}
