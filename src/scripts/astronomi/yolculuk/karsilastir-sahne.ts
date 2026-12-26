// KARŞILAŞTIR: bütün cisimler yan yana. Asıl soru: AYNI BASINÇTA kim neyin içinde?
// Kaydırıcı bir basınç seçer (logaritmik). Her cisimde o basıncın yaşandığı yarıçap bulunur (P, merkezden yüzeye azalır),
// orada hangi katmanın olduğu, derinlik, sıcaklık ve yoğunluk okunur. Cismin merkez basıncı seçilenden küçükse oraya hiç inilmez.
// "Aynı ölçek" düğmesi diskleri gerçek yarıçap oranıyla çizer. Alttaki grafik yoğunluğu basınca göre verir (yatay çizgi yok: dikey çizgi seçilen basınçtır).
import type { Baglam } from './sahneler.ts';
import { RENK, type Sahne } from './gunes-sahne.ts';
import { PROFILLER, type Profil } from './profil.ts';
import { isinimRengiHex, parlaklik } from './isinim.ts';
import { sayiTr } from './kiyas.ts';

const CIZGI: Record<string, string> = { gunes: '#ffcf6b', dunya: '#7fe3ff', jupiter: '#ff9b6b', saturn: '#e8d28a', mars: '#ff6fd8' };
/** Madde rengi (malzeme numarasına göre). Güneş'in katmanları sıcaklığın gerçek ışıma renginden boyanır. */
const MADDE: Record<number, string> = { 4: '#c9b79c', 5: '#d9822b', 6: '#8a4b2d', 7: '#5d5047', 8: '#7a6a8f', 9: '#b9c4d6', 10: '#d8b98a' };
const LOG_MIN = 5, LOG_MAX = 16.5;

