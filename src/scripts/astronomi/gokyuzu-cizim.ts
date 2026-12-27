// GÖKYÜZÜ, çizim ve arayüz (v0.23.0). Hesap gokyuzu.ts ve oz-hareket.ts'te. 2B tuval; yalnız bir şey değişince ya da oynarken çizilir.
import * as G from './gokyuzu.ts';
import { ozTabloKur, ozUygula, yilYazisi, type OzTablo } from './oz-hareket.ts';
import { type GezegenId, type V3 } from './yorunge.ts';
import { cisimBul } from './cisimler.ts';
import { TAKIMLAR, YERLER, type Yer } from '../../data/astronomi/takimyildizlar.ts';
import { hudYaz } from '../gorsel/hud';
import { sozlukRenkleri } from '../gorsel/renkler';
import { gecisYap, type Gecis } from '../sahne3b/gecis';
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';

const T = 2 * Math.PI, D = Math.PI / 180;
const YAZI = '"JetBrains Mono Variable", ui-monospace, monospace';
const say = (x: number, n = 0) => x.toFixed(n).replace('.', ',').replace('-', '−');
const iy = (x: number) => `${Math.round(x < 100 ? x : x < 1000 ? Math.round(x / 5) * 5 : Math.round(x / 50) * 50).toLocaleString('tr-TR')} ışık yılı`;
/** Türkçe adla birlikte Latince parlak yıldız adı; adı yoksa Yunan harfi. */
interface Yildiz { v: V3; kadir: number; renk: string; iy: number; takim: number; ad: string; harf: string }
interface Veri { takim: string[]; yildiz: number[]; ad: Record<string, [string, string]>; cizgi: Record<string, number[][]> }
interface Takim { k: string; tr: string; la: string; orta: V3; dec: [number, number]; ys: number[]; yari: number }

/** B−V rengi → ekrandaki renk (mavi-beyazdan turuncuya) */
const RENKLER: [number, string][] = [[-0.1, '#aac4ff'], [0.15, '#cfdcff'], [0.45, '#f5f4ff'], [0.75, '#fff1d8'], [1.15, '#ffd9a6'], [9, '#ffb983']];
const GEZ: GezegenId[] = ['merkur', 'venus', 'mars', 'jupiter', 'saturn'];
let veriSozu: Promise<Veri> | null = null;
let hizSozu: Promise<{ hiz: number[] }> | null = null;

