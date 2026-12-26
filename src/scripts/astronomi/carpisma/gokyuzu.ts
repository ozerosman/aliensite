// Galaksiler çarpışınca: o gece gökyüzü. Dünya'dan (Samanyolu diskinde, 8,122 kpc'te dolanan bir deneme parçacığı) iki galaksinin yıldızlarına bakış.
// Çekirdeklerin yolu Andromeda modülündeki iki cisim + sürtünme yörüngesinden gelir; diskler kısıtlı üç cisim yöntemiyle (yıldızlar yalnız iki çekirdeğin çekimini hisseder) sürülür.
// Eksik bıraktıkları: yıldızların birbirini çekmesi, disklerin kendi kütle çekimi (çubuk, sarmal kol yok), halenin tepkisi, gaz ve toz, M33 ve Büyük Macellan Bulutu.
import { G } from './ikicisim.ts';
import { rastgele, normal } from './rastgele.ts';
import { haleKur, yorungeKos, galaktosentrik, KMS_KPC_MYR, M31_RA, M31_DEC, GUNES, type Baslangic, type Hale, type Olcum, type Vek3, YORUNGE_VARSAYILAN } from './yerel-grup.ts';

const DER = Math.PI / 180;

const capraz = (a: Vek3, b: Vek3): Vek3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vek3): Vek3 => { const n = Math.hypot(...a); return [a[0] / n, a[1] / n, a[2] / n]; };

