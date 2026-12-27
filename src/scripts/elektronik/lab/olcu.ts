// OSİLOSKOP ÖLÇÜMLERİ (v0.38.0): Vpp, frekans, faz farkı, zaman sabiti. Saf hesap.
// Hepsi çözücünün verdiği örneklerden hesaplanır; ekrana çizilen eğriyle aynı dizilerdir.

export const aralik = (v: ArrayLike<number>): [number, number] => {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < v.length; i++) { if (v[i] < lo) lo = v[i]; if (v[i] > hi) hi = v[i]; }
  return [lo, hi];
};
export const vpp = (v: ArrayLike<number>): number => { const [a, b] = aralik(v); return b - a; };
export const ortalama = (v: ArrayLike<number>): number => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i]; return v.length ? s / v.length : 0; };
/** Eşit aralıklı olmayan zaman örnekleri için yamuk kuralıyla zaman ağırlıklı ortalama. */
export function zamanOrtalama(t: ArrayLike<number>, v: ArrayLike<number>): number {
  const n = Math.min(t.length, v.length);
  if (n === 0) return 0;
  if (n === 1) return v[0];
  let toplam = 0, sure = 0;
  for (let i = 1; i < n; i++) {
    const dt = t[i] - t[i - 1];
    if (dt <= 0) continue;
    toplam += 0.5 * (v[i - 1] + v[i]) * dt;
    sure += dt;
  }
  return sure > 0 ? toplam / sure : ortalama(v);
}

/** seviye'yi yukarı (yuk) ya da aşağı (in) geçtiği anlar (doğrusal ara değerle). */
export function gecisler(t: ArrayLike<number>, v: ArrayLike<number>, seviye: number, kenar: 'yuk' | 'in', baslangic = 0): number[] {
  const o: number[] = [];
  for (let i = Math.max(1, baslangic); i < v.length; i++) {
    const a = v[i - 1] - seviye, b = v[i] - seviye;
    const gec = kenar === 'yuk' ? a < 0 && b >= 0 : a > 0 && b <= 0;
    if (gec) o.push(t[i - 1] + (t[i] - t[i - 1]) * (a / (a - b)));
  }
  return o;
}

/** Frekans: orta seviyeden yükselen geçişlerin ortalama aralığı. Tek geçiş varsa bulunamaz. */
export function frekans(t: ArrayLike<number>, v: ArrayLike<number>): number | null {
  const [lo, hi] = aralik(v);
  if (hi - lo < 1e-9) return null;
  const g = gecisler(t, v, (lo + hi) / 2, 'yuk');
  if (g.length < 2) return null;
  return (g.length - 1) / (g[g.length - 1] - g[0]);
}

/** Orta seviyenin üstünde geçen süre periyodun yarısı mı? Sinüste yarısıdır, doğrultulmuş dalgada değil. */
function yariYariya(t: ArrayLike<number>, v: ArrayLike<number>, orta: number, yuk: number, T: number): boolean {
  const iner = gecisler(t, v, orta, 'in').find((x) => x > yuk);
  return iner === undefined || Math.abs((iner - yuk) / T - 0.5) < 0.05;
}

/** a'ya göre b'nin faz farkı (derece; b geride kalıyorsa negatif). Aynı frekansta iki sinüs için; biri sinüs değilse null. */
export function faz(t: ArrayLike<number>, a: ArrayLike<number>, b: ArrayLike<number>): number | null {
  const [la, ha] = aralik(a), [lb, hb] = aralik(b);
  if (ha - la < 1e-9 || hb - lb < 1e-9) return null;
  const ga = gecisler(t, a, (la + ha) / 2, 'yuk'), gb = gecisler(t, b, (lb + hb) / 2, 'yuk');
  if (ga.length < 2 || !gb.length) return null;
  const T = (ga[ga.length - 1] - ga[0]) / (ga.length - 1);
  if (!yariYariya(t, a, (la + ha) / 2, ga[0], T) || !yariYariya(t, b, (lb + hb) / 2, gb[0], T)) return null;
  let dt = gb[0] - ga[0];
  dt = ((dt % T) + T) % T;
  if (dt > T / 2) dt -= T;
  return -(dt / T) * 360;
}

export interface TauSonuc { tau: number; vTau: number; tKenar: number; vOnce: number; vSon: number }

