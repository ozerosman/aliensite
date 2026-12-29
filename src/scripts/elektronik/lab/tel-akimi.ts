// TELLERDEN GEÇEN AKIM (v0.83.0). Çözücü telle bağlı delikleri tek düğüm sayar, telin akımını bilmez. Burada her düğümün içi ayrıca çözülür:
// parçaların şeritlere verdiği akım bellidir, tellerin direnci eşit alınır (kabul; yalnız paralel tel varsa sonucu etkiler).
import { mos } from './yari-iletken.ts';
import { seritId } from './kart.ts';
import type { Kurulum, Masa, Parca, Uc } from './devre.ts';

/** Her bacaktan parçanın içine giren akım (A). */
export function bacakAkimlari(p: Parca, el: number[] | undefined, akim: ArrayLike<number>): number[] {
  if (!el?.length) return p.bacak.map(() => 0);
  const i = akim[el[0]], j = el.length > 1 ? akim[el[1]] : 0;
  if (p.tur === 'ROL') { const no = j, nc = akim[el[2]], kac = akim[el[3]]; return [i + kac, -i - kac, no + nc, -no, -nc]; }
  if (p.tur === 'NE') { const bos = akim[el[2]]; return [-(i - j + bos), 0, -j, 0, 0, 0, bos, i]; } // tetik, eşik, reset ve CONT akımları yok sayılır
  if (p.tur === 'MOT') { const k = akim[el[el.length - 1]]; return [i + k, -i - k]; }
  if (p.tur === 'POT' || p.tur === 'SW') return [i, j - i, -j];
  if (p.tur === 'Q') return [-i - j, j, i];
  if (p.tur === 'M') { const d = i + (mos(p).kutup === 'n' ? -j : j); return [-d, 0, d]; }
  return [i, -i];
}
const ad = (u: Uc) => ('d' in u ? seritId(u.d) : 'j:' + u.j);
/** Tel kimliği → a ucundan b ucuna akım (A). */
export function telAkimlari(m: Masa, K: Kurulum, akim: ArrayLike<number>): Map<string, number> {
  const no = new Map<string, number>(), dn = (s: string) => { if (!no.has(s)) no.set(s, no.size); return no.get(s)!; };
  const kenar = m.teller.map((t) => [dn(ad(t.a)), dn(ad(t.b))] as const), giren = new Map<number, number>(), ek = (s: string, i: number) => { const k = no.get(s); if (k !== undefined) giren.set(k, (giren.get(k) ?? 0) + i); };
  for (const p of m.parcalar) bacakAkimlari(p, K.parcaEl.get(p.id), akim).forEach((i, k) => ek(seritId(p.bacak[k]), -i));
  for (const [e, a, b] of [[K.kaynakEl, 'j:ps+', 'j:ps-'], [K.uretecEl, 'j:gen+', 'j:gen-']] as const) if (e >= 0) { ek(a, -akim[e]); ek(b, akim[e]); }
  const n = no.size, A = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (const [a, b] of kenar) if (a !== b) { A[a][a]++; A[b][b]++; A[a][b]--; A[b][a]--; }
  for (const [k, i] of giren) A[k][n] = i;
  const bos: number[] = []; // her bağlı parçada bir satır boşa çıkar: oranın potansiyeli 0
  for (let k = 0; k < n; k++) {
    let q = k; for (let r = k; r < n; r++) if (Math.abs(A[r][k]) > Math.abs(A[q][k])) q = r;
    if (Math.abs(A[q][k]) < 1e-9) { bos.push(k); A[k].fill(0); A[k][k] = 1; continue; }
    [A[k], A[q]] = [A[q], A[k]];
    for (let r = k + 1; r < n; r++) { const f = A[r][k] / A[k][k]; if (f) for (let c = k; c <= n; c++) A[r][c] -= f * A[k][c]; }
  }
  const v = new Float64Array(n); for (let k = n - 1; k >= 0; k--) { let s = A[k][n]; for (let c = k + 1; c < n; c++) s -= A[k][c] * v[c]; v[k] = s / A[k][k]; }
  return new Map(m.teller.map((t, i) => [t.id, v[kenar[i][0]] - v[kenar[i][1]]]));
}
