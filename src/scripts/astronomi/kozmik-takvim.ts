// KOZMİK TAKVİM (v0.103.0). Aynı kâğıtta iki takvim: her kare hem bu yılın bir günü hem evrenin 37,8 milyon yılı.
// Dört kat: yıl (12 ay × gün) → gün (24 saat × dakika) → dakika (60 saniye) → saniye (100 parça). Bir karenin içine girince kare büyüyüp kâğıt olur.
// Karelerdeki yıldızların sayısı, evrende o sırada doğan yıldızlarla orantılı (Madau ve Dickinson 2014). Yalnız değişince çizilir; döngü yalnız geçişte döner.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur } from '../sim/dongu';
import { AYLAR, GUN, GUNLER, DK, OLAYLAR, SA, SN, YAS, ayBoyu, cag, coz, gunBasi, olayYasi, parlaklik, simdiYeri, sure, tarih, yasi, yeri, yilMs, yilinGunleri, type Gercek, type Olay } from './kozmik-takvim-hesap';

const ISIK = '#ffcf8f', BENIM = '#86d3ff', SOLUK = '#96a1bb', YAZI = '"Inter Variable", system-ui, sans-serif';
const iki = (n: number, k = 2) => String(n).padStart(k, '0'), kis = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
interface Kat { k: 0 | 1 | 2 | 3; bas: number; sec: number }
interface Kare { x: number; y: number; w: number; h: number }
interface Isaret { t: number; ad: string; o: number; benim?: boolean; olay?: Olay; /** Bugünün göğü: yalnız günün içinde görünür */ gok?: boolean }
interface Not { s: string; m: string }
type Notlar = Record<string, Not[]>;
const ADIM = [GUN, DK, SN, 10], SATIR = [12, 24, 6, 10], SUTUN = [31, 60, 10, 10], ACIKLIK = [0, GUN, DK, SN];

