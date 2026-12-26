// Hira'dan görünen arazi (v0.43.0): mekke.png yükseklik verisinden (SRTM, ~30 m) her yön ve yükseklik için ışın gönderir.
// Çıktı: public/kuran/arazi/hira-bakis.webp. R, G: yüzey normalinin doğu ve kuzey bileşeni; B: uzaklık (log), 255 = gök.
// node araclar/kuran/hira-bakis.mjs
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
const kok = new URL('../..', import.meta.url).pathname, D = Math.PI / 180;
const meta = JSON.parse(readFileSync(`${kok}public/kuran/arazi/meta.json`)).detay.find((d) => d.id === 'mekke');
const { data, info } = await sharp(`${kok}public/kuran/arazi/mekke.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const [B, G, Dg, K] = meta.sinir, W = info.width, H = info.height;
const ham = new Float32Array(W * H); for (let i = 0; i < W * H; i++) ham[i] = data[3 * i] * 256 + data[3 * i + 1] + data[3 * i + 2] / 256 - 32768;
const HIRA = [39.85944, 21.45833]; // tepe aşağıda çevreden aranır
const mx = 111320 * Math.cos(HIRA[1] * D), my = 110700;
const yuk = (lon, lat) => { const x = ((lon - B) / (Dg - B)) * W - 0.5, y = ((K - lat) / (K - G)) * H - 0.5, i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return NaN; const u = x - i, v = y - j, o = j * W + i; return (ham[o] * (1 - u) + ham[o + 1] * u) * (1 - v) + (ham[o + W] * (1 - u) + ham[o + W + 1] * u) * v; };
let tepe = [0, 0, -1]; for (let a = -40; a <= 40; a++) for (let b = -40; b <= 40; b++) { const lo = HIRA[0] + a * 1e-4, la = HIRA[1] + b * 1e-4, h = yuk(lo, la); if (h > tepe[2]) tepe = [lo, la, h]; }
const GOZ = tepe[2] + 2.5, z = (x, y) => yuk(tepe[0] + x / mx, tepe[1] + y / my);
const AZ = [40, 320], AL = [-36, 8], ADIM = 0.2, w = Math.round((AZ[1] - AZ[0]) / ADIM), h = Math.round((AL[1] - AL[0]) / ADIM), cik = Buffer.alloc(w * h * 3), ENU = 24000, R = 6371000 * 1.15; // Dünya'nın eğriliği, kırılmayla
for (let i = 0; i < w; i++) {
  const az = (AZ[0] + (i + 0.5) * ADIM) * D, s = Math.sin(az), c = Math.cos(az); let j = h - 1; // aşağıdan yukarı
  for (let r = 12; r < ENU && j >= 0; r += Math.max(3, r * 0.004)) {
    const e = z(s * r, c * r); if (Number.isNaN(e)) break;
    const a = Math.atan2(e - (r * r) / (2 * R) - GOZ, r) / D;
    while (j >= 0 && AL[1] - (j + 0.5) * ADIM <= a) {
      const g = Math.max(20, r * 0.006), nx = (z(s * r - g, c * r) - z(s * r + g, c * r)) / (2 * g), ny = (z(s * r, c * r - g) - z(s * r, c * r + g)) / (2 * g), n = Math.hypot(nx, ny, 1), o = 3 * (j * w + i);
      cik[o] = Math.round((nx / n) * 42 + 42) * 3; cik[o + 1] = Math.round((ny / n) * 42 + 42) * 3; cik[o + 2] = Math.min(250, Math.round((Math.log(r / 10) / Math.log(ENU / 10)) * 250)); j--;
    }
  }
  for (; j >= 0; j--) cik[3 * (j * w + i) + 2] = 255;
}
const o = await sharp(cik, { raw: { width: w, height: h, channels: 3 } }).webp({ lossless: true, effort: 6 }).toFile(`${kok}public/kuran/arazi/hira-bakis.webp`);
const kabe = [39.82617, 21.42250], dx = (kabe[0] - tepe[0]) * mx, dy = (kabe[1] - tepe[1]) * my, u = Math.hypot(dx, dy);
const bilgi = { tepe: tepe.map((v) => +v.toFixed(5)), az: AZ, al: AL, enUzak: ENU, kabe: { az: +((Math.atan2(dx, dy) / D + 360) % 360).toFixed(2), al: +(Math.atan2(yuk(...kabe) - GOZ, u) / D).toFixed(2), km: +(u / 1000).toFixed(2) } };
writeFileSync(`${kok}src/data/kuran/hira-bakis.json`, JSON.stringify(bilgi, null, 1) + '\n'); console.log(bilgi, w, h, `${Math.round(o.size / 1024)} KB`);
await sharp(cik, { raw: { width: w, height: h, channels: 3 } }).png().toFile('/tmp/hb.png');
