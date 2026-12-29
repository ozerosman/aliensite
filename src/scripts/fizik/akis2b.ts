// İKİ BOYUTLU RÜZGÂR TÜNELİ: Kafes Boltzmann (D2Q9), iki durulma süreli (TRT, Λ = 3/16) çarpışma,
// yarım yol ve eğik yüzeyde aradeğerlemeli (Bouzidi) geri sekme, momentum değişimi kuvvet hesabı.
// Saf hesap; DOM/Canvas yok. Tek düz Float32Array ile çalışır.

export const CS2 = 1 / 3;
export const TRT_LAMBDA = 3 / 16;
export const U_MAKS_SINIR = 0.1; // Sıkışma etkisi küçük kalsın diye en büyük hız

// D2Q9 yön vektörleri, ağırlıkları ve ters yönleri
export const CX = new Int8Array([0, 1, 0, -1, 0, 1, -1, -1, 1]);
export const CY = new Int8Array([0, 0, 1, 0, -1, 1, 1, -1, -1]);
export const W = new Float32Array([4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36]);
export const TERS = new Uint8Array([0, 3, 4, 1, 2, 7, 8, 5, 6]);

/** Hücre maskesi bitleri: 0 = akışkan, 1 = tünel duvarı, 2 = engel (kuvvet buradan toplanır). */
export const HUCRE_AKISKAN = 0;
export const HUCRE_DUVAR = 1;
export const HUCRE_ENGEL = 2;

export type GirisProfil = 'duz' | 'parabol' | 'periyodik';

export interface AkisAyar {
  nx: number;
  ny: number;
  /** Kinematik viskozite ν = (τ - 1/2) / 3. */
  nu: number;
  /** Ortalama giriş hızı U_bar (parabol profilde tepe 1,5·U_bar ≤ 0,1). */
  uGiris: number;
  girisProfil?: GirisProfil;
  /** Sabit gövde kuvveti (Poiseuille testi için). */
  kuvvetX?: number;
  /** Üst ve alt sınır duvar mı (true) yoksa periyodik mi (false). */
  ustAltDuvar?: boolean;
}

export interface BouzidiBagi {
  /** Akışkan hücre indeksi (y * nx + x). */
  hucre: number;
  /** Katıya doğru yön i ∈ 1..8. */
  yon: number;
  /** Sınıra kesirli uzaklık q ∈ (0, 1]. */
  q: number;
  /** Engel bağı mı (kuvvet toplamına katılır) yoksa tünel duvarı mı. */
  engel: boolean;
}

export interface AkisDurum {
  nx: number;
  ny: number;
  nu: number;
  tauArti: number;
  omegaArti: number;
  omegaEksi: number;
  uGiris: number;
  girisProfil: GirisProfil;
  kuvvetX: number;
  ustAltDuvar: boolean;
  /** Tek düz Float32Array: iki sayfa [0..9N) ve [9N..18N) çift tampon. */
  fTampon: Float32Array;
  sayfa: 0 | 1;
  /** Hücre türü: 0 akışkan, 1 duvar, 2 engel. */
  tip: Uint8Array;
  /** Makro alanlar (çizim ve kuvvet için). */
  rho: Float32Array;
  ux: Float32Array;
  uy: Float32Array;
  /** Akışkan-katı sınır bağları (Bouzidi + momentum değişimi). */
  baglar: BouzidiBagi[];
  /** Son adımda engelde hesaplanan kuvvet (kafes birimi). */
  fx: number;
  fy: number;
  adim: number;
}

export function trtOranlari(nu: number): { tauArti: number; omegaArti: number; omegaEksi: number } {
  const nuGuvenli = Math.max(1e-4, nu);
  const tauArti = 3 * nuGuvenli + 0.5;
  const omegaArti = 1 / tauArti;
  const tauEksi = 0.5 + TRT_LAMBDA / (tauArti - 0.5);
  const omegaEksi = 1 / tauEksi;
  return { tauArti, omegaArti, omegaEksi };
}