export function kur(kok: HTMLElement) {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(`[data-kt-${s}]`)!, tuval = $<HTMLCanvasElement>('tuval'), x = tuval.getContext('2d'); if (!x) return;
  const ANAHTAR = 'uzayli:takvim'; let notlar: Notlar = {}; try { const v = JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}'); for (const [g, L] of Object.entries(v ?? {})) if (/^\d{4}-\d\d-\d\d$/.test(g) && Array.isArray(L)) { const t = L.filter((n) => typeof n?.m === 'string').map((n) => ({ s: /^\d\d:\d\d$/.test(n.s) ? n.s : '', m: n.m })); if (t.length) notlar[g] = t; } } catch { /* okunamazsa boş başlar */ }
  const sakla = () => { try { localStorage.setItem(ANAHTAR, JSON.stringify(notlar)); } catch { /* saklanamazsa bu sayfalık */ } };
  const s0 = simdiYeri(new Date()); let yil = s0.y, kat: Kat = { k: 0, bas: 0, sec: Math.floor(s0.t / GUN) * GUN }, yigin: Kat[] = [], gercek: Gercek[] = [], isaretler: Isaret[] = [], ustunde: { px: number; py: number } | null = null, W = 1, H = 1, D = 1, bulunan: number | null = null;
  const iso = (t: number) => { const d = tarih(yil, t); return `${yil}-${iki(d.ay + 1)}-${iki(d.gun)}`; };

  function hazirla() {
    const bugun = new Date().getFullYear(); gercek = yilinGunleri(yil);
    isaretler = OLAYLAR.map((o) => ({ t: kis(yeri(yil, olayYasi(o, bugun)), 0, yilMs(yil) - 1), ad: o.ad, o: o.o, olay: o }));
    for (const [g, L] of Object.entries(notlar)) { const [y, a, d] = g.split('-').map(Number); if (y !== yil) continue; for (const n of L) { const [sa, dk] = (n.s || '0:0').split(':').map(Number); isaretler.push({ t: gunBasi(y, a - 1, d) + sa * SA + dk * DK, ad: n.m, o: -1, benim: true }); } }
    for (const e of gercek) if (e.saat) isaretler.push({ t: e.t, ad: e.ad, o: 0, benim: true, gok: true });
    isaretler.sort((a, b) => a.t - b.t);
  }

  // ---- Yerleşim ----
  const SOL = [96, 84, 110, 110], UST = 8, SAG = 14, sutun = (k: Kat) => SUTUN[k.k], satir = (k: Kat) => SATIR[k.k];
  const eb = (k: Kat) => ({ w: (W - SOL[k.k] - SAG) / sutun(k), h: (H - UST - 6) / satir(k) });
  function kare(k: Kat, t: number): Kare & { s: number; c: number } { const { w, h } = eb(k); let s: number, c: number; if (k.k === 0) { const d = tarih(yil, t); s = d.ay; c = d.gun - 1; } else { const i = Math.floor((t - k.bas) / ADIM[k.k] + 1e-9); s = Math.floor(i / sutun(k)); c = i % sutun(k); } return { x: SOL[k.k] + c * w, y: UST + s * h, w, h, s, c }; }
  /** Zamanın kâğıttaki tam yeri */
  const nokta = (k: Kat, t: number) => { const q = kare(k, t), b = k.k === 0 ? Math.floor(t / GUN) * GUN : k.bas + Math.floor((t - k.bas) / ADIM[k.k] + 1e-9) * ADIM[k.k]; return { x: q.x + ((t - b) / ADIM[k.k]) * q.w, y: q.y, h: q.h, s: q.s }; };
  function neresi(px: number, py: number): number | null { const { w, h } = eb(kat), c = Math.floor((px - SOL[kat.k]) / w), s = Math.floor((py - UST) / h); if (c < 0 || s < 0 || c >= sutun(kat) || s >= satir(kat)) return null; if (kat.k === 0) return c < ayBoyu(yil, s) ? gunBasi(yil, s, c + 1) : null; return kat.bas + (s * sutun(kat) + c) * ADIM[kat.k]; }
  const son = (k: Kat) => (k.k ? k.bas + ACIKLIK[k.k] : yilMs(yil)), icinde = (a: number, b: number) => isaretler.filter((i) => i.t >= a && i.t < b && (!i.gok || kat.k === 1));

  // ---- Çizim ----
  function yaz(c: CanvasRenderingContext2D, s: string, a: number, b: number, boy: number, renk: string, kalin = 400, h: CanvasTextAlign = 'left', dis = true) { c.font = `${kalin} ${boy}px ${YAZI}`; c.textAlign = h; if (dis) { c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(7,9,20,.92)'; c.strokeText(s, a, b); } c.fillStyle = renk; c.fillText(s, a, b); }
  function yildizlar(c: CanvasRenderingContext2D, q: Kare, t: number, i: number) {
    const p = parlaklik(yasi(yil, t + GUN / 2)); if (!p) return; let r = (i * 7919 + 101) % 2147483647; const rs = () => ((r = (r * 16807) % 2147483647) / 2147483647); for (let j = 0; j < 4; j++) rs();
    c.fillStyle = `rgba(255,190,120,${0.1 * p})`; c.fillRect(q.x, q.y, q.w + 0.5, q.h); const n = 42 * p, N = Math.floor(n) + (rs() < n % 1 ? 1 : 0);
    for (let j = 0; j < N; j++) { const a = q.x + rs() * q.w, b = q.y + rs() * q.h, u = rs(), R = 0.45 + 0.95 * u * u * u; c.fillStyle = `rgba(${u > 0.8 ? '200,222,255' : '255,232,200'},${0.3 + 0.6 * rs()})`; c.beginPath(); c.arc(a, b, R, 0, 7); c.fill(); }
  }
  function ciz(c: CanvasRenderingContext2D, k: Kat) {
    c.clearRect(0, 0, W, H); const { w, h } = eb(k), sag = W - SAG, bas = k.bas, sonu = son(k);
    if (k.k === 0) {
      for (let g = 0, i = 0; g < yilMs(yil); g += GUN, i++) yildizlar(c, kare(k, g), g, i);
      for (let a = 0; a < 12; a++) { const y = UST + a * h; if (a) { c.fillStyle = '#ffffff12'; c.fillRect(SOL[0], y, sag - SOL[0], 1); } yaz(c, AYLAR[a], SOL[0] - 14, y + h / 2 + 6, 17, '#dfe5f3', 500, 'right', false); }
      const ay = new Map<number, string>(); for (const g of gercek) { const d = Math.floor(g.t / GUN); if (g.tur === 'dolunay' || g.tur === 'yeniay') ay.set(d, g.tur); }
      for (let g = 0; g < yilMs(yil); g += GUN) { const q = kare(k, g), d = tarih(yil, g), hs = d.hafta === 0 || d.hafta === 6, tatil = gercek.some((e) => e.tur === 'tatil' && e.t === g); yaz(c, String(d.gun), q.x + 5, q.y + 15, 13, tatil ? '#ff9d8a' : hs ? '#8fa0c4' : '#dfe5f3', tatil ? 700 : 500); const m = ay.get(g / GUN); if (m) { c.beginPath(); c.arc(q.x + (d.gun > 9 ? 26.5 : 18.5), q.y + 10.5, 3.3, 0, 7); if (m === 'dolunay') { c.fillStyle = '#fff'; c.fill(); } else { c.strokeStyle = '#9fb0d6'; c.lineWidth = 1.3; c.stroke(); } } if (gercek.some((e) => e.tur === 'gok' && Math.floor(e.t / GUN) * GUN === g)) { c.fillStyle = BENIM; c.fillRect(q.x + 5, q.y + 19, 12, 1.8); } }
    } else {
      const N = satir(k), C = sutun(k), d = tarih(yil, bas);
      for (let s = 0; s < N; s++) { const y = UST + s * h; c.fillStyle = s % 2 ? '#ffffff05' : '#ffffff0b'; c.fillRect(SOL[k.k], y, sag - SOL[k.k], h); yaz(c, k.k === 1 ? `${iki(s)}:00` : k.k === 2 ? `${iki(d.sa)}:${iki(d.dk)}:${iki(s * 10)}` : `,${s}0`, SOL[k.k] - 14, y + (k.k === 1 ? h / 2 + 5 : 22), k.k === 1 ? 15 : 16, '#dfe5f3', 500, 'right', false); for (let i = 1; i < C; i++) { const buyuk = k.k > 1 || i % 15 === 0; c.fillStyle = buyuk ? '#ffffff2a' : '#ffffff12'; c.fillRect(SOL[k.k] + i * w, y + (buyuk ? 0 : h - 5), 1, buyuk ? h : 5); } }
      if (k.k > 1) for (let i = 0; i < N * C; i++) { const q = kare(k, bas + i * ADIM[k.k]); yaz(c, k.k === 2 ? iki(i) : `,${iki(i)}`, q.x + 7, q.y + 20, 14, SOLUK, 400, 'left', false); }
    }
    // Olaylar: aynı karede birden çoksa kare bir demet olur
    const S = satir(k), dolu: [number, number][][] = Array.from({ length: S }, () => []), demet = new Map<number, Isaret[]>(); for (const i of isaretler) { if (i.t < bas || i.t >= sonu || (i.gok && k.k !== 1)) continue; const a = k.k === 0 ? Math.floor(i.t / GUN) * GUN : bas + Math.floor((i.t - bas) / ADIM[k.k] + 1e-9) * ADIM[k.k]; demet.set(a, [...(demet.get(a) ?? []), i]); }
    const L = [...demet].map(([a, v]) => { const b = [...v].sort((p, q) => p.o - q.o)[0]; return { a, v, b }; }).sort((p, q) => p.b.o - q.b.o), boy = k.k === 1 ? 14 : 15;
    for (const { v } of L) for (const i of v) { const n = nokta(k, i.t), y = k.k === 1 ? n.y + n.h / 2 : n.y + n.h - 13; c.beginPath(); c.arc(n.x, y, i.benim ? 4.2 : 3.6, 0, 7); c.fillStyle = i.benim ? BENIM : ISIK; c.fill(); dolu[n.s].push([n.x - 5, n.x + 5]); }
    // Ad noktanın sağına, olmazsa soluna; o da doluysa bir üst satıra (günün içinde boşsa bir önceki saate)
    for (const { v, b } of L) {
      const xs = v.map((i) => nokta(k, i.t).x), n = nokta(k, b.t), alt = k.k === 1 ? n.y + n.h / 2 + 5 : n.y + n.h - 8, sagX = Math.max(...xs) + 9, solX = Math.min(...xs) - 9; c.font = `600 ${boy}px ${YAZI}`;
      const kisa = b.ad.length > 34 ? b.ad.slice(0, 32).trimEnd() + '…' : b.ad, ad = v.length > 3 ? `${v.length} olay` : v.length > 1 ? `${kisa} +${v.length - 1}` : kisa, en = c.measureText(ad).width, ust = k.k === 1 ? n.s - 1 : n.h > 50 ? S + n.s : -1;
      const bos = (p: number, s: number) => p >= SOL[k.k] && p + en <= W - 4 && !(dolu[s] ??= []).some(([a, e]) => p < e + 3 && p + en > a - 3), orta = kis(n.x - 6, SOL[k.k], W - en - 6);
      const yer: [number, number, number] | null = bos(sagX, n.s) ? [sagX, alt, n.s] : bos(solX - en, n.s) ? [solX - en, alt, n.s] : ust >= 0 && bos(orta, ust) ? [orta, alt - (k.k === 1 ? n.h : 17), ust] : ust >= 0 && bos(Math.min(...xs) + 6 - en, ust) ? [Math.min(...xs) + 6 - en, alt - (k.k === 1 ? n.h : 17), ust] : null;
      if (!yer) continue; yaz(c, ad, yer[0], yer[1], boy, b.benim ? BENIM : ISIK, 600); dolu[yer[2]].push([yer[0], yer[0] + en]);
    }
  }
  function ustCiz() { // seçim, şu an, aranan yer, imlecin altı
    const q = kare(kat, kat.sec); x!.strokeStyle = '#fff'; x!.lineWidth = 2; x!.beginPath(); x!.roundRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2, 4); x!.stroke();
    const s = simdiYeri(new Date()), cubuk = (t: number, r: string, ad: string) => { if (t < kat.bas || t >= son(kat)) return; const n = nokta(kat, t); x!.fillStyle = r; x!.fillRect(n.x - 1.25, n.y, 2.5, n.h); x!.beginPath(); x!.arc(n.x, n.y + 2, 4.5, 0, 7); x!.fill(); if (ad) yaz(x!, ad, n.x + (n.x > W - 130 ? -9 : 9), n.y + Math.min(n.h - 5, n.h > 40 ? 34 : n.h / 2 + 5), 14, r, 650, n.x > W - 130 ? 'right' : 'left'); };
    if (s.y === yil) cubuk(s.t, BENIM, kat.k === 1 ? 'şu an' : ''); if (bulunan !== null) cubuk(bulunan, '#ff8a6b', kat.k ? 'burada' : '');
    if (ustunde && !gecis) { const t = neresi(ustunde.px, ustunde.py); if (t !== null) { const e = kare(kat, t); x!.fillStyle = '#ffffff1c'; x!.fillRect(e.x, e.y, e.w, e.h); const v = icinde(t, t + ADIM[kat.k]), m = v.length ? v.slice(0, 2).map((i) => i.ad).join(', ') + (v.length > 2 ? ` ve ${v.length - 2} olay daha` : '') : kat.k === 0 ? `${sure(YAS - yasi(yil, t))} önce` : ''; if (m) { x!.font = `600 15px ${YAZI}`; const en = x!.measureText(m).width + 20, a = kis(e.x + e.w / 2 - en / 2, 4, W - en - 4), b = e.y > 40 ? e.y - 32 : e.y + e.h + 6; x!.fillStyle = '#18203a'; x!.beginPath(); x!.roundRect(a, b, en, 28, 6); x!.fill(); yaz(x!, m, a + 10, b + 19, 15, '#fff', 600, 'left', false); } } }
  }
  const sayfa = () => { const k = document.createElement('canvas'); k.width = tuval.width; k.height = tuval.height; const c = k.getContext('2d')!; c.setTransform(D, 0, 0, D, 0, 0); return { k, c }; };
  let kagit = sayfa(), gecis: { o: number; eski: HTMLCanvasElement; q: Kare; ice: boolean } | null = null;
  function goster() {
    x!.setTransform(D, 0, 0, D, 0, 0); x!.clearRect(0, 0, W, H);
    if (gecis) { const e = gecis.o * gecis.o * (3 - 2 * gecis.o), p = gecis.ice ? e : 1 - e, { q } = gecis, buyuk = gecis.ice ? gecis.eski : kagit.k, kucuk = gecis.ice ? kagit.k : gecis.eski; // büyük kâğıtta kare q, küçük kâğıdın tamamı oluyor
      const r: Kare = { x: q.x * (1 - p), y: q.y * (1 - p), w: q.w + (W - q.w) * p, h: q.h + (H - q.h) * p }, sx = r.w / q.w, sy = r.h / q.h; x!.globalAlpha = 1 - p; x!.drawImage(buyuk, r.x - q.x * sx, r.y - q.y * sy, W * sx, H * sy); x!.globalAlpha = kis(p * 1.6, 0, 1); x!.fillStyle = '#070914'; x!.fillRect(r.x, r.y, r.w, r.h); x!.drawImage(kucuk, r.x, r.y, r.w, r.h); x!.globalAlpha = 1; return; }
    x!.drawImage(kagit.k, 0, 0, W, H); ustCiz();
  }
  const dongu = donguKur({ eleman: tuval, otomatik: false, adim(dt) { if (gecis) { gecis.o += dt / 0.55; if (gecis.o >= 1) gecis = null; } goster(); if (!gecis) dongu.durdur(); } });
  function yenile() { ciz(kagit.c, kat); goster(); }
  function gecir(yeni: Kat, ice: boolean) { const eski = kagit.k, q = ice ? kare(kat, yeni.bas) : kare(yeni, kat.bas); kat = yeni; kagit = sayfa(); ciz(kagit.c, kat); ustunde = null; yaprak(); if (animAcik()) { gecis = { o: 0, eski, q, ice }; dongu.baslat(); } goster(); }
  /** Seçili karenin içine gir */
  function gir(t = kat.sec) { if (kat.k === 3 || gecis) return; const k = (kat.k + 1) as Kat['k'], v = icinde(t, t + ADIM[kat.k]), ilk = [...v].sort((a, b) => a.o - b.o)[0], s = simdiYeri(new Date()), h = bulunan !== null && bulunan >= t && bulunan < t + ADIM[kat.k] ? bulunan : ilk?.t ?? (s.y === yil && s.t >= t && s.t < t + ADIM[kat.k] ? s.t : t); kat.sec = t; yigin.push(kat); gecir({ k, bas: t, sec: t + Math.floor((h - t) / ADIM[k] + 1e-9) * ADIM[k] }, true); }
  function cik(n = yigin.length - 1) { if (gecis || n < 0 || !yigin[n]) return; const h = yigin[n]; yigin = yigin.slice(0, n); if (kat.k - h.k > 1) kat = { ...kat, bas: h.sec }; gecir(h, false); }
  function sec(t: number) { kat.sec = t; yaprak(); goster(); }

  // ---- Yaprak ----
  const el = (t: string, m = '', s = '') => { const e = document.createElement(t); if (m) e.textContent = m; if (s) e.className = s; return e; };
  const saatYaz = (t: number, k = kat.k) => { const d = tarih(yil, t), ms = ((t % SN) + SN) % SN; return k === 0 ? `${iki(d.sa)}:${iki(d.dk)}` : k === 1 ? `${iki(d.sa)}:${iki(d.dk)}` : `${iki(d.sa)}:${iki(d.dk)}:${iki(d.sn)}${k === 3 ? `,${iki(Math.floor(ms / 10))}` : ''}`; }, gunYaz = (t: number) => { const d = tarih(yil, t); return `${d.gun} ${AYLAR[d.ay]}`; };
  function yaprak() {
    const t = kat.sec, b = t + ADIM[kat.k], d = tarih(yil, t), y0 = yasi(yil, t), y1 = yasi(yil, b), v = icinde(t, b).filter((i) => i.olay);
    $('baslik').textContent = kat.k === 0 ? `${gunYaz(t)} ${GUNLER[d.hafta]}` : `${gunYaz(t)} ${saatYaz(t)}`;
    $('yas').textContent = `Evren ${t === 0 ? 'doğuyor' : `${sure(y0)} yaşında`.replace(' yıl yaşında', ' yaşında')}, bugünden ${sure(YAS - y0)} önce. ${cag((y0 + y1) / 2)}`;
    const g = $('gir'); g.hidden = kat.k === 3; g.textContent = ['Bu günün içine gir', 'Bu dakikanın içine gir', 'Bu saniyenin içine gir', ''][kat.k];
    const ev = $('evren'); ev.replaceChildren(); for (const { olay: o, t: z } of v) { const k = el('article', '', 'kt-olay'), yas = olayYasi(o!, new Date().getFullYear()); k.append(el('strong', o!.ad), el('span', `${saatYaz(z, z > yilMs(yil) - DK ? (z > yilMs(yil) - 2 * SN ? 3 : 2) : 1)} · ${o!.yil ? (o!.yil < 0 ? `MÖ ${-o!.yil}` : String(o!.yil)) : o!.yas !== undefined ? (o!.yas ? `büyük patlamadan ${sure(o!.yas)} sonra` : 'zamanın başı') : `${sure(YAS - yas)} önce`}${o!.yaklasik ? ', yaklaşık' : ''}`), el('p', o!.cumle)); const kay = el('small', o!.kaynak); k.append(kay); if (o!.url) { const a = el('a', 'Sitede gör') as HTMLAnchorElement; a.href = o!.url; kay.append(' · ', a); } ev.append(k); }
    // Günün bu yılki hâli yalnız yılın ve günün içinde anlamlı
    const gk = $('gunluk'); gk.hidden = kat.k > 1; if (kat.k < 2) {
      const gun = Math.floor(t / GUN) * GUN, G = $('gercek'); G.replaceChildren(...gercek.filter((e) => Math.floor(e.t / GUN) * GUN === gun).map((e) => el('li', e.saat ? `${e.ad}, ${e.saat}` : e.tur === 'gok' ? `${e.ad} (gecesi, ±1 gün)` : e.ad)));
      const ad = iso(gun), N = $('notlar'); N.replaceChildren(...(notlar[ad] ?? []).map((n, i) => { const li = el('li'), sil = el('button', '×') as HTMLButtonElement; sil.type = 'button'; sil.setAttribute('aria-label', `Notu sil: ${n.m}`); sil.addEventListener('click', () => { notlar[ad].splice(i, 1); if (!notlar[ad].length) delete notlar[ad]; sakla(); hazirla(); yenile(); yaprak(); }); li.append(el('span', n.s ? `${n.s} ${n.m}` : n.m), sil); return li; }));
      const s = simdiYeri(new Date()), bug = `${s.y}-${iki(tarih(s.y, s.t).ay + 1)}-${iki(tarih(s.y, s.t).gun)}`, Y = $('yakin'); Y.replaceChildren(); const sira = Object.keys(notlar).filter((k) => k >= bug && k !== ad).sort().flatMap((k) => notlar[k].map((n) => ({ k, n }))).slice(0, 4);
      if (sira.length) { const u = el('ul'); for (const { k, n } of sira) { const [yy, aa, gg] = k.split('-').map(Number), li = el('li'), bt = el('button', `${gg} ${AYLAR[aa - 1]}${yy !== yil ? ` ${yy}` : ''}: ${n.m}`, 'kt-git') as HTMLButtonElement; bt.type = 'button'; bt.addEventListener('click', () => gune(yy, gunBasi(yy, aa - 1, gg))); li.append(bt); u.append(li); } Y.append(el('h3', 'Yaklaşan notların'), u); }
    }
    const iz = $('iz'), dg = (m: string, f: () => void, s = '', ad = '') => { const e = el('button', m, s) as HTMLButtonElement; e.type = 'button'; if (ad) e.setAttribute('aria-label', ad); e.addEventListener('click', f); return e; }; iz.replaceChildren();
    if (kat.k === 0) iz.append(dg('‹', () => yilaGec(yil - 1), 'kt-ok', 'Önceki yıl'), el('b', String(yil)), dg('›', () => yilaGec(yil + 1), 'kt-ok', 'Sonraki yıl'));
    else { const P = [...yigin, kat]; P.forEach((p, i) => { const m = p.k === 0 ? String(yil) : p.k === 1 ? gunYaz(p.bas) : saatYaz(p.bas, p.k === 2 ? 1 : 2); if (i) iz.append(el('i', '›')); iz.append(i < P.length - 1 ? dg(m, () => cik(i)) : el('b', m)); }); }
    const yy = (n: number) => sure((n / yilMs(yil)) * YAS); $('olcek').textContent = [`1 gün = ${yy(GUN)}. Yıldızların sıklığı, evrende o gün doğan yıldızların sıklığı. ● dolunay  ○ yeniay`, `1 saat = ${yy(SA)}, 1 dakika = ${yy(DK)}`, `1 saniye = ${yy(SN)}`, `Her kare saniyenin yüzde biri: ${yy(10)}. 80 yıllık bir ömür ${((80 / YAS) * yilMs(yil) / SN).toFixed(2).replace('.', ',')} saniye.`][kat.k];
  }
  function gune(y: number, t: number) { if (gecis) return; yil = y; yigin = []; kat = { k: 0, bas: 0, sec: Math.floor(t / GUN) * GUN }; hazirla(); yenile(); yaprak(); }
  const yilaGec = (y: number) => { const d = tarih(yil, kat.sec); gune(y, gunBasi(y, d.ay, Math.min(d.gun, ayBoyu(y, d.ay)))); };

  // ---- Girdiler ----
  const yer = (e: MouseEvent) => { const b = tuval.getBoundingClientRect(); return { px: e.clientX - b.left, py: e.clientY - b.top }; };
  tuval.addEventListener('pointermove', (e) => { if (gecis) return; ustunde = yer(e); tuval.style.cursor = neresi(ustunde.px, ustunde.py) === null ? '' : 'pointer'; goster(); }); tuval.addEventListener('pointerleave', () => { ustunde = null; if (!gecis) goster(); });
  tuval.addEventListener('click', (e) => { if (gecis) return; const p = yer(e), t = neresi(p.px, p.py); if (t === null) return; if (t === kat.sec && e.detail < 2) return; sec(t); }); tuval.addEventListener('dblclick', (e) => { const p = yer(e), t = neresi(p.px, p.py); if (t !== null) gir(t); });
  let birik = 0, sonT = 0; tuval.addEventListener('wheel', (e) => { e.preventDefault(); if (gecis || e.timeStamp - sonT < 700) { birik = 0; return; } birik += e.deltaY; if (Math.abs(birik) < 110) return; const ice = birik < 0; birik = 0; sonT = e.timeStamp; if (ice) { const p = yer(e), t = neresi(p.px, p.py); if (t !== null) gir(t); } else cik(); }, { passive: false });
  tuval.addEventListener('keydown', (e) => { const A = ADIM[kat.k], y = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; let t = kat.sec; if (y) t += y * A; else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { const d = e.key === 'ArrowUp' ? -1 : 1; if (kat.k === 0) { const q = tarih(yil, t), a = q.ay + d; if (a >= 0 && a < 12) t = gunBasi(yil, a, Math.min(q.gun, ayBoyu(yil, a))); } else t += d * sutun(kat) * A; } else if (e.key === 'Enter') gir(); else if (e.key === 'Escape' || e.key === 'Backspace') { if (!yigin.length) return; cik(); } else return; e.preventDefault(); e.stopPropagation(); if (t !== kat.sec && t >= kat.bas && t < son(kat) && !gecis) sec(t); });
  $('gir').addEventListener('click', () => gir()); $('simdi').addEventListener('click', () => { const s = simdiYeri(new Date()); bulunan = null; gune(s.y, s.t); });
  $<HTMLFormElement>('ara').addEventListener('submit', (e) => { e.preventDefault(); if (gecis) return; const g = (e.currentTarget as HTMLElement).querySelector('input')!, o = coz(g.value, new Date().getFullYear()); g.setCustomValidity(o === null ? 'Örnek: 66 milyon yıl önce, MÖ 3200, 1969' : ''); if (o === null) { g.reportValidity(); return; } const t = kis(yeri(yil, YAS - o), 0, yilMs(yil) - 1); bulunan = t; gune(yil, t); });
  $('ara').querySelector('input')!.addEventListener('input', (e) => (e.target as HTMLInputElement).setCustomValidity(''));
  $<HTMLFormElement>('not').addEventListener('submit', (e) => { e.preventDefault(); const [s, m] = (e.currentTarget as HTMLElement).querySelectorAll('input'), y = m.value.trim(); if (!y) return; const ad = iso(Math.floor(kat.sec / GUN) * GUN); notlar[ad] = [...(notlar[ad] ?? []), { s: s.value, m: y }].sort((a, b) => a.s.localeCompare(b.s)); s.value = m.value = ''; sakla(); hazirla(); yenile(); yaprak(); });

  // ---- Canlı sayaç: takvimde bir saniye, evrende 437 yıl ----
  const canli = $('canli'); let sonDk = -1; const say = () => { if (document.hidden) return; const s = simdiYeri(new Date()); canli.textContent = `evren ${Math.floor(yasi(s.y, s.t)).toLocaleString('tr-TR')} yaşında`; const d = Math.floor(s.t / (kat.k > 1 ? SN : DK)); if (d !== sonDk) { sonDk = d; if (!gecis) goster(); } };
  let sayac = 0; const kurSayac = () => { clearInterval(sayac); sayac = window.setInterval(say, animAcik() ? 100 : 1000); }; kurSayac(); ayarDegisince(kurSayac);
  function boyut() { W = tuval.clientWidth || 1; H = tuval.clientHeight || 1; D = Math.min(2, devicePixelRatio || 1); tuval.width = Math.round(W * D); tuval.height = Math.round(H * D); gecis = null; kagit = sayfa(); yenile(); }
  hazirla(); const ro = new ResizeObserver(boyut); ro.observe(tuval); boyut(); yaprak(); say(); document.fonts?.ready.then(() => { if (kok.isConnected) yenile(); });
  ayrilirkenYap(() => { clearInterval(sayac); ro.disconnect(); });
  Object.assign(kok, { __kt: { durum: () => ({ k: kat.k, bas: kat.bas, sec: kat.sec, yil, gecis: !!gecis }), ekran: (t: number) => { const q = kare(kat, t), b = tuval.getBoundingClientRect(); return [b.left + q.x + q.w / 2, b.top + q.y + q.h / 2]; } } });
}
