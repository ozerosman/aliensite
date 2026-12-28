// GÜRÜLTÜLÜ ÇİPTE BİLGİ SAKLAMAK: tekrar kodu, döndürülmüş yüzey kodu (d = 3, 5, 7, 9),
// sendrom, MWPM çözücü (2B mükemmel ölçüm + 3B d turlu hatalı ölçüm), d=3 512 durum tam toplam
// ve tohumlu Monte Carlo eşik hesabı. Saf hesap.

import { enAzAgirlikliEslestir } from './eslestirme.ts';

export interface Yuz {
  tur: 'Z' | 'X';
  /** Sol-üst köşe (r, c), r, c ∈ [-1..d-1]. */
  r: number;
  c: number;
  /** Kapsadığı veri kübiti indeksleri (satır·d + sütun). */
  kubitler: number[];
}

export interface YuzeyKoduYapi {
  d: number;
  nVeri: number;
  zYuzler: Yuz[];
  xYuzler: Yuz[];
  /** Z yüzleri arası en kısa yol uzaklığı (nZ × nZ). */
  zMesafe: Int16Array;
  /** Her Z yüzünden en yakın sınıra uzaklık (üst ve alt ayrı). */
  ustMesafe: Int16Array;
  altMesafe: Int16Array;
  /** En kısa yol veri kübiti rekonstrüksiyonu için her adımdaki sonraki düğüm / kübit. */
  komsuKenar: { hedef: number; kubit: number }[][];
}

/** Tekrar kodu (n = 3, 5, 7) çoğunluk oylamasıyla mantıksal hata olasılığı. */
export function tekrarKoduHata(n: number, p: number): number {
  const esik = Math.floor(n / 2) + 1;
  let toplam = 0;
  let komb = 1;
  for (let k = 0; k <= n; k++) {
    if (k > 0) komb = (komb * (n - k + 1)) / k;
    if (k >= esik) {
      toplam += komb * Math.pow(p, k) * Math.pow(1 - p, n - k);
    }
  }
  return toplam;
}

/**
 * Döndürülmüş yüzey kodu kurulumu (d × d veri kübiti, d tek: 3, 5, 7, 9).
 * (r + c) çift → Z yüzü (iç dörtlüler ve sol/sağ kenar ikilileri: 0 ≤ r ≤ d-2).
 * (r + c) tek  → X yüzü (iç dörtlüler ve üst/alt kenar ikilileri: 0 ≤ c ≤ d-2).
 */
export function yuzeyKoduKur(d: number): YuzeyKoduYapi {
  const zYuzler: Yuz[] = [];
  const xYuzler: Yuz[] = [];

  for (let r = -1; r <= d - 1; r++) {
    for (let c = -1; c <= d - 1; c++) {
      const cift = ((r + c) % 2 + 2) % 2 === 0;
      const kubitler: number[] = [];
      for (const [dr, dc] of [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
      ]) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < d && cc >= 0 && cc < d) {
          kubitler.push(rr * d + cc);
        }
      }
      if (kubitler.length < 2) continue;

      if (cift && r >= 0 && r <= d - 2) {
        zYuzler.push({ tur: 'Z', r, c, kubitler });
      } else if (!cift && c >= 0 && c <= d - 2) {
        xYuzler.push({ tur: 'X', r, c, kubitler });
      }
    }
  }

  const nZ = zYuzler.length;
  // Eşleştirme grafiği: düğüm 0..nZ-1 = Z yüzleri, nZ = ÜST sınır (Z_L), nZ+1 = ALT sınır
  const UST = nZ;
  const ALT = nZ + 1;
  const nDugum = nZ + 2;
  const komsuKenar: { hedef: number; kubit: number }[][] = Array.from({ length: nDugum }, () => []);

  // Her veri kübiti tam olarak iki (Z yüzü / üst-alt sınır) düğümünü bağlar
  const kubitZ: number[][] = Array.from({ length: d * d }, () => []);
  for (let fi = 0; fi < nZ; fi++) {
    for (const q of zYuzler[fi].kubitler) kubitZ[q].push(fi);
  }
  for (let q = 0; q < d * d; q++) {
    const r = Math.floor(q / d);
    const l = kubitZ[q];
    if (l.length === 2) {
      komsuKenar[l[0]].push({ hedef: l[1], kubit: q });
      komsuKenar[l[1]].push({ hedef: l[0], kubit: q });
    } else if (l.length === 1) {
      const sinirDugum = r === 0 ? UST : ALT;
      komsuKenar[l[0]].push({ hedef: sinirDugum, kubit: q });
      komsuKenar[sinirDugum].push({ hedef: l[0], kubit: q });
    }
  }

  // Tüm düğümler arası BFS en kısa yol uzaklıkları
  const zMesafe = new Int16Array(nZ * nZ);
  const ustMesafe = new Int16Array(nZ);
  const altMesafe = new Int16Array(nZ);
  const dist = new Int16Array(nDugum);
  const kuyruk = new Int32Array(nDugum);

  for (let s = 0; s < nZ; s++) {
    dist.fill(999);
    dist[s] = 0;
    let bas = 0;
    let son = 0;
    kuyruk[son++] = s;
    while (bas < son) {
      const u = kuyruk[bas++];
      // Sınır düğümlerinin içinden geçip başka Z yüzüne atlamayı engelle (ayrı sınır eşleşmesi zaten var)
      if (u >= nZ) continue;
      for (const e of komsuKenar[u]) {
        if (dist[e.hedef] > dist[u] + 1) {
          dist[e.hedef] = dist[u] + 1;
          kuyruk[son++] = e.hedef;
        }
      }
    }
    for (let j = 0; j < nZ; j++) zMesafe[s * nZ + j] = dist[j];
    ustMesafe[s] = dist[UST];
    altMesafe[s] = dist[ALT];
  }

  return { d, nVeri: d * d, zYuzler, xYuzler, zMesafe, ustMesafe, altMesafe, komsuKenar };
}

