// EN AZ AĞIRLIKLI TAM EŞLEŞTİRME (MWPM):
// Küçük sendrom kümelerinde (k ≤ 12) tam bitmask DP; büyük kümelerde tam Edmonds Blossom algoritması.
// Her düğüm başka bir düğümle (maliyet mesafe[i][j]) ya da kendi sınır kopyasıyla (maliyet sinir[i])
// eşleşebilir. Saf hesap.

export interface EslestirmeSonucu {
  /** Düğüm çiftleri [i, j] (i < j). */
  ciftler: [number, number][];
  /** Sınıra eşlenen düğüm indeksleri. */
  sinira: number[];
  /** Toplam eşleştirme ağırlığı. */
  agirlik: number;
}

const INF = 1e12;

/**
 * Küçük küme için tam bitmask DP (k ≤ 14).
 * Her altkümede en küçük ayarlı biti sabit tutup ya sınıra ya başka bir bite eşler.
 */
export function eslestirTamDP(mesafe: Float64Array | number[], sinir: Float64Array | number[], k: number): EslestirmeSonucu {
  if (k === 0) return { ciftler: [], sinira: [], agirlik: 0 };
  const N = 1 << k;
  const dp = new Float64Array(N);
  const secim = new Int16Array(N); // -1: en küçük bit sınıra; >=0: eşlendiği diğer bit j
  dp.fill(INF);
  dp[0] = 0;

  for (let mask = 1; mask < N; mask++) {
    // En küçük ayarlı bit i
    const lsb = mask & -mask;
    const i = 31 - Math.clz32(lsb);
    const geri = mask ^ lsb;

    // Seçenek 1: i sınıra eşlenir
    let enIyi = dp[geri] + sinir[i];
    let enSec = -1;

    // Seçenek 2: i başka bir j ile eşlenir
    let rem = geri;
    while (rem) {
      const lsbJ = rem & -rem;
      const j = 31 - Math.clz32(lsbJ);
      const aday = dp[geri ^ lsbJ] + mesafe[i * k + j];
      if (aday < enIyi) {
        enIyi = aday;
        enSec = j;
      }
      rem ^= lsbJ;
    }
    dp[mask] = enIyi;
    secim[mask] = enSec;
  }

  const ciftler: [number, number][] = [];
  const sinira: number[] = [];
  let mask = N - 1;
  while (mask) {
    const lsb = mask & -mask;
    const i = 31 - Math.clz32(lsb);
    const s = secim[mask];
    if (s < 0) {
      sinira.push(i);
      mask ^= lsb;
    } else {
      ciftler.push(i < s ? [i, s] : [s, i]);
      mask ^= lsb | (1 << s);
    }
  }
  return { ciftler, sinira, agirlik: dp[N - 1] };
}

/**
 * Genel grafikte tam Maksimum Ağırlıklı Eşleştirme — Edmonds' Blossom algoritması
 * (Van Rantwijk / Galil primal-dual O(V³) uygulaması).
 * Kenarlar [u, v, agirlik] listesi olarak verilir; tüm ağırlıklar pozitif olmalıdır.
 * Dönüş: mate[v] = v'nin eşleştiği düğüm (eşleşmemişse -1).
 */
