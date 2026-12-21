// Anlatı görseli: ters dönüşümü geri alır (v0.14). 2×2.
// <Adim durum={{ M: [[1,2],[1,3]], panel: 1, g: 0, devrik: 0, dt: 0, kare: 1 }}>
// M: ızgaranın o anki matrisi (kafes, birim kare, i ve j okları M ile çizilir).
// panel: Gauss–Jordan [A | I] tablosu; g: 0 → [A | I], 1 → [I | A⁻¹] (sol yarı M ile aynı).
// devrik: A'nın girdilerini köşegen boyunca aynalayan sayı paneli; dt: 0 → A, 1 → Aᵀ.
import { hudKutusu, hudYaz } from '../scripts/gorsel/hud';
import { duzlemKur, durumGit, kafesCiz, eksenCiz, okCiz, cokgenCiz, yaziCiz, lerp, say, renkA, type Duzlem } from './duzlem';
import type { GorselKur } from './tip';

const GORUNUM: [number, number, number, number] = [-4.6, 4.6, -4.6, 4.6];
const BIRIM = [[1, 0], [0, 1]];
const A = [[1, 2], [1, 3]];
const ATERS = [[3, -2], [-1, 1]];

interface Durum {
  M?: number[][];
  panel?: number;
  g?: number;
  devrik?: number;
  dt?: number;
  kare?: number;
}