/** Veri kübiti X hatalarından Z sendromunu (0 veya 1) hesaplar. */
export function zSendromHesapla(yapi: YuzeyKoduYapi, xHata: Uint8Array): Uint8Array {
  const s = new Uint8Array(yapi.zYuzler.length);
  for (let i = 0; i < yapi.zYuzler.length; i++) {
    let p = 0;
    const ks = yapi.zYuzler[i].kubitler;
    for (let j = 0; j < ks.length; j++) p ^= xHata[ks[j]] & 1;
    s[i] = p;
  }
  return s;
}

/** Kalan hatanın üst satırla (Z_L = 0..d-1) ortak sayısı tek mi (mantıksal X hatası)? */
export function mantiksalHataMi(d: number, kalanHata: Uint8Array): boolean {
  let p = 0;
  for (let c = 0; c < d; c++) p ^= kalanHata[c] & 1;
  return p === 1;
}

/** İki eşleştirme düğümü (u → hedef) arasında en kısa veri kübiti yolunu BFS ile döndürür. */
function enKisaYolKubitleri(yapi: YuzeyKoduYapi, basla: number, hedef: number): number[] {
  const nZ = yapi.zYuzler.length;
  const nDugum = nZ + 2;
  const onceki = new Int32Array(nDugum).fill(-1);
  const oncekiKubit = new Int32Array(nDugum).fill(-1);
  const goruldu = new Uint8Array(nDugum);
  const kuyruk = new Int32Array(nDugum);
  let h = 0;
  let t = 0;
  kuyruk[t++] = basla;
  goruldu[basla] = 1;

  while (h < t) {
    const u = kuyruk[h++];
    if (u === hedef) break;
    if (u >= nZ && u !== basla) continue;
    for (const e of yapi.komsuKenar[u]) {
      if (!goruldu[e.hedef]) {
        goruldu[e.hedef] = 1;
        onceki[e.hedef] = u;
        oncekiKubit[e.hedef] = e.kubit;
        kuyruk[t++] = e.hedef;
      }
    }
  }
  const yol: number[] = [];
  let cur = hedef;
  while (cur !== basla && cur >= 0) {
    const q = oncekiKubit[cur];
    if (q >= 0) yol.push(q);
    cur = onceki[cur];
  }
  return yol;
}