export async function gokyuzuKur(kok: HTMLElement): Promise<void> {
  const q = <E extends HTMLElement>(s: string) => kok.querySelector<E>(s)!;
  const cumle = q('[data-cumle]');
  let ayrildi = false;
  ayrilirkenYap(() => { ayrildi = true; });
  let ham: Veri;
  try { ham = await (veriSozu ??= fetch(kok.dataset.veri!).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })); } catch { veriSozu = null; cumle.textContent = 'Yıldız verisi yüklenemedi. Sayfayı yenile.'; return; }
  if (ayrildi) return;
  const RS = sozlukRenkleri();
  const Y: Yildiz[] = [];
  for (let i = 0; i * 6 < ham.yildiz.length; i++) {
    const [ra, dec, m, ci, pc, tk] = ham.yildiz.slice(6 * i, 6 * i + 6);
    Y.push({ v: G.yon(ra / 1000, dec / 1000), kadir: m / 100, renk: RENKLER.find((r) => ci / 100 < r[0])![1], iy: (pc / 10) * G.PC_IY, takim: tk, ad: ham.ad[i]?.[0] ?? '', harf: ham.ad[i]?.[1] ?? '' });
  }
  const v0: V3[] = Y.map((y) => [y.v[0], y.v[1], y.v[2]]);
  const iy0 = Float64Array.from(Y, (y) => y.iy);
  const takimlar: Takim[] = ham.takim.map((k) => {
    const ys = [...new Set(ham.cizgi[k].flat())], t = ys.reduce<V3>((a, i) => [a[0] + Y[i].v[0], a[1] + Y[i].v[1], a[2] + Y[i].v[2]], [0, 0, 0]), orta = G.birim(t);
    const d = ys.map((i) => Math.asin(Y[i].v[2]) / D);
    return { k, tr: TAKIMLAR[k][0], la: TAKIMLAR[k][1], orta, dec: [Math.min(...d), Math.max(...d)], ys, yari: Math.max(...ys.map((i) => Math.acos(Math.min(1, G.nokta(Y[i].v, orta))) / D)) };
  });
  const tBul = (k: string) => takimlar.find((t) => t.k === k)!;
  const yildizAdi = (i: number) => { const y = Y[i], k = ham.takim[y.takim]; return y.ad || (y.harf && k ? `${y.harf} ${k}` : 'adsız yıldız'); };

  // ---------- Durum ----------
  let yer: Yer = { ...(YERLER.find((y) => y.id === kok.dataset.yer) ?? YERLER[0]) };
  let sec = tBul(kok.dataset.takim!), ms = Date.now(), az = 180, yuk = 30, gor = 100, mod: 'gok' | 'yan' = 'gok', yan = 0, egim = 8, ustunde = -1;
  let ozYil = 0, ozTablo: OzTablo | null = null, ozYukleniyor = false, ozHata = false;
  const ozGirdi = kok.querySelector<HTMLInputElement>('[data-g="oz"]');
  const bugunBtn = kok.querySelector<HTMLButtonElement>('[data-bugun]');
  const ozNot = kok.querySelector<HTMLElement>('[data-oz-not]');
  const ac = { cizgi: true, ad: true, ekliptik: false, gunessiz: false };
  // Seçilen şekil yıldızdan yıldıza çizilir: cizS saniye (eksi: bakış dönerken bekler), cizSure toplam
  let cizK: [number, number][] = [], cizU: number[] = [], cizS = 0, cizSure = 1;
  function cizBasla(bekle = 0) { cizK = G.cizimSirasi(ham.cizgi[sec.k]); let t = 0; cizU = cizK.map(([a, b]) => (t += Math.acos(Math.min(1, G.nokta(Y[a].v, Y[b].v))) + 0.02)); cizSure = Math.min(4.2, 1.2 + 0.32 * cizK.length); cizS = animAcik() ? -bekle : cizSure; }
  let lim = 5.5, oynuyor = false, gorunur = true, kare = 0, son = 0, kirli = true;
  const gecisler = new Set<Gecis>();
  const tv = q<HTMLCanvasElement>('[data-tuval]'), c = tv.getContext('2d')!, ty = q<HTMLCanvasElement>('[data-yil]'), ipucu = q('[data-ipucu]');
  let W = 0, H = 0;
  const hazirla = (t: HTMLCanvasElement): [CanvasRenderingContext2D, number, number] => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = t.clientWidth, h = t.clientHeight, x = t.getContext('2d')!;
    if (t.width !== Math.round(w * dpr) || t.height !== Math.round(h * dpr)) { t.width = Math.round(w * dpr); t.height = Math.round(h * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [x, w, h];
  };
  const yaz = (s: string, x: number, y: number, renk: string, px = 12, hiza: CanvasTextAlign = 'center') => { c.font = `${px}px ${YAZI}`; c.textAlign = hiza; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(3,5,12,0.85)'; c.strokeText(s, x, y); c.fillStyle = renk; c.fillText(s, x, y); };
  const boyu = (m: number, k = 1) => Math.max(0.55, 0.75 * k * Math.pow(1.42, 3.6 - m));
  const yildizCiz = (x: number, y: number, r: number, renk: string, a: number) => {
    c.globalAlpha = a; c.fillStyle = renk;
    if (r < 0.9) c.fillRect(x - r, y - r, 2 * r, 2 * r); else { c.beginPath(); c.arc(x, y, r, 0, T); c.fill(); if (r > 2.4) { c.globalAlpha = a * 0.16; c.beginPath(); c.arc(x, y, r * 2.3, 0, T); c.fill(); } }
    c.globalAlpha = 1;
  };

  // ---------- Yerden bakış ----------
  let ekran = new Float32Array(Y.length * 2); // ekrandaki yerler (NaN: görünmüyor); ipucu ve tıklama için
  const olcek = () => H / 2 / (2 * Math.tan((gor * D) / 4));
  let gunesY = 0, secYuk = 0, secAz = 0;
  function gokCiz() {
    const M = G.gokMatrisi(ms, yer), K = G.kamera(az, yuk), S = olcek(), cx = W / 2, cy = H / 2;
    const ekr = (v: V3): [number, number] | null => { const p = G.stereo(G.carp(K, v)); return p && [cx + p[0] * S, cy - p[1] * S]; };
    const gn = G.carp(M, G.gunesYonu(ms)); gunesY = G.yukseklik(gn);
    const gece = ac.gunessiz ? 1 : Math.max(0, Math.min(1, (-gunesY - 1) / 13)); // alacakaranlık: −1° ile −14° arasında yıldızlar açılır
    const alaca = ac.gunessiz ? 0 : Math.max(0, Math.min(1, (gunesY + 14) / 20));
    const g = c.createLinearGradient(0, 0, 0, H);
    const kar = (a: number[], b: number[]) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * alaca)).join(',')})`;
    g.addColorStop(0, kar([3, 5, 12], [58, 110, 176])); g.addColorStop(1, kar([7, 11, 26], [150, 184, 216]));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const L = lim * gece - 1.5 * (1 - gece), gk = Math.max(1, Math.min(1.7, 90 / gor));
    // Güneş'in yolu
    if (ac.ekliptik) {
      c.strokeStyle = '#ffd45e'; c.globalAlpha = 0.55; c.setLineDash([7, 6]); c.lineWidth = 1.3; c.beginPath(); let onc: [number, number] | null = null;
      for (let i = 0; i <= 180; i++) { const p = ekr(G.carp(M, G.ekvatora([Math.cos(2 * i * D), Math.sin(2 * i * D), 0]))); if (p && onc && Math.hypot(p[0] - onc[0], p[1] - onc[1]) < W) c.lineTo(...p); else if (p) c.moveTo(...p); onc = p; }
      c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    }
    // Yıldızların yeri
    for (let i = 0; i < Y.length; i++) { const p = ekr(G.carp(M, Y[i].v)); ekran[2 * i] = p ? p[0] : NaN; ekran[2 * i + 1] = p ? p[1] : NaN; }
    if (ac.cizgi) for (const t of takimlar) {
      const s = t === sec;
      if (s && ozYil !== 0) {
        c.strokeStyle = RS.secili; c.globalAlpha = 0.65; c.lineWidth = 1.4; c.setLineDash([5, 5]); c.beginPath();
        for (const p of ham.cizgi[t.k]) for (let i = 1; i < p.length; i++) {
          const p1 = ekr(G.carp(M, v0[p[i - 1]])), p2 = ekr(G.carp(M, v0[p[i]]));
          if (!p1 || !p2 || Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) > W) continue;
          c.moveTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]);
        }
        c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      }
      c.strokeStyle = s ? RS.secili : '#7f95c8'; c.globalAlpha = s ? 0.34 : 0.3 * Math.max(0.25, gece); c.lineWidth = s ? 1.4 : 1; c.beginPath();
      for (const p of ham.cizgi[t.k]) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]]; const [x1, y1, x2, y2] = [ekran[2 * a], ekran[2 * a + 1], ekran[2 * b], ekran[2 * b + 1]]; if (x1 + x2 !== x1 + x2 || Math.hypot(x1 - x2, y1 - y2) > W) continue; c.moveTo(x1, y1); c.lineTo(x2, y2); }
      c.stroke(); c.globalAlpha = 1;
      if (s) { // ışık yürüdüğü yere kadar
        const top = cizU[cizU.length - 1] ?? 1, v = Math.max(0, Math.min(1, cizS / cizSure)) * top; let uc: [number, number] | null = null; c.beginPath();
        cizK.forEach(([a, b], i) => { const o = i ? cizU[i - 1] : 0, u = Math.max(0, Math.min(1, (v - o) / (cizU[i] - o))); if (u <= 0) return; const [x1, y1, x2, y2] = [ekran[2 * a], ekran[2 * a + 1], ekran[2 * b], ekran[2 * b + 1]]; if (x1 + x2 !== x1 + x2 || Math.hypot(x1 - x2, y1 - y2) > W) return; uc = [x1 + (x2 - x1) * u, y1 + (y2 - y1) * u]; c.moveTo(x1, y1); c.lineTo(...uc); });
        c.strokeStyle = RS.secili; c.lineCap = 'round'; for (const [g, a] of [[13, 0.09], [6, 0.2], [2, 1]]) { c.lineWidth = g; c.globalAlpha = a; c.stroke(); }
        if (uc && v < top) { yildizCiz(uc[0], uc[1], 4, '#ffffff', 1); } c.lineCap = 'butt'; c.globalAlpha = 1;
      }
    }
    for (let i = 0; i < Y.length; i++) { const y = Y[i]; if (y.kadir > L) continue; const x = ekran[2 * i], z = ekran[2 * i + 1]; if (!(x > -9 && x < W + 9 && z > -9 && z < H + 9)) continue; yildizCiz(x, z, boyu(y.kadir, gk), y.renk, Math.min(1, 0.45 + (L - y.kadir) * 0.35)); }
    // Güneş, gezegenler, Ay
    for (const id of GEZ) { const p = ekr(G.carp(M, G.gezegenYonu(id, ms))); if (!p || (gece < 0.35 && id !== 'venus')) continue; const b = cisimBul(id); yildizCiz(p[0], p[1], id === 'venus' || id === 'jupiter' ? 4 : 3, b.renk, 1); if (ac.ad) yaz(b.ad, p[0], p[1] - 10, b.renk, 11); }
    const sp = ekr(gn); if (sp) { const r = Math.max(9, 0.27 * D * S), h = c.createRadialGradient(...sp, r * 0.5, ...sp, r * 7); h.addColorStop(0, '#fff3c8'); h.addColorStop(0.14, '#ffd45eaa'); h.addColorStop(1, '#ffd45e00'); c.fillStyle = h; c.beginPath(); c.arc(...sp, r * 7, 0, T); c.fill(); c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(...sp, r, 0, T); c.fill(); if (ac.ad) yaz('Güneş', sp[0], sp[1] - r - 8, '#ffe9a6', 11); }
    const ay = G.ayUfukta(ms, M), ap = ekr(ay);
    if (ap) {
      // Aydınlık taraf Güneş'e bakar: Güneş'in yönü ekranda ölçülür
      const r = Math.max(8, 0.26 * D * S), k = G.nokta(ay, gn), e = 1e-3, y2 = ekr(G.birim([ay[0] + e * (gn[0] - k * ay[0]), ay[1] + e * (gn[1] - k * ay[1]), ay[2] + e * (gn[2] - k * ay[2])]))!;
      c.save(); c.translate(...ap); c.rotate(Math.atan2(y2[1] - ap[1], y2[0] - ap[0]));
      c.fillStyle = '#39415a'; c.beginPath(); c.arc(0, 0, r, 0, T); c.fill();
      c.fillStyle = '#f1ede0'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0); c.fill(); c.restore();
      if (ac.ad) yaz('Ay', ap[0], ap[1] - r - 7, '#e9e5d8', 11);
    }
    // Yer: ufkun altı. Stereografik izdüşümde ufuk bir çemberdir.
    const [ny, nz] = [Math.cos(yuk * D), Math.abs(Math.sin(yuk * D)) < 2e-3 ? 2e-3 : Math.sin(yuk * D)], hy = cy - (2 * ny / nz) * S, hr = (2 / Math.abs(nz)) * S;
    c.beginPath(); if (nz > 0) c.rect(-2, -2, W + 4, H + 4); c.arc(cx, hy, hr, 0, T); c.fillStyle = 'rgba(16,20,22,0.8)'; c.fill('evenodd');
    c.strokeStyle = '#6d7f86'; c.lineWidth = 1.4; c.beginPath(); c.arc(cx, hy, hr, 0, T); c.stroke();
    for (const [a, ad] of [[0, 'K'], [45, 'KD'], [90, 'D'], [135, 'GD'], [180, 'G'], [225, 'GB'], [270, 'B'], [315, 'KB']] as const) { const p = ekr([Math.sin(a * D), Math.cos(a * D), 0]); if (p) yaz(ad, p[0], p[1] + 18, a % 90 ? '#9fb0b5' : '#e8f0f2', a % 90 ? 11 : 15); }
    if (ac.ad) for (const t of takimlar) { const v = G.carp(M, t.orta), p = ekr(v); if (!p || t === sec) continue; if (gor > 75 && t.yari < 7 && t.ys.every((i) => Y[i].kadir > 3)) continue; c.globalAlpha = (v[2] < 0 ? 0.35 : 0.72) * Math.max(0.35, gece); yaz(t.tr, p[0], p[1], '#a9b8dc', 11); c.globalAlpha = 1; }
    const sv = G.carp(M, sec.orta), p = ekr(sv); secYuk = G.yukseklik(sv); secAz = G.azimut(sv);
    if (p) { let alt = -Infinity; for (const i of sec.ys) if (ekran[2 * i + 1] > alt) alt = ekran[2 * i + 1]; yaz(sec.tr, p[0], Math.min(alt + 22, H - 30), RS.secili, 14); } // adı şeklin altında
  }

  // ---------- Yandan bakış ----------
  let yanYer: { i: number; x: number; y: number }[] = [];
  function yanCiz() {
    c.fillStyle = '#03050c'; c.fillRect(0, 0, W, H);
    // Kamera ve ışık yılı cetveli bugünkü yer ve uzaklıklara sabitlenir; kaydırınca şekil kameranın peşinden gitmez
    const bil = sec.ys.filter((i) => iy0[i] > 0), u0 = bil.map((i) => iy0[i]).sort((a, b) => a - b), ort = u0[Math.floor(u0.length / 2)], enU = u0[u0.length - 1];
    const en = Math.min(H, W * 0.8), tan = Math.tan(Math.min(65, Math.max(5, sec.yari * 1.3)) * D), tanYan = Math.min(0.4, (tan * W) / en); // geniş takımyıldızlarına (Suyılanı) yandan daha uzaktan bakılır
    const s = Math.sin((yan * Math.PI) / 2) ** 2, km = G.yanKamera([0, 1, 2].map((j) => sec.orta[j] * ort) as V3, ort, enU, yan, egim, tanYan), S0 = en / 2 / tan + (W / 2 / tanYan - en / 2 / tan) * s;
    // Kameraya yakın düşen yıldız kenardan taşmasın: gerekirse görüş açısı genişler (bugünkü yerlere göre)
    let S = S0;
    for (const i of bil) { const v = G.carp(km.M, [0, 1, 2].map((j) => v0[i][j] * iy0[i] - km.yer[j]) as V3); if (v[2] > 0.02 * ort) S = Math.min(S, (W / 2 - 40) / Math.max(1e-6, Math.abs(v[0] / v[2])), (H / 2 - 40) / Math.max(1e-6, Math.abs(v[1] / v[2]))); }
    S = Math.max(S, 0.2 * S0);
    const izd = (p: V3): [number, number, number] | null => { const v = G.carp(km.M, [p[0] - km.yer[0], p[1] - km.yer[1], p[2] - km.yer[2]]); return v[2] < 1e-3 * ort ? null : [W / 2 + (v[0] / v[2]) * S, H / 2 - (v[1] / v[2]) * S, v[2]]; };
    const yr = (i: number): V3 => [Y[i].v[0] * Y[i].iy, Y[i].v[1] * Y[i].iy, Y[i].v[2] * Y[i].iy];
    const yr0 = (i: number): V3 => [v0[i][0] * iy0[i], v0[i][1] * iy0[i], v0[i][2] * iy0[i]];
    const gp = izd([0, 0, 0]);
    // Güneş'ten yıldızlara görüş çizgileri ve ışık yılı cetveli
    if (gp && s > 0.02) {
      c.strokeStyle = '#ffd45e'; c.lineWidth = 1; c.globalAlpha = 0.28 * s; c.beginPath();
      for (const i of bil) { const p = izd(yr(i)); if (p) { c.moveTo(gp[0], gp[1]); c.lineTo(p[0], p[1]); } }
      c.stroke();
      const ham_ = enU / 5, us = 10 ** Math.floor(Math.log10(ham_)), ad = [1, 2, 5, 10].map((k) => k * us).find((k) => k >= ham_)!;
      c.globalAlpha = s; const yk = Math.min(0.28, Math.sin(sec.yari * D) * 0.6) * enU, alt = (d: number): V3 => [0, 1, 2].map((j) => sec.orta[j] * d - km.M[1][j] * yk) as V3;
      c.strokeStyle = '#6d7ea8'; c.beginPath(); const a0 = izd(alt(0)), a1 = izd(alt(enU)); if (a0 && a1) { c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]); } c.stroke();
      for (let d = 0; d <= enU; d += ad) { const p = izd(alt(d)); if (!p) continue; c.fillStyle = '#6d7ea8'; c.fillRect(p[0] - 1, p[1] - 5, 2, 10); yaz(d ? String(d) : '0', p[0], p[1] + 20, '#93a3cc', 11); }
      const ap = izd(alt(enU)); if (ap) yaz('ışık yılı', ap[0], ap[1] - 12, '#93a3cc', 11, 'right');
      c.globalAlpha = 1;
    }
    if (ozYil !== 0) {
      c.strokeStyle = RS.secili; c.lineWidth = 1.4; c.globalAlpha = 0.65; c.setLineDash([5, 5]); c.beginPath();
      for (const p of ham.cizgi[sec.k]) for (let i = 1; i < p.length; i++) { if (!iy0[p[i - 1]] || !iy0[p[i]]) continue; const a = izd(yr0(p[i - 1])), b = izd(yr0(p[i])); if (a && b) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } }
      c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    }
    c.strokeStyle = RS.secili; c.lineWidth = 1.7; c.globalAlpha = 0.85; c.beginPath();
    for (const p of ham.cizgi[sec.k]) for (let i = 1; i < p.length; i++) { if (!Y[p[i - 1]].iy || !Y[p[i]].iy) continue; const a = izd(yr(p[i - 1])), b = izd(yr(p[i])); if (a && b) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } }
    c.stroke(); c.globalAlpha = 1;
    yanYer = [];
    const u = bil.map((i) => Y[i].iy).sort((a, b) => a - b);
    const adli = [...bil].sort((a, b) => Y[a].kadir - Y[b].kadir).slice(0, 7), dolu: [number, number][] = [];
    for (const i of bil) { const p = izd(yr(i)); if (!p) continue; yanYer.push({ i, x: p[0], y: p[1] }); yildizCiz(p[0], p[1], boyu(Y[i].kadir, 1.7), Y[i].renk, 1); }
    for (const i of new Set([bil.find((j) => Y[j].iy === u[0])!, bil.find((j) => Y[j].iy === u[u.length - 1])!, ...adli])) { const p = yanYer.find((z) => z.i === i); if (!p || dolu.some((z) => Math.abs(z[1] - p.y) < 15 && Math.abs(z[0] - p.x) < 170)) continue; dolu.push([p.x, p.y]); const sagda = p.x < W - 190; yaz(`${yildizAdi(i)} · ${iy(Y[i].iy)}`, p.x + (sagda ? 10 : -10), p.y - 8, '#dfe7f7', 11, sagda ? 'left' : 'right'); }
    if (gp && s > 0.02) { c.globalAlpha = Math.min(1, s * 3); yildizCiz(gp[0], gp[1], 5, '#ffd45e', Math.min(1, s * 3)); c.globalAlpha = Math.min(1, s * 3); yaz('Güneş ve biz', gp[0], gp[1] - 14, '#ffe9a6', 12); c.globalAlpha = 1; }
  }

  // ---------- Yıl haritası ----------
  let yilAnahtar = '';
  const yilBas = () => Date.UTC(new Date(ms + G.dilimFarki(ms, yer.dilim)).getUTCFullYear(), 0, 1), BAS_SAAT = 15, SAAT = 18;
  function yilCiz() {
    const yb = yilBas(), an = `${yer.enlem}|${yer.boylam}|${yer.dilim}|${sec.k}|${yb}|${ty.clientWidth}`;
    const [x, w, h] = hazirla(ty); if (!w) return;
    const HX = 26, HY = 14, gw = w - HX, gh = h - HY;
    if (an !== yilAnahtar) {
      yilAnahtar = an;
      const nx = 122, ny = 72, im = new ImageData(nx, ny);
      for (let i = 0; i < nx; i++) {
        const gun = yb + ((i + 0.5) / nx) * 365 * G.GUN, taban = Math.floor(gun / G.GUN) * G.GUN, dl = G.dilimFarki(taban + 12 * 36e5, yer.dilim), P = G.devinme(taban), gd = G.carp(P, G.gunesYonu(taban)), v = G.carp(P, sec.orta);
        for (let j = 0; j < ny; j++) {
          const t = taban + (BAS_SAAT + ((j + 0.5) / ny) * SAAT) * 36e5 - dl, U = G.ufka(t, yer), sy = G.yukseklik(G.carp(U, gd)), y = G.yukseklik(G.carp(U, v)), k = 4 * (i + nx * j);
          const gg = Math.max(0, Math.min(1, (sy + 14) / 16)), a = y > 0 ? (0.2 + 0.8 * Math.min(1, y / 70)) * (1 - gg) : 0;
          im.data[k] = 5 + 50 * gg + 245 * a; im.data[k + 1] = 8 + 92 * gg + 190 * a; im.data[k + 2] = 18 + 140 * gg + 60 * a; im.data[k + 3] = 255;
        }
      }
      const o = document.createElement('canvas'); o.width = nx; o.height = ny; o.getContext('2d')!.putImageData(im, 0, 0); yilResim = o;
    }
    x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = true; x.drawImage(yilResim!, HX, 0, gw, gh);
    x.font = `10px ${YAZI}`; x.fillStyle = '#8e9bb8'; x.textAlign = 'center';
    'OŞMNMHTAEEKA'.split('').forEach((a, i) => x.fillText(a, HX + ((i + 0.5) / 12) * gw, h - 3));
    x.textAlign = 'right'; for (const s of [18, 21, 24, 27, 30]) x.fillText(String(s % 24).padStart(2, '0'), HX - 4, ((s - BAS_SAAT) / SAAT) * gh + 3);
    const l = ms + G.dilimFarki(ms, yer.dilim), sa = ((l / 36e5 - BAS_SAAT) % 24 + 24) % 24, gx = HX + ((l - yb) / G.GUN / 365) * gw;
    if (sa <= SAAT) { x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(gx, (sa / SAAT) * gh, 5, 0, T); x.stroke(); }
  }
  let yilResim: HTMLCanvasElement | null = null;

  // ---------- Yazılar ----------
  function metinler() {
    if (mod === 'yan') { const v = G.carp(G.gokMatrisi(ms, yer), sec.orta); secYuk = G.yukseklik(v); secAz = G.azimut(v); }
    const b = sec.ys.reduce((a, i) => (Y[i].kadir < Y[a].kadir ? i : a)), bil = sec.ys.filter((i) => Y[i].iy > 0).sort((a, z) => Y[a].iy - Y[z].iy), [y0, y1] = [bil[0], bil[bil.length - 1]];
    hudYaz(kok, { yuk: secYuk > 0 ? `${say(secYuk)}° ${G.yonAdi(secAz)}` : 'ufkun altında', parlak: yildizAdi(b), yakin: iy(Y[y0].iy), uzak: iy(Y[y1].iy) });
    const l = ms + G.dilimFarki(ms, yer.dilim), d = new Date(l);
    q('[data-tarih]').textContent = mod === 'yan' ? `${sec.tr} · ${sec.la}` : `${new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(l)} · ${yer.ad}`;
    q('[data-o="enlem"]').textContent = `${say(Math.abs(yer.enlem), Math.abs(yer.enlem) % 1 ? 1 : 0)}° ${yer.enlem >= 0 ? 'kuzey' : 'güney'}`;
    q('[data-o="saat"]').textContent = d.toISOString().slice(11, 16);
    q('[data-o="lim"]').textContent = lim < 3 ? 'büyük şehir' : lim < 4.3 ? 'şehir kenarı' : lim < 5.4 ? 'kasaba' : 'karanlık kır';
    q('[data-o="yan"]').textContent = `${say(yan * 90)}°`;
    const ozOut = kok.querySelector<HTMLElement>('[data-o="oz"]');
    if (ozOut) ozOut.textContent = yilYazisi(ozYil);
    if (ozGirdi && document.activeElement !== ozGirdi) ozGirdi.value = String(ozYil);
    if (bugunBtn) bugunBtn.disabled = ozYil === 0 || ozHata;
    q<HTMLInputElement>('[data-g="enlem"]').value = String(yer.enlem);
    q<HTMLInputElement>('[data-g="yan"]').value = String(yan);
    const an = q<HTMLInputElement>('[data-an]'); if (document.activeElement !== an) an.value = d.toISOString().slice(0, 16);
    const sg = q<HTMLInputElement>('[data-g="saat"]'); if (document.activeElement !== sg || oynuyor) sg.value = String((d.getUTCHours() * 60 + d.getUTCMinutes() + 720) % 1440); // kaydırıcı öğlenden öğlene
    let s: string;
    if (mod === 'yan') {
      const oran = Y[y1].iy / Y[y0].iy, yil = new Date().getFullYear() - Math.round(Y[y1].iy);
      s = yan < 0.05 ? 'Buradan bakınca hepsi aynı yüzeydeymiş gibi. Yana geç.' : `En uzak yıldızı en yakınından ${say(oran, oran < 10 ? 1 : 0)} kat uzakta. Bir arada durmuyorlar, yalnız aynı yöndeler. En uzağından (${yildizAdi(y1)}) bugün gelen ışık ${yil > 0 ? `yaklaşık ${yil < 1000 ? 'MS ' : ''}${Math.round(yil / 10) * 10} yılında` : `MÖ ${Math.round(-yil / 50) * 50} dolaylarında`} yola çıktı.`;
      const yok = sec.ys.length - bil.length; if (yok) s += ` ${yok} yıldızının uzaklığı güvenilir ölçülmemiş, onu çizmedim.`;
    } else {
      const g = G.gorunurluk(yer.enlem, ...sec.dec), [a0, a1] = G.enlemAraligi(...sec.dec), en = (e: number) => `${Math.abs(Math.round(e))}° ${e >= 0 ? 'kuzey' : 'güney'}`;
      s = { hic: `${sec.tr} buradan hiç doğmuyor.`, kismi: `${sec.tr} buradan bütün olarak görünmüyor; bir kısmı ufkun altında kalıyor.`, hep: `${sec.tr} buradan hiç batmıyor: kutbun etrafında dönüyor.`, dogar: `${sec.tr} buradan doğuyor ve batıyor.` }[g];
      s += a0 <= -89.9 && a1 >= 89.9 ? '' : a1 >= 89.9 ? ` ${en(a0)} enleminin kuzeyindeki her yerden bütünüyle görülebilir.` : a0 <= -89.9 ? ` ${en(a1)} enleminin güneyindeki her yerden bütünüyle görülebilir.` : ` ${en(a0)} ile ${en(a1)} enlemleri arasından bütünüyle görülebilir.`;
      if (secYuk > 0 && gunesY > -6 && !ac.gunessiz) s += ' Şu an ufkun üstünde ama hava aydınlık.';
    }
    if (ozTablo && ozYil !== 0) { // enlem ve ışık cümleleri bugünkü gök içindir; kaymışken neyin değiştiğini söyle
      const kay = (i: number) => Math.acos(Math.min(1, G.nokta(v0[i], Y[i].v))) / D, enc = sec.ys.reduce((a, b) => (kay(b) > kay(a) ? b : a));
      s = `Kesikli çizgi bugünkü şekil. En çok kayan yıldızı ${yildizAdi(enc)}: ${yilYazisi(ozYil).replace(/ (sonra|önce)$/, '')} içinde ${say(kay(enc), 1)}° yer değiştiriyor.`;
    }
    if (cumle.textContent !== s) cumle.textContent = s;
  }

  // ---------- Döngü ----------
  function ciz() {
    const [, w, h] = hazirla(tv); W = w; H = h; if (!w) return;
    if (mod === 'gok') { gokCiz(); yilCiz(); } else yanCiz();
    metinler();
  }
  function dongu(t: number) {
    kare = 0;
    for (const g of gecisler) if (!g.ilerle(t)) gecisler.delete(g);
    if (oynuyor) { ms += Math.min(0.05, (t - son) / 1000) * 15 * 60000 * 2; if (ms > Date.UTC(2049, 11, 30)) oynat(false); kirli = true; }
    if (cizS < cizSure && mod === 'gok') { cizS += Math.min(0.05, Math.max(0, (t - son) / 1000)); kirli = true; }
    son = t;
    if (kirli) { kirli = false; ciz(); }
    uyan();
  }
  function uyan() { const g = gorunur && !document.hidden && (oynuyor || gecisler.size > 0 || kirli || (mod === 'gok' && cizS < cizSure)); if (g && !kare) kare = requestAnimationFrame((t) => { if (t - son > 200) son = t; dongu(t); }); else if (!g && kare) { cancelAnimationFrame(kare); kare = 0; } }
  const iste = () => { kirli = true; uyan(); };
  const oynat = (a: boolean) => { oynuyor = a; const b = q('[data-oynat]'); b.textContent = a ? 'Durdur' : 'Oynat'; b.setAttribute('aria-pressed', String(a)); uyan(); };
  const kay = (sure: number, f: (u: number) => void) => { for (const g of gecisler) gecisler.delete(g); gecisler.add(gecisYap(sure, (u) => { f(u); kirli = true; })); uyan(); };
  /** Bakışı seçili takımyıldızına çevirir. */
  function don() {
    const v = G.carp(G.gokMatrisi(ms, yer), sec.orta), y1 = Math.max(-60, Math.min(88, G.yukseklik(v))), a1 = G.azimut(v), a0 = az, y0 = yuk, f = ((a1 - a0 + 540) % 360) - 180, g0 = gor, g1 = Math.max(55, Math.min(100, sec.yari * 4.5));
    kay(1, (u) => { az = (a0 + f * u + 360) % 360; yuk = y0 + (y1 - y0) * u; gor = g0 + (g1 - g0) * u; });
  }
  function secT(k: string, cevir = true) { sec = tBul(k); q<HTMLSelectElement>('[data-takimsec]').value = k; if (mod === 'yan') { yan = 0; yanaGec(); } else if (cevir) don(); cizBasla(cevir && mod === 'gok' ? 0.9 : 0); iste(); }
  const yanaGec = () => { const a = yan > 0.6 ? 0 : yan; kay(3, (u) => { yan = a + (1 - a) * u; }); };
  function modSec(m: 'gok' | 'yan') {
    mod = m; oynat(false);
    kok.querySelectorAll<HTMLElement>('[data-mod]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mod === m)));
    kok.querySelectorAll<HTMLElement>('[data-kip]').forEach((b) => (b.hidden = b.dataset.kip !== m));
    ipucu.hidden = true; if (m === 'yan') { yan = 0; yanaGec(); } iste();
  }
  const enIyi = () => { const e = G.enIyiAn(sec.orta, yer, ms); if (!e) { cumle.textContent = `${sec.tr} bu enlemden karanlıkta hiç yeterince yükselmiyor.`; return; } ms = e.ms; oynat(false); don(); iste(); };
  function ozHataVer() {
    ozHata = true; ozYil = 0;
    if (ozGirdi) { ozGirdi.value = '0'; ozGirdi.disabled = true; }
    if (bugunBtn) bugunBtn.disabled = true;
    if (ozNot) ozNot.textContent = 'Yıldız hız verisi yüklenemedi.';
    iste();
  }
  function ozCek(yil: number) {
    ozYil = Math.max(-100000, Math.min(100000, Math.round(yil)));
    if (ozTablo) { ozUygula(ozTablo, ozYil, Y); iste(); return; }
    if (ozYil === 0 || ozHata) { iste(); return; }
    if (ozYukleniyor) { iste(); return; }
    const adres = kok.dataset.hiz;
    if (!adres) { ozHataVer(); return; }
    ozYukleniyor = true;
    iste();
    (hizSozu ??= fetch(adres).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }))
      .then((hizVeri) => {
        ozYukleniyor = false;
        if (ayrildi) return;
        ozTablo = ozTabloKur(ham.yildiz, hizVeri.hiz);
        ozUygula(ozTablo, ozYil, Y);
        iste();
      })
      .catch(() => {
        hizSozu = null;
        ozYukleniyor = false;
        if (!ayrildi) ozHataVer();
      });
  }

  // ---------- Girdi ----------
  kok.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.g === 'enlem') { yer = { ...yer, id: 'ozel', ad: 'seçtiğin enlem', enlem: Math.max(-89.99, Math.min(89.99, Number(t.value))) }; q<HTMLSelectElement>('[data-yersec]').value = 'ozel'; }
    else if (t.dataset.g === 'saat') { const l = ms + G.dilimFarki(ms, yer.dilim), gun = Math.floor((l - G.GUN / 2) / G.GUN) * G.GUN + G.GUN / 2; oynat(false); ms = G.yerelden(gun + Number(t.value) * 60000, yer.dilim); }
    else if (t.dataset.g === 'lim') lim = Number(t.value);
    else if (t.dataset.g === 'yan') { gecisler.clear(); yan = Number(t.value); }
    else if (t.dataset.g === 'oz') { ozCek(Number(t.value)); return; }
    else if (t.dataset.t) ac[t.dataset.t as keyof typeof ac] = t.checked;
    else if (t.hasAttribute('data-an')) { const v = Date.parse(t.value + 'Z'); if (!Number.isFinite(v) || v < Date.UTC(1900, 0, 1) || v > Date.UTC(2049, 11, 30)) return; oynat(false); ms = G.yerelden(v, yer.dilim); }
    else return;
    iste();
  });
  q('[data-takimsec]').addEventListener('change', (e) => secT((e.target as HTMLSelectElement).value));
  q('[data-yersec]').addEventListener('change', (e) => { const y = YERLER.find((z) => z.id === (e.target as HTMLSelectElement).value); if (y) { const l = ms + G.dilimFarki(ms, yer.dilim); yer = { ...y }; ms = G.yerelden(l, yer.dilim); iste(); } }); // yerel saat aynı kalır
  const yakinlas = (k: number) => { if (mod === 'yan') return; gor = Math.max(15, Math.min(170, gor * k)); iste(); };
  const tam = q<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled;
  kok.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!t) return;
    if (t.dataset.mod) modSec(t.dataset.mod as 'gok' | 'yan');
    else if (t.hasAttribute('data-simdi')) { ms = Date.now(); oynat(false); iste(); }
    else if (t.hasAttribute('data-oynat')) oynat(!oynuyor);
    else if (t.hasAttribute('data-eniyi')) enIyi();
    else if (t.hasAttribute('data-kay')) yanaGec();
    else if (t.hasAttribute('data-bugun')) { if (ozGirdi) ozGirdi.value = '0'; ozCek(0); }
    else if (t.hasAttribute('data-yakin')) yakinlas(0.75);
    else if (t.hasAttribute('data-uzak')) yakinlas(1 / 0.75);
    else if (t === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); }
  });
  const tamD = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; iste(); };
  document.addEventListener('fullscreenchange', tamD);
  tv.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey && !document.fullscreenElement) return; e.preventDefault(); yakinlas(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.006)); }, { passive: false });
  let tut: { x: number; y: number; hareket: number } | null = null;
  const yeri = (e: PointerEvent): [number, number] => { const r = tv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  tv.addEventListener('pointerdown', (e) => { tv.setPointerCapture(e.pointerId); const [x, y] = yeri(e); tut = { x, y, hareket: 0 }; gecisler.clear(); });
  tv.addEventListener('pointermove', (e) => {
    const [x, y] = yeri(e);
    if (tut) {
      const dx = x - tut.x, dy = y - tut.y; tut = { x, y, hareket: tut.hareket + Math.hypot(dx, dy) }; ipucu.hidden = true;
      if (mod === 'yan') { yan = Math.max(0, Math.min(1, yan + dx / W)); egim = Math.max(-60, Math.min(60, egim + dy * 0.25)); }
      else { const d = 1 / olcek() / D; az = (az - (dx * d) / Math.max(0.25, Math.cos(yuk * D)) + 360) % 360; yuk = Math.max(-89, Math.min(89, yuk + dy * d)); }
      return iste();
    }
    // Üstüne gelinen yıldızın adı
    let en = 12, i0 = -1;
    if (mod === 'yan') for (const p of yanYer) { const d = Math.hypot(p.x - x, p.y - y); if (d < en) { en = d; i0 = p.i; } }
    if (mod === 'gok') for (let i = 0; i < Y.length; i++) { if (Y[i].kadir >= lim) continue; const d = Math.hypot(ekran[2 * i] - x, ekran[2 * i + 1] - y) + Y[i].kadir; if (d < en) { en = d; i0 = i; } }
    if (i0 !== ustunde) { ustunde = i0; ipucu.hidden = i0 < 0; if (i0 >= 0) ipucu.textContent = `${yildizAdi(i0)} · ${Y[i0].iy ? iy(Y[i0].iy) : 'uzaklığı belirsiz'} · kadir ${say(Y[i0].kadir, 1)}`; }
    if (i0 >= 0) { ipucu.style.left = `${Math.min(x + 14, W - 290)}px`; ipucu.style.top = `${Math.max(4, y - 34)}px`; }
  });
  tv.addEventListener('pointerleave', () => { ipucu.hidden = true; ustunde = -1; });
  tv.addEventListener('pointercancel', () => (tut = null));
  tv.addEventListener('pointerup', (e) => {
    const h = tut?.hareket ?? 9; tut = null; if (h > 5 || mod === 'yan') return;
    // Tıklanan yere en yakın çizgi parçasının takımyıldızı
    const [x, y] = yeri(e); let en = 45, kim = '';
    for (const t of takimlar) for (const p of ham.cizgi[t.k]) for (let i = 1; i < p.length; i++) {
      const [ax, ay, bx, by] = [ekran[2 * p[i - 1]], ekran[2 * p[i - 1] + 1], ekran[2 * p[i]], ekran[2 * p[i] + 1]], l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)), d = Math.hypot(ax + u * (bx - ax) - x, ay + u * (by - ay) - y);
      if (d < en) { en = d; kim = t.k; }
    }
    if (kim === sec.k) { cizBasla(); iste(); } else if (kim) secT(kim, false);
  });
  tv.addEventListener('keydown', (e) => { const k: Record<string, [number, number]> = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }, d = k[e.key]; if (!d) return; e.preventDefault(); gecisler.clear(); if (mod === 'yan') yan = Math.max(0, Math.min(1, yan + d[0] / 100)); else { az = (az + d[0] + 360) % 360; yuk = Math.max(-89, Math.min(89, yuk + d[1])); } iste(); });
  ty.addEventListener('click', (e) => { const r = ty.getBoundingClientRect(), u = (e.clientX - r.left - 26) / (r.width - 26), v = (e.clientY - r.top) / (r.height - 14); if (u < 0 || v > 1) return; oynat(false); ms = G.yerelden(yilBas() + Math.floor(u * 365) * G.GUN + (BAS_SAAT + v * SAAT) * 36e5, yer.dilim); don(); iste(); });

  // Açılış: önümüzdeki 24 saatin karanlığında seçili takımyıldızının en yüksek olduğu an; hiç yoksa şimdi ya da bu akşam 21.00
  { let en = 10, t0 = 0; for (let d = 0; d < 1440; d += 10) { const t = ms + d * 60000, M = G.gokMatrisi(t, yer), y = G.yukseklik(G.carp(M, sec.orta)); if (y > en && G.yukseklik(G.carp(M, G.gunesYonu(t))) < -14) { en = y; t0 = t; } } if (t0) ms = t0; }
  if (G.gunesYuk(ms, yer) > -10) { const l = ms + G.dilimFarki(ms, yer.dilim); ms = G.yerelden(Math.floor(l / G.GUN) * G.GUN + 21 * 36e5, yer.dilim); }
  { const v = G.carp(G.gokMatrisi(ms, yer), sec.orta), y = G.yukseklik(v); az = y > 0 ? G.azimut(v) : 180; yuk = y > 0 ? Math.min(60, Math.max(25, y)) : 32; }
  cizBasla(0.5);
  if (kok.hasAttribute('data-yandan')) modSec('yan');
  const boyut = new ResizeObserver(iste); boyut.observe(tv);
  const goz = new IntersectionObserver((g) => { gorunur = g[g.length - 1].isIntersecting; uyan(); }); goz.observe(kok);
  document.addEventListener('visibilitychange', uyan);
  ayrilirkenYap(() => { oynuyor = false; kirli = false; gecisler.clear(); uyan(); boyut.disconnect(); goz.disconnect(); document.removeEventListener('visibilitychange', uyan); document.removeEventListener('fullscreenchange', tamD); });
  iste();
}
