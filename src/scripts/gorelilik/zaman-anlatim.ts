// ZAMAN NEDEN YAVAŞLAR: adım adım anlatım. Her adım tuvalde tek bir olay çizer; yazılar bileşende.
// Kara delik görüntüsü (1, 5 ve 6. adım) arkadaki tuvalde, ışın izleyerek: inis-goz.ts.
// Zincir Einstein'ınki: kara delik → Dünya'da ölçülen saat farkı → hızlanan roket → roket = yer (eşdeğerlik) → kat kat aşağı, kara delik → git, bekle, dön → ufuk → son görüntü.
import { donguKur } from '../sim/dongu';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { gozKur } from './inis-goz';
import { GUN_M, RA, RG_KM, TAU_SON, TAU_UFUK, T_SON, X2, bekle, dunyaFarki, dususHizi, farkYaz, gorulen, isikYeri, kmYaz, rTau, roketVaris, sureYaz, ulasma, yavaslama } from './zaman-hesap';

const SEN = '#8fd0ff', ARK = '#ffc987', ISIK = '#fff4d2', KOR = '#ff8a45', YAZI = '#e9eefb', SOLUK = '#9aa6bf';
type Tuval = CanvasRenderingContext2D;

export function kur(kok: HTMLElement): boolean {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(s)!, tuval = $<HTMLCanvasElement>('[data-tahta]'), x = tuval.getContext('2d') as Tuval; if (!x) return false;
  const adimlar = [...kok.querySelectorAll<HTMLElement>('[data-adim]')], N = adimlar.length, ileri = $<HTMLButtonElement>('[data-ileri]'), geri = $<HTMLButtonElement>('[data-geri]'), nok = [...kok.querySelectorAll<HTMLButtonElement>('[data-git]')];
  const gozT = $<HTMLCanvasElement>('[data-goz]'), goz = gozKur(gozT);
  let Td = 0, olcek = 1, W = 1, H = 1, sol = 0, ust = 74, n = 0, t = 0, ciz = true;
  // Adımların elle değişen değerleri
  let yk = 2.6, r4 = 26, us = 9.7, T7 = 0, dur7 = false, tut = '', elle = false;
  let sefer: { km: number; f: number; t: number } | null = null; const denemeler: { km: number; f: number }[] = [];

  // ——— Çizim yardımcıları
  const yaz = (s: string, a: number, b: number, o: { r?: string; b?: number; h?: CanvasTextAlign; k?: number } = {}) => { x.font = `${o.k ?? 400} ${o.b ?? 17}px "Inter Variable", system-ui, sans-serif`; x.textAlign = o.h ?? 'left'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(4,6,14,.85)'; x.lineWidth = 5; x.strokeText(s, a, b); x.fillStyle = o.r ?? YAZI; x.fillText(s, a, b); };
  const cizgi = (p: [number, number][], r: string, w = 2) => { x.strokeStyle = r; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  const isik = (a: number, b: number, s = 1, r = ISIK) => { const g = x.createRadialGradient(a, b, 0, a, b, 20 * s); g.addColorStop(0, r); g.addColorStop(0.25, r + 'aa'); g.addColorStop(1, r + '00'); x.fillStyle = g; x.beginPath(); x.arc(a, b, 20 * s, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 4.5 * s, 0, 7); x.fill(); };
  const kisi = (a: number, b: number, r: string, s = 1, sac = 0, yok = false) => { x.save(); x.translate(a, b); x.scale(s, s); x.strokeStyle = x.fillStyle = r; x.lineWidth = 2; if (yok) { x.setLineDash([4, 5]); x.globalAlpha = 0.6; } x.beginPath(); x.arc(0, -34, 11, 0, 7); yok ? x.stroke() : x.fill(); x.beginPath(); x.roundRect(-13, -20, 26, 34, 12); yok ? x.stroke() : x.fill(); if (sac > 0 && !yok) { x.globalAlpha = sac; x.fillStyle = '#f4f4f6'; x.beginPath(); x.arc(0, -36, 12, Math.PI * 0.95, Math.PI * 2.05); x.fill(); } x.restore(); };
  const kadran = (a: number, b: number, R: number, f: number, r: string) => { x.strokeStyle = r; x.lineWidth = 2.2; x.fillStyle = 'rgba(6,10,22,.9)'; x.beginPath(); x.arc(a, b, R, 0, 7); x.fill(); x.stroke(); for (let i = 0; i < 12; i++) { const q = (i * Math.PI) / 6; cizgi([[a + Math.sin(q) * R * 0.84, b - Math.cos(q) * R * 0.84], [a + Math.sin(q) * R * 0.94, b - Math.cos(q) * R * 0.94]], r, 1.6); } const q = f * 2 * Math.PI; cizgi([[a, b], [a + Math.sin(q) * R * 0.72, b - Math.cos(q) * R * 0.72]], r, 3); };

  // Kara delik sahnesi: delik sağda, arkadaş solda. X(r): merkezden uzaklık → ekran
  let hx = 0, cy = 0, olc = 1; const X = (r: number) => hx - r * olc;
  const yerles = (rSol: number) => { cy = ust + (H - ust) * 0.5; hx = sol + (W - sol) * 0.84; olc = (hx - sol - 40) / rSol; };
  function delik(ad = true) { const R = 2 * olc, g = x.createRadialGradient(hx, cy, R, hx, cy, R * 1.3); g.addColorStop(0, 'rgba(255,170,100,.55)'); g.addColorStop(1, 'rgba(255,138,69,0)'); x.fillStyle = g; x.beginPath(); x.arc(hx, cy, R * 1.3, 0, 7); x.fill(); x.fillStyle = '#000'; x.strokeStyle = '#ffc08a'; x.lineWidth = 2; x.beginPath(); x.arc(hx, cy, R, 0, 7); x.fill(); x.stroke(); if (ad) yaz('ufuk', hx, cy - R - 14, { r: KOR, h: 'center' }); }
  /** Gerçek görüntü: r'den bakınca kara delik, tuvalde (px, py)'de */
  const gercek = (r: number, tan: number, px: number, py: number, par = 1) => { const o = Math.min(1.5, devicePixelRatio || 1) * olcek; goz?.ciz(r, Td % 9000, tan, px / W, py / H, par, Math.round(W * o), Math.round(H * o)); };
  const ray = (y: number, a: number, b: number, o: number, ad: string) => { cizgi([[a, y], [b, y]], '#ffffff44', 3); const p = a + (b - a) * o; cizgi([[a, y], [p, y]], '#ffffffaa', 3); x.fillStyle = '#fff'; x.beginPath(); x.arc(p, y, 11, 0, 7); x.fill(); yaz(ad, a, y - 22, { b: 16, r: SOLUK }); };
  const rayY = () => H - 62, rayA = () => sol + 40, rayB = () => W - 60;

  const ciziciler: ((dt: number) => void)[] = [
    // 1 · Kara delik
    () => { const a = sol + (W - sol) * 0.5, b = ust + (H - ust) * 0.46; gercek(27, 0.62, a, b); const q = Math.tan(0.186) / 0.62 * (H / 2); yaz('diskin arkası, ışığı üstten bükülüp geliyor', a, b - q * 2.35, { h: 'center', b: 16 }); yaz('buradan ışık çıkmıyor', a, b - 4, { h: 'center', b: 16, r: SOLUK }); yaz('dönen gaz diski', a, b + q * 2.5, { h: 'center', b: 16 }); },
    // 2 · Dünya'da ölçülen fark. Yükseklik logaritmik: 1 m – 20 200 km
    () => {
      const km = 10 ** (yk - 3), f = dunyaFarki(km), ax = sol + (W - sol) * 0.36, yer = H - 150, tepe = ust + 90, y = yer - 60 - (yk / 7.31) * (yer - 60 - tepe);
      x.fillStyle = '#16315a'; x.strokeStyle = '#6fa8ff'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(ax, yer + 900, 1500, 900, 0, 0, 7); x.save(); x.beginPath(); x.rect(sol, ust, W - sol, H); x.clip(); x.beginPath(); x.ellipse(ax, yer + 900, 1500, 900, 0, 0, 7); x.fill(); x.stroke(); x.restore();
      cizgi([[ax, yer - 60], [ax, y]], '#ffffff44', 2); kadran(ax, yer - 38, 34, t / 12, SEN); kadran(ax, y, 34, t / 12, ARK); yaz('yerdeki saat', ax + 52, yer - 32, { r: SEN }); yaz(`${kmYaz(km)} yukarıdaki saat`, ax + 52, y + 6, { r: ARK }); if (!elle) yaz('⟷ üstteki saati tut, yukarı çek', ax + 52, y + 32, { r: SOLUK, b: 15 });
      const px = sol + (W - sol) * 0.64, py = ust + 190; yaz('Yukarıdaki saat her gün', px, py, { b: 19 }); yaz(farkYaz(f), px, py + 42, { b: 32, k: 650, r: ARK }); yaz('ileri gidiyor.', px, py + 76, { b: 19 });
      const not = yk > 7.1 ? ['GPS uyduları bu yükseklikte.', 'Fark hesaba katılmasa konum', 'her gün kilometrelerce kayardı.'] : yk > 3.7 && yk < 4.2 ? ['Bu, Everest’in tepesi kadar.'] : yk < 0.3 ? ['Bir metre bile yetiyor.', '2010’da 33 santimetrelik fark ölçüldü.'] : []; not.forEach((q, i) => yaz(q, px, py + 116 + i * 25, { b: 16, r: SOLUK })); },
    // 3 · Hızlanan roket, dışarıdan (eylemsiz çerçeve, tam hesap): taban x = cosh, tavan X2·cosh
    () => {
      const TT = 2.15, T = ((t / 11) % 1) * (TT + 0.35), Tz = Math.min(T, TT), eT = Math.asinh(Tz), eU = Math.asinh(Tz / X2), alt = H - 90, bir = (alt - ust - 90) / 1.75, Y = (v: number) => alt - (v - 0.95) * bir, bx = sol + (W - sol) * 0.27, a = Y(Math.cosh(eT)), b = Y(X2 * Math.cosh(eU)), ADM = 0.2;
      for (let i = 0; i < 60; i++) { const q = (i * 97.3) % (W - sol), v = (i * 61.7) % (H - ust); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(sol + q, ust + v, 1.5, 1.5); }
      x.fillStyle = 'rgba(24,40,70,.65)'; x.strokeStyle = '#b9c8e6'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(bx - 46, a + 8); x.lineTo(bx - 46, b - 8); x.quadraticCurveTo(bx - 42, b - 52, bx, b - 72); x.quadraticCurveTo(bx + 42, b - 52, bx + 46, b - 8); x.lineTo(bx + 46, a + 8); x.closePath(); x.fill(); x.stroke();
      const g = x.createLinearGradient(0, a + 8, 0, a + 74); g.addColorStop(0, '#ffd9a0'); g.addColorStop(1, 'rgba(255,110,40,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(bx - 24, a + 9); x.lineTo(bx, a + 64 + 8 * Math.sin(t * 38)); x.lineTo(bx + 24, a + 9); x.fill(); cizgi([[bx - 40, a], [bx + 40, a]], SEN, 5); cizgi([[bx - 40, b], [bx + 40, b]], ARK, 5); yaz('tavan', bx + 60, b + 6, { r: ARK }); yaz('taban', bx + 60, a + 6, { r: SEN });
      const px = sol + (W - sol) * 0.5, pw = W - px - 60, u = pw / 2.35, y1 = ust + (H - ust) * 0.4, y2 = y1 + 130; let son = 0; yaz('tabandaki saatle, yolladığı anlar', px, y1 - 22, { r: SEN }); yaz('tavandaki saatle, vardığı anlar', px, y2 + 42, { r: ARK }); cizgi([[px, y1], [px + pw, y1]], '#ffffff33', 2); cizgi([[px, y2], [px + pw, y2]], '#ffffff33', 2);
      const ilk = roketVaris(0); for (let k = 0; k < 9; k++) { const e = k * ADM, t0 = Math.sinh(e), v = roketVaris(e), t1 = X2 * Math.sinh(v / X2); if (T < t0) break; const q1 = px + 8 + e * u, q2 = px + 8 + (v - ilk) * u; cizgi([[q1, y1 - 9], [q1, y1 + 9]], SEN, 4); if (Tz < t1) { const yy = Y(Math.cosh(e) + (Tz - t0)); if (T <= TT) { cizgi([[bx - 34, yy], [bx + 34, yy]], ISIK, 3.5); } } else { cizgi([[q1, y1 + 12], [q2, y2 - 12]], 'rgba(255,244,210,.35)', 1.6); cizgi([[q2, y2 - 9], [q2, y2 + 9]], ARK, 4); son = k; } }
      if (son > 1) yaz('Yollayan eşit aralıkla yolluyor, varanların arası açık.', px, y2 + 84, { b: 18, k: 600 }); },
    // 4 · Roket ile yer aynı
    () => {
      const L = Math.min(300, (H - ust) * 0.5), cy = ust + (H - ust) * 0.47, w = Math.min(230, (W - sol) * 0.27), xs = [sol + (W - sol) * 0.28, sol + (W - sol) * 0.72], y1 = cy - L / 2, y2 = cy + L / 2;
      x.save(); x.beginPath(); x.rect(sol, ust, (W - sol) / 2, H - ust); x.clip(); for (let i = 0; i < 46; i++) { const q = sol + ((i * 97.3) % ((W - sol) / 2)), v = ust + (((i * 61.7) % (H - ust)) + t * (26 + (i % 5) * 7)) % (H - ust); cizgi([[q, v], [q, v + 9]], 'rgba(255,255,255,.3)', 1.5); } x.restore();
      xs.forEach((a, i) => {
        x.fillStyle = 'rgba(14,24,46,.94)'; x.strokeStyle = '#b9c8e6'; x.lineWidth = 2.5; x.beginPath(); x.roundRect(a - w / 2, y1, w, L, 10); x.fill(); x.stroke();
        if (!i) for (const d of [-50, 0, 50]) { const g = x.createLinearGradient(0, y2, 0, y2 + 60); g.addColorStop(0, '#ffd9a0'); g.addColorStop(1, 'rgba(255,110,40,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(a + d - 15, y2 + 2); x.lineTo(a + d, y2 + 52 + 7 * Math.sin(t * 36 + d)); x.lineTo(a + d + 15, y2 + 2); x.fill(); }
        else { x.fillStyle = '#16315a'; x.fillRect(sol + (W - sol) / 2 + 20, y2 + 1, (W - sol) / 2 - 20, 200); cizgi([[sol + (W - sol) / 2 + 20, y2 + 1], [W, y2 + 1]], '#6fa8ff', 2.5); }
        kisi(a - w * 0.18, y2 - 16, YAZI, 1.25); const f = Math.min(1, ((t % 2.4) / 1.1) ** 2), ty = y2 - 92 + f * 83; x.fillStyle = '#ff7f6b'; x.beginPath(); x.arc(a + w * 0.02, ty, 9, 0, 7); x.fill();
        kadran(a + w * 0.34, y1 + 34, 25, t / 5, ARK); kadran(a + w * 0.34, y2 - 34, 25, (t * 0.8) / 5, SEN); const q = (t % 1.4) / 1.4; cizgi([[a + w * 0.24, y2 - 66 - q * (L - 132)], [a + w * 0.44, y2 - 66 - q * (L - 132)]], ISIK, 3);
        yaz(i ? 'yerde duran oda' : 'uzayda hızlanan roket', a, y1 - 22, { h: 'center', b: 18, k: 600 }); });
      yaz('=', sol + (W - sol) / 2, cy + 18, { b: 54, h: 'center', k: 300 }); },
    // 5 · Kara deliğe in: bulunduğun yerden görüntü, iki saat ve hız eğrisi
    () => {
      const k = yavaslama(r4), o4 = Math.log(26 / r4) / Math.log(26 / 2.03); gercek(r4, 0.72 * (26 / r4) ** 0.6, sol + (W - sol) * 0.5, ust + (H - ust) * 0.42);
      const y0 = ust + 62; kadran(sol + 70, y0 + 4, 30, t / 5, ARK); yaz('uzaktaki arkadaşın', sol + 112, y0 - 6, { r: ARK }); yaz('10 saat', sol + 112, y0 + 22, { b: 23, k: 650 }); kadran(sol + 330, y0 + 4, 30, (t * k) / 5, SEN); yaz('sen', sol + 372, y0 - 6, { r: SEN }); yaz(`${(10 * k).toFixed(1).replace('.', ',')} saat`, sol + 372, y0 + 22, { b: 23, k: 650 });
      if (r4 < 3) { const a = sol + (W - sol) * 0.42, b = ust + (H - ust) * 0.4; yaz('Karanlık önünü tamamen kapladı.', a, b, { h: 'center', b: 20 }); yaz('Bütün gökyüzü arkanda, küçülen bir dairenin içinde kaldı.', a, b + 30, { h: 'center', r: SOLUK }); }
      const gw = 330, gh = 170, ga = W - gw - 34, gb = rayY() - 90 - gh; x.fillStyle = 'rgba(3,6,14,.84)'; x.beginPath(); x.roundRect(ga - 46, gb - 44, gw + 62, gh + 84, 12); x.fill(); yaz('saatinin hızı', ga, gb - 18, { b: 15, r: SOLUK }); cizgi([[ga, gb], [ga, gb + gh], [ga + gw, gb + gh]], '#ffffff66', 1.6); yaz('1', ga - 12, gb + 6, { h: 'right', b: 14, r: SOLUK }); yaz('0', ga - 12, gb + gh + 5, { h: 'right', b: 14, r: SOLUK }); yaz('uzak', ga, gb + gh + 24, { b: 14, r: SOLUK }); yaz('ufuk', ga + gw, gb + gh + 24, { b: 14, r: KOR, h: 'right' });
      const gx = (q: number) => ga + ((26 - q) / 24) * gw, gy = (q: number) => gb + gh * (1 - yavaslama(q)), p: [number, number][] = []; for (let q = 26; q > 2; q -= q > 3 ? 0.2 : 0.01) p.push([gx(q), gy(q)]); p.push([gx(2), gb + gh]); cizgi(p, '#cfe0ff', 2.6); x.fillStyle = SEN; x.beginPath(); x.arc(gx(r4), gy(r4), 7, 0, 7); x.fill();
      { const g = x.createLinearGradient(0, rayY() - 70, 0, H); g.addColorStop(0, 'rgba(3,6,14,0)'); g.addColorStop(0.45, 'rgba(3,6,14,.82)'); x.fillStyle = g; x.fillRect(0, rayY() - 70, W, H - rayY() + 70); }
      ray(rayY(), rayA(), rayB(), o4, `merkeze ${kmYaz(r4 * RG_KM)}${r4 < 2.2 ? ', ufkun hemen üstündesin' : ''}`); yaz('ufuk', rayB(), rayY() - 22, { h: 'right', b: 16, r: KOR }); },
    // 6 · Git, bekle, dön
    (dt) => {
      const A = sol + 120, B = W - 90, y = ust + (H - ust) * 0.78, km = 10 ** us, ox = (u: number) => A + 90 + ((11 - u) / 14) * (B - A - 90), hedef = ox(us); if (sefer && sefer.t < 1) { sefer.t += dt / 6.5; if (sefer.t >= 1) { denemeler.unshift({ km: sefer.km, f: sefer.f }); denemeler.length = Math.min(denemeler.length, 4); sefer.t = 1; } }
      const s = sefer, e = (q: number) => q * q * (3 - 2 * q), g = s ? (s.t < 0.18 ? e(s.t / 0.18) : s.t > 0.82 ? e((1 - s.t) / 0.18) : 1) : 0, bek = s ? Math.min(1, Math.max(0, (s.t - 0.18) / 0.64)) : 0, bitti = !!s && s.t >= 1, gecen = (s?.f ?? 1) * bek, yas = 20 + gecen / 8766;
      gercek(30, 0.8, sol + (W - sol) * 0.66, ust + (H - ust) * 0.33); cizgi([[B + 34, y - 34], [B + 34, y + 34]], KOR, 4); yaz('ufuk', B + 34, y - 48, { r: KOR, h: 'center' });
      cizgi([[A + 90, y], [B + 34, y]], '#ffffff33', 3); for (const u of [11, 9, 7, 5, 3, 1, 0, -1, -2, -3]) { const q = ox(u); cizgi([[q, y - 6], [q, y + 6]], '#ffffff88', 2); if (u !== 0 && u !== -2) yaz(kmYaz(10 ** u), q, y + 32, { b: 14, r: SOLUK, h: 'center' }); } yaz('ufka kalan uzaklık, her çizgide yüz kat daha yakın', A + 90, y + 62, { b: 15, r: SOLUK });
      const f = bekle(km), sx = s ? A - 40 + (ox(Math.log10(s.km)) - A + 40) * g : hedef; if (!s) { x.globalAlpha = 0.45; kisi(A - 40, y - 8, SEN); x.globalAlpha = 1; } kisi(A - 92, y - 8, ARK, 1, Math.min(1, Math.max(0, (yas - 45) / 25)), yas > 105); kisi(sx, y - 8, SEN); yaz('arkadaşın', A - 92, y + 40, { r: ARK, h: 'center', b: 16 });
      const yk = y - 128; kadran(sx, yk + 24, 27, s ? bek : 0, SEN); yaz('sen', sx, yk - 14, { r: SEN, h: 'center', b: 16 }); const nx = sol + 28;
      if (!s) { yaz(`Ufka ${kmYaz(km)} kala 1 saat beklersen dışarıda ${sureYaz(f)} geçiyor.`, nx, ust + 60, { b: 21, k: 600 }); yaz('⟷ kendini tut, istediğin yere götür', hedef, y + 92, { r: SOLUK, h: hedef > W - 200 ? 'right' : 'center' }); }
      else { yaz(`Senin saatinde: ${bek < 1 ? `${Math.round(bek * 60)} dakika` : '1 saat'}`, nx, ust + 60, { b: 24, k: 600, r: SEN }); yaz(`Arkadaşında: ${sureYaz(gecen)}`, nx, ust + 94, { b: 24, k: 600, r: ARK }); if (bitti) yaz(yas > 105 ? 'Döndün. Onu tanıyan kimse kalmamış.' : yas - 20 >= 1 ? `Döndün. Sen hâlâ 20 yaşındasın, o ${Math.round(yas)}.` : `Döndün. Sen 1 saat yaşadın, o ${sureYaz(gecen)}. Daha derine inersen yıllar geçer.`, nx, ust + 130, { b: 21 }); }
      if (denemeler.length) { yaz('denediklerin', nx, ust + 176, { b: 15, r: SOLUK }); denemeler.forEach((d, i) => yaz(`${kmYaz(d.km)} kala  →  ${sureYaz(d.f)}`, nx, ust + 202 + i * 25, { b: 16 })); }
      $('[data-bekle]').textContent = s ? (bitti ? 'Yeniden dene' : 'Bekliyorsun…') : '1 saat bekle ve dön'; },
    // 7 · Ufuk
    () => {
      yerles(7.2); delik(); const d = (t * 1.1) % 6.5, ad: [number, string, string, number][] = [[4.4, 'dışarıda', 'uzaklaşıyor', -1], [2, 'ufukta', 'olduğu yerde kalıyor', 0], [1.15, 'içeride', 'merkeze gidiyor', 1]], ara = Math.min(130, (H - ust) * 0.17);
      yaz('ışığı buradan, dışa doğru yolluyorsun: mavi çizgi', sol + 28, H - 60, { b: 16, r: SOLUK }); ad.forEach(([r0, y0, s], i) => { const y = cy + (i - 1) * ara, rr = isikYeri(r0, d), px = X(r0); cizgi([[px, y - 13], [px, y + 13]], SEN, 5); if (rr > 0.06) { const q = X(rr); cizgi([[px, y], [q, y]], 'rgba(255,244,210,.6)', 3); isik(q, y, 1.15); } const yx = sol + 28; yaz(y0, yx, y - 4, { b: 20, k: 600, r: i === 1 ? KOR : YAZI }); yaz(s, yx, y + 22, { b: 17, r: SOLUK }); }); },
    // 8 · Arkadaşının gördüğü
    (dt) => {
      yerles(17); hx = W - 90; olc = (hx - sol - 90) / RA; if (!dur7 && tut !== 'T7') T7 += dt * 3; if (T7 > T_SON) { T7 = T_SON; dur7 = true; } delik(); const r = rTau(T7), bit = T7 >= TAU_SON - 0.05, g = gorulen(T7), fx = X(RA), ys = cy;
      for (let i = 0; i <= 23; i++) if (i <= T7) { const q = isikYeri(rTau(i), T7 - i); if (q > 2 && q < RA) { const s = Math.min(1, (1 - dususHizi(rTau(i))) * 1.9); x.globalAlpha = 0.25 + 0.75 * s; cizgi([[X(q), ys - 26], [X(q), ys + 26]], s > 0.75 ? ISIK : s > 0.4 ? '#ffb45e' : '#ff5a2e', 4); x.globalAlpha = 1; } }
      if (!bit) kisi(X(r), ys + 8, SEN, Math.min(1, 0.4 + r / 6)); kisi(fx, ys + 8, ARK); const kx = W * 0.5 + sol * 0.5, ky = ust + 92; kadran(kx - 190, ky, 46, Math.min(T7, TAU_SON) * GUN_M / 5, SEN); yaz('senin saatin', kx - 130, ky - 8, { r: SEN }); yaz(bit ? '9,2 gün, son' : `${(T7 * GUN_M).toFixed(1).replace('.', ',')} gün`, kx - 130, ky + 24, { b: 24, k: 600 });
      const s = g === null ? 0 : Math.max(0.16, Math.min(1, (1 - dususHizi(rTau(g))) * 1.9)); x.globalAlpha = 0.25 + 0.75 * s; kadran(kx + 130, ky, 46, (g ?? 0) * GUN_M / 5, s > 0.75 ? '#ffe2b0' : s > 0.4 ? '#ffa04e' : '#f0532c'); x.globalAlpha = 1; yaz('ona görünen saatin', kx + 190, ky - 8, { r: ARK }); yaz(g === null ? 'ışığın yolda' : `${(g * GUN_M).toFixed(1).replace('.', ',')} gün`, kx + 190, ky + 24, { b: 24, k: 600 });
      yaz('arkadaşın', fx - 14, ys + 56, { r: ARK }); if (T7 > TAU_UFUK) yaz('ufku geçtiğin an 8,7 gündü; o bunu hiç görmeyecek', kx - 236, ky + 84, { r: YAZI }); ray(rayY(), rayA(), rayB(), T7 / T_SON, 'zamanı çek'); },
  ];

  // ——— Adımlar arası
  function git(k: number, odak = true) {
    n = Math.min(N - 1, Math.max(0, k)); t = 0; elle = false; sefer = null; T7 = 0; dur7 = false; ciz = true; const g = n === 0 || n === 4 || n === 5; kok.toggleAttribute('data-gercek', g); gozT.hidden = !g || !goz; adimlar.forEach((e, i) => (e.hidden = i !== n)); nok.forEach((e, i) => { e.setAttribute('aria-current', i === n ? 'step' : 'false'); e.toggleAttribute('data-gecti', i < n); });
    geri.disabled = n === 0; ileri.textContent = n === N - 1 ? 'Baştan' : 'İleri';
    history.replaceState(history.state, '', `#${n + 1}`); if (odak) $('.za-yazi').scrollTop = 0;
  }
  ileri.addEventListener('click', () => git(n === N - 1 ? 0 : n + 1)); geri.addEventListener('click', () => git(n - 1)); nok.forEach((e, i) => e.addEventListener('click', () => git(i)));
  $('[data-bekle]').addEventListener('click', () => { if (sefer && sefer.t < 1) return; if (sefer) sefer = null; else { sefer = { km: 10 ** us, f: bekle(10 ** us), t: animAcik() ? 0 : 1 }; if (!animAcik()) denemeler.unshift({ km: sefer.km, f: sefer.f }); } ciz = true; });
  $('[data-yedi]').addEventListener('click', () => { sefer = null; us = Math.log10(5.1); ciz = true; });
  $('[data-tekrar]').addEventListener('click', () => { T7 = 0; dur7 = false; ciz = true; });
  const kis = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), usX = (px: number) => 11 - ((px - (sol + 210)) / (W - 90 - sol - 210)) * 14;
  const ykY = (py: number) => { const a = H - 210, b = ust + 90; return kis(((a - py) / (a - b)) * 7.31, 0, 7.31); };
  const surukle = (px: number, py: number) => { if (tut === 'T7') T7 = kis((px - rayA()) / (rayB() - rayA()), 0, 1) * T_SON; else if (tut === 'yk') yk = ykY(py); else if (tut === 'r4') r4 = 26 * (2.03 / 26) ** kis((px - rayA()) / (rayB() - rayA()), 0, 1); else if (tut === 'us') us = kis(usX(px), -3, 11); ciz = true; };
  const neyi = (py: number) => (n === 1 ? 'yk' : n === 4 && Math.abs(py - rayY()) < 60 ? 'r4' : n === 5 && !sefer ? 'us' : n === 7 && Math.abs(py - rayY()) < 45 ? 'T7' : ''), yeri = (e: PointerEvent): [number, number] => { const b = tuval.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  tuval.addEventListener('pointerdown', (e) => { if (e.button) return; const [px, py] = yeri(e); if (px < sol) return; tut = neyi(py); if (!tut) return; elle = true; if (tut === 'T7') dur7 = false; tuval.setPointerCapture(e.pointerId); surukle(px, py); });
  tuval.addEventListener('pointermove', (e) => { const [px, py] = yeri(e); if (tut) surukle(px, py); else { const q = px > sol ? neyi(py) : ''; tuval.style.cursor = q === 'yk' ? 'ns-resize' : q ? 'ew-resize' : ''; } });
  for (const q of ['pointerup', 'pointercancel']) tuval.addEventListener(q, () => (tut = ''));
  const tus = (e: KeyboardEvent) => { if (kok.closest('[hidden]') || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, [data-sp-defter]')) return; const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (e.key === 'ArrowRight' && n < N - 1) git(n + 1); else if (e.key === 'ArrowLeft') git(n - 1); else if (d) { if (n === 1) yk = kis(yk + d * 0.2, 0, 7.31); if (n === 4) r4 = kis(r4 * 0.93 ** d, 2.03, 26); if (n === 5 && !sefer) us = kis(us - d * 0.25, -3, 11); if (n === 7) T7 = kis(T7 + d, 0, T_SON); ciz = true; } else return; e.preventDefault(); };
  window.addEventListener('keydown', tus);

  function boyut() { W = tuval.clientWidth || 1; H = tuval.clientHeight || 1; const o = Math.min(2, devicePixelRatio || 1); tuval.width = Math.round(W * o); tuval.height = Math.round(H * o); x.setTransform(o, 0, 0, o, 0, 0); sol = $('.za-yazi').getBoundingClientRect().right - tuval.getBoundingClientRect().left; ust = parseFloat(getComputedStyle(kok).getPropertyValue('--ust')) || 74; ciz = true; }
  const ro = new ResizeObserver(boyut); ro.observe(tuval);
  let top = 0, say = 0;
  function kare(dt: number) { const a = animAcik(); if (!a && !ciz) return; if (a) { t += dt; Td += dt * 3; if (!gozT.hidden && dt > 0) { top += dt; if (++say === 40) { if (top / 40 > 0.027 && olcek > 0.5) olcek *= 0.82; top = say = 0; } } } else if (t === 0) { t = n === 2 ? 9.2 : 7; T7 ||= 16; } ciz = false; x.clearRect(0, 0, W, H); ciziciler[n](a ? dt : 0); }
  kok.addEventListener('ac', () => { ciz = true; history.replaceState(history.state, '', `#${n + 1}`); });
  boyut(); git(Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1), false); kare(0);
  const dongu = donguKur({ eleman: tuval, adim: kare, otomatik: true }); ayarDegisince(() => { ciz = true; dongu.baslat(); });
  ayrilirkenYap(() => { goz?.birak(); ro.disconnect(); window.removeEventListener('keydown', tus); });
  Object.assign(kok, { __za: () => ({ n: n + 1, yk, r4, us, T7, sefer, denemeler, sol, olcek, ux: sol + 210 + ((11 - us) / 14) * (W - 300 - sol) }) }); return true;
}