export const kur: GorselKur = (kap, { hud }) => {
  hud.append(
    hudKutusu('Dönüşüm', [
      { ad: 'det =', id: 'det', sonuc: true },
      { ad: 'durum', id: 'durum' },
    ]),
  );
  const S = { m00: 1, m01: 0, m10: 0, m11: 1, panel: 0, g: 0, devrik: 0, dt: 0, kare: 1 };

  // Sayı paneli: ekranın sol üstünde
  function matrisYaz(d: Duzlem, sx: number, sy: number, V: number[][], renk: string, opak: number, hucre = 40) {
    const { x } = d;
    const w = hucre * 2;
    const h = 52;
    x.strokeStyle = renkA(d.R.soluk, opak);
    x.lineWidth = 1.4;
    x.beginPath();
    x.moveTo(sx + 5, sy - 4);
    x.lineTo(sx - 1, sy - 4);
    x.lineTo(sx - 1, sy + h - 6);
    x.lineTo(sx + 5, sy + h - 6);
    x.moveTo(sx + w - 5, sy - 4);
    x.lineTo(sx + w + 1, sy - 4);
    x.lineTo(sx + w + 1, sy + h - 6);
    x.lineTo(sx + w - 5, sy + h - 6);
    x.stroke();
    V.forEach((s, i) => s.forEach((v, j) => yaziCiz(d, say(v), sx + hucre * (j + 0.5), sy + 8 + i * 26, renk, { hiza: 'center', boyut: 15, opak })));
  }

  const d = duzlemKur(kap, GORUNUM, (d) => {
    const { C, R, x } = d;
    const M: [[number, number], [number, number]] = [[S.m00, S.m01], [S.m10, S.m11]];
    const det = S.m00 * S.m11 - S.m01 * S.m10;
    eksenCiz(d, GORUNUM, 0.35);
    kafesCiz(d, M, { n: 9, opak: 0.22 * S.kare + 0.04 });

    if (S.kare > 0.02) {
      const P: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => [M[0][0] * u + M[0][1] * v, M[1][0] * u + M[1][1] * v]);
      cokgenCiz(d, P, Math.abs(det) < 0.02 ? C.rotasyonel : C.sonuc, { dolgu: 0.22 * S.kare, kenar: 0.9 * S.kare });
      okCiz(d, 0, 0, M[0][0], M[1][0], C.x, { opak: S.kare });
      okCiz(d, 0, 0, M[0][1], M[1][1], C.y, { opak: S.kare });
    }

    // Gauss–Jordan [A | I] → [I | A⁻¹]: sol yarı = M, sağ yarı = I'dan A⁻¹'e
    if (S.panel > 0.02) {
      const L = [[S.m00, S.m01], [S.m10, S.m11]];
      const Rm = BIRIM.map((s, i) => s.map((v, j) => lerp(v, ATERS[i][j], S.g)));
      matrisYaz(d, 16, 34, L, C.x, S.panel);
      yaziCiz(d, '|', 16 + 80 + 14, 50, R.soluk, { hiza: 'center', boyut: 30, opak: S.panel * 0.8 });
      matrisYaz(d, 16 + 80 + 28, 34, Rm, C.sonuc, S.panel);
      yaziCiz(d, S.g < 0.5 ? '[ A | I ]' : '[ I | A⁻¹ ]', 16, 14, R.soluk, { boyut: 12, opak: S.panel });
    }

    // Devrik: köşegen çizgisi, dış köşegen girdileri yer değiştirir (büyük, ortada)
    if (S.devrik > 0.02) {
      const hucre = 66;
      const sat = 44;
      const sx = d.W / 2 - hucre;
      const sy = d.H / 2 - sat;
      const o = S.devrik;
      const yer = (i: number, j: number): [number, number] => [sx + hucre * (j + 0.5), sy + sat * (i + 0.5)];
      x.strokeStyle = renkA(C.secili, o);
      x.lineWidth = 1.6;
      x.setLineDash([5, 5]);
      x.beginPath();
      x.moveTo(sx - 6, sy - 6);
      x.lineTo(sx + hucre * 2 + 6, sy + sat * 2 + 6);
      x.stroke();
      x.setLineDash([]);
      // köşeli parantez
      x.strokeStyle = renkA(R.soluk, o);
      x.lineWidth = 1.8;
      x.beginPath();
      x.moveTo(sx + 8, sy - 10);
      x.lineTo(sx - 4, sy - 10);
      x.lineTo(sx - 4, sy + sat * 2 + 10);
      x.lineTo(sx + 8, sy + sat * 2 + 10);
      x.moveTo(sx + hucre * 2 - 8, sy - 10);
      x.lineTo(sx + hucre * 2 + 4, sy - 10);
      x.lineTo(sx + hucre * 2 + 4, sy + sat * 2 + 10);
      x.lineTo(sx + hucre * 2 - 8, sy + sat * 2 + 10);
      x.stroke();
      const [p00, p11] = [yer(0, 0), yer(1, 1)];
      const f = { hiza: 'center' as const, boyut: 26, opak: o };
      yaziCiz(d, say(A[0][0]), p00[0], p00[1], R.metin, f);
      yaziCiz(d, say(A[1][1]), p11[0], p11[1], R.metin, f);
      const u = S.dt;
      const a01 = yer(0, 1);
      const a10 = yer(1, 0);
      yaziCiz(d, say(A[0][1]), lerp(a01[0], a10[0], u), lerp(a01[1], a10[1], u), C.rotasyonel, f);
      yaziCiz(d, say(A[1][0]), lerp(a10[0], a01[0], u), lerp(a10[1], a01[1], u), C.sonuc, f);
      yaziCiz(d, u < 0.5 ? 'A' : 'Aᵀ', sx + hucre * 2 + 28, sy + sat, R.metin, { boyut: 26, opak: o });
    }

    hudYaz(hud, { det: Math.round(det * 100) / 100, durum: Math.abs(det) < 0.02 ? 'çöktü: tersi yok' : Math.abs(det - 1) < 0.02 && Math.abs(S.m01) < 0.02 && Math.abs(S.m10) < 0.02 ? 'kimlik: I' : 'ters var' });
  });

  return {
    adimaGit(_n, durum, gecisli) {
      const t = (durum ?? {}) as Durum;
      const M = t.M ?? BIRIM;
      durumGit(d, S, { m00: M[0][0], m01: M[0][1], m10: M[1][0], m11: M[1][1], panel: t.panel ?? 0, g: t.g ?? 0, devrik: t.devrik ?? 0, dt: t.dt ?? 0, kare: t.kare ?? 1 }, gecisli, 1.2);
    },
    yokEt: () => d.yokEt(),
  };
};
