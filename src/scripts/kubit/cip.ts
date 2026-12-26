// ÇİPTE KÜBİT · TRANSMON (v0.48.0): 2B tuvaller. Hesap transmon-fizik.ts ve kubit-fizik.ts'te (testli).
// Çizim dili: LC = sabit açık mavi (LC_RENK, sözlükte karşılığı yok), transmon/eklem = sonuç, sürücü hattı = rotasyonel.
const LC_RENK = '#5fd0ff';
import * as T from './transmon-fizik.ts';
import * as K from './kubit-fizik.ts';
import { deger } from './kubit-degerler.ts';
import { donguKur } from '../sim/dongu';
import { hudYaz } from '../gorsel/hud';
import { sozlukRenkleri } from '../gorsel/renkler';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';
import { ondalik } from '../elektronik/direnc-fizik.ts';

const sayi = (x: number, n = 2) => ondalik(x, n);
const ust = (e: number) => String(e).replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
const bilim = (x: number) => { if (x === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(x))); return `${sayi(x / 10 ** e, 1)}·10${ust(e)}`; };
const yuzde = (p: number) => (p >= 0.001 ? `%${sayi(p * 100, p >= 0.1 ? 1 : 2)}` : p === 0 ? '%0' : `%${bilim(p * 100)}`);
const kisa = (t: number) => (t >= 1 ? `${sayi(t, t >= 100 ? 0 : 1)} K` : `${sayi(t * 1000, t * 1000 >= 100 ? 0 : 1)} mK`);
const SIC_MIN = 0.005, SIC_MAX = 300;
const sicOf = (u: number) => SIC_MIN * (SIC_MAX / SIC_MIN) ** u;
const sicU = (t: number) => Math.log(t / SIC_MIN) / Math.log(SIC_MAX / SIC_MIN);
const SURE_MIN = 2, SURE_MAX = 100; // ns
const sureOf = (u: number) => SURE_MIN * (SURE_MAX / SURE_MIN) ** u;
const F_REKOR = deger('f-rekor').deger;