/** ICRS → Galaktik (yerel-grup.ts'tekiyle aynı matris). */
const A_G = [
  [-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
  [+0.4941094278755837, -0.4448296299600112, +0.7469822444972189],
  [-0.8676661490190047, -0.1980763734312015, +0.4559837761750669],
];
const galaktik = (v: Vek3): Vek3 => [0, 1, 2].map((i) => A_G[i][0] * v[0] + A_G[i][1] * v[1] + A_G[i][2] * v[2]) as Vek3;

/** M31 diski: eğim ve gökyüzündeki konum açısı (Walterbos ve Kennicutt; Pawlowski vd.: 77,5° ve 37,7° doğuya). */
export const M31_DISK = { egim: 77.5, pa: 37.7 };

/**
 * M31 diskinin dönme ekseni (açısal momentum yönü), Samanyolu merkezli Galaktik çerçevede.
 * Varsayımlar (kaynaklarda): kuzeydoğu yarı bizden uzaklaşıyor (HI ölçümü), kuzeybatı yarı bize yakın (toz şeridi).
 * Türetme: r̂ bize uzak yön, ê doğu, n̂ kuzey; kuzeydoğu büyük ekseni m̂ = cosθ n̂ + sinθ ê; kuzeybatı küçük eksen yönü s = sinθ n̂ − cosθ ê;
 * disk düzleminin normali N = sin i s + cos i r̂; kuzeydoğu ucunda hız +r̂ olsun diye dönme ekseni L = −N.
 */
export function m31DiskEkseni(egimDeg = M31_DISK.egim, paDeg = M31_DISK.pa): Vek3 {
  const a = M31_RA * DER, d = M31_DEC * DER, th = paDeg * DER, i = egimDeg * DER;
  const r = galaktik([Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]);
  const e = galaktik([-Math.sin(a), Math.cos(a), 0]);
  const n = galaktik([-Math.sin(d) * Math.cos(a), -Math.sin(d) * Math.sin(a), Math.cos(d)]);
  const s: Vek3 = [0, 1, 2].map((k) => Math.sin(th) * n[k] - Math.cos(th) * e[k]) as Vek3;
  const N: Vek3 = [0, 1, 2].map((k) => Math.sin(i) * s[k] + Math.cos(i) * r[k]) as Vek3;
  return [-N[0], -N[1], -N[2]];
}

/** Samanyolu diskinin dönme ekseni: Galaktik −z (Güneş (−R0, 0, 0)'da +y yönünde gider). */
export const MW_EKSEN: Vek3 = [0, 0, -1];

/** Dönme ekseni L̂ olan, yerel z eksenini L̂'ye taşıyan dönüşümün sütunları: [e1 e2 L̂], sağ elli. */
export function eksendenDonusum(L: Vek3): number[] {
  const z = norm(L);
  const ref: Vek3 = Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const e1 = norm(capraz(ref, z)), e2 = capraz(z, e1);
  return [e1[0], e2[0], z[0], e1[1], e2[1], z[1], e1[2], e2[2], z[2]];
}

// ---------- Çekim: baryon (yumuşatılmış nokta) + NFW halesi ----------

const mNFW = (x: number) => Math.log(1 + x) - x / (1 + x);
const TN = 1024, XL0 = 1e-3, XL1 = 1e3;
const LAR = (Math.log(XL1) - Math.log(XL0)) / (TN - 1);
const M_TAB = (() => { const t = new Float64Array(TN); for (let k = 0; k < TN; k++) t[k] = mNFW(XL0 * Math.exp(LAR * k)); return t; })();
function mTablo(x: number): number {
  if (x <= XL0) return 0.5 * x * x;
  const u = (Math.log(x) - Math.log(XL0)) / LAR;
  const k = Math.min(TN - 2, Math.floor(u)), w = u - k;
  return M_TAB[k] * (1 - w) + M_TAB[k + 1] * w;
}

export interface Galaksi { mb: number; hale: Hale }

/** d uzaklığında çekimin büyüklüğünü veren kütle: baryon + NFW içindeki kütle. */
export const sarilanKutle = (g: Galaksi, d: number) => g.mb + g.hale.M200 * mTablo(d / g.hale.rs) / mNFW(g.hale.c);

/** Dairesel hız, km/s, R yarıçapında (yumuşatma eps ile). */
export function dairesel(g: Galaksi, R: number, eps: number): number {
  return Math.sqrt((G * sarilanKutle(g, R) * R * R) / Math.pow(R * R + eps * eps, 1.5));
}

/** Verilen yarıçapta dairesel hız vHedef olacak baryon kütlesi (M☉). */
export function baryonKutleBul(hale: Hale, R: number, vHedef: number, eps: number): number {
  const eksik = (vHedef * vHedef * Math.pow(R * R + eps * eps, 1.5)) / (G * R * R) - hale.M200 * mTablo(R / hale.rs) / mNFW(hale.c);
  return Math.max(0, eksik);
}

// ---------- Benzetim ----------

export interface GokAyar {
  /** Kare zamanları, Myr (bugünden itibaren), artan; 0 dahil. */
  zamanlar: number[];
  nMW: number; nM31: number;
  tohum: number;
  eps: number;
  /** Adım, Myr (yörünge yolundan seçilir; yol 1 Myr'lik adımlardır, dt tam sayı olmalı). */
  dt: number;
  /** Disk dış yarıçapları, kpc. */
  rMW: number; rM31: number;
  /** Güneş çevresinde dairesel hız (km/s) ve M31'de 20 kpc'te dairesel hız. */
  vGunes: number; vM31: number;
}

export const GOK_VARSAYILAN: GokAyar = { zamanlar: [0], nMW: 6000, nM31: 6000, tohum: 3, eps: 1, dt: 2, rMW: 20, rM31: 28, vGunes: 235, vM31: 250 };

export interface GokKare {
  /** Myr (bugünden). */
  t: number;
  /** Parçacık konumları (kpc), Samanyolu merkezi başlangıçta değil, kütle merkezi çerçevesinde; ilk nMW Samanyolu, sonra M31. */
  x: Float32Array;
  /** Güneş'in konumu (kpc). */
  gunes: Vek3;
  /** İki çekirdeğin konumu. */
  mw: Vek3; m31: Vek3;
  /** Ayrım (kpc). */
  ayrim: number;
}

export interface GokSonuc {
  ayar: GokAyar;
  kareler: GokKare[];
  halka: Float32Array;
  galaksi: Uint8Array;
  gMW: Galaksi; gM31: Galaksi;
  /** Güneş'in başlangıç konumu ve hızı (km/s) — test için. */
  gunesBaslangic: { r: Vek3; v: Vek3 };
  /** Başlangıçtaki parçacık hızları (km/s) — test için, kütle merkezi çerçevesinde. */
  v0: Float32Array;
  x0: Float32Array;
}

/** Benzetimi, tarayıcıyı kilitlememek için parça parça sürmek isteyenler için: her 40 adımda 0–1 arası ilerleme verir, bitince sonucu döndürür. */
export function* gokKosAkis(b: Baslangic, ayar: GokAyar = GOK_VARSAYILAN): Generator<number, GokSonuc, void> {
  const tSon = ayar.zamanlar[ayar.zamanlar.length - 1];
  const orb = yorungeKos(b.r, b.v, b.hMW, b.hM31, { ...YORUNGE_VARSAYILAN, sure: tSon + 2, kayitAralik: 0, yol: true });
  const yol = orb.yol!, yolV = orb.yolV!;
  const mMW = b.hMW.M200, mM31 = b.hM31.M200, M = mMW + mM31;
  const gMW: Galaksi = { hale: b.hMW, mb: baryonKutleBul(b.hMW, GUNES.R0, ayar.vGunes, ayar.eps) };
  const gM31: Galaksi = { hale: b.hM31, mb: baryonKutleBul(b.hM31, 20, ayar.vM31, ayar.eps) };

  const n = ayar.nMW + ayar.nM31 + 1; // son parçacık Güneş
  const x = new Float64Array(3 * n), v = new Float64Array(3 * n);
  const galaksi = new Uint8Array(n), halka = new Float32Array(n);
  const rel0: Vek3 = [yol[0], yol[1], yol[2]], relV0: Vek3 = [yolV[0] / KMS_KPC_MYR, yolV[1] / KMS_KPC_MYR, yolV[2] / KMS_KPC_MYR];
  const c1: Vek3 = [(-mM31 / M) * rel0[0], (-mM31 / M) * rel0[1], (-mM31 / M) * rel0[2]];
  const c2: Vek3 = [(mMW / M) * rel0[0], (mMW / M) * rel0[1], (mMW / M) * rel0[2]];
  const v1: Vek3 = [(-mM31 / M) * relV0[0], (-mM31 / M) * relV0[1], (-mM31 / M) * relV0[2]];
  const v2: Vek3 = [(mMW / M) * relV0[0], (mMW / M) * relV0[1], (mMW / M) * relV0[2]];

  const disk = (adet: number, i0: number, g: Galaksi, gi: 0 | 1, R: number, c: Vek3, cv: Vek3, L: Vek3, seed: number) => {
    const rnd = rastgele(seed), Rm = eksendenDonusum(L);
    for (let k = 0; k < adet; k++) {
      const i = i0 + k, u = rnd();
      const r = R * (0.02 + 0.98 * Math.pow(u, 0.7)), th = 2 * Math.PI * rnd();
      const z = 0.012 * R * normal(rnd);
      const vc = dairesel(g, r, ayar.eps), sd = 0.04 * vc;
      const px = r * Math.cos(th), py = r * Math.sin(th);
      const vx = -vc * Math.sin(th) + sd * normal(rnd), vy = vc * Math.cos(th) + sd * normal(rnd), vz = sd * normal(rnd);
      x[3 * i] = c[0] + Rm[0] * px + Rm[1] * py + Rm[2] * z; x[3 * i + 1] = c[1] + Rm[3] * px + Rm[4] * py + Rm[5] * z; x[3 * i + 2] = c[2] + Rm[6] * px + Rm[7] * py + Rm[8] * z;
      v[3 * i] = (cv[0] + Rm[0] * vx + Rm[1] * vy + Rm[2] * vz) * KMS_KPC_MYR; v[3 * i + 1] = (cv[1] + Rm[3] * vx + Rm[4] * vy + Rm[5] * vz) * KMS_KPC_MYR; v[3 * i + 2] = (cv[2] + Rm[6] * vx + Rm[7] * vy + Rm[8] * vz) * KMS_KPC_MYR;
      galaksi[i] = gi; halka[i] = r / R;
    }
  };
  disk(ayar.nMW, 0, gMW, 0, ayar.rMW, c1, v1, MW_EKSEN, ayar.tohum * 3 + 1);
  disk(ayar.nM31, ayar.nMW, gM31, 1, ayar.rM31, c2, v2, m31DiskEkseni(), ayar.tohum * 3 + 2);
  // Güneş: Samanyolu diskinde (−R0, 0, 0)'da, dairesel hızla +y yönünde
  const gi = n - 1;
  const vcG = dairesel(gMW, GUNES.R0, ayar.eps);
  x[3 * gi] = c1[0] - GUNES.R0; x[3 * gi + 1] = c1[1]; x[3 * gi + 2] = c1[2];
  v[3 * gi] = v1[0] * KMS_KPC_MYR; v[3 * gi + 1] = (v1[1] + vcG) * KMS_KPC_MYR; v[3 * gi + 2] = v1[2] * KMS_KPC_MYR;
  galaksi[gi] = 0; halka[gi] = GUNES.R0 / ayar.rMW;

  const x0 = Float32Array.from(x), v0 = Float32Array.from(v, (q) => q / KMS_KPC_MYR);
  const gunesBaslangic = { r: [x[3 * gi], x[3 * gi + 1], x[3 * gi + 2]] as Vek3, v: [v0[3 * gi], v0[3 * gi + 1], v0[3 * gi + 2]] as Vek3 };

  const dt = ayar.dt, adimlar = Math.round(tSon / dt), kat = Math.round(dt / 1);
  const ac = new Float64Array(3 * n);
  const e2 = ayar.eps * ayar.eps, kG = G * KMS_KPC_MYR * KMS_KPC_MYR;
  const cek = (k: number) => {
    // Çekirdeklerin k. adımdaki konumu: kütle merkezi çerçevesinde rel'in orantılı payları
    const j = 3 * k * kat;
    const rx = yol[j], ry = yol[j + 1], rz = yol[j + 2];
    return { a: [(-mM31 / M) * rx, (-mM31 / M) * ry, (-mM31 / M) * rz], b: [(mMW / M) * rx, (mMW / M) * ry, (mMW / M) * rz] };
  };
  const ivme = (k: number) => {
    const { a, b } = cek(k);
    for (let i = 0; i < n; i++) {
      const px = x[3 * i], py = x[3 * i + 1], pz = x[3 * i + 2];
      let dx = px - a[0], dy = py - a[1], dz = pz - a[2];
      let s2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(s2), w = (kG * sarilanKutle(gMW, d)) / ((s2 + e2) * Math.sqrt(s2 + e2));
      let ax = -w * dx, ay = -w * dy, az = -w * dz;
      dx = px - b[0]; dy = py - b[1]; dz = pz - b[2];
      s2 = dx * dx + dy * dy + dz * dz; d = Math.sqrt(s2); w = (kG * sarilanKutle(gM31, d)) / ((s2 + e2) * Math.sqrt(s2 + e2));
      ac[3 * i] = ax - w * dx; ac[3 * i + 1] = ay - w * dy; ac[3 * i + 2] = az - w * dz;
    }
  };

  const kareler: GokKare[] = [];
  const kaydet = (k: number) => {
    const { a, b } = cek(k);
    kareler.push({ t: k * dt, x: Float32Array.from(x.subarray(0, 3 * (n - 1))), gunes: [x[3 * gi], x[3 * gi + 1], x[3 * gi + 2]], mw: a as Vek3, m31: b as Vek3, ayrim: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) });
  };
  let sonraki = 0;
  const hedef = ayar.zamanlar.map((t) => Math.round(t / dt));
  if (hedef[0] === 0) { kaydet(0); sonraki = 1; }
  for (let k = 0; k < adimlar && sonraki < hedef.length; k++) {
    if (k % 40 === 0) yield k / adimlar;
    ivme(k);
    for (let i = 0; i < 3 * n; i++) v[i] += 0.5 * dt * ac[i];
    for (let i = 0; i < 3 * n; i++) x[i] += dt * v[i];
    ivme(k + 1);
    for (let i = 0; i < 3 * n; i++) v[i] += 0.5 * dt * ac[i];
    while (sonraki < hedef.length && hedef[sonraki] === k + 1) { kaydet(k + 1); sonraki++; }
  }
  return { ayar, kareler, halka, galaksi, gMW, gM31, gunesBaslangic, v0, x0 };
}

