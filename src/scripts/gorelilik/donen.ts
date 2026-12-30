// DÖNEN KARA DELİK: dört adım. 1 elinle döndür (görüntü) · 2 uzay da sürükleniyor · 3 nereye kadar dönebilirsin · 4 filmdeki gezegen.
import { ARK, type Adim, KOR, type Nokta, type Ortam, SEN, SOLUK, anlatimKur, kis, tr } from '../anlatim/temel';
import { type Cisim, G_KM, G_SN, acisal, carpan, dusen, enCok, filmEps, ilerlet, isikCember, kararli, ufuk, yorungeye } from './kerr';
import { kerrGoz } from './kerr-goz';
import { kmYaz } from './zaman-hesap';

const SINIR = 0.998, UZUN = Math.log10(filmEps);
const sure = (sa: number) => { const dk = Math.round(sa * 60); return sa < 48 ? (dk % 60 && sa < 10 ? `${Math.floor(dk / 60)} saat ${dk % 60} dakika` : `${Math.round(sa)} saat`) : sa < 24 * 60 ? `${Math.round(sa / 24)} gün` : sa < 8766 * 2 ? `${Math.round(sa / 730.5)} ay` : `${tr(sa / 8766, sa < 8766 * 6.95 ? 1 : 0)} yıl`; };
const yuzde = (a: number) => `%${tr(a * 100, a > 0.99 && a < 1 ? 1 : 0)}`;

