// ŞU AN: 1 yürüyen ile oturanın Andromeda'daki "şimdi"si · 2 nedeni: vagondaki lamba · 3 sıranın değişmediği yer.
import { ARK, type Adim, ISIK, KOR, type Nokta, type Ortam, SEN, SOLUK, YAZI, anlatimKur, kis, tr } from '../anlatim/temel';
import { boost, duvarlar, kayma, sira } from './su-an-hesap';

const gun = (g: number) => { const a = Math.abs(g); return a < 1 ? `${Math.max(1, Math.round(a * 24))} saat` : `${tr(a, a < 10 ? 1 : 0).replace(',0', '')} gün`; };
/** Eğik duran sarmal galaksi; bir kez çizilip saklanıyor */
function galaksi(en: number): HTMLCanvasElement {
  const k = document.createElement('canvas'), S = 2; k.width = en * S; k.height = en * 0.62 * S; const x = k.getContext('2d')!; x.scale(S, S); x.translate(en / 2, en * 0.31); x.rotate(-0.42); x.scale(1, 0.27); x.globalCompositeOperation = 'lighter'; const R = en * 0.46;
  for (const [r, c] of [[1, 'rgba(120,150,220,.32)'], [0.55, 'rgba(255,220,180,.38)'], [0.2, 'rgba(255,236,205,1)']] as const) { const g = x.createRadialGradient(0, 0, 0, 0, 0, R * r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R * r, 0, 7); x.fill(); }
  let t = 7; const rs = () => ((t = (t * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { const q = rs() ** 0.7, f = 3.1 * Math.log(q + 0.08) + (i % 2) * Math.PI + (rs() - 0.5) * 1.1, r = q * R; x.fillStyle = q > 0.35 ? `rgba(170,200,255,${0.15 + 0.5 * rs()})` : `rgba(255,225,190,${0.15 + 0.4 * rs()})`; x.beginPath(); x.ellipse(Math.cos(f) * r, Math.sin(f) * r, 0.75, 2, 0, 0, 7); x.fill(); }
  return k;
}
const OLAY: [number, string, string][] = [[-14, 'kurul toplanıyor', 'kurul toplanmadı'], [-6, 'sefere karar veriliyor', 'kurul tartışıyor'], [2, 'filo kalkıyor', 'filo hazırlanıyor'], [11, 'filo galaksiden çıkıyor', 'filo yolda']];
/** O gün orada olan biten */
const durum = (g: number) => { const i = OLAY.findIndex((o) => o[0] > g); if (i < 0) return `filo galaksiden çıkalı ${gun(g - 11)} oldu`; return i === 3 ? `filo kalkalı ${gun(g - 2)} oldu` : i === 2 ? `filo hazırlanıyor, kalkmasına ${gun(2 - g)} var` : OLAY[i][2]; };

export function kur(kok: HTMLElement): boolean {
  let v1 = 0, v2 = 0.5, gal: HTMLCanvasElement | null = null, B: Nokta = [2.2, 0.7], elle = false, vf = 0.6;
  const o = anlatimKur(kok, (o: Ortam): Adim[] => {
    const VM = 6, gemi = (a: number, b: number, s: number) => { const { x } = o; x.save(); x.translate(a, b); x.scale(s, s); x.fillStyle = '#e8eefc'; x.beginPath(); x.moveTo(0, -13); x.quadraticCurveTo(7, -3, 5, 9); x.lineTo(-5, 9); x.quadraticCurveTo(-7, -3, 0, -13); x.fill(); x.fillStyle = KOR; x.beginPath(); x.moveTo(-3, 10); x.lineTo(0, 19); x.lineTo(3, 10); x.fill(); x.restore(); };
    return [
      { // 1
        imlec: 'ew-resize', ac(h) { elle = false; v1 = h ? 0 : 1.4; },
        ciz(dt) {
          const { x } = o; gal ??= galaksi(340); if (dt && !elle) v1 += (1.4 - v1) * Math.min(1, dt * 0.9);
          const g = kayma(v1), ex = o.sol + o.en * 0.2, ey = o.ust + o.boy * 0.47, tx = o.sol + o.en * 0.62, u = (o.boy - 260) / 40, Y = (q: number) => ey - q * u;
          x.globalAlpha = 0.9; x.drawImage(gal, tx + 10, o.ust + 2, 300, 186); x.globalAlpha = 1; o.yaz('Andromeda', o.W - 34, o.ust + 104, { h: 'right', b: 16, r: SOLUK }); o.yaz('2,5 milyon ışık yılı', o.W - 34, o.ust + 126, { h: 'right', b: 14, r: SOLUK });
          // Oradaki takvim
          o.cizgi([[tx, Y(20)], [tx, Y(-20)]], '#ffffff66', 2); o.yaz('daha sonra ↑', tx - 14, Y(20) + 4, { h: 'right', b: 14, r: SOLUK }); o.yaz('daha önce ↓', tx - 14, Y(-20) + 4, { h: 'right', b: 14, r: SOLUK }); for (let q = -20; q <= 20; q += 1) o.cizgi([[tx - (q % 5 ? 3 : 7), Y(q)], [tx, Y(q)]], '#ffffff55', 1.4);
          for (const [q, ad] of OLAY) { const ol = g >= q; o.daire(tx, Y(q), 6, ol ? '#fff' : '#0b1226', '#fff', 2); o.yaz(ad, tx + 20, Y(q) + 6, { b: 17, r: ol ? '#fff' : SOLUK }); } if (g >= 2) gemi(tx + 142 + Math.min(110, (g - 2) * 7), Y(2) - 2, 0.9);
          // Oturanın ve yürüyenin şimdisi
          o.cizgi([[ex, ey], [tx, ey]], ARK, 2.5, [9, 7]); o.cizgi([[ex, ey], [tx, Y(g)]], SEN, 3.2); o.daire(tx, ey, 7, ARK); o.daire(tx, Y(g), 8, SEN, '#fff', 2);
          const adim = Math.abs(v1) > 0.05 ? Math.abs(Math.sin(o.t * (2 + Math.abs(v1)) * 1.8)) * 4 : 0, by = ey + 26; o.kisi(ex - 44, by + 6, ARK); o.cizgi([[ex - 66, by + 22], [ex - 22, by + 22]], '#8b96ad', 5); o.kisi(ex + 6, by + 2 - adim, SEN); const vx = v1 * 26; if (Math.abs(vx) > 6) { const s = Math.sign(vx), q = ex + 6 + s * 24; o.cizgi([[q, by - 14], [q + vx, by - 14]], SEN, 3); o.cizgi([[q + vx - s * 9, by - 21], [q + vx, by - 14], [q + vx - s * 9, by - 7]], SEN, 3); }
          o.yaz('oturan', ex - 44, by + 48, { h: 'center', b: 15, r: ARK }); o.yaz('sen', ex + 10, by + 48, { h: 'center', b: 15, r: SEN });
          const ty = o.ust + 60; o.yaz('Oturana göre orada şu an:', o.sol + 40, ty, { b: 16, r: ARK }); o.yaz(durum(0), o.sol + 40, ty + 25, { b: 20, k: 600 }); o.yaz('Sana göre orada şu an:', o.sol + 40, ty + 64, { b: 16, r: SEN }); o.yaz(durum(g), o.sol + 40, ty + 89, { b: 20, k: 600 });
          const kh = Math.abs(v1) * 3.6; o.ray((v1 / VM + 1) / 2, kh < 0.2 ? 'duruyorsun' : `saatte ${tr(kh, kh < 10 ? 1 : 0).replace(',0', '')} km ile Andromeda’${v1 > 0 ? 'ya doğru gidiyorsun' : 'dan uzaklaşıyorsun'}`, SEN); o.yaz(Math.abs(g) < 0.03 ? 'aranızda fark yok' : `aranızdaki fark ${gun(g)}`, o.rayB, o.rayY - 24, { h: 'right', b: 18, k: 600 }); const m = (o.rayA + o.rayB) / 2; o.cizgi([[m, o.rayY - 7], [m, o.rayY + 7]], '#ffffff88', 2); },
        neyi: (_px, py) => (o.rayda(py) ? 'v' : ''), surukle(_a, px) { elle = true; v1 = (o.rayO(px) * 2 - 1) * VM; if (Math.abs(v1) < 0.12) v1 = 0; }, tus(d) { elle = true; v1 = kis(v1 + d * 0.4, -VM, VM); } },
      { // 2 · Vagonun ortasındaki lamba
        imlec: 'ew-resize',
        ciz() {
          const { x } = o, d = duvarlar(v2), TUR = Math.max(3.4, d.on + 1.6), T = o.t ? (o.t * 0.62) % TUR : d.on + 0.2, u = Math.min(o.en * 0.19, 190), h = Math.min(150, o.boy * 0.19), y1 = o.ust + o.boy * 0.27, y2 = o.ust + o.boy * 0.63;
          const vagon = (cx: number, y: number, w: number, lamba: number, a: number, b: number, sa: boolean, so: boolean, hiz: number) => {
            x.fillStyle = 'rgba(20,32,60,.9)'; x.beginPath(); x.roundRect(cx - w, y - h / 2, 2 * w, h, 8); x.fill(); o.cizgi([[cx - w, y - h / 2], [cx + w, y - h / 2]], '#b9c8e6', 2.5); o.cizgi([[cx - w, y + h / 2], [cx + w, y + h / 2]], '#b9c8e6', 2.5); for (const s of [-1, 1]) { const v = s < 0 ? sa : so; o.cizgi([[cx + s * w, y - h / 2], [cx + s * w, y + h / 2]], v ? ISIK : '#b9c8e6', v ? 7 : 3); }
            for (const s of [-0.6, 0.6]) { o.daire(cx + s * w, y + h / 2 + 12, 11, '#1a2440', '#b9c8e6', 2.4); const q = (hiz * T * u) / 11; o.cizgi([[cx + s * w, y + h / 2 + 12], [cx + s * w + Math.cos(q) * 9, y + h / 2 + 12 + Math.sin(q) * 9]], '#b9c8e6', 2); } o.cizgi([[lamba, y - h / 2], [lamba, y - h / 2 + 16]], '#8b96ad', 2); if (T < 0.12) o.isik(lamba, y, 2.2); if (!sa) { o.cizgi([[lamba, y], [a, y]], 'rgba(255,244,210,.35)', 2); o.isik(a, y, 1.1); } if (!so) { o.cizgi([[lamba, y], [b, y]], 'rgba(255,244,210,.35)', 2); o.isik(b, y, 1.1); } };
          // İçeriden: vagon duruyor
          const cx = o.sol + o.en * 0.36, w1 = u; vagon(cx, y1, w1, cx, cx - Math.min(T, 1) * u, cx + Math.min(T, 1) * u, T >= 1, T >= 1, 0); o.kisi(cx, y1 + h / 2 - 16, SEN, 0.9); o.yaz('Vagondaki yolcuya göre', o.sol + 40, y1 - h / 2 - 22, { b: 18, k: 600, r: SEN });
          // Perondan: vagon sağa gidiyor
          const s0 = o.sol + 60 + d.yari * u, Tg = Math.min(T, d.on + 0.5), c2 = s0 + v2 * Tg * u, w2 = d.yari * u, tr2 = y2 + h / 2 + 24; o.cizgi([[o.sol, tr2], [o.W, tr2]], '#5b6885', 3); o.kisi(o.sol + 70, tr2 + 46, ARK, 0.9); vagon(c2, y2, w2, s0, s0 - Math.min(T, d.arka) * u, s0 + Math.min(T, d.on) * u, T >= d.arka, T >= d.on, v2); o.kisi(c2, y2 + h / 2 - 16, SEN, 0.9); if (v2 > 0.01) { o.cizgi([[s0, y2 - h / 2], [s0, y2 + h / 2]], 'rgba(255,201,135,.55)', 1.6, [5, 6]); o.yaz('ışığın çıktığı yer', s0, y2 + h / 2 + 62, { h: 'center', b: 14, r: ARK }); } o.yaz('Peronda duran birine göre', o.sol + 40, y2 - h / 2 - 22, { b: 18, k: 600, r: ARK });
          const rx = o.W - 40, sonuc = (y: number, a: string, b: string) => { o.yaz(a, rx, y - 8, { h: 'right', b: 21, k: 650 }); o.yaz(b, rx, y + 18, { h: 'right', b: 16, r: SOLUK }); }; if (T >= 1) sonuc(y1, 'aynı anda', 'iki duvara birden vardı'); if (T >= d.arka && v2 > 0.01 && T < d.on) sonuc(y2, 'önce arka duvar', 'ön duvar ışıktan kaçıyor'); if (T >= d.on) v2 > 0.01 ? sonuc(y2, 'önce arka, sonra ön', 'iki varış aynı anda değil') : sonuc(y2, 'aynı anda', 'vagon duruyor');
          o.ray(v2 / 0.8, v2 < 0.01 ? 'vagon duruyor' : `vagonun hızı, ışığın %${Math.round(v2 * 100)}’${[0, 6, 9].includes(Math.round(v2 * 100) % 10) && Math.round(v2 * 100) % 10 ? 'u' : 'i'}`.replace(/’.$/, ' kadarı')); },
        neyi: (_px, py) => (o.rayda(py) ? 'v' : ''), surukle(_a, px) { v2 = o.rayO(px) * 0.8; if (v2 < 0.015) v2 = 0; }, tus(d) { v2 = kis(v2 + d * 0.05, 0, 0.8); } },
      { // 3 · Sıra kimin için değişir
        imlec: 'grab', ac() { vf = 0.6; },
        ciz(dt) {
          const { x } = o; if (dt) vf = 0.92 * Math.sin(o.t * 0.7); const cx = o.sol + o.en * 0.5, cy = o.ust + o.boy * 0.45, u = Math.min(o.en / 9.6, (o.boy - 90) / 6.6), P = (a: number, b: number): Nokta => [cx + a * u, cy - b * u], L = 2.75, ucgen = (p: Nokta[], r: string) => { x.fillStyle = r; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(...P(...q)) : x.moveTo(...P(...q)))); x.fill(); };
          ucgen([[0, 0], [L, L], [-L, L]], 'rgba(143,208,255,.16)'); ucgen([[0, 0], [L, -L], [-L, -L]], 'rgba(255,201,135,.14)'); for (const s of [-1, 1]) o.cizgi([P(-L, -L * s), P(L, L * s)], ISIK, 2.2); o.yaz('ışık', ...P(L + 0.08, L - 0.1), { b: 15, r: ISIK });
          const [bx, bt] = B, k = sira(bx, bt); o.cizgi([P(-4.5, -4.5 * vf), P(4.5, 4.5 * vf)], '#ffffff', 2.4, [9, 7]);
          o.yaz('buraya yetişebilirsin', ...P(0, L - 0.35), { h: 'center', b: 16, r: SEN }); o.yaz('buradan sana haber gelmiş olabilir', ...P(0, -L + 0.2), { h: 'center', b: 16, r: ARK }); o.daire(...P(0, 0), 8, '#fff'); o.yaz('sen, şimdi', P(0, 0)[0] + 24, P(0, 0)[1] + 6, { b: 16 });
          const t = boost(bx, bt, vf), renk = k === 'gelecek' ? SEN : k === 'gecmis' ? ARK : KOR; o.daire(...P(bx, bt), 11, renk, '#fff', 2.5); o.yaz('olay', P(bx, bt)[0], P(bx, bt)[1] - 20, { h: 'center', b: 17, k: 600 }); if (!elle) o.yaz('tut, gezdir', P(bx, bt)[0], P(bx, bt)[1] + 34, { h: 'center', b: 15, r: SOLUK });
          const y = o.H - 74, ad = Math.abs(vf) < 0.03 ? 'Oturana göre' : `${vf > 0 ? 'Sağa' : 'Sola'}, ışığın %${Math.round(Math.abs(vf) * 100)} hızıyla giden birine göre`; o.yaz(`${ad} olay ${Math.abs(t) < 0.06 ? 'tam şimdi oluyor.' : t > 0 ? 'daha olmadı.' : 'çoktan oldu.'}`, cx, y, { h: 'center', b: o.en < 700 ? 16 : 21, k: 600 });
          o.yaz(k === 'baskasi' ? 'Bu olayın senden önce mi sonra mı olduğu kişiye göre değişiyor. Ama ona ışık bile yetişemez.' : k === 'gelecek' ? 'Bu olay herkese göre senden sonra. Kimse sırayı ters görmüyor.' : 'Bu olay herkese göre senden önce. Kimse sırayı ters görmüyor.', cx, y + 34, { h: 'center', b: o.en < 700 ? 13 : 17, r: k === 'baskasi' ? KOR : YAZI }); },
        neyi(px, py) { const u = Math.min(o.en / 9.6, (o.boy - 90) / 6.6); return Math.hypot(px - o.sol - o.en * 0.5 - B[0] * u, py - o.ust - o.boy * 0.45 + B[1] * u) < 40 ? 'olay' : ''; },
        surukle(_a, px, py) { elle = true; const u = Math.min(o.en / 9.6, (o.boy - 90) / 6.6); B = [kis((px - o.sol - o.en * 0.5) / u, -4.4, 4.4), kis((o.ust + o.boy * 0.45 - py) / u, -3, 3)]; }, tus(d) { B = [B[0], kis(B[1] + d * 0.2, -3, 3)]; } },
    ];
  });
  if (!o) return false; Object.assign(kok, { __do: () => ({ n: o.n + 1, v1, g: kayma(v1), v2, B, k: sira(...B), vf, sol: o.sol }) }); return true;
}
