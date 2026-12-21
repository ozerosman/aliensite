// Anlatı görseli: özdeğer, kendi doğrultusunda kalan vektörler (v0.14). 2×2, A = [[2,1],[1,2]].
// <Adim durum={{ M: [[2,1],[1,2]], cember: 1, ozv: 1, kare: 0, lam: 1, egri: 1, kok: 1 }}>
// cember: birim çemberdeki vektörler ve M ile görüntüleri; ozv: iki özvektör (yalnız uzanıyor);
// kare: A − λI'nın birim karesi (det = alan); egri: det(A − λI) eğrisi (köşede küçük grafik);
// kok: eğrinin sıfırı kestiği noktalar.
import { hudKutusu, hudYaz } from '../scripts/gorsel/hud';
import { duzlemKur, durumGit, eksenCiz, okCiz, cokgenCiz, cizgiCiz, yaziCiz, renkA, say } from './duzlem';
import type { GorselKur } from './tip';

const GORUNUM: [number, number, number, number] = [-3.8, 3.8, -3.8, 3.8];
const BIRIM = [[1, 0], [0, 1]];
const A = [[2, 1], [1, 2]];
const S2 = Math.SQRT1_2;
const N = 28;

interface Durum {
  M?: number[][];
  cember?: number;
  ozv?: number;
  kare?: number;
  lam?: number;
  egri?: number;
  kok?: number;
}

