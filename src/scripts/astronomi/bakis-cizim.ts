// DÜNYA'DAN BAKINCA, çizim (v0.20.2). İki 2B tuval aynı anı gösterir: üstte uzaydan, altta yerden.
// Yalnız değer değişince ya da oynarken çizilir; ekrandan çıkınca ve sekme gizlenince oynatma durur.
import * as B from './bakis.ts';
import { konum, type GezegenId } from './yorunge.ts';
import { cisimBul } from './cisimler.ts';
import { hudYaz } from '../gorsel/hud';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { evreAdi } from '../kuran/astro.ts';
import yildizlar from '../../data/kuran/yildizlar.json';

const D = Math.PI / 180, T = 2 * Math.PI;
const say = (x: number, n = 1) => x.toFixed(n).replace('.', ',').replace('-', '−');
const tarih = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });
const kisa = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'Europe/Istanbul' });
const yazi = (px = 12) => `${px}px "JetBrains Mono Variable", ui-monospace, monospace`;
const SOLUK = '#8e9bb8', METIN = '#dfe7f7', GUNES = '#ffd45e', DUNYA = '#6fb6ff';

type C = CanvasRenderingContext2D;
function top(c: C, x: number, y: number, r: number, renk: string, isik?: number) {
  c.fillStyle = renk;
  c.beginPath(); c.arc(x, y, r, 0, T); c.fill();
  if (isik === undefined) return; // isik: Güneş'in yönü (radyan); öbür yarı gece
  c.fillStyle = 'rgba(2,4,10,0.78)';
  c.beginPath(); c.arc(x, y, r + 0.4, isik + Math.PI / 2, isik + 1.5 * Math.PI); c.fill();
}
function gunes(c: C, x: number, y: number, r: number) {
  const g = c.createRadialGradient(x, y, r * 0.4, x, y, r * 3);
  g.addColorStop(0, '#ffd45ecc'); g.addColorStop(1, '#ffd45e00');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3, 0, T); c.fill();
  top(c, x, y, r, GUNES);
}
const metin = (c: C, s: string, x: number, y: number, renk = METIN, hiza: CanvasTextAlign = 'left', px = 12) => { c.font = yazi(px); c.textAlign = hiza; c.fillStyle = renk; c.fillText(s, x, y); };

/** Ay'ın o andaki yüzü. sag: aydınlık taraf sağda (büyüyen, kuzey yarımküreden). */
function ayYuzu(c: C, x: number, y: number, r: number, uzama: number) {
  top(c, x, y, r, '#2a2f3c');
  const k = Math.cos(uzama * D), sag = uzama < 180;
  c.fillStyle = '#e9e5d8';
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !sag);
  c.ellipse(x, y, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, sag === k > 0);
  c.fill();
}

