// Kenarı sabit gergin kare ve daire zar (2B dalga denklemi):
//   u_tt = c² ∇²u − 2γ u_t + itme,   kenar L = 1, c = 1, Δt = 0,5 Δx.
// Kum modeli (kabul): taneler yerel titreşim genliğiyle orantılı rastgele kayar,
// genliğin sıfıra indiği düğüm çizgilerinde birikir. Tüm diziler bir kez ayrılır.

export type ZarSekli = 'kare' | 'daire';

export interface LevhaAyar {
  /** Izgara boyutu (varsayılan 129; 97 de seçilebilir). */
  n?: number;
  /** Sönüm katsayısı γ (1/s). */
  sonum?: number;
  /** Zar biçimi: kare ya da daire (daire ızgarada merdiven kenarlı yaklaşım). */
  sekil?: ZarSekli;
  /** Kum tanesi sayısı (varsayılan 6000). */
  kumSayisi?: number;
  /** Kum için rastgele üreteç tohumu. */
  tohum?: number;
}

export interface LevhaDurum {
  readonly n: number;
  readonly dx: number;
  readonly dt: number;
  readonly kumSayisi: number;
  sonum: number;
  sekil: ZarSekli;
  t: number;
  /** Anlık, önceki ve çalışma yükseklik dizileri (N×N, bir kez ayrılır). */
  u: Float64Array;
  uOnce: Float64Array;
  uYeni: Float64Array;
  /** Izgara aktiflik maskesi: 1 = iç nokta, 0 = sabit kenar (u = 0). */
  readonly maske: Uint8Array;
  /** Yerel titreşim genliği zarfı (kum hareketi için). */
  readonly genlik: Float64Array;
  /** Son adımda genlik dizisindeki tepe değer. */
  tepeGenlik: number;
  /** Kum tanelerinin konumları [0, 1] × [0, 1]. */
  readonly kumX: Float64Array;
  readonly kumY: Float64Array;
  /** Tohumlu PRNG durumu. */
  _rng: number;
}

/** Kare kenarı sabit zarın (L = 1, c = 1) öz frekansı f_{mn} = (1/2) √(m² + n²). */
export function ozFrekans(m: number, n: number): number {
  return 0.5 * Math.hypot(m, n);
}

/** Kare zarın düşük öz frekansları (arayüz işaretleri için). */
export const KARE_MODLAR: ReadonlyArray<{ m: number; n: number; f: number; ad: string }> = [
  { m: 1, n: 1, f: ozFrekans(1, 1), ad: '(1,1)' },
  { m: 1, n: 2, f: ozFrekans(1, 2), ad: '(1,2)' },
  { m: 2, n: 2, f: ozFrekans(2, 2), ad: '(2,2)' },
  { m: 1, n: 3, f: ozFrekans(1, 3), ad: '(1,3)' },
  { m: 2, n: 3, f: ozFrekans(2, 3), ad: '(2,3)' },
  { m: 3, n: 3, f: ozFrekans(3, 3), ad: '(3,3)' },
];

/** Daire zarın (R = 0,5, c = 1) ilk birkaç Bessel öz frekansı: j_{m,k} / (2π R) = j_{m,k} / π. */
export const DAIRE_MODLAR: ReadonlyArray<{ f: number; ad: string }> = [
  { f: 2.4048256 / Math.PI, ad: '(0,1)' },
  { f: 3.831706 / Math.PI, ad: '(1,1)' },
  { f: 5.1356223 / Math.PI, ad: '(2,1)' },
  { f: 5.5200781 / Math.PI, ad: '(0,2)' },
  { f: 7.0155867 / Math.PI, ad: '(1,2)' },
];

