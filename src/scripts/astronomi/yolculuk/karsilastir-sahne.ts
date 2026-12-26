// KARŞILAŞTIR: Güneş ve Dünya yan yana. "Aynı boy" (varsayılan): ikisi aynı yarıçapla çizilir, iç yapıları kıyaslanır.
// "Aynı ölçek": gerçek yarıçap oranı (≈109). Altta T, ρ, P profilleri ortak bir r/R imleciyle okunur.
import type { Baglam } from './sahneler.ts';
import { RENK, type Sahne } from './gunes-sahne.ts';
import { PROFILLER, type Profil } from './profil.ts';
import { isinimRengiHex, parlaklik } from './isinim.ts';
import { basincKiyasi, sayiTr } from './kiyas.ts';

const cizgi = { gunes: RENK.altin, dunya: RENK.cam } as const;
function yaz(cx: CanvasRenderingContext2D, s: string, x: number, y: number, renk = RENK.metin, hiza: CanvasTextAlign = 'left', boy = 12) {
  cx.fillStyle = renk; cx.font = `${boy}px "Space Grotesk", sans-serif`; cx.textAlign = hiza; cx.textBaseline = 'alphabetic'; cx.fillText(s, x, y);
}
function halkaRengi(T: number): string {
  const h = isinimRengiHex(T), n = parseInt(h.slice(1), 16), k = 0.16 + 0.84 * Math.sqrt(parlaklik(T));
  return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`;
}
function bilim(x: number): string {
  const e = Math.floor(Math.log10(x)), m = x / 10 ** e;
  return `${sayiTr(m, 2)}·10${String(e).replace(/-/g, '⁻').replace(/\d/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c])}`;
}

export function karsilastirSahnesi(b0: Baglam): Sahne {
  let ayniOlcek = false, imlec = 0.5;
  const kayd = document.createElement('label'); kayd.style.cssText = 'display:flex;align-items:center;gap:8px;font:11px var(--yazi-hud);color:var(--soluk)';
  const gir = document.createElement('input'); gir.type = 'range'; gir.min = '0'; gir.max = '1'; gir.step = '0.005'; gir.value = '0.5'; gir.style.width = '110px';
  const deg = document.createElement('span'); deg.style.minWidth = '58px'; deg.textContent = 'r/R 0,50';
  kayd.append('İmleç', gir, deg);
  const dgm = document.createElement('button'); dgm.type = 'button'; dgm.className = 'dugme'; dgm.textContent = 'Aynı ölçeğe geç';
  gir.addEventListener('input', () => { imlec = +gir.value; deg.textContent = `r/R ${sayiTr(imlec, 3)}`; b0.istek(); });
  dgm.addEventListener('click', () => { ayniOlcek = !ayniOlcek; dgm.textContent = ayniOlcek ? 'Aynı boya geç' : 'Aynı ölçeğe geç'; b0.istek(); });
  b0.dugmeler.append(kayd, dgm);
  const profiller: Profil[] = [PROFILLER.gunes, PROFILLER.dunya];
  const N = 160;
  const egri = profiller.map((p) => Array.from({ length: N + 1 }, (_, i) => { const o = p.ornekle(Math.min(i / N, 0.99999), 'dis'); return [i / N, o.T, o.rho, o.P] as number[]; }));
  return {
    adim() {},
    ciz(b) {
      const cx = b.cx, sol = 205, sag = b.w - 300;
      if (sag - sol < 560 || b.h < 460) { yaz(cx, 'Karşılaştırma için daha geniş bir pencere gerekli.', sol + 20, 120, RENK.soluk); return; }
      cx.fillStyle = RENK.zemin; cx.beginPath(); cx.roundRect(sol, 72, sag - sol, b.h - 190, 10); cx.fill();
      yaz(cx, ayniOlcek ? 'AYNI ÖLÇEK · GERÇEK YARIÇAP ORANI' : 'AYNI BOY · İÇ YAPILAR KIYASLANIR', sol + 12, 92, RENK.cam, 'left', 11);
      // diskler
      const Rd = Math.min(110, (b.h - 330) / 2), cy = 92 + 18 + Rd + 14, x1 = sol + 20 + Rd + 10, x2 = x1 + 2 * Rd + 70;
      profiller.forEach((p, k) => {
        const x = k ? x2 : x1, rr = ayniOlcek ? (k ? Rd / (PROFILLER.gunes.R / PROFILLER.dunya.R) : Rd) : Rd;
        for (let i = 0; i < p.katmanlar.length; i++) {
          const kt = p.katmanlar[i], T = p.ornekle((kt.ic + kt.dis) / 2, 'dis');
          const Tk = T.Talt && T.Tust ? Math.sqrt(T.Talt * T.Tust) : T.T;
          cx.fillStyle = halkaRengi(Tk); cx.beginPath(); cx.arc(x, cy, Math.max(rr * kt.dis, 0.8), 0, 7); cx.fill();
        }
        cx.strokeStyle = 'rgba(232,236,255,0.3)'; cx.lineWidth = 1; cx.beginPath(); cx.arc(x, cy, Math.max(rr, 0.8), 0, 7); cx.stroke();
        for (const kt of p.katmanlar) { cx.beginPath(); cx.arc(x, cy, rr * kt.dis, 0, 7); cx.stroke(); }
        // imleç halkası
        cx.strokeStyle = cizgi[p.id]; cx.setLineDash([4, 4]); cx.lineWidth = 1.5; cx.beginPath(); cx.arc(x, cy, Math.max(rr * imlec, 0.8), 0, 7); cx.stroke(); cx.setLineDash([]);
        yaz(cx, p.ad, x, cy + Rd + 20, cizgi[p.id], 'center', 13);
        if (ayniOlcek && k) { cx.strokeStyle = RENK.soluk; cx.beginPath(); cx.moveTo(x, cy - 10); cx.lineTo(x, cy - 28); cx.stroke(); yaz(cx, 'Dünya (≈109 kat küçük)', x, cy - 34, RENK.soluk, 'center', 11); }
      });
      // tablo
      const ty = cy + Rd + 44;
      const satir = (ad: string, f: (p: Profil) => string, y: number) => { yaz(cx, ad, sol + 14, y, RENK.soluk, 'left', 11); yaz(cx, f(profiller[0]), x1 + Rd * 0.9, y, RENK.altin, 'right', 12); yaz(cx, f(profiller[1]), x2 + Rd * 0.9, y, RENK.cam, 'right', 12); };
      satir('yarıçap', (p) => `${sayiTr(p.R, 4)} km`, ty);
      satir('merkez T', (p) => { const o = p.ornekle(0); return o.Talt && o.Tust ? `${sayiTr(o.Talt, 3)}–${sayiTr(o.Tust, 3)} K` : `${bilim(o.T)} K`; }, ty + 17);
      satir('merkez P', (p) => `${bilim(p.ornekle(0).P)} Pa`, ty + 34);
      satir('merkez ρ', (p) => `${sayiTr(p.ornekle(0).rho / 1000, 3)} g/cm³`, ty + 51);
      yaz(cx, `Güneş merkezindeki basınç: ${basincKiyasi(PROFILLER.gunes.ornekle(0).P).metin}`, sol + 14, ty + 74, RENK.soluk, 'left', 11);
      yaz(cx, 'Halka rengi: o katmanın ortasındaki sıcaklığın gerçek ışıma rengi (10 000 K’da sabitlenir).', sol + 14, ty + 90, RENK.soluk, 'left', 11);
      // profil grafikleri
      const gx = x2 + Rd + 40, gw = sag - gx - 16;
      if (gw > 160) {
        const ad = ['sıcaklık T (K)', 'yoğunluk ρ (kg/m³)', 'basınç P (Pa)'];
        for (let g = 0; g < 3; g++) {
          const gy = 104 + g * 112, gh = 84, col = g + 1;
          const tum = egri.flatMap((e) => e.map((s) => Math.log10(Math.max(s[col], 1e-6)))), lo = Math.floor(Math.min(...tum.filter((v) => v > -6))), hi = Math.ceil(Math.max(...tum));
          cx.strokeStyle = 'rgba(232,236,255,0.2)'; cx.lineWidth = 1; cx.strokeRect(gx, gy, gw, gh);
          yaz(cx, ad[g], gx, gy - 5, RENK.soluk, 'left', 10); yaz(cx, `10${String(hi).replace(/-/g, '⁻').replace(/\d/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c])}`, gx - 4, gy + 8, RENK.soluk, 'right', 9);
          egri.forEach((e, k) => { cx.strokeStyle = k ? RENK.cam : RENK.altin; cx.lineWidth = 1.8; cx.beginPath(); e.forEach((s, i) => { const v = Math.log10(Math.max(s[col], 1e-6)), X = gx + s[0] * gw, Y = gy + gh - ((v - lo) / (hi - lo || 1)) * gh; i ? cx.lineTo(X, Y) : cx.moveTo(X, Y); }); cx.stroke(); });
          cx.strokeStyle = RENK.metin; cx.setLineDash([3, 4]); cx.beginPath(); cx.moveTo(gx + imlec * gw, gy); cx.lineTo(gx + imlec * gw, gy + gh); cx.stroke(); cx.setLineDash([]);
          const oku = profiller.map((p) => { const o = p.ornekle(Math.min(imlec, 0.99999), 'dis'); return g === 0 ? o.T : g === 1 ? o.rho : o.P; });
          yaz(cx, bilim(oku[0]), gx + gw, gy + gh + 13, RENK.altin, 'right', 10); yaz(cx, bilim(oku[1]), gx, gy + gh + 13, RENK.cam, 'left', 10);
        }
        yaz(cx, 'altın: Güneş, camgöbeği: Dünya · yatay: r/R · ölçek logaritmik', gx, 104 + 3 * 112 - 2, RENK.soluk, 'left', 10);
      }
    },
    yokEt() { kayd.remove(); dgm.remove(); },
  };
}