export function kur(kok: HTMLElement, ek: string): boolean {
  let gz: ReturnType<typeof kerrGoz> = null;
  let a1 = 0, a2 = 0.95, a3 = 0, Td = 0, hiz = 0, el: Nokta | null = null, es = 0, f4 = 0, bek = -1;
  let toplar: { c: Cisim; iz: Nokta[] }[] = [], cis: Cisim = yorungeye(9, 0), iz: Nokta[] = [], r0 = 9, tutuk = false; let rekor = 9;
  const ds = kok.querySelector<HTMLButtonElement>('[data-bekle]')!;
  const o = anlatimKur(kok, (o: Ortam): Adim[] => {
    gz = kerrGoz(o.goz);
    const gor = (a: number, tan: number, mx: number, my: number, gez: number | null) => { const k = Math.min(1.5, devicePixelRatio || 1) * o.olcek; gz?.ciz(Math.min(a, SINIR), Td % 9000, tan, mx / o.W, my / o.H, Math.round(o.W * k), Math.round(o.H * k), gez); };
    // Üstten bakış: delik ortada
    let cx = 0, cy = 0, b = 1; const yerles = (R: number, pay = 0) => { cx = o.ox; cy = o.ust + (o.boy - 90 - pay) / 2 + 8; b = (o.boy - 130 - pay) / 2 / R; }, P = (r: number, f: number): Nokta => [cx + Math.cos(f) * r * b, cy - Math.sin(f) * r * b];
    const delik = (a: number, ad = true) => { const { x } = o, R = ufuk(a) * b, g = x.createRadialGradient(cx, cy, R, cx, cy, R * 1.5); g.addColorStop(0, 'rgba(255,170,100,.45)'); g.addColorStop(1, 'rgba(255,138,69,0)'); o.daire(cx, cy, R * 1.5, null); x.fillStyle = g; x.fill(); o.daire(cx, cy, R, '#000', '#ffc08a', 2); if (ad) o.yaz('ufuk', cx, cy + 6, { h: 'center', b: 14, r: KOR }); };
    const izciz = (p: Nokta[], r: string) => { const { x } = o; x.lineWidth = 2.4; x.lineCap = 'round'; x.strokeStyle = r; for (let i = 1; i < p.length; i++) { x.globalAlpha = 0.08 + 0.85 * (i / p.length) ** 2; const [A, B] = [P(...p[i - 1]), P(...p[i])]; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); } x.globalAlpha = 1; };
    const donRay = (a: number) => { o.ray(a / SINIR, a < 0.005 ? 'dönmüyor' : `dönüşü, en yüksek hızın ${yuzde(a)} kadarı`); o.yaz('en hızlı', o.rayB, o.rayY - 24, { h: 'right', b: 16, r: KOR }); };
    const birakTop = (px: number, py: number) => { const r = Math.hypot(px - cx, py - cy) / b, f = Math.atan2(cy - py, px - cx); if (r > ufuk(a2) + 0.6 && r < 11) { toplar.push({ c: dusen(r, f, a2), iz: [[r, f]] }); if (toplar.length > 9) toplar.shift(); } };
    return [
      { // 1 · Elinle döndür
        goz: true, imlec: 'grab', ac() { hiz = 0; },
        ciz(dt) {
          Td += dt * 6; if (!el && hiz) { a1 = kis(a1 + hiz * dt, 0, SINIR); hiz *= Math.exp(-dt * 2.5); if (Math.abs(hiz) < 0.004) hiz = 0; }
          const mx = o.sol + o.en * 0.5, my = o.ust + o.boy * 0.43; gor(a1, 0.5, mx, my, null); o.alt();
          if (a1 < 0.02 && !el) o.yaz('⟶ deliği tut, bu yöne savur', mx, my + 6, { h: 'center', b: 18 }); donRay(a1);
          const s = kararli(a1); o.yaz('diskin iç kenarı merkeze', o.W - 34, o.ust + 76, { h: 'right', r: SOLUK, b: 16 }); o.yaz(kmYaz(s * G_KM), o.W - 34, o.ust + 108, { h: 'right', b: 25, k: 650 }); },
        neyi: (px, py) => (o.rayda(py) ? 'ray' : 'delik'), birak: () => { el = null; }, tus: (d) => { a1 = kis(a1 + d * 0.05, 0, SINIR); },
        surukle(ad, px, py, ilk) { if (ad === 'ray') { a1 = o.rayO(px) * SINIR; hiz = 0; return; } if (ilk) { el = [px, py]; hiz = 0; return; } const d = (px - el![0]) / o.en; a1 = kis(a1 + d * 0.9, 0, SINIR); hiz = kis(hiz * 0.6 + d * 12, -1.2, 1.2); el = [px, py]; } },
      { // 2 · Uzay da sürükleniyor
        imlec: 'crosshair', ac(h) { toplar = []; yerles(8); for (const f of [0.4, 2.5, 4.6]) toplar.push({ c: dusen(7.6, f, a2), iz: [[7.6, f]] }); if (!h) for (const q of toplar) for (let i = 0; i < 160; i++) { ilerlet(q.c, a2, 0.3); q.iz.push([q.c.r, q.c.f]); } },
        ciz(dt) {
          yerles(8); for (let i = 1; i < 24; i++) { const f = (i * Math.PI) / 12; o.cizgi([P(ufuk(a2) + 0.1, f), P(8, f)], 'rgba(255,255,255,.07)', 1); }
          if (a2 > 0.05) { const { x } = o; x.beginPath(); x.arc(cx, cy, 2 * b, 0, 2 * Math.PI); x.arc(cx, cy, ufuk(a2) * b, 2 * Math.PI, 0, true); x.fillStyle = 'rgba(255,138,69,.24)'; x.fill(); o.daire(cx, cy, 2 * b, null, KOR, 1.8, [6, 6]); if (a2 > 0.6) { const q = P(2, 0.62), s: Nokta = [o.W - 40, o.ust + 120]; o.cizgi([q, [s[0] - 6, s[1] + 34]], 'rgba(255,138,69,.6)', 1.4); o.yaz('bu bölgede motorun ne kadar güçlü', s[0], s[1] - 12, { h: 'right', b: 16, r: KOR }); o.yaz('olursa olsun yerinde duramazsın', s[0], s[1] + 12, { h: 'right', b: 16, r: KOR }); } }
          for (const q of toplar) { if (dt) { ilerlet(q.c, a2, dt * 7); const s = q.iz[q.iz.length - 1]; if (Math.hypot(q.c.r * Math.cos(q.c.f) - s[0] * Math.cos(s[1]), q.c.r * Math.sin(q.c.f) - s[0] * Math.sin(s[1])) > 0.12) q.iz.push([q.c.r, q.c.f]); if (q.iz.length > 420) q.iz.shift(); } izciz(q.iz, SEN); }
          delik(a2); for (const q of toplar) o.daire(...P(q.c.r, q.c.f), 6.5, '#fff', SEN, 2);
          donRay(a2); o.yaz('üstten bakış', o.sol + 40, o.ust + 40, { b: 15, r: SOLUK }); if (a2 < 0.02) o.yaz('Dönmüyor: toplar dümdüz düşüyor.', o.W - 40, o.ust + 118, { h: 'right', b: 18, k: 600 }); },
        neyi: (px, py) => (o.rayda(py) ? 'ray' : Math.hypot(px - cx, py - cy) < 9 * b ? 'top' : ''),
        surukle(ad, px, py, ilk) { if (ad === 'ray') { const y = o.rayO(px) * SINIR; if (Math.abs(y - a2) > 1e-4) { a2 = y; toplar = []; for (const f of [0.4, 2.5, 4.6]) toplar.push({ c: dusen(7.6, f, a2), iz: [[7.6, f]] }); } } else if (ilk) birakTop(px, py); },
        tus(d) { a2 = kis(a2 + d * 0.1, 0, SINIR); this.ac!(true); } },
      { // 3 · Nereye kadar dönebilirsin
        ac() { r0 = 9; a3 = 0; cis = yorungeye(9, 0); iz = []; rekor = 9; },
        ciz(dt) {
          yerles(10.5); const s = kararli(a3), u = ufuk(a3), { x } = o; x.beginPath(); x.arc(cx, cy, s * b, 0, 2 * Math.PI); x.arc(cx, cy, u * b, 2 * Math.PI, 0, true); x.fillStyle = 'rgba(255,90,60,.13)'; x.fill(); o.daire(cx, cy, s * b, null, 'rgba(255,120,90,.8)', 1.8, [7, 7]);
          if (!tutuk && dt) { ilerlet(cis, a3, dt * 9); iz.push([cis.r, cis.f]); if (iz.length > 260) iz.shift(); } izciz(iz, SEN); delik(a3);
          const dustu = cis.r < Math.min(r0 * 0.8, s * 0.9), [px, py] = P(tutuk ? r0 : cis.r, cis.f); o.isik(px, py, 1.3, SEN); if (tutuk) o.daire(cx, cy, r0 * b, null, 'rgba(143,208,255,.5)', 1.5);
          if (iz.length < 60 && !tutuk && r0 === 9) o.yaz('gezegeni tut, içeri çek', px + 22, py - 16, { b: 16 });
          o.yaz('üstten bakış', o.sol + 40, o.ust + 40, { b: 15, r: SOLUK }); if (!dustu && !tutuk && r0 >= s) rekor = Math.min(rekor, r0);
          const mx = o.W - 34; o.yaz(tutuk ? 'bırakınca dönmeye başlayacak' : dustu ? 'Düştü. Burada yörünge tutmuyor.' : r0 < s ? 'İçeri kayıyor…' : 'Dönüyor, düşmüyor.', mx, o.ust + 76, { h: 'right', b: 20, k: 600, r: dustu ? KOR : '#fff' }); o.yaz(`merkeze ${kmYaz((tutuk ? r0 : cis.r) * G_KM)}`, mx, o.ust + 104, { h: 'right', b: 16, r: SOLUK });
          o.yaz('tutunduğun en yakın yer', mx, o.ust + 146, { h: 'right', b: 15, r: SOLUK }); o.yaz(kmYaz(rekor * G_KM), mx, o.ust + 172, { h: 'right', b: 20, k: 600, r: SEN });
          donRay(a3); },
        neyi: (px, py) => (o.rayda(py) ? 'ray' : Math.hypot(px - cx, py - cy) < 11 * b ? 'gez' : ''),
        surukle(ad, px, py) { if (ad === 'ray') { a3 = o.rayO(px) * SINIR; r0 = Math.max(r0, ufuk(a3) + 0.05); cis = { ...yorungeye(r0, a3), f: cis.f }; iz = []; } else { tutuk = true; iz = []; r0 = kis(Math.hypot(px - cx, py - cy) / b, ufuk(a3) + 0.05, 10.3); cis.f = Math.atan2(cy - py, px - cx); } },
        birak(ad) { if (ad === 'gez') { tutuk = false; cis = { ...yorungeye(r0, a3), f: cis.f }; iz = []; } }, tus(d) { r0 = kis(r0 + d * 0.3, ufuk(a3) + 0.05, 10.3); cis = { ...yorungeye(r0, a3), f: cis.f }; iz = []; } },
      { // 4 · Filmdeki gezegen
        goz: true, ac() { es = 0; bek = -1; f4 = 0; },
        ciz(dt) {
          const eps = 10 ** (es * UZUN), a = 1 - eps, ag = Math.min(a, SINIR), k = enCok(eps); Td += dt * 6; f4 += dt * 6 * acisal(kararli(ag), ag); if (bek >= 0 && bek < 1) bek = dt ? Math.min(1, bek + dt / 5) : 1;
          const mx = o.sol + o.en * 0.5, my = o.ust + o.boy * 0.47; gor(ag, 0.4, mx, my, f4); o.alt();
          const y0 = o.ust + 62, g = bek < 0 ? 1 : bek; o.kadran(o.sol + 70, y0 + 4, 30, g, SEN); o.yaz('gezegendeki sen', o.sol + 112, y0 - 6, { r: SEN }); o.yaz(bek < 0 || bek >= 1 ? '1 saat' : `${Math.round(g * 60)} dakika`, o.sol + 112, y0 + 24, { b: 25, k: 650 });
          o.kadran(o.sol + 340, y0 + 4, 30, (g * k) % 1, ARK); o.yaz('uzaktaki arkadaşın', o.sol + 382, y0 - 6, { r: ARK }); o.yaz(sure(g * k), o.sol + 382, y0 + 24, { b: 25, k: 650 });
          if (es > 0.985) o.yaz('Filmdeki 1 saat = 7 yıl.', o.sol + 40, y0 + 74, { b: 20, k: 600 }); else if (es * UZUN < -2.8) o.yaz('Gerçek bir gaz diskinin döndürebileceğinden hızlı.', o.sol + 40, y0 + 74, { b: 17, r: KOR });
          const l = -es * UZUN, ad = es < 0.01 ? 'dönmüyor' : l < 3 ? `dönüşü, en yüksek hızın %${tr(a * 100, l < 1 ? 0 : 1)} kadarı` : `en yüksek hıza kalan pay: ${l < 6 ? `${Math.round(10 ** (6 - l)) || 1} milyonda` : l < 9 ? `milyarda` : l < 12 ? `trilyonda` : `yüz trilyonda`} ${tr(l < 6 ? 1 : 10 ** ((l < 9 ? 9 : l < 12 ? 12 : 14) - l), l >= 12 ? 1 : 0)}`;
          o.ray(es, l >= 3 && l < 6 ? `en yüksek hıza kalan pay: milyonda ${Math.round(10 ** (6 - l))}` : ad); const q = Math.log10(1 - SINIR) / UZUN, qx = o.rayA + (o.rayB - o.rayA) * q; o.cizgi([[qx, o.rayY - 8], [qx, o.rayY + 8]], KOR, 3); o.yaz('gerçek diskli deliğin sınırı', qx, o.rayY + 34, { b: 14, r: KOR, h: 'center' }); o.yaz('film', o.rayB, o.rayY + 34, { b: 14, r: KOR, h: 'center' }); ds.textContent = bek >= 0 && bek < 1 ? 'Bekliyorsun…' : '1 saat bekle'; },
        neyi: (_px, py) => (o.rayda(py) ? 'ray' : ''), imlec: 'ew-resize', surukle(_a, px) { es = o.rayO(px); bek = -1; }, tus(d) { es = kis(es + d * 0.04, 0, 1); bek = -1; } },
    ];
  }, { ek, birak: () => gz?.birak() });
  if (!o) return false;
  ds.addEventListener('click', () => { if (bek < 0 || bek >= 1) { bek = 0; o.ciz = true; } }); kok.querySelector('[data-film]')!.addEventListener('click', () => { es = 1; bek = -1; o.ciz = true; });
  kok.querySelector('[data-hizlan]')!.addEventListener('click', () => { a3 = 0.95; if (r0 < ufuk(a3) + 0.05) r0 = 3; cis = { ...yorungeye(r0, a3), f: cis.f }; iz = []; o.ciz = true; });
  Object.assign(kok, { __do: () => ({ n: o.n + 1, a1, a2, a3, r0, r: cis.r, es, bek, top: toplar.map((q) => [+q.c.r.toFixed(2), +q.c.f.toFixed(2)]), sol: o.sol, olcek: o.olcek, isik: isikCember(a3), k: carpan(r0, a3) }) }); return true;
}
