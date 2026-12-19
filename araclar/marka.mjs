// Logo dosyalarını üretir (v0.11 · Görsel dil, logo yönü 2 · "Uzaylı imzası").
// Çalıştır: node araclar/marka.mjs   → public/marka/*.svg ve public/favicon.svg
// PNG'ler (paylaşım, Instagram) public/marka/kapak.html şablonundan tarayıcıyla çekilir;
// nasıl yapılacağı docs/gorsel-dil.md'de yazıyor.
//
// Çizim: kesikli bir üçgen (LISA'nın üçgeni, uydusuz), onu saran üç altın dalga halkası,
// ortada sitenin kara delik halkası. Bütün ölçüler 200×200'lük kutuda.
import { writeFileSync, mkdirSync } from 'node:fs';

const ALTIN = '#F2B544';
const BEYAZ = '#FFFFFF';
const DISK = '#FFB86B';
const DISK_ACIK = '#FFD9A8';
const ZEMIN = '#0A0A16';
const YAZI = '#ECE6D8';

/** Üç dalga halkası: içten dışa incelir ve solar. */
function halkalar(renk, opak = 0.9) {
  return [0, 1, 2]
    .map((i) => `<circle cx="100" cy="100" r="${44 + i * 15}" fill="none" stroke="${renk}" stroke-width="${(3.2 - i * 0.45).toFixed(2)}" stroke-opacity="${(opak - i * 0.16).toFixed(2)}"/>`)
    .join('');
}

/** Kesikli eşkenar üçgen, tepesi yukarıda. kesikli=false: küçük boyutta düz çizgi. */
function ucgen(renk, { R = 80, kalinlik = 2.2, kesikli = true } = {}) {
  const p = [0, 1, 2].map((k) => {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
    return `${(100 + R * Math.cos(a)).toFixed(1)},${(100 + R * Math.sin(a)).toFixed(1)}`;
  });
  return `<polygon points="${p.join(' ')}" fill="none" stroke="${renk}" stroke-width="${kalinlik}"${kesikli ? ' stroke-dasharray="7 6"' : ''} stroke-opacity=".8" stroke-linejoin="round"/>`;
}

/** Kara delik: siyah daire, eğik disk; diskin ön yarısı deliğin önünden geçer. */
function karaDelik({ disk = DISK, kenar = DISK_ACIK, ic = '#000', olcek = 1 } = {}) {
  const rx = 40 * olcek, ry = 10 * olcek, r = 17 * olcek;
  return (
    `<g transform="rotate(-12 100 100)">` +
    `<ellipse cx="100" cy="100" rx="${rx}" ry="${ry}" fill="none" stroke="${disk}" stroke-width="${4 * olcek}" stroke-opacity=".5"/>` +
    `<circle cx="100" cy="100" r="${r}" fill="${ic}" stroke="${kenar}" stroke-width="${2 * olcek}"/>` +
    `<path d="M${100 - rx} 100A${rx} ${ry} 0 0 0 ${100 + rx} 100" fill="none" stroke="${disk}" stroke-width="${4 * olcek}"/>` +
    `</g>`
  );
}

const simge = () => halkalar(ALTIN) + ucgen(BEYAZ) + karaDelik();
/** Tek renk (baskı, damga): her şey aynı renk, delik içi boş. */
const simgeTek = (renk) => halkalar(renk, 1) + ucgen(renk) + karaDelik({ disk: renk, kenar: renk, ic: 'none' });

const svg = (ic, { vb = '0 0 200 200', w, h, baslik = 'Uzaylı' } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${w ? ` width="${w}" height="${h}"` : ''} role="img" aria-label="${baslik}"><title>${baslik}</title>${ic}</svg>\n`;

/** Yanında "UZAYLI" yazısı: yazı yola çevrilmedi, Space Grotesk yüklü sayfada doğru görünür. */
const yazi = (renk, x, y, boy) =>
  `<text x="${x}" y="${y}" font-family="'Space Grotesk Variable','Space Grotesk',sans-serif" font-weight="700" font-size="${boy}" letter-spacing="${boy * 0.32}" fill="${renk}">UZAYLI</text>`;

mkdirSync('public/marka', { recursive: true });
const yaz = (ad, icerik) => writeFileSync(ad, icerik);

yaz('public/marka/logo.svg', svg(simge()));
yaz('public/marka/logo-tek.svg', svg(simgeTek(YAZI)));
yaz('public/marka/logo-tek-koyu.svg', svg(simgeTek('#14141B')));
// Üst şerit: küçük boyutta halkalar ve kesik çizgiler kaynaşmasın diye kalın, düz, iki halkalı.
const kucuk = halkalar(ALTIN).replace(/<circle[^>]*r="74"[^>]*\/>/, '').replace(/stroke-width="[\d.]+"/g, 'stroke-width="5"') + ucgen(BEYAZ, { kesikli: false, kalinlik: 4.5 }) + karaDelik({ olcek: 1.25 });
yaz('public/marka/logo-kucuk.svg', svg(kucuk));
yaz('public/favicon.svg', svg(`<rect width="200" height="200" rx="44" fill="${ZEMIN}"/>` + kucuk));
// Yazılı: simge solda, yazı sağda (720×200)
yaz('public/marka/logo-yazili.svg', svg(`<g>${simge()}</g>` + yazi(YAZI, 232, 122, 64), { vb: '0 0 720 200' }));
yaz('public/marka/logo-yazili-tek.svg', svg(`<g>${simgeTek(YAZI)}</g>` + yazi(YAZI, 232, 122, 64), { vb: '0 0 720 200' }));
// Dikey: simge üstte, yazı altta (300×300)
yaz('public/marka/logo-dikey.svg', svg(`<g transform="translate(50 10)">${simge()}</g>` + yazi(YAZI, 52, 268, 40), { vb: '0 0 300 300' }));
console.log('marka: 8 SVG yazıldı');