export interface CozumSonucu {
  /** Önerilen X düzeltme maskesi (d² uzunluğunda 0/1). */
  duzeltme: Uint8Array;
  /** Görselleştirme için eşleştirilen Z-yüzü çiftleri [f1, f2]. */
  ciftYuzler: [number, number][];
  /** Sınıra eşlenen Z-yüzleri ve hangi sınır ('ust' | 'alt'). */
  sinirYuzler: { yuz: number; sinir: 'ust' | 'alt' }[];
  /** Düzeltmenin Z_L ile ortak paritesi (0 veya 1). */
  zlParite: number;
}

/**
 * 2B mükemmel ölçüm MWPM çözücüsü.
 * Eşit ağırlıklı iki sınıf arasında Z_L ile çift olan sınıf seçilir (alt sınır üst sınıra
 * karşı ε = 1e-4 öncelikli, böylece eşitlikte Z_L çevrilmez).
 */
export function yuzeyCoz2B(yapi: YuzeyKoduYapi, sendrom: Uint8Array, yolGerekli = false): CozumSonucu {
  const nZ = yapi.zYuzler.length;
  const yanan: number[] = [];
  for (let i = 0; i < nZ; i++) if (sendrom[i]) yanan.push(i);
  const k = yanan.length;
  const duzeltme = new Uint8Array(yapi.nVeri);
  if (k === 0) return { duzeltme, ciftYuzler: [], sinirYuzler: [], zlParite: 0 };

  const mesafe = new Float64Array(k * k);
  const sinir = new Float64Array(k);
  const sinirTur: ('ust' | 'alt')[] = new Array(k);

  // Eşitlikte Z_L ile çift olan sınıfı seçmek için:
  // Üst sınıra eşleme Z_L'yi 1 değiştirir; alt sınıra eşleme 0 değiştirir.
  // İç eşleme de Z_L'yi 0 değiştirir. Üst sınır maliyetine çok küçük +1e-4 ekleyerek
  // eşit ağırlıkta hep en az üst-sınır (yani Z_L-çift) çözüm seçilir.
  // Not: iki üst-sınır eşlemesi (Z_L çift) vs bir üst-sınır + bir alt-sınır (Z_L tek)
  // arasında eşitlikte iki üst-sınırın seçilmesi için tam iki-sınıf denetimi (d=3 gibi küçük k'da)
  // yapılır; böylece "eşitlikte Z_L ile çift olan sınıf seçilir" kuralı her durumda kesin tutar.
  const EPS = 1e-4;
  for (let i = 0; i < k; i++) {
    const fi = yanan[i];
    const du = yapi.ustMesafe[fi];
    const da = yapi.altMesafe[fi];
    if (du < da) {
      sinir[i] = du + EPS;
      sinirTur[i] = 'ust';
    } else {
      sinir[i] = da;
      sinirTur[i] = 'alt';
    }
    for (let j = i + 1; j < k; j++) {
      const d = yapi.zMesafe[fi * nZ + yanan[j]];
      mesafe[i * k + j] = d;
      mesafe[j * k + i] = d;
    }
  }

  // d=3 (nZ=4, k≤4) veya küçük k'da iki Z_L paritesi ayrı ayrı en küçük ağırlıkla bulunup eşitlikte çift seçilir
  let res = enAzAgirlikliEslestir(mesafe, sinir, k);

  if (k <= 4) {
    // İki Z_L sınıfını da kesin karşılaştır: tek ve çift üst-sınır paritesi
    let enCift = 1e9;
    let enTek = 1e9;
    let secCift: { ciftler: [number, number][]; sinira: { idx: number; tur: 'ust' | 'alt' }[] } | null = null;
    let secTek: { ciftler: [number, number][]; sinira: { idx: number; tur: 'ust' | 'alt' }[] } | null = null;

    const ara = (
      mask: number,
      w: number,
      par: number,
      ciftler: [number, number][],
      sinira: { idx: number; tur: 'ust' | 'alt' }[],
    ) => {
      if (mask === 0) {
        if (par === 0 && w < enCift) {
          enCift = w;
          secCift = { ciftler: ciftler.slice(), sinira: sinira.slice() };
        } else if (par === 1 && w < enTek) {
          enTek = w;
          secTek = { ciftler: ciftler.slice(), sinira: sinira.slice() };
        }
        return;
      }
      const lsb = mask & -mask;
      const i = 31 - Math.clz32(lsb);
      const geri = mask ^ lsb;
      const fi = yanan[i];
      // Üst sınır
      sinira.push({ idx: i, tur: 'ust' });
      ara(geri, w + yapi.ustMesafe[fi], par ^ 1, ciftler, sinira);
      sinira.pop();
      // Alt sınır
      sinira.push({ idx: i, tur: 'alt' });
      ara(geri, w + yapi.altMesafe[fi], par, ciftler, sinira);
      sinira.pop();
      // Başka bir j ile eşle
      let rem = geri;
      while (rem) {
        const lj = rem & -rem;
        const j = 31 - Math.clz32(lj);
        ciftler.push([i, j]);
        ara(geri ^ lj, w + yapi.zMesafe[fi * nZ + yanan[j]], par, ciftler, sinira);
        ciftler.pop();
        rem ^= lj;
      }
    };
    ara((1 << k) - 1, 0, 0, [], []);
    // Eşitlikte Z_L ile çift olan sınıf seçilir (enCift <= enTek)
    const kazanan = enCift <= enTek ? secCift! : secTek!;
    const ciftYuzler: [number, number][] = kazanan.ciftler.map(([a, b]) => [yanan[a], yanan[b]]);
    const sinirYuzler = kazanan.sinira.map(({ idx, tur }) => ({ yuz: yanan[idx], sinir: tur }));
    let zlParite = 0;
    for (const s of sinirYuzler) if (s.sinir === 'ust') zlParite ^= 1;
    if (yolGerekli) {
      for (const [f1, f2] of ciftYuzler) {
        for (const q of enKisaYolKubitleri(yapi, f1, f2)) duzeltme[q] ^= 1;
      }
      for (const s of sinirYuzler) {
        const hedef = s.sinir === 'ust' ? nZ : nZ + 1;
        for (const q of enKisaYolKubitleri(yapi, s.yuz, hedef)) duzeltme[q] ^= 1;
      }
    }
    return { duzeltme, ciftYuzler, sinirYuzler, zlParite };
  }

  const ciftYuzler: [number, number][] = res.ciftler.map(([a, b]) => [yanan[a], yanan[b]]);
  const sinirYuzler = res.sinira.map((i) => ({ yuz: yanan[i], sinir: sinirTur[i] }));
  let zlParite = 0;
  for (const s of sinirYuzler) if (s.sinir === 'ust') zlParite ^= 1;

  if (yolGerekli) {
    for (const [f1, f2] of ciftYuzler) {
      for (const q of enKisaYolKubitleri(yapi, f1, f2)) duzeltme[q] ^= 1;
    }
    for (const s of sinirYuzler) {
      const hedef = s.sinir === 'ust' ? nZ : nZ + 1;
      for (const q of enKisaYolKubitleri(yapi, s.yuz, hedef)) duzeltme[q] ^= 1;
    }
  }
  return { duzeltme, ciftYuzler, sinirYuzler, zlParite };
}

