// Yale Bright Star Catalogue (BSC5, J2000) JSON'undan sitenin yıldız dosyasını üretir.
// Kullanım: node araclar/kuran/yildiz-isle.mjs <bsc5-short.json> [en-sönük-kadir=4.5]
// Girdi: https://github.com/brettonw/YaleBrightStarCatalog (bsc5-short.json). Katalog Yale / NASA ADC'den, kamu malı.
// Çıktı: src/data/kuran/yildizlar.json → [[sagAcikliDerece, dikAcikliDerece, kadir, sicaklikK|null, ad|null], ...] kadire göre sıralı.
// Özhareket yok: katalog J2000 konumudur, gökyüzü bileşeni bunu presesyonla tarihe getirir.
import { readFileSync, writeFileSync } from 'node:fs';

const [girdi, kadirSiniri = '4.5'] = process.argv.slice(2);
if (!girdi) throw new Error('Kullanım: node yildiz-isle.mjs <bsc5-short.json> [en-sönük-kadir]');
const sinir = Number(kadirSiniri);
const ham = JSON.parse(readFileSync(girdi, 'utf8'));

const sagAciklik = (s) => {
  const m = /^(\d+)h\s*(\d+)m\s*([\d.]+)s$/.exec(s.trim());
  if (!m) return null;
  return (Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600) * 15;
};
const dikAciklik = (s) => {
  const m = /^([+-])(\d+)°\s*(\d+)′\s*(\d+)″$/.exec(s.trim());
  if (!m) return null;
  const v = Number(m[2]) + Number(m[3]) / 60 + Number(m[4]) / 3600;
  return m[1] === '-' ? -v : v;
};

const yildizlar = [];
for (const y of ham) {
  const kadir = Number(y.V);
  if (!Number.isFinite(kadir) || kadir > sinir) continue;
  const ra = sagAciklik(y.RA ?? '');
  const dec = dikAciklik(y.Dec ?? '');
  if (ra === null || dec === null) continue;
  const k = Number(y.K);
  yildizlar.push([+ra.toFixed(4), +dec.toFixed(4), kadir, Number.isFinite(k) && k > 0 ? k : null, y.N ?? null]);
}
yildizlar.sort((a, b) => a[2] - b[2]);
writeFileSync(new URL('../../src/data/kuran/yildizlar.json', import.meta.url), JSON.stringify(yildizlar));
console.log(`${yildizlar.length} yıldız (V ≤ ${sinir}) yazıldı.`);
