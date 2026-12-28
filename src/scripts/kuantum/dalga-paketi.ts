// 1B zamana bağlı Schrödinger denklemi: i ∂_t ψ = −(1/2) ψ'' + V(x) ψ  (ħ = m = 1).
// Crank–Nicolson şeması ve karmaşık üç köşegenli çözücü (Thomas yöntemi, ayrı gerçel/sanal diziler).
// Soğurucu bölge (kabul): ekran dışı tamponda imajiner potansiyel −i W(x), testte kapatılabilir.

export interface PaketAyar {
  /** Toplam ızgara noktası sayısı (soğurucu tampon dahil). */
  n: number;
  /** Görünür + tampon toplam sol uç. */
  xMin: number;
  /** Görünür + tampon toplam sağ uç. */
  xMax: number;
  /** Zaman adımı. */
  dt: number;
  /** Soğurucu bölge aktif mi? Varsayılan: true. */
  sogurucu?: boolean;
  /** Her iki uçtaki soğurucu tamponun uzunluğu (uzay birimi). */
  tampon?: number;
  /** Soğurucu potansiyelin uçtaki tepe şiddeti W_max. */
  sogurucuGuc?: number;
}

export interface DalgaPaketiDurum {
  readonly n: number;
  readonly xMin: number;
  readonly xMax: number;
  readonly dx: number;
  readonly dt: number;
  readonly tampon: number;
  /** Konum ızgarası. */
  readonly x: Float64Array;
  /** Dalga fonksiyonunun gerçel kısmı. */
  readonly re: Float64Array;
  /** Dalga fonksiyonunun sanal kısmı. */
  readonly im: Float64Array;
  /** Potansiyel V(x). */
  readonly v: Float64Array;
  /** Soğurucu bölge profili W(x) >= 0. */
  readonly w: Float64Array;
  /** Görünür bölgenin başlangıç ve bitiş ızgara indeksleri. */
  readonly gorunurBas: number;
  readonly gorunurSon: number;
  /** Geçen zaman. */
  t: number;
  /** Sol ve sağ soğurucu bölgede yutulan toplam olasılıklar. */
  emilenSol: number;
  emilenSag: number;
  /** Ayrıştırılmış üç köşegenli katsayılar ve çalışma tamponları (kare başına ayırma yok). */
  readonly _invRe: Float64Array;
  readonly _invIm: Float64Array;
  readonly _cpRe: Float64Array;
  readonly _cpIm: Float64Array;
  readonly _bRe: Float64Array;
  readonly _bIm: Float64Array;
}

/**
 * Dikdörtgen engelden düzlem dalganın geçme olasılığı (ħ = m = 1).
 * E: parçacık enerjisi (k²/2), V0: engel yüksekliği, a: engel eni.
 */
export function gecme(E: number, V0: number, a: number): number {
  if (!(E > 0)) return 0;
  if (a <= 0 || V0 === 0) return 1;
  const fark = V0 - E;
  const esik = 1e-12 * Math.max(1, Math.abs(V0), E);
  if (Math.abs(fark) <= esik) {
    // E → V0 sınırı: [1 + V0 a² / 2]⁻¹
    return 1 / (1 + 0.5 * V0 * a * a);
  }
  if (fark > 0) {
    // E < V0: tünel bölgesi
    const kappa = Math.sqrt(2 * fark);
    const ka = kappa * a;
    if (ka > 350) return 0;
    const sh = Math.sinh(ka);
    return 1 / (1 + (V0 * V0 * sh * sh) / (4 * E * fark));
  }
  // E > V0: engelin üstünden geçiş (veya V0 < 0 kuyu)
  const q = Math.sqrt(2 * -fark);
  const sn = Math.sin(q * a);
  return 1 / (1 + (V0 * V0 * sn * sn) / (4 * E * -fark));
}