/** Benzetimi tek seferde çalıştırır. */
export function gokKos(b: Baslangic, ayar: GokAyar = GOK_VARSAYILAN): GokSonuc {
  const g = gokKosAkis(b, ayar);
  for (;;) { const s = g.next(); if (s.done) return s.value; }
}

// ---------- Gökyüzü yönleri ve izdüşüm ----------

/** Güneş'ten bakınca her parçacığın galaktik boylamı l, enlemi b (derece) ve uzaklığı d (kpc). */
export function yonler(kare: GokKare): { l: Float32Array; b: Float32Array; d: Float32Array } {
  const N = kare.x.length / 3;
  const l = new Float32Array(N), b = new Float32Array(N), d = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const dx = kare.x[3 * i] - kare.gunes[0], dy = kare.x[3 * i + 1] - kare.gunes[1], dz = kare.x[3 * i + 2] - kare.gunes[2];
    const r = Math.hypot(dx, dy, dz);
    d[i] = r; l[i] = ((Math.atan2(dy, dx) / DER) + 360) % 360; b[i] = Math.asin(dz / r) / DER;
  }
  return { l, b, d };
}

/** İki yön arasındaki açı, derece. */
export function acisalAyrim(l1: number, b1: number, l2: number, b2: number): number {
  const c = Math.sin(b1 * DER) * Math.sin(b2 * DER) + Math.cos(b1 * DER) * Math.cos(b2 * DER) * Math.cos((l1 - l2) * DER);
  return Math.acos(Math.max(-1, Math.min(1, c))) / DER;
}