export function akisKur(ayar: AkisAyar): AkisDurum {
  const { nx, ny } = ayar;
  const N = nx * ny;
  const { tauArti, omegaArti, omegaEksi } = trtOranlari(ayar.nu);
  const uGiris = Math.min(ayar.girisProfil === 'parabol' ? U_MAKS_SINIR / 1.5 : U_MAKS_SINIR, Math.max(0, ayar.uGiris));

  const durum: AkisDurum = {
    nx,
    ny,
    nu: Math.max(1e-4, ayar.nu),
    tauArti,
    omegaArti,
    omegaEksi,
    uGiris,
    girisProfil: ayar.girisProfil ?? 'duz',
    kuvvetX: ayar.kuvvetX ?? 0,
    ustAltDuvar: ayar.ustAltDuvar ?? true,
    fTampon: new Float32Array(2 * 9 * N),
    sayfa: 0,
    tip: new Uint8Array(N),
    rho: new Float32Array(N),
    ux: new Float32Array(N),
    uy: new Float32Array(N),
    baglar: [],
    fx: 0,
    fy: 0,
    adim: 0,
  };

  if (durum.ustAltDuvar) {
    for (let x = 0; x < nx; x++) {
      durum.tip[x] = HUCRE_DUVAR;
      durum.tip[(ny - 1) * nx + x] = HUCRE_DUVAR;
    }
  }

  akisSifirla(durum);
  baglariYenile(durum);
  return durum;
}

export function viskoziteAyarla(durum: AkisDurum, nu: number): void {
  const { tauArti, omegaArti, omegaEksi } = trtOranlari(nu);
  durum.nu = Math.max(1e-4, nu);
  durum.tauArti = tauArti;
  durum.omegaArti = omegaArti;
  durum.omegaEksi = omegaEksi;
}

/** Giriş x=0'daki hedef yatay hız (y hücre indeksine göre). */
export function girisHiziY(durum: AkisDurum, y: number): number {
  if (durum.girisProfil === 'periyodik') return 0;
  if (durum.girisProfil === 'duz') {
    if (durum.ustAltDuvar && (y === 0 || y === durum.ny - 1)) return 0;
    return durum.uGiris;
  }
  // Parabol profil: duvarlar y = 0,5 ve y = ny - 1,5'te; yükseklik H = ny - 2
  const H = durum.ustAltDuvar ? durum.ny - 2 : durum.ny;
  const yw = durum.ustAltDuvar ? y - 0.5 : y + 0.5;
  if (yw <= 0 || yw >= H) return 0;
  const uMaks = 1.5 * durum.uGiris;
  return (4 * uMaks * yw * (H - yw)) / (H * H);
}

/** Alanları kaydırılmış denge dağılımıyla (g_i = f_i - w_i) sıfırlar. */
export function akisSifirla(durum: AkisDurum, baslangicHizi?: number): void {
  const { nx, ny, fTampon, rho, ux, uy, tip } = durum;
  const N = nx * ny;
  const sayfaBoy = 9 * N;

  for (let y = 0; y < ny; y++) {
    const uyHedef = baslangicHizi !== undefined ? baslangicHizi : girisHiziY(durum, y);
    for (let x = 0; x < nx; x++) {
      const idx = y * nx + x;
      const u = tip[idx] === HUCRE_AKISKAN ? uyHedef : 0;
      rho[idx] = 1;
      ux[idx] = u;
      uy[idx] = 0;
      const u2 = u * u;
      const taban = idx * 9;
      for (let i = 0; i < 9; i++) {
        const cu = CX[i] * u;
        const geq = W[i] * (3 * cu + 4.5 * cu * cu - 1.5 * u2);
        fTampon[taban + i] = geq;
        fTampon[sayfaBoy + taban + i] = geq;
      }
    }
  }
  durum.sayfa = 0;
  durum.fx = 0;
  durum.fy = 0;
  durum.adim = 0;
}

/**
 * Engelin işaretli uzaklık işlevi sdf(x, y) ≤ 0 (katı içi) verildiğinde
 * hücre maskesini ve kesin Bouzidi kesirli uzaklıklarını (q) kurar.
 */
