// Adi diferansiyel denklem (ODE) çözücüleri.
//
// Durum bir sayı dizisidir: y = [y0, y1, ...]. Denklem y' = f(t, y) biçiminde verilir.
// Örnek, sarkaç θ'' = −(g/L) sin θ: durum [θ, ω], f(t, [θ, ω]) = [ω, −(g/L) sin θ].
// İkinci dereceden denklem iki birinci dereceden denkleme böyle bölünür.

export type Durum = number[];
export type Turev = (t: number, y: Durum) => Durum;

/** y + k·d (dizilerin eleman eleman toplamı) */
const ekle = (y: Durum, d: Durum, k: number) => y.map((v, i) => v + k * d[i]);

/**
 * Euler: bir adımda eğimi başlangıçtaki değerle sabit sayar. y(t+h) ≈ y + h·f(t, y).
 * Hatası adım başına h², toplamda h mertebesinde; enerjiyi korumaz (sarkaç gittikçe açılır).
 * Öğretmek için var; ciddi hesapta RK4 ya da Verlet kullan.
 */
export function euler(f: Turev, t: number, y: Durum, h: number): Durum {
  return ekle(y, f(t, y), h);
}

/**
 * 4. derece Runge–Kutta: aralığın başında, iki kez ortasında ve sonunda eğimi ölçer,
 * bunların ağırlıklı ortalamasıyla ilerler: (k1 + 2k2 + 2k3 + k4) / 6.
 * Toplam hata h⁴ mertebesinde; genel amaçlı varsayılan çözücü.
 */
export function rk4(f: Turev, t: number, y: Durum, h: number): Durum {
  const k1 = f(t, y);
  const k2 = f(t + h / 2, ekle(y, k1, h / 2));
  const k3 = f(t + h / 2, ekle(y, k2, h / 2));
  const k4 = f(t + h, ekle(y, k3, h));
  return y.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}

/**
 * Hız Verlet (velocity Verlet): x'' = a(x) biçimindeki hareket denklemleri için.
 * x ve v ayrı dizilerdir (çok boyutlu olabilir). Enerjiyi uzun sürede çok iyi korur
 * (simplektik): yörünge, gezegen, yay–kütle sistemleri için doğru seçim.
 *   x(t+h) = x + h·v + (h²/2)·a(x)
 *   v(t+h) = v + (h/2)·(a(x) + a(x(t+h)))
 */
export function verlet(a: (x: Durum) => Durum, x: Durum, v: Durum, h: number): { x: Durum; v: Durum } {
  const a0 = a(x);
  const x1 = x.map((xi, i) => xi + h * v[i] + 0.5 * h * h * a0[i]);
  const a1 = a(x1);
  const v1 = v.map((vi, i) => vi + 0.5 * h * (a0[i] + a1[i]));
  return { x: x1, v: v1 };
}

export type Yontem = 'euler' | 'rk4';

/**
 * Bir başlangıç durumundan n adım ilerler ve her adımı kaydeder.
 * Dönüş: n+1 durum (ilk eleman başlangıç). Grafik ve tablolama için.
 */
export function coz(f: Turev, y0: Durum, h: number, n: number, yontem: Yontem = 'rk4', t0 = 0): Durum[] {
  const adim = yontem === 'euler' ? euler : rk4;
  const sonuc: Durum[] = [y0];
  let y = y0;
  for (let i = 0; i < n; i++) {
    y = adim(f, t0 + i * h, y, h);
    sonuc.push(y);
  }
  return sonuc;
}