export function blossomMaksimumAgirlik(n: number, kenarlar: [number, number, number][]): Int32Array {
  const m = kenarlar.length;
  if (n === 0 || m === 0) return new Int32Array(n).fill(-1);

  const nVertex = n;
  // Kenar uç noktaları (1-tabanlı kenar indeksi: p = 2*k+2 → u, p = 2*k+3 → v; ikiz p^1)
  const endpoint = new Int32Array(2 * m + 2);
  const edgeWeight = new Float64Array(m + 1);
  const neighbend: number[][] = Array.from({ length: nVertex }, () => []);

  let maxWeight = 0;
  for (let k = 0; k < m; k++) {
    const [u, v, w] = kenarlar[k];
    endpoint[2 * k + 2] = u;
    endpoint[2 * k + 3] = v;
    edgeWeight[k + 1] = w;
    neighbend[u].push(2 * k + 3);
    neighbend[v].push(2 * k + 2);
    if (w > maxWeight) maxWeight = w;
  }

  const mate = new Int32Array(nVertex).fill(-1);
  const label = new Int8Array(2 * nVertex); // 0: serbest, 1: S, 2: T, 5: kullanılmamış çiçek
  const labelend = new Int32Array(2 * nVertex).fill(-1);
  const inblossom = new Int32Array(nVertex);
  for (let i = 0; i < nVertex; i++) inblossom[i] = i;
  const blossomparent = new Int32Array(2 * nVertex).fill(-1);
  const blossomchilds: number[][] = Array.from({ length: 2 * nVertex }, () => []);
  const blossombase = new Int32Array(2 * nVertex).fill(-1);
  for (let i = 0; i < nVertex; i++) blossombase[i] = i;
  const blossomendps: number[][] = Array.from({ length: 2 * nVertex }, () => []);
  const bestedge = new Int32Array(2 * nVertex).fill(-1);
  const blossombestedges: (number[] | null)[] = Array.from({ length: 2 * nVertex }, () => null);
  const unusedblossoms: number[] = [];
  for (let i = nVertex; i < 2 * nVertex; i++) unusedblossoms.push(i);
  const dualvar = new Float64Array(2 * nVertex);
  for (let i = 0; i < nVertex; i++) dualvar[i] = maxWeight;
  const allowedge = new Uint8Array(m + 1);
  const queue: number[] = [];

  const slack = (k: number) =>
    dualvar[endpoint[2 * k]] + dualvar[endpoint[2 * k + 1]] - 2 * edgeWeight[k];

  const blossomLeaves = (b: number): number[] => {
    const res: number[] = [];
    if (b < nVertex) {
      res.push(b);
      return res;
    }
    const stack = [b];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      for (const t of blossomchilds[cur]) {
        if (t < nVertex) res.push(t);
        else stack.push(t);
      }
    }
    return res;
  };

  const assignLabel = (w: number, t: number, p: number) => {
    const b = inblossom[w];
    label[w] = t;
    label[b] = t;
    labelend[w] = p;
    labelend[b] = p;
    bestedge[w] = -1;
    bestedge[b] = -1;
    if (t === 1) {
      for (const leaf of blossomLeaves(b)) queue.push(leaf);
    } else if (t === 2) {
      const base = blossombase[b];
      assignLabel(endpoint[mate[base]], 1, mate[base] ^ 1);
    }
  };

  const scanBlossom = (v0: number, w0: number): number => {
    const path: number[] = [];
    let base = -1;
    let v = v0;
    let w = w0;
    while (v !== -1 || w !== -1) {
      let b = inblossom[v];
      if (label[b] & 4) {
        base = blossombase[b];
        break;
      }
      path.push(b);
      label[b] = 5;
      if (labelend[b] === -1) {
        v = -1;
      } else {
        v = endpoint[labelend[b]];
        b = inblossom[v];
        v = endpoint[labelend[b]];
      }
      if (w !== -1) {
        const tmp = v;
        v = w;
        w = tmp;
      }
    }
    for (const b of path) label[b] = 1;
    return base;
  };

  const addBlossom = (base: number, k: number) => {
    let v = endpoint[2 * k];
    let w = endpoint[2 * k + 1];
    const bb = inblossom[base];
    let bv = inblossom[v];
    let bw = inblossom[w];
    const b = unusedblossoms.pop()!;
    blossombase[b] = base;
    blossomparent[b] = -1;
    blossomparent[bb] = b;
    const path: number[] = [];
    const endps: number[] = [];
    blossomchilds[b] = path;
    blossomendps[b] = endps;

    while (bv !== bb) {
      blossomparent[bv] = b;
      path.push(bv);
      endps.push(labelend[bv]);
      v = endpoint[labelend[bv]];
      bv = inblossom[v];
    }
    path.push(bb);
    path.reverse();
    endps.reverse();
    endps.push(2 * k);
    while (bw !== bb) {
      blossomparent[bw] = b;
      path.push(bw);
      endps.push(labelend[bw] ^ 1);
      w = endpoint[labelend[bw]];
      bw = inblossom[w];
    }

    label[b] = 1;
    labelend[b] = labelend[bb];
    dualvar[b] = 0;
    for (const leaf of blossomLeaves(b)) {
      if (label[inblossom[leaf]] === 2) queue.push(leaf);
      inblossom[leaf] = b;
    }

    const bestedgeto = new Int32Array(2 * nVertex).fill(-1);
    for (const bv2 of path) {
      let nblists: number[][];
      if (blossombestedges[bv2] === null) {
        nblists = [];
        for (const leaf of blossomLeaves(bv2)) {
          nblists.push(neighbend[leaf].map((p) => p >> 1));
        }
      } else {
        nblists = [blossombestedges[bv2]!];
      }
      for (const nblist of nblists) {
        for (const ke of nblist) {
          let i = endpoint[2 * ke];
          let j = endpoint[2 * ke + 1];
          if (inblossom[j] === b) {
            const tmp = i;
            i = j;
            j = tmp;
          }
          const bj = inblossom[j];
          if (bj !== b && label[bj] === 1 && (bestedgeto[bj] === -1 || slack(ke) < slack(bestedgeto[bj]))) {
            bestedgeto[bj] = ke;
          }
        }
      }
      blossombestedges[bv2] = null;
      bestedge[bv2] = -1;
    }
    const bList: number[] = [];
    for (let i = 0; i < 2 * nVertex; i++) {
      if (bestedgeto[i] !== -1) bList.push(bestedgeto[i]);
    }
    blossombestedges[b] = bList;
    bestedge[b] = -1;
    for (const ke of bList) {
      if (bestedge[b] === -1 || slack(ke) < slack(bestedge[b])) bestedge[b] = ke;
    }
  };

  const expandBlossom = (b: number, endstage: boolean) => {
    for (const s of blossomchilds[b]) {
      blossomparent[s] = -1;
      if (s < nVertex) {
        inblossom[s] = s;
      } else if (endstage && dualvar[s] === 0) {
        expandBlossom(s, endstage);
      } else {
        for (const leaf of blossomLeaves(s)) inblossom[leaf] = s;
      }
    }

    if (!endstage && label[b] === 2) {
      const entrychild = inblossom[endpoint[labelend[b] ^ 1]];
      let j = blossomchilds[b].indexOf(entrychild);
      let jstep: number;
      let endptrick: number;
      if (j & 1) {
        j -= blossomchilds[b].length;
        jstep = 1;
        endptrick = 0;
      } else {
        jstep = -1;
        endptrick = 1;
      }
      let p = labelend[b];
      const len = blossomchilds[b].length;
      const idxMod = (x: number) => ((x % len) + len) % len;
      while (j !== 0) {
        label[endpoint[p ^ 1]] = 0;
        label[endpoint[blossomendps[b][idxMod(j - endptrick)] ^ endptrick ^ 1]] = 0;
        assignLabel(endpoint[p ^ 1], 2, p);
        allowedge[blossomendps[b][idxMod(j - endptrick)] >> 1] = 1;
        j += jstep;
        p = blossomendps[b][idxMod(j - endptrick)] ^ endptrick;
        allowedge[p >> 1] = 1;
        j += jstep;
      }
      let bv = blossomchilds[b][idxMod(j)];
      label[endpoint[p ^ 1]] = 2;
      label[bv] = 2;
      labelend[endpoint[p ^ 1]] = p;
      labelend[bv] = p;
      bestedge[bv] = -1;
      j += jstep;
      while (blossomchilds[b][idxMod(j)] !== entrychild) {
        bv = blossomchilds[b][idxMod(j)];
        if (label[bv] === 1) {
          j += jstep;
          continue;
        }
        let vLeaf = -1;
        for (const leaf of blossomLeaves(bv)) {
          if (label[leaf] !== 0) {
            vLeaf = leaf;
            break;
          }
        }
        if (vLeaf !== -1) {
          label[vLeaf] = 0;
          label[endpoint[mate[blossombase[bv]]]] = 0;
          assignLabel(vLeaf, 2, labelend[vLeaf]);
        }
        j += jstep;
      }
    }

    label[b] = -1;
    labelend[b] = -1;
    blossomchilds[b] = [];
    blossomendps[b] = [];
    blossombase[b] = -1;
    blossombestedges[b] = null;
    bestedge[b] = -1;
    unusedblossoms.push(b);
  };

  const augmentBlossom = (b: number, v: number) => {
    let t = v;
    while (blossomparent[t] !== b) t = blossomparent[t];
    if (t >= nVertex) augmentBlossom(t, v);
    const i = blossomchilds[b].indexOf(t);
    let j = i;
    let jstep: number;
    let endptrick: number;
    const len = blossomchilds[b].length;
    const idxMod = (x: number) => ((x % len) + len) % len;
    if (i & 1) {
      j -= len;
      jstep = 1;
      endptrick = 0;
    } else {
      jstep = -1;
      endptrick = 1;
    }
    while (j !== 0) {
      j += jstep;
      t = blossomchilds[b][idxMod(j)];
      const p = blossomendps[b][idxMod(j - endptrick)] ^ endptrick;
      if (t >= nVertex) augmentBlossom(t, endpoint[p]);
      j += jstep;
      t = blossomchilds[b][idxMod(j)];
      if (t >= nVertex) augmentBlossom(t, endpoint[p ^ 1]);
      mate[endpoint[p]] = p ^ 1;
      mate[endpoint[p ^ 1]] = p;
    }
    const rotC = blossomchilds[b].slice(i).concat(blossomchilds[b].slice(0, i));
    const rotE = blossomendps[b].slice(i).concat(blossomendps[b].slice(0, i));
    blossomchilds[b] = rotC;
    blossomendps[b] = rotE;
    blossombase[b] = blossombase[rotC[0]];
  };

  const augmentMatching = (k: number) => {
    const v = endpoint[2 * k];
    const w = endpoint[2 * k + 1];
    for (const [s0, p0] of [
      [v, 2 * k + 1],
      [w, 2 * k],
    ] as [number, number][]) {
      let s = s0;
      let p = p0;
      while (true) {
        const bs = inblossom[s];
        if (bs >= nVertex) augmentBlossom(bs, s);
        mate[s] = p;
        if (labelend[bs] === -1) break;
        const t = endpoint[labelend[bs]];
        const bt = inblossom[t];
        s = endpoint[labelend[bt]];
        const j = endpoint[labelend[bt] ^ 1];
        if (bt >= nVertex) augmentBlossom(bt, j);
        mate[j] = labelend[bt];
        p = labelend[bt] ^ 1;
      }
    }
  };

  // Ana döngü: en çok nVertex aşama
  for (let t = 0; t < nVertex; t++) {
    label.fill(0);
    bestedge.fill(-1);
    for (let i = nVertex; i < 2 * nVertex; i++) blossombestedges[i] = null;
    allowedge.fill(0);
    queue.length = 0;

    for (let v = 0; v < nVertex; v++) {
      if (mate[v] === -1 && label[inblossom[v]] === 0) {
        assignLabel(v, 1, -1);
      }
    }

    let augmented = false;
    while (true) {
      while (queue.length > 0 && !augmented) {
        const v = queue.pop()!;
        for (const p of neighbend[v]) {
          const k = p >> 1;
          const w = endpoint[p];
          if (inblossom[v] === inblossom[w]) continue;
          let kslack = 0;
          if (!allowedge[k]) {
            kslack = slack(k);
            if (kslack <= 1e-9) allowedge[k] = 1;
          }
          if (allowedge[k]) {
            if (label[inblossom[w]] === 0) {
              assignLabel(w, 2, p ^ 1);
            } else if (label[inblossom[w]] === 1) {
              const base = scanBlossom(v, w);
              if (base >= 0) {
                addBlossom(base, k);
              } else {
                augmentMatching(k);
                augmented = true;
                break;
              }
            } else if (label[w] === 0) {
              label[w] = 2;
              labelend[w] = p ^ 1;
            }
          } else if (label[inblossom[w]] === 1) {
            const b = inblossom[v];
            if (bestedge[b] === -1 || kslack < slack(bestedge[b])) bestedge[b] = k;
          } else if (label[w] === 0) {
            if (bestedge[w] === -1 || kslack < slack(bestedge[w])) bestedge[w] = k;
          }
        }
      }

      if (augmented) break;

      let deltatype = -1;
      let delta = INF;
      let deltaedge = -1;
      let deltablossom = -1;

      // Delta 2: S-düğümü ile etiketsiz düğüm arası kenar
      for (let v = 0; v < nVertex; v++) {
        if (label[inblossom[v]] === 0 && bestedge[v] !== -1) {
          const d = slack(bestedge[v]);
          if (deltatype === -1 || d < delta) {
            delta = d;
            deltatype = 2;
            deltaedge = bestedge[v];
          }
        }
      }
      // Delta 3: iki üst-düzey S-çiçeği arası kenar
      for (let b = 0; b < 2 * nVertex; b++) {
        if (blossomparent[b] === -1 && label[b] === 1 && bestedge[b] !== -1) {
          const d = slack(bestedge[b]) * 0.5;
          if (deltatype === -1 || d < delta) {
            delta = d;
            deltatype = 3;
            deltaedge = bestedge[b];
          }
        }
      }
      // Delta 4: üst-düzey T-çiçeği dualvar → 0
      for (let b = nVertex; b < 2 * nVertex; b++) {
        if (blossombase[b] >= 0 && blossomparent[b] === -1 && label[b] === 2) {
          if (deltatype === -1 || dualvar[b] < delta) {
            delta = dualvar[b];
            deltatype = 4;
            deltablossom = b;
          }
        }
      }
      if (deltatype === -1) break;

      for (let v = 0; v < nVertex; v++) {
        if (label[inblossom[v]] === 1) dualvar[v] -= delta;
        else if (label[inblossom[v]] === 2) dualvar[v] += delta;
      }
      for (let b = nVertex; b < 2 * nVertex; b++) {
        if (blossombase[b] >= 0 && blossomparent[b] === -1) {
          if (label[b] === 1) dualvar[b] += delta;
          else if (label[b] === 2) dualvar[b] -= delta;
        }
      }

      if (deltatype === 2) {
        allowedge[deltaedge] = 1;
        let i = endpoint[2 * deltaedge];
        let j = endpoint[2 * deltaedge + 1];
        if (label[inblossom[i]] === 0) {
          const tmp = i;
          i = j;
          j = tmp;
        }
        queue.push(i);
      } else if (deltatype === 3) {
        allowedge[deltaedge] = 1;
        queue.push(endpoint[2 * deltaedge]);
      } else if (deltatype === 4) {
        expandBlossom(deltablossom, false);
      }
    }

    if (!augmented) break;
    for (let b = nVertex; b < 2 * nVertex; b++) {
      if (blossomparent[b] === -1 && blossombase[b] >= 0 && label[b] === 1 && dualvar[b] === 0) {
        expandBlossom(b, true);
      }
    }
  }

  const sonuc = new Int32Array(nVertex).fill(-1);
  for (let v = 0; v < nVertex; v++) {
    if (mate[v] >= 0) sonuc[v] = endpoint[mate[v]];
  }
  return sonuc;
}

