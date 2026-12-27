// ARI (Nahl 68-69): konu sahnesinin çizimi. Kimse çizilmiyor; yalnız arı, yerler, çiçekler ve petek.
import { egri, tohum, yumusak, type Kalem, type N } from './kalem.ts';
import { duvar, gozler, karistir, type Bicim } from './petek.ts';
import type { KonuCizimi, Olcu } from './sahne.ts';
export const CICEK = [{ ad: 'Akasya', renk: '#f3e2a4' }, { ad: 'Yonca', renk: '#ecc96a' }, { ad: 'Ihlamur', renk: '#dfa93c' }, { ad: 'Ayçiçeği', renk: '#d98a1c' }, { ad: 'Kestane', renk: '#8f4a1a' }, { ad: 'Karabuğday', renk: '#4a2413' }];
const ADET = 61;
export function ariKur(kok: HTMLElement, iste: () => void): KonuCizimi {
  let durak = 'kapi', yas = 0, t = 0, bicim: Bicim = 'kare', gerisi = false, F: N | null = null, hedefEv: string | null = null;
  const ev: Record<string, number> = { dag: -1, agac: -1, cardak: -1 }, gidilen: number[] = [], yakin: Record<string, number> = {};
  /** Örülen gözler: göz numarası → örüldüğü an */ const orulen: Record<Bicim, Map<number, number>> = { ucgen: new Map(), kare: new Map(), altigen: new Map() };
  const ari = { x: 0.5, y: 0.6, yon: 1 }, hed = { x: 0.5, y: 0.6 }; const iz: N[] = []; let o: Olcu = { W: 1440, H: 900, s: 1, ust: 330 };
  const panel = kok.querySelector<HTMLElement>('[data-ks-panel]')!; const goz: Record<Bicim, N[][]> = { ucgen: gozler('ucgen', ADET), kare: gozler('kare', ADET), altigen: gozler('altigen', ADET) }; const uz = { ucgen: duvar(goz.ucgen), kare: duvar(goz.kare), altigen: duvar(goz.altigen) }; 
  const merkez = (q: N[]): N => [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length], M = { ucgen: goz.ucgen.map(merkez), kare: goz.kare.map(merkez), altigen: goz.altigen.map(merkez) }, sinir = Object.values(goz).flat(2).reduce((a, p) => Math.max(a, Math.abs(p[1])), 0);
  /** Üç biçimde de aynı ölçek: gözler aynı alanda kalsın */ const PB = () => (o.H - 146 - o.ust) / (2 * sinir), PM = (): N => [o.W / 2, o.ust + (o.H - 146 - o.ust) / 2];
  const Z = () => o.H * 0.8, EV = (): Record<string, N> => ({ dag: [o.W * 0.2, Z() - 118 * o.s], agac: [o.W * 0.515, Z() - 178 * o.s], cardak: [o.W * 0.81, Z() - 128 * o.s] });
  const CY = (i: number): N => [o.W * (0.15 + 0.14 * i), Z() - (168 + 58 * Math.sin(i * 2.1)) * o.s];
  const ondalik = (x: number, n = 2) => x.toFixed(n).replace('.', ',');
  function petekPanel() {
    panel.innerHTML = `<p class="ks-olcum"></p><div class="ks-sec" role="group" aria-label="Gözün biçimi">${(['ucgen', 'kare', 'altigen'] as Bicim[]).map((b) => `<button type="button" data-b="${b}" aria-pressed="${b === bicim}">${{ ucgen: 'Üçgen', kare: 'Kare', altigen: 'Altıgen' }[b]}</button>`).join('')}<button type="button" data-hepsi>Gerisini arı örsün</button></div>`;
    panel.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((d) => d.addEventListener('click', () => { bicim = d.dataset.b as Bicim; gerisi = false; petekPanel(); iste(); })); panel.querySelector('[data-hepsi]')!.addEventListener('click', () => { gerisi = true; iste(); }); olcumYaz();
  }
  function olcumYaz() {
    const p = panel.querySelector('.ks-olcum'); if (!p) return; const n = orulen[bicim].size, B = (['ucgen', 'kare', 'altigen'] as Bicim[]).filter((b) => orulen[b].size === ADET), ad = { ucgen: 'üçgen', kare: 'kare', altigen: 'altıgen' };
    p.textContent = !n ? 'Fareyi peteğin üstünde gezdir.' : n < ADET ? `${n} göz ördün, ${ondalik(duvar(goz[bicim].filter((_, i) => orulen[bicim].has(i))), 0)} birim duvar gitti.` : B.length === 1 ? `Bitti: ${ADET} göz, ${ondalik(uz[bicim], 0)} birim duvar. Başka biçimle de ör, karşılaştır.` : `${ADET} göz için ` + B.map((b) => `${ad[b]} ${ondalik(uz[b], 0)}`).join(', ') + ' birim duvar.' + (B.length === 3 ? ' En az balmumu altıgende gidiyor.' : '');
  }
  const or = (i: number) => { if (i < 0 || orulen[bicim].has(i)) return; orulen[bicim].set(i, t); olcumYaz(); };
  function cicekPanel() { panel.innerHTML = `<p class="ks-olcum">${gidilen.length ? gidilen.map((i) => CICEK[i].ad).join(' · ') : 'Henüz bir çiçeğe konmadı.'}</p>`; }
  const git = (i: number) => { const p = CY(i); F = [p[0], p[1] - 10 * o.s]; iste(); };
  /** Arı: gövde, kanat, ışık */
  function ariCiz(k: Kalem, x: number, y: number, b: number, yon = 1, parlak = 1) {
    const c = k.c; k.hale(x, y, 90 * b, 0.75 * parlak); c.save(); c.translate(x, y); c.scale(yon * b, b); c.rotate(-0.08); const cirp = Math.sin(t * 46) * 0.5;
    for (const q of [-1, 1]) { c.save(); c.translate(1, -7); c.rotate(-0.55 * q - 0.35 + cirp * 0.4 * q); const p = new Path2D(); p.ellipse(0, -11, 5, 12, 0, 0, 7); k.yol(p, { kal: 1.1, parla: 0, opak: 0.75, dolgu: '#ffe9b622' }); c.restore(); }
    const g = new Path2D(); g.ellipse(-4, 0, 14, 8.4, 0, 0, 7); k.yol(g, { kal: 1.5, dolgu: '#15100a' }); c.save(); c.clip(g); c.fillStyle = k.isik; for (const q of [-13, -6.5, 0]) c.fillRect(q, -10, 3.2, 20); c.restore(); const h = new Path2D(); h.arc(12, -1, 5.4, 0, 7); k.yol(h, { kal: 1.5, dolgu: '#15100a' }); k.nokta(13.6, -2, 1.1); k.yol([[14, -6], [18, -12]], { kal: 1, parla: 0 }); k.yol([[12, -6.4], [14, -13]], { kal: 1, parla: 0 }); c.restore();
  }
  function zemin(k: Kalem, u = 1) { const c = k.c, y = Z(), g = c.createLinearGradient(0, y - 20, 0, o.H); g.addColorStop(0, '#191510'); g.addColorStop(1, '#08080b'); const p: N[] = []; for (let i = 0; i <= 60; i++) p.push([(o.W * i) / 60, y + 34 * o.s * ((i / 30 - 1) ** 2) + 5 * Math.sin(i * 0.7)]); k.yol([...p, [o.W + 9, o.H + 9], [-9, o.H + 9]], { opak: 0, dolgu: null }); c.beginPath(); p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.lineTo(o.W, o.H); c.lineTo(0, o.H); c.fillStyle = g; c.fill(); k.yol(p, { u, kal: 1.4, opak: 0.75 }); }
  function kucukPetek(k: Kalem, [x, y]: N, u: number, b: number) { if (u <= 0) return; k.hale(x, y, 96 * o.s, 0.9 * u); goz.altigen.slice(0, 19).forEach((g, i) => { const w = yumusak(u * 3 - i / 9.5); k.yol(g.map(([a, d]) => [x + a * b, y + d * b] as N), { u: w, kapali: true, kal: 1.2, parla: 4, dolgu: w > 0.98 ? '#5a3a0ccc' : null }); }); }
  function evler(k: Kalem, u: number) {
    const s = o.s, y = Z(), E = EV(), W = o.W;
    // Dağlar
    const d = (n: N[], q: number, ic = '#0d0b0a') => k.yol(n, { u: yumusak(u * 1.8 - q), dolgu: ic, kal: 1.5 }); const X = W * 0.2;
    d([[X - 250 * s, y + 14 * s], [X - 150 * s, y - 120 * s], [X - 112 * s, y - 84 * s], [X - 20 * s, y - 250 * s], [X + 46 * s, y - 150 * s], [X + 74 * s, y - 176 * s], [X + 200 * s, y + 8 * s]], 0); for (const [a, b, e, f] of [[-20, -250, -46, -150], [-46, -150, -20, -96], [-20, -250, 12, -168], [-150, -120, -160, -64], [74, -176, 84, -96]]) k.yol([[X + a * s, y + b * s], [X + e * s, y + f * s]], { u: yumusak(u * 2 - 0.9), kal: 0.9, opak: 0.5, parla: 0 });
    { const p = new Path2D(); p.ellipse(E.dag[0], E.dag[1], 46 * s, 34 * s, 0, 0, 7); k.yol(p, { u: yumusak(u * 2 - 0.8), dolgu: '#000', kal: 1.2, opak: 0.9 }); }
    // Ağaç
    const A = W * 0.5, g: N[] = egri([[A - 34 * s, y + 4], [A - 18 * s, y - 60 * s], [A - 20 * s, y - 150 * s], [A - 60 * s, y - 210 * s]]), h: N[] = egri([[A + 30 * s, y + 4], [A + 18 * s, y - 60 * s], [A + 30 * s, y - 140 * s], [A + 104 * s, y - 214 * s]]); k.yol([...g, ...[...h].reverse()], { opak: Math.min(1, u * 2), dolgu: '#0d0b0a', kal: 0.01, parla: 0 }); k.yol(g, { u: yumusak(u * 1.8 - 0.2) }); k.yol(h, { u: yumusak(u * 1.8 - 0.2) });
    const r = tohum(11); for (let i = 0; i < 64; i++) { const f = r() * 6.283, q = Math.sqrt(r()), a = A + 16 * s + Math.cos(f) * q * 178 * s, b = y - 262 * s + Math.sin(f) * q * 86 * s, e = r() * 6.28 + 0.05 * Math.sin(t * 0.8 + i), l = (9 + 7 * r()) * s, p = new Path2D(); p.moveTo(a, b); p.quadraticCurveTo(a + Math.cos(e + 0.6) * l, b + Math.sin(e + 0.6) * l, a + Math.cos(e) * l * 1.9, b + Math.sin(e) * l * 1.9); p.quadraticCurveTo(a + Math.cos(e - 0.6) * l, b + Math.sin(e - 0.6) * l, a, b); k.yol(p, { u: yumusak(u * 2.4 - 0.8 - i / 90), kal: 1, parla: 3, opak: 0.8, dolgu: '#0d0b0a' }); }
    { const p = new Path2D(); p.ellipse(E.agac[0], E.agac[1] + 8 * s, 34 * s, 44 * s, 0, 0, 7); k.yol(p, { u: yumusak(u * 2 - 0.8), dolgu: '#000', kal: 1.2, opak: 0.9 }); }
    // Çardak: insanın kurduğu
    const C = W * 0.81, L = 128 * s, yk = y - 206 * s; for (const q of [-1, -0.34, 0.34, 1]) k.yol([[C + q * L, y + 12 * s], [C + q * L, yk]], { u: yumusak(u * 2 - 0.5), kal: 2 }); k.yol([[C - L - 24 * s, yk], [C + L + 24 * s, yk]], { u: yumusak(u * 2 - 0.8), kal: 2 }); k.yol([[C - L - 14 * s, yk - 15 * s], [C + L + 34 * s, yk - 15 * s]], { u: yumusak(u * 2 - 0.9), kal: 1.4 }); for (let i = -5; i <= 5; i++) k.yol([[C + (i * L) / 5 - 6 * s, yk + 6 * s], [C + (i * L) / 5 + 10 * s, yk - 22 * s]], { u: yumusak(u * 2 - 1), kal: 1.2, parla: 0 });
    k.yol(egri([[C - L, y + 6], [C - L - 13 * s, y - 70 * s], [C - L + 10 * s, y - 130 * s], [C - L - 8 * s, yk - 8 * s], [C - 60 * s, yk - 27 * s], [C + 8 * s, yk - 12 * s], [C + 74 * s, yk - 30 * s]]), { u: yumusak(u * 1.6 - 0.6), kal: 1.2, opak: 0.85 });
    for (const [id, p] of Object.entries(E)) if (ev[id] >= 0) kucukPetek(k, p, Math.min(1, (t - ev[id]) / 2.2), (id === 'dag' ? 14 : 12) * s); else if (u > 0.9 && durak === 'evler') { const q = (t * 0.55 + p[0] / o.W) % 1, h = new Path2D(); h.arc(p[0], p[1], (12 + 46 * q) * s, 0, 7); k.yol(h, { kal: 1.6, opak: 0.9 * (1 - q), parla: 6 }); k.nokta(p[0], p[1], 4 * s); }
  }
  function cicek(k: Kalem, i: number, u: number, acik: boolean) {
    const [x, y] = CY(i), s = o.s, z = Z() + 20 * s, sal = Math.sin(t * 0.9 + i) * 5 * s, renk = acik ? CICEK[i].renk : k.renk; k.yol(egri([[x, z], [x - 9 * s, (y + z) / 2], [x + sal, y]]), { u: yumusak(u * 1.8), kal: 1.4 }); const m = (y + z) / 2 + 22 * s; for (const q of [-1, 1]) { const p = new Path2D(); p.moveTo(x - 6 * s, m); p.quadraticCurveTo(x + q * 30 * s, m - 34 * s, x + q * 54 * s, m - 14 * s); p.quadraticCurveTo(x + q * 26 * s, m + 8 * s, x - 6 * s, m); k.yol(p, { u: yumusak(u * 2 - 0.9), kal: 1.1, opak: 0.8, dolgu: '#0d0b0a' }); }
    const w = yumusak(u * 2 - 1), n = 5 + (i % 4), r = (acik ? 38 : 30) * s; if (acik) k.hale(x + sal, y, 110 * s, 0.8, renk); for (let j = 0; j < n; j++) { const f = (j / n) * 6.283 + i, p = new Path2D(), a = x + sal, e = f + 3.1416 / n, g = f - 3.1416 / n; p.moveTo(a, y); p.bezierCurveTo(a + Math.cos(g) * r * 0.9, y + Math.sin(g) * r * 0.9, a + Math.cos(f - 0.2) * r * 1.5, y + Math.sin(f - 0.2) * r * 1.5, a + Math.cos(f) * r * 1.42, y + Math.sin(f) * r * 1.42); p.bezierCurveTo(a + Math.cos(f + 0.2) * r * 1.5, y + Math.sin(f + 0.2) * r * 1.5, a + Math.cos(e) * r * 0.9, y + Math.sin(e) * r * 0.9, a, y); k.yol(p, { u: w, kal: 1.3, renk, parla: 6, dolgu: acik ? renk + '3a' : '#0d0b0a' }); } k.nokta(x + sal, y, 7 * s * w, k.isik);
    k.c.save(); k.c.globalAlpha *= w * (acik ? 1 : 0.7); k.c.fillStyle = acik ? k.isik : k.renk; k.c.font = `500 ${Math.max(14, 16 * s)}px 'Inter Variable', sans-serif`; k.c.textAlign = 'center'; k.c.fillText(CICEK[i].ad, x, z + 40 * s); k.c.restore();
  }
  return {
    durakta(id) { durak = id; yas = 0; F = null; hedefEv = null; gerisi = false; if (id === 'petek') petekPanel(); else if (id === 'yollar') cicekPanel(); else panel.innerHTML = ''; if (id === 'seslenis') { hed.x = 0.5; hed.y = 0.6; } if (id === 'evler') { hed.x = 0.36; hed.y = 0.5; } if (id === 'yollar') { hed.x = 0.5; hed.y = 0.52; } if (id === 'son') { hed.x = 0.5; hed.y = 0.6; } },
    sec(id) { if (durak !== 'evler') return; hedefEv = id; F = EV()[id]; iste(); },
    fare(x, y) { if (hedefEv && ev[hedefEv] < 0) return; if (gerisi) return; if (y > o.ust - 40) F = [x, Math.min(y, o.H - 70)]; },
    kuruldu: (id) => ev[id] >= 0,
    tamam() { return durak === 'evler' ? Object.values(ev).every((e) => e >= 0) : durak === 'petek' ? orulen[bicim].size === ADET : durak === 'yollar' ? gidilen.length > 0 : durak !== 'kapi' && durak !== 'son' && yas > 6; },
    tikla(x, y) { if (durak === 'evler') { const e = Object.entries(EV()).find(([, p]) => Math.hypot(p[0] - x, p[1] - y) < 130 * o.s); if (e) { this.sec!(e[0]); return e[0]; } } if (durak === 'yollar') { const i = CICEK.findIndex((_, j) => Math.hypot(CY(j)[0] - x, CY(j)[1] - y) < 70 * o.s || (Math.abs(CY(j)[0] - x) < 60 * o.s && y > CY(j)[1])); if (i >= 0) git(i); } return null; },
    ustunde(x, y) { return (durak === 'evler' && Object.values(EV()).some((p) => Math.hypot(p[0] - x, p[1] - y) < 130 * o.s)) || (durak === 'yollar' && CICEK.some((_, j) => Math.hypot(CY(j)[0] - x, CY(j)[1] - y) < 70 * o.s)); },
    hepsi() { if (gerisi && durak === 'petek') { goz[bicim].forEach((_, i) => orulen[bicim].set(i, -9)); gerisi = false; olcumYaz(); } },
    ciz(k, ol, dt, gir) {
      o = ol; t += dt; yas += dt; const c = k.c, { W, H, s } = o, u = Math.min(1, yas / 2.6);
      // Arı farenin (ya da seçilen yerin) peşinden süzülür; vardığı yerde işini yapar
      if (F) { hed.x = F[0] / W; hed.y = F[1] / H; }
      { const a = 1 - Math.exp(-dt * (durak === 'petek' ? 9 : 4.2)), dx = hed.x - ari.x; if (Math.abs(dx) > 0.004) ari.yon = Math.sign(dx); ari.x += dx * a; ari.y += (hed.y - ari.y) * a; }
      const bx = ari.x * W, by = ari.y * H;
      if (durak === 'evler') for (const [id, p] of Object.entries(EV())) { yakin[id] = Math.hypot(p[0] - bx, p[1] - by) < 74 * s ? (yakin[id] ?? 0) + dt : 0; if (yakin[id] > 0.25 && ev[id] < 0) { ev[id] = t; if (hedefEv === id) hedefEv = null; } }
      if (durak === 'yollar') { const q = iz[iz.length - 1]; if (F && (!q || Math.hypot((q[0] - ari.x) * W, (q[1] - ari.y) * H) > 10 * s)) { iz.push([ari.x, ari.y]); if (iz.length > 260) iz.shift(); } CICEK.forEach((_, i) => { const p = CY(i); if (!gidilen.includes(i) && F && Math.hypot(p[0] - bx, p[1] - by) < 52 * s) { gidilen.push(i); cicekPanel(); } }); }
      if (durak === 'petek') { const b = PB(), m = PM(); if (F && !gerisi) { const f = F; M[bicim].forEach((q, i) => { if (Math.hypot(m[0] + q[0] * b - f[0], m[1] + q[1] * b - f[1]) < 0.72 * b) or(i); }); } if (gerisi) { const i = goz[bicim].findIndex((_, j) => !orulen[bicim].has(j)); if (i < 0) gerisi = false; else { or(i); const q = M[bicim][i]; F = [m[0] + q[0] * b, m[1] + q[1] * b]; } } }
      const ax = ari.x * W + Math.sin(t * 1.7) * 9 * s, ay = ari.y * H + Math.sin(t * 2.6) * 7 * s;
      if (durak === 'kapi') { k.hale(W / 2, H * 0.62, 260 * s, 0.35); ariCiz(k, W / 2 + Math.sin(t * 1.3) * 26 * s, H * 0.62 + Math.sin(t * 2.1) * 12 * s, 1.15 * s, Math.cos(t * 1.3) > 0 ? 1 : -1, 0.6); return; }
      k.hale(W / 2, Z(), 620 * s, 0.34 * gir);
      if (durak === 'seslenis') { zemin(k, u); ariCiz(k, ax, ay, 3.1 * s, ari.yon, yumusak(yas / 2.4) * 1.3); }
      if (durak === 'evler') { zemin(k); evler(k, u); ariCiz(k, ax, ay - 10 * s, 1.35 * s, ari.yon); }
      if (durak === 'petek') {
        const b = PB(), [x, y] = PM(), g = goz[bicim], O = orulen[bicim]; k.hale(x, y, 480 * s, 0.35 + (0.4 * O.size) / ADET);
        c.save(); c.setLineDash([3 * s, 7 * s]); c.strokeStyle = k.renk; c.globalAlpha = 0.5 * Math.min(1, yas); c.lineWidth = 1; g.forEach((q, i) => { if (O.has(i)) return; c.beginPath(); q.forEach(([a, d], e) => (e ? c.lineTo(x + a * b, y + d * b) : c.moveTo(x + a * b, y + d * b))); c.closePath(); c.stroke(); }); c.restore();
        O.forEach((e, i) => { const w = yumusak((t - e) / 0.45); k.yol(g[i].map(([a, d]) => [x + a * b, y + d * b] as N), { u: w, kapali: true, kal: 2.2, parla: 7, dolgu: w > 0.99 ? '#7a4d1166' : null }); }); ariCiz(k, bx, by - 16 * s, 1.15 * s, ari.yon);
      }
      if (durak === 'yollar') { zemin(k); if (iz.length > 1) { const p = iz.map(([a, d]) => [a * W, d * H] as N); c.save(); c.setLineDash([3 * s, 9 * s]); c.strokeStyle = k.isik; c.globalAlpha = 0.7; c.lineWidth = 1.6 * s; c.lineCap = 'round'; c.beginPath(); p.forEach(([a, d], i) => (i && Math.hypot(a - p[i - 1][0], d - p[i - 1][1]) < 160 * s ? c.lineTo(a, d) : c.moveTo(a, d))); c.stroke(); c.restore(); } CICEK.forEach((_, i) => cicek(k, i, Math.min(1, Math.max(0, yas / 2 - i * 0.09)), gidilen.includes(i))); ariCiz(k, ax, ay - 14 * s, 1.35 * s, ari.yon); }
      if (durak === 'renkler') {
        zemin(k); const z = Z() + 8 * s, sira = gidilen.length ? gidilen : [0, 1, 2, 3, 4, 5], kar = karistir(sira.map((i) => CICEK[i].renk)), kv = (x: number, g: number, h: number, renk: string, ad: string, d: number, v: number) => { const y = z - h, w = yumusak(yas / 1.6 - d), p = new Path2D(); p.roundRect(x - g / 2, y, g, h, 13 * s); if (v > 0) k.hale(x, y + h * 0.6, g * 1.5, 0.75 * w * v, renk); k.yol(p, { u: w, kal: 1.8, dolgu: '#0c0a08' }); if (v > 0) { c.save(); c.clip(p); const dl = h * 0.86 * yumusak(yas / 2.4 - d - 0.35), gr = c.createLinearGradient(x - g / 2, 0, x + g / 2, 0); gr.addColorStop(0, renk + 'b0'); gr.addColorStop(0.35, renk); gr.addColorStop(1, renk + '90'); c.fillStyle = gr; c.fillRect(x - g / 2, z - dl, g, dl); c.fillStyle = '#ffffff30'; c.fillRect(x - g * 0.36, y + 10 * s, 5 * s, h - 22 * s); c.restore(); } const kp = new Path2D(); kp.roundRect(x - g * 0.4, y - 15 * s, g * 0.8, 15 * s, 4 * s); k.yol(kp, { u: w, kal: 1.6, dolgu: '#1b140a' }); c.save(); c.globalAlpha *= w; c.fillStyle = k.renk; c.font = `500 ${Math.max(14, 16 * s)}px 'Inter Variable', sans-serif`; c.textAlign = 'center'; c.fillText(ad, x, z + 44 * s); c.restore(); };
        const n = sira.length, ar = Math.min(150 * s, (W * 0.54) / n); sira.forEach((i, j) => kv(W * 0.36 + (j - (n - 1) / 2) * ar, ar * 0.7, 156 * s, CICEK[i].renk, CICEK[i].ad, j * 0.14, 1)); kv(W * 0.8, 200 * s, 262 * s, kar, gidilen.length ? 'Senin balın' : 'Hepsi karışınca', 0.7, 1); ariCiz(k, W * 0.8 + Math.sin(t * 1.1) * 60 * s, z - 330 * s + Math.sin(t * 2) * 10 * s, 1.35 * s, Math.cos(t * 1.1) > 0 ? 1 : -1);
      }
      if (durak === 'son') { const r = tohum(5), b = 66 * s; goz.altigen.forEach((q, i) => { const n = q.map(([a, d]) => [W / 2 + a * b, o.ust + (H - 90 * s - o.ust) / 2 + d * b] as N), yak = Math.max(0, 1 - i / 54), w = yumusak(yas / 3 - i / 70); k.yol(n, { kapali: true, u: w, kal: 0.8, parla: 0, opak: 0.34 * yak }); for (const [a, d] of n) k.nokta(a, d, (0.9 + 1.5 * r()) * s, k.isik, w * yak * (0.45 + 0.4 * Math.sin(t * 1.4 + a))); }); ariCiz(k, W / 2 + Math.sin(t * 0.9) * 40 * s, o.ust + (H - 90 * s - o.ust) / 2 + Math.sin(t * 1.9) * 14 * s, 1.3 * s, Math.cos(t * 0.9) > 0 ? 1 : -1); }
    },
  };
}