/** Örnek dizisinde x anındaki değer (doğrusal ara değer). */
function degerAt(t: ArrayLike<number>, v: ArrayLike<number>, x: number): number {
  let i = 1;
  while (i < t.length - 1 && t[i] < x) i++;
  const a = t[i - 1], b = t[i];
  return v[i - 1] + (v[i] - v[i - 1]) * (b === a ? 0 : (x - a) / (b - a));
}

/**
 * Zaman sabiti: kaynak (CH1) basamak yapınca kanalın yeni değere üstel yaklaşması, v(t) = v∞ − (v∞ − v0)e^(−t/τ).
 * Kenardan sonraki parçada eşit aralıklı üç noktadan (v1, v2, v3) τ = Δ / ln[(v2 − v1)/(v3 − v2)] çıkar; v∞'yı önceden
 * bilmek gerekmez, yani probun yükü gibi asıl asimptotu kaydıran etkiler de hesaba girer. Kenar: pencerenin ilk geçişi.
 * Kanal tek üstel değilse (ör. RLC) sonuç anlamsızdır; bu yüzden eğri üç noktadan geçen üstele uymuyorsa null döner.
 */
export function tau(t: ArrayLike<number>, kaynak: ArrayLike<number>, kanal: ArrayLike<number>): TauSonuc | null {
  const [lo, hi] = aralik(kaynak);
  if (hi - lo < 1e-9) return null;
  const orta = (lo + hi) / 2;
  const yuk = gecisler(t, kaynak, orta, 'yuk')[0], inis = gecisler(t, kaynak, orta, 'in')[0];
  const kenarlar = [yuk, inis].filter((x) => x !== undefined) as number[];
  if (!kenarlar.length) return null;
  const tk = Math.min(...kenarlar);
  // bu basamağın bittiği an: pencere sonu ya da bir sonraki kenar
  const sonraki = kenarlar.length > 1 ? Math.max(...kenarlar) : Infinity;
  const gecenKenar = [...gecisler(t, kaynak, orta, 'yuk'), ...gecisler(t, kaynak, orta, 'in')].filter((x) => x > tk + 1e-15).sort((a, b) => a - b)[0] ?? Infinity;
  void sonraki;
  const son = Math.min(t[t.length - 1], gecenKenar - 1e-12);
  const seg = son - tk;
  if (!(seg > 0)) return null;
  const D = seg / 6, ta = tk + seg * 0.02;
  const v1 = degerAt(t, kanal, ta), v2 = degerAt(t, kanal, ta + D), v3 = degerAt(t, kanal, ta + 2 * D);
  const r = (v2 - v1) / (v3 - v2);
  if (!(r > 1.0001) || !Number.isFinite(r)) return null;
  const tauY = D / Math.log(r);
  const vInf = v3 + (v3 - v2) / (r - 1);
  let i0 = 0;
  while (i0 < t.length - 1 && t[i0 + 1] < tk) i0++;
  const v0 = kanal[i0];
  // üç noktanın dışında da üstelden ayrılmıyor mu? (orta noktadan 3 τ'ya kadar bir kontrol)
  const xc = Math.min(tk + 1.5 * tauY, son), beklenen = vInf - (vInf - v0) * Math.exp(-(xc - tk) / tauY);
  if (Math.abs(degerAt(t, kanal, xc) - beklenen) > 0.05 * Math.max(Math.abs(vInf - v0), 1e-9)) return null;
  return { tau: tauY, vTau: v0 + (1 - Math.exp(-1)) * (vInf - v0), tKenar: tk, vOnce: v0, vSon: vInf };
}

export const muhendis = (x: number, birim: string, hane = 3): string => {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return `0 ${birim}`;
  const on = ['p', 'n', 'µ', 'm', '', 'k', 'M', 'G'];
  const e = Math.max(-4, Math.min(3, Math.floor(Math.log10(Math.abs(x)) / 3)));
  const y = x / Math.pow(10, 3 * e);
  const s = Math.abs(y) >= 100 ? y.toFixed(Math.max(0, hane - 3)) : Math.abs(y) >= 10 ? y.toFixed(Math.max(0, hane - 2)) : y.toFixed(Math.max(0, hane - 1));
  return `${s.replace('.', ',')} ${on[e + 4]}${birim}`;
};