export function bakisKur(kok: HTMLElement): void {
  const q = <E extends HTMLElement>(s: string) => kok.querySelector<E>(s)!;
  const mod = kok.dataset.mod as 'geri' | 'ay' | 'mevsim';
  const zaman = q<HTMLInputElement>('[data-g="zaman"]');
  const gir = (id: string) => q<HTMLInputElement>(`[data-g="${id}"]`);
  const out = (id: string, s: string) => (q(`[data-o="${id}"]`).textContent = s);
  let bas = 0, sure = 1; // zaman kaydırıcısının kapsadığı aralık (ms)
  let gunBolu = 12; // oynarken saniyede gün

  function tuval(ad: string): [C, number, number] {
    const t = q<HTMLCanvasElement>(`[data-${ad}]`), dpr = Math.min(devicePixelRatio || 1, 2), w = t.clientWidth, h = t.clientHeight;
    if (t.width !== Math.round(w * dpr) || t.height !== Math.round(h * dpr)) { t.width = Math.round(w * dpr); t.height = Math.round(h * dpr); }
    const c = t.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    return [c, w, h];
  }
  const simdi = () => bas + sure * Number(zaman.value);
  const cumle = (s: string) => { const e = q('[data-cumle]'); if (e.textContent !== s) e.textContent = s; };

  // ---------------------------------------------------------------- Geri hareket
  const PAY: Partial<Record<GezegenId, number>> = { mars: 60, jupiter: 50, saturn: 45, venus: 30 };
  const EKLIPTIK = (yildizlar as [number, number, number, number, string?][]).map(([ra, dec, m, , ad]) => [...B.ekliptige(ra, dec), m, ad] as const);
  let gez: GezegenId = 'mars', ters = false, ger = { bas: 0, bit: 0 };
  const iz: { ms: number; l: number; b: number; geri: boolean }[] = [];
  function geriKur(ms: number, yon: 1 | -1 = 1) {
    ger = B.geriHareket(gez, ms, yon);
    const pay = PAY[gez]! * B.GUN;
    bas = ger.bas - pay; sure = ger.bit - ger.bas + 2 * pay;
    gunBolu = sure / B.GUN / 14;
    izKur();
  }
  const bakan = () => (ters ? gez : 'dunya') as GezegenId, hedef = () => (ters ? 'dunya' : gez) as GezegenId;
  function izKur() {
    iz.length = 0;
    const l0 = B.gorunen(bakan(), hedef(), bas + sure / 2).boylam;
    for (let i = 0; i <= 160; i++) { const ms = bas + (sure * i) / 160, g = B.gorunen(bakan(), hedef(), ms); iz.push({ ms, l: l0 + B.sar(g.boylam - l0), b: g.enlem, geri: ms > ger.bas && ms < ger.bit }); }
  }
  const adlar = { bakan: () => cisimBul(bakan()).ad, hedef: () => cisimBul(hedef()).ad };
  function geriCiz() {
    const ms = simdi(), e = konum('dunya', ms), p = konum(gez, ms), k = B.kayma('dunya', gez, ms), rp = cisimBul(gez).renk;
    const [c, w, h] = tuval('ust');
    const a = Math.max(Math.hypot(e[0], e[1]), Math.hypot(...(konum(gez, bas).slice(0, 2) as [number, number])));
    // Karşılaşma sağda kalsın: sahneyi ortadaki Dünya yönüne göre döndür
    const m = konum('dunya', bas + sure / 2), don = -Math.atan2(m[1], m[0]);
    const olc = gez === 'jupiter' || gez === 'saturn' ? (w * 0.72) / (a + 1) : (h * 0.44) / a;
    const ox = gez === 'jupiter' || gez === 'saturn' ? w * 0.16 : w * 0.42, oy = h / 2;
    const yer = (v: readonly number[]) => [ox + olc * (v[0] * Math.cos(don) - v[1] * Math.sin(don)), oy - olc * (v[0] * Math.sin(don) + v[1] * Math.cos(don))] as const;
    const yor = (id: GezegenId, renk: string) => { const P = { venus: 225, dunya: 366, mars: 687, jupiter: 4333, saturn: 10759 }[id as 'mars']; c.strokeStyle = renk + '55'; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i <= 180; i++) { const [x, y] = yer(konum(id, ms + (P * B.GUN * i) / 180)); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); };
    yor('dunya', DUNYA); yor(gez, rp);
    gunes(c, ox, oy, 7);
    const E = yer(e), P = yer(p), [A, H] = ters ? [P, E] : [E, P];
    // Görüş çizgisi: bakandan hedefe, sonra yıldızlara doğru
    const u = Math.hypot(H[0] - A[0], H[1] - A[1]) || 1, dx = (H[0] - A[0]) / u, dy = (H[1] - A[1]) / u, uz = w * 1.5;
    c.strokeStyle = k < 0 ? '#ff9a6b' : '#ffffff99'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(...(A as [number, number])); c.lineTo(...(H as [number, number])); c.stroke();
    c.setLineDash([4, 6]); c.beginPath(); c.moveTo(...(H as [number, number])); c.lineTo(H[0] + dx * uz, H[1] + dy * uz); c.stroke(); c.setLineDash([]);
    for (const [q0, r, renk, ad] of [[E, 6, DUNYA, 'Dünya'], [P, gez === 'jupiter' || gez === 'saturn' ? 9 : 5.5, rp, cisimBul(gez).ad]] as const) { top(c, q0[0], q0[1], r, renk, Math.atan2(oy - q0[1], ox - q0[0])); metin(c, ad, q0[0] + 11, q0[1] - 9, renk); }

    const [g, W, Hh] = tuval('alt');
    const ls = iz.map((i) => i.l), bs = iz.map((i) => i.b);
    const lo = (Math.min(...ls) + Math.max(...ls)) / 2, bo = (Math.min(...bs) + Math.max(...bs)) / 2;
    const s = Math.min((W * 0.8) / (Math.max(...ls) - Math.min(...ls)), (Hh * 0.62) / Math.max(0.5, Math.max(...bs) - Math.min(...bs)), 60);
    const X = (l: number) => W / 2 - (l - lo) * s, Y = (b: number) => Hh / 2 + 6 - (b - bo) * s; // gökyüzünde doğu solda
    for (const [l, b, mag, ad] of EKLIPTIK) {
      const x = X(lo + B.sar(l - lo)), y = Y(b);
      if (x < -9 || x > W + 9 || y < -9 || y > Hh + 9) continue;
      top(g, x, y, Math.max(0.7, 3 - 0.45 * mag), '#dfe7ff');
      if (ad && mag < 2.2) metin(g, ad, x + 7, y + 4, SOLUK, 'left', 11);
    }
    const Yo = Y(0);
    if (Yo > 0 && Yo < Hh) { g.strokeStyle = '#ffd45e33'; g.setLineDash([3, 6]); g.beginPath(); g.moveTo(0, Yo); g.lineTo(W, Yo); g.stroke(); g.setLineDash([]); metin(g, ters ? 'Dünya’nın yörünge düzlemi' : 'Güneş’in yolu (ekliptik)', W - 10, Yo - 5, '#ffd45e88', 'right', 11); }
    for (let i = 1; i < iz.length; i++) {
      const gecti = iz[i].ms <= ms;
      g.strokeStyle = iz[i].geri ? '#ff9a6b' : cisimBul(hedef()).renk; g.globalAlpha = gecti ? 1 : 0.22; g.lineWidth = gecti ? 2.4 : 1.4;
      g.beginPath(); g.moveTo(X(iz[i - 1].l), Y(iz[i - 1].b)); g.lineTo(X(iz[i].l), Y(iz[i].b)); g.stroke();
    }
    g.globalAlpha = 1;
    const v = B.gorunen(bakan(), hedef(), ms);
    top(g, X(lo + B.sar(v.boylam - lo)), Y(v.enlem), 6, cisimBul(hedef()).renk);
    metin(g, '← doğu', 12, Hh - 10, SOLUK); metin(g, 'batı →', W - 12, Hh - 10, SOLUK, 'right');
    g.strokeStyle = SOLUK; g.lineWidth = 1; g.beginPath(); g.moveTo(W / 2 - 2.5 * s, Hh - 14); g.lineTo(W / 2 + 2.5 * s, Hh - 14); g.stroke(); metin(g, '5°', W / 2, Hh - 19, SOLUK, 'center', 11);
    q('[data-alt-ad]').textContent = `${adlar.bakan()}’${ters ? { mars: 'tan', jupiter: 'den', saturn: 'den', venus: 'ten' }[gez as 'mars'] : 'dan'} görünen gökyüzü`;
    hudYaz(kok, { uzak: `${say(v.uzak, 2)} AB`, kay: `${say(Math.abs(k), 2)}°/gün ${k < 0 ? 'geri' : 'ileri'}`, aralik: `${kisa.format(ger.bas)} – ${kisa.format(ger.bit)}` });
    const ic = gez === 'venus' ? 'Venüs' : 'Dünya', dis = gez === 'venus' ? 'Dünya’yı' : `${cisimBul(gez).ad}’${gez === 'mars' ? 'ı' : 'ü'}`;
    cumle(ters ? `Oradan bakan biri de Dünya’yı şu an ${k < 0 ? 'geri' : 'ileri'} giderken görür, hem de aynı hızla: ikisi aynı görüş çizgisinin iki ucunda.` : k < 0 ? `${ic} iç kulvarda ve daha hızlı: şu an ${dis} geçiyor. Görüş çizgisi ters yöne dönüyor, gezegen yıldızların önünde geri kayıyor. Kendisi hiç durmadı.` : 'Görüş çizgisi ileri dönüyor: gezegen yıldızların önünde batıdan doğuya kayıyor.');
  }

  // ---------------------------------------------------------------- Ay
  let dizi: B.Dizilis[] = [];
  const TUT = { yok: ['tutulma yok', '#4a5570'], parcali: ['parçalı tutulma', '#ffb27a'], tam: ['tam tutulma', '#ff6b4a'], halkali: ['halkalı tutulma', '#ffd45e'] } as const;
  function ayCiz() {
    const ms = simdi(), egim = Number(gir('egim').value), d = B.ayDurumu(ms), kat = egim / B.AY_EGIK, b = d.enlem * kat;
    out('egim', `${say(egim, 1)}°`);
    const [c, w, h] = tuval('ust');
    // Solda yukarıdan görünüş, sağda yandan: Ay ekliptiğin altında mı üstünde mi
    const ex = w * 0.27, ey = h * 0.52, R = Math.min(h * 0.34, w * 0.17);
    c.strokeStyle = '#e9e5d833'; c.lineWidth = 1.2; c.beginPath(); c.arc(ex, ey, R, 0, T); c.stroke();
    // Güneş solda; ışınlar soldan sağa
    c.strokeStyle = '#ffd45e44'; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(6, ey + i * h * 0.12); c.lineTo(34, ey + i * h * 0.12); c.stroke(); }
    metin(c, 'Güneş ışığı →', 8, h - 12, '#ffd45eaa', 'left', 11);
    const a = Math.PI + d.uzama * D, mx = ex + R * Math.cos(a), my = ey - R * Math.sin(a);
    top(c, ex, ey, 13, DUNYA, Math.PI); top(c, mx, my, 7, '#e9e5d8', Math.PI);
    metin(c, 'yukarıdan (kuzeyden)', ex, 24, SOLUK, 'center', 11);
    const sx = w * 0.72, L = w * 0.21, kY = (h * 0.34) / 10; // yandan: enlem 10° → 0,34 h
    c.strokeStyle = '#ffd45e55'; c.setLineDash([3, 6]); c.beginPath(); c.moveTo(sx - L - 20, ey); c.lineTo(sx + L + 20, ey); c.stroke(); c.setLineDash([]);
    metin(c, 'yandan; dikey 8 kat abartılı', sx, 24, SOLUK, 'center', 11);
    const golge = (2 * 0.95 * kY); // Dünya'nın gölgesi, Ay'ın uzaklığında ≈ 1,4° genişliğinde
    c.fillStyle = '#00000088'; c.fillRect(sx, ey - golge / 2, L + 20, golge); c.strokeStyle = '#33405e'; c.strokeRect(sx, ey - golge / 2, L + 20, golge);
    top(c, sx, ey, 6, DUNYA, Math.PI);
    const yx = sx - L * Math.cos(d.uzama * D);
    // Bu ayın yolu: yandan bakınca bir elips
    c.strokeStyle = '#e9e5d855'; c.beginPath();
    for (let i = 0; i <= 60; i++) { const q0 = B.ayDurumu(ms + (i / 60 - 0.5) * 29.53 * B.GUN), x = sx - L * Math.cos(q0.uzama * D), y = ey - q0.enlem * kat * kY; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    top(c, yx, ey - b * kY, 5, '#e9e5d8');
    metin(c, 'gölge', sx + L + 14, ey - golge / 2 - 6, SOLUK, 'right', 11);

    const [g, W, H] = tuval('alt');
    const sy = H * 0.42, r = Math.min(H * 0.24, 64);
    ayYuzu(g, W * 0.2, sy + 6, r, d.uzama); metin(g, evreAdi(d.uzama), W * 0.2, sy + r + 28, METIN, 'center', 13);
    // En yakın diziliş: Güneş'in önünden ya da Dünya'nın gölgesinden geçiş, gerçek açılarla
    const z = dizi.reduce((x, y) => (Math.abs(y.ms - ms) < Math.abs(x.ms - ms) ? y : x)), tt = B.tutulma(z, egim), zd = z.durum, cx = W * 0.62, o = (H * 0.33) / 1.6;
    g.save(); g.beginPath(); g.rect(W * 0.4, 0, W * 0.6, H * 0.8); g.clip();
    if (z.tur === 'yeniay') gunes(g, cx, sy + 6, zd.gunesYari * o); else { g.fillStyle = '#3a0f0acc'; g.beginPath(); g.arc(cx, sy + 6, B.golgeYari(zd) * o, 0, T); g.fill(); g.strokeStyle = '#ff6b4a88'; g.stroke(); }
    const zb = zd.enlem * kat, gec = ((ms - z.ms) / B.GUN) * 12.19; // Ay Güneş'e göre günde ≈ 12,2° doğuya
    // Yeniayda yeryüzünde yer değiştirmek Ay'ı en çok bu kadar kaydırır
    const y0 = sy + 6 - zb * o;
    if (z.tur === 'yeniay') { const p = (0.998 * zd.paralaks - 0.0024) * o; g.fillStyle = '#e9e5d814'; g.fillRect(W * 0.4, y0 - p, W * 0.6, 2 * p); }
    g.strokeStyle = '#e9e5d866'; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(W * 0.4, y0); g.lineTo(W, y0); g.stroke(); g.setLineDash([]);
    const X = cx - gec * o;
    top(g, X, y0, zd.ayYari * o, z.tur === 'yeniay' ? '#0b0e18' : '#e9e5d8'); g.strokeStyle = '#e9e5d8'; g.lineWidth = 1; g.beginPath(); g.arc(X, y0, zd.ayYari * o, 0, T); g.stroke();
    g.restore();
    if (Math.abs(zb) * o > H * 0.36) metin(g, `${zb > 0 ? '↑' : '↓'} Ay ${say(Math.abs(zb), 1)}° ${zb > 0 ? 'yukarıdan' : 'aşağıdan'} geçiyor, bu pencerenin dışında`, cx, sy + 6 + (zb > 0 ? -H * 0.21 : H * 0.3), SOLUK, 'center', 12);
    metin(g, `${kisa.format(z.ms)} ${z.tur}: ${TUT[tt][0]}`, cx, 26, TUT[tt][1] === '#4a5570' ? SOLUK : TUT[tt][1], 'center', 13);
    // Yılın bütün yeniay ve dolunayları
    const by = H - 24; let say_ = 0;
    for (const x of dizi) {
      const t = B.tutulma(x, egim), px = 20 + ((W - 40) * (x.ms - bas)) / sure; if (t !== 'yok') say_++;
      g.beginPath(); g.arc(px, by, t === 'yok' ? 4 : 7, 0, T); g.fillStyle = TUT[t][1]; if (x.tur === 'yeniay') g.fill(); else { g.strokeStyle = TUT[t][1]; g.lineWidth = 2; g.stroke(); }
    }
    g.strokeStyle = METIN; g.lineWidth = 1; const ix = 20 + (W - 40) * Number(zaman.value); g.beginPath(); g.moveTo(ix, by - 14); g.lineTo(ix, by + 14); g.stroke();
    metin(g, 'dolu: yeniay · boş: dolunay · büyük ve renkli: tutulma', W - 20, by - 18, SOLUK, 'right', 11);
    hudYaz(kok, { evre: evreAdi(d.uzama), isik: `%${Math.round(d.aydinlik * 100)}`, enlem: `${say(b, 1)}°`, sayi: `${say_} (${dizi.length} diziliş)` });
    cumle(egim < 0.3 ? 'Ay tam Güneş’in yolunda dönseydi her yeniayda Güneş, her dolunayda Ay tutulurdu.' : `Ay’ın yolu ${say(egim, 1)}° yatık. Yeniay ve dolunay her ay oluyor, ama Ay çoğu zaman gölgenin üstünden ya da altından geçiyor. Yalnız yolun ekliptiği kestiği yere denk gelince tutulma var.`);
  }

  // ---------------------------------------------------------------- Mevsimler
  function mevsimCiz() {
    const ms = simdi(), eg = Number(gir('eksen').value), en = Number(gir('enlem').value), L = B.gunesBoylamMs(ms), dik = B.gunesDik(eg, L);
    out('eksen', `${say(eg, 1)}°`); out('enlem', `${say(Math.abs(en), 1)}° ${en > 0 ? 'K' : en < 0 ? 'G' : ''}`);
    const [c, w, h] = tuval('ust');
    const cx = w / 2, cy = h * 0.5, a = w * 0.36, b = h * 0.27;
    c.strokeStyle = '#6fb6ff44'; c.beginPath(); c.ellipse(cx, cy, a, b, 0, 0, T); c.stroke();
    // Dünya'nın yeri: Güneş'in boylamının karşısı. Yaz gündönümünde (L = 90°) solda, kuzey kutbu Güneş'e dönük
    const yer = (l: number) => [cx - a * Math.sin(l * D), cy + b * Math.cos(l * D)] as const;
    for (const [l, ad] of [[0, '20 Mart'], [90, '21 Haziran'], [180, '23 Eylül'], [270, '21 Aralık']] as const) { const [x, y] = yer(l); top(c, x, y, 3, '#51607f'); metin(c, ad, x, y + (l === 180 ? -34 : 44), SOLUK, 'center', 11); }
    gunes(c, cx, cy, 13);
    const [x, y] = yer(L), r = 25, gx = Math.atan2(cy - y, cx - x);
    // Küre: aydınlık yarı Güneş'e bakan taraf. Eksen hep aynı yöne (sağa) yatık.
    top(c, x, y, r, '#4f9be8', gx);
    c.save(); c.translate(x, y); c.rotate(eg * D);
    c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -r - 13); c.lineTo(0, r + 13); c.stroke();
    c.strokeStyle = '#ffffff55'; c.lineWidth = 1; c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke();
    c.strokeStyle = '#ff9a6b'; c.lineWidth = 2; const yy = -r * Math.sin(en * D), xx = r * Math.cos(en * D); c.beginPath(); c.moveTo(-xx, yy); c.lineTo(xx, yy); c.stroke();
    c.restore();
    metin(c, 'K', x + Math.sin(eg * D) * (r + 21), y - Math.cos(eg * D) * (r + 21) + 4, METIN, 'center', 11);

    const [g, W, H] = tuval('alt');
    // Solda ufuk: Güneş'in o günkü yayı. Kuzey yarımkürede güneye, güneyde kuzeye bakılır.
    const orta = en >= 0 ? 180 : 0, gw = W * 0.6, uf = H * 0.84, kx = gw / 360, ky = (uf - 34) / 90;
    const yay = (dk: number, renk: string, kal: number) => { g.strokeStyle = renk; g.lineWidth = kal; let ac = false, ox = 0; g.beginPath(); for (let i = -180; i <= 180; i += 2) { const u = B.gunesYolu(en, dk, i); if (u.yuk < 0) { ac = false; continue; } const X = gw / 2 + B.sar(u.yon - orta) * (en >= 0 ? 1 : 1) * kx, Y = uf - u.yuk * ky; if (ac && Math.abs(X - ox) < gw / 2) g.lineTo(X, Y); else g.moveTo(X, Y); ac = true; ox = X; } g.stroke(); };
    g.fillStyle = '#121a2e'; g.fillRect(0, uf, gw, H - uf);
    yay(eg, '#ffd45e44', 1.4); yay(-eg, '#6fb6ff55', 1.4); yay(dik, GUNES, 2.6);
    const og = B.gunesYolu(en, dik, 0); if (og.yuk > 0) gunes(g, gw / 2 + B.sar(og.yon - orta) * kx, uf - og.yuk * ky, 7);
    for (const [y0, ad] of [[-90, en >= 0 ? 'doğu' : 'batı'], [0, en >= 0 ? 'güney' : 'kuzey'], [90, en >= 0 ? 'batı' : 'doğu']] as const) metin(g, ad, gw / 2 + y0 * kx, H - 10, SOLUK, 'center', 11);
    // Sağda yıl boyunca gün uzunluğu
    const x0 = W * 0.67, x1 = W - 14, yT = 34, yB = uf; const GY = (s: number) => yB - ((yB - yT) * s) / 24;
    g.strokeStyle = '#2b3550'; g.lineWidth = 1; for (const s of [0, 6, 12, 18, 24]) { g.beginPath(); g.moveTo(x0, GY(s)); g.lineTo(x1, GY(s)); g.stroke(); metin(g, String(s), x0 - 6, GY(s) + 4, SOLUK, 'right', 11); }
    g.strokeStyle = '#ff9a6b'; g.lineWidth = 2.2; g.beginPath();
    let uzun = 0, kis = 24;
    for (let i = 0; i <= 180; i++) { const s = B.gunUzunlugu(en, B.gunesDik(eg, B.gunesBoylamMs(bas + (sure * i) / 180))); uzun = Math.max(uzun, s); kis = Math.min(kis, s); const X = x0 + ((x1 - x0) * i) / 180; i ? g.lineTo(X, GY(s)) : g.moveTo(X, GY(s)); }
    g.stroke();
    const s = B.gunUzunlugu(en, dik); top(g, x0 + (x1 - x0) * Number(zaman.value), GY(s), 5, METIN);
    metin(g, 'gün uzunluğu (saat), ocak → aralık', (x0 + x1) / 2, H - 10, SOLUK, 'center', 11);
    const sa = (v: number) => { const dk = Math.round(v * 60); return `${Math.floor(dk / 60)} sa ${dk % 60} dk`; };
    hudYaz(kok, { gun: s === 24 ? 'Güneş batmıyor' : s === 0 ? 'Güneş doğmuyor' : sa(s), ogle: B.ogleYuk(en, dik) > 0 ? `${say(B.ogleYuk(en, dik), 0)}° yüksekte` : 'ufkun altında', uzun: sa(uzun), kisa: sa(kis) });
    cumle(eg < 1 ? 'Eksen dik: her gün her yerde yaklaşık 12 saat. Mevsim yok.' : eg > 60 ? 'Uranüs gibi yan yatmış bir Dünya: kutuplar sırayla aylarca gündüz, aylarca gece.' : `Eksen hep aynı yöne yatık duruyor; değişen, Dünya’nın Güneş’in hangi yanında olduğu. Şu an ${Math.abs(dik) < 2 ? 'iki yarımküre eşit ışık alıyor' : `${dik > 0 ? 'kuzey' : 'güney'} yarımküre Güneş’e dönük`}.`);
  }

  // ---------------------------------------------------------------- Ortak
  const ciz = () => {
    q('[data-tarih]').textContent = tarih.format(simdi());
    zaman.setAttribute('aria-valuetext', tarih.format(simdi()));
    (mod === 'geri' ? geriCiz : mod === 'ay' ? ayCiz : mevsimCiz)();
  };
  const an = Date.now();
  if (mod === 'geri') { geriKur(an); zaman.value = '0.5'; }
  else if (mod === 'ay') { bas = an; sure = 365.25 * B.GUN; dizi = B.dizilisler(bas, bas + sure); gunBolu = 6; zaman.value = String(Math.min(1, Math.max(0, (dizi[0].ms - bas) / sure))); }
  else { const y = new Date(an).getUTCFullYear(); bas = Date.UTC(y, 0, 1); sure = Date.UTC(y + 1, 0, 1) - bas; gunBolu = 26; zaman.value = String((an - bas) / sure); }

  let oynuyor = false, gorunur = true, kare = 0, son = 0;
  const dug = q<HTMLButtonElement>('[data-oynat]');
  const oynat = (a: boolean) => { oynuyor = a; dug.textContent = a ? 'Durdur' : 'Oynat'; dug.setAttribute('aria-pressed', String(a)); uyan(); };
  function dongu(t: number) {
    kare = 0;
    const dt = Math.min(0.05, (t - son) / 1000); son = t;
    let v = Number(zaman.value) + (dt * gunBolu * B.GUN) / sure;
    if (v >= 1) v = 0;
    zaman.step = 'any'; zaman.value = String(v);
    ciz(); uyan();
  }
  function uyan() { if (oynuyor && gorunur && !document.hidden) { if (!kare) { if (!son || performance.now() - son > 200) son = performance.now(); kare = requestAnimationFrame(dongu); } } else if (kare) { cancelAnimationFrame(kare); kare = 0; } }
  dug.addEventListener('click', () => {
    if (!oynuyor && mod === 'geri' && Number(zaman.value) > 0.45 && Number(zaman.value) < 0.55) zaman.value = '0'; // ilmeği baştan göster
    oynat(!oynuyor);
  });
  if (!animAcik()) dug.title = 'Animasyon ayarın kapalı; istersen yine de oynatabilirsin';
  kok.querySelectorAll('input').forEach((g) => g.addEventListener('input', () => { if (g === zaman) oynat(false); ciz(); }));
  kok.querySelectorAll<HTMLButtonElement>('[data-gez]').forEach((b) => b.addEventListener('click', () => { gez = b.dataset.gez as GezegenId; kok.querySelectorAll('[data-gez]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); geriKur(an); zaman.value = '0.5'; ciz(); }));
  const kay = (yon: 1 | -1) => () => { geriKur(yon === 1 ? ger.bit + 5 * B.GUN : ger.bas - 5 * B.GUN, yon); zaman.value = '0.5'; ciz(); };
  kok.querySelector('[data-onceki]')?.addEventListener('click', kay(-1));
  kok.querySelector('[data-sonraki]')?.addEventListener('click', kay(1));
  kok.querySelector('[data-ters]')?.addEventListener('click', (e) => { ters = !ters; (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(ters)); izKur(); ciz(); });
  kok.querySelector('[data-gercek]')?.addEventListener('click', () => { gir('egim').value = '5.145'; ciz(); });
  const boyut = new ResizeObserver(ciz); boyut.observe(q('[data-ust]'));
  const goz = new IntersectionObserver((g) => { gorunur = g[g.length - 1].isIntersecting; uyan(); }); goz.observe(kok);
  document.addEventListener('visibilitychange', uyan);
  ayrilirkenYap(() => { oynuyor = false; uyan(); boyut.disconnect(); goz.disconnect(); document.removeEventListener('visibilitychange', uyan); });
}