function yaz(cx: CanvasRenderingContext2D, s: string, x: number, y: number, renk = RENK.metin, hiza: CanvasTextAlign = 'left', boy = 12) {
  cx.fillStyle = renk; cx.font = `${boy}px "Space Grotesk", sans-serif`; cx.textAlign = hiza; cx.textBaseline = 'alphabetic'; cx.fillText(s, x, y);
}
function ust(n: number) { return String(n).replace(/-/g, '⁻').replace(/\d/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]); }
function bilim(x: number): string {
  const e = Math.floor(Math.log10(x)), m = x / 10 ** e;
  return `${sayiTr(m, 2)}·10${ust(e)}`;
}
function katmanRengi(p: Profil, i: number): string {
  const kt = p.katmanlar[i];
  if (p.id !== 'gunes') return MADDE[kt.malzeme] ?? '#888';
  const T = p.ornekle((kt.ic + kt.dis) / 2, 'dis').T, h = isinimRengiHex(T), n = parseInt(h.slice(1), 16), k = 0.16 + 0.84 * Math.sqrt(parlaklik(T));
  return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`;
}

/** Basıncın P olduğu r/R. P merkezden yüzeye azalır; merkez basıncı P'den küçükse null, yüzey basıncı P'den büyükse 1. */
export function basincYaricapi(p: Profil, P: number): number | null {
  if (p.ornekle(0, 'ic').P < P) return null;
  let lo = 0, hi = 1;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; (p.ornekle(m, 'dis').P > P ? (lo = m) : (hi = m)); }
  return (lo + hi) / 2;
}
export function katmanBul(p: Profil, r: number): number {
  for (let i = 0; i < p.katmanlar.length; i++) if (r <= p.katmanlar[i].dis + 1e-9) return i;
  return p.katmanlar.length - 1;
}

export function karsilastirSahnesi(b0: Baglam): Sahne {
  let ayniOlcek = false, logP = 11;
  const kayd = document.createElement('label'); kayd.style.cssText = 'display:flex;align-items:center;gap:8px;font:11px var(--yazi-hud);color:var(--soluk)';
  const gir = document.createElement('input'); gir.type = 'range'; gir.min = String(LOG_MIN); gir.max = String(LOG_MAX); gir.step = '0.02'; gir.value = String(logP); gir.style.width = '170px';
  gir.setAttribute('aria-label', 'Karşılaştırılacak basınç (logaritmik)');
  const deg = document.createElement('span'); deg.style.minWidth = '92px';
  const yazDeg = () => { deg.textContent = `P = ${bilim(10 ** logP)} Pa`; };
  yazDeg();
  kayd.append('Basınç', gir, deg);
  const dgm = document.createElement('button'); dgm.type = 'button'; dgm.className = 'dugme'; dgm.textContent = 'Aynı ölçeğe geç';
  gir.addEventListener('input', () => { logP = +gir.value; yazDeg(); b0.istek(); });
  dgm.addEventListener('click', () => { ayniOlcek = !ayniOlcek; dgm.textContent = ayniOlcek ? 'Aynı boya geç' : 'Aynı ölçeğe geç'; b0.istek(); });
  b0.dugmeler.append(kayd, dgm);
  const profiller: Profil[] = [PROFILLER.gunes, PROFILLER.jupiter, PROFILLER.saturn, PROFILLER.dunya, PROFILLER.mars];
  const Rmax = Math.max(...profiller.map((p) => p.R));
  // ρ(P) eğrileri: her basınç için o basıncın yarıçapındaki yoğunluk.
  const NG = 90;
  const egri = profiller.map((p) => Array.from({ length: NG + 1 }, (_, i) => {
    const lp = LOG_MIN + ((LOG_MAX - LOG_MIN) * i) / NG, r = basincYaricapi(p, 10 ** lp);
    return r === null ? null : ([lp, Math.log10(p.ornekle(r, 'dis').rho)] as [number, number]);
  }));
  return {
    adim() {},
    ciz(b) {
      const cx = b.cx, sol = 205, sag = b.w - 300, gen = sag - sol;
      if (gen < 560 || b.h < 520) { yaz(cx, 'Karşılaştırma için daha geniş bir pencere gerekli.', sol + 20, 120, RENK.soluk); return; }
      cx.fillStyle = RENK.zemin; cx.beginPath(); cx.roundRect(sol, 72, gen, b.h - 190, 10); cx.fill();
      const P = 10 ** logP;
      yaz(cx, `AYNI BASINÇTA (${bilim(P)} Pa) HER CİSİMDE NE VAR · ${ayniOlcek ? 'GERÇEK YARIÇAP ORANI' : 'AYNI BOY'}`, sol + 12, 92, RENK.cam, 'left', 11);
      const n = profiller.length, kol = (gen - 24) / n, Rd = Math.min(62, kol / 2 - 10), cy = 92 + 16 + Rd + 10;
      profiller.forEach((p, k) => {
        const x = sol + 12 + kol * (k + 0.5), rr = ayniOlcek ? Math.max(Rd * (p.R / Rmax), 1.2) : Rd, renk = CIZGI[p.id];
        for (let i = p.katmanlar.length - 1; i >= 0; i--) { cx.fillStyle = katmanRengi(p, i); cx.beginPath(); cx.arc(x, cy, Math.max(rr * p.katmanlar[i].dis, 0.8), 0, 7); cx.fill(); }
        cx.strokeStyle = 'rgba(232,236,255,0.3)'; cx.lineWidth = 1; cx.beginPath(); cx.arc(x, cy, rr, 0, 7); cx.stroke();
        const r = basincYaricapi(p, P);
        if (r !== null) { cx.strokeStyle = renk; cx.lineWidth = 2; cx.setLineDash([4, 3]); cx.beginPath(); cx.arc(x, cy, Math.max(rr * r, 0.8), 0, 7); cx.stroke(); cx.setLineDash([]); }
        yaz(cx, p.ad, x, cy + Rd + 20, renk, 'center', 13);
        // tablo sütunu
        let y = cy + Rd + 44;
        const o = r === null ? null : p.ornekle(r, 'dis');
        if (!o || r === null) { yaz(cx, 'buraya inmez', x, y, RENK.soluk, 'center', 12); yaz(cx, `merkez P ${bilim(p.ornekle(0, 'ic').P)} Pa`, x, y + 16, RENK.soluk, 'center', 10); return; }
        const kt = p.katmanlar[katmanBul(p, r)];
        const sat = (s: string, renk2 = RENK.metin, boy = 11.5) => { yaz(cx, s, x, y, renk2, 'center', boy); y += 16; };
        sat(kt.ad.replace(/ \(yorum\)/, ''), renk, 12);
        sat(`derinlik ${sayiTr((1 - r) * p.R, 3)} km`);
        sat(o.Talt && o.Tust ? `T ${sayiTr(o.Talt, 2)}–${sayiTr(o.Tust, 2)} K` : `T ${sayiTr(o.T, 3)} K`);
        sat(`ρ ${o.rho >= 1000 ? sayiTr(o.rho / 1000, 3) + ' g/cm³' : sayiTr(o.rho, 3) + ' kg/m³'}`);
        sat(`${o.Tetiket === 'tahmin' ? '○ T tahmin' : o.Tetiket === 'olculen' ? '● T ölçülen' : '◐ T model'}`, RENK.soluk, 10);
      });
      // ρ(P) grafiği
      const gx = sol + 60, gy = 92 + 16 + Rd * 2 + 160, gw = gen - 90, gh = Math.max(70, b.h - 190 - (gy - 72) - 46);
      if (gh > 60) {
        cx.strokeStyle = 'rgba(232,236,255,0.2)'; cx.lineWidth = 1; cx.strokeRect(gx, gy, gw, gh);
        yaz(cx, 'yoğunluk ρ (kg/m³, log)', gx, gy - 6, RENK.soluk, 'left', 10);
        const lo = -1, hi = 5;
        egri.forEach((e, k) => {
          cx.strokeStyle = CIZGI[profiller[k].id]; cx.lineWidth = 1.8; cx.beginPath(); let basla = true;
          e.forEach((s) => { if (!s) return; const X = gx + ((s[0] - LOG_MIN) / (LOG_MAX - LOG_MIN)) * gw, Y = gy + gh - ((Math.min(Math.max(s[1], lo), hi) - lo) / (hi - lo)) * gh; basla ? cx.moveTo(X, Y) : cx.lineTo(X, Y); basla = false; });
          cx.stroke();
        });
        for (let e = LOG_MIN; e <= 16; e += 2) { const X = gx + ((e - LOG_MIN) / (LOG_MAX - LOG_MIN)) * gw; yaz(cx, `10${ust(e)}`, X, gy + gh + 13, RENK.soluk, 'center', 9); }
        for (let e = lo; e <= hi; e += 2) yaz(cx, `10${ust(e)}`, gx - 5, gy + gh - ((e - lo) / (hi - lo)) * gh + 3, RENK.soluk, 'right', 9);
        const X = gx + ((logP - LOG_MIN) / (LOG_MAX - LOG_MIN)) * gw;
        cx.strokeStyle = RENK.metin; cx.setLineDash([3, 4]); cx.beginPath(); cx.moveTo(X, gy); cx.lineTo(X, gy + gh); cx.stroke(); cx.setLineDash([]);
        yaz(cx, 'yatay: basınç (Pa). Her eğri cismin merkez basıncında biter. Dikey çizgi: seçtiğin basınç.', gx, gy + gh + 28, RENK.soluk, 'left', 10);
      }
    },
    yokEt() { kayd.remove(); dgm.remove(); },
  };
}
