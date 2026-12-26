// DÜNYA SAHNELERİ.
//  kabuk      : levhalar ve hareketleri
//  manto      : taşınım hücreleri (yavaş, cm/yıl)
//  dış çekirdek: sıvı demir akışı ve onun ürettiği dipol alanı (şematik)
//  deprem     : (Nereden biliyoruz sekmesi) P ve S ışınları, S'nin sıvı çekirdekte durması, gölge bölgesi
//  tünel      : (isteğe bağlı) tünele bırakılan top; g(r) PREM'den
import type { Baglam } from './sahneler.ts';
import { RENK, type Sahne } from './gunes-sahne.ts';
import { izle, golgeBul, type Yol } from './dalga.ts';
import { DUNYA_R_KM } from './veri/dunya.ts';
import { sayiTr } from './kiyas.ts';

export const HUD = '11px "JetBrains Mono", monospace';
export function yaz(cx: CanvasRenderingContext2D, s: string, x: number, y: number, renk = RENK.metin, hiza: CanvasTextAlign = 'left', boy = 12) {
  cx.fillStyle = renk; cx.font = `${boy}px "Space Grotesk", sans-serif`; cx.textAlign = hiza; cx.textBaseline = 'alphabetic'; if (!/^#[01]/.test(renk)) { cx.strokeStyle = 'rgba(5,7,18,0.85)'; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.strokeText(s, x, y); } // parlak zeminde okunsun
  cx.fillText(s, x, y);
}
export function ok(cx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, renk: string, kal = 2, bas = 8) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  cx.strokeStyle = 'rgba(5,7,18,0.8)'; cx.lineWidth = kal + 3; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); cx.lineCap = 'butt';
  cx.strokeStyle = renk; cx.fillStyle = renk; cx.lineWidth = kal;
  cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke();
  cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x1 - bas * Math.cos(a - 0.45), y1 - bas * Math.sin(a - 0.45)); cx.lineTo(x1 - bas * Math.cos(a + 0.45), y1 - bas * Math.sin(a + 0.45)); cx.closePath(); cx.strokeStyle = 'rgba(5,7,18,0.8)'; cx.lineWidth = 2; cx.stroke(); cx.fill();
}
export function not(b: Baglam, satirlar: [string, string?][], x = 215, y = 78, w = 470) {
  const cx = b.cx; cx.fillStyle = RENK.zemin; cx.beginPath(); cx.roundRect(x, y, w, 14 + satirlar.length * 17, 8); cx.fill();
  satirlar.forEach(([s, r], i) => yaz(cx, s, x + 12, y + 21 + i * 17, r ?? (i ? RENK.soluk : RENK.metin), 'left', i ? 11 : 12));
}
export const bos = (b: Baglam) => ({ sol: 205, sag: b.w - 300 });

// ───────────────────────────── kabuk: levhalar ─────────────────────────────
export function levhaSahnesi(): Sahne {
  let t = 0;
  return {
    adim(dt) { t += dt; },
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), m = (sol + sag) / 2, y = b.h * 0.42;
      const k = Math.sin(t * 0.6) * 4;
      cx.lineWidth = 3;
      for (const yon of [-1, 1]) {
        const x0 = m + yon * (40 + k * 0.0), xs = m + yon * 150;
        ok(cx, x0 + yon * 20, y - 40, xs + yon * 60, y - 40, RENK.altin, 3, 10);
        yaz(cx, yon < 0 ? 'levha A' : 'levha B', xs + yon * 30, y - 52, RENK.altin, 'center', 12);
      }
      // sıcak malzeme sınırın altında yükselir (okyanus ortası sırtı gibi)
      ok(cx, m, y + 90, m, y + 10, RENK.gul, 3, 10);
      yaz(cx, 'sıcak manto yükselir', m, y + 108, RENK.gul, 'center', 11);
      not(b, [['Levhalar: kabuk ve üst mantonun katı üst kısmı parçalar halinde, yılda birkaç santimetre kayar.'], ['Hız GPS ve uydu ölçümleriyle ölçülür (yaklaşık 1–10 cm/yıl; ○ ÖLÇÜLEN).'], ['Oklar yönü gösterir; ölçekli değildir.']], 215, 78, 640);
    },
    yokEt() {},
  };
}