export function engelKoySdf(durum: AkisDurum, sdf: (x: number, y: number) => number, temizle = true): void {
  const { nx, ny, tip } = durum;
  if (temizle) {
    for (let i = 0; i < tip.length; i++) {
      if (tip[i] === HUCRE_ENGEL) tip[i] = HUCRE_AKISKAN;
    }
  }
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const idx = y * nx + x;
      if (tip[idx] === HUCRE_DUVAR) continue;
      if (sdf(x, y) <= 0) tip[idx] = HUCRE_ENGEL;
    }
  }
  baglariYenile(durum, sdf);
}

/** Akışkan-katı sınır bağlarını ve Bouzidi q değerlerini yeniler. */
export function baglariYenile(durum: AkisDurum, sdf?: (x: number, y: number) => number): void {
  const { nx, ny, tip } = durum;
  const baglar: BouzidiBagi[] = [];
  const perX = durum.girisProfil === 'periyodik';
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const idx = y * nx + x;
      if (tip[idx] !== HUCRE_AKISKAN) continue;
      for (let i = 1; i < 9; i++) {
        let nx2 = x + CX[i];
        let ny2 = y + CY[i];
        if (nx2 < 0 || nx2 >= nx) {
          if (!perX) continue;
          nx2 = (nx2 + nx) % nx;
        }
        if (ny2 < 0 || ny2 >= ny) {
          if (durum.ustAltDuvar) continue;
          ny2 = (ny2 + ny) % ny;
        }
        const nIdx = ny2 * nx + nx2;
        if (tip[nIdx] === HUCRE_AKISKAN) continue;
        const engel = tip[nIdx] === HUCRE_ENGEL;
        let q = 0.5;
        if (engel && sdf) {
          // Akışkan (x, y) → katı (nx2, ny2) arasında sdf = 0 kökünü ikiye bölerek bul
          const f0 = sdf(x, y);
          const f1 = sdf(nx2, ny2);
          if (f0 > 0 && f1 <= 0) {
            let lo = 0;
            let hi = 1;
            for (let k = 0; k < 14; k++) {
              const m = 0.5 * (lo + hi);
              if (sdf(x + m * CX[i], y + m * CY[i]) > 0) lo = m;
              else hi = m;
            }
            q = Math.max(0.05, Math.min(1, 0.5 * (lo + hi)));
          }
        }
        baglar.push({ hucre: idx, yon: i, q, engel });
      }
    }
  }
  durum.baglar = baglar;
}

/** Hazır şekil SDF'leri (merkez (cx, cy), boyut/yarıçap ve döndürme açısı rad). */
export function silindirSdf(cx: number, cy: number, r: number): (x: number, y: number) => number {
  return (x, y) => Math.hypot(x - cx, y - cy) - r;
}

export function levhaSdf(cx: number, cy: number, boy: number, kalinlik: number, aci: number): (x: number, y: number) => number {
  const c = Math.cos(-aci);
  const s = Math.sin(-aci);
  const hx = boy * 0.5;
  const hy = kalinlik * 0.5;
  return (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    const qx = Math.abs(lx) - hx;
    const qy = Math.abs(ly) - hy;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
  };
}

/** NACA 2415 / 0015 benzeri kanat profili SDF'si (hücum açısı aci rad, pozitif = burun yukarı). */
export function kanatSdf(cx: number, cy: number, veter: number, aci: number, kambur = 0.04, kalinlik = 0.16): (x: number, y: number) => number {
  // Hücum açısı α: kanat burnu (+y yukarı) → gelen +x akışına karşı açılı (saat yönünde dönüş: x' = dx cos α - dy sin α, y' = dx sin α + dy cos α)
  const c = Math.cos(aci);
  const s = Math.sin(aci);
  return (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const lx = (dx * c - dy * s) / veter + 0.42; // 0 = hücum kenarı, 1 = firar kenarı
    const ly = (dx * s + dy * c) / veter;
    if (lx < -0.05 || lx > 1.05) {
      const kx = lx < 0 ? lx : lx - 1;
      return Math.hypot(kx, ly) * veter;
    }
    const xc = Math.max(0, Math.min(1, lx));
    // NACA 4-basamaklı kalınlık + kambur hattı
    const yt =
      5 *
      kalinlik *
      (0.2969 * Math.sqrt(xc) - 0.126 * xc - 0.3516 * xc * xc + 0.2843 * xc ** 3 - 0.1036 * xc ** 4);
    const yc = kambur * 4 * xc * (1 - xc);
    const dY = Math.abs(ly - yc) - yt;
    if (lx >= 0 && lx <= 1) return dY * veter;
    const dX = lx < 0 ? -lx : lx - 1;
    return Math.hypot(dX, Math.max(0, dY)) * veter;
  };
}

