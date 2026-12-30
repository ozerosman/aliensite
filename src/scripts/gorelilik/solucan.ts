// GEÇMİŞE GİTMEK: 1 solucan deliğinden geç · 2 kendi hâline kalan tünel kapanıyor · 3 ağızlardan birini yola çıkar · 4 döngü.
import { karaCisimTablosu } from '../kara-delik-renk.js';
import { animAcik } from '../ayarlar.js';
import { ARK, type Adim, KOR, type Nokta, type Ortam, SEN, SOLUK, anlatimKur, kis, tr } from '../anlatim/temel';
import { golgeKur } from '../anlatim/golge';
import { GAL, GY } from './inis-goz';
import { SOLUCAN } from './solucan.glsl';
import { type Yol, cikis, esik, kazanc, kopru, saat, yakalanma, yer } from './solucan-hesap';

const TY = 10, SON = 14, yil = (v: number) => tr(v, 1).replace(',0', '');
export function kur(kok: HTMLElement): boolean {
  const $ = (s: string) => kok.querySelector<HTMLButtonElement>(s)!; let gz: ReturnType<typeof golgeKur> = null, Td = 0;
  let L = 5, yaw = 0, pit = 0, hedef: number | null = null, el: Nokta | null = null;            // 1
  let x0 = -1, T2 = 0, gidis = false, madde = false, lx = -3;                                      // 2
  let v = 0.9, t3 = -1;                                                                            // 3
  let giris = 11, sefer = -1; const yol = (): Yol => ({ T: TY, v });                               // 4
  const o = anlatimKur(kok, (o: Ortam): Adim[] => {
    gz = golgeKur(o.goz, SOLUCAN); if (gz) { const { gl } = gz, D = Math.PI / 180; gz.v4('uG', new Float32Array(GAL.flatMap((q, i) => [...GY[i], q[2] * D * 1.6]))); gz.v4('uH', new Float32Array(GAL.flatMap((q) => q.slice(3)))); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, karaCisimTablosu(256)); gz.i1('uKara', 0); }
    const LM = 6, lo = () => (LM - L) / (2 * LM), ok = (a: Nokta, b: Nokta, r: string, w = 3) => { const f = Math.atan2(b[1] - a[1], b[0] - a[0]); o.cizgi([a, b], r, w); o.cizgi([[b[0] - 11 * Math.cos(f - 0.45), b[1] - 11 * Math.sin(f - 0.45)], b, [b[0] - 11 * Math.cos(f + 0.45), b[1] - 11 * Math.sin(f + 0.45)]], r, w); };
    const agiz = (a: number, b: number, r: string, R = 30) => { const { x } = o, g = x.createRadialGradient(a, b, R * 0.3, a, b, R); g.addColorStop(0, 'rgba(5,8,20,.95)'); g.addColorStop(0.75, 'rgba(20,34,70,.9)'); g.addColorStop(1, r); x.fillStyle = g; x.beginPath(); x.arc(a, b, R, 0, 7); x.fill(); o.daire(a, b, R, null, r, 2.5); };
    // 3. adımın ekranı
    const evX = () => o.sol + o.en * 0.16, uzX = () => o.W - 110, GY3 = () => o.ust + o.boy * 0.36;
    // 4. adımın çizimi: yukarı zaman (yıl), sağa uzaklık (ışık yılı)
    const Y4 = (t: number) => o.H - 78 - (t / SON) * (o.boy - 130), olc4 = () => (o.boy - 130) / SON, A4 = () => o.sol + Math.max(150, o.en * 0.24), P = (x: number, t: number): Nokta => [A4() + x * olc4(), Y4(t)], bx = (t: number) => 0.55 + yer(yol(), t);
    return [
      { // 1 · Geç
        goz: true, imlec: 'grab', ac(h) { hedef = null; yaw = pit = 0; L = h ? 5 : 3; },
        ciz(dt) {
          Td += dt; if (hedef !== null) { if (!dt) L = hedef; else L += Math.sign(hedef - L) * Math.min(Math.abs(hedef - L), dt * 1.7); if (Math.abs(L - hedef) < 1e-3) hedef = null; } const k = Math.min(1.5, devicePixelRatio || 1) * o.olcek, w = Math.round(o.W * k), h = Math.round(o.H * k), mx = (o.sol + o.en * 0.5) / o.W;
          if (gz) { gz.f2('uRes', w, h); gz.f2('uKose', (mx - 0.5) * w, 0.04 * h); gz.f1('uTan', 0.75); gz.f1('uT', Td); gz.f1('uL', L); gz.f1('uYaw', yaw); gz.f1('uPit', pit); gz.ciz(w, h); } o.alt(); { const g = o.x.createLinearGradient(0, o.ust - 10, 0, o.ust + 90); g.addColorStop(0, 'rgba(3,6,14,.75)'); g.addColorStop(1, 'rgba(3,6,14,0)'); o.x.fillStyle = g; o.x.fillRect(0, o.ust - 10, o.W, 100); }
          o.ray(lo(), Math.abs(L) < 0.5 ? 'tünelin içindesin' : L > 0 ? 'göl kıyısındasın' : 'uzaydasın'); o.yaz('göl kıyısı', o.rayA, o.rayY + 34, { b: 14, r: SOLUK }); o.yaz('tünel', (o.rayA + o.rayB) / 2, o.rayY + 34, { b: 14, r: SOLUK, h: 'center' }); o.yaz('uzay', o.rayB, o.rayY + 34, { b: 14, r: SOLUK, h: 'right' }); if (Math.abs(yaw) + Math.abs(pit) < 0.02 && L < -1.5) o.yaz('⟷ sürükle, arkana bak: gölü bir küre gibi görüyorsun', o.ox, o.ust + 60, { h: 'center', b: 17 }); $('[data-gec]').textContent = L < 0 ? 'Geri dön' : 'İçinden geç'; },
        neyi: (_x, py) => (o.rayda(py) ? 'ray' : 'bak'), birak() { el = null; }, tus(d) { hedef = null; L = kis(L - d * 0.4, -LM, LM); },
        surukle(ad, px, py, ilk) { if (ad === 'ray') { hedef = null; L = LM - o.rayO(px) * 2 * LM; return; } if (ilk || !el) { el = [px, py]; return; } yaw -= (px - el[0]) * 0.004; pit = kis(pit + (py - el[1]) * 0.003, -1.1, 1.1); el = [px, py]; } },
      { // 2 · Kapanan tünel
        imlec: 'ew-resize', ac(h) { gidis = false; T2 = 0; lx = -3; if (!h) { gidis = true; T2 = yakalanma(x0); lx = 3; } dugme(); },
        ciz(dt) {
          const { x } = o, u = Math.min((o.en - 90) / 5.6, 170), cx = o.ox, cy = o.ust + o.boy * 0.42, s = u * 0.36; if (gidis && dt) { if (madde) lx = Math.min(3, lx + dt * 1.1); else T2 = Math.min(yakalanma(x0), T2 + dt * 0.42); }
          const yT = yakalanma(x0), kap = !madde && gidis && T2 >= yT, T = madde ? 0 : T2, R = (X: number) => (madde ? 2 * Math.sqrt(1 + (X * 0.62) ** 2) : kopru(X, T)); let n = false;
          for (const y of [-1, 1]) { let p: Nokta[] = []; const bos = () => { if (p.length > 1) o.cizgi(p, '#b9c8e6', 3); p = []; }; for (let X = -2.7; X <= 2.7; X += 0.02) { const r = R(X); if (r > 0.02) p.push([cx + X * u, cy + y * r * s]); else { n = true; bos(); } } bos(); }
          for (let X = -2.6; X <= 2.61; X += 0.2) { const r = R(X); if (r < 0.05) continue; x.strokeStyle = 'rgba(150,175,225,.38)'; x.lineWidth = 1.4; x.beginPath(); x.ellipse(cx + X * u, cy, r * s * 0.22, r * s, 0, 0, 7); x.stroke(); }
          if (madde) { for (const a of [-0.55, 0.55]) { const r = R(a) * s; x.strokeStyle = 'rgba(190,120,255,.9)'; x.lineWidth = 7; x.beginPath(); x.ellipse(cx + a * u, cy, r * 0.22, r, 0, 0, 7); x.stroke(); } o.yaz('negatif enerji tüneli içeriden dışa itiyor', cx, cy + R(0) * s + 58, { h: 'center', b: 16, r: '#cf9dff' }); }
          o.yaz('burası', cx - 2.6 * u, cy - R(-2.6) * s - 22, { b: 17, k: 600, r: ARK }); o.yaz('orası', cx + 2.6 * u, cy - R(2.6) * s - 22, { h: 'right', b: 17, k: 600, r: SEN });
          const X = !gidis ? x0 : madde ? Math.min(2.55, x0 + (lx + 3) * 0.9) : Math.min(x0 + T2, x0 + yT); if (!kap) { if (gidis) o.cizgi([[cx + x0 * u, cy], [cx + X * u, cy]], 'rgba(255,244,210,.5)', 2); o.isik(cx + X * u, cy, 1.5); } else { o.yaz('×', cx + X * u, cy + 13, { h: 'center', b: 40, r: KOR, k: 600 }); } if (!gidis) o.yaz('⟷ ışığı tut, istediğin yerden yolla', cx + x0 * u, cy + 44, { h: 'center', b: 16 });
          const gecti = madde && X > 2.2; o.yaz(!gidis ? '' : gecti ? 'Işık karşıya geçti.' : kap ? 'Tünel ışığın üstüne kapandı.' : madde ? 'Işık geçiyor…' : n ? 'Ortası koptu, ışık hâlâ içeride…' : 'Tünel daralıyor…', cx, o.ust + o.boy * 0.8, { h: 'center', b: 23, k: 600, r: kap ? KOR : gecti ? '#9be3b0' : '#fff' }); if (gidis && (gecti || kap)) dugme(true); },
        neyi: (_x, py) => (!gidis && Math.abs(py - o.ust - o.boy * 0.42) < 80 ? 'x' : ''), surukle(_a, px) { x0 = kis((px - o.ox) / Math.min((o.en - 90) / 5.6, 170), -1.9, -0.3); }, tus(d) { if (!gidis) x0 = kis(x0 + d * 0.1, -1.9, -0.3); } },
      { // 3 · Ağzı yola çıkar
        imlec: 'ew-resize', ac(h) { t3 = h ? -1 : TY; dugme(); },
        ciz(dt) {
          if (t3 >= 0 && t3 < TY) { t3 = dt ? Math.min(TY, t3 + dt * 1.25) : TY; if (t3 >= TY) dugme(); } const t = Math.max(0, t3), y = yol(), tau = saat(y, t), a = evX(), g = GY3(), yk = a + 170 + (yer(y, t) / (TY / 2)) * (uzX() - a - 170), al = g + 150;
          o.cizgi([[o.sol + 20, g + 62], [a + 250, g + 62]], '#5b6885', 3); o.yaz('ev', a - 62, g + 90, { b: 16, r: ARK }); agiz(a, g, ARK); o.yaz('A ağzı', a, g - 48, { h: 'center', b: 16, r: ARK }); o.kisi(a - 66, g + 46, ARK); if (yer(y, t) > 0.01) o.cizgi([[a + 170, g], [yk, g]], '#ffffff2e', 2, [5, 8]);
          { const { x } = o; x.strokeStyle = 'rgba(185,200,230,.8)'; x.fillStyle = 'rgba(20,32,60,.9)'; x.lineWidth = 2.5; const s = t < TY / 2 ? 1 : -1; x.beginPath(); x.moveTo(yk - s * 52, g - 38); x.lineTo(yk + s * 36, g - 38); x.quadraticCurveTo(yk + s * 82, g, yk + s * 36, g + 38); x.lineTo(yk - s * 52, g + 38); x.closePath(); x.fill(); x.stroke(); if (t3 >= 0 && t3 < TY) { x.fillStyle = 'rgba(255,170,90,.85)'; x.beginPath(); x.moveTo(yk - s * 53, g - 18); x.lineTo(yk - s * (84 + 8 * Math.sin(o.t * 40)), g); x.lineTo(yk - s * 53, g + 18); x.fill(); } } agiz(yk, g, SEN, 26); o.yaz('B ağzı', yk, g - 56, { h: 'center', b: 16, r: SEN });
          // Tünel: iki ağzı dışarıdaki yoldan bağımsız bağlıyor
          { const { x } = o; for (const [w, r] of [[24, 'rgba(120,150,220,.22)'], [2, 'rgba(170,195,245,.7)']] as const) { x.strokeStyle = r; x.lineWidth = w; x.beginPath(); x.moveTo(a, g + 30); x.bezierCurveTo(a, al + 40, yk, al + 40, yk, g + 28); x.stroke(); } o.yaz('tünel hep kısa, içinden bakınca iki saat aynı', (a + yk) / 2 < o.sol + 260 ? o.sol + 40 : (a + yk) / 2, al + 62, { h: (a + yk) / 2 < o.sol + 260 ? 'left' : 'center', b: 15, r: SOLUK }); }
          const ky = o.ust + o.boy * 0.76; o.kadran(o.sol + 76, ky, 34, t / 10, ARK); o.yaz('evdeki saat', o.sol + 122, ky - 10, { r: ARK }); o.yaz(`${yil(t)} yıl`, o.sol + 122, ky + 20, { b: 25, k: 650 }); o.kadran(o.sol + 326, ky, 34, tau / 10, SEN); o.yaz('B ağzının saati', o.sol + 372, ky - 10, { r: SEN }); o.yaz(`${yil(tau)} yıl`, o.sol + 372, ky + 20, { b: 25, k: 650 });
          if (t3 >= TY) { o.yaz(`B’den bakınca evde yıl ${yil(tau)},`, o.W - 40, ky - 8, { h: 'right', b: 20, k: 600 }); o.yaz(`dışarıda yıl ${yil(t)}.`, o.W - 40, ky + 18, { h: 'right', b: 20, k: 600 }); }
          o.ray((v - 0.3) / 0.69, `geminin hızı, ışığın %${tr(v * 100, v > 0.985 ? 1 : 0)} kadarı`); },
        neyi: (_x, py) => (o.rayda(py) ? 'v' : ''), surukle(_a, px) { v = 0.3 + o.rayO(px) * 0.69; if (t3 >= 0) { t3 = -1; dugme(); } }, tus(d) { v = kis(v + d * 0.02, 0.3, 0.99); t3 = -1; dugme(); } },
      { // 4 · Döngü
        imlec: 'ns-resize', ac() { sefer = -1; giris = kis(giris, 0.5, SON - 0.5); },
        ciz(dt) {
          const y = yol(), e = esik(y), u = olc4(), tau = cikis(y, giris); if (sefer >= 0 && sefer < 3) sefer = dt ? Math.min(3, sefer + dt * 0.75) : 3;
          for (let t = 0; t <= SON; t += 2) { o.cizgi([P(-0.12, t), P(0.12, t)], '#ffffff66', 1.5); o.yaz(`yıl ${t}`, P(-0.35, t)[0], P(0, t)[1] + 5, { h: 'right', b: 14, r: SOLUK }); }
          // Aynı saati gösteren anlar: tünelin bağladığı çiftler
          for (let t = 1; t < SON; t += 1) o.cizgi([P(0, cikis(y, t)), P(bx(t), t)], 'rgba(150,175,225,.22)', 1.4, [3, 7]);
          o.cizgi([P(0, 0), P(0, SON)], ARK, 4); const p: Nokta[] = []; for (let t = 0; t <= SON + 1e-9; t += 0.1) p.push(P(bx(t), t)); o.cizgi(p, SEN, 4); o.yaz('A, evde', P(0, SON)[0], Y4(SON) - 14, { h: 'center', b: 16, r: ARK }); o.yaz('B, gidip dönüyor', P(TY / 2 * v + 0.55, TY / 2)[0] + 14, Y4(TY / 2) + 5, { b: 16, r: SEN }); o.yaz('↑ zaman', o.sol + 34, o.ust + 38, { b: 14, r: SOLUK });
          if (e) { const q = Y4(e.tau); o.cizgi([[P(0, 0)[0] - 90, q], [P(5.4, 0)[0], q]], KOR, 1.8, [8, 7]); o.yaz('geçmişine dönebildiğin en eski an', P(5.4, 0)[0] + 8, q + 5, { b: 15, r: KOR }); }
          // Yolcu: evden çık, B'ye var, gir, A'dan çık
          const g = P(bx(giris), giris), c = P(0, tau), once = Math.max(0, giris - Math.max(bx(giris) * 1.25, 0.9)), b = P(0, once), adim = sefer < 0 ? 3 : sefer; o.cizgi([b, [b[0] + (g[0] - b[0]) * Math.min(1, adim), b[1] + (g[1] - b[1]) * Math.min(1, adim)]], '#fff', 3); if (adim > 1) { const s = Math.min(1, adim - 1); o.cizgi([g, [g[0] + (c[0] - g[0]) * s, g[1] + (c[1] - g[1]) * s]], '#cf9dff', 4, [2, 8]); }
          if (adim >= 2) ok([c[0], c[1]], [c[0], Math.max(c[1] - Math.min(1, adim - 2) * u * 1.1, Y4(SON))], '#fff', 3); o.daire(...g, 11, '#fff', SEN, 3); o.daire(...c, 9, '#cf9dff', '#fff', 2); if (sefer >= 0 && sefer < 3) { const k = sefer < 1 ? [b, g, sefer] as const : sefer < 2 ? [g, c, sefer - 1] as const : null; if (k) o.isik(k[0][0] + (k[1][0] - k[0][0]) * k[2], k[0][1] + (k[1][1] - k[0][1]) * k[2], 1.2); }
          o.yaz(`B’ye yıl ${yil(giris)}’de gir`.replace(/’de gir$/, ' olunca gir'), g[0] + 20, g[1] + 6, { b: 17, k: 600 }); const mx = o.W - 36; o.yaz(`A’dan yıl ${yil(tau)} olunca çıkıyorsun.`, mx, o.ust + 84, { h: 'right', b: 20, k: 600, r: '#dcb8ff' }); const don = kazanc(y, giris) > 0, enGec = giris - yer(y, giris);
          o.yaz(don ? `${yil(giris - tau)} yıl geçmişe gittin.` : `B’ye yetişmek için evden en geç yıl ${yil(Math.max(0, enGec))} olunca çıkmalıydın.`, mx, o.ust + 114, { h: 'right', b: 17, r: don ? '#fff' : SOLUK }); o.yaz(don ? 'Evde kendinle karşılaşabilirsin.' : 'Yani yola çıktığın andan sonraya dönüyorsun, geçmişine değil.', mx, o.ust + 138, { h: 'right', b: 17, r: don ? '#fff' : SOLUK }); if (!animAcik()) sefer = -1; },
        neyi: (px, py) => (px > A4() - 30 && py < Y4(0) + 20 ? 't' : ''), surukle(_a, _px, py) { giris = kis(((o.H - 78 - py) / (o.boy - 130)) * SON, 0.3, SON - 0.3); sefer = -1; }, birak() { sefer = 0; }, tus(d) { giris = kis(giris + d * 0.4, 0.3, SON - 0.3); sefer = 0; } },
    ];
  }, { birak: () => gz?.birak() });
  function dugme(bitti = false) { $('[data-yolla]').hidden = gidis; $('[data-tek]').hidden = !(gidis && bitti); $('[data-madde]').textContent = madde ? 'Negatif enerjiyi çıkar' : 'Negatif enerjiyle açık tut'; $('[data-git3]').textContent = t3 < 0 ? 'Gemiyi yola çıkar' : t3 < TY ? 'Yolda…' : 'Yeniden'; $('[data-git3]').disabled = t3 >= 0 && t3 < TY; }
  if (!o) return false; const bagla = (s: string, f: () => void) => $(s).addEventListener('click', () => { f(); o.ciz = true; });
  bagla('[data-gec]', () => { hedef = L < 0 ? 5 : -5; }); bagla('[data-yolla]', () => { gidis = true; T2 = 0; lx = -3; if (!animAcik()) { T2 = yakalanma(x0); lx = 3; } dugme(); }); bagla('[data-tek]', () => { gidis = false; T2 = 0; dugme(); }); bagla('[data-madde]', () => { madde = !madde; gidis = false; T2 = 0; dugme(); }); bagla('[data-git3]', () => { t3 = 0; dugme(); });
  Object.assign(kok, { __do: () => ({ n: o.n + 1, L, yaw, pit, x0, T2, gidis, madde, v, t3, giris, cik: cikis(yol(), giris), esik: esik(yol()), sefer, olcek: o.olcek, sol: o.sol }) }); return true;
}