/**
 * Gauss dalga paketinin momentum dağılımı |φ(k)|² ∝ exp(−2σ²(k−k0)²) üzerinden
 * dikdörtgen engelden ortalama geçme olasılığı.
 */
export function paketGecme(k0: number, sigma: number, V0: number, a: number): number {
  if (!(sigma > 0)) return k0 > 0 ? gecme(0.5 * k0 * k0, V0, a) : 0;
  // u = √2 · σ · (k − k0) dönüşümüyle ağırlık exp(−u²), u ∈ [−6, 6]
  const N = 400;
  const uMax = 6;
  const du = (2 * uMax) / N;
  const olcek = 1 / (Math.SQRT2 * sigma);
  let pay = 0;
  let payda = 0;
  for (let i = 0; i <= N; i++) {
    const u = -uMax + i * du;
    const agirlik = (i === 0 || i === N ? 0.5 : 1) * Math.exp(-u * u);
    const k = k0 + u * olcek;
    payda += agirlik;
    if (k > 0) {
      pay += agirlik * gecme(0.5 * k * k, V0, a);
    }
  }
  return pay / payda;
}

/** Yeni dalga paketi çözücü durumu kurar; tüm diziler bir kez ayrılır. */
export function durumKur(ayar: PaketAyar): DalgaPaketiDurum {
  const n = Math.max(16, Math.round(ayar.n));
  const xMin = ayar.xMin;
  const xMax = ayar.xMax;
  const dx = (xMax - xMin) / (n - 1);
  const dt = ayar.dt;
  const sogurucu = ayar.sogurucu ?? true;
  const tampon = sogurucu ? Math.max(0, ayar.tampon ?? (xMax - xMin) * 0.14) : 0;
  const guc = ayar.sogurucuGuc ?? 4;

  const x = new Float64Array(n);
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const xi = xMin + i * dx;
    x[i] = xi;
    if (sogurucu && tampon > 0) {
      if (xi < xMin + tampon) {
        const s = (xMin + tampon - xi) / tampon;
        w[i] = guc * s * s * s;
      } else if (xi > xMax - tampon) {
        const s = (xi - (xMax - tampon)) / tampon;
        w[i] = guc * s * s * s;
      }
    }
  }

  let gorunurBas = 0;
  let gorunurSon = n - 1;
  if (tampon > 0) {
    gorunurBas = Math.max(1, Math.floor(tampon / dx));
    gorunurSon = Math.min(n - 2, n - 1 - gorunurBas);
  }

  const d: DalgaPaketiDurum = {
    n,
    xMin,
    xMax,
    dx,
    dt,
    tampon,
    x,
    re: new Float64Array(n),
    im: new Float64Array(n),
    v: new Float64Array(n),
    w,
    gorunurBas,
    gorunurSon,
    t: 0,
    emilenSol: 0,
    emilenSag: 0,
    _invRe: new Float64Array(n),
    _invIm: new Float64Array(n),
    _cpRe: new Float64Array(n),
    _cpIm: new Float64Array(n),
    _bRe: new Float64Array(n),
    _bIm: new Float64Array(n),
  };

  potansiyelGuncelle(d);
  return d;
}

/**
 * Potansiyel V(x) değiştikten sonra Crank–Nicolson üç köşegenli matrisinin
 * ileri eleme katsayılarını yeniden hesaplar (iç noktalar 1..n−2, uçlarda ψ = 0 duvarı).
 */
