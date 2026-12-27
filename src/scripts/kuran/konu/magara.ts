// MAĞARA (Kehf 25-26): konu sahnesinin çizimi. Kimse çizilmiyor; yalnız mağaranın ağzı, dışarıdaki gök ve duvardaki yıl çentikleri.
import { egri, tohum, yumusak, type Kalem, type N } from './kalem.ts';
import type { KonuCizimi, Olcu } from './sahne.ts';
import { AY, ayYili, fark, turSonu } from './takvim.ts';
const SON = 300, GUMUS = '#c9d6e8', YAZI = "'Inter Variable', sans-serif";
export function magaraKur(kok: HTMLElement, iste: () => void): KonuCizimi {
  let durak = 'kapi', yas = 0, t = 0, T = 0, hT = 0, akit = false, gun = 0.3, hGun = 0.3, sonX: number | null = null, dokundu = false, enT = 0, son = '', o: Olcu = { W: 1440, H: 900, s: 1, ust: 330 };
  const panel = kok.querySelector<HTMLElement>('[data-ks-panel]')!, zamanli = () => durak === 'ucyuz' || durak === 'dokuz';
  const r0 = tohum(31), KENAR = Array.from({ length: 46 }, () => r0()), YIL = (() => { const q = tohum(9); return Array.from({ length: 130 }, () => [q(), q(), 0.5 + q() * 1.2, q() * 6.28]); })(), EG = (() => { const q = tohum(5); return Array.from({ length: 320 }, () => q() - 0.5); })();
  const tam = (x: number) => Math.floor(x + 1e-6), ond = (x: number) => x.toFixed(1).replace('.', ',');
  function panelKur() {
    son = ''; panel.innerHTML = zamanli() ? '<p class="ks-olcum"></p><div class="ks-sec"><button type="button" data-ak>Zamanı akıt</button><button type="button" data-bas>Başa al</button></div>' : '';
    panel.querySelector('[data-ak]')?.addEventListener('click', () => { if (hT >= SON) T = hT = 0; akit = true; dokundu = true; iste(); }); panel.querySelector('[data-bas]')?.addEventListener('click', () => { akit = false; T = hT = 0; iste(); });
  }
  function olcum() {
    const p = panel.querySelector('.ks-olcum'); if (!p) return; const g = tam(T), a = tam(ayYili(T)), f = tam(fark(T));
    const y = durak === 'ucyuz' ? (T < 0.5 ? 'Fareyi soldan sağa götür, yıllar geçsin.' : `Güneşe göre ${g} yıl, Ay'a göre ${a} yıl. ${a - g > 0 ? `Ay takvimi ${a - g} yıl önde.` : 'İki takvim henüz aynı yılda.'}`) : T < 0.5 ? 'Fareyi soldan sağa götür, ay yılının ilk günü mevsimlerde dolaşsın.' : `${g} güneş yılı. Ay yılının ilk günü mevsimleri ${f ? `${f} kez dolaştı` : 'daha bir kez dolaşmadı'}${f < 9 ? `, sıradaki tur ${ond(turSonu(f + 1))}. yılda bitiyor.` : '.'}`;
    if (y !== son) p.textContent = son = y;
  }
  /** Mağaranın ağzı: düzensiz bir kemer */
  function agiz(o: Olcu, kx = 1): { n: N[]; ham: N[]; x: number; y: number; rx: number; ry: number } { const alt = o.H - 128 * o.s - 14, ust = o.ust + 14, ry = (alt - ust) / 2, y = (alt + ust) / 2, rx = Math.min(o.W * 0.17, ry * 1.15) * kx, n: N[] = []; for (let i = 0; i < 46; i++) { const a = (i / 46) * 2 * Math.PI, k = 0.95 + 0.09 * KENAR[i], c = Math.cos(a), s = Math.sin(a); n.push([o.W / 2 + c * rx * k * (s > 0 ? 1.08 : 1), y + (s > 0 ? Math.min(s, 0.84) : s) * ry * k]); } return { n: egri([...n, n[0]], 6), ham: n, x: o.W / 2, y, rx, ry }; }
  function dis(k: Kalem, o: Olcu, m: ReturnType<typeof agiz>, gunduz: number, u: number, gok: (() => void) | null) {
    const c = k.c, p = new Path2D(); m.n.forEach(([a, b], i) => (i ? p.lineTo(a, b) : p.moveTo(a, b))); p.closePath(); c.save(); c.clip(p); c.globalAlpha *= Math.min(1, u * 1.5);
    const g = c.createLinearGradient(0, m.y - m.ry, 0, m.y + m.ry), kar = (a: number[], b: number[]) => `rgb(${a.map((q, i) => Math.round(q + (b[i] - q) * gunduz)).join(',')})`; g.addColorStop(0, kar([9, 12, 28], [96, 124, 150])); g.addColorStop(0.75, kar([26, 24, 44], [226, 178, 110])); g.addColorStop(1, kar([14, 12, 20], [120, 84, 50])); c.fillStyle = g; c.fillRect(m.x - m.rx * 1.3, m.y - m.ry * 1.2, m.rx * 2.6, m.ry * 2.4);
    for (const [a, b, q, f] of YIL) k.nokta(m.x + (a * 2 - 1) * m.rx * 1.1, m.y - m.ry + b * m.ry * 1.4, q * o.s, '#fff3d6', (1 - gunduz) * (0.55 + 0.35 * Math.sin(t * 1.3 + f))); gok?.();
    const te: N[] = []; for (let i = 0; i <= 24; i++) te.push([m.x - m.rx * 1.2 + (i / 24) * m.rx * 2.4, m.y + m.ry * (0.52 - 0.12 * Math.sin(i * 0.55 + 0.6) - 0.05 * Math.sin(i * 1.7))]); c.beginPath(); te.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.lineTo(m.x + m.rx * 1.3, m.y + m.ry * 1.2); c.lineTo(m.x - m.rx * 1.3, m.y + m.ry * 1.2); c.closePath(); c.fillStyle = kar([10, 9, 14], [58, 40, 26]); c.fill(); k.yol(te, { kal: 1.1, opak: 0.6, parla: 4 }); c.restore();
    k.yol(m.n, { kapali: true, u, kal: 1.8 });
    // Kaya çatlakları
    for (let i = 0; i < 46; i += 4) { const [a, b] = m.ham[i], f = (i / 46) * 2 * Math.PI, L = (26 + 60 * KENAR[(i * 7) % 46]) * o.s, d = 0.5 * (KENAR[(i * 3) % 46] - 0.5); k.yol([[a + Math.cos(f) * 9, b + Math.sin(f) * 7], [a + Math.cos(f + d) * L * 0.6, b + Math.sin(f + d) * L * 0.5], [a + Math.cos(f - d) * L, b + Math.sin(f - d) * L * 0.8]], { u: yumusak(u * 2 - 0.8), kal: 0.9, opak: 0.4, parla: 0 }); }
  }
  const cisim = (k: Kalem, x: number, y: number, r: number, ay: boolean, evre = 0.5) => { const c = k.c; k.hale(x, y, r * (ay ? 4.5 : 7), ay ? 0.6 : 1.1, ay ? GUMUS : k.isik); if (!ay) { k.nokta(x, y, r, '#fff2cf'); return; } k.nokta(x, y, r, '#2b3040'); const q = Math.cos(evre * 2 * Math.PI); c.save(); c.translate(x, y); if (evre > 0.5) c.scale(-1, 1); c.fillStyle = '#eef3fb'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(q) * r, r, 0, Math.PI / 2, -Math.PI / 2, q > 0); c.fill(); c.restore(); };
  const yazi = (k: Kalem, s: string, x: number, y: number, px: number, renk: string, a = 1, kalin = 500) => { const c = k.c; c.save(); c.globalAlpha *= a; c.font = `${kalin} ${px}px ${YAZI}`; c.textAlign = 'center'; c.fillStyle = renk; c.fillText(s, x, y); c.restore(); };
  /** Duvardaki çentikler: beşli demetler. ek: dokuz fazla yıl parlak */
  function centik(k: Kalem, o: Olcu, x0: number, x1: number, y0: number, y1: number, adet: number, renk: string, ekBas: number, a: number) {
    const c = k.c, S = 9, R = 7, dx = (x1 - x0) / S, dy = (y1 - y0) / R, h = dy * 0.58, g = dx * 0.17; c.save(); c.lineCap = 'round';
    for (let i = 0; i < Math.ceil(adet - 1e-6); i++) { const d = Math.floor(i / 5), j = i % 5, X = x0 + (d % S) * dx + dx * 0.14, Y = y0 + Math.floor(d / S) * dy + dy * 0.2, e = EG[i], u = Math.min(1, adet - i), ek = i >= ekBas; const [ax, ay, bx, by] = j < 4 ? [X + j * g + e * 2, Y + e * 4, X + j * g - e * 3, Y + h + e * 5] : [X - g * 0.7, Y + h * 0.8, X + g * 3.8, Y + h * 0.22]; c.globalAlpha = a * (ek ? 1 : 0.8); c.strokeStyle = renk; c.lineWidth = (ek ? 2.6 : 1.7) * o.s; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + (bx - ax) * u, ay + (by - ay) * u); c.stroke(); if (ek) { c.globalAlpha = a * 0.3; c.lineWidth = 8 * o.s; c.stroke(); } }
    c.restore();
  }
  function duvarlar(k: Kalem, o: Olcu, a: number) {
    const { W, H, s } = o, y0 = o.ust + 34 * s, y1 = H - 150 * s, g = tam(T), ay = ayYili(T); 
    yazi(k, `Güneş yılı ${g}`, W * 0.175, y0 - 8 * s, Math.max(16, 20 * s), k.isik, a, 600); yazi(k, `Ay yılı ${tam(ay)}`, W * 0.825, y0 - 8 * s, Math.max(16, 20 * s), GUMUS, a, 600);
    centik(k, o, W * 0.045, W * 0.305, y0 + 8 * s, y1, T, k.renk, 1e9, a); centik(k, o, W * 0.695, W * 0.955, y0 + 8 * s, y1, ay, GUMUS, T >= SON - 0.01 ? 300 : 1e9, a);
  }
  return {
    durakta(id) { durak = id; yas = 0; akit = false; sonX = null; dokundu = false; enT = 0; if (zamanli()) T = hT = 0; panelKur(); olcum(); },
    fare(x, y) { if (y < o.ust - 30 || y > o.H - 100 * o.s) { sonX = null; return; } if (durak === 'kaldilar') { if (sonX !== null) { hGun += Math.abs(x - sonX) / 520; dokundu = true; } sonX = x; } else if (zamanli() && !akit) { const v = Math.max(0, Math.min(1, (x / o.W - 0.06) / 0.88)) * SON; if (!dokundu && yas < 0.8) return; hT = v; dokundu = true; } },
    tamam: () => (zamanli() ? enT >= SON - 1 : durak === 'kaldilar' ? hGun > 3.3 : durak === 'bilir' && yas > 6),
    hepsi() { if (akit) { T = hT = SON; akit = false; } olcum(); },
    ciz(k, ol, dt, gir) {
      o = ol; t += dt; yas += dt; const c = k.c, { W, H, s } = o, u = Math.min(1, yas / 2.4);
      if (akit) { hT = Math.min(SON, hT + dt * 26); if (hT >= SON) akit = false; } T += (hT - T) * (1 - Math.exp(-dt * 7)); if (Math.abs(hT - T) < 0.02) T = hT; enT = Math.max(enT, T); if (durak === 'kaldilar') { hGun += dt * 0.03; gun += (hGun - gun) * (1 - Math.exp(-dt * 5)); } olcum();
      if (durak === 'kapi') { const x = W / 2, y = H * 0.6; k.hale(x, y, 300 * s, 0.4); const m = agiz({ ...o, ust: H * 0.46 }, 0.8); dis(k, o, m, 0.12, Math.min(1, yas / 3), () => cisim(k, m.x + m.rx * 0.3, m.y - m.ry * 0.3, 11 * s, true, 0.12)); return; }
      if (durak === 'kaldilar') {
        const m = agiz(o, 1.5), f = gun % 1, h = Math.sin(2 * Math.PI * (f - 0.25)), gd = yumusak(h * 1.6 + 0.35); const yol = (q: number): N => { const a = 2 * Math.PI * (q - 0.25); return [m.x - Math.cos(a) * m.rx * 0.95, m.y + m.ry * 0.42 - Math.sin(a) * m.ry * 1.12]; };
        dis(k, o, m, gd, u, () => { const g = yol(f), ev = (gun / AY * 3) % 1, a = yol((f - ev + 1) % 1); cisim(k, a[0], a[1], 15 * s, true, ev); cisim(k, g[0], g[1], 17 * s, false); });
        // İçeri düşen ışık: güneşin karşı yanına uzar
        if (h > 0) { const g = yol(f), dx = (m.x - g[0]) * 0.9, y = m.y + m.ry * 0.84, gr = c.createLinearGradient(0, y, 0, H); gr.addColorStop(0, `rgba(255,205,130,${0.34 * h * u * gir})`); gr.addColorStop(1, 'rgba(255,205,130,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(m.x - m.rx * 0.6, y); c.lineTo(m.x + m.rx * 0.6, y); c.lineTo(m.x + m.rx * 1.05 + dx, H); c.lineTo(m.x - m.rx * 1.05 + dx, H); c.closePath(); c.fill(); }
        return;
      }
      if (durak === 'ucyuz') { const m = agiz(o), a = Math.min(1, yas / 1.4), y = (T * 1) % 1; dis(k, o, m, 0.25, u, () => { const p = -Math.PI + 2 * Math.PI * y; cisim(k, m.x + Math.sin(p) * m.rx * 0.55, m.y - m.ry * 0.12 - Math.cos(p) * m.ry * 0.42, 14 * s, false); const q = -Math.PI + 2 * Math.PI * (ayYili(T) % 1); cisim(k, m.x + Math.sin(q) * m.rx * 0.32, m.y - m.ry * 0.12 - Math.cos(q) * m.ry * 0.24, 11 * s, true, (ayYili(T) * 12) % 1); }); duvarlar(k, o, a); return; }
      if (durak === 'dokuz') {
        const x = W / 2, a1 = H - 142 * s, a0 = o.ust + 26 * s, y = (a0 + a1) / 2, R = (a1 - a0) / 2 - 18 * s, a = Math.min(1, yas / 1.4), ic = R * 0.3, yc = (q: number) => R - ((R - ic) * q) / fark(SON), nk = (T2: number): N => { const f = fark(T2), w = -Math.PI / 2 - f * 2 * Math.PI, r = yc(f); return [x + Math.cos(w) * r, y + Math.sin(w) * r]; };
        k.hale(x, y, R * 1.7, 0.3 * a); const D = new Path2D(); D.arc(x, y, R + 9 * s, 0, 7); k.yol(D, { kal: 1.3, opak: a }); for (let i = 0; i < 12; i++) { const w = (i / 12) * 2 * Math.PI - Math.PI / 2, b = i % 3 ? 7 : 15; k.yol([[x + Math.cos(w) * (R + 9 * s), y + Math.sin(w) * (R + 9 * s)], [x + Math.cos(w) * (R + (9 + b) * s), y + Math.sin(w) * (R + (9 + b) * s)]], { kal: 1.2, opak: 0.8 * a, parla: 0 }); }
        const px = Math.max(16, 19 * s); for (const [ad, i] of [['kış', 0.5], ['ilkbahar', 1.5], ['yaz', 2.5], ['sonbahar', 3.5]] as const) { const w = (i / 4) * 2 * Math.PI - Math.PI / 2, r = R + 46 * s; c.save(); c.textBaseline = 'middle'; yazi(k, ad, x + Math.cos(w) * (r + (ad.length > 3 ? 26 : 6) * s), y + Math.sin(w) * r, px, '#f0e2bf', a); c.restore(); }
        const n: N[] = []; const ad = Math.max(2, Math.ceil(T * 2.4)); for (let i = 0; i <= ad; i++) n.push(nk((T * i) / ad)); k.yol(n, { kal: 2.1 * s, renk: GUMUS, parla: 7, opak: a }); for (let i = 1; i <= tam(fark(T)); i++) { const p = nk(turSonu(i)); k.hale(p[0], p[1], 26 * s, 0.8); k.nokta(p[0], p[1], 5 * s, k.isik); }
        const p = nk(T); cisim(k, p[0], p[1], 11 * s, true, 0.09); yazi(k, String(tam(fark(T))), x, y + 15 * s, Math.max(34, 44 * s), k.isik, a, 600);
        const sol = W * 0.15, sag = W * 0.85; yazi(k, 'Güneş yılı', sol, y - 16 * s, px, k.renk, a); yazi(k, String(tam(T)), sol, y + 34 * s, 46 * s, k.isik, a, 600); yazi(k, 'Ay yılı', sag, y - 16 * s, px, GUMUS, a); yazi(k, String(tam(ayYili(T))), sag, y + 34 * s, 46 * s, '#eef3fb', a, 600); return;
      }
      // Son iki durak: çentikler silinir, ağızda yalnız gök kalır
      const gen = durak === 'son' ? 1.5 + 1.2 * yumusak(yas / 6) : 1.5 * yumusak(0.67 + yas / 9), m = agiz(o, gen); if (durak === 'bilir') { T = hT = SON; duvarlar(k, o, 1 - yumusak((yas - 0.6) / 3.4)); T = hT = 0; }
      dis(k, o, m, 0, durak === 'son' ? 1 : Math.min(1, 0.4 + u), null); k.hale(m.x, m.y - m.ry * 0.2, m.rx * 1.4, 0.18 + 0.05 * Math.sin(t));
    },
  };
}