/**
 * d = 3 için 512 X-hata durumunun TAM toplamıyla mantıksal hata olasılığı.
 * Eşitlikte Z_L ile çift olan sınıf seçilir.
 */
export function d3TamMantiksalHata(p: number): number {
  const yapi = yuzeyKoduKur(3);
  const hata = new Uint8Array(9);
  // 16 sendromun her biri için çözücünün Z_L paritesini bir kez hesapla
  const cozumParite = new Uint8Array(16);
  const sBuf = new Uint8Array(4);
  for (let sMask = 0; sMask < 16; sMask++) {
    for (let i = 0; i < 4; i++) sBuf[i] = (sMask >> i) & 1;
    cozumParite[sMask] = yuzeyCoz2B(yapi, sBuf, false).zlParite;
  }

  let toplam = 0;
  for (let mask = 0; mask < 512; mask++) {
    let w = 0;
    for (let q = 0; q < 9; q++) {
      const b = (mask >> q) & 1;
      hata[q] = b;
      w += b;
    }
    const s = zSendromHesapla(yapi, hata);
    const sMask = s[0] | (s[1] << 1) | (s[2] << 2) | (s[3] << 3);
    const gercekZl = (hata[0] ^ hata[1] ^ hata[2]) & 1;
    if ((gercekZl ^ cozumParite[sMask]) === 1) {
      toplam += Math.pow(p, w) * Math.pow(1 - p, 9 - w);
    }
  }
  return toplam;
}