export function potansiyelGuncelle(d: DalgaPaketiDurum): void {
  const { n, dx, dt, v, w, _invRe, _invIm, _cpRe, _cpIm } = d;
  const alpha = dt / (4 * dx * dx);
  const ikiAlpha = 2 * alpha;
  const yariDt = 0.5 * dt;

  // İç noktalar: i = 1 .. n - 2
  // A_ii = (1 + w_i * dt/2) + i * (2*alpha + v_i * dt/2)
  // A_{i, i±1} = -i * alpha
  let prevCpRe = 0;
  let prevCpIm = 0;
  for (let i = 1; i < n - 1; i++) {
    const diagRe = 1 + yariDt * w[i];
    const diagIm = ikiAlpha + yariDt * v[i];
    // den_i = A_ii - (-i*alpha) * cp_{i-1}
    // (-i*alpha)*(u + i*v) = alpha*v - i*alpha*u
    const denRe = i === 1 ? diagRe : diagRe - alpha * prevCpIm;
    const denIm = i === 1 ? diagIm : diagIm + alpha * prevCpRe;
    const norm = denRe * denRe + denIm * denIm;
    const invRe = denRe / norm;
    const invIm = -denIm / norm;
    _invRe[i] = invRe;
    _invIm[i] = invIm;

    if (i < n - 2) {
      // cp_i = (-i*alpha) * (invRe + i*invIm) = alpha*invIm - i*alpha*invRe
      prevCpRe = alpha * invIm;
      prevCpIm = -alpha * invRe;
      _cpRe[i] = prevCpRe;
      _cpIm[i] = prevCpIm;
    } else {
      _cpRe[i] = 0;
      _cpIm[i] = 0;
    }
  }
}

/** Potansiyeli bir fonksiyonla doldurur ve üç köşegenli ayrıştırmayı günceller. */
export function potansiyelKur(d: DalgaPaketiDurum, fn: (x: number) => number): void {
  for (let i = 0; i < d.n; i++) {
    d.v[i] = fn(d.x[i]);
  }
  potansiyelGuncelle(d);
}

/** Gauss dalga paketini kurar: ψ ∝ exp(−(x−x0)² / (4σ²)) exp(i k0 x), normalize (∑|ψ|² dx = 1). */
export function paketBaslat(d: DalgaPaketiDurum, x0: number, k0: number, sigma: number): void {
  const { n, x, dx, re, im } = d;
  const s = Math.max(1e-4, sigma);
  const inv4s2 = 1 / (4 * s * s);
  let toplam = 0;

  re[0] = 0;
  im[0] = 0;
  re[n - 1] = 0;
  im[n - 1] = 0;

  for (let i = 1; i < n - 1; i++) {
    const dx0 = x[i] - x0;
    const zarf = Math.exp(-dx0 * dx0 * inv4s2);
    const faz = k0 * x[i];
    const r = zarf * Math.cos(faz);
    const m = zarf * Math.sin(faz);
    re[i] = r;
    im[i] = m;
    toplam += r * r + m * m;
  }

  const carpan = toplam > 0 ? 1 / Math.sqrt(toplam * dx) : 0;
  for (let i = 1; i < n - 1; i++) {
    re[i] *= carpan;
    im[i] *= carpan;
  }
  d.t = 0;
  d.emilenSol = 0;
  d.emilenSag = 0;
}