export function damlaSdf(cx: number, cy: number, boy: number, aci: number): (x: number, y: number) => number {
  return kanatSdf(cx, cy, boy, aci, 0, 0.28);
}

export function arabaSdf(cx: number, cy: number, boy: number, aci: number): (x: number, y: number) => number {
  const c = Math.cos(aci);
  const s = Math.sin(aci);
  return (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const lx = (dx * c - dy * s) / boy; // [-0.5, 0.5]
    const ly = (dx * s + dy * c) / boy;
    // Alt gövde + üst kabin birleşimi (smooth min)
    const g1x = Math.abs(lx) - 0.48;
    const g1y = Math.abs(ly + 0.05) - 0.11;
    const govde = Math.hypot(Math.max(g1x, 0), Math.max(g1y, 0)) + Math.min(Math.max(g1x, g1y), 0) - 0.03;
    const g2x = Math.abs(lx - 0.05) - 0.22;
    const g2y = Math.abs(ly - 0.1) - 0.1;
    const kabin = Math.hypot(Math.max(g2x, 0), Math.max(g2y, 0)) + Math.min(Math.max(g2x, g2y), 0) - 0.04;
    return Math.min(govde, kabin) * boy;
  };
}

/**
 * Bir tam LBM adımı:
 * 1) Makro nicelikler + TRT çarpışma (+ varsa Guo kuvveti)
 * 2) Akış (pull/push)
 * 3) Yarım yol + Bouzidi geri sekme ve momentum değişimi kuvvet toplamı
 * 4) Giriş (Zou-He hız) ve çıkış (basıncı tutan, sesi yansıtmayan)
 */
