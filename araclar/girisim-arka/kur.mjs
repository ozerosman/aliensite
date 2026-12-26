// Fizik'in arka plan resmini üretir: node araclar/girisim-arka/kur.mjs [chrome yolu]
// puppeteer-core ve sharp gerekir (sharp Astro ile geliyor).
import { build } from 'rolldown';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';
const kok = new URL('../..', import.meta.url).pathname;
const { output } = await build({ input: `${kok}araclar/girisim-arka/sahne.ts`, write: false, logLevel: 'silent', output: { format: 'iife', codeSplitting: false }, moduleTypes: { '.css': 'empty' } });
const b = await puppeteer.launch({ executablePath: process.argv[2] ?? '/usr/bin/google-chrome', protocolTimeout: 300000, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const s = await b.newPage(); s.on('pageerror', (e) => console.error(String(e))); s.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await s.setContent('<body style="margin:0"></body>'); await s.addScriptTag({ content: output[0].code });
const veri = await s.evaluate(() => window.__veri), png = await s.evaluate(() => document.querySelector('canvas').toDataURL('image/png').split(',')[1]);
mkdirSync(`${kok}public/fizik`, { recursive: true });
const cikti = await sharp(Buffer.from(png, 'base64')).webp({ quality: 82 }).toFile(`${kok}public/fizik/girisim-masasi.webp`);
writeFileSync(`${kok}src/sahneler/girisim/resim.json`, JSON.stringify(veri, null, 1) + '\n');
console.log(veri, `${Math.round(cikti.size / 1024)} KB`); await b.close();
