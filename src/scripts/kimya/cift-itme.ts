// ELEKTRON ÇİFTİ İTMESİ (VSEPR geometrisi), saf hesap. DOM yok. Test: tests/cift-itme.test.ts
// MODEL NOTU: Bu bir modeldir; gerçekte elektron çiftlerinin itişmesini Pauli dışlama ilkesi de belirler.
// Birim küre üstündeki nokta yük benzetmesi (Thomson problemi) yalnızca denge geometrisini ve açı yönelimini verir.

export type Nokta = [number, number, number];

const RAD_DERECE = 180 / Math.PI;

/** Bir vektörü birim küreye oturtur. Sıfır ya da sonlu olmayan girdide güvenli birim vektör döndürür. */
function birimle(x: number, y: number, z: number): Nokta {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return [1, 0, 0];
  const boy = Math.hypot(x, y, z);
  return boy > 0 ? [x / boy, y / boy, z / boy] : [1, 0, 0];
}

/** Ağırlık dizisini doğrular; verilmediyse hepsini 1 alır. */
function agirliklar(n: number, q?: readonly number[]): number[] {
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const v = q?.[i];
    out[i] = v !== undefined && Number.isFinite(v) && v >= 0 ? v : 1;
  }
  return out;
}

/** Deterministik 32-bit sözde rastgele üreteç (Mulberry32). */
function uretici(tohum: number): () => number {
  let a = (tohum >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Birim küre üstünde iki nokta arasındaki itişme enerjisi: E = Σ_{i<j} q_i q_j / |r_i − r_j|. */
export function enerji(noktalar: readonly Nokta[], q?: readonly number[]): number {
  const n = noktalar.length;
  if (n < 2) return 0;
  const w = agirliklar(n, q);
  let toplam = 0;
  for (let i = 0; i < n; i++) {
    const [xi, yi, zi] = noktalar[i];
    for (let j = i + 1; j < n; j++) {
      const d = Math.hypot(xi - noktalar[j][0], yi - noktalar[j][1], zi - noktalar[j][2]);
      if (!(d > 1e-15)) return Infinity;
      toplam += (w[i] * w[j]) / d;
    }
  }
  return toplam;
}

/** Her nokta üzerindeki küreye teğet itişme kuvvetini ve en büyük kuvvet büyüklüğünü hesaplar. */
function tegetKuvvet(P: readonly Nokta[], w: readonly number[]): { F: Nokta[]; maxF: number } {
  const n = P.length;
  const F: Nokta[] = Array.from({ length: n }, () => [0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const [xi, yi, zi] = P[i];
    for (let j = i + 1; j < n; j++) {
      let dx = xi - P[j][0];
      let dy = yi - P[j][1];
      let dz = zi - P[j][2];
      const d2 = dx * dx + dy * dy + dz * dz;
      const ww = w[i] * w[j];
      if (d2 < 1e-24) {
        // Çakışan iki nokta için sonsuz/NaN üretmeden küçük deterministik ayırma yönü
        const aci = (i * 1.7 + j * 2.3) + 0.5;
        dx = Math.cos(aci);
        dy = Math.sin(aci);
        dz = 0.5;
        const nrm = Math.hypot(dx, dy, dz);
        const c = ww / nrm;
        F[i][0] += c * dx; F[i][1] += c * dy; F[i][2] += c * dz;
        F[j][0] -= c * dx; F[j][1] -= c * dy; F[j][2] -= c * dz;
        continue;
      }
      const c = ww / (d2 * Math.sqrt(d2));
      F[i][0] += c * dx; F[i][1] += c * dy; F[i][2] += c * dz;
      F[j][0] -= c * dx; F[j][1] -= c * dy; F[j][2] -= c * dz;
    }
  }
  let maxF = 0;
  for (let i = 0; i < n; i++) {
    const [px, py, pz] = P[i];
    const [fx, fy, fz] = F[i];
    const dik = fx * px + fy * py + fz * pz;
    const tx = fx - dik * px;
    const ty = fy - dik * py;
    const tz = fz - dik * pz;
    F[i] = [tx, ty, tz];
    const m = Math.hypot(tx, ty, tz);
    if (m > maxF) maxF = m;
  }
  return { F, maxF };
}

/** İç adım yardımcısı: seçilen adım büyüklüğü ve gradyan normunu da döndürür. */
function tekAdim(P: readonly Nokta[], w: readonly number[], dt: number): { P: Nokta[]; E: number; maxF: number; h: number } {
  const E0 = enerji(P, w);
  const { F, maxF } = tegetKuvvet(P, w);
  if (!(dt > 0) || !Number.isFinite(dt) || !(maxF > 1e-13) || !Number.isFinite(maxF)) {
    return { P: P.map((p) => [...p] as Nokta), E: E0, maxF, h: 0 };
  }
  let h = dt;
  for (let k = 0; k < 60; k++) {
    const yeni = P.map((p, i) => birimle(p[0] + h * F[i][0], p[1] + h * F[i][1], p[2] + h * F[i][2]));
    const E1 = enerji(yeni, w);
    if (Number.isFinite(E1) && E1 < E0) return { P: yeni, E: E1, maxF, h };
    h *= 0.5;
  }
  return { P: P.map((p) => [...p] as Nokta), E: E0, maxF, h: 0 };
}

/**
 * Her noktayı küreye teğet kuvvet yönünde dt kadar kaydırıp yeniden birim küreye oturtur.
 * Enerji artıyorsa adımı yarılar; sahnede kare kare güvenle çağrılabilir (sonlu ve durağan).
 */
export function adim(noktalar: readonly Nokta[], q?: readonly number[], dt = 0.08): Nokta[] {
  const n = noktalar.length;
  const P = noktalar.map(([x, y, z]) => birimle(x, y, z));
  if (n < 2) return P;
  return tekAdim(P, agirliklar(n, q), dt).P;
}

/**
 * n noktayı tohumlu rastgele başlangıçlardan dengeye oturtur.
 * Yerel dengeye takılmamak için birkaç başlangıç dener, en düşük enerjili yerleşimi döndürür.
 */
export function otur(n: number, q?: readonly number[], tohum = 1): Nokta[] {
  if (n <= 0) return [];
  const w = agirliklar(n, q);
  const deneme = n <= 2 ? 2 : 6;
  let enIyiP: Nokta[] = [];
  let enIyiE = Infinity;

  for (let d = 0; d < deneme; d++) {
    const rnd = uretici((Math.imul(tohum | 0, 2654435761) + Math.imul(d + 1, 1013904223)) >>> 0);
    let P: Nokta[] = Array.from({ length: n }, () => {
      const z = 2 * rnd() - 1;
      const phi = 2 * Math.PI * rnd();
      const s = Math.sqrt(Math.max(0, 1 - z * z));
      return [s * Math.cos(phi), s * Math.sin(phi), z];
    });
    if (n === 1) return P;

    let dt = 0.25;
    for (let it = 0; it < 4000; it++) {
      const s = tekAdim(P, w, dt);
      P = s.P;
      if (s.maxF < 1e-10 || s.h === 0) break;
      dt = Math.min(2.0, s.h * 1.25);
    }
    const E = enerji(P, w);
    if (E < enIyiE) {
      enIyiE = E;
      enIyiP = P;
    }
  }
  return enIyiP;
}

/** İki nokta arasındaki merkez açıyı derece cinsinden döndürür. */
export function ciftAcisi(a: Nokta, b: Nokta): number {
  const na = Math.hypot(a[0], a[1], a[2]);
  const nb = Math.hypot(b[0], b[1], b[2]);
  if (!(na > 0) || !(nb > 0)) return 0;
  const cos = Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (na * nb)));
  return Math.acos(cos) * RAD_DERECE;
}

/** Verilen noktaların bütün ikili merkez açılarını (derece) küçükten büyüğe döndürür. */
export function acilar(noktalar: readonly Nokta[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < noktalar.length; i++) {
    for (let j = i + 1; j < noktalar.length; j++) {
      out.push(ciftAcisi(noktalar[i], noktalar[j]));
    }
  }
  return out.sort((a, b) => a - b);
}