/**
 * Sınırlı en az ağırlıklı tam eşleştirme:
 * k ≤ 12 ise tam bitmask DP, k > 12 ise tam Edmonds Blossom (2k düğümlü sınır kopyalı grafik).
 */
export function enAzAgirlikliEslestir(
  mesafe: Float64Array | number[],
  sinir: Float64Array | number[],
  k: number,
  zorlaBlossom = false,
): EslestirmeSonucu {
  if (k === 0) return { ciftler: [], sinira: [], agirlik: 0 };
  if (!zorlaBlossom && k <= 12) return eslestirTamDP(mesafe, sinir, k);

  // 2k düğümlü tam eşleştirme: 0..k-1 sendromlar, k..2k-1 sınır kopyaları
  // Minimum ağırlığı maksimum ağırlığa çevir: W_max = M - w (M çok büyük → tam eşleştirme zorunlu)
  let enBuyuk = 1;
  for (let i = 0; i < k; i++) {
    if (sinir[i] > enBuyuk) enBuyuk = sinir[i];
    for (let j = i + 1; j < k; j++) {
      const d = mesafe[i * k + j];
      if (d > enBuyuk) enBuyuk = d;
    }
  }
  const M = enBuyuk * 10 + 100;
  const kenarlar: [number, number, number][] = [];
  for (let i = 0; i < k; i++) {
    // Sendrom i ↔ kendi sınır kopyası k+i (maliyet sinir[i])
    kenarlar.push([i, k + i, M - sinir[i]]);
    for (let j = i + 1; j < k; j++) {
      // Sendrom i ↔ sendrom j (maliyet mesafe[i,j])
      kenarlar.push([i, j, M - mesafe[i * k + j]]);
      // Sınır kopyaları k+i ↔ k+j (maliyet 0)
      kenarlar.push([k + i, k + j, M]);
    }
  }

  const mate = blossomMaksimumAgirlik(2 * k, kenarlar);
  const ciftler: [number, number][] = [];
  const sinira: number[] = [];
  let agirlik = 0;

  for (let i = 0; i < k; i++) {
    const m = mate[i];
    if (m >= k) {
      sinira.push(i);
      agirlik += sinir[i];
    } else if (m > i) {
      ciftler.push([i, m]);
      agirlik += mesafe[i * k + m];
    }
  }
  return { ciftler, sinira, agirlik };
}
