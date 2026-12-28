// 2B kare ızgarada Ising modeli (J = k_B = 1, kenarlar sarmal).
// E = -∑_<i,j> s_i s_j - h ∑_i s_i; spinler Int8Array (+1 veya -1).
import { mulberry32 } from '../kimya/gaz.ts';

/** Kritik sıcaklık: T_c = 2 / ln(1 + √2) ≈ 2,2691853142 */
export const TC = 2 / Math.log(1 + Math.SQRT2);

export interface IsingAyar {
  /** Izgara kenarı (L×L) */
  L?: number;
  /** Sıcaklık (T > 0) */
  T?: number;
  /** Dış manyetik alan */
  h?: number;
  /** Başlangıç düzeni: 'yukari' (tümü +1), 'asagi' (tümü -1) veya 'rastgele' */
  baslangic?: 'yukari' | 'asagi' | 'rastgele';
  /** Rastgele üreteç tohumu */
  tohum?: number;
}

export interface IsingDurum {
  readonly L: number;
  readonly n: number;
  readonly spinler: Int8Array;
  T: number;
  h: number;
  /** Toplam spin ∑ s_i */
  toplamSpin: number;
  /** Metropolis kabul olasılığı tablosu: indeks = (s > 0 ? 5 : 0) + ((komsuToplam + 4) >> 1) */
  readonly olasilikTablosu: Float64Array;
  /** Tablonun hangi (T, h) için hesaplandığı */
  tabloT: number;
  tabloH: number;
  /** Wolff küme yığını (kare başına ayırma yok) */
  readonly yigin: Int32Array;
  readonly rng: () => number;
}

/** Aritmetik-geometrik ortalama ile tam birinci tür eliptik integral K(k). */
export function eliptikK(k: number): number {
  const ak = Math.abs(k);
  if (ak >= 1) return Infinity;
  return eliptikKtamamlayici(Math.sqrt(1 - ak * ak));
}

/** k' = √(1 - k²) cinsinden K(k): k → 1 yakınında basamak kaybı olmaz. */
function eliptikKtamamlayici(kUssu: number): number {
  if (kUssu <= 0) return Infinity;
  let a = 1;
  let b = kUssu;
  for (let i = 0; i < 32; i++) {
    const an = 0.5 * (a + b);
    const bn = Math.sqrt(a * b);
    if (Math.abs(an - bn) <= 1e-15 * an) {
      a = an;
      break;
    }
    a = an;
    b = bn;
  }
  return Math.PI / (2 * a);
}

/** Onsager kendiliğinden mıknatıslanma: m(T) = [1 - sinh⁻⁴(2/T)]^(1/8), T ≥ T_c için 0. */
export function onsagerM(T: number): number {
  if (T <= 0) return 1;
  if (T >= TC) return 0;
  const ikiBeta = 2 / T;
  if (ikiBeta > 350) return 1;
  const s = Math.sinh(ikiBeta);
  const ic = 1 - 1 / (s * s * s * s);
  return ic > 0 ? Math.pow(ic, 0.125) : 0;
}

/** Onsager spin başına enerji: u(T) (J = k_B = 1, h = 0). */
export function onsagerU(T: number): number {
  if (T <= 0) return -2;
  const ikiBeta = 2 / T;
  // Çok düşük sıcaklıkta sinh/cosh taşmasını önle: u(T) → -2
  if (ikiBeta > 35) return -2;
  const th = Math.tanh(ikiBeta);
  const coth = 1 / th;
  const c = 2 * th * th - 1; // = -k' ya da +k' (işaretli)
  const kUssu = Math.abs(c);
  if (kUssu < 1e-13) {
    // T = T_c sınırında c * K(k) → 0, u(T_c) = -√2
    return -coth;
  }
  const K = eliptikKtamamlayici(kUssu);
  return -coth * (1 + (2 / Math.PI) * c * K);
}

/** L ≤ 4 kare ızgarada (sarmal, her spin 2 bağ sayar, h = 0) bütün 2^(L²) durumu tam sayar. */
export function tamToplam(L: number, T: number): { u: number; mutlakM: number } {
  if (L < 1 || L > 4) {
    throw new RangeError('tamToplam yalnız 1 ≤ L ≤ 4 için tanımlıdır.');
  }
  const n = L * L;
  const toplamDurum = 1 << n;
  const sag = new Int32Array(n);
  const alt = new Int32Array(n);
  for (let y = 0; y < L; y++) {
    const yAlt = ((y + 1) % L) * L;
    const satir = y * L;
    for (let x = 0; x < L; x++) {
      const idx = satir + x;
      sag[idx] = satir + ((x + 1) % L);
      alt[idx] = yAlt + x;
    }
  }

  // E_min = -2n; üstel taşma/sıfırlanmayı engellemek için enerjiyi kaydır
  const eMin = -2 * n;
  let Z = 0;
  let eTop = 0;
  let mTop = 0;

  for (let maske = 0; maske < toplamDurum; maske++) {
    let e = 0;
    let m = 0;
    for (let i = 0; i < n; i++) {
      const si = (maske >>> i) & 1 ? 1 : -1;
      const sSag = (maske >>> sag[i]) & 1 ? 1 : -1;
      const sAlt = (maske >>> alt[i]) & 1 ? 1 : -1;
      e -= si * (sSag + sAlt);
      m += si;
    }
    const w = Math.exp(-(e - eMin) / T);
    Z += w;
    eTop += w * e;
    mTop += w * Math.abs(m);
  }

  return {
    u: eTop / (Z * n),
    mutlakM: mTop / (Z * n),
  };
}