// ───────────────────────────── manto: taşınım ─────────────────────────────
export function mantoSahnesi(): Sahne {
  let t = 0;
  return {
    adim(dt) { t += dt; },
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), n = Math.max(2, Math.floor((sag - sol) / 300)), gen = (sag - sol) / n, y0 = b.h * 0.48, yar = Math.min(120, gen * 0.34);
      for (let i = 0; i < n; i++) {
        const x = sol + gen * (i + 0.5), yon = i % 2 ? -1 : 1, rx = yar * 1.3;
        const konum = (a: number): [number, number] => [x + Math.sin(a * yon) * rx, y0 - Math.cos(a * yon) * yar];
        cx.strokeStyle = 'rgba(232,236,255,0.14)'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(x, y0, rx, yar, 0, 0, 7); cx.stroke();
        for (let q = 0; q < 12; q++) {
          const a = ((t * 0.06 + q / 12) % 1) * Math.PI * 2, [px, py] = konum(a), [qx, qy] = konum(a + 0.12);
          const yuk = qy < py; // ekranda yukarı gidiyor = yükselen sıcak kaya
          const dx = qx - px, dy = qy - py, u = Math.hypot(dx, dy) || 1;
          ok(cx, px - (dx / u) * 7, py - (dy / u) * 7, px + (dx / u) * 7, py + (dy / u) * 7, yuk ? RENK.altin : RENK.cam, 2.5, 9);
        }
        yaz(cx, 'sıcak, yükselen', x + (yon > 0 ? -rx - 8 : rx + 8), y0 + 4, RENK.altin, yon > 0 ? 'right' : 'left', 11);
        if (!(i % 2) && i + 1 < n) yaz(cx, 'soğuk, batan', x + gen / 2, y0 + 4, RENK.cam, 'center', 11); // iki hücre arasında tek etiket
      }
      not(b, [['Manto taşınımı: katı kaya milyonlarca yılda, yılda birkaç santimetre akar.'], ['Altın oklar sıcak ve yükselen, camgöbeği oklar soğuk ve batan kayadır.'], ['Hücre sayısı ve biçimi şematiktir; derindeki akış modelden (○ MODEL) gelir.']], 215, 78, 600);
    },
    yokEt() {},
  };
}