export function cipKur(kok: HTMLElement): void {
  const q = <E extends Element = HTMLElement>(s: string) => kok.querySelector<E>(s)!;
  const g = (id: string) => q<HTMLInputElement>(`[data-g="${id}"]`);
  const cikti = (id: string, t: string) => { q(`[data-o="${id}"]`).textContent = t; };
  const R = sozlukRenkleri(kok);
  const cCip = q<HTMLCanvasElement>('[data-cip]'), cEn = q<HTMLCanvasElement>('[data-en]'), cPop = q<HTMLCanvasElement>('[data-pop]'), cKac = q<HTMLCanvasElement>('[data-kacak]'), cSic = q<HTMLCanvasElement>('[data-sic]');
  const ctx = (c: HTMLCanvasElement) => c.getContext('2d')!;
  const xCip = ctx(cCip), xEn = ctx(cEn), xPop = ctx(cPop), xKac = ctx(cKac), xSic = ctx(cSic);
  const yazi = (cx: CanvasRenderingContext2D) => { cx.font = YAZI_HUD; cx.textBaseline = 'alphabetic'; };

  // ---- durum
  let C = 85, Ic = 30, sureNs = sureOf(0.55), zarfTuru: 'gauss' | 'dikdortgen' = 'gauss', sicK = sicOf(0.126);
  let ec = 0, ej = 0, sev: T.Seviyeler, f01 = 0, f12 = 0, alfa = 0, lcF = 0;
  let izT: number[][] = [], izL: number[][] = [], kacakGauss: number[] = [], kacakDik: number[] = [], kacakNok = 0;
  let u = 1; // darbe ilerlemesi 0..1
  const Tgrid = Array.from({ length: 30 }, (_, i) => SURE_MIN * (SURE_MAX / SURE_MIN) ** (i / 29));

  function devreHesapla() {
    ec = T.EC_GHz(C * 1e-15); ej = T.EJ_GHz(Ic * 1e-9);
    sev = T.transmonSeviyeleri(ej, ec, 0, 15, 8);
    f01 = T.f01(sev); f12 = T.f12(sev); alfa = T.alfa(sev); lcF = T.plazmaGHz(ej, ec);
  }
  function darbeHesapla() {
    const Tus = sureNs / 1000, aci = Math.PI, tm = T.transmonModeli(sev, 6), lc = T.lcModeli(f01, 12);
    const zarf = zarfTuru === 'gauss' ? T.gauss(aci, Tus) : T.dikdortgen(aci / Tus, Tus);
    izT = T.surusNufusu(tm, f01, zarf, Tus); izL = T.surusNufusu(lc, f01, zarf, Tus);
    kacakNok = T.kacak(T.transmonModeli(sev, 4), f01, Tus, aci, zarfTuru).kacak;
  }
  function kacakEgri() {
    const tm = T.transmonModeli(sev, 4);
    kacakGauss = Tgrid.map((t) => T.kacak(tm, f01, t / 1000, Math.PI, 'gauss').kacak);
    kacakDik = Tgrid.map((t) => T.kacak(tm, f01, t / 1000, Math.PI, 'dikdortgen').kacak);
  }

  // ============================================================ ÇİP (üstten, mm ölçekli)
  function cipCiz() {
    const [w, h] = tuvalHazirla(cCip, xCip), r = renkler(), cx = xCip; if (!w) return; yazi(cx);
    // pencere: 2,2 mm × ~1,25 mm
    const s = Math.min(w / 2.2, h / 1.55), ox = w / 2, oy = h / 2 + 0.01 * h, X = (x: number) => ox + x * s, Y = (y: number) => oy - y * s;
    // safir taban, üstünde ince metal; pedlerin çevresinde metalin kazındığı boşluk koyu kalıyor
    const zem = cx.createLinearGradient(0, 0, w, h); zem.addColorStop(0, '#232b3f'); zem.addColorStop(0.5, '#1a2133'); zem.addColorStop(1, '#141a29'); cx.fillStyle = zem; cx.fillRect(0, 0, w, h);
    cx.fillStyle = '#070b15'; cx.fillRect(X(-0.55), Y(0.62) + 8, 1.1 * s, (0.62 + 0.3) * s - 8); cx.fillRect(X(-1.1), Y(-0.55), 1.42 * s, 0.1 * s); cx.fillRect(X(0.18), Y(-0.25), 0.14 * s, 0.4 * s); cx.fillRect(X(-1.1), Y(0.62) - 7, 2.2 * s, 14);
    // pedler: 0,4 × 0,4 mm, aralık 0,1 mm (kondansatör)
    const pad = (x0: number) => { const m = cx.createLinearGradient(X(x0), Y(0.2), X(x0 + 0.4), Y(-0.2)); m.addColorStop(0, '#b9c3d6'); m.addColorStop(0.45, '#8793ab'); m.addColorStop(0.55, '#a3aec4'); m.addColorStop(1, '#707b94'); cx.fillStyle = m; cx.fillRect(X(x0), Y(0.2), 0.4 * s, 0.4 * s); cx.strokeStyle = '#dfe6f3'; cx.lineWidth = 1; cx.strokeRect(X(x0) + 0.5, Y(0.2) + 0.5, 0.4 * s - 1, 0.4 * s - 1); };
    pad(-0.45); pad(0.05);
    // eklem: iki ince uç ve çarpı
    cx.strokeStyle = R.sonuc; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(X(-0.05), Y(0)); cx.lineTo(X(0.05), Y(0)); cx.stroke();
    cx.beginPath(); cx.moveTo(X(-0.012), Y(-0.04)); cx.lineTo(X(0.012), Y(0.04)); cx.moveTo(X(-0.012), Y(0.04)); cx.lineTo(X(0.012), Y(-0.04)); cx.stroke();
    // sürücü hattı: alttan gelir, sağ pedin altında 0,08 mm aralıkta biter
    const surucu: [number, number][] = [[-1.0, -0.6], [0.25, -0.6], [0.25, -0.28]];
    cx.strokeStyle = R.rotasyonel; cx.lineWidth = Math.max(2, 0.02 * s); cx.lineCap = 'round'; cx.beginPath(); surucu.forEach(([x, y], i) => (i ? cx.lineTo(X(x), Y(y)) : cx.moveTo(X(x), Y(y)))); cx.stroke();
    // darbe: hat boyunca ilerleyen parlak nokta (zarfla parlar)
    const uzun = [1.25, 0.32], top = uzun[0] + uzun[1], pos = (a: number): [number, number] => { const d = a * top; return d < uzun[0] ? [-1.0 + d, -0.6] : [0.25, -0.6 + (d - uzun[0])]; };
    const uc = Math.min(1, u), zarf = zarfTuru === 'gauss' ? Math.exp(-((uc - 0.5) ** 2) / (2 * 0.125 ** 2)) : 1;
    const [px, py] = pos(Math.min(0.999, uc)); const par = 0.25 + 0.75 * zarf;
    cx.fillStyle = `rgba(255,170,230,${par})`; cx.beginPath(); cx.arc(X(px), Y(py), 4 + 5 * zarf, 0, 7); cx.fill();
    // okuma rezonatörü: sol pedin üstünde meander, okuma hattı üstte
    // meander (düz çizimle): dört dikey kol
    cx.strokeStyle = '#8fa3ff'; cx.lineWidth = Math.max(2, 0.018 * s); cx.beginPath(); const bas = -0.4; cx.moveTo(X(bas), Y(0.28)); cx.lineTo(X(bas), Y(0.55));
    for (let k = 0; k < 3; k++) { const x1 = bas + 0.1 * (k + 1); cx.lineTo(X(x1), Y(0.55)); cx.lineTo(X(x1), Y(k % 2 ? 0.55 : 0.34)); cx.lineTo(X(x1 + 0.05), Y(k % 2 ? 0.55 : 0.34)); cx.lineTo(X(x1 + 0.05), Y(0.55)); }
    cx.stroke();
    cx.strokeStyle = '#6f7bd6'; cx.setLineDash([6, 4]); cx.lineWidth = 2; cx.beginPath(); cx.moveTo(X(-1.0), Y(0.62)); cx.lineTo(X(1.0), Y(0.62)); cx.stroke(); cx.setLineDash([]);
    // etiketler
    cx.fillStyle = '#e7e0ff'; cx.textAlign = 'center'; cx.fillText('kondansatör: iki ped', X(0), Y(-0.2) + 16);
    cx.strokeStyle = R.sonuc; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(X(0), Y(0.04)); cx.lineTo(X(0), Y(0.27)); cx.stroke(); cx.fillStyle = R.sonuc; cx.textAlign = 'left'; cx.fillText('Josephson eklemi (ölçeksiz)', X(0.02), Y(0.27) - 2);
    cx.fillStyle = R.rotasyonel; cx.textAlign = 'left'; cx.fillText('sürücü hattı: mikrodalga girişi', X(-1.0), Y(-0.6) + 16);
    cx.fillStyle = '#8fa3ff'; cx.fillText('okuma rezonatörü', X(-0.2), Y(0.55) - 6);
    cx.fillStyle = '#9aa5ff'; cx.textAlign = 'right'; cx.fillText('okuma hattı', X(1.0), Y(0.62) - 6);
    // ölçek çubuğu: 0,5 mm
    cx.strokeStyle = '#ffffff'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(X(0.55), Y(-0.55)); cx.lineTo(X(1.05), Y(-0.55)); cx.moveTo(X(0.55), Y(-0.55) - 4); cx.lineTo(X(0.55), Y(-0.55) + 4); cx.moveTo(X(1.05), Y(-0.55) - 4); cx.lineTo(X(1.05), Y(-0.55) + 4); cx.stroke();
    cx.fillStyle = '#ffffff'; cx.textAlign = 'center'; cx.fillText('0,5 mm', X(0.8), Y(-0.55) - 8);
    // ölçeksiz eklem yakınlaştırması: Manhattan çarpı
    const bx = 12, by = h / 2 - 50, bw = 178, bh = 128;
    cx.fillStyle = 'rgba(7,12,24,0.92)'; cx.strokeStyle = r.cizgi; cx.lineWidth = 1; cx.fillRect(bx, by, bw, bh); cx.strokeRect(bx, by, bw, bh);
    cx.strokeStyle = '#c9b8ff'; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(bx + 14, by + 88); cx.lineTo(bx + 92, by + 88); cx.stroke();
    cx.strokeStyle = '#9fc3ff'; cx.beginPath(); cx.moveTo(bx + 70, by + 116); cx.lineTo(bx + 70, by + 60); cx.stroke();
    cx.fillStyle = R.sonuc; cx.fillRect(bx + 65, by + 83, 10, 10);
    cx.fillStyle = r.soluk; cx.textAlign = 'left'; cx.fillText('eklem, çok büyütülmüş', bx + 6, by + 14); cx.fillText('iki alüminyum şerit,', bx + 6, by + 28); cx.fillText('arada birkaç nm oksit', bx + 6, by + 42);
  }

  // ============================================================ BASAMAKLAR (LC ve eklem)
  function enCiz() {
    const [w, h] = tuvalHazirla(cEn, xEn), r = renkler(), cx = xEn; if (!w) return; yazi(cx);
    const U = 28, B = 22, Emin = -ej - 1, Emax = Math.max(sev.E0 + sev.E[6] + 3, -ej + 2.4 * lcF * 0 + 1);
    const Y = (e: number) => U + (1 - (e - Emin) / (Emax - Emin)) * (h - U - B);
    const kol = (x0: number, gw: number, lc: boolean) => {
      const X = (phi: number) => x0 + gw / 2 + (phi / (Math.PI * 1.15)) * (gw / 2);
      cx.strokeStyle = r.cizgi; cx.lineWidth = 1; cx.beginPath();
      for (let k = 0; k <= 120; k++) { const ph = (k / 120 - 0.5) * 2.3 * Math.PI, v = lc ? -ej + (ej * ph * ph) / 2 : -ej * Math.cos(ph); const yy = Y(Math.min(v, Emax)); k ? cx.lineTo(X(ph), yy) : cx.moveTo(X(ph), yy); } cx.stroke();
      const M = 7;
      for (let m = 0; m < M; m++) {
        const e = lc ? -ej + (m + 0.5) * lcF : sev.E0 + sev.E[m], vurgu = m < 2, col = lc ? LC_RENK : R.sonuc;
        const ph = lc ? Math.sqrt((2 * (e + ej)) / ej) : Math.acos(Math.max(-1, Math.min(1, -e / ej)));
        cx.strokeStyle = col; cx.globalAlpha = vurgu ? 1 : 0.55; cx.lineWidth = vurgu ? 2.2 : 1.4; cx.beginPath(); cx.moveTo(X(-ph), Y(e)); cx.lineTo(X(ph), Y(e)); cx.stroke(); cx.globalAlpha = 1;
        if (!lc && m < 3) { // ψ_m(φ), kendi seviyesinin üstüne soluk
          let mx = 0; const N = 100, v: number[] = []; for (let k = 0; k <= N; k++) { const a = T.psiPhi(sev, m, ((k / N) - 0.5) * 2 * Math.PI); v.push(a); mx = Math.max(mx, Math.abs(a)); }
          cx.strokeStyle = 'rgba(242,181,68,0.55)'; cx.lineWidth = 1; cx.beginPath(); v.forEach((a, k) => { const xx = X(((k / N) - 0.5) * 2 * Math.PI), yy = Y(e) - (a / mx) * 18; k ? cx.lineTo(xx, yy) : cx.moveTo(xx, yy); }); cx.stroke();
        }
      }
      cx.fillStyle = r.soluk; cx.textAlign = 'center'; cx.fillText(lc ? 'LC: V = ½ E_J φ²' : 'eklem: V = −E_J cos φ', x0 + gw / 2, h - 6);
    };
    const yar = w / 2; kol(8, yar - 14, true); kol(yar + 6, yar - 14, false);
    // aralıklar
    cx.textAlign = 'left'; cx.fillStyle = LC_RENK; cx.fillText(`her basamak ${sayi(lcF, 3)} GHz`, 12, 16);
    cx.fillStyle = R.sonuc; cx.fillText(`f01 = ${sayi(f01, 3)} · f12 = ${sayi(f12, 3)} GHz`, yar + 8, 16);
  }

  // ============================================================ NÜFUSLAR
  function popCiz() {
    const [w, h] = tuvalHazirla(cPop, xPop), r = renkler(), cx = xPop; if (!w) return; yazi(cx);
    const L = 34, U = 22, B = 36, Hh = h - U - B, Y = (p: number) => U + (1 - p) * Hh, M = 8, gw = (w - L - 10) / M;
    const kT = izT[Math.min(izT.length - 1, Math.round(Math.min(1, u) * (izT.length - 1)))] ?? [], kL = izL[Math.min(izL.length - 1, Math.round(Math.min(1, u) * (izL.length - 1)))] ?? [];
    cx.strokeStyle = r.cizgi; cx.lineWidth = 1; cx.fillStyle = r.soluk; cx.textAlign = 'right';
    for (const p of [0, 0.5, 1]) { cx.beginPath(); cx.moveTo(L, Y(p)); cx.lineTo(w - 10, Y(p)); cx.stroke(); cx.fillText(ondalik(p, p === 0.5 ? 1 : 0), L - 5, Y(p) + 4); }
    for (let m = 0; m < M; m++) {
      const x0 = L + m * gw, bw = (gw - 8) / 2, pl = kL[m] ?? 0, pt = kT[m] ?? 0;
      cx.fillStyle = LC_RENK; cx.fillRect(x0 + 2, Y(pl), bw, h - B - Y(pl)); cx.fillStyle = R.sonuc; cx.fillRect(x0 + 4 + bw, Y(pt), bw, h - B - Y(pt));
      cx.fillStyle = r.soluk; cx.textAlign = 'center'; cx.fillText(`${m}`, x0 + gw / 2, h - B + 14);
    }
    const yuk = kL.slice(M).reduce((a, b) => a + b, 0);
    cx.fillStyle = LC_RENK; cx.fillRect(L, 6, 9, 9); cx.fillStyle = r.soluk; cx.textAlign = 'left'; cx.fillText('LC', L + 13, 15); cx.fillStyle = R.sonuc; cx.fillRect(L + 46, 6, 9, 9); cx.fillStyle = r.soluk; cx.fillText('transmon', L + 59, 15);
    cx.textAlign = 'left'; cx.fillStyle = r.soluk; cx.fillText(`|n⟩ · LC ≥ 8: ${yuzde(yuk)} · transmon ≥ 2: ${yuzde(kT.slice(2).reduce((a, b) => a + b, 0))}`, L, h - 6);
  }

  // ============================================================ KAÇAK
  function kacCiz() {
    const [w, h] = tuvalHazirla(cKac, xKac), r = renkler(), cx = xKac; if (!w) return; yazi(cx);
    const L = 44, U = 14, B = 40, Wd = w - L - 10, Ht = h - U - B, lo = -5, hi = 2; // log10(%): 1e-5 … 100
    const X = (t: number) => L + (Math.log(t / SURE_MIN) / Math.log(SURE_MAX / SURE_MIN)) * Wd, Y = (p: number) => U + (1 - (Math.log10(Math.max(p * 100, 10 ** lo)) - lo) / (hi - lo)) * Ht;
    cx.strokeStyle = r.cizgi; cx.fillStyle = r.soluk; cx.lineWidth = 1; cx.textAlign = 'right';
    for (let e = lo; e <= hi; e += 1) { const y = U + (1 - (e - lo) / (hi - lo)) * Ht; cx.beginPath(); cx.moveTo(L, y); cx.lineTo(w - 10, y); cx.stroke(); if ((e - lo) % 1 === 0) cx.fillText(e <= -1 ? `10${ust(e)}` : e === 0 ? '1' : `${10 ** e}`, L - 5, y + 4); }
    cx.textAlign = 'center'; for (const t of [2, 5, 10, 20, 50, 100]) { cx.fillText(`${t}`, X(t), h - B + 14); }
    cx.textAlign = 'left'; cx.fillText('darbe süresi T (ns, log) · kaçak: |2⟩ ve üstü (%, log)', L, h - 6);
    const egri = (v: number[], col: string, kal: number) => { cx.strokeStyle = col; cx.lineWidth = kal; cx.beginPath(); v.forEach((p, i) => (i ? cx.lineTo(X(Tgrid[i]), Y(p)) : cx.moveTo(X(Tgrid[i]), Y(p)))); cx.stroke(); };
    egri(kacakDik, LC_RENK, zarfTuru === 'dikdortgen' ? 2.6 : 1.3); egri(kacakGauss, R.sonuc, zarfTuru === 'gauss' ? 2.6 : 1.3);
    const x = X(sureNs); cx.strokeStyle = R.rotasyonel; cx.setLineDash([4, 4]); cx.beginPath(); cx.moveTo(x, U); cx.lineTo(x, U + Ht); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle = R.rotasyonel; cx.beginPath(); cx.arc(x, Y(kacakNok), 4, 0, 7); cx.fill();
    // |α| ile bant genişliği: 1/T = |α| olduğu süre
    const Ta = 1 / (1e-3 * Math.abs(alfa)) / 1; // ns cinsinden 1/|α|
    if (Ta > SURE_MIN && Ta < SURE_MAX) { cx.strokeStyle = r.soluk; cx.beginPath(); cx.moveTo(X(Ta), U); cx.lineTo(X(Ta), U + 10); cx.stroke(); cx.fillStyle = r.soluk; cx.textAlign = 'left'; cx.fillText('1/T = |α|', X(Ta) + 4, U + 10); }
    cx.textAlign = 'right'; cx.fillStyle = R.sonuc; cx.fillText('Gauss', w - 12, U + 12); cx.fillStyle = LC_RENK; cx.fillText('dikdörtgen', w - 12, U + 26);
  }

  // ============================================================ SICAKLIK
  function sicCiz() {
    const [w, h] = tuvalHazirla(cSic, xSic), r = renkler(), cx = xSic; if (!w) return; yazi(cx);
    const U = 22, B = 36, Hh = h - U - B, Y = (z: number) => U + (1 - (z + 1) / 2) * Hh, kol = (x0: number, gw: number, f: number, ad: string) => {
      const z = K.zDenge(f, sicK);
      cx.strokeStyle = r.cizgi; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(x0, Y(0)); cx.lineTo(x0 + gw, Y(0)); cx.moveTo(x0 + gw / 2, Y(1)); cx.lineTo(x0 + gw / 2, Y(-1)); cx.stroke();
      cx.fillStyle = R.z; cx.globalAlpha = 0.28; cx.fillRect(x0 + gw / 2 - 12, Math.min(Y(0), Y(z)), 24, Math.abs(Y(z) - Y(0))); cx.globalAlpha = 1;
      cx.strokeStyle = R.secili; cx.fillStyle = R.secili; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(x0 + gw / 2, Y(0)); cx.lineTo(x0 + gw / 2, Y(z)); cx.stroke();
      cx.beginPath(); cx.arc(x0 + gw / 2, Y(z), 4, 0, 7); cx.fill();
      cx.fillStyle = r.soluk; cx.textAlign = 'center'; cx.fillText(ad, x0 + gw / 2, h - B + 14); cx.fillText(`z_eq = ${z >= 0.9995 ? '1,000' : sayi(z, z < 0.01 ? 4 : 3)}`, x0 + gw / 2, h - B + 28);
    };
    cx.textAlign = 'right'; cx.fillStyle = r.soluk; cx.fillText('+1 |0⟩', 52, Y(1) + 4); cx.fillText('0', 52, Y(0) + 4); cx.fillText('−1 |1⟩', 52, Y(-1) + 4);
    kol(60, (w - 70) / 2, T_F_TIPIK, `bu devre ${sayi(T_F_TIPIK, 2)} GHz`); kol(60 + (w - 70) / 2, (w - 70) / 2, F_REKOR, `rekor ${sayi(F_REKOR, 2)} GHz`);
    cx.fillStyle = r.soluk; cx.textAlign = 'left'; cx.fillText(`T = ${kisa(sicK)} · denge oku, z bileşeni`, 62, 14);
  }
  let T_F_TIPIK = 4.97;

  // ============================================================ yazılar ve HUD
  function dugmeDurumu() { kok.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => b.classList.toggle('kb-ana', Math.abs(Math.log(+b.dataset.t! / sicK)) < 0.03)); }
  function yazilar() {
    dugmeDurumu();
    const Tus = sureNs / 1000, bant = T.bantGenisligiGHz(Tus), hf = K.hfKT(f01, sicK), zeq = K.zDenge(f01, sicK), p1 = K.p1Termal(f01, sicK), foton = T.termalFoton(f01, sicK);
    cikti('c', `${sayi(C, 0)} fF`); cikti('ic', `${sayi(Ic, 1)} nA`); cikti('sure', `${sayi(sureNs, sureNs < 10 ? 1 : 0)} ns`); cikti('sic', kisa(sicK));
    q('[data-devrenot]').textContent = `E_C = e²/2C ve E_J = ħI_c/2e. E_J/E_C = ${sayi(ej / ec, 0)}: ${ej / ec >= 50 ? 'eklem yükten çok akıya bakıyor, yük gürültüsü seviyeleri neredeyse oynatmıyor (transmon bölgesi).' : 'transmon bölgesinin (E_J/E_C ≳ 50) altındayım; yük gürültüsü seviyeleri oynatır.'}`;
    q('[data-darbenot]').textContent = `Darbenin frekans yayılımı kabaca 1/T = ${sayi(bant * 1000, 0)} MHz; |α| = ${sayi(Math.abs(alfa) * 1000, 0)} MHz. ${bant > Math.abs(alfa) ? '1/T, |α|\'yı aştı: darbe |1⟩→|2⟩ geçişini de sürüyor.' : '1/T, |α|\'nın altında: |1⟩→|2⟩ geçişi darbenin bandının dışında kalıyor.'}`;
    q('[data-sicnot]').textContent = `hf/k = ${sayi(K.hfPerK(f01) * 1000, 0)} mK. T bunun çok altına inince z_eq ≈ 1: kübit tabanda kalır. Ölçülen kübitler buzdolabından sıcak davranıyor: ${deger('sic-etkin').deger} mK etkin sıcaklık (Jin ve ark., PRL 114, 240501) ve başka bir çipte 60–80 mK (arXiv 1807.11342).`;
    q('[data-cumle]').textContent = `E_J/E_C = ${sayi(ej / ec, 0)}: LC'nin ${sayi(lcF, 2)} GHz'lik eşit basamakları eklemle ${sayi(f01, 3)} ve ${sayi(f12, 3)} GHz'e ayrılıyor. Aradaki ${sayi(Math.abs(alfa) * 1000, 0)} MHz fark, darbe yeterince uzunsa (1/T < |α| olunca) yalnız |0⟩ ve |1⟩'i sürmemi sağlıyor.`;
    hudYaz(kok, { ec: `${sayi(ec * 1000, 0)} MHz`, ej: `${sayi(ej, 2)} GHz`, oran: sayi(ej / ec, 1), lj: `${sayi(T.LJ(Ic * 1e-9) * 1e9, 2)} nH`, f01: `${sayi(f01, 3)} GHz`, f12: `${sayi(f12, 3)} GHz`, alfa: `${sayi(alfa * 1000, 0)} MHz`, bant: `${sayi(bant * 1000, 0)} MHz`, kacak: yuzde(kacakNok), lcn: sayi(T.lcOrtalamaBasamak(Math.PI), 2), hfkt: sayi(hf, hf < 0.1 ? 4 : 2), zeq: sayi(zeq, zeq < 0.01 ? 4 : 3), p1: yuzde(p1), foton: foton < 100 ? sayi(foton, foton < 0.01 ? 5 : 2) : sayi(foton, 0) });
  }

  // ============================================================ girdiler
  const cizHepsi = () => { cipCiz(); enCiz(); popCiz(); kacCiz(); sicCiz(); };
  const tamHesap = () => { devreHesapla(); T_F_TIPIK = f01; darbeHesapla(); kacakEgri(); yazilar(); cizHepsi(); };
  const oku = () => { C = +g('c').value; Ic = +g('ic').value; sureNs = sureOf(+g('sure').value); sicK = sicOf(+g('sic').value); };
  let bek = 0; const geciktir = (f: () => void) => { clearTimeout(bek); bek = window.setTimeout(f, 60); };
  // devre kaydırıcıları kirletir; geciktirilen tek hesap hangisi gerekiyorsa onu yapar (iki kaydırıcı 60 ms içinde oynarsa biri unutulmasın)
  let devreKirli = false;
  const hesaplaGec = () => geciktir(() => { if (devreKirli) { devreKirli = false; tamHesap(); } else { darbeHesapla(); yazilar(); cizHepsi(); } u = 0; });
  g('c').addEventListener('input', () => { oku(); devreKirli = true; hesaplaGec(); });
  g('ic').addEventListener('input', () => { oku(); devreKirli = true; hesaplaGec(); });
  g('sure').addEventListener('input', () => { oku(); hesaplaGec(); });
  g('sic').addEventListener('input', () => { oku(); yazilar(); sicCiz(); });
  kok.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => b.addEventListener('click', () => { sicK = +b.dataset.t!; g('sic').value = String(sicU(sicK)); yazilar(); sicCiz(); }));
  kok.querySelectorAll<HTMLButtonElement>('[data-zarf]').forEach((b) => b.addEventListener('click', () => {
    zarfTuru = b.dataset.zarf === 'dik' ? 'dikdortgen' : 'gauss';
    kok.querySelectorAll<HTMLButtonElement>('[data-zarf]').forEach((x) => { const a = x === b; x.setAttribute('aria-pressed', String(a)); x.classList.toggle('kb-ana', a); });
    darbeHesapla(); yazilar(); cizHepsi(); u = 0;
  }));
  q('[data-b="gonder"]').addEventListener('click', () => { u = 0; });
  q('[data-b="varsayilan"]').addEventListener('click', () => { g('c').value = '85'; g('ic').value = '30'; oku(); tamHesap(); u = 0; });

  // ---- döngü: yalnız ekrandayken (donguKur), azaltılmış harekette tek kare
  const SURE_EKRAN = 3.2; // s: darbenin ekranda sürmesi
  let kare = 0;
  const dongu = donguKur({
    eleman: kok,
    adim: (dt) => {
      if (!animAcik()) { u = 1; } else { u = Math.min(1.25, u + dt / SURE_EKRAN); if (u >= 1.25) u = 0; }
      cipCiz(); if (++kare % 2 === 0) popCiz();
    },
    degisince: (o) => { const b = q<HTMLButtonElement>('[data-oynat]'); b.textContent = o ? 'Duraklat' : 'Oynat'; b.setAttribute('aria-pressed', String(o)); },
  });
  q('[data-oynat]').addEventListener('click', () => dongu.degistir());

  const boyut = new ResizeObserver(() => cizHepsi()); [cCip, cEn, cPop, cKac, cSic].forEach((c) => boyut.observe(c));
  ayrilirkenYap(() => { clearTimeout(bek); dongu.durdur(); boyut.disconnect(); });
  oku(); tamHesap(); u = animAcik() ? 0 : 1;
}