/** Tohumlu deterministik üreteç (xorshift32). */
export function tohumluUretec(tohum: number): () => number {
  let x = (tohum >>> 0) || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

/**
 * 2B mükemmel ölçüm Monte Carlo mantıksal hata oranı (tohumlu).
 */
export function monteCarlo2B(yapi: YuzeyKoduYapi, p: number, deneme: number, tohum = 3801): number {
  const rast = tohumluUretec(tohum);
  const n = yapi.nVeri;
  const hata = new Uint8Array(n);
  let basarisiz = 0;

  for (let t = 0; t < deneme; t++) {
    let zlHata = 0;
    for (let q = 0; q < n; q++) {
      const f = rast() < p ? 1 : 0;
      hata[q] = f;
      if (q < yapi.d) zlHata ^= f;
    }
    const s = zSendromHesapla(yapi, hata);
    const coz = yuzeyCoz2B(yapi, s, false);
    if ((zlHata ^ coz.zlParite) === 1) basarisiz++;
  }
  return basarisiz / deneme;
}

/**
 * 3B hatalı ölçüm kipi (d gürültülü tur + 1 hatasız son okuma, 3B uzay-zaman eşleştirme).
 * Aynı p ile hem veri bit dönmesi hem ölçüm hatası oluşur.
 */
export function monteCarlo3B(yapi: YuzeyKoduYapi, p: number, deneme: number, tohum = 3802): number {
  const rast = tohumluUretec(tohum);
  const d = yapi.d;
  const n = yapi.nVeri;
  const nZ = yapi.zYuzler.length;
  const hata = new Uint8Array(n);
  const oncekiOkuma = new Uint8Array(nZ);
  const simdikiOkuma = new Uint8Array(nZ);
  const olayF: number[] = [];
  const olayT: number[] = [];
  let basarisiz = 0;

  for (let rep = 0; rep < deneme; rep++) {
    hata.fill(0);
    oncekiOkuma.fill(0);
    olayF.length = 0;
    olayT.length = 0;

    for (let tur = 0; tur <= d; tur++) {
      const sonTur = tur === d;
      if (!sonTur) {
        for (let q = 0; q < n; q++) {
          if (rast() < p) hata[q] ^= 1;
        }
      }
      for (let fi = 0; fi < nZ; fi++) {
        let par = 0;
        const ks = yapi.zYuzler[fi].kubitler;
        for (let j = 0; j < ks.length; j++) par ^= hata[ks[j]];
        if (!sonTur && rast() < p) par ^= 1;
        simdikiOkuma[fi] = par;
        if ((par ^ oncekiOkuma[fi]) === 1) {
          olayF.push(fi);
          olayT.push(tur);
        }
        oncekiOkuma[fi] = par;
      }
    }

    let zlHata = 0;
    for (let c = 0; c < d; c++) zlHata ^= hata[c];

    const k = olayF.length;
    let zlCoz = 0;
    if (k > 0) {
      const mesafe = new Float64Array(k * k);
      const sinir = new Float64Array(k);
      const sinirUst = new Uint8Array(k);
      for (let i = 0; i < k; i++) {
        const fi = olayF[i];
        const du = yapi.ustMesafe[fi];
        const da = yapi.altMesafe[fi];
        if (du < da) {
          sinir[i] = du + 1e-4;
          sinirUst[i] = 1;
        } else {
          sinir[i] = da;
          sinirUst[i] = 0;
        }
        for (let j = i + 1; j < k; j++) {
          const dist = yapi.zMesafe[fi * nZ + olayF[j]] + Math.abs(olayT[i] - olayT[j]);
          mesafe[i * k + j] = dist;
          mesafe[j * k + i] = dist;
        }
      }
      const res = enAzAgirlikliEslestir(mesafe, sinir, k);
      for (let i = 0; i < res.sinira.length; i++) {
        if (sinirUst[res.sinira[i]]) zlCoz ^= 1;
      }
    }

    if ((zlHata ^ zlCoz) === 1) basarisiz++;
  }
  return basarisiz / deneme;
}