/** Crank–Nicolson ile bir zaman adımı (Δt) ilerler; yeni dizi ayırmaz. */
export function adim(d: DalgaPaketiDurum): void {
  const { n, dx, dt, re, im, v, w, _invRe, _invIm, _cpRe, _cpIm, _bRe, _bIm } = d;
  const alpha = dt / (4 * dx * dx);
  const ikiAlpha = 2 * alpha;
  const yariDt = 0.5 * dt;

  // 1) Sağ taraf b = (I − (i dt/2)(H0 − i W)) ψ^n ve ileri eleme
  let prevBRe = 0;
  let prevBIm = 0;
  for (let i = 1; i < n - 1; i++) {
    const ri = re[i];
    const mi = im[i];
    const birEksiW = 1 - yariDt * w[i];
    const di = ikiAlpha + yariDt * v[i];
    // b_i = ((1 − w_i dt/2) − i d_i)(r_i + i m_i) + i alpha ((r_{i-1}+r_{i+1}) + i(m_{i-1}+m_{i+1}))
    let rhsRe = birEksiW * ri + di * mi - alpha * (im[i - 1] + im[i + 1]);
    let rhsIm = birEksiW * mi - di * ri + alpha * (re[i - 1] + re[i + 1]);

    if (i > 1) {
      // rhs_i − (-i alpha) * b'_{i-1} = rhs_i − (alpha*prevBIm − i*alpha*prevBRe)
      rhsRe -= alpha * prevBIm;
      rhsIm += alpha * prevBRe;
    }

    const invRe = _invRe[i];
    const invIm = _invIm[i];
    prevBRe = rhsRe * invRe - rhsIm * invIm;
    prevBIm = rhsRe * invIm + rhsIm * invRe;
    _bRe[i] = prevBRe;
    _bIm[i] = prevBIm;
  }

  // 2) Geri yerine koyma ve soğurucu kaybının tam hesabı
  const orta = n >> 1;
  const ikiDtDx = 2 * dt * dx;
  let nextRe = 0;
  let nextIm = 0;
  let kayipSol = 0;
  let kayipSag = 0;

  for (let i = n - 2; i >= 1; i--) {
    const cpRe = _cpRe[i];
    const cpIm = _cpIm[i];
    const yeniRe = _bRe[i] - (cpRe * nextRe - cpIm * nextIm);
    const yeniIm = _bIm[i] - (cpRe * nextIm + cpIm * nextRe);

    const wi = w[i];
    if (wi > 0) {
      // Crank–Nicolson özdeşliği: Δ(|ψ|² dx) = −2 dt dx W_i |(ψ^n + ψ^{n+1})/2|²
      const ortRe = 0.5 * (re[i] + yeniRe);
      const ortIm = 0.5 * (im[i] + yeniIm);
      const kayip = ikiDtDx * wi * (ortRe * ortRe + ortIm * ortIm);
      if (i < orta) kayipSol += kayip;
      else kayipSag += kayip;
    }

    re[i] = yeniRe;
    im[i] = yeniIm;
    nextRe = yeniRe;
    nextIm = yeniIm;
  }

  re[0] = 0;
  im[0] = 0;
  re[n - 1] = 0;
  im[n - 1] = 0;
  d.emilenSol += kayipSol;
  d.emilenSag += kayipSag;
  d.t += dt;
}

/** Izgara üzerindeki toplam olasılık ∫ |ψ|² dx. */
export function toplamOlasilik(d: DalgaPaketiDurum): number {
  const { n, dx, re, im } = d;
  let t = 0;
  for (let i = 1; i < n - 1; i++) {
    t += re[i] * re[i] + im[i] * im[i];
  }
  return t * dx;
}

/**
 * Bölücü xBol'un solunda ve sağında kalan olasılıkları döndürür.
 * emilenDahil = true ise ekran dışı soğurucu bölgelerde yutulan kısım da ilgili tarafa eklenir.
 * cikti verilirse yeni nesne ayırmadan onu doldurur.
 */
export function bolgeOlasilik(
  d: DalgaPaketiDurum,
  xBol = 0,
  emilenDahil = true,
  cikti: { sol: number; sag: number } = { sol: 0, sag: 0 },
): { sol: number; sag: number } {
  const { n, x, dx, re, im } = d;
  let sol = 0;
  let sag = 0;
  for (let i = 1; i < n - 1; i++) {
    const p = re[i] * re[i] + im[i] * im[i];
    if (x[i] < xBol) sol += p;
    else sag += p;
  }
  sol *= dx;
  sag *= dx;
  if (emilenDahil) {
    sol += d.emilenSol;
    sag += d.emilenSag;
  }
  cikti.sol = sol;
  cikti.sag = sag;
  return cikti;
}