export function akisAdim(durum: AkisDurum): void {
  const { nx, ny, fTampon, tip, rho, ux, uy, omegaArti, omegaEksi, kuvvetX, girisProfil, ustAltDuvar, baglar } = durum;
  const N = nx * ny;
  const sayfaBoy = 9 * N;
  const srcOff = durum.sayfa === 0 ? 0 : sayfaBoy;
  const dstOff = durum.sayfa === 0 ? sayfaBoy : 0;

  const perX = girisProfil === 'periyodik';
  const gA = 1 - 0.5 * omegaArti;
  const gE = 1 - 0.5 * omegaEksi;
  const Fx = kuvvetX;

  // 1) Çarpışma (kaydırılmış dağılım g_i = f_i - w_i üzerinde: Float32'de ~10⁴× daha yüksek hassasiyet)
  for (let idx = 0; idx < N; idx++) {
    if (tip[idx] !== HUCRE_AKISKAN) continue;
    const o = srcOff + idx * 9;
    const g0 = fTampon[o];
    const g1 = fTampon[o + 1];
    const g2 = fTampon[o + 2];
    const g3 = fTampon[o + 3];
    const g4 = fTampon[o + 4];
    const g5 = fTampon[o + 5];
    const g6 = fTampon[o + 6];
    const g7 = fTampon[o + 7];
    const g8 = fTampon[o + 8];

    const drho = g0 + g1 + g2 + g3 + g4 + g5 + g6 + g7 + g8;
    const r = 1 + drho;
    const invR = r > 1e-6 ? 1 / r : 1;
    const vx = (g1 - g3 + g5 - g6 - g7 + g8 + 0.5 * Fx) * invR;
    const vy = (g2 - g4 + g5 + g6 - g7 - g8) * invR;
    rho[idx] = r;
    ux[idx] = vx;
    uy[idx] = vy;

    const u2 = 1.5 * (vx * vx + vy * vy);
    const w0r = (4 / 9) * r;
    const w1r = (1 / 9) * r;
    const w2r = (1 / 36) * r;

    // i = 0: g_eq0 = (4/9)(drho - r·u2)
    const geq0 = (4 / 9) * drho - w0r * u2;
    let g0s = g0 - omegaArti * (g0 - geq0);
    if (Fx !== 0) g0s += gA * (4 / 9) * (-3 * vx * Fx);
    fTampon[o] = g0s;

    // Çift (1, 3): c = (±1, 0)
    {
      const cu = vx;
      const geqP = (1 / 9) * drho + w1r * (4.5 * cu * cu - u2);
      const geqM = w1r * 3 * cu;
      const gP = 0.5 * (g1 + g3);
      const gM = 0.5 * (g1 - g3);
      const dP = omegaArti * (gP - geqP);
      const dM = omegaEksi * (gM - geqM);
      let s1 = 0, s3 = 0;
      if (Fx !== 0) {
        const S1 = (1 / 9) * (3 * (1 - vx) + 9 * vx) * Fx;
        const S3 = (1 / 9) * (3 * (-1 - vx) + 9 * vx) * Fx;
        const SP = 0.5 * (S1 + S3);
        const SM = 0.5 * (S1 - S3);
        s1 = gA * SP + gE * SM;
        s3 = gA * SP - gE * SM;
      }
      fTampon[o + 1] = g1 - dP - dM + s1;
      fTampon[o + 3] = g3 - dP + dM + s3;
    }

    // Çift (2, 4): c = (0, ±1)
    {
      const cu = vy;
      const geqP = (1 / 9) * drho + w1r * (4.5 * cu * cu - u2);
      const geqM = w1r * 3 * cu;
      const gP = 0.5 * (g2 + g4);
      const gM = 0.5 * (g2 - g4);
      const dP = omegaArti * (gP - geqP);
      const dM = omegaEksi * (gM - geqM);
      let s2 = 0, s4 = 0;
      if (Fx !== 0) {
        const S2 = (1 / 9) * (-3 * vx) * Fx;
        s2 = gA * S2;
        s4 = gA * S2;
      }
      fTampon[o + 2] = g2 - dP - dM + s2;
      fTampon[o + 4] = g4 - dP + dM + s4;
    }

    // Çift (5, 7): c = (±1, ±1)
    {
      const cu = vx + vy;
      const geqP = (1 / 36) * drho + w2r * (4.5 * cu * cu - u2);
      const geqM = w2r * 3 * cu;
      const gP = 0.5 * (g5 + g7);
      const gM = 0.5 * (g5 - g7);
      const dP = omegaArti * (gP - geqP);
      const dM = omegaEksi * (gM - geqM);
      let s5 = 0, s7 = 0;
      if (Fx !== 0) {
        const S5 = (1 / 36) * (3 * (1 - vx) + 9 * cu) * Fx;
        const S7 = (1 / 36) * (3 * (-1 - vx) + 9 * cu) * Fx;
        const SP = 0.5 * (S5 + S7);
        const SM = 0.5 * (S5 - S7);
        s5 = gA * SP + gE * SM;
        s7 = gA * SP - gE * SM;
      }
      fTampon[o + 5] = g5 - dP - dM + s5;
      fTampon[o + 7] = g7 - dP + dM + s7;
    }

    // Çift (6, 8): c = (∓1, ±1)
    {
      const cu = -vx + vy;
      const geqP = (1 / 36) * drho + w2r * (4.5 * cu * cu - u2);
      const geqM = w2r * 3 * cu;
      const gP = 0.5 * (g6 + g8);
      const gM = 0.5 * (g6 - g8);
      const dP = omegaArti * (gP - geqP);
      const dM = omegaEksi * (gM - geqM);
      let s6 = 0, s8 = 0;
      if (Fx !== 0) {
        const S6 = (1 / 36) * (3 * (-1 - vx) - 9 * cu) * Fx;
        const S8 = (1 / 36) * (3 * (1 - vx) - 9 * cu) * Fx;
        const SP = 0.5 * (S6 + S8);
        const SM = 0.5 * (S6 - S8);
        s6 = gA * SP + gE * SM;
        s8 = gA * SP - gE * SM;
      }
      fTampon[o + 6] = g6 - dP - dM + s6;
      fTampon[o + 8] = g8 - dP + dM + s8;
    }
  }

  // 2) Akış (push: src → dst) — iç bölge sınır kontrolsüz ve açılmış (hız için)
  const strideY = nx * 9;
  const yBas = ustAltDuvar ? 1 : 0;
  const yBit = ustAltDuvar ? ny - 1 : ny;

  for (let y = 1; y < ny - 1; y++) {
    const rowIdx = y * nx;
    for (let x = 1; x < nx - 1; x++) {
      const idx = rowIdx + x;
      if (tip[idx] !== HUCRE_AKISKAN) continue;
      const oS = srcOff + idx * 9;
      const oD = dstOff + idx * 9;
      fTampon[oD] = fTampon[oS];
      if (tip[idx + 1] === HUCRE_AKISKAN) fTampon[oD + 9 + 1] = fTampon[oS + 1];
      if (tip[idx + nx] === HUCRE_AKISKAN) fTampon[oD + strideY + 2] = fTampon[oS + 2];
      if (tip[idx - 1] === HUCRE_AKISKAN) fTampon[oD - 9 + 3] = fTampon[oS + 3];
      if (tip[idx - nx] === HUCRE_AKISKAN) fTampon[oD - strideY + 4] = fTampon[oS + 4];
      if (tip[idx + nx + 1] === HUCRE_AKISKAN) fTampon[oD + strideY + 9 + 5] = fTampon[oS + 5];
      if (tip[idx + nx - 1] === HUCRE_AKISKAN) fTampon[oD + strideY - 9 + 6] = fTampon[oS + 6];
      if (tip[idx - nx - 1] === HUCRE_AKISKAN) fTampon[oD - strideY - 9 + 7] = fTampon[oS + 7];
      if (tip[idx - nx + 1] === HUCRE_AKISKAN) fTampon[oD - strideY + 9 + 8] = fTampon[oS + 8];
    }
  }

  const sinirAkis = (x: number, y: number) => {
    const idx = y * nx + x;
    if (tip[idx] !== HUCRE_AKISKAN) return;
    const oS = srcOff + idx * 9;
    fTampon[dstOff + idx * 9] = fTampon[oS];
    for (let i = 1; i < 9; i++) {
      let nx2 = x + CX[i];
      let ny2 = y + CY[i];
      if (nx2 < 0 || nx2 >= nx) {
        if (!perX) continue;
        nx2 = (nx2 + nx) % nx;
      }
      if (ny2 < 0 || ny2 >= ny) {
        if (ustAltDuvar) continue;
        ny2 = (ny2 + ny) % ny;
      }
      const nIdx = ny2 * nx + nx2;
      if (tip[nIdx] === HUCRE_AKISKAN) {
        fTampon[dstOff + nIdx * 9 + i] = fTampon[oS + i];
      }
    }
  };
  for (let y = yBas; y < yBit; y++) {
    sinirAkis(0, y);
    if (nx > 1) sinirAkis(nx - 1, y);
  }
  if (!ustAltDuvar) {
    for (let x = 1; x < nx - 1; x++) {
      sinirAkis(x, 0);
      if (ny > 1) sinirAkis(x, ny - 1);
    }
  }

  // 3) Duvar & eğik yüzey geri sekmesi (yarım yol + Bouzidi) ve momentum değişimi kuvveti
  let fxTop = 0;
  let fyTop = 0;
  for (let b = 0; b < baglar.length; b++) {
    const bag = baglar[b];
    const idx = bag.hucre;
    const i = bag.yon;
    const ti = TERS[i];
    const q = bag.q;
    const oS = srcOff + idx * 9;
    const gStarI = fTampon[oS + i];
    let gGeri: number;

    if (Math.abs(q - 0.5) < 1e-4) {
      gGeri = gStarI;
    } else if (q < 0.5) {
      const x = idx % nx;
      const y = (idx - x) / nx;
      const gx = x - CX[i];
      const gy = y - CY[i];
      if (gx >= 0 && gx < nx && gy >= 0 && gy < ny && tip[gy * nx + gx] === HUCRE_AKISKAN) {
        gGeri = 2 * q * gStarI + (1 - 2 * q) * fTampon[srcOff + (gy * nx + gx) * 9 + i];
      } else {
        gGeri = gStarI;
      }
    } else {
      gGeri = (1 / (2 * q)) * gStarI + ((2 * q - 1) / (2 * q)) * fTampon[oS + ti];
    }

    fTampon[dstOff + idx * 9 + ti] = gGeri;
    if (bag.engel) {
      // f_i* + f_ti = g_i* + g_ti + 2 w_i (kapalı cisimde 2 w_i c_i toplamı sıfır; yerel basınç için tam ifade)
      const dp = gStarI + gGeri + 2 * W[i];
      fxTop += dp * CX[i];
      fyTop += dp * CY[i];
    }
  }
  durum.fx = fxTop;
  durum.fy = fyTop;

  // 4) Giriş (x = 0: Zou-He hız) ve Çıkış (x = nx - 1: geri itmeyen konvektif çıkış)
  if (!perX) {
    const y0 = ustAltDuvar ? 1 : 0;
    const y1 = ustAltDuvar ? ny - 2 : ny - 1;

    // Çıkış yoğunluğu: sütun ortalamasındaki ses dalgasının yalnız dışarı giden yarısı bırakılır,
    // (ρ' + u'/c_s)/2; durgun halde 1'e oturur. ρ = 1 diye sabitlemek sesi geri yansıtıyordu.
    let ortDr = 0;
    let ortU = 0;
    let satir = 0;
    for (let y = y0; y <= y1; y++) {
      const iIc = y * nx + (nx - 2);
      if (tip[iIc] !== HUCRE_AKISKAN) continue;
      const o = dstOff + iIc * 9;
      let dr = 0;
      let mx = 0;
      for (let i = 0; i < 9; i++) {
        dr += fTampon[o + i];
        mx += CX[i] * fTampon[o + i];
      }
      ortDr += dr;
      ortU += mx / (1 + dr) - girisHiziY(durum, y);
      satir++;
    }
    const drKenar = satir > 0 ? (0.5 * (ortDr + ortU * Math.sqrt(3))) / satir : 0;

    for (let y = y0; y <= y1; y++) {
      const iSol = y * nx;
      if (tip[iSol] === HUCRE_AKISKAN) {
        const o = dstOff + iSol * 9;
        const uxIn = girisHiziY(durum, y);
        const g0 = fTampon[o];
        const g2 = fTampon[o + 2];
        const g4 = fTampon[o + 4];
        const g3 = fTampon[o + 3];
        const g6 = fTampon[o + 6];
        const g7 = fTampon[o + 7];
        const drIn = (g0 + g2 + g4 + 2 * (g3 + g6 + g7) + uxIn) / (1 - uxIn);
        const rIn = 1 + drIn;
        fTampon[o + 1] = g3 + (2 / 3) * rIn * uxIn;
        fTampon[o + 5] = g7 - 0.5 * (g2 - g4) + (1 / 6) * rIn * uxIn;
        fTampon[o + 8] = g6 + 0.5 * (g2 - g4) + (1 / 6) * rIn * uxIn;
      }

      // Çıkış x = nx - 1: yoğunluk yukarıdaki, hız ve denge dışı kısım bir içteki sütundan (Guo–Zheng–Shi).
      // Basıncı tutmayan konvektif çıkışta girdap kenara varınca geri akış büyüyor ve alan patlıyordu;
      // bu yüzden kenardan içeri akış da kesilir.
      const iSag = y * nx + (nx - 1);
      if (tip[iSag] === HUCRE_AKISKAN && tip[iSag - 1] === HUCRE_AKISKAN) {
        const oDst = dstOff + iSag * 9;
        const oIc = oDst - 9;
        let dr = 0;
        let mx = 0;
        let my = 0;
        for (let i = 0; i < 9; i++) {
          const g = fTampon[oIc + i];
          dr += g;
          mx += CX[i] * g;
          my += CY[i] * g;
        }
        const vx = mx / (1 + dr);
        const vy = my / (1 + dr);
        const cx = Math.max(0, vx);
        const k0 = 1.5 * (vx * vx + vy * vy);
        const k1 = 1.5 * (cx * cx + vy * vy);
        for (let i = 0; i < 9; i++) {
          const a = 3 * (CX[i] * vx + CY[i] * vy);
          const b = 3 * (CX[i] * cx + CY[i] * vy);
          const dengeIc = W[i] * (dr + (1 + dr) * (a + 0.5 * a * a - k0));
          const dengeKenar = W[i] * (drKenar + (1 + drKenar) * (b + 0.5 * b * b - k1));
          fTampon[oDst + i] = dengeKenar + fTampon[oIc + i] - dengeIc;
        }
      }
    }
  }

  durum.sayfa = durum.sayfa === 0 ? 1 : 0;
  durum.adim++;
}