/** Hızlı deterministik üreteç (Mulberry32, [0, 1)). */
function sonrakiRng(d: LevhaDurum): number {
  let a = (d._rng + 0x6d2b79f5) >>> 0;
  d._rng = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Maskeyi seçilen şekle göre doldurur ve dışarıdaki noktaları sıfırlar. */
export function maskeKur(d: LevhaDurum, sekil: ZarSekli): void {
  d.sekil = sekil;
  const { n, dx, maske, u, uOnce, uYeni, genlik } = d;
  const rSinir = 0.5 - 0.5 * dx;
  const r2Sinir = rSinir * rSinir;

  for (let j = 0; j < n; j++) {
    const y = j * dx;
    const dy = y - 0.5;
    const satir = j * n;
    for (let i = 0; i < n; i++) {
      const idx = satir + i;
      let aktif = i > 0 && i < n - 1 && j > 0 && j < n - 1;
      if (aktif && sekil === 'daire') {
        const dx0 = i * dx - 0.5;
        aktif = dx0 * dx0 + dy * dy < r2Sinir;
      }
      maske[idx] = aktif ? 1 : 0;
      if (!aktif) {
        u[idx] = 0;
        uOnce[idx] = 0;
        uYeni[idx] = 0;
        genlik[idx] = 0;
      }
    }
  }
}

/** Kum tanelerini aktif zar alanına tekdüze serper (tohumlu). */
export function kumSerp(d: LevhaDurum, tohum?: number): void {
  if (tohum !== undefined) d._rng = (tohum >>> 0) || 1;
  const { kumSayisi, kumX, kumY, sekil } = d;
  for (let k = 0; k < kumSayisi; k++) {
    if (sekil === 'daire') {
      // Dairede alan-düzgün dağılım: r = R √u
      const r = 0.46 * Math.sqrt(sonrakiRng(d));
      const aci = 2 * Math.PI * sonrakiRng(d);
      kumX[k] = 0.5 + r * Math.cos(aci);
      kumY[k] = 0.5 + r * Math.sin(aci);
    } else {
      kumX[k] = 0.03 + 0.94 * sonrakiRng(d);
      kumY[k] = 0.03 + 0.94 * sonrakiRng(d);
    }
  }
}

/** Yeni levha simülasyonu kurar; tüm diziler bir kez ayrılır. */
export function levhaKur(ayar: LevhaAyar = {}): LevhaDurum {
  const n = Math.max(17, Math.round(ayar.n ?? 129));
  const dx = 1 / (n - 1);
  const dt = 0.5 * dx;
  const kumSayisi = Math.max(0, Math.round(ayar.kumSayisi ?? 6000));
  const boyut = n * n;

  const d: LevhaDurum = {
    n,
    dx,
    dt,
    kumSayisi,
    sonum: ayar.sonum ?? 0.15,
    sekil: ayar.sekil ?? 'kare',
    t: 0,
    u: new Float64Array(boyut),
    uOnce: new Float64Array(boyut),
    uYeni: new Float64Array(boyut),
    maske: new Uint8Array(boyut),
    genlik: new Float64Array(boyut),
    tepeGenlik: 0,
    kumX: new Float64Array(kumSayisi),
    kumY: new Float64Array(kumSayisi),
    _rng: ((ayar.tohum ?? 1337) >>> 0) || 1,
  };

  maskeKur(d, d.sekil);
  kumSerp(d);
  return d;
}

/** Zarı tamamen susturur (yükseklik ve hız 0, kum yerini korur). */
export function sustur(d: LevhaDurum): void {
  d.u.fill(0);
  d.uOnce.fill(0);
  d.uYeni.fill(0);
  d.genlik.fill(0);
  d.tepeGenlik = 0;
  d.t = 0;
}

/**
 * Zarı bir başlangıç profili u(x, y) ile hareketsiz (u_t = 0) başlatır.
 * İkinci mertebe başlangıç için uOnce = u + 0,5 (dt/dx)² ∇²u alınır.
 */
export function profilKur(d: LevhaDurum, fn: (x: number, y: number) => number): void {
  const { n, dx, dt, u, uOnce, maske, genlik } = d;
  d.t = 0;
  d.uYeni.fill(0);
  genlik.fill(0);
  for (let j = 0; j < n; j++) {
    const y = j * dx;
    const satir = j * n;
    for (let i = 0; i < n; i++) {
      const idx = satir + i;
      u[idx] = maske[idx] ? fn(i * dx, y) : 0;
    }
  }
  const yarimR2 = 0.5 * (dt / dx) * (dt / dx);
  uOnce.fill(0);
  for (let j = 1; j < n - 1; j++) {
    const satir = j * n;
    for (let i = 1; i < n - 1; i++) {
      const idx = satir + i;
      if (!maske[idx]) continue;
      const lap = u[idx - 1] + u[idx + 1] + u[idx - n] + u[idx + n] - 4 * u[idx];
      uOnce[idx] = u[idx] + yarimR2 * lap;
    }
  }
}

/** Kare zarın (m, n) öz şekliyle başlatır: sin(mπx) sin(nπy). */
export function ozSekilBaslat(d: LevhaDurum, m: number, nMod: number, genlik = 1): void {
  profilKur(d, (x, y) => genlik * Math.sin(m * Math.PI * x) * Math.sin(nMod * Math.PI * y));
}

/** Zara (x0, y0) noktasında Gauss darbesi vurur (parmak tıklaması/sürüklemesi). */
export function vur(
  d: LevhaDurum,
  x0: number,
  y0: number,
  siddet = 0.6,
  yaricap = 0.045,
): void {
  const { n, dx, u, uOnce, maske } = d;
  const inv2s2 = 1 / (2 * yaricap * yaricap);
  const rIx = Math.ceil((yaricap * 3.5) / dx);
  const ic = Math.round(x0 / dx);
  const jc = Math.round(y0 / dx);
  const iBas = Math.max(1, ic - rIx);
  const iSon = Math.min(n - 2, ic + rIx);
  const jBas = Math.max(1, jc - rIx);
  const jSon = Math.min(n - 2, jc + rIx);

  for (let j = jBas; j <= jSon; j++) {
    const dy = j * dx - y0;
    const satir = j * n;
    for (let i = iBas; i <= iSon; i++) {
      const idx = satir + i;
      if (!maske[idx]) continue;
      const dx0 = i * dx - x0;
      const deger = siddet * Math.exp(-(dx0 * dx0 + dy * dy) * inv2s2);
      u[idx] += deger;
      uOnce[idx] += deger * 0.92;
    }
  }
}

export interface ItmeAyar {
  /** Sürme noktası [0, 1] × [0, 1]. */
  x: number;
  y: number;
  /** Sürme frekansı (f_mn birimleri, c = L = 1). */
  frekans: number;
  /** Sürme şiddeti (ivme genliği). */
  guc: number;
  /** İtme çekirdeği yarıçapı (varsayılan 0,022). */
  yaricap?: number;
}

/**
 * Bir zaman adımı (Δt) ilerler. Yeni dizi ya da nesne ayırmaz.
 */
export function adim(d: LevhaDurum, itme?: ItmeAyar | null): void {
  const { n, dx, dt, sonum, u, uOnce, uYeni, maske, genlik } = d;
  const r = dt / dx;
  const r2 = r * r;
  const gdt = sonum * dt;
  const invPayda = 1 / (1 + gdt);
  const a1 = 2 * invPayda;
  const a2 = (1 - gdt) * invPayda;
  const aL = r2 * invPayda;
  const aF = dt * dt * invPayda;
  const nEksi1 = n - 1;

  let itmeAktif = false;
  let iBas = 0;
  let iSon = -1;
  let jBas = 0;
  let jSon = -1;
  let ix0 = 0;
  let iy0 = 0;
  let inv2s2 = 0;
  let anlikItme = 0;

  if (itme && itme.guc !== 0 && itme.frekans > 0) {
    itmeAktif = true;
    ix0 = itme.x;
    iy0 = itme.y;
    const yr = itme.yaricap ?? 0.022;
    inv2s2 = 1 / (2 * yr * yr);
    const rIx = Math.ceil((yr * 3.2) / dx);
    const ic = Math.round(ix0 / dx);
    const jc = Math.round(iy0 / dx);
    iBas = Math.max(1, ic - rIx);
    iSon = Math.min(n - 2, ic + rIx);
    jBas = Math.max(1, jc - rIx);
    jSon = Math.min(n - 2, jc + rIx);
    anlikItme = aF * itme.guc * Math.sin(2 * Math.PI * itme.frekans * d.t);
  }

  for (let j = 1; j < nEksi1; j++) {
    const satir = j * n;
    for (let i = 1; i < nEksi1; i++) {
      const idx = satir + i;
      if (maske[idx] === 0) {
        uYeni[idx] = 0;
        continue;
      }
      const uc = u[idx];
      const lap = u[idx - 1] + u[idx + 1] + u[idx - n] + u[idx + n] - 4 * uc;
      uYeni[idx] = a1 * uc - a2 * uOnce[idx] + aL * lap;
    }
  }

  if (itmeAktif) {
    for (let j = jBas; j <= jSon; j++) {
      const dy = j * dx - iy0;
      const satir = j * n;
      for (let i = iBas; i <= iSon; i++) {
        const idx = satir + i;
        if (maske[idx] === 0) continue;
        const dx0 = i * dx - ix0;
        uYeni[idx] += anlikItme * Math.exp(-(dx0 * dx0 + dy * dy) * inv2s2);
      }
    }
  }

  let tepe = 0;
  if (d.kumSayisi > 0) {
    for (let j = 1; j < nEksi1; j++) {
      const satir = j * n;
      for (let i = 1; i < nEksi1; i++) {
        const idx = satir + i;
        if (maske[idx] === 0) continue;
        const mutlak = Math.abs(uYeni[idx]);
        const g = genlik[idx] * 0.997;
        const yeniG = mutlak > g ? mutlak : g;
        genlik[idx] = yeniG;
        if (yeniG > tepe) tepe = yeniG;
      }
    }
  }

  const eskiOnce = d.uOnce;
  d.uOnce = d.u;
  d.u = d.uYeni;
  d.uYeni = eskiOnce;
  d.tepeGenlik = tepe;
  d.t += dt;
}

/**
 * Sönümsüz, itmesiz yarım adımlı simplektik enerji:
 * E^{n+1/2} = (1/2) Σ ((u − uOnce)/Δt)² Δx² + (1/2) Σ (u_p − u_q)(uOnce_p − uOnce_q).
 * Leapfrog şemasında tam korunur.
 */
export function enerji(d: LevhaDurum): number {
  const { n, dx, dt, u, uOnce, maske } = d;
  const invDt2 = 1 / (dt * dt);
  const dx2 = dx * dx;
  let kin = 0;
  let pot = 0;

  for (let j = 0; j < n; j++) {
    const satir = j * n;
    for (let i = 0; i < n; i++) {
      const idx = satir + i;
      if (maske[idx]) {
        const du = u[idx] - uOnce[idx];
        kin += du * du;
      }
      if (i + 1 < n) {
        const gx1 = u[idx + 1] - u[idx];
        const gx0 = uOnce[idx + 1] - uOnce[idx];
        pot += gx1 * gx0;
      }
      if (j + 1 < n) {
        const gy1 = u[idx + n] - u[idx];
        const gy0 = uOnce[idx + n] - uOnce[idx];
        pot += gy1 * gy0;
      }
    }
  }
  return 0.5 * kin * invDt2 * dx2 + 0.5 * pot;
}

/**
 * Kum tanelerini yerel titreşim genliğiyle orantılı rastgele sıçratır.
 * Genliğin sıfır olduğu iç düğüm çizgilerinde taneler durur ve birikir;
 * sabit kenara çarpan taneler çerçevenin içine sekerek kenara yapışmaz.
 */
export function kumAdim(d: LevhaDurum, adimBoyu = 0.022): void {
  const tepe = d.tepeGenlik;
  if (!(tepe > 1e-6)) return;
  const invTepe = 1 / tepe;
  const { n, dx, kumSayisi, kumX, kumY, genlik, sekil } = d;
  const invDx = 1 / dx;
  const nEksi2 = n - 2;
  const kenarPay = 0.05;

  for (let k = 0; k < kumSayisi; k++) {
    let x = kumX[k];
    let y = kumY[k];

    const fx = x * invDx;
    const fy = y * invDx;
    const i0 = Math.max(0, Math.min(nEksi2, fx | 0));
    const j0 = Math.max(0, Math.min(nEksi2, fy | 0));
    const tx = fx - i0;
    const ty = fy - j0;
    const row0 = j0 * n + i0;
    const row1 = row0 + n;
    const a0 = genlik[row0] + (genlik[row0 + 1] - genlik[row0]) * tx;
    const a1 = genlik[row1] + (genlik[row1 + 1] - genlik[row1]) * tx;
    const yerel = (a0 + (a1 - a0) * ty) * invTepe;

    if (yerel < 0.012) continue;

    const sicrama = adimBoyu * yerel;
    x += (sonrakiRng(d) * 2 - 1) * sicrama;
    y += (sonrakiRng(d) * 2 - 1) * sicrama;

    // Sabit dış çerçeveden içe yansıt (kenar u=0 olduğundan kum dış duvara yapışmasın)
    if (sekil === 'daire') {
      const dx0 = x - 0.5;
      const dy0 = y - 0.5;
      const r = Math.hypot(dx0, dy0);
      const rMax = 0.5 - kenarPay;
      if (r > rMax) {
        const yeniR = Math.max(0.02, 2 * rMax - r - 0.015 * sonrakiRng(d));
        const s = yeniR / r;
        x = 0.5 + dx0 * s;
        y = 0.5 + dy0 * s;
      }
    } else {
      if (x < kenarPay) x = 2 * kenarPay - x + 0.015 * sonrakiRng(d);
      else if (x > 1 - kenarPay) x = 2 * (1 - kenarPay) - x - 0.015 * sonrakiRng(d);
      if (y < kenarPay) y = 2 * kenarPay - y + 0.015 * sonrakiRng(d);
      else if (y > 1 - kenarPay) y = 2 * (1 - kenarPay) - y - 0.015 * sonrakiRng(d);
    }

    kumX[k] = x;
    kumY[k] = y;
  }
}

/** Verilen (x, y) noktasındaki anlık yükseklik u(x, y) (çift doğrusal). */
export function yukseklikOku(d: LevhaDurum, x: number, y: number): number {
  const { n, dx, u } = d;
  const fx = Math.max(0, Math.min(n - 1.0001, x / dx));
  const fy = Math.max(0, Math.min(n - 1.0001, y / dx));
  const i0 = fx | 0;
  const j0 = fy | 0;
  const tx = fx - i0;
  const ty = fy - j0;
  const r0 = j0 * n + i0;
  const r1 = r0 + n;
  const a0 = u[r0] + (u[r0 + 1] - u[r0]) * tx;
  const a1 = u[r1] + (u[r1 + 1] - u[r1]) * tx;
  return a0 + (a1 - a0) * ty;
}
