// Şemada yürüyen akım (v0.88.0): her yolun akımı biliniyor, yönler ve toprak hattı tutarlı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { osiloskopCoz } from '../src/scripts/elektronik/lab/devre.ts';
import { HAZIRLAR, hazirKur } from '../src/scripts/elektronik/lab/hazir.ts';
import { kolAkimlari, semaCiz } from '../src/scripts/elektronik/lab/sema.ts';
import { bacakAkimlari } from '../src/scripts/elektronik/lab/tel-akimi.ts';
for (const h of HAZIRLAR) test(`${h.id}: düğümlere giren akım çıkana eşit, uçları doğru yerde`, () => {
  const m = hazirKur(h.id); for (const p of m.parcalar) if (p.tur === 'BTN') p.basili = true;
  const z = osiloskopCoz(m), K = z.kurulum, k = z.kareler[40], r = semaCiz(m, K, null), I = new Map<string, number>(); for (const p of m.parcalar) { const x = kolAkimlari(p, bacakAkimlari(p, K.parcaEl.get(p.id), k.akim)); for (const a in x) I.set(`${p.id}:${a}`, x[a]); } if (K.kaynakEl >= 0) I.set('#ps:', k.akim[K.kaynakEl]); if (K.uretecEl >= 0) I.set('#gen:', k.akim[K.uretecEl]);
  for (const y of r.yollar) assert.ok(I.has(y.anahtar), y.anahtar);
  if (m.parcalar.some((p) => p.tur === 'NE')) return; // 555'in bacakları harfle bağlı, şemada telle değil
  const dugum = new Map<string, number>(), ek = (s: string, i: number) => dugum.set(s, (dugum.get(s) ?? 0) + i); let toprak = 0; const YB = r.toprak[0].y!;
  const yer = new Set([...r.svg.matchAll(/data-yer="([^"]+)"/g)].map((q) => q[1]));
  for (const y of r.yollar) { const i = I.get(y.anahtar)! * y.yon, n = y.d.match(/^M([\d.]+),([\d.]+)/)!; let [cx, cy] = [n[1], n[2]]; for (const t of y.d.matchAll(/([HVL])([\d.]+)(?:,([\d.]+))?/g)) { if (t[1] === 'H') cx = t[2]; else if (t[1] === 'V') cy = t[2]; else { cx = t[2]; cy = t[3]; } } const bas = `${n[1]},${n[2]}`, son = `${cx},${cy}`; if (yer.has(bas)) ek(bas, -i); if (yer.has(son)) ek(son, i); if (Number(cy) === YB) toprak += i; if (Number(n[2]) === YB) toprak -= i; }
  // 10 MΩ'luk problar şemada yok: 2 µA'e kadar fark onlardan gelir
  for (const [n, i] of dugum) assert.ok(Math.abs(i) < 2e-6, `${n}: ${i}`); assert.ok(Math.abs(toprak) < 4e-6, `toprak ${toprak}`);
});
test('hiçbir yol başka parçanın üstünden ya da ilgisiz bir düğümden geçmez', () => {
  const kotu: string[] = [];
  for (const h of HAZIRLAR) {
    const m = hazirKur(h.id), z = osiloskopCoz(m), r = semaCiz(m, z.kurulum, null), YB = r.toprak[0].y!, P: { a: string; x1: number; y1: number; x2: number; y2: number }[] = [], uclar = new Map<string, Set<string>>();
    for (const y of r.yollar) { if (y.anahtar.endsWith('taban') || y.anahtar[0] === '#') continue; const n = y.d.match(/^M([\d.]+),([\d.]+)/)!; let x = Number(n[1]), t = Number(n[2]); const u = new Set([`${x},${t}`]); for (const q of y.d.matchAll(/([HVL])([\d.]+)(?:,([\d.]+))?/g)) { const X = q[1] === 'V' ? x : Number(q[2]), T = q[1] === 'H' ? t : Number(q[1] === 'V' ? q[2] : q[3]); P.push({ a: y.anahtar, x1: Math.min(x, X), y1: Math.min(t, T), x2: Math.max(x, X), y2: Math.max(t, T) }); x = X; t = T; } u.add(`${x},${t}`); uclar.set(y.anahtar, u); }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const p = P[i], q = P[j]; if (p.a === q.a) continue; const yt = p.y1 === p.y2 && q.y1 === q.y2 && p.y1 === q.y1 && p.y1 !== YB, dk = p.x1 === p.x2 && q.x1 === q.x2 && p.x1 === q.x1; const u = yt ? Math.min(p.x2, q.x2) - Math.max(p.x1, q.x1) : dk ? Math.min(p.y2, q.y2) - Math.max(p.y1, q.y1) : 0; if (u > 20) kotu.push(`${h.id}: ${p.a} ile ${q.a} ${u} birim üst üste`); }
    for (const n of r.svg.matchAll(/data-yer="([\d.]+),([\d.]+)"/g)) { const X = Number(n[1]), T = Number(n[2]); for (const p of P) if (!uclar.get(p.a)!.has(`${X},${T}`) && X >= p.x1 && X <= p.x2 && T >= p.y1 && T <= p.y2 && (p.x1 === p.x2 || p.y1 === p.y2)) kotu.push(`${h.id}: ${p.a} düğümden geçiyor`); }
  }
  assert.deepEqual(kotu, []);
});