/** Toplam akışkan kütlesi (korunum testi için). */
export function toplamKutle(durum: AkisDurum): number {
  const { nx, ny, fTampon, tip } = durum;
  const N = nx * ny;
  const off = durum.sayfa === 0 ? 0 : 9 * N;
  let top = 0;
  for (let idx = 0; idx < N; idx++) {
    if (tip[idx] !== HUCRE_AKISKAN) continue;
    const o = off + idx * 9;
    top +=
      1 +
      fTampon[o] +
      fTampon[o + 1] +
      fTampon[o + 2] +
      fTampon[o + 3] +
      fTampon[o + 4] +
      fTampon[o + 5] +
      fTampon[o + 6] +
      fTampon[o + 7] +
      fTampon[o + 8];
  }
  return top;
}

/** Boyutsuz sürükleme ve kaldırma katsayıları: C = 2 F / (ρ U_bar² D). */
export function kuvvetKatsayilari(durum: AkisDurum, D: number, uBar = durum.uGiris): { cd: number; cl: number } {
  const payda = Math.max(1e-12, 0.5 * uBar * uBar * D);
  return { cd: durum.fx / payda, cl: durum.fy / payda };
}

/** Kaldırma zaman serisindeki yükselen sıfır geçişlerinden Strouhal sayısı St = f D / U_bar. */
export function strouhalHesapla(clSerisi: number[], ornekAraligi: number, D: number, uBar: number): number {
  const gecisler: number[] = [];
  for (let i = 1; i < clSerisi.length; i++) {
    if (clSerisi[i - 1] <= 0 && clSerisi[i] > 0) {
      const s = -clSerisi[i - 1] / (clSerisi[i] - clSerisi[i - 1]);
      gecisler.push((i - 1 + s) * ornekAraligi);
    }
  }
  if (gecisler.length < 2) return 0;
  const periyot = (gecisler[gecisler.length - 1] - gecisler[0]) / (gecisler.length - 1);
  return periyot > 0 ? D / (periyot * uBar) : 0;
}

/**
 * Schäfer–Turek 2B silindir kıyasını kurar:
 * kanal boyu 22D, eni 4,1D, silindir merkezi girişten 2D, alttan 2D, parabol giriş.
 */
export function schaferTurekKur(D: number, Re: number, uBar = 0.05): AkisDurum {
  const nx = Math.round(22 * D) + 1;
  const H = Math.round(4.1 * D);
  const ny = H + 2; // y = 0 ve y = ny - 1 duvar; akışkan genişliği H = 4,1D
  const nu = (uBar * D) / Re;
  const durum = akisKur({ nx, ny, nu, uGiris: uBar, girisProfil: 'parabol', ustAltDuvar: true });
  // Duvar yüzü y = 0,5'te olduğundan alttan 2D uzaklık → cy = 0,5 + 2D
  const cx = 2 * D;
  const cy = 0.5 + 2 * D;
  engelKoySdf(durum, silindirSdf(cx, cy, 0.5 * D), false);
  akisSifirla(durum);
  return durum;
}
