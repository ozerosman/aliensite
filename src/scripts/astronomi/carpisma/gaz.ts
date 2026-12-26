// Galaksiler çarpışınca: gaz için yapışkan parçacık (sticky particle) adımı.
// Aynı hücredeki gaz parçacıkları birbirine göreli hızlarını kısmen yitirir; hücrenin toplam momentumu korunur,
// kinetik enerji azalır (kaybolan enerji ısıya gider). Bu bir SPH değildir: ısıyı ve yıldız oluşumunu göstermez,
// yalnız iki diskin gazının nerede üst üste bindiğini ve göreli hızın nerede söndüğünü verir.

export interface GazAyar {
  /** Hücre kenarı, kpc. */
  h: number;
  /** Hücre ortalamasına göre kalan göreli hız oranı: 1 = hiç sönmez, 0 = tam yapışır. */
  beta: number;
}

export interface GazSonuc {
  /** Her gaz parçacığı için, kendi hücresindeki öbür galaksiye ait gaz parçacığı sayısı (sıkışmanın ölçüsü). */
  karsi: Uint8Array;
  /** Kinetik enerjide bu adımda kaybolan miktar (parçacık başına birim kütle: ½ v²), ≥ 0. */
  kayip: number;
}

/**
 * Yapışkan adımı yerinde uygular.
 * @param konum gaz parçacıkları konumu, 3 sayı/parçacık
 * @param hiz gaz parçacıkları hızı, 3 sayı/parçacık (değiştirilir)
 * @param galaksi her parçacık için 0 ya da 1 (hangi galaksiden geldiği)
 */
export function yapiskanAdim(konum: ArrayLike<number>, hiz: Float64Array, galaksi: Uint8Array, a: GazAyar): GazSonuc {
  const n = galaksi.length;
  const hucre = new Map<number, number[]>();
  const anahtar = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const ix = Math.floor(konum[3 * i] / a.h) + 2048, iy = Math.floor(konum[3 * i + 1] / a.h) + 2048, iz = Math.floor(konum[3 * i + 2] / a.h) + 2048;
    const k = ix + 4096 * (iy + 4096 * iz);
    anahtar[i] = k;
    const l = hucre.get(k);
    if (l) l.push(i); else hucre.set(k, [i]);
  }
  const karsi = new Uint8Array(n);
  let kayip = 0;
  for (const l of hucre.values()) {
    const m = l.length;
    if (m < 2) continue;
    let mx = 0, my = 0, mz = 0, g1 = 0;
    for (const i of l) { mx += hiz[3 * i]; my += hiz[3 * i + 1]; mz += hiz[3 * i + 2]; g1 += galaksi[i]; }
    mx /= m; my /= m; mz /= m;
    const g0 = m - g1;
    for (const i of l) {
      karsi[i] = Math.min(255, galaksi[i] ? g0 : g1);
      const dx = hiz[3 * i] - mx, dy = hiz[3 * i + 1] - my, dz = hiz[3 * i + 2] - mz;
      kayip += 0.5 * (1 - a.beta * a.beta) * (dx * dx + dy * dy + dz * dz);
      hiz[3 * i] = mx + a.beta * dx; hiz[3 * i + 1] = my + a.beta * dy; hiz[3 * i + 2] = mz + a.beta * dz;
    }
  }
  return { karsi, kayip };
}