// ───────────────────────────── dış çekirdek: sıvı demir ve dipol alanı ─────────────────────────────
export function dinamoSahnesi(): Sahne {
  let t = 0;
  return {
    adim(dt) { t += dt; },
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), mx = (sol + sag) / 2, my = b.h * 0.5, Rp = Math.min(120, b.h * 0.2);
      // Dünya, çekirdek ve iç çekirdek (yarıçap oranları PREM'den), dönme ekseni dikey
      cx.fillStyle = 'rgba(8,9,26,0.62)'; cx.beginPath(); cx.arc(mx, my, Rp, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(232,236,255,0.4)'; cx.lineWidth = 1; cx.beginPath(); cx.arc(mx, my, Rp, 0, 7); cx.stroke();
      cx.strokeStyle = 'rgba(255,207,107,0.7)'; cx.beginPath(); cx.arc(mx, my, Rp * 3480 / 6371, 0, 7); cx.stroke();
      cx.beginPath(); cx.arc(mx, my, Rp * 1221.5 / 6371, 0, 7); cx.stroke();
      // sıvı demir sütunları (dönme eksenine paralel; dış çekirdeğin içinde)
      for (const f of [-0.43, -0.34, -0.25, 0.25, 0.34, 0.43]) {
        const x = mx + f * Rp, yarim = Math.sqrt(Math.max(0, (Rp * 3480 / 6371) ** 2 - (f * Rp) ** 2)), yon = (Math.round(f * 100) % 2 === 0 ? 1 : -1) * Math.sign(f);
        const k = Math.sin(t * 0.9 + f * 9) * 0.5 * yarim;
        void k; ok(cx, x, my + yon * yarim * 0.85, x, my - yon * yarim * 0.85, yon > 0 ? RENK.altin : RENK.cam, 2.5, 8);
      }
      // dipol alan çizgileri: r = L·R·sin²θ; yönü ekvatorda kuzeye (yukarı)
      cx.strokeStyle = RENK.gul; cx.lineWidth = 1.6;
      for (const L of [1.7, 2.5, 3.6]) for (const yon of [-1, 1]) {
        const th0 = Math.asin(Math.sqrt(1 / L)), nk = (th: number): [number, number] => { const r = L * Math.sin(th) ** 2 * Rp; return [mx + yon * r * Math.sin(th), my - r * Math.cos(th)]; };
        cx.strokeStyle = RENK.gul; cx.lineWidth = 1.6; cx.beginPath(); for (let th = th0; th <= Math.PI - th0 + 1e-6; th += 0.03) { const [x, y] = nk(th); th === th0 ? cx.moveTo(x, y) : cx.lineTo(x, y); } cx.stroke();
        const [x1, y1] = nk(Math.PI / 2 + 0.0), [x0, y0] = nk(Math.PI / 2 + 0.06);
        ok(cx, x0, y0, x1, y1, RENK.metin, 1.5, 7);
      }
      yaz(cx, 'dönme ekseni', mx, my - Rp * 1.2 * 3.6 / 3.6 - 16, RENK.soluk, 'center', 10);
      cx.strokeStyle = 'rgba(232,236,255,0.25)'; cx.setLineDash([3, 4]); cx.beginPath(); cx.moveTo(mx, my - Rp * 1.15 - 4); cx.lineTo(mx, my + Rp * 1.15 + 4); cx.stroke(); cx.setLineDash([]);
      not(b, [['Dış çekirdek: sıvı demir–nikel. Akışı ve Dünya’nın dönmesi manyetik alanı üretir (jeodinamo).'], ['Alan yüzeyde ölçülür (○ ÖLÇÜLEN); çekirdekteki akış bundan çıkarılır (○ MODEL).'], ['Altın/camgöbeği: yükselen/batan demir. Pembe: alan çizgisi, yönü ekvatorda kuzeye.'], ['Şematik: gerçek alan dipol değildir, ekseni de yaklaşık 10° eğiktir.']], 215, 78, 640);
    },
    yokEt() {},
  };
}

