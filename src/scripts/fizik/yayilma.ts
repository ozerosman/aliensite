// Rastgele yürüyüş (1B ve 2B kafes) ve ısı denklemi (1B Crank–Nicolson, 2B açık şema).
// D = l² / (2 d Δt): 1B'de d = 1, 2B'de d = 2.
import { mulberry32 } from '../kimya/gaz.ts';

export type KenarKosulu = 'sabit' | 'yalitilmis';

/** Yayılma katsayısı D = l² / (2 d Δt). */
export function yayilmaKatsayisi(adimBoyu: number, dt: number, boyut: 1 | 2): number {
  return (adimBoyu * adimBoyu) / (2 * boyut * dt);
}

/**
 * 1B kafes yürüyüşünde 2N adımda başlangıç noktasına dönme tam olasılığı:
 * C(2N, N) · 2^(-2N) = Π_{k=1}^N (2k - 1) / (2k).
 */
export function basaDonmeOlasiligi(ikiN: number): number {
  if (ikiN < 0 || ikiN % 2 !== 0) return 0;
  const N = ikiN / 2;
  let p = 1;
  for (let k = 1; k <= N; k++) {
    p *= (2 * k - 1) / (2 * k);
  }
  return p;
}

/** Tohumlu 1B kafes yürüyüşü: `sayi` yürüyüşçü `adim` adım atar (±1). */
export function yuruyus1B(sayi: number, adim: number, tohum = 3001): Int32Array {
  const rng = mulberry32(tohum);
  const x = new Int32Array(sayi);
  for (let i = 0; i < sayi; i++) {
    let pos = 0;
    for (let s = 0; s < adim; s++) {
      pos += rng() < 0.5 ? -1 : 1;
    }
    x[i] = pos;
  }
  return x;
}

export { normalBirikimli, normalYogunluk } from '../matematik/dagilim.ts';

// ============================================================================
//  1B Isı Denklemi: Crank–Nicolson (u_t = D u_xx)
// ============================================================================

export interface Isi1BDurum {
  readonly n: number;
  readonly dx: number;
  readonly D: number;
  readonly kenar: KenarKosulu;
  readonly u: Float64Array;
  t: number;
  // Thomas çözücü çalışma dizileri
  readonly sag: Float64Array;
  readonly cUssu: Float64Array;
  readonly dUssu: Float64Array;
}

export function isi1BKur(n: number, dx: number, D: number, kenar: KenarKosulu = 'sabit'): Isi1BDurum {
  return {
    n,
    dx,
    D,
    kenar,
    u: new Float64Array(n),
    t: 0,
    sag: new Float64Array(n),
    cUssu: new Float64Array(n),
    dUssu: new Float64Array(n),
  };
}

/**
 * Tek 1B Crank–Nicolson adımı (koşulsuz kararlı, ikinci mertebe, yalıtılmış kenarda tam korunumlu).
 * (I - (r/2) L) u^{n+1} = (I + (r/2) L) u^n, r = D dt / dx².
 */
