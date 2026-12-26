// YILDIZLARIN HARİTASI, çizim (v0.50.0): aynı yıldızlar önce Ankara'nın göğünde, sonra sıcaklık ve ışıma gücü eksenlerinde.
// Hesap yildiz-hesap.ts. Gökte: Hammer izdüşümü, ortada güney ufku; ufkun altı o an ayağımızın altında kalan gök.
import * as G from './gokyuzu';
import { anSec } from './rasat-an';
import { gozMenzili, hesapla, GUNES_T, omurMyr, type HYildiz, type Tur } from './yildiz-hesap';
import { isinimRengiHex } from './yolculuk/isinim';
import { hudYaz } from '../gorsel/hud';
import { gecisYap, yumusak, type Gecis } from '../sahne3b/gecis';
import { ayrilirkenYap } from '../sayfa';

interface Veri { takim: string[]; yildiz: number[]; ad: Record<string, [string, string]>; cizgi: Record<string, number[][]> }
interface Yakin { yildiz: number[]; ad: Record<string, string> }
interface Y extends HYildiz { ad: string; m: number; pc: number; gx: number; gy: number; hx: number; hy: number; rg: number; rh: number; s: number; goz: boolean; yakin: boolean; yok: boolean; a: number; hedef: number; gec: number }
type Kume = 'goz' | 'yakin' | 'iki';

const ANK = { enlem: 39.93, boylam: 32.86 }, D = Math.PI / 180;
const T_SOL = 34000, T_SAG = 2350, L_ALT = -4.9, L_UST = 6;
const AD: Record<string, string> = { "Barnard's Star": 'Barnard Yıldızı', "Van Maanen's Star": 'Van Maanen Yıldızı', "Kapteyn's Star": 'Kapteyn Yıldızı', "Luyten's Star": 'Luyten Yıldızı', Polaris: 'Kutup Yıldızı', 'Gl 244B': 'Sirius B', 'Gl 280B': 'Procyon B', 'Gl 166B': '40 Eridani B', 'Rigil Kentaurus': 'Alfa Centauri A', Toliman: 'Alfa Centauri B' };
const ETIKET = ['Güneş', 'Sirius', 'Vega', 'Betelgeuse', 'Rigel', 'Arcturus', 'Aldebaran', 'Deneb', 'Antares', 'Kutup Yıldızı', 'Proxima Centauri', 'Sirius B', 'Barnard Yıldızı', 'Alfa Centauri B'];
const TUR: Record<Tur, string> = { 'ana-kol': 'ana kol yıldızı', dev: 'dev', ustdev: 'üstdev', 'beyaz-cuce': 'beyaz cüce', ara: 'ana kolla devlerin arasında' };
const sayi = (x: number, b = 3) => { const r = Number(x.toPrecision(x >= 1000 ? 2 : b)); return r.toLocaleString('tr-TR', { maximumSignificantDigits: 4 }); };
const kez = (x: number) => (x >= 1e6 ? `${sayi(x / 1e6, 2)} milyon` : x >= 1e4 ? `${sayi(x / 1e3, 2)} bin` : sayi(x, 2));