// ───────────────────────────── deprem (Nereden biliyoruz) ─────────────────────────────
interface Iz { y: Yol }
export function depremSahnesi(b0: Baglam): Sahne {
  const pIsin: Iz[] = [], sIsin: Iz[] = [];
  for (let i = 1; i <= 34; i++) pIsin.push({ y: izle((1098 * i) / 35, 'P', 6) });
  for (let i = 1; i <= 26; i++) sIsin.push({ y: izle((1900 * i) / 27, 'S', 6) });
  const golge = golgeBul('P', 1500), golgeS = golgeBul('S', 1500);
  let sim = -1, seyir = 0; // saniye (deprem saati); -1 = başlamadı
  const dg = document.createElement('button'); dg.className = 'dugme'; dg.type = 'button'; dg.textContent = 'Depremi başlat';
  dg.addEventListener('click', () => { sim = 0; });
  b0.dugmeler.append(dg);
  function nokta(y: Yol, ts: number): { r: number; th: number; bitti: boolean } {
    const n = y.noktalar;
    if (ts >= n[n.length - 1].t) return { r: n[n.length - 1].r, th: n[n.length - 1].th, bitti: true };
    let i = 1; while (i < n.length - 1 && n[i].t < ts) i++;
    const a = n[i - 1], c = n[i], f = (ts - a.t) / Math.max(1e-9, c.t - a.t);
    return { r: a.r + (c.r - a.r) * f, th: a.th + (c.th - a.th) * f, bitti: false };
  }
  return {
    adim(dt) { seyir += dt; if (sim >= 0) sim = Math.min(sim + dt * 85, 1500); },
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), Rp = Math.min((b.h - 190) / 2, (sag - sol) * 0.25), mx = sol + Rp + 30, my = 78 + Rp + 10, sc = Rp / DUNYA_R_KM;
      const P = (r: number, th: number, yon: number): [number, number] => [mx + yon * r * sc * Math.sin(th), my - r * sc * Math.cos(th)];
      // katmanlar
      const kat: [number, string][] = [[6371, '#2a2a3c'], [6346.6, '#3a2c28'], [5711, '#4a3426'], [3480, '#6a3a1a'], [1221.5, '#b0b0b8']];
      for (const [r, ren] of kat) { cx.fillStyle = ren; cx.beginPath(); cx.arc(mx, my, r * sc, 0, 7); cx.fill(); }
      cx.strokeStyle = 'rgba(232,236,255,0.25)'; cx.lineWidth = 1; for (const r of [6371, 3480, 1221.5]) { cx.beginPath(); cx.arc(mx, my, r * sc, 0, 7); cx.stroke(); }
      yaz(cx, 'S ✕ burada durur', mx - 3480 * sc * 0.55, my + 3480 * sc * 0.85, RENK.gul, 'center', 10);
      yaz(cx, 'dış çekirdek (sıvı)', mx, my + 2100 * sc, RENK.metin, 'center', 10);
      yaz(cx, 'iç çekirdek', mx, my - 4, '#0a0a1c', 'center', 9);
      // ışınlar: sağda P (altın), solda S (camgöbeği)
      const ciz1 = (yol: Iz[], yon: number, renk: string, dalga: 'P' | 'S') => {
        cx.lineWidth = 1.2;
        for (const { y } of yol) {
          const bitiS = sim < 0 ? y.sure : Math.min(sim, y.sure);
          const nok = y.noktalar; cx.strokeStyle = renk; cx.globalAlpha = y.yansima ? 0.25 : 0.7; cx.beginPath();
          const [x0, y0] = P(nok[0].r, nok[0].th, yon); cx.moveTo(x0, y0);
          for (let i = 1; i < nok.length; i++) {
            if (nok[i].t > bitiS) { const e = nokta(y, bitiS); const [x1, y1] = P(e.r, e.th, yon); cx.lineTo(x1, y1); break; }
            const [x1, y1] = P(nok[i].r, nok[i].th, yon); cx.lineTo(x1, y1);
          }
          cx.stroke(); cx.globalAlpha = 1;
          if (sim >= 0 && sim < y.sure) { const e = nokta(y, sim); const [x1, y1] = P(e.r, e.th, yon); cx.fillStyle = renk; cx.beginPath(); cx.arc(x1, y1, 2.2, 0, 7); cx.fill(); }
          if (dalga === 'S' && y.son === 'durdu' && sim >= y.sure) { const e = nok[nok.length - 1]; const [x1, y1] = P(e.r, e.th, yon); cx.strokeStyle = RENK.gul; cx.beginPath(); cx.moveTo(x1 - 3, y1 - 3); cx.lineTo(x1 + 3, y1 + 3); cx.moveTo(x1 + 3, y1 - 3); cx.lineTo(x1 - 3, y1 + 3); cx.stroke(); }
        }
      };
      ciz1(pIsin, 1, RENK.altin, 'P'); ciz1(sIsin, -1, RENK.cam, 'S');
      // odak
      const [fx, fy] = P(DUNYA_R_KM, 0, 1); cx.fillStyle = RENK.gul; cx.beginPath(); cx.arc(fx, fy, 5, 0, 7); cx.fill();
      yaz(cx, 'deprem odağı', fx + 10, fy - 6, RENK.gul, 'left', 11);
      // gölge bölgesi: ışınların yüzeye inmediği aralık (veriden)
      if (sim >= 1100 || sim < 0 && false) {
        const a0 = (golge.mantleMax * Math.PI) / 180, a1 = (golge.disCekirdekMin * Math.PI) / 180;
        cx.strokeStyle = RENK.gul; cx.lineWidth = 6; cx.globalAlpha = 0.85; cx.beginPath();
        cx.arc(mx, my, 6371 * sc + 9, Math.PI / 2 - a1, Math.PI / 2 - a0); cx.stroke(); cx.beginPath();
        cx.arc(mx, my, 6371 * sc + 9, Math.PI / 2 + (golgeS.mantleMax * Math.PI) / 180, Math.PI / 2 + Math.PI); cx.stroke(); cx.globalAlpha = 1;
      }
      // sağ yazı bloğu
      const tx = mx + Rp + 40, tw = sag - tx; let y = 100;
      if (tw > 240) {
        yaz(cx, 'DEPREM DALGALARI', tx, y, RENK.cam, 'left', 12); y += 22;
        yaz(cx, 'sağ: P (basınç dalgası), sol: S (kesme dalgası)', tx, y, RENK.metin, 'left', 12); y += 17;
        yaz(cx, `deprem saati: ${sim < 0 ? 'beklemede' : `${sayiTr(sim / 60, 3)} dk`}`, tx, y, RENK.altin, 'left', 12); y += 28;
        yaz(cx, 'Gördüğün şeyler:', tx, y, RENK.cam, 'left', 12); y += 17;
        for (const s of ['• Derinde hız artar: ışınlar yukarı bükülür.', '• Dış çekirdekte P yavaşlar, aşağı bükülür.', '• S sıvı çekirdekte ilerleyemez, durur.']) { yaz(cx, s, tx, y, RENK.metin, 'left', 11); y += 15; }
        y += 10;
        yaz(cx, 'Işınlardan çıkan sonuçlar (model, PREM):', tx, y, RENK.cam, 'left', 12); y += 17;
        yaz(cx, `P gölge bölgesi: yaklaşık ${Math.round(golge.mantleMax)}° – ${Math.round(golge.disCekirdekMin)}°`, tx, y, RENK.gul, 'left', 12); y += 15;
        yaz(cx, `S doğrudan ulaşamaz: ${Math.round(golgeS.mantleMax)}° ötesi`, tx, y, RENK.gul, 'left', 12); y += 15;
        yaz(cx, `iç çekirdek P ışınları ≈ ${Math.round(golge.icCekirdekMin)}° ’den sonra`, tx, y, RENK.metin, 'left', 11); y += 20;
        yaz(cx, 'Gölge bölgesi elle çizilmedi: ışın inmeyen aralık.', tx, y, RENK.soluk, 'left', 11); y += 14;
        yaz(cx, 'Sismometreler bu boşlukları ölçer (○ ÖLÇÜLEN);', tx, y, RENK.soluk, 'left', 11); y += 14;
        yaz(cx, 'bu ışın hesabı PREM’den (○ MODEL). Kırınım yüzünden', tx, y, RENK.soluk, 'left', 11); y += 14;
        yaz(cx, 'ölçülen kenar ≈ 104°, hesaplanan birkaç derece içeride.', tx, y, RENK.soluk, 'left', 11);
      }
      void HUD; void seyir;
    },
    yokEt() { dg.remove(); },
  };
}

