// ZAMAN NEDEN YAVAŞLAR: adım adım anlatım. Her adım tuvalde tek bir olay çizer; yazılar bileşende.
// Zincir: ışık saati → giden saat → akan uzay → yerinde durmak = akıntıya karşı yüzmek → git, bekle, dön → ufuk → son görüntü → serbest sahne.
// Yerinde duran saat akan uzaya göre b = sqrt(2/r) hızıyla gidiyor; ışık saati kök(1 − b²) = kök(1 − 2/r) veriyor, yani tam sonuç.
import { donguKur } from '../sim/dongu';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { R0, TAU_SON, TAU_UFUK, T_SON, RA, akis, gorulen, rTau } from './akan-uzay';
import { GUN_M, bekle, isikYeri, kmYaz, sureYaz, yavaslama } from './zaman-hesap';

const SEN = '#8fd0ff', ARK = '#ffc987', ISIK = '#fff4d2', KOR = '#ff8a45', YAZI = '#e9eefb', SOLUK = '#9aa6bf', C = 150;
type X2 = CanvasRenderingContext2D;

export function kur(kok: HTMLElement): boolean {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(s)!, tuval = $<HTMLCanvasElement>('[data-tahta]'), x = tuval.getContext('2d') as X2; if (!x) return false;
  const adimlar = [...kok.querySelectorAll<HTMLElement>('[data-adim]')], N = adimlar.length, ileri = $<HTMLButtonElement>('[data-ileri]'), geri = $<HTMLButtonElement>('[data-geri]'), nok = [...kok.querySelectorAll<HTMLButtonElement>('[data-git]')], serbest = $('[data-serbest]');
  let W = 1, H = 1, sol = 0, ust = 74, n = 0, t = 0, ciz = true;
  // Adımların elle değişen değerleri
  let hiz = 0.6, f1 = 0, f2 = 0, r4 = 7, a1 = 0, a2 = 0, us = 9.7, T7 = 0, dur7 = false, tut = '';
  let iz: [number, number][] = [], gx = 0, sefer: { km: number; f: number; t: number } | null = null; const denemeler: { km: number; f: number }[] = [];

  // ——— Çizim yardımcıları
  const yaz = (s: string, a: number, b: number, o: { r?: string; b?: number; h?: CanvasTextAlign; k?: number } = {}) => { x.font = `${o.k ?? 400} ${o.b ?? 17}px "Inter Variable", system-ui, sans-serif`; x.textAlign = o.h ?? 'left'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(4,6,14,.85)'; x.lineWidth = 5; x.strokeText(s, a, b); x.fillStyle = o.r ?? YAZI; x.fillText(s, a, b); };
  const cizgi = (p: [number, number][], r: string, w = 2) => { x.strokeStyle = r; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  const isik = (a: number, b: number, s = 1, r = ISIK) => { const g = x.createRadialGradient(a, b, 0, a, b, 20 * s); g.addColorStop(0, r); g.addColorStop(0.25, r + 'aa'); g.addColorStop(1, r + '00'); x.fillStyle = g; x.beginPath(); x.arc(a, b, 20 * s, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 4.5 * s, 0, 7); x.fill(); };
  const ok = (a: number, b: number, c: number, r: string, w = 3) => { if (Math.abs(c) < 3) return; const y = Math.sign(c); cizgi([[a, b], [a + c - y * 6, b]], r, w); x.fillStyle = r; x.beginPath(); x.moveTo(a + c, b); x.lineTo(a + c - y * 13, b - 7); x.lineTo(a + c - y * 13, b + 7); x.fill(); };
  const ucgen = (f: number) => { const q = ((f % 2) + 2) % 2; return q < 1 ? q : 2 - q; };
  /** Işık saati: iki ayna. f: kaç tık. Işığın yerini verir */
  const saat = (a: number, b: number, L: number, f: number, r: string) => { const p = 1 - Math.min(1, (f % 1) * 5), alt = Math.floor(f) % 2 === 0; for (const [y, v] of [[b - L / 2, !alt], [b + L / 2, alt]] as const) { cizgi([[a - 34, y], [a + 34, y]], r, 5); if (v && p > 0 && f > 0.05) { x.globalAlpha = p; cizgi([[a - 34, y], [a + 34, y]], '#ffffff', 9); x.globalAlpha = 1; } } return b + L / 2 - ucgen(f) * L; };
  const kisi = (a: number, b: number, r: string, s = 1, sac = 0, yok = false) => { x.save(); x.translate(a, b); x.scale(s, s); x.strokeStyle = x.fillStyle = r; x.lineWidth = 2; if (yok) { x.setLineDash([4, 5]); x.globalAlpha = 0.6; } x.beginPath(); x.arc(0, -34, 11, 0, 7); yok ? x.stroke() : x.fill(); x.beginPath(); x.roundRect(-13, -20, 26, 34, 12); yok ? x.stroke() : x.fill(); if (sac > 0 && !yok) { x.globalAlpha = sac; x.fillStyle = '#f4f4f6'; x.beginPath(); x.arc(0, -36, 12, Math.PI * 0.95, Math.PI * 2.05); x.fill(); } x.restore(); };
  const gemi = (a: number, b: number, L: number, guc: number) => { x.fillStyle = 'rgba(20,34,60,.55)'; x.strokeStyle = SEN; x.lineWidth = 2; x.beginPath(); x.roundRect(a - 52, b - L / 2 - 20, 104, L + 40, 26); x.fill(); x.stroke(); if (guc > 0) { const u = 20 + guc * 60 * (0.9 + 0.1 * Math.sin(t * 40)); const g = x.createLinearGradient(a + 52, 0, a + 52 + u, 0); g.addColorStop(0, '#ffd9a0'); g.addColorStop(1, 'rgba(255,110,40,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(a + 53, b - 15); x.lineTo(a + 53 + u, b); x.lineTo(a + 53, b + 15); x.fill(); } };
  const kadran = (a: number, b: number, R: number, f: number, r: string) => { x.strokeStyle = r; x.lineWidth = 2.2; x.fillStyle = 'rgba(6,10,22,.9)'; x.beginPath(); x.arc(a, b, R, 0, 7); x.fill(); x.stroke(); for (let i = 0; i < 12; i++) { const q = (i * Math.PI) / 6; cizgi([[a + Math.sin(q) * R * 0.84, b - Math.cos(q) * R * 0.84], [a + Math.sin(q) * R * 0.94, b - Math.cos(q) * R * 0.94]], r, 1.6); } const q = f * 2 * Math.PI; cizgi([[a, b], [a + Math.sin(q) * R * 0.72, b - Math.cos(q) * R * 0.72]], r, 3); };

  // Kara delik sahnesi: delik sağda, arkadaş solda. X(r): merkezden uzaklık → ekran
  let hx = 0, cy = 0, olc = 1; const X = (r: number) => hx - r * olc;
  const yerles = (rSol: number) => { cy = ust + (H - ust) * 0.5; hx = sol + (W - sol) * 0.84; olc = (hx - sol - 40) / rSol; };
  const toz = (() => { let q = 5; const rs = () => (q = (q * 16807) % 2147483647) / 2147483647; return Array.from({ length: 1100 }, () => [rs(), rs() * 2 * Math.PI]); })();
  function akinti(T: number, par = 1) {
    const D = 24, Q = D ** 1.5; x.save(); x.beginPath(); x.rect(sol, ust, W - sol, H - ust); x.clip(); x.lineCap = 'round';
    for (const [u, a] of toz) { const q = (((u * Q - T * 2.1213) % Q) + Q) % Q, r = q ** (2 / 3), r2 = (q + 1.6) ** (2 / 3), c = Math.cos(a), s = Math.sin(a), b = akis(Math.max(r, 0.05)); x.globalAlpha = par * Math.min(1, (D - r) / 6) * Math.min(0.95, 0.2 + b * 0.7); x.strokeStyle = b > 1 ? KOR : '#7fa6e6'; x.lineWidth = 1.7; x.beginPath(); x.moveTo(hx + r * c * olc, cy + r * s * olc); x.lineTo(hx + r2 * c * olc, cy + r2 * s * olc); x.stroke(); }
    x.restore(); x.globalAlpha = 1;
  }
  function delik(ad = true, ic = false) { const R = 2 * olc, g = x.createRadialGradient(hx, cy, R * 0.9, hx, cy, R * 1.35); g.addColorStop(0, 'rgba(255,138,69,.5)'); g.addColorStop(1, 'rgba(255,138,69,0)'); x.fillStyle = g; x.beginPath(); x.arc(hx, cy, R * 1.35, 0, 7); x.fill(); x.fillStyle = ic ? 'rgba(0,0,0,.72)' : '#000'; x.strokeStyle = KOR; x.lineWidth = 2.5; x.beginPath(); x.arc(hx, cy, R, 0, 7); x.fill(); x.stroke(); if (ad) yaz('ufuk', hx, cy - R - 14, { r: KOR, h: 'center' }); }
  const ray = (y: number, a: number, b: number, o: number, ad: string) => { cizgi([[a, y], [b, y]], '#ffffff44', 3); const p = a + (b - a) * o; cizgi([[a, y], [p, y]], '#ffffffaa', 3); x.fillStyle = '#fff'; x.beginPath(); x.arc(p, y, 11, 0, 7); x.fill(); yaz(ad, a, y - 22, { b: 16, r: SOLUK }); };
  const rayY = () => H - 62, rayA = () => sol + 40, rayB = () => W - 60;

  const ciziciler: ((dt: number) => void)[] = [
    // 1 · Işık saati
    (dt) => { f1 += dt; const a = sol + (W - sol) / 2, b = ust + (H - ust) * 0.47, L = Math.min(300, (H - ust) * 0.5); const y = saat(a, b, L, f1, YAZI); cizgi([[a, b - L / 2 + 5], [a, b + L / 2 - 5]], '#ffffff22', 2); isik(a, y, 1.5); yaz(`${Math.floor(f1)} tık`, a, b + L / 2 + 58, { b: 30, h: 'center', k: 600 }); yaz('ayna', a + 50, b - L / 2 + 6, { r: SOLUK }); yaz('ayna', a + 50, b + L / 2 + 6, { r: SOLUK }); },
    // 2 · Giden saat
    (dt) => {
      const k = Math.sqrt(1 - hiz * hiz), L = Math.min(150, (H - ust) * 0.2), c = L, y1 = ust + (H - ust) * 0.24, y2 = ust + (H - ust) * 0.62, a = sol + 90, son = W - 70; f1 += dt; f2 += dt * k; gx += hiz * c * dt; if (a + gx > son) { gx = 0; iz = []; }
      const p1 = saat(a, y1, L, f1, YAZI); isik(a, p1); const q = saat(a + gx, y2, L, f2, SEN); iz.push([a + gx, q]); if (iz.length > 1500) iz.shift(); cizgi(iz, 'rgba(255,244,210,.55)', 2.5); isik(a + gx, q);
      yaz('duran saat', a + 60, y1 - L / 2 + 6, { r: SOLUK }); yaz(`${Math.floor(f1)} tık`, a + 60, y1 + 8, { b: 26, k: 600 }); const by = y1 + 8, bx = sol + (W - sol) * 0.5, u = Math.min(150, (W - bx) * 0.28);
      yaz('ışığın bir tıkta gittiği yol', bx, by - 52, { b: 16, r: SOLUK }); cizgi([[bx, by - 28], [bx + u, by - 28]], YAZI, 7); yaz('duran', bx + u + 14, by - 22, { b: 16 }); cizgi([[bx, by + 4], [bx + Math.min(u / k, W - bx - 90), by + 4]], SEN, 7); yaz('giden', bx + Math.min(u / k, W - bx - 90) + 14, by + 10, { b: 16, r: SEN });
      yaz(`${Math.floor(f2)} tık`, a, y2 + L / 2 + 44, { b: 26, k: 600, r: SEN }); yaz(`duran saat 10 kez tıklarken bu ${(10 * k).toFixed(1).replace('.', ',')} kez tıklıyor`, a + 100, y2 + L / 2 + 42, { r: YAZI });
      ray(rayY(), rayA(), rayB(), hiz / 0.98, `saatin hızı, ışık hızının %${Math.round(hiz * 100)} kadarı`); },
    // 3 · Akan uzay
    () => { yerles(14); const T = t * 1.6; akinti(T); delik(); const q = (T * 0.9) % (TAU_SON + 1.5), r = q < TAU_SON ? rTau(q) : 0; if (r > 0.3) { const s = Math.min(1, r / 3); x.save(); x.globalAlpha = Math.min(1, q); kisi(X(r), cy + 8, SEN, s); yaz('kendini bıraktın', X(r), cy - 58, { r: SEN, h: 'center' }); x.restore(); x.globalAlpha = 1; } for (const u of [12, 8, 5, 3.2]) { ok(X(u) - 0, cy + olc * 3.4, akis(u) * olc * 1.6, '#9dbdf5', 4); } yaz('akıntının hızı', X(12), cy + olc * 3.4 + 34, { r: SOLUK }); },
    // 4 · Yerinde durmak = yüzmek
    (dt) => {
      yerles(15.5); const b = akis(r4), k = yavaslama(r4), L = 110, a = X(r4); a1 += dt; a2 += dt * k; akinti(t * 1.6, 0.6); delik(true); const fx = sol + 62;
      gemi(a, cy, L, b); const q = saat(a, cy, L, a2, SEN); for (const p of iz) p[0] += b * C * dt; iz.push([a, q]); iz = iz.filter((p) => p[0] < Math.min(a + 330, hx - 2 * olc)); if (iz.length > 900) iz.shift(); for (let i = 1; i < iz.length; i++) { x.globalAlpha = Math.max(0, 1 - (iz[i][0] - a) / 330) * 0.9; cizgi([iz[i - 1], iz[i]], ISIK, 2.6); } x.globalAlpha = 1; isik(a, q);
      const p = saat(fx, cy, L, a1, ARK); isik(fx, p); yaz('arkadaşın, çok uzakta', fx - 34, cy - L / 2 - 24, { r: ARK }); yaz(`${Math.floor(a1)} tık`, fx - 34, cy + L / 2 + 44, { b: 26, k: 600, r: ARK });
      yaz('sen', a, cy - L / 2 - 34, { r: SEN, h: 'center', k: 600 }); yaz(`${Math.floor(a2)} tık`, a, cy + L / 2 + 54, { b: 26, k: 600, r: SEN, h: 'center' });
      const yy = ust + 60, xx = sol + 28; yaz(`Akıntı ışık hızının %${Math.round(b * 100)} kadarı.`, xx, yy, { b: 20 }); yaz(`Arkadaşın 10 saat yaşarken sen ${(10 * k).toFixed(1).replace('.', ',')} saat yaşıyorsun.`, xx, yy + 32, { b: 20, k: 600 }); if (t < 5 && tut === '') yaz('⟷ gemiyi tut, sürükle', a, cy + L / 2 + 88, { r: SOLUK, h: 'center' }); },
    // 5 · Git, bekle, dön
    (dt) => {
      const A = sol + 120, B = W - 90, y = ust + (H - ust) * 0.5, km = 10 ** us, ox = (u: number) => A + 90 + ((11 - u) / 14) * (B - A - 90), hedef = ox(us); if (sefer && sefer.t < 1) { sefer.t += dt / 6.5; if (sefer.t >= 1) { denemeler.unshift({ km: sefer.km, f: sefer.f }); denemeler.length = Math.min(denemeler.length, 4); sefer.t = 1; } }
      const s = sefer, e = (q: number) => q * q * (3 - 2 * q), g = s ? (s.t < 0.18 ? e(s.t / 0.18) : s.t > 0.82 ? e((1 - s.t) / 0.18) : 1) : 0, bek = s ? Math.min(1, Math.max(0, (s.t - 0.18) / 0.64)) : 0, bitti = !!s && s.t >= 1, gecen = (s?.f ?? 1) * bek, yas = 20 + gecen / 8766;
      const gr = x.createLinearGradient(ox(1), 0, B + 60, 0); gr.addColorStop(0, 'rgba(255,138,69,0)'); gr.addColorStop(1, 'rgba(255,138,69,.30)'); x.fillStyle = gr; x.fillRect(ox(1), ust, W - ox(1), H - ust); cizgi([[B + 34, ust + 30], [B + 34, H - 40]], KOR, 4); yaz('ufuk', B + 22, ust + 96, { r: KOR, h: 'right' });
      cizgi([[A + 90, y], [B + 34, y]], '#ffffff33', 3); for (const u of [11, 9, 7, 5, 3, 1, 0, -1, -2, -3]) { const q = ox(u); cizgi([[q, y - 6], [q, y + 6]], '#ffffff88', 2); if (u !== 0 && u !== -2) yaz(kmYaz(10 ** u), q, y + 32, { b: 14, r: SOLUK, h: 'center' }); } yaz('ufka kalan uzaklık, her çizgide yüz kat daha yakın', A + 90, y + 62, { b: 15, r: SOLUK });
      const f = bekle(km), sx = s ? A - 40 + (ox(Math.log10(s.km)) - A + 40) * g : hedef; if (!s) { x.globalAlpha = 0.45; kisi(A - 40, y - 8, SEN); x.globalAlpha = 1; } kisi(A - 92, y - 8, ARK, 1, Math.min(1, Math.max(0, (yas - 45) / 25)), yas > 105); kisi(sx, y - 8, SEN); yaz('arkadaşın', A - 92, y + 40, { r: ARK, h: 'center', b: 16 });
      const yk = y - 150; kadran(sx, yk + 24, 27, s ? bek : 0, SEN); yaz('sen', sx, yk - 14, { r: SEN, h: 'center', b: 16 }); const nx = sol + 28;
      if (!s) { yaz(`Ufka ${kmYaz(km)} kala 1 saat beklersen dışarıda ${sureYaz(f)} geçiyor.`, nx, ust + 60, { b: 21, k: 600 }); yaz('⟷ kendini tut, istediğin yere götür', hedef, y - 70, { r: SOLUK, h: hedef > W - 200 ? 'right' : 'center' }); }
      else { yaz(`Senin saatinde: ${bek < 1 ? `${Math.round(bek * 60)} dakika` : '1 saat'}`, nx, ust + 60, { b: 24, k: 600, r: SEN }); yaz(`Arkadaşında: ${sureYaz(gecen)}`, nx, ust + 94, { b: 24, k: 600, r: ARK }); if (bitti) yaz(yas > 105 ? 'Döndün. Onu tanıyan kimse kalmamış.' : yas - 20 >= 1 ? `Döndün. Sen hâlâ 20 yaşındasın, o ${Math.round(yas)}.` : `Döndün. Sen 1 saat yaşadın, o ${sureYaz(gecen)}. Daha derine inersen yıllar geçer.`, nx, ust + 130, { b: 21 }); }
      if (denemeler.length) { yaz('denediklerin', nx, H - 40 - denemeler.length * 26, { b: 15, r: SOLUK }); denemeler.forEach((d, i) => yaz(`${kmYaz(d.km)} kala  →  ${sureYaz(d.f)}`, nx, H - 40 - (denemeler.length - 1 - i) * 26, { b: 16 })); }
      $('[data-bekle]').textContent = s ? (bitti ? 'Yeniden dene' : 'Bekliyorsun…') : '1 saat bekle ve dön'; },
    // 6 · Ufuk
    () => {
      yerles(7.2); akinti(t * 1.4, 0.55); delik(true, true); const d = (t * 1.1) % 6.5, ad: [number, string, string, number][] = [[4.4, 'dışarıda', 'uzaklaşıyor', -1], [2, 'ufukta', 'olduğu yerde kalıyor', 0], [1.15, 'içeride', 'geri sürükleniyor', 1]], ara = Math.min(130, (H - ust) * 0.17);
      ad.forEach(([r0, y0, s], i) => { const y = cy + (i - 1) * ara, b = akis(r0), rr = isikYeri(r0, d), px = X(r0); cizgi([[px, y - 13], [px, y + 13]], SEN, 5); if (rr > 0.06) { const q = X(rr); cizgi([[px, y], [q, y]], 'rgba(255,244,210,.6)', 3); isik(q, y, 1.15); } const yx = sol + 28; yaz(y0, yx, y - 4, { b: 20, k: 600, r: i === 1 ? KOR : YAZI }); yaz(s, yx, y + 22, { b: 17, r: SOLUK }); void b; });
      const yy = H - 96; yaz('ufukta:', sol + 28, yy + 6, { b: 17, r: KOR }); ok(sol + 260, yy, -130, ISIK, 5); yaz('ışık', sol + 195, yy - 16, { h: 'center', r: ISIK }); ok(sol + 290, yy, 130, '#8fb2f2', 5); yaz('akıntı', sol + 355, yy - 16, { h: 'center', r: '#8fb2f2' }); yaz('ikisi eşit', sol + 445, yy + 6, { b: 17 }); },
    // 7 · Arkadaşının gördüğü
    (dt) => {
      yerles(17); hx = W - 90; olc = (hx - sol - 90) / RA; if (!dur7 && tut !== 'T7') T7 += dt * 3; if (T7 > T_SON) { T7 = T_SON; dur7 = true; } akinti(T7, 0.4); delik(true, true); const r = rTau(T7), bit = T7 >= TAU_SON - 0.05, g = gorulen(T7), fx = X(RA), ys = cy;
      for (let i = 0; i <= 23; i++) if (i <= T7) { const q = isikYeri(rTau(i), T7 - i); if (q > 2 && q < RA) { const s = Math.min(1, (1 - akis(rTau(i))) * 1.9); x.globalAlpha = 0.25 + 0.75 * s; cizgi([[X(q), ys - 26], [X(q), ys + 26]], s > 0.75 ? ISIK : s > 0.4 ? '#ffb45e' : '#ff5a2e', 4); x.globalAlpha = 1; } }
      if (!bit) kisi(X(r), ys + 8, SEN, Math.min(1, 0.4 + r / 6)); kisi(fx, ys + 8, ARK); const kx = W * 0.5 + sol * 0.5, ky = ust + 92; kadran(kx - 190, ky, 46, Math.min(T7, TAU_SON) * GUN_M / 5, SEN); yaz('senin saatin', kx - 130, ky - 8, { r: SEN }); yaz(bit ? '9,2 gün, son' : `${(T7 * GUN_M).toFixed(1).replace('.', ',')} gün`, kx - 130, ky + 24, { b: 24, k: 600 });
      const s = g === null ? 0 : Math.max(0.16, Math.min(1, (1 - akis(rTau(g))) * 1.9)); x.globalAlpha = 0.25 + 0.75 * s; kadran(kx + 130, ky, 46, (g ?? 0) * GUN_M / 5, s > 0.75 ? '#ffe2b0' : s > 0.4 ? '#ffa04e' : '#f0532c'); x.globalAlpha = 1; yaz('ona görünen saatin', kx + 190, ky - 8, { r: ARK }); yaz(g === null ? 'ışığın yolda' : `${(g * GUN_M).toFixed(1).replace('.', ',')} gün`, kx + 190, ky + 24, { b: 24, k: 600 });
      yaz('arkadaşın', fx - 14, ys + 56, { r: ARK }); if (T7 > TAU_UFUK) yaz('ufku geçtiğin an 8,7 gündü; o bunu hiç görmeyecek', kx - 236, ky + 84, { r: YAZI }); ray(rayY(), rayA(), rayB(), T7 / T_SON, 'zamanı çek'); },
    () => {},
  ];

  // ——— Adımlar arası
  function git(k: number, odak = true) {
    n = Math.min(N - 1, Math.max(0, k)); t = 0; f1 = f2 = a1 = a2 = gx = 0; iz = []; sefer = null; T7 = 0; dur7 = false; ciz = true; adimlar.forEach((e, i) => (e.hidden = i !== n)); nok.forEach((e, i) => { e.setAttribute('aria-current', i === n ? 'step' : 'false'); e.toggleAttribute('data-gecti', i < n); });
    geri.disabled = n === 0; ileri.textContent = n === N - 1 ? 'Baştan' : n === N - 2 ? 'Serbest gez' : 'İleri'; kok.dataset.n = String(n + 1); if (n === N - 1) { serbest.hidden = false; kok.dispatchEvent(new CustomEvent('serbest', { bubbles: true })); } else serbest.hidden = true;
    history.replaceState(history.state, '', n ? `#${n + 1}` : location.pathname); if (odak) $('.za-yazi').scrollTop = 0;
  }
  ileri.addEventListener('click', () => git(n === N - 1 ? 0 : n + 1)); geri.addEventListener('click', () => git(n - 1)); nok.forEach((e, i) => e.addEventListener('click', () => git(i)));
  $('[data-bekle]').addEventListener('click', () => { if (sefer && sefer.t < 1) return; if (sefer) sefer = null; else { sefer = { km: 10 ** us, f: bekle(10 ** us), t: animAcik() ? 0 : 1 }; if (!animAcik()) denemeler.unshift({ km: sefer.km, f: sefer.f }); } ciz = true; });
  $('[data-yedi]').addEventListener('click', () => { sefer = null; us = Math.log10(5.1); ciz = true; });
  $('[data-tekrar]').addEventListener('click', () => { T7 = 0; dur7 = false; ciz = true; });
  const kis = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), usX = (px: number) => 11 - ((px - (sol + 210)) / (W - 90 - sol - 210)) * 14;
  const surukle = (px: number) => { const o = kis((px - rayA()) / (rayB() - rayA()), 0, 1); if (tut === 'hiz') hiz = o * 0.98; else if (tut === 'T7') T7 = o * T_SON; else if (tut === 'r4') { const e = r4; r4 = kis((hx - px) / olc, 2.06, 12); if (Math.abs(e - r4) > 0.02) iz = iz.map((p) => [p[0] + (e - r4) * olc, p[1]]); } else if (tut === 'us') us = kis(usX(px), -3, 11); ciz = true; };
  tuval.addEventListener('pointerdown', (e) => { if (e.button) return; const b = tuval.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top; if (px < sol) return; const alt = Math.abs(py - rayY()) < 45; tut = n === 1 && alt ? 'hiz' : n === 6 && alt ? 'T7' : n === 3 ? 'r4' : n === 4 && !sefer ? 'us' : ''; if (!tut) return; if (tut === 'T7') dur7 = false; tuval.setPointerCapture(e.pointerId); surukle(px); });
  tuval.addEventListener('pointermove', (e) => { const px = e.clientX - tuval.getBoundingClientRect().left, py = e.clientY - tuval.getBoundingClientRect().top; if (tut) surukle(px); else tuval.style.cursor = px > sol && (n === 3 || (n === 4 && !sefer) || ((n === 1 || n === 6) && Math.abs(py - rayY()) < 45)) ? 'ew-resize' : ''; });
  for (const q of ['pointerup', 'pointercancel']) tuval.addEventListener(q, () => (tut = ''));
  const tus = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, [data-serbest], [data-sp-defter]')) return; const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (e.key === 'ArrowRight' && n < N - 1) git(n + 1); else if (e.key === 'ArrowLeft') git(n - 1); else if (d && n < N - 1) { hiz = kis(hiz + d * 0.03, 0, 0.98); if (n === 3) r4 = kis(r4 - d * 0.3, 2.06, 12); if (n === 4 && !sefer) us = kis(us - d * 0.25, -3, 11); if (n === 6) T7 = kis(T7 + d, 0, T_SON); ciz = true; } else return; e.preventDefault(); };
  window.addEventListener('keydown', tus);

  function boyut() { W = tuval.clientWidth || 1; H = tuval.clientHeight || 1; const o = Math.min(2, devicePixelRatio || 1); tuval.width = Math.round(W * o); tuval.height = Math.round(H * o); x.setTransform(o, 0, 0, o, 0, 0); sol = $('.za-yazi').getBoundingClientRect().right - tuval.getBoundingClientRect().left; ust = parseFloat(getComputedStyle(kok).getPropertyValue('--ust')) || 74; iz = []; ciz = true; }
  const ro = new ResizeObserver(boyut); ro.observe(tuval);
  function kare(dt: number) { if (n === N - 1) { if (ciz) { x.clearRect(0, 0, W, H); ciz = false; } return; } const a = animAcik(); if (!a && !ciz) return; if (a) t += dt; else if (t === 0) { t = 3.2; f1 = a1 = 3.4; f2 = 3.4 * Math.sqrt(1 - hiz * hiz); a2 = 3.4 * yavaslama(r4); T7 ||= 16; } ciz = false; x.clearRect(0, 0, W, H); ciziciler[n](a ? dt : 0); }
  boyut(); git(Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1), false); kare(0);
  const dongu = donguKur({ eleman: tuval, adim: kare, otomatik: true }); ayarDegisince(() => { ciz = true; dongu.baslat(); });
  ayrilirkenYap(() => { ro.disconnect(); window.removeEventListener('keydown', tus); });
  Object.assign(kok, { __za: () => ({ n: n + 1, hiz, r4, us, T7, sefer, denemeler, f1, f2, a1, a2, sol, gx: X(r4), ux: sol + 210 + ((11 - us) / 14) * (W - 300 - sol) }) }); void R0; return true;
}