export function isi1BAdim(d: Isi1BDurum, dt: number): void {
  const { n, dx, D, kenar, u, sag, cUssu, dUssu } = d;
  if (n < 3) return;
  const lam = (0.5 * D * dt) / (dx * dx);

  if (kenar === 'sabit') {
    // Uçlar sabit (Dirichlet): u[0] ve u[n-1] değişmez
    const m = n - 2;
    for (let i = 1; i <= m; i++) {
      sag[i] = lam * u[i - 1] + (1 - 2 * lam) * u[i] + lam * u[i + 1];
    }
    sag[1] += lam * u[0];
    sag[m] += lam * u[n - 1];

    const diag = 1 + 2 * lam;
    const altUst = -lam;
    cUssu[1] = altUst / diag;
    dUssu[1] = sag[1] / diag;
    for (let i = 2; i <= m; i++) {
      const payda = diag - altUst * cUssu[i - 1];
      cUssu[i] = i < m ? altUst / payda : 0;
      dUssu[i] = (sag[i] - altUst * dUssu[i - 1]) / payda;
    }
    u[m] = dUssu[m];
    for (let i = m - 1; i >= 1; i--) {
      u[i] = dUssu[i] - cUssu[i] * u[i + 1];
    }
  } else {
    // Yalıtılmış kenar (sonlu hacim Neumann): uçlarda sıfır akı → ∑ u_i makine duyarlığında korunur
    sag[0] = (1 - lam) * u[0] + lam * u[1];
    for (let i = 1; i < n - 1; i++) {
      sag[i] = lam * u[i - 1] + (1 - 2 * lam) * u[i] + lam * u[i + 1];
    }
    sag[n - 1] = lam * u[n - 2] + (1 - lam) * u[n - 1];

    const altUst = -lam;
    const diag0 = 1 + lam;
    cUssu[0] = altUst / diag0;
    dUssu[0] = sag[0] / diag0;
    for (let i = 1; i < n; i++) {
      const diag = i === n - 1 ? 1 + lam : 1 + 2 * lam;
      const payda = diag - altUst * cUssu[i - 1];
      cUssu[i] = i < n - 1 ? altUst / payda : 0;
      dUssu[i] = (sag[i] - altUst * dUssu[i - 1]) / payda;
    }
    u[n - 1] = dUssu[n - 1];
    for (let i = n - 2; i >= 0; i--) {
      u[i] = dUssu[i] - cUssu[i] * u[i + 1];
    }
  }
  d.t += dt;
}

// ============================================================================
//  2B Isı Denklemi (açık şema, r = D dt / dx² ≤ 0,2) ve 2B Kafes Yürüyüşü
// ============================================================================

export interface Isi2BDurum {
  readonly nx: number;
  readonly ny: number;
  readonly dx: number;
  readonly D: number;
  readonly kenar: KenarKosulu;
  u: Float64Array;
  uYedek: Float64Array;
  /** 1 = yalıtkan duvar, 0 = iletken ortam */
  readonly duvar: Uint8Array;
  t: number;
}

export function isi2BKur(nx: number, ny: number, dx = 1, D = 0.25, kenar: KenarKosulu = 'yalitilmis'): Isi2BDurum {
  const n = nx * ny;
  return {
    nx,
    ny,
    dx,
    D,
    kenar,
    u: new Float64Array(n),
    uYedek: new Float64Array(n),
    duvar: new Uint8Array(n),
    t: 0,
  };
}

/**
 * 2B açık şema adımı (r = D dt / dx² ≤ 0,2).
 * Akı biçimi: duvar hücrelerinden ve yalıtılmış dış kenarlardan akı geçmez → toplam ısı korunur.
 */
export function isi2BAdim(d: Isi2BDurum, dt: number): void {
  const { nx, ny, dx, D, kenar, u, uYedek, duvar } = d;
  const r = (D * dt) / (dx * dx);
  if (r > 0.2 + 1e-12) {
    throw new RangeError(`2B açık şemada D dt / dx² ≤ 0,2 olmalı (verilen ${r}).`);
  }

  for (let y = 0; y < ny; y++) {
    const satir = y * nx;
    for (let x = 0; x < nx; x++) {
      const idx = satir + x;
      if (duvar[idx] === 1) {
        uYedek[idx] = 0;
        continue;
      }
      if (kenar === 'sabit' && (x === 0 || x === nx - 1 || y === 0 || y === ny - 1)) {
        uYedek[idx] = u[idx];
        continue;
      }

      const uc = u[idx];
      let lap = 0;
      if (x > 0 && duvar[idx - 1] === 0) lap += u[idx - 1] - uc;
      if (x + 1 < nx && duvar[idx + 1] === 0) lap += u[idx + 1] - uc;
      if (y > 0 && duvar[idx - nx] === 0) lap += u[idx - nx] - uc;
      if (y + 1 < ny && duvar[idx + nx] === 0) lap += u[idx + nx] - uc;

      uYedek[idx] = uc + r * lap;
    }
  }

  // Tampon takası (kare başına yeni dizi yok)
  d.u = uYedek;
  d.uYedek = u;
  d.t += dt;
}