// ───────────────────────────── tüneli düşür ─────────────────────────────
import type { Profil } from './profil.ts';
import { PROFILLER } from './profil.ts';

/** Profilin g(r) değeri (m/s²); r km cinsinden merkezden uzaklık. */
function gOf(p: Profil, rkm: number): number {
  return p.ornekle(Math.min(Math.max(rkm / p.R, 0), 1), 'dis').g ?? 0;
}
/** Merkezden geçen tünelde bırakılan topun hareketi: x'' = −g(|x|)·işaret(x). Dönen: yüzeyden merkeze süre ve tam salınım süresi (s). */
export function dusmeSureleri(p: Profil): { ceyrek: number; donus: number; duzgun: number; g0: number } {
  const R = p.R * 1000, g0 = gOf(p, p.R);
  let x = R, v = 0, t = 0, ceyrek = 0;
  const h = 1;
  for (let i = 0; i < 40000; i++) {
    v += -Math.sign(x) * gOf(p, Math.abs(x) / 1000) * h; x += v * h; t += h;
    if (!ceyrek && x <= 0) { ceyrek = t; break; }
  }
  return { ceyrek, donus: ceyrek * 4, duzgun: 2 * Math.PI * Math.sqrt(R / g0), g0 };
}
const TUNEL_ADLAR: Partial<Record<string, string>> = { dunya: 'DÜNYA', mars: 'MARS', jupiter: 'JÜPİTER', saturn: 'SATÜRN' };
export function tunelSahnesi(b0: Baglam, kapat: () => void): Sahne {
  const P0 = b0.profil;
  const R = P0.R * 1000;
  let x = R, v = 0, ts = 0;
  const mine = dusmeSureleri(P0);
  const hepsi = (['dunya', 'mars', 'jupiter', 'saturn'] as const).map((id) => ({ id, ad: PROFILLER[id].ad, ...dusmeSureleri(PROFILLER[id]) }));
  const gaz = P0.id === 'jupiter' || P0.id === 'saturn';
  let gmax = 0; for (let i = 0; i <= 200; i++) gmax = Math.max(gmax, gOf(P0, (i / 200) * P0.R));
  const gTav = Math.ceil(gmax * 1.08 / 2) * 2;
  const kap = document.createElement('button'); kap.className = 'dugme'; kap.type = 'button'; kap.textContent = 'Tüneli kapat';
  kap.addEventListener('click', kapat); b0.dugmeler.append(kap);
  const dk = (s: number) => (s / 60 >= 100 ? sayiTr(s / 60, 3) : sayiTr(s / 60, 3)) + ' dk';
  return {
    adim(dt) {
      let kalan = dt * 90; // gerçek saniye başına 90 model saniyesi
      while (kalan > 0) { const h = Math.min(kalan, 1); v += -Math.sign(x) * gOf(P0, Math.abs(x) / 1000) * h; x += v * h; ts += h; kalan -= h; }
    },
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), w = Math.min(700, sag - sol - 10), h = Math.min(440, b.h - 215), px = sol + (sag - sol - w) / 2, py = 70;
      cx.fillStyle = 'rgba(8,9,26,0.88)'; cx.strokeStyle = 'rgba(127,227,255,0.35)'; cx.beginPath(); cx.roundRect(px, py, w, h, 10); cx.fill(); cx.stroke();
      cx.fillStyle = RENK.cam; cx.font = HUD; cx.textAlign = 'left'; cx.fillText(`TÜNELİ DÜŞÜR · ${TUNEL_ADLAR[P0.id] ?? P0.ad.toUpperCase()}’IN ORTASINDAN GEÇEN TÜNEL (MODEL)`, px + 12, py + 20);
      const tx = px + 70, ty0 = py + 44, ty1 = py + 44 + 270, orta = (ty0 + ty1) / 2, yar = (ty1 - ty0) / 2;
      cx.strokeStyle = RENK.soluk; cx.lineWidth = 8; cx.beginPath(); cx.moveTo(tx, ty0); cx.lineTo(tx, ty1); cx.stroke();
      cx.strokeStyle = '#0a0a1c'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(tx, ty0); cx.lineTo(tx, ty1); cx.stroke();
      const by = orta - (x / R) * yar;
      cx.fillStyle = RENK.altin; cx.beginPath(); cx.arc(tx, by, 7, 0, 7); cx.fill();
      for (const k of P0.katmanlar.slice(0, -1)) for (const sg of [-1, 1]) { const yy = orta - sg * k.dis * yar; cx.strokeStyle = 'rgba(232,236,255,0.3)'; cx.setLineDash([3, 4]); cx.beginPath(); cx.moveTo(tx - 20, yy); cx.lineTo(tx + 20, yy); cx.stroke(); cx.setLineDash([]); if (sg < 0) yaz(cx, k.ad, tx + 28, yy + 3, RENK.soluk, 'left', 10); }
      // g(r) grafiği
      const gx = px + 250, gw = w - 270, gy0 = ty0 + 8, gh = 120;
      cx.strokeStyle = 'rgba(232,236,255,0.25)'; cx.lineWidth = 1; cx.strokeRect(gx, gy0, gw, gh);
      yaz(cx, `g (m/s²), üst sınır ${gTav}`, gx, gy0 - 4, RENK.soluk, 'left', 10); yaz(cx, 'merkez', gx, gy0 + gh + 13, RENK.soluk, 'left', 10); yaz(cx, 'yüzey', gx + gw, gy0 + gh + 13, RENK.soluk, 'right', 10);
      cx.strokeStyle = RENK.cam; cx.lineWidth = 2; cx.beginPath();
      for (let i = 0; i <= 120; i++) { const g = gOf(P0, (i / 120) * P0.R); const X = gx + (i / 120) * gw, Y = gy0 + gh - (g / gTav) * gh; i ? cx.lineTo(X, Y) : cx.moveTo(X, Y); } cx.stroke();
      cx.strokeStyle = RENK.soluk; cx.setLineDash([4, 4]); cx.beginPath(); cx.moveTo(gx, gy0 + gh); cx.lineTo(gx + gw, gy0 + gh - (mine.g0 / gTav) * gh); cx.stroke(); cx.setLineDash([]);
      yaz(cx, 'kesikli: yoğunluk her yerde aynı olsaydı', gx + 8, gy0 + 14, RENK.soluk, 'left', 10);
      const gg = gOf(P0, Math.abs(x) / 1000), cxk = gx + (Math.abs(x) / R) * gw;
      cx.fillStyle = RENK.altin; cx.beginPath(); cx.arc(cxk, gy0 + gh - (gg / gTav) * gh, 5, 0, 7); cx.fill();
      let y = gy0 + gh + 34;
      yaz(cx, `top: merkezden ${sayiTr(Math.abs(x) / 1000, 4)} km · hız ${sayiTr(Math.abs(v), 3)} m/s · g = ${sayiTr(gg, 3)} m/s²`, gx, y, RENK.metin, 'left', 12); y += 18;
      yaz(cx, `geçen süre: ${dk(ts)}`, gx, y, RENK.altin, 'left', 12); y += 18;
      yaz(cx, `bu cisimde yüzeyden merkeze: ${dk(mine.ceyrek)} · tam salınım: ${dk(mine.donus)}`, gx, y, RENK.cam, 'left', 11); y += 15;
      yaz(cx, `yoğunluk her yerde aynı alınsaydı tam salınım: ${dk(mine.duzgun)}`, gx, y, RENK.soluk, 'left', 11);
      // yan yana düşme süreleri
      let ty = ty1 + 28;
      yaz(cx, 'AYNI TÜNEL, DÖRT CİSİM · yüzeyden merkeze düşme süresi (modellerden hesap)', px + 12, ty, RENK.cam, 'left', 11); ty += 16;
      const kol = (w - 24) / hepsi.length;
      hepsi.forEach((c, i) => {
        const o = c.id === P0.id;
        yaz(cx, c.ad, px + 12 + i * kol, ty, o ? RENK.altin : RENK.metin, 'left', 12);
        yaz(cx, dk(c.ceyrek), px + 12 + i * kol, ty + 15, o ? RENK.altin : RENK.metin, 'left', 12);
        yaz(cx, `düzgün: ${dk(c.duzgun / 4)}`, px + 12 + i * kol, ty + 29, RENK.soluk, 'left', 10);
      });
      ty += 50;
      if (gaz) {
        yaz(cx, `${P0.ad} katı değil: bir tünelin duvarı olmaz, top akışkana girer. Basınç megabar mertebesinde, sıcaklık binlerce kelvin.`, px + 12, ty, RENK.gul, 'left', 11); ty += 15;
        yaz(cx, 'Buradaki g(r) eğrisi yalnız “bu kütle dağılımının çekimi” sorusunun cevabı; gerçek bir düşüş değil.', px + 12, ty, RENK.soluk, 'left', 11);
      } else {
        yaz(cx, 'Hava direnci, dönme ve tünel duvarı yok sayıldı. Çekirdek yoğun olduğundan g derinde yüzeydekinden büyük olabilir.', px + 12, ty, RENK.soluk, 'left', 11);
      }
    },
    yokEt() { kap.remove(); },
  };
}
