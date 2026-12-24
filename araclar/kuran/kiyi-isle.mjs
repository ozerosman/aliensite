// Natural Earth 10m "land" GeoJSON'undan haritanın kıyı çizgisi dosyasını üretir (kamu malı).
// Kullanım: node araclar/kuran/kiyi-isle.mjs <ne_10m_land.geojson> [ne_10m_lakes.geojson]
// (Göl dosyası verilirse büyük göller — Hazar, Van, Urmiye… — kara içinde delik olarak eklenir.)
// Kaynak: https://github.com/nvkelso/natural-earth-vector (geojson/ne_10m_land.geojson).
// Çıktı: src/data/kuran/kiyi.json → { sinir: [boyMin, enMin, boyMax, enMax], halkalar: [[[boylam, enlem], ...], ...] }
// Halkalar çift-tek kuralıyla doldurulur (dış halka kara, iç halka göl/ada deliği). Harita penceresine kırpılır
// (Sutherland–Hodgman) ve Douglas–Peucker ile sadeleştirilir (0,004° ≈ 400 m).
import { readFileSync, writeFileSync } from 'node:fs';

const SINIR = [28, 6, 64, 42]; // boylam min, enlem min, boylam max, enlem max
const TOLERANS = 0.004;

const [girdi, gollerDosyasi] = process.argv.slice(2);
if (!girdi) throw new Error('Kullanım: node kiyi-isle.mjs <ne_10m_land.geojson> [ne_10m_lakes.geojson]');
const cografya = JSON.parse(readFileSync(girdi, 'utf8'));
const goller = gollerDosyasi ? JSON.parse(readFileSync(gollerDosyasi, 'utf8')) : { features: [] };

function kirp(halka) {
  let cikti = halka;
  const kenarlar = [
    [(p) => p[0] >= SINIR[0], (a, b) => [SINIR[0], a[1] + ((b[1] - a[1]) * (SINIR[0] - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= SINIR[2], (a, b) => [SINIR[2], a[1] + ((b[1] - a[1]) * (SINIR[2] - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= SINIR[1], (a, b) => [a[0] + ((b[0] - a[0]) * (SINIR[1] - a[1])) / (b[1] - a[1]), SINIR[1]]],
    [(p) => p[1] <= SINIR[3], (a, b) => [a[0] + ((b[0] - a[0]) * (SINIR[3] - a[1])) / (b[1] - a[1]), SINIR[3]]],
  ];
  for (const [icerde, kesisim] of kenarlar) {
    const girdi = cikti;
    cikti = [];
    if (girdi.length === 0) break;
    let onceki = girdi[girdi.length - 1];
    for (const simdi of girdi) {
      if (icerde(simdi)) {
        if (!icerde(onceki)) cikti.push(kesisim(onceki, simdi));
        cikti.push(simdi);
      } else if (icerde(onceki)) cikti.push(kesisim(onceki, simdi));
      onceki = simdi;
    }
  }
  return cikti;
}

function sadelestir(n, tol) {
  if (n.length < 4) return n;
  const tut = new Uint8Array(n.length);
  tut[0] = tut[n.length - 1] = 1;
  const yigin = [[0, n.length - 1]];
  while (yigin.length) {
    const [a, b] = yigin.pop();
    let enUzak = 0;
    let i0 = -1;
    const [ax, ay] = n[a];
    const [bx, by] = n[b];
    const dx = bx - ax;
    const dy = by - ay;
    const uz = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (n[i][0] - ax) - dx * (n[i][1] - ay)) / uz;
      if (d > enUzak) {
        enUzak = d;
        i0 = i;
      }
    }
    if (enUzak > tol && i0 > 0) {
      tut[i0] = 1;
      yigin.push([a, i0], [i0, b]);
    }
  }
  return n.filter((_, i) => tut[i]);
}

// Kapalı halka: yinelenen kapanış noktası atılır, halka en uzak noktadan ikiye bölünüp iki zincir ayrı sadeleştirilir.
function halkaSadelestir(h, tol) {
  const n = h.length > 1 && h[0][0] === h[h.length - 1][0] && h[0][1] === h[h.length - 1][1] ? h.slice(0, -1) : h;
  if (n.length < 4) return n;
  let j = 1;
  let en = -1;
  for (let i = 1; i < n.length; i++) {
    const d = Math.hypot(n[i][0] - n[0][0], n[i][1] - n[0][1]);
    if (d > en) {
      en = d;
      j = i;
    }
  }
  const a = sadelestir(n.slice(0, j + 1), tol);
  const b = sadelestir([...n.slice(j), n[0]], tol);
  return [...a, ...b.slice(1, -1)];
}

const alan = (h) => {
  let s = 0;
  for (let i = 0; i < h.length; i++) {
    const [x1, y1] = h[i];
    const [x2, y2] = h[(i + 1) % h.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s / 2);
};

const halkalar = [];
for (const ozellik of cografya.features) {
  const g = ozellik.geometry;
  const poligonlar = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  for (const poligon of poligonlar) {
    for (const halka of poligon) {
      const k = kirp(halka);
      if (k.length < 3) continue;
      const s = halkaSadelestir(k, TOLERANS);
      if (s.length < 4 || alan(s) < 0.0004) continue; // 0,02°'lik adacıklar atılır
      halkalar.push(s.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]));
    }
  }
}
// Büyük göller (0,3 derece² üstü) deliktir: çift-tek kuralıyla karadan çıkarılır.
for (const ozellik of goller.features) {
  const g = ozellik.geometry;
  if (!g) continue;
  const poligonlar = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  for (const poligon of poligonlar) {
    const k = kirp(poligon[0]);
    if (k.length < 3) continue;
    const s = halkaSadelestir(k, TOLERANS);
    if (s.length < 4 || alan(s) < 0.3) continue;
    halkalar.push(s.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]));
  }
}
writeFileSync(new URL('../../src/data/kuran/kiyi.json', import.meta.url), JSON.stringify({ sinir: SINIR, halkalar }));
console.log(`${halkalar.length} halka, ${halkalar.reduce((t, h) => t + h.length, 0)} nokta yazıldı.`);
