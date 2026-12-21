// Anlatı görseli: Ax = b sütun resmi + eliminasyon (v0.14). 2×2 sistem.
// <Adim durum={{ A: [[1,2],[1,3]], b: [4,5], x: [2,1], yol: 2, rehber: 1, k1: 1, k2: 1, ust: 0, hud: {…} }}>
// A'nın sütunları (a₁ kırmızı, a₂ yeşil), b (sonuç rengi). Çözüm yolu: x₁·a₁ sonra x₂·a₂ ile b'ye varılır.
// Bir satır işlemi (soldan E ile çarpma) bütün resmi kaydırır: kafes, sütunlar ve b birlikte değişir; x aynı kalır.
import { hudKutusu, hudYaz } from '../scripts/gorsel/hud';
import { duzlemKur, durumGit, kafesCiz, eksenCiz, okCiz, cizgiCiz, noktaCiz, etiketCiz, yaziCiz, renkA, say } from './duzlem';
import type { GorselKur } from './tip';

const GORUNUM: [number, number, number, number] = [-1.6, 5.6, -1.4, 5.8];

interface Durum {
  A?: number[][];
  b?: number[];
  x?: number[];
  yol?: number;
  rehber?: number;
  k1?: number;
  k2?: number;
  ust?: number;
  hud?: Record<string, string>;
}

const A0 = [[1, 2], [1, 3]];
const b0 = [4, 5];

export const kur: GorselKur = (kap, { hud }) => {
  hud.append(
    hudKutusu('Sistem', [
      { ad: 'satır 1', id: 's1' },
      { ad: 'satır 2', id: 's2' },
      { ad: 'x =', id: 'x', sonuc: true },
    ]),
    hudKutusu('Satır işlemi', [
      { ad: 'işlem', id: 'islem' },
      { ad: 'E =', id: 'E' },
    ]),
  );

  // Sayısal durum: A (4), b (2), yol (0..2), rehber, k1, k2, ust, x (2)
  const S = { a00: A0[0][0], a01: A0[0][1], a10: A0[1][0], a11: A0[1][1], b0: b0[0], b1: b0[1], yol: 0, rehber: 0, k1: 1, k2: 1, ust: 0, x0: 2, x1: 1 };
  let parlak: string | null = null;

  const d = duzlemKur(kap, GORUNUM, (d) => {
    const { C, R, x } = d;
    const a1 = [S.a00, S.a10];
    const a2 = [S.a01, S.a11];
    eksenCiz(d, GORUNUM);
    kafesCiz(d, [[S.a00, S.a01], [S.a10, S.a11]], { n: 9, opak: 0.2 });

    // Rehber: b'nin yüksekliği
    if (S.rehber > 0.01) {
      cizgiCiz(d, GORUNUM[0], S.b1, GORUNUM[1], S.b1, C.sonuc, { kesikli: true, opak: S.rehber * 0.7 });
      yaziCiz(d, 'y = b₂', d.px(GORUNUM[1]) - 8, d.py(S.b1) - 12, C.sonuc, { hiza: 'right', boyut: 13, opak: S.rehber });
    }

    // Çözüm yolu: 0 → x₁a₁ → x₁a₁ + x₂a₂ (yol 0..1 birinci ayak, 1..2 ikinci)
    const p1 = Math.max(0, Math.min(1, S.yol));
    const p2 = Math.max(0, Math.min(1, S.yol - 1));
    const m1 = [S.x0 * a1[0], S.x0 * a1[1]];
    const kalin = (k: number, v: boolean) => 3 * k * (v ? 1.35 : 1);
    if (p1 > 0.01) {
      okCiz(d, 0, 0, m1[0] * p1, m1[1] * p1, C.x, { kalin: kalin(S.k1, parlak === 'a1') });
      if (p1 > 0.95) etiketCiz(d, `x₁ = ${say(S.x0)}`, m1[0] / 2, m1[1] / 2, C.x, { dx: 8, dy: 14, boyut: 14 });
    }
    if (p2 > 0.01) {
      okCiz(d, m1[0], m1[1], m1[0] + S.x1 * a2[0] * p2, m1[1] + S.x1 * a2[1] * p2, C.y, { kalin: kalin(S.k2, parlak === 'a2') });
      if (p2 > 0.95) etiketCiz(d, `x₂ = ${say(S.x1)}`, m1[0] + (S.x1 * a2[0]) / 2, m1[1] + (S.x1 * a2[1]) / 2, C.y, { dx: 10, dy: 4, boyut: 14 });
    }

    // Sütunlar (orijinden), b hedefi
    okCiz(d, 0, 0, a1[0], a1[1], C.x, { kalin: 2.2, opak: p1 > 0.01 ? 0.55 : 1 });
    okCiz(d, 0, 0, a2[0], a2[1], C.y, { kalin: 2.2, opak: p2 > 0.01 ? 0.55 : 1 });
    etiketCiz(d, 'a₁', a1[0], a1[1], C.x, { dx: -22, dy: 6, boyut: 15 });
    etiketCiz(d, 'a₂', a2[0], a2[1], C.y, { dx: 8, dy: -8, boyut: 15 });
    noktaCiz(d, S.b0, S.b1, C.sonuc, parlak === 'b' ? 8 : 6);
    etiketCiz(d, 'b', S.b0, S.b1, C.sonuc, { dx: 10, dy: -9, boyut: 16 });

    // Üst üçgen: a₁ artık x ekseninde
    if (S.ust > 0.01) {
      x.beginPath();
      x.arc(d.px(a1[0]), d.py(a1[1]), 11, 0, Math.PI * 2);
      x.strokeStyle = renkA(C.secili, S.ust);
      x.lineWidth = 2;
      x.stroke();
      yaziCiz(d, 'a₁ ekseni üstünde: alttaki 0', d.px(0.2), d.py(-0.75), C.secili, { boyut: 13, opak: S.ust });
    }
    yaziCiz(d, 'x₁a₁ + x₂a₂ = b', 12, 18, R.soluk, { boyut: 12, opak: 0.9 });
  });

  return {
    adimaGit(_n, durum, gecisli) {
      const t = (durum ?? {}) as Durum;
      const A = t.A ?? A0;
      const b = t.b ?? b0;
      const xs = t.x ?? [2, 1];
      durumGit(
        d,
        S,
        { a00: A[0][0], a01: A[0][1], a10: A[1][0], a11: A[1][1], b0: b[0], b1: b[1], yol: t.yol ?? 0, rehber: t.rehber ?? 0, k1: t.k1 ?? 1, k2: t.k2 ?? 1, ust: t.ust ?? 0, x0: xs[0], x1: xs[1] },
        gecisli,
        1.0,
      );
      hudYaz(hud, { s1: '—', s2: '—', x: '?', islem: '—', E: '—', ...(t.hud ?? {}) });
    },
    vurgula(id) {
      parlak = id;
      d.iste();
    },
    yokEt: () => d.yokEt(),
  };
};
