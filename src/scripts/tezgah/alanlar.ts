// "Aynı alan üç sistemde" için hazır vektör alanları. Her alan her sistemde AYRI yazılmış
// (o sistemin koordinatları ve birim vektörleriyle); karşılaştırma bileşeni div ve curl'ü
// her sistemin kendi formülüyle hesaplayıp aynı sonucu verdiğini gösterir.
// Yeni alan = bu listeye yeni bir kayıt. Testi tests/koordinat.test.ts'de.
import type { Sistem, V3 } from './koordinat.ts';

export interface OrnekAlan {
  id: string;
  ad: string;
  /** Nerede çıkar, tek cümle. */
  aciklama: string;
  /** Her sistemde alanın yazılışı (LaTeX). */
  latex: Record<Sistem, string>;
  /** Her sistemde alan: o sistemin koordinatlarından (q1, q2, q3), o sistemin bileşenlerine. */
  F: Record<Sistem, (q: V3) => V3>;
  /** Kesin sonuçlar (LaTeX). */
  div: string;
  curl: string;
  /** Alanın tanımsız olduğu yer (uyarı metni için). */
  tekil: 'merkez' | 'eksen' | null;
}

export const ALANLAR: OrnekAlan[] = [
  {
    id: 'nokta-yuk',
    ad: 'Nokta yük',
    aciklama: 'Merkezdeki bir yükün elektrik alanı (sabitler 1 alındı): her yöne eşit yayılan, 1/r² ile zayıflayan alan.',
    latex: {
      kartezyen: '\\vec F = \\dfrac{x\\,\\hat x + y\\,\\hat y + z\\,\\hat z}{(x^2+y^2+z^2)^{3/2}}',
      silindirik: '\\vec F = \\dfrac{s\\,\\hat s + z\\,\\hat z}{(s^2+z^2)^{3/2}}',
      kuresel: '\\vec F = \\dfrac{1}{r^2}\\,\\hat r',
    },
    F: {
      kartezyen: ([x, y, z]) => {
        const k = Math.hypot(x, y, z) ** 3;
        return [x / k, y / k, z / k];
      },
      silindirik: ([s, , z]) => {
        const k = Math.hypot(s, z) ** 3;
        return [s / k, 0, z / k];
      },
      kuresel: ([r]) => [1 / (r * r), 0, 0],
    },
    div: '\\nabla\\cdot\\vec F = 0 \\quad (r \\neq 0)',
    curl: '\\nabla\\times\\vec F = 0',
    tekil: 'merkez',
  },
  {
    id: 'tel',
    ad: 'Düz tel',
    aciklama: 'z ekseni boyunca akım taşıyan sonsuz telin manyetik alanı (sabitler 1 alındı): telin etrafında dönen, 1/s ile zayıflayan alan.',
    latex: {
      kartezyen: '\\vec F = \\dfrac{-y\\,\\hat x + x\\,\\hat y}{x^2+y^2}',
      silindirik: '\\vec F = \\dfrac{1}{s}\\,\\hat\\varphi',
      kuresel: '\\vec F = \\dfrac{1}{r\\sin\\theta}\\,\\hat\\varphi',
    },
    F: {
      kartezyen: ([x, y]) => {
        const k = x * x + y * y;
        return [-y / k, x / k, 0];
      },
      silindirik: ([s]) => [0, 1 / s, 0],
      kuresel: ([r, t]) => [0, 0, 1 / (r * Math.sin(t))],
    },
    div: '\\nabla\\cdot\\vec F = 0',
    curl: '\\nabla\\times\\vec F = 0 \\quad (s \\neq 0)',
    tekil: 'eksen',
  },
  {
    id: 'donen',
    ad: 'Dönen alan',
    aciklama: 'z ekseni etrafında sabit açısal hızla dönen bir cismin hız alanı (ω = 1): her nokta eksene uzaklığıyla orantılı hızla dönüyor.',
    latex: {
      kartezyen: '\\vec F = -y\\,\\hat x + x\\,\\hat y',
      silindirik: '\\vec F = s\\,\\hat\\varphi',
      kuresel: '\\vec F = r\\sin\\theta\\,\\hat\\varphi',
    },
    F: {
      kartezyen: ([x, y]) => [-y, x, 0],
      silindirik: ([s]) => [0, s, 0],
      kuresel: ([r, t]) => [0, 0, r * Math.sin(t)],
    },
    div: '\\nabla\\cdot\\vec F = 0',
    curl: '\\nabla\\times\\vec F = 2\\,\\hat z = 2\\cos\\theta\\,\\hat r - 2\\sin\\theta\\,\\hat\\theta',
    tekil: null,
  },
  {
    id: 'sabit',
    ad: 'Sabit alan',
    aciklama: 'Her yerde aynı, yukarı bakan alan (yere yakın yerçekimi ya da düzgün elektrik alanı gibi). Kartezyende en basiti; küreselde bileşenleri noktaya bağlı.',
    latex: {
      kartezyen: '\\vec F = \\hat z',
      silindirik: '\\vec F = \\hat z',
      kuresel: '\\vec F = \\cos\\theta\\,\\hat r - \\sin\\theta\\,\\hat\\theta',
    },
    F: {
      kartezyen: () => [0, 0, 1],
      silindirik: () => [0, 0, 1],
      kuresel: ([, t]) => [Math.cos(t), -Math.sin(t), 0],
    },
    div: '\\nabla\\cdot\\vec F = 0',
    curl: '\\nabla\\times\\vec F = 0',
    tekil: null,
  },
  {
    id: 'konum',
    ad: 'Konum vektörü',
    aciklama: 'Her noktada merkezden o noktaya uzanan vektör. Düzgün dağılmış yükün içindeki elektrik alanı bununla orantılı.',
    latex: {
      kartezyen: '\\vec F = x\\,\\hat x + y\\,\\hat y + z\\,\\hat z',
      silindirik: '\\vec F = s\\,\\hat s + z\\,\\hat z',
      kuresel: '\\vec F = r\\,\\hat r',
    },
    F: {
      kartezyen: ([x, y, z]) => [x, y, z],
      silindirik: ([s, , z]) => [s, 0, z],
      kuresel: ([r]) => [r, 0, 0],
    },
    div: '\\nabla\\cdot\\vec F = 3',
    curl: '\\nabla\\times\\vec F = 0',
    tekil: null,
  },
];