/** Hammer–Aitoff izdüşümü: boylam l (0–360, merkez 0 → ekranın ortası, sola doğru artar), enlem b. Çıktı x ∈ [−2√2, 2√2], y ∈ [−√2, √2]. */
export function hammer(l: number, b: number): [number, number] {
  let lam = l > 180 ? l - 360 : l; // [−180, 180]
  lam = -lam * DER; // galaktik boylam sola doğru artar
  const phi = b * DER;
  const k = Math.sqrt(1 + Math.cos(phi) * Math.cos(lam / 2));
  return [(2 * Math.SQRT2 * Math.cos(phi) * Math.sin(lam / 2)) / k, (Math.SQRT2 * Math.sin(phi)) / k];
}

/** Azimutal eşit uzaklık: (l0, b0) merkezli, derece cinsinden dairesel alan; çıktı (x, y) derece, x doğuya (boylam artışına) sola. */
export function azimutal(l: number, b: number, l0: number, b0: number): [number, number] {
  const phi = b * DER, phi0 = b0 * DER, dl = (l - l0) * DER;
  const cosc = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(dl);
  const c = Math.acos(Math.max(-1, Math.min(1, cosc)));
  const k = c < 1e-9 ? 1 : c / Math.sin(c);
  const x = Math.cos(phi) * Math.sin(dl) * k, y = (Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(dl)) * k;
  return [(-x) / DER, y / DER];
}

/** M31 (disk yarıçapı R) ayrım s uzaklığında açısal çap, derece. */
export const acisalCap = (R: number, s: number) => (2 * Math.atan(R / s)) / DER;

/** Verilen ölçümün ortanca başlangıcı (PM ve uzaklık ortancada, kütleler ortancada). */
export function ortancaBaslangic(o: Olcum): Baslangic {
  const g = galaktosentrik({ mua: o.mua, mud: o.mud, D: o.D, vr: o.vr });
  return { r: g.r, v: g.v, vt: g.vt, hMW: haleKur(1.0e12, 10), hM31: haleKur(1.3e12, 10) };
}