/** 2B ızgarada duvar dışı toplam ısı ∑ u. */
export function toplamIsi2B(d: Isi2BDurum): number {
  const { u, duvar } = d;
  let top = 0;
  for (let i = 0; i < u.length; i++) {
    if (duvar[i] === 0) top += u[i];
  }
  return top;
}

export interface Yuruyus2BDurum {
  readonly sayi: number;
  readonly nx: number;
  readonly ny: number;
  readonly x: Int16Array;
  readonly y: Int16Array;
  readonly x0: Int16Array;
  readonly y0: Int16Array;
  /** Geri sarma için son `gecmisKapasite` adımın yönleri (0:+x, 1:-x, 2:+y, 3:-y, 4:dur) */
  readonly gecmis: Uint8Array;
  readonly gecmisKapasite: number;
  gecmisDolu: number;
  adimSayisi: number;
  readonly rng: () => number;
}

export function yuruyus2BKur(
  sayi: number,
  nx: number,
  ny: number,
  cx: number,
  cy: number,
  tohum = 3002,
  gecmisKapasite = 240,
): Yuruyus2BDurum {
  const x = new Int16Array(sayi);
  const y = new Int16Array(sayi);
  const x0 = new Int16Array(sayi);
  const y0 = new Int16Array(sayi);
  x.fill(cx);
  y.fill(cy);
  x0.fill(cx);
  y0.fill(cy);
  return {
    sayi,
    nx,
    ny,
    x,
    y,
    x0,
    y0,
    gecmis: new Uint8Array(sayi * gecmisKapasite),
    gecmisKapasite,
    gecmisDolu: 0,
    adimSayisi: 0,
    rng: mulberry32(tohum),
  };
}

const YON_DX = [1, -1, 0, 0, 0];
const YON_DY = [0, 0, 1, -1, 0];

/** 2B kafes yürüyüşünde bütün tanecikleri 1 adım ilerletir (duvarlardan ve kenarlardan yansır). */
export function yuruyus2BAdim(w: Yuruyus2BDurum, duvar?: Uint8Array): void {
  const { sayi, nx, ny, x, y, gecmis, gecmisKapasite, rng } = w;
  let slot = w.gecmisDolu;
  if (slot >= gecmisKapasite) {
    // En eski adımı kaydır (geri sarma son `gecmisKapasite` adımı kapsar)
    gecmis.copyWithin(0, sayi);
    slot = gecmisKapasite - 1;
  } else {
    w.gecmisDolu++;
  }
  const taban = slot * sayi;

  for (let i = 0; i < sayi; i++) {
    const yon = (rng() * 4) | 0;
    const nx1 = x[i] + YON_DX[yon];
    const ny1 = y[i] + YON_DY[yon];
    if (nx1 >= 0 && nx1 < nx && ny1 >= 0 && ny1 < ny && (!duvar || duvar[ny1 * nx + nx1] === 0)) {
      x[i] = nx1;
      y[i] = ny1;
      gecmis[taban + i] = yon;
    } else {
      gecmis[taban + i] = 4;
    }
  }
  w.adimSayisi++;
}

/** Kayıtlı son adımı tam tersine sarar ("Filmi geri sar"). */
export function yuruyus2BGeri(w: Yuruyus2BDurum): boolean {
  if (w.gecmisDolu <= 0) return false;
  w.gecmisDolu--;
  const taban = w.gecmisDolu * w.sayi;
  const { sayi, x, y, gecmis } = w;
  for (let i = 0; i < sayi; i++) {
    const yon = gecmis[taban + i];
    x[i] -= YON_DX[yon];
    y[i] -= YON_DY[yon];
  }
  if (w.adimSayisi > 0) w.adimSayisi--;
  return true;
}

/** 2B yürüyüşçülerin başlangıçlarından ortalama kare uzaklığı ⟨r²⟩. */
export function ortalamaKareUzaklik2B(w: Yuruyus2BDurum): number {
  const { sayi, x, y, x0, y0 } = w;
  let top = 0;
  for (let i = 0; i < sayi; i++) {
    const dx = x[i] - x0[i];
    const dy = y[i] - y0[i];
    top += dx * dx + dy * dy;
  }
  return sayi > 0 ? top / sayi : 0;
}
