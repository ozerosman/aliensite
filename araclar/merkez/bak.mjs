// Verilen sayfaları 1440x900'de açar, ekran görüntüsü alır, konsol hatalarını ve yatay taşmayı yazar.
// Çalıştır: node araclar/merkez/bak.mjs /elektronik/ /fizik/ · Görüntüler /tmp/bak0.png, /tmp/bak1.png ...
import p from 'puppeteer-core';
const b = await p.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let n = 0;
for (const yol of process.argv.slice(2)) {
  const g = await b.newPage(), hata = [];
  g.on('pageerror', (e) => hata.push('PE ' + e.message));
  g.on('console', (m) => ['error', 'warning'].includes(m.type()) && hata.push(m.text().slice(0, 200)));
  await g.setViewport({ width: 1440, height: 900 });
  const y = await g.goto('http://localhost:4330' + yol);
  await new Promise((r) => setTimeout(r, 3500));
  await g.screenshot({ path: `/tmp/bak${n}.png` });
  const tasma = await g.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(`bak${n++}`, yol, y?.status(), 'yatay taşma', Math.max(0, tasma), hata);
  await g.close();
}
await b.close();