export const kur: GorselKur = (kap, { hud }) => {
  hud.append(
    hudKutusu('Özdeğer', [
      { ad: 'λ =', id: 'lam', sonuc: true },
      { ad: 'det(A − λI) =', id: 'det' },
    ]),
  );
  const S = { m00: 1, m01: 0, m10: 0, m11: 1, cember: 1, ozv: 0, kare: 0, lam: 0, egri: 0, kok: 0 };
  const f = (l: number) => (2 - l) * (2 - l) - 1;

  const d = duzlemKur(kap, GORUNUM, (d) => {
    const { C, R, x } = d;
    const uyg = (a: number, b: number): [number, number] => [S.m00 * a + S.m01 * b, S.m10 * a + S.m11 * b];
    eksenCiz(d, GORUNUM, 0.35);

    if (S.cember > 0.02) {
      // özgün birim çember (noktalı) ve görüntüsü (elips)
      x.setLineDash([3, 5]);
      x.strokeStyle = renkA(R.soluk, 0.7 * S.cember);
      x.lineWidth = 1.2;
      x.beginPath();
      x.arc(d.px(0), d.py(0), d.k, 0, Math.PI * 2);
      x.stroke();
      x.setLineDash([]);
      x.strokeStyle = renkA(R.metin, 0.55 * S.cember);
      x.lineWidth = 1.6;
      x.beginPath();
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        const [qx, qy] = uyg(Math.cos(a), Math.sin(a));
        i ? x.lineTo(d.px(qx), d.py(qy)) : x.moveTo(d.px(qx), d.py(qy));
      }
      x.stroke();
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const [qx, qy] = uyg(Math.cos(a), Math.sin(a));
        okCiz(d, 0, 0, qx, qy, R.soluk, { kalin: 1.3, opak: 0.55 * S.cember });
      }
    }

    if (S.ozv > 0.02) {
      const iki: [number, number, string, string][] = [
        [S2, S2, C.secili, 'λ = 3'],
        [S2, -S2, C.rotasyonel, 'λ = 1'],
      ];
      for (const [vx, vy, renk, ad] of iki) {
        const [qx, qy] = uyg(vx, vy);
        cizgiCiz(d, -vx * 3.6, -vy * 3.6, vx * 3.6, vy * 3.6, renk, { kesikli: true, opak: 0.35 * S.ozv });
        okCiz(d, 0, 0, qx, qy, renk, { kalin: 3.4, opak: S.ozv });
        okCiz(d, 0, 0, -qx, -qy, renk, { kalin: 3.4, opak: S.ozv });
        yaziCiz(d, ad, d.px(qx) + 10, d.py(qy) - 10, renk, { boyut: 14, opak: S.ozv });
      }
    }

    // A − λI'nın birim karesi
    if (S.kare > 0.02) {
      const b = [[A[0][0] - S.lam, A[0][1]], [A[1][0], A[1][1] - S.lam]];
      const P: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => [b[0][0] * u + b[0][1] * v, b[1][0] * u + b[1][1] * v]);
      const det = f(S.lam);
      cokgenCiz(d, P, Math.abs(det) < 0.05 ? C.rotasyonel : C.sonuc, { dolgu: 0.24 * S.kare, kenar: 0.95 * S.kare, kalin: 2 });
      okCiz(d, 0, 0, b[0][0], b[1][0], C.x, { opak: S.kare });
      okCiz(d, 0, 0, b[0][1], b[1][1], C.y, { opak: S.kare });
      if (Math.abs(det) < 0.05) yaziCiz(d, 'bir doğruya çöktü', d.px(0), d.py(-3.2), C.rotasyonel, { hiza: 'center', boyut: 14, opak: S.kare });
    }

    // Köşedeki küçük grafik: det(A − λI) = (2 − λ)² − 1
    if (S.egri > 0.02) {
      const gw = Math.max(110, Math.min(d.W * 0.4, 190));
      const gh = Math.max(86, Math.min(d.H * 0.26, 130));
      const gx = d.W - gw - 10;
      const gy = d.H - gh - 10;
      const L0 = -0.6, L1 = 4.6, F0 = -1.6, F1 = 5.6;
      const gX = (l: number) => gx + ((l - L0) / (L1 - L0)) * gw;
      const gY = (v: number) => gy + gh - ((v - F0) / (F1 - F0)) * gh;
      x.fillStyle = renkA(R.zemin, 0.7 * S.egri);
      x.fillRect(gx - 6, gy - 6, gw + 12, gh + 12);
      x.strokeStyle = renkA(R.soluk, 0.6 * S.egri);
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(gx, gY(0));
      x.lineTo(gx + gw, gY(0));
      x.stroke();
      x.strokeStyle = renkA(C.sonuc, S.egri);
      x.lineWidth = 2;
      x.beginPath();
      for (let i = 0; i <= 80; i++) {
        const l = L0 + ((L1 - L0) * i) / 80;
        i ? x.lineTo(gX(l), gY(f(l))) : x.moveTo(gX(l), gY(f(l)));
      }
      x.stroke();
      x.fillStyle = renkA(C.secili, S.egri);
      x.beginPath();
      x.arc(gX(S.lam), gY(f(S.lam)), 4.5, 0, Math.PI * 2);
      x.fill();
      yaziCiz(d, 'det(A − λI)', gx, gy - 12, R.soluk, { boyut: 11, opak: S.egri });
      yaziCiz(d, 'λ', gx + gw + 2, gY(0) + 10, R.soluk, { boyut: 11, opak: S.egri });
      if (S.kok > 0.02) {
        for (const l of [1, 3]) {
          x.strokeStyle = renkA(C.rotasyonel, S.kok);
          x.lineWidth = 2;
          x.beginPath();
          x.arc(gX(l), gY(0), 7, 0, Math.PI * 2);
          x.stroke();
          yaziCiz(d, String(l), gX(l), gY(0) + 18, C.rotasyonel, { hiza: 'center', boyut: 12, opak: S.kok });
        }
      }
    }

    hudYaz(hud, { lam: S.kare > 0.02 ? say(S.lam) : '—', det: S.kare > 0.02 ? say(f(S.lam)) : '—' });
  });

  return {
    adimaGit(_n, durum, gecisli) {
      const t = (durum ?? {}) as Durum;
      const M = t.M ?? BIRIM;
      durumGit(d, S, { m00: M[0][0], m01: M[0][1], m10: M[1][0], m11: M[1][1], cember: t.cember ?? 1, ozv: t.ozv ?? 0, kare: t.kare ?? 0, lam: t.lam ?? 0, egri: t.egri ?? 0, kok: t.kok ?? 0 }, gecisli, 1.2);
    },
    yokEt: () => d.yokEt(),
  };
};