/** Metropolis kabul olasılık tablosunu (T, h) için günceller. */
export function tabloGuncelle(d: IsingDurum): void {
  const T = Math.max(1e-6, d.T);
  const h = d.h;
  const tablo = d.olasilikTablosu;
  for (let siIdx = 0; siIdx < 2; siIdx++) {
    const s = siIdx === 0 ? -1 : 1;
    for (let kIdx = 0; kIdx < 5; kIdx++) {
      const komsu = kIdx * 2 - 4; // -4, -2, 0, +2, +4
      const dE = 2 * s * (komsu + h);
      tablo[siIdx * 5 + kIdx] = Math.abs(dE) < 1e-12 ? 0.5 : dE < 0 ? 1 : Math.exp(-dE / T);
    }
  }
  d.tabloT = d.T;
  d.tabloH = d.h;
}

export function isingKur(ayar: IsingAyar = {}): IsingDurum {
  const L = ayar.L ?? 256;
  const n = L * L;
  const T = ayar.T ?? 2.0;
  const h = ayar.h ?? 0;
  const baslangic = ayar.baslangic ?? 'yukari';
  const rng = mulberry32(ayar.tohum ?? 2201);

  const spinler = new Int8Array(n);
  let toplamSpin = 0;
  if (baslangic === 'yukari') {
    spinler.fill(1);
    toplamSpin = n;
  } else if (baslangic === 'asagi') {
    spinler.fill(-1);
    toplamSpin = -n;
  } else {
    for (let i = 0; i < n; i++) {
      const s = rng() < 0.5 ? -1 : 1;
      spinler[i] = s;
      toplamSpin += s;
    }
  }

  const d: IsingDurum = {
    L,
    n,
    spinler,
    T,
    h,
    toplamSpin,
    olasilikTablosu: new Float64Array(10),
    tabloT: Number.NaN,
    tabloH: Number.NaN,
    yigin: new Int32Array(n),
    rng,
  };
  tabloGuncelle(d);
  return d;
}

/** Toplam spin değerini sıfırdan hesaplar (elle boyama vb. sonrası tutarlılık için). */
export function toplamSpinHesapla(d: IsingDurum): number {
  const { spinler, n } = d;
  let top = 0;
  for (let i = 0; i < n; i++) top += spinler[i];
  d.toplamSpin = top;
  return top;
}

/** Spin başına enerji u = E / N (sarmal sınır, her spin sağ ve alt bağı sayar). */
export function spinBasinaEnerji(d: IsingDurum): number {
  const { L, spinler, h } = d;
  let bagTop = 0;
  let spinTop = 0;
  for (let y = 0; y < L; y++) {
    const satir = y * L;
    const altSatir = (y + 1 < L ? y + 1 : 0) * L;
    for (let x = 0; x < L; x++) {
      const idx = satir + x;
      const s = spinler[idx];
      const xSag = x + 1 < L ? x + 1 : 0;
      bagTop += s * (spinler[satir + xSag] + spinler[altSatir + x]);
      spinTop += s;
    }
  }
  return (-bagTop - h * spinTop) / d.n;
}

/** İşaretli mıknatıslanma m = (1/N) ∑ s_i. */
export function miknatislanma(d: IsingDurum): number {
  return d.toplamSpin / d.n;
}

/**
 * Bir tam Metropolis taraması (dama tahtası sırasıyla: önce (x+y) çift, sonra tek).
 * Olasılıklar önceden hesaplanan tablodan okunur.
 */