export async function haritaKur(kok: HTMLElement): Promise<void> {
  const [ham, yk] = (await Promise.all([kok.dataset.veri!, kok.dataset.yakin!].map(async (u) => (await fetch(u)).json()))) as [Veri, Yakin];
  const q = <T extends Element>(s: string) => kok.querySelector<T>(s)!;
  const tuval = q<HTMLCanvasElement>('[data-tuval]'), c = tuval.getContext('2d')!, boyT = q<HTMLCanvasElement>('[data-boy]'), bc = boyT.getContext('2d')!;
  const ipucu = q<HTMLElement>('[data-ipucu]'), kay = q<HTMLInputElement>('[data-u]'), oynat = q<HTMLButtonElement>('[data-oynat]'), tam = q<HTMLButtonElement>('[data-tam]');
  const { ms, simdi } = anSec(Date.now(), ANK), M = G.gokMatrisi(ms, ANK);

  // ---------- yıldızlar ----------
  const ys: Y[] = [], sira: (Y | null)[] = [];
  const ekle = (ra: number, dec: number, m: number, bv: number, pc: number, ad: string, goz: boolean): Y => {
    // Renk yüzde bire yuvarlanmış; harita dikey çizgi çizgi görünmesin diye her yıldız kendi yuvarlama aralığına yayılıyor (kutudaki sayı değişmiyor)
    const h = hesapla(m, bv, pc || 100), hy = hesapla(m, bv + ((ys.length * 0.618034) % 1 - 0.5) * 0.01, pc || 100), v = G.carp(M, G.yon(ra, dec)), f = Math.asin(Math.max(-1, Math.min(1, v[2]))), l = (((G.azimut(v) % 360) - 180) * D) / 2, k = Math.sqrt(1 + Math.cos(f) * Math.cos(l));
    const y: Y = {
      ...h, ad: AD[ad] ?? ad, m, pc, goz, yakin: pc > 0 && pc <= 10, yok: false, a: 0, hedef: 0,
      gx: (Math.cos(f) * Math.sin(l)) / k, gy: Math.sin(f) / k / 2,
      hx: Math.log(T_SOL / hy.T) / Math.log(T_SOL / T_SAG), hy: (L_UST - Math.log10(hy.L)) / (L_UST - L_ALT),
      rg: goz ? Math.max(0.55, 3.6 - 0.52 * m) : 1.1, rh: Math.min(6, Math.max(1.05, 1.55 * h.R ** 0.2)), s: 0, gec: 0,
    };
    y.gec = Math.min(1, Math.max(0, y.hx)); ys.push(y); return y;
  };
  let uzakligiYok = 0, rengiYok = 0, rengiEksik = 0;
  for (let i = 0; i < ham.yildiz.length; i += 6) {
    const [ra, dec, m, bv, pc] = ham.yildiz.slice(i, i + 5);
    const y = ekle(ra / 1000, dec / 1000, m / 100, bv / 100, Math.max(0, pc / 10), ham.ad[i / 6]?.[0] ?? '', true), kizil = pc > 0 && bv > 170; sira.push(y);
    if (pc <= 0 || kizil) { y.yok = true; if (kizil) rengiYok++; else uzakligiYok++; } // gökte duruyor, haritaya giremiyor
  }
  for (let i = 0; i < yk.yildiz.length; i += 5) { const [ra, dec, m, bv, pc] = yk.yildiz.slice(i, i + 5); const y = ekle(ra / 1000, dec / 1000, m / 100, bv / 100, pc / 1000, yk.ad[i / 5] ?? '', false); if ((bv === 150 && y.MV > 11) || bv > 215 || bv === 0) { y.yok = true; rengiEksik++; } } // rengi katalogda yok (veri dosyasında 1,50, beyaz cücelerde 0 yazılmış) ya da tablonun dışında
  const gunes: Y = { ...hesapla(-26.76, 0.65, 1 / 206265), T: GUNES_T, L: 1, R: 1, ad: 'Güneş', m: -26.76, pc: 0, goz: true, yakin: true, yok: false, a: 1, hedef: 1, gx: 0, gy: 0, hx: Math.log(T_SOL / GUNES_T) / Math.log(T_SOL / T_SAG), hy: L_UST / (L_UST - L_ALT), rg: 0, rh: 3.2, s: 0, gec: 0 };
  { const v = G.carp(M, G.gunesYonu(ms)), f = Math.asin(v[2]), l = ((G.azimut(v) - 180) * D) / 2, k = Math.sqrt(1 + Math.cos(f) * Math.cos(l)); gunes.gx = (Math.cos(f) * Math.sin(l)) / k; gunes.gy = Math.sin(f) / k / 2; gunes.rg = 5; gunes.gec = gunes.hx; }
  ys.sort((a, b) => b.rh - a.rh); ys.push(gunes); // büyükler alta
  const etiketli = ETIKET.map((ad) => ys.find((y) => y.ad === ad)).filter((y): y is Y => !!y);

  // Renk: yüzey sıcaklığının kara cisim rengi; 24 basamak
  const DAMGA = 32, basamak = 24, damga = Array.from({ length: basamak }, (_, i) => {
    const T = 2400 * (10000 / 2400) ** (i / (basamak - 1)), k = document.createElement('canvas'); k.width = k.height = DAMGA; const d = k.getContext('2d')!, g = d.createRadialGradient(16, 16, 0, 16, 16, 16), r = isinimRengiHex(T);
    g.addColorStop(0, r); g.addColorStop(0.62, r); g.addColorStop(0.8, r + '55'); g.addColorStop(1, r + '00'); d.fillStyle = g; d.fillRect(0, 0, DAMGA, DAMGA); return k;
  });
  for (const y of ys) y.s = Math.round(Math.max(0, Math.min(1, Math.log(y.T / 2400) / Math.log(10000 / 2400))) * (basamak - 1));

  // ---------- durum ----------
  let u = 0, kume: Kume = 'goz', sec: Y = etiketli.find((y) => y.ad === 'Betelgeuse') ?? ys[0], uzeri: Y | null = null, W = 0, H = 0, gecis: Gecis | null = null, solma: Gecis | null = null, kare = 0, yaricapCizgi = true;
  const icinde = (y: Y) => y === gunes || (kume === 'iki' ? true : kume === 'goz' ? y.goz : y.yakin);
  const kutu = () => ({ x: 74, y: 26, w: W - 74 - 26, h: H - 26 - 62 });
  const yerH = (hx: number, hy: number): [number, number] => { const k = kutu(); return [k.x + hx * k.w, k.y + hy * k.h]; };
  const olcG = () => Math.max(1, Math.min((W - 40) / 2, H - 80));
  /** Sıcaklar önce ayrılır: göğün dağınıklığı renge göre sıraya giriyor. */
  const pay = (y: Y) => yumusak(Math.max(0, Math.min(1, (u * 1.6 - y.gec * 0.6))));
  const yer = (y: Y): [number, number, number] => { const p = pay(y), o = olcG(), [x2, y2] = yerH(y.hx, y.hy), x1 = W / 2 + y.gx * o, y1 = H / 2 - y.gy * o; return [x1 + (x2 - x1) * p, y1 + (y2 - y1) * p, y.rg + (y.rh - y.rg) * p]; };

  // ---------- çizim ----------
  function gokZemin(a: number) {
    const o = olcG(); c.globalAlpha = a;
    c.beginPath(); c.ellipse(W / 2, H / 2, o, o / 2, 0, 0, 7);
    c.save(); c.clip(); c.fillStyle = '#0a1226'; c.fillRect(0, 0, W, H / 2); c.fillStyle = '#0b0d10'; c.fillRect(0, H / 2, W, H / 2); c.restore();
    c.strokeStyle = '#7d8db04d'; c.lineWidth = 1; c.stroke(); c.strokeStyle = '#c9a86a99'; c.beginPath(); c.moveTo(W / 2 - o, H / 2); c.lineTo(W / 2 + o, H / 2); c.stroke();
    c.strokeStyle = '#8fb0e63a'; c.beginPath();
    for (const p of Object.values(ham.cizgi).flat()) for (let i = 1; i < p.length; i++) { const s = sira[p[i - 1]], t = sira[p[i]]; if (!s || !t) continue; const [x1, y1] = yer(s), [x2, y2] = yer(t); if (u < 0.02 && Math.abs(x1 - x2) > W / 4) continue; c.moveTo(x1, y1); c.lineTo(x2, y2); }
    c.stroke(); c.font = '500 13px "JetBrains Mono Variable", monospace'; c.fillStyle = '#d9bd86'; c.textAlign = 'center';
    for (const [ad, l] of [['doğu', -90], ['güney', 0], ['batı', 90]] as [string, number][]) { const h = (l * D) / 2; c.fillText(ad, W / 2 + (Math.sin(h) / Math.sqrt(1 + Math.cos(h))) * o, H / 2 + 17); }
    c.fillStyle = '#8f9bb3'; c.fillText(`ufkun üstü: ${simdi ? 'şimdi' : 'bu akşam'} görebileceklerin`, W / 2, H / 2 - o / 2 - 10); c.fillText('ufkun altı: ayağının altındaki gök', W / 2, H / 2 + o / 2 + 20); c.globalAlpha = 1;
  }
  function haritaZemin(a: number) {
    const k = kutu(); c.globalAlpha = a; c.lineWidth = 1; c.font = '13px "JetBrains Mono Variable", monospace';
    c.strokeStyle = '#ffffff12'; c.fillStyle = '#9aa7bf'; c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let e = -4; e <= 6; e += 2) { const y = yerH(0, (L_UST - e) / (L_UST - L_ALT))[1]; c.beginPath(); c.moveTo(k.x, y); c.lineTo(k.x + k.w, y); c.stroke(); c.fillText(['0,0001', '0,01', '1', '100', '10 bin', '1 milyon'][(e + 4) / 2], k.x - 10, y); }
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    for (let i = 0; i < 160; i++) { const T = T_SOL * (T_SAG / T_SOL) ** (i / 159); c.fillStyle = isinimRengiHex(T); c.fillRect(k.x + (i / 160) * k.w, k.y + k.h + 6, k.w / 160 + 1, 5); }
    c.fillStyle = '#9aa7bf'; for (const T of [30000, 20000, 10000, 7000, 5000, 4000, 3000]) { const x = yerH(Math.log(T_SOL / T) / Math.log(T_SOL / T_SAG), 0)[0]; c.fillRect(x, k.y + k.h + 11, 1, 5); c.fillText(T.toLocaleString('tr-TR'), x, k.y + k.h + 31); }
    c.fillText('sıcak ←  yüzey sıcaklığı (kelvin)  → soğuk', k.x + k.w / 2, k.y + k.h + 52);
    c.save(); c.translate(15, k.y + k.h / 2); c.rotate(-Math.PI / 2); c.fillText('ışıma gücü (Güneş = 1)', 0, 0); c.restore();
    if (yaricapCizgi) {
      c.save(); c.beginPath(); c.rect(k.x, k.y, k.w, k.h); c.clip(); c.setLineDash([3, 6]); c.font = '12px "JetBrains Mono Variable", monospace';
      for (const R of [0.01, 0.1, 1, 10, 100, 1000]) {
        const hy = (T: number) => (L_UST - Math.log10(R * R * (T / GUNES_T) ** 4)) / (L_UST - L_ALT), [x1, y1] = yerH(0, hy(T_SOL)), [x2, y2] = yerH(1, hy(T_SAG)); c.strokeStyle = '#ffffff30'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        // yazı çizginin kutuya girdiği yerde, çizgi boyunca
        const t0 = Math.max(0, (k.y - y1) / (y2 - y1)), t = R === 10 ? 0.84 : Math.min(0.97, t0 + (R === 0.01 ? 0.08 : R >= 100 ? 0.085 : 0.055)), ac = Math.atan2(y2 - y1, x2 - x1);
        c.save(); c.translate(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t); c.rotate(ac); const yazi = R === 1 ? 'Güneş boyunda' : R > 1 ? `Güneş'in ${R.toLocaleString('tr-TR')} katı` : R === 0.01 ? "Güneş'in yüzde biri (Dünya boyu)" : "Güneş'in onda biri"; c.setLineDash([]); c.lineWidth = 4; c.strokeStyle = '#05070f'; c.strokeText(yazi, 40, -6); c.fillStyle = '#aab6cc'; c.fillText(yazi, 40, -6); c.restore();
      }
      c.restore();
    }
    c.globalAlpha = 1;
  }
  function bolgeler(a: number) {
    c.globalAlpha = a; c.font = '600 17px "Space Grotesk Variable", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#eef2fa'; c.strokeStyle = '#05070fdd'; c.lineWidth = 5; c.lineJoin = 'round';
    const yaz = (s: string, T: number, L: number) => { const [x, y] = yerH(Math.log(T_SOL / T) / Math.log(T_SOL / T_SAG), (L_UST - L) / (L_UST - L_ALT)); c.strokeText(s, x, y); c.fillText(s, x, y); };
    if (kume !== 'yakin') { yaz('Üstdevler', 5900, 5.35); yaz('Devler', 3150, 1.55); }
    yaz('Ana kol', 6900, -0.35); if (kume !== 'goz') yaz('Beyaz cüceler', 8600, -4.25);
    c.globalAlpha = 1;
  }
  function etiketler() {
    c.font = '500 13px "JetBrains Mono Variable", monospace'; c.textAlign = 'left'; c.lineWidth = 4; c.lineJoin = 'round'; const dolu: [number, number, number, number][] = [];
    const liste = [sec, ...(uzeri && uzeri !== sec ? [uzeri] : []), gunes, ...etiketli.filter((y) => y !== sec && y !== gunes)];
    for (const y of liste) {
      if (y.a < 0.5 || (y.yok && u > 0.15) || (y === gunes && u < 0.5) || (!y.goz && u < 0.5 && y !== sec)) continue; const ad = y.ad || '', [x, yy, r] = yer(y);
      if (y === sec || y === uzeri) { c.strokeStyle = '#ffd27a'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, yy, r + 5, 0, 7); c.stroke(); c.lineWidth = 4; }
      if (y === gunes) { c.strokeStyle = '#ffffff'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, yy, r + 3, 0, 7); c.stroke(); c.lineWidth = 4; }
      if (!ad) continue; const g = c.measureText(ad).width, sag = x + r + 9 + g < W - 8, bx = sag ? x + r + 9 : x - r - 9 - g, kt: [number, number, number, number] = [bx - 3, yy - 9, g + 6, 18];
      if (dolu.some((d) => d[0] < kt[0] + kt[2] && kt[0] < d[0] + d[2] && d[1] < kt[1] + kt[3] && kt[1] < d[1] + d[3])) continue; dolu.push(kt);
      c.strokeStyle = '#05070fdd'; c.strokeText(ad, bx, yy + 4.5); c.fillStyle = y === sec ? '#ffd27a' : '#e4ebf8'; c.fillText(ad, bx, yy + 4.5);
    }
  }
  function ciz() {
    kare = 0; const an = performance.now(), g1 = gecis?.ilerle(an), g2 = solma?.ilerle(an);
    const dpr = Math.min(2, devicePixelRatio || 1); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#05070f'; c.fillRect(0, 0, W, H);
    const gok = Math.max(0, 1 - u * 2.6), har = Math.max(0, u * 2.2 - 1.2); if (gok > 0) gokZemin(gok); if (har > 0) haritaZemin(Math.min(1, har));
    for (const y of ys) { if (y.a <= 0.01) continue; const [x, yy, r] = yer(y), b = r / 0.62, p = pay(y), alt = (y.gy < 0 ? 0.45 + 0.55 * p : 1) * (y.yok ? Math.max(0, 1 - 3 * p) : 1); if (y === gunes && u < 0.05 && y.gy < 0) { c.globalAlpha = 0.6; } else c.globalAlpha = y.a * alt * (1 - p * (kume === 'yakin' ? 0 : 0.25)); c.drawImage(damga[y.s], x - b, yy - b, 2 * b, 2 * b); }
    c.globalAlpha = 1; if (har > 0) bolgeler(Math.min(1, har)); etiketler();
    if (g1 || g2) iste();
  }
  const iste = () => { if (!kare) kare = requestAnimationFrame(ciz); };

  // ---------- yan kutu ----------
  const GOVDE: [string, number][] = [["Merkür'ün", 83], ["Venüs'ün", 155], ["Dünya'nın", 215], ["Mars'ın", 327], ["Jüpiter'in", 1118]];
  function anlat(y: Y): string {
    const g = GOVDE.filter(([, r]) => y.R > r).pop(), kac = kez(y.L);
    if (y === gunes) return 'Haritanın ortasında, ana kolun üstünde. Ne en parlak ne en sönük; ama yakınımızdaki yıldızların çoğundan parlak.';
    if (y.tur === 'beyaz-cuce') return `Yakıtı bitmiş bir yıldızdan kalan çekirdek. Sıcak ama Dünya boyunda, o yüzden çok sönük.`;
    if (y.tur === 'ustdev' || y.tur === 'dev') return `${y.T < 5200 ? "Yüzeyi Güneş'ten soğuk ama öyle büyük ki" : 'Hem sıcak hem büyük;'} ${kac} Güneş kadar ışıyor.${g ? ` Güneş'in yerinde olsa yüzeyi ${g[0]} yörüngesini aşardı.` : ''}`;
    if (y.tur === 'ana-kol') { const o = omurMyr(y.L); return `Çekirdeğinde hidrojen yakıyor. Bu parlaklıkla yakıtı kabaca ${o >= 1e6 ? `${sayi(o / 1e6, 1)} trilyon` : o >= 1000 ? `${sayi(o / 1000, 2)} milyar` : `${sayi(o, 1)} milyon`} yıl yeter.`; }
    return 'Ana koldan ayrılmış ya da iki bölgenin arasında; ölçüm hatası da onu buraya düşürmüş olabilir.';
  }
  function kutuYaz() {
    const y = sec; q('[data-hud-kap] .hud-kutu-bas').textContent = y.ad || 'Adsız yıldız';
    hudYaz(kok, { tur: TUR[y.tur], uzak: y === gunes ? '8,3 ışık dakikası' : `${sayi(y.pc * G.PC_IY)} ışık yılı`, sicak: `${(Math.round(y.T / 50) * 50).toLocaleString('tr-TR')} K`, guc: y.L < 0.01 ? `1/${Number((1 / y.L).toPrecision(2)).toLocaleString('tr-TR')} Güneş` : `${kez(y.L)} Güneş`, yari: `${sayi(y.R, 2)} Güneş`, menzil: `${sayi(gozMenzili(y.MV) * G.PC_IY, 2)} ışık yılı` });
    q('[data-cumle]').textContent = anlat(y);
    const w = boyT.clientWidth, h = boyT.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); boyT.width = w * dpr; boyT.height = h * dpr; bc.setTransform(dpr, 0, 0, dpr, 0, 0);
    // gerçek boy oranı: büyük olan kutuya sığar, çok büyükse yalnız kenarı görünür
    const e = Math.max(1, y.R), rp = Math.max(0.5, Math.min(h * 0.36, h * 0.36)) / e, rs = rp, ry = y.R * rp, disk = (x: number, r: number, T: number) => { bc.fillStyle = isinimRengiHex(T); bc.beginPath(); bc.arc(x, h * 0.44, Math.max(0.8, r), 0, 7); bc.fill(); };
    disk(w * 0.3, ry, y.T); if (y !== gunes) disk(w * 0.78, rs, GUNES_T); bc.fillStyle = '#9aa7bf'; bc.font = '12px "JetBrains Mono Variable", monospace'; bc.textAlign = 'center'; bc.fillText(y.ad || 'bu yıldız', w * 0.3, h - 5); if (y !== gunes) bc.fillText('Güneş', w * 0.78, h - 5);
  }
  function sayimYaz() {
    const l = ys.filter((y) => icinde(y) && !y.yok && y !== gunes), p = l.filter((y) => y.L > 1).length, yuz = Math.round((p / l.length) * 100), dev = l.filter((y) => y.tur === 'dev' || y.tur === 'ustdev').length;
    q('[data-sayim]').innerHTML = kume === 'goz' ? `Gözle görünen <b>${l.length.toLocaleString('tr-TR')}</b> yıldız. <b>%${yuz}</b> kadarı Güneş'ten parlak, <b>${dev.toLocaleString('tr-TR')}</b> tanesi dev.` : kume === 'yakin' ? `33 ışık yılı içinden <b>${l.length}</b> yıldız. Yalnız <b>${p}</b> tanesi Güneş'ten parlak, <b>${l.filter((y) => !y.goz).length}</b> tanesini gözle göremiyoruz.` : 'İkisi üst üste: göz parlakları seçiyor, mahallemizi dolduranlar altta kalıyor.';
  }
  const yaz = () => { kay.value = String(u); oynat.textContent = u > 0.5 ? 'Göğe geri koy' : 'Haritaya diz'; tuval.setAttribute('aria-label', u > 0.5 ? 'Yıldızların haritası: yatay sıcaklık, düşey ışıma gücü' : "Ankara'nın göğü ve ufkun altı"); };
  const kumeSec = (k: Kume) => {
    kume = k; kok.querySelectorAll<HTMLElement>('[data-kume]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.kume === k)));
    const bas = ys.map((y) => y.a); for (const y of ys) y.hedef = icinde(y) ? 1 : 0; solma = gecisYap(0.8, (t) => ys.forEach((y, i) => { y.a = bas[i] + (y.hedef - bas[i]) * t; }));
    if (!icinde(sec)) { sec = etiketli.find((y) => y.ad === (k === 'yakin' ? 'Proxima Centauri' : 'Betelgeuse')) ?? gunes; kutuYaz(); } sayimYaz(); iste();
  };
  const git = (h: number) => { const b = u; gecis = gecisYap(3.6 * Math.abs(h - b), (t) => { u = b + (h - b) * t; yaz(); }, (t) => t); iste(); };

  // ---------- olaylar ----------
  const bul = (e: PointerEvent): Y | null => { const r = tuval.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let en: Y | null = null, d = 14; for (const s of ys) { if (s.a < 0.5 || s.yok) continue; const [a, b, rr] = yer(s), m = Math.hypot(a - x, b - y) - rr * 0.6 - (s.ad ? 1.5 : 0); if (m < d) { d = m; en = s; } } return en; };
  tuval.addEventListener('pointermove', (e) => {
    const y = bul(e); if (y !== uzeri) { uzeri = y; iste(); } tuval.style.cursor = y ? 'pointer' : 'default'; ipucu.hidden = !y; if (!y) return;
    ipucu.textContent = `${y.ad || 'Adsız yıldız'} · ${(Math.round(y.T / 50) * 50).toLocaleString('tr-TR')} K · ${TUR[y.tur]}`; const r = tuval.getBoundingClientRect(), x = e.clientX - r.left; ipucu.style.left = `${Math.min(x + 14, W - ipucu.offsetWidth - 8)}px`; ipucu.style.top = `${Math.min(e.clientY - r.top + 16, H - 34)}px`;
  });
  tuval.addEventListener('pointerleave', () => { uzeri = null; ipucu.hidden = true; iste(); });
  tuval.addEventListener('pointerdown', (e) => { const y = bul(e); if (y) { sec = y; kutuYaz(); iste(); } });
  kay.addEventListener('input', () => { gecis = null; u = Number(kay.value); const d = u; yaz(); kay.value = String(d); iste(); });
  oynat.addEventListener('click', () => git(u > 0.5 ? 0 : 1));
  kok.querySelectorAll<HTMLElement>('[data-kume]').forEach((d) => d.addEventListener('click', () => kumeSec(d.dataset.kume as Kume)));
  kok.querySelectorAll<HTMLElement>('[data-sec]').forEach((d) => d.addEventListener('click', () => { const y = etiketli.find((s) => s.ad === d.dataset.sec); if (!y) return; if (!icinde(y)) kumeSec('iki'); sec = y; kutuYaz(); if (u < 0.5) git(1); iste(); }));
  q<HTMLInputElement>('[data-yaricap]').addEventListener('change', (e) => { yaricapCizgi = (e.target as HTMLInputElement).checked; iste(); });
  if (document.fullscreenEnabled) { tam.hidden = false; tam.addEventListener('click', () => (document.fullscreenElement ? void document.exitFullscreen() : void kok.requestFullscreen())); }
  const tamDegis = () => { const a = document.fullscreenElement === kok; tam.textContent = a ? 'Küçült' : 'Tam ekran'; tam.setAttribute('aria-pressed', String(a)); };
  document.addEventListener('fullscreenchange', tamDegis);
  const boyut = new ResizeObserver(() => { const r = tuval.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; if (!W) return; tuval.width = W * dpr; tuval.height = H * dpr; kutuYaz(); if (kare) { cancelAnimationFrame(kare); kare = 0; } ciz(); });
  boyut.observe(tuval);
  const gozcu = new IntersectionObserver((g) => { if (!g[g.length - 1].isIntersecting) { gecis?.bitir(); solma?.bitir(); iste(); } }); gozcu.observe(kok);
  ayrilirkenYap(() => { boyut.disconnect(); gozcu.disconnect(); document.removeEventListener('fullscreenchange', tamDegis); if (kare) cancelAnimationFrame(kare); });

  q('[data-an]').textContent = `Ankara, ${simdi ? 'şu an' : 'bu akşam'} ${new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })}`;
  q('[data-eksik]').textContent = `${uzakligiYok} yıldızın uzaklığı güvenilir değil, ${rengiYok} yıldız da renkten sıcaklık çıkaramayacağım kadar kızıl, ${rengiEksik} yakın cücenin de rengi katalogda eksik ya da hatalı; onlar gökte var, haritada yok.`;
  void document.fonts?.ready.then(iste); for (const y of ys) y.a = icinde(y) ? 1 : 0; kumeSec('goz'); kutuYaz(); yaz();
}