/** Konum ortalaması <x> ve genişliği σ = √(<x²> − <x>²). */
export function konumIstatistik(d: DalgaPaketiDurum): { ortalama: number; genislik: number; toplam: number } {
  const { n, x, dx, re, im } = d;
  let pTop = 0;
  let xTop = 0;
  let x2Top = 0;
  for (let i = 1; i < n - 1; i++) {
    const p = re[i] * re[i] + im[i] * im[i];
    const xi = x[i];
    pTop += p;
    xTop += p * xi;
    x2Top += p * xi * xi;
  }
  const toplam = pTop * dx;
  if (!(pTop > 0)) return { ortalama: 0, genislik: 0, toplam: 0 };
  const ortalama = xTop / pTop;
  const varX = Math.max(0, x2Top / pTop - ortalama * ortalama);
  return { ortalama, genislik: Math.sqrt(varX), toplam };
}

/**
 * |ψ(x)|² dağılımından rastgele bir konum örneği çeker (paketi değiştirmez).
 * u: [0, 1) aralığında tekdüze rastgele sayı. Görünür bölgede olasılık kalmadıysa NaN döner.
 */
export function konumOlc(d: DalgaPaketiDurum, u: number): number {
  const { gorunurBas, gorunurSon, x, re, im } = d;
  let toplam = 0;
  for (let i = gorunurBas; i <= gorunurSon; i++) {
    toplam += re[i] * re[i] + im[i] * im[i];
  }
  if (!(toplam * d.dx > 1e-6)) return Number.NaN;
  const hedef = Math.max(0, Math.min(1 - 1e-15, u)) * toplam;
  let biriken = 0;
  for (let i = gorunurBas; i <= gorunurSon; i++) {
    biriken += re[i] * re[i] + im[i] * im[i];
    if (biriken >= hedef) return x[i];
  }
  return x[gorunurSon];
}

export type HazirDuvar = 'tek' | 'iki' | 'basamak' | 'kuyu' | 'yay';

/** Bir ızgara hücresinin [x − dx/2, x + dx/2] aralığının [sol, sag] ile kesişim oranı (0..1). */
function hucreOrani(x: number, dx: number, sol: number, sag: number): number {
  const alt = Math.max(x - 0.5 * dx, sol);
  const ust = Math.min(x + 0.5 * dx, sag);
  return ust > alt ? (ust - alt) / dx : 0;
}

/** Hazır potansiyellerden birini kurar. */
export function hazirPotansiyel(
  d: DalgaPaketiDurum,
  tur: HazirDuvar,
  V0: number,
  a: number,
): void {
  const yariA = Math.max(0.05, a) * 0.5;
  const dx = d.dx;
  switch (tur) {
    case 'tek':
      potansiyelKur(d, (x) => V0 * hucreOrani(x, dx, -yariA, yariA));
      break;
    case 'iki': {
      // İki engel arasında sabit boşluk; rezonans tüneli görülebilsin
      const merkez = yariA + 1.4;
      potansiyelKur(
        d,
        (x) =>
          V0 *
          Math.min(
            1,
            hucreOrani(x, dx, -merkez - yariA, -merkez + yariA) +
              hucreOrani(x, dx, merkez - yariA, merkez + yariA),
          ),
      );
      break;
    }
    case 'basamak':
      potansiyelKur(d, (x) => V0 * hucreOrani(x, dx, 0, Infinity));
      break;
    case 'kuyu': {
      // Sınırlı kuyu: |x| > yariKuyu duvar, içerisi 0
      const yariKuyu = Math.max(2.5, 2.5 + a * 1.5);
      potansiyelKur(
        d,
        (x) => V0 * (1 - hucreOrani(x, dx, -yariKuyu, yariKuyu)),
      );
      break;
    }
    case 'yay': {
      // Harmonik kuyu V(x) = (1/2) ω² x², V0 ile sertliği ayarlanır
      const k = Math.max(0.02, V0 * 0.08);
      potansiyelKur(d, (x) => 0.5 * k * x * x);
      break;
    }
  }
}