export function metropolisTarama(d: IsingDurum): void {
  if (d.tabloT !== d.T || d.tabloH !== d.h) tabloGuncelle(d);
  const { L, spinler, olasilikTablosu, rng } = d;
  let topSpin = d.toplamSpin;

  for (let renk = 0; renk < 2; renk++) {
    for (let y = 0; y < L; y++) {
      const satir = y * L;
      const ust = (y > 0 ? y - 1 : L - 1) * L;
      const alt = (y + 1 < L ? y + 1 : 0) * L;
      const xBas = (y + renk) & 1;
      for (let x = xBas; x < L; x += 2) {
        const idx = satir + x;
        const s = spinler[idx];
        const xSol = x > 0 ? x - 1 : L - 1;
        const xSag = x + 1 < L ? x + 1 : 0;
        const komsu = spinler[satir + xSol] + spinler[satir + xSag] + spinler[ust + x] + spinler[alt + x];
        const p = olasilikTablosu[(s > 0 ? 5 : 0) + ((komsu + 4) >> 1)];
        if (p >= 1 || rng() < p) {
          spinler[idx] = -s;
          topSpin -= s + s;
        }
      }
    }
  }
  d.toplamSpin = topSpin;
}

/**
 * Tek bir Wolff kümesi çevirir (yalnız h = 0 için geçerlidir).
 * Dönüş: çevrilen spin sayısı (h ≠ 0 ise 0 döner, ızgaraya dokunmaz).
 */
export function wolffAdim(d: IsingDurum): number {
  if (Math.abs(d.h) > 1e-12) return 0;
  const { L, n, spinler, yigin, rng } = d;
  const T = Math.max(1e-6, d.T);
  const pEkle = 1 - Math.exp(-2 / T);

  const bas = Math.floor(rng() * n);
  const hedef = spinler[bas];
  const yeni = -hedef;

  // Kümedeki spinleri eklerken hemen çevir: ziyaret dizisine gerek kalmaz
  spinler[bas] = yeni;
  let yiginBoy = 1;
  yigin[0] = bas;
  let cevrilen = 1;

  while (yiginBoy > 0) {
    const idx = yigin[--yiginBoy];
    const y = (idx / L) | 0;
    const x = idx - y * L;
    const satir = y * L;

    const k0 = satir + (x > 0 ? x - 1 : L - 1);
    if (spinler[k0] === hedef && rng() < pEkle) {
      spinler[k0] = yeni;
      yigin[yiginBoy++] = k0;
      cevrilen++;
    }
    const k1 = satir + (x + 1 < L ? x + 1 : 0);
    if (spinler[k1] === hedef && rng() < pEkle) {
      spinler[k1] = yeni;
      yigin[yiginBoy++] = k1;
      cevrilen++;
    }
    const k2 = (y > 0 ? y - 1 : L - 1) * L + x;
    if (spinler[k2] === hedef && rng() < pEkle) {
      spinler[k2] = yeni;
      yigin[yiginBoy++] = k2;
      cevrilen++;
    }
    const k3 = (y + 1 < L ? y + 1 : 0) * L + x;
    if (spinler[k3] === hedef && rng() < pEkle) {
      spinler[k3] = yeni;
      yigin[yiginBoy++] = k3;
      cevrilen++;
    }
  }

  d.toplamSpin += 2 * yeni * cevrilen;
  return cevrilen;
}

/** Daire biçimli bir bölgedeki spinleri hedef değere (+1 veya -1) çevirir. */
export function bolgeCevir(d: IsingDurum, cx: number, cy: number, yaricap: number, hedef: 1 | -1): void {
  const { L, spinler } = d;
  const r2 = yaricap * yaricap;
  const rTam = Math.ceil(yaricap);
  let delta = 0;

  for (let dy = -rTam; dy <= rTam; dy++) {
    const yy = ((Math.round(cy) + dy) % L + L) % L;
    const satir = yy * L;
    for (let dx = -rTam; dx <= rTam; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const xx = ((Math.round(cx) + dx) % L + L) % L;
      const idx = satir + xx;
      const eski = spinler[idx];
      if (eski !== hedef) {
        spinler[idx] = hedef;
        delta += hedef - eski;
      }
    }
  }
  d.toplamSpin += delta;
}

/**
 * 2×2 çoğunluk blok küçültmesi (ölçek değişmezliği / renormalizasyon görünümü).
 * Eşitlikte (toplam 0) blok koordinatına bağlı belirlenimci kırıcı kullanır ki titremesin.
 */
export function blokKucult(kaynak: Int8Array, L: number, hedef: Int8Array): number {
  const yeniL = L >> 1;
  for (let y = 0; y < yeniL; y++) {
    const s0 = (y << 1) * L;
    const s1 = s0 + L;
    const hSatir = y * yeniL;
    for (let x = 0; x < yeniL; x++) {
      const x0 = x << 1;
      const top = kaynak[s0 + x0] + kaynak[s0 + x0 + 1] + kaynak[s1 + x0] + kaynak[s1 + x0 + 1];
      if (top > 0) {
        hedef[hSatir + x] = 1;
      } else if (top < 0) {
        hedef[hSatir + x] = -1;
      } else {
        // 2 yukarı 2 aşağı: köşegen spini seç (yansız, kare kare yanıp sönmez)
        hedef[hSatir + x] = kaynak[s0 + x0 + ((x + y) & 1)];
      }
    }
  }
  return yeniL;
}
