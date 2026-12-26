// ERATOSTHENES sahnesi (v0.49.0): çizim ve olaylar. Hesap: eratosthenes-geo.ts (testli).
// Tuval 2B; Güneş MÖ yıla göre uruk-geo.ts modelinden. Döngü yalnız "Günü akıt" sırasında, sahne ekrandayken ve sekme görünürken çalışır (donguKur).
import { donguKur, type Dongu } from '../sim/dongu';
import { ayrilirkenYap } from '../sayfa';
import { gunesDurumu } from './uruk-geo.ts';
import {
  cagMO, yazGunu, sehir, SEHIRLER, yerelSaat, ogleSaati, golge, ogleZenit, meridyenUzakligi, buyukDaire, cevre, eratosthenesSonucu,
  hataButcesi, duzGuneYuksekligi, duzZenit, ucuncuSehir, kureGunesi, duzGunesi, duzGunOzeti, kuyuPenceresi, kuyuKayma, syeneDonenceFarki,
  syeneDonencedeYil, kendinOlc, hesaplananGolge, GERCEK_MERIDYEN_CEVRESI, GUNES_YARICAP, R_YERKURE, STADYON, stadyonKm,
} from './eratosthenes-geo.ts';
import { egiklik, yuzyil } from './uruk-geo.ts';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const tr = (x: number, n = 1) => x.toFixed(n).replace('.', ',');
const isaret = (x: number, n = 1) => (x > 0 ? '+' : x < 0 ? '−' : '') + tr(Math.abs(x), n);

function tuvalKur(c: HTMLCanvasElement, w: number, h: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const g = c.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return g;
}

interface Renkler { zemin: string; metin: string; soluk: string; vurgu: string; vurgu2: string; sicak: string; cizgi: string }
function renkler(kok: HTMLElement): Renkler {
  const s = getComputedStyle(kok);
  const v = (n: string, y: string) => s.getPropertyValue(n).trim() || y;
  return { zemin: v('--zemin', '#efeadb'), metin: v('--metin', '#1e2618'), soluk: v('--soluk', '#5d6650'), vurgu: v('--vurgu', '#2e7a3c'), vurgu2: v('--vurgu-2', '#9a5b2a'), sicak: v('--sicak', '#c07a1c'), cizgi: v('--cizgi-parlak', 'rgba(52,112,60,.55)') };
}

interface Durum {
  yil: number; // MÖ
  gun: number; // gündönümünden +N
  saat: number; // Syene yerel ortalama güneş saati
  model: 'kure' | 'duz';
  adim: number;
  yakin: boolean;
  ucuncu: string;
  okuma: number;
  kuyuW: number;
  kuyuD: number;
}

export function eratosthenesKur(kok: HTMLElement) {
  const $ = <T extends Element>(s: string) => kok.querySelector<T>(s)!;
  const R = renkler(kok);
  const S: Durum = { yil: 240, gun: 0, saat: 12, model: 'kure', adim: 1, yakin: false, ucuncu: 'ankara', okuma: 0.3, kuyuW: 1, kuyuD: 10 };
  const sy = sehir('syene');
  const al = sehir('iskenderiye');

  const cAna = $<HTMLCanvasElement>('[data-ana]');
  const cKuyu = $<HTMLCanvasElement>('[data-kuyu]');
  const cGolge = $<HTMLCanvasElement>('[data-golge]');
  const cGok = $<HTMLCanvasElement>('[data-gok]');
  const cDonence = $<HTMLCanvasElement>('[data-donence]');
  const gAna = tuvalKur(cAna, 900, 540);
  const gKuyu = tuvalKur(cKuyu, 420, 300);
  const gGolge = tuvalKur(cGolge, 420, 300);
  const gGok = tuvalKur(cGok, 900, 340);
  const gDonence = tuvalKur(cDonence, 420, 180);

  const durumlar = () => {
    const cag = cagMO(S.yil);
    const yaz = yazGunu(cag);
    const d = yaz + S.gun;
    const sapma = gunesDurumu(cag, d).sapma;
    return { cag, yaz, d, sapma };
  };

  // ——— Ana kesit ———
  function kureCiz(gx: CanvasRenderingContext2D) {
    const { cag, yaz, d, sapma } = durumlar();
    const W = 900, H = 540;
    gx.clearRect(0, 0, W, H);
    const cx = 360, cy = 275, Rr = 215;
    const zoom = S.yakin ? 7 : 1;
    const fm = (sy.enlem + al.enlem) / 2;
    const Pm = { x: cx + Rr * Math.cos(fm * RAD), y: cy - Rr * Math.sin(fm * RAD) };
    gx.save();
    if (zoom > 1) {
      gx.translate(W / 2 - 60, H / 2);
      gx.scale(zoom, zoom);
      gx.translate(-Pm.x, -Pm.y);
    }
    const lw = (x: number) => x / zoom;
    // Dünya
    gx.fillStyle = 'rgba(120,170,190,.28)';
    gx.strokeStyle = R.cizgi;
    gx.lineWidth = lw(1.6);
    gx.beginPath(); gx.arc(cx, cy, Rr, 0, 2 * Math.PI); gx.fill(); gx.stroke();
    gx.strokeStyle = R.soluk; gx.lineWidth = lw(1); gx.setLineDash([lw(5), lw(4)]);
    gx.beginPath(); gx.moveTo(cx - Rr * 1.1, cy); gx.lineTo(cx + Rr * 1.1, cy); gx.stroke(); // ekvator
    gx.beginPath(); gx.moveTo(cx, cy - Rr * 1.1); gx.lineTo(cx, cy + Rr * 1.1); gx.stroke(); // eksen
    gx.setLineDash([]);
    // dönence enleminin çizgisi (eğiklik)
    const eps = cag.egiklik;
    gx.strokeStyle = R.sicak; gx.setLineDash([lw(2), lw(3)]);
    const ex = cx + Rr * Math.cos(eps * RAD), ey = cy - Rr * Math.sin(eps * RAD);
    gx.beginPath(); gx.moveTo(cx - Rr * Math.cos(eps * RAD), ey); gx.lineTo(ex, ey); gx.stroke();
    gx.setLineDash([]);
    // paralel ışınlar
    const u = { x: Math.cos(sapma * RAD), y: -Math.sin(sapma * RAD) };
    const n = { x: Math.sin(sapma * RAD), y: Math.cos(sapma * RAD) };
    const rad = (f: number) => ({ x: Math.cos(f * RAD), y: -Math.sin(f * RAD) });
    const P = (f: number, r = Rr) => ({ x: cx + r * Math.cos(f * RAD), y: cy - r * Math.sin(f * RAD) });
    const isin = (t: number) => ({ x: cx + u.x * Math.sqrt(Math.max(0, Rr * Rr - t * t)) + n.x * t, y: cy + u.y * Math.sqrt(Math.max(0, Rr * Rr - t * t)) + n.y * t });
    const uzak = Rr * 1.75;
    gx.strokeStyle = 'rgba(224,170,40,.55)'; gx.lineWidth = lw(1.2);
    for (let i = -5; i <= 5; i++) {
      const t = (i / 5.4) * Rr;
      const b = isin(t);
      gx.beginPath(); gx.moveTo(cx + u.x * uzak + n.x * t, cy + u.y * uzak + n.y * t); gx.lineTo(b.x, b.y); gx.stroke();
    }
    // Güneş (okun ucu)
    gx.fillStyle = R.sicak;
    gx.beginPath(); gx.arc(cx + u.x * uzak * 1.06, cy + u.y * uzak * 1.06, lw(13), 0, 2 * Math.PI); gx.fill();
    gx.fillStyle = R.metin; gx.font = `${lw(12)}px sans-serif`; gx.fillText('Güneş (çok uzakta)', cx + u.x * uzak * 1.06 - lw(50), cy + u.y * uzak * 1.06 + lw(30));
    // şehirler
    const sehirler = [sy, al];
    const uc = sehir(S.ucuncu);
    const zS = (f: number) => f - sapma;
    const ciz = (s: { enlem: number; ad: string }, renk: string, etiket: string, ldy: number, sol = false, gnomon = true) => {
      const p = P(s.enlem);
      const r = rad(s.enlem);
      const T = { x: -Math.sin(s.enlem * RAD), y: -Math.cos(s.enlem * RAD) };
      const z = zS(s.enlem);
      // bu şehre düşen ışın (kalın)
      const t = -Rr * Math.sin(z * RAD);
      gx.strokeStyle = renk; gx.lineWidth = lw(2.2);
      gx.beginPath(); gx.moveTo(cx + u.x * uzak + n.x * t, cy + u.y * uzak + n.y * t); gx.lineTo(p.x, p.y); gx.stroke();
      if (gnomon) {
        const L = 34 / zoom;
        const tip = { x: p.x + r.x * L, y: p.y + r.y * L };
        gx.strokeStyle = R.metin; gx.lineWidth = lw(2.4);
        gx.beginPath(); gx.moveTo(p.x, p.y); gx.lineTo(tip.x, tip.y); gx.stroke();
        const sg = Math.sign(z) || 1;
        const sl = L * Math.tan(Math.abs(z) * RAD);
        gx.strokeStyle = 'rgba(30,38,24,.85)'; gx.lineWidth = lw(3.2);
        gx.beginPath(); gx.moveTo(p.x, p.y); gx.lineTo(p.x + T.x * sg * sl, p.y + T.y * sg * sl); gx.stroke();
      }
      gx.fillStyle = renk;
      gx.beginPath(); gx.arc(p.x, p.y, lw(5), 0, 2 * Math.PI); gx.fill();
      gx.font = `${lw(13)}px sans-serif`; gx.fillStyle = R.metin;
      gx.textAlign = sol ? 'right' : 'left'; gx.fillText(etiket, p.x + lw(sol ? -14 : 14), p.y + lw(ldy)); gx.textAlign = 'left';
    };
    ciz(sy, R.vurgu2, 'Syene', 22);
    ciz(al, R.vurgu, 'İskenderiye', -12, true);
    // üçüncü şehir: yalnız işaret
    {
      const p = P(uc.enlem);
      gx.fillStyle = R.soluk; gx.beginPath(); gx.arc(p.x, p.y, lw(4), 0, 2 * Math.PI); gx.fill();
      gx.font = `${lw(12)}px sans-serif`; gx.textAlign = 'right'; gx.fillText(uc.ad, p.x - lw(8), p.y - lw(4)); gx.textAlign = 'left';
    }
    // adımlar
    const pa = P(al.enlem), ps = P(sy.enlem);
    if (S.adim >= 1) {
      const z = zS(al.enlem);
      const r = rad(al.enlem);
      const a0 = Math.atan2(r.y, r.x), a1 = Math.atan2(u.y, u.x);
      gx.strokeStyle = R.vurgu; gx.lineWidth = lw(2);
      gx.beginPath(); gx.arc(pa.x + r.x * 34 / zoom, pa.y + r.y * 34 / zoom, 30 / zoom, Math.min(a0, a1) - 0.0, Math.max(a0, a1)); gx.stroke();
      gx.fillStyle = R.vurgu; gx.font = `bold ${lw(12)}px sans-serif`;
      gx.fillText(`${tr(Math.abs(z))}°`, pa.x + r.x * 34 / zoom + lw(10), pa.y + r.y * 34 / zoom - lw(6));
    }
    if (S.adim >= 2 && zoom === 1) {
      gx.strokeStyle = R.soluk; gx.lineWidth = 1; gx.setLineDash([5, 4]);
      for (const p of [pa, ps]) { gx.beginPath(); gx.moveTo(cx, cy); gx.lineTo(p.x, p.y); gx.stroke(); }
      gx.setLineDash([]);
      gx.fillStyle = 'rgba(46,122,60,.22)';
      gx.beginPath(); gx.moveTo(cx, cy); gx.arc(cx, cy, 120, -al.enlem * RAD, -sy.enlem * RAD); gx.closePath(); gx.fill();
      gx.fillStyle = R.vurgu; gx.font = 'bold 13px sans-serif';
      gx.fillText(`${tr(al.enlem - sy.enlem, 2)}°`, cx + 126 * Math.cos(fm * RAD), cy - 126 * Math.sin(fm * RAD) + 4);
      gx.fillStyle = R.soluk; gx.font = '12px sans-serif'; gx.fillText("Dünya'nın merkezi", cx + 8, cy + 18);
    }
    if (S.adim >= 3) {
      gx.strokeStyle = R.sicak; gx.lineWidth = lw(4);
      gx.beginPath(); gx.arc(cx, cy, Rr + lw(7), -al.enlem * RAD, -sy.enlem * RAD); gx.stroke();
      gx.fillStyle = R.sicak; gx.font = `bold ${lw(12)}px sans-serif`;
      gx.textAlign = 'right'; gx.fillText('yay: 5000 stadyon', (pa.x + ps.x) / 2 - lw(16), (pa.y + ps.y) / 2 + lw(18)); gx.textAlign = 'left';
    }
    if (S.adim >= 4 && zoom === 1) {
      gx.strokeStyle = R.sicak; gx.lineWidth = 2.2; gx.setLineDash([2, 3]);
      gx.beginPath(); gx.arc(cx, cy, Rr + 14, 0, 2 * Math.PI); gx.stroke(); gx.setLineDash([]);
    }
    gx.restore();
    // etiketler (ölçekten bağımsız)
    gx.font = '12px sans-serif'; gx.fillStyle = R.soluk;
    gx.fillText(zoom > 1 ? `Şehirlerin yakını, ×${zoom} büyütülmüş (gerçek oranlar)` : 'Dünya kesiti, gerçek oranlarda (şehirler birbirine 25 piksel yakın)', 14, 22);
    gx.fillText(`Işınlar paralel; Güneş eğikliği ${tr(sapma)}° (dönencenin ${tr(egiklik(yuzyil(-S.yil)))}° enlemi)`, 14, 40);
    void d; void yaz; void cag;
  }

  function duzCiz(gx: CanvasRenderingContext2D) {
    const { cag, yaz, sapma } = durumlar();
    const W = 900, H = 540;
    gx.clearRect(0, 0, W, H);
    const olcek = 0.062; // px/km
    const x = (lat: number) => 24 + (lat + 40) * 111.19 * olcek;
    const yZ = 480;
    const z1 = ogleZenit(cag, yaz, al.enlem), z2 = ogleZenit(cag, yaz, sy.enlem);
    const h = duzGuneYuksekligi(z1, z2, meridyenUzakligi(sy.enlem, al.enlem));
    const xs = x(sapma);
    const ys = yZ - h * olcek;
    gx.strokeStyle = R.cizgi; gx.lineWidth = 2;
    gx.beginPath(); gx.moveTo(10, yZ); gx.lineTo(890, yZ); gx.stroke();
    gx.fillStyle = 'rgba(120,170,100,.18)'; gx.fillRect(10, yZ, 880, 50);
    // Güneş
    gx.fillStyle = R.sicak; gx.beginPath(); gx.arc(xs, ys, 12, 0, 2 * Math.PI); gx.fill();
    gx.fillStyle = R.metin; gx.font = 'bold 12px sans-serif';
    gx.fillText(`Güneş: yer düzleminin ${Math.round(h).toLocaleString('tr-TR')} km üstünde (iki gölgeden bulundu)`, xs + 20, ys + 4);
    const uc = sehir(S.ucuncu);
    const liste: [typeof sy, string, string][] = [[sy, R.vurgu2, 'Syene'], [al, R.vurgu, 'İskenderiye'], [uc, R.soluk, uc.ad]];
    for (const [s, renk, et] of liste) {
      const px = x(s.enlem);
      const dist = Math.abs(s.enlem - sapma) * 111.19;
      gx.strokeStyle = renk; gx.lineWidth = 2;
      gx.beginPath(); gx.moveTo(xs, ys); gx.lineTo(px, yZ); gx.stroke();
      const L = 30;
      gx.strokeStyle = R.metin; gx.lineWidth = 2.4; gx.beginPath(); gx.moveTo(px, yZ); gx.lineTo(px, yZ - L); gx.stroke();
      const sg = s.enlem >= sapma ? 1 : -1;
      gx.lineWidth = 3.2; gx.beginPath(); gx.moveTo(px, yZ); gx.lineTo(px + sg * L * dist / h, yZ); gx.stroke();
      gx.fillStyle = renk; gx.beginPath(); gx.arc(px, yZ, 5, 0, 2 * Math.PI); gx.fill();
      gx.fillStyle = R.metin; gx.font = '13px sans-serif'; gx.fillText(et, px - 18, yZ + 24);
      gx.fillStyle = R.soluk; gx.font = '12px sans-serif'; gx.fillText(`${tr(duzZenit(dist, h))}°`, px - 12, yZ + 40);
    }
    gx.fillStyle = R.soluk; gx.font = '12px sans-serif';
    gx.fillText('Düz Dünya + yakın Güneş: iki gölgeyi aynı verecek kadar yakın bir Güneş seçildi.', 14, 22);
    gx.fillText('Yatay ölçek: 1 piksel ≈ 16 km. Üç şehrin gölge açıları altta.', 14, 40);
  }

  function anaCiz() {
    if (S.model === 'kure') kureCiz(gAna);
    else duzCiz(gAna);
  }

  // ——— Kuyu (yan kesit) ———
  function kuyuCiz() {
    const { cag, d } = durumlar();
    const g = gKuyu;
    const W = 420, H = 300;
    g.clearRect(0, 0, W, H);
    const yerel = yerelSaat(S.saat, sy.boylam);
    const sg = golge(cag, d, yerel, sy.enlem);
    const w = S.kuyuW, D = S.kuyuD;
    const olc = Math.min(200 / D, 300 / (w * 3));
    const ground = 70;
    const x0 = W / 2;
    const ww = w * olc * 1.0;
    const dd = D * olc;
    g.fillStyle = 'rgba(190,160,110,.45)'; g.fillRect(0, ground, W, H - ground);
    g.fillStyle = '#3b2d19'; g.fillRect(x0 - ww / 2, ground, ww, dd);
    g.fillStyle = 'rgba(95,75,45,.75)'; g.fillRect(0, ground, x0 - ww / 2, dd); g.fillRect(x0 + ww / 2, ground, W, dd);
    g.fillStyle = 'rgba(95,75,45,.45)'; g.fillRect(0, ground + dd, W, H);
    // Güneş yönü: sağdan; kuyuyu güneşin düşey düzleminde kesiyoruz
    if (sg.yuk > 0) {
      const z = sg.zenit * RAD;
      const k = Math.tan(z);
      // tavandan giren ışık huzmesi: ağzın [-w/2, w/2] aralığı; tabana düştüğünde kayma D·tan z
      const kay = D * k;
      const kayma = (Math.sin(sg.yon * RAD) >= 0 ? -1 : 1) * kay; // doğuda Güneş sağda: ışık sola kayar
      const a = Math.max(-w / 2, -w / 2 + kayma), b = Math.min(w / 2, w / 2 + kayma);
      g.fillStyle = 'rgba(255,214,90,.40)';
      g.beginPath();
      g.moveTo(x0 + ww / 2, ground); g.lineTo(x0 - ww / 2, ground);
      g.lineTo(x0 - ww / 2 + kayma * olc, ground + dd); g.lineTo(x0 + ww / 2 + kayma * olc, ground + dd); g.closePath();
      g.save(); g.beginPath(); g.rect(x0 - ww / 2, ground, ww, dd); g.clip(); g.fill(); g.restore();
      if (b > a) {
        g.fillStyle = 'rgba(255,200,40,.95)';
        g.fillRect(x0 + a * olc, ground + dd - 4, (b - a) * olc, 4);
      }
      const merkez = Math.abs(kayma) <= w / 2 + D * Math.tan(GUNES_YARICAP * RAD);
      g.fillStyle = merkez ? R.vurgu : R.soluk;
      g.beginPath(); g.arc(x0, ground + dd - 10, 4, 0, 2 * Math.PI); g.fill();
      g.fillStyle = R.metin; g.font = '12px sans-serif';
      g.fillText(merkez ? 'dibin ortası aydınlık' : 'dibin ortası gölgede', 12, 22);
      g.fillStyle = R.soluk;
      g.fillText(`Güneş'in zenit uzaklığı ${tr(sg.zenit, 2)}° · ışık dipte ${tr(kuyuKayma(sg.zenit, D), 2)} m yana kayıyor`, 12, 40);
    } else {
      g.fillStyle = R.soluk; g.font = '12px sans-serif'; g.fillText('Güneş ufkun altında', 12, 22);
    }
    g.fillStyle = R.metin; g.font = '12px sans-serif';
    g.fillText(`genişlik ${tr(w)} m · derinlik ${tr(D, 0)} m`, 12, H - 10);
  }

  // ——— Çubuk gölgeleri (üstten) ———
  function golgeCiz() {
    const { cag, d } = durumlar();
    const g = gGolge;
    const W = 420, H = 300;
    g.clearRect(0, 0, W, H);
    const panel = (cx: number, s: typeof sy, ad: string, renk: string) => {
      const cy = 150;
      const yerel = yerelSaat(S.saat, s.boylam);
      const sg = golge(cag, d, yerel, s.enlem);
      const px = 150; // px/m
      g.strokeStyle = R.cizgi; g.lineWidth = 1;
      g.beginPath(); g.arc(cx, cy, 0.5 * px, 0, 2 * Math.PI); g.stroke();
      g.beginPath(); g.arc(cx, cy, 1.0 * px * 0.0 + 4, 0, 2 * Math.PI); g.stroke();
      // gün boyu gölge ucu izi
      g.strokeStyle = renk; g.lineWidth = 1.2; g.globalAlpha = 0.5; g.setLineDash([2, 3]);
      g.beginPath();
      let basladi = false;
      for (let h = 0; h <= 24; h += 0.1) {
        const t = golge(cag, d, h, s.enlem);
        if (t.yuk < 8) { basladi = false; continue; }
        const L = (t.boy ?? 0) * px;
        const ex = cx + L * Math.sin((t.yon + 180) * RAD), ey = cy - L * Math.cos((t.yon + 180) * RAD);
        if (Math.hypot(ex - cx, ey - cy) > 96) { basladi = false; continue; }
        if (!basladi) { g.moveTo(ex, ey); basladi = true; } else g.lineTo(ex, ey);
      }
      g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.fillStyle = R.metin; g.beginPath(); g.arc(cx, cy, 4, 0, 2 * Math.PI); g.fill();
      g.font = 'bold 13px sans-serif'; g.fillText(ad, cx - 40, 28);
      g.font = '12px sans-serif'; g.fillStyle = R.soluk;
      g.fillText('K ↑', cx - 12, 46);
      if (sg.boy !== null) {
        const L = sg.boy * px;
        const ex = cx + L * Math.sin((sg.yon + 180) * RAD), ey = cy - L * Math.cos((sg.yon + 180) * RAD);
        const k = Math.min(1, 96 / Math.max(1, L));
        g.strokeStyle = R.metin; g.lineWidth = 4;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + (ex - cx) * k, cy + (ey - cy) * k); g.stroke();
        g.fillStyle = R.metin; g.fillText(`1 m çubuk → ${(sg.boy * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} cm gölge`, cx - 84, 272);
        g.fillStyle = R.soluk; g.fillText(`Güneş ${tr(sg.yuk)}° yüksekte`, cx - 50, 290);
      } else {
        g.fillStyle = R.soluk; g.fillText('Güneş ufkun altında: gölge yok', cx - 80, 272);
      }
    };
    panel(105, sy, 'Syene (üstten)', R.vurgu2);
    panel(315, al, 'İskenderiye (üstten)', R.vurgu);
  }

  // ——— Gök: iki modelde gün boyu Güneş ———
  function gokCiz() {
    const { cag, d, yaz, sapma } = durumlar();
    const g = gGok;
    const W = 900, H = 340;
    g.clearRect(0, 0, W, H);
    const z1 = ogleZenit(cag, yaz, al.enlem), z2 = ogleZenit(cag, yaz, sy.enlem);
    const h = duzGuneYuksekligi(z1, z2, meridyenUzakligi(sy.enlem, al.enlem));
    const eot = gunesDurumu(cag, d).zamanDenklemi;
    const yerel = yerelSaat(S.saat, al.boylam);
    const H0 = 15 * (yerel - 12) + eot;
    const ozet = duzGunOzeti(h, sapma, al.enlem);
    const paneller = [
      { x0: 10, ad: 'Küre: Güneş çok uzakta', nokta: (hh: number) => { const u = kureGunesi(cag, d, hh, al.enlem); return u; } },
      { x0: 460, ad: `Düz yer + Güneş ${Math.round(h).toLocaleString('tr-TR')} km yukarıda`, nokta: (hh: number) => duzGunesi(h, sapma, al.enlem, 15 * (hh - 12) + eot) },
    ];
    const pw = 430, ph = 250, py = 50;
    const ax = (az: number) => (az / 360) * pw;
    const ay = (alt: number) => py + ph - ((alt + 30) / 120) * ph;
    paneller.forEach((p, i) => {
      g.save(); g.translate(p.x0, 0);
      g.fillStyle = 'rgba(150,190,215,.30)'; g.fillRect(0, py, pw, ay(0) - py);
      g.fillStyle = 'rgba(110,90,60,.30)'; g.fillRect(0, ay(0), pw, py + ph - ay(0));
      g.strokeStyle = R.metin; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, ay(0)); g.lineTo(pw, ay(0)); g.stroke();
      g.fillStyle = R.soluk; g.font = '11px sans-serif';
      for (const [az, et] of [[0, 'K'], [90, 'D'], [180, 'G'], [270, 'B'], [360, 'K']] as [number, string][]) g.fillText(et, Math.min(pw - 10, ax(az) + 2), ay(0) + 14);
      g.fillText('ufuk', 4, ay(0) - 4);
      // iz
      g.strokeStyle = R.sicak; g.globalAlpha = 0.6; g.lineWidth = 2; g.setLineDash([3, 4]);
      let onceki: [number, number] | null = null;
      for (let hh = 0; hh <= 24.001; hh += 0.05) {
        const q = p.nokta(hh);
        const X = ax(q.yon), Y = ay(q.yuk);
        if (onceki && Math.abs(X - onceki[0]) < 60) { g.beginPath(); g.moveTo(onceki[0], onceki[1]); g.lineTo(X, Y); g.stroke(); }
        onceki = [X, Y];
      }
      g.setLineDash([]); g.globalAlpha = 1;
      const q = i === 0 ? kureGunesi(cag, d, yerel, al.enlem) : duzGunesi(h, sapma, al.enlem, H0);
      const X = ax(q.yon), Y = ay(q.yuk);
      g.fillStyle = R.sicak; g.beginPath(); g.arc(X, Y, 5, 0, 2 * Math.PI); g.fill();
      g.fillStyle = R.metin; g.font = 'bold 13px sans-serif'; g.fillText(p.ad, 6, py - 24);
      g.font = '12px sans-serif'; g.fillStyle = R.soluk;
      g.fillText(`yükseklik ${isaret(q.yuk)}° · görünen çap ${tr(q.cap, 2)}°`, 6, py - 8);
      // büyütülmüş disk
      const dr = (q.cap / 2) * 40;
      g.strokeStyle = R.metin; g.fillStyle = 'rgba(255,200,60,.85)'; g.lineWidth = 1;
      g.beginPath(); g.arc(pw - 34, py + 34, Math.max(0.5, dr), 0, 2 * Math.PI); g.fill(); g.stroke();
      g.fillStyle = R.soluk; g.font = '10px sans-serif'; g.fillText('çap ×40', pw - 56, py + 70);
      g.restore();
    });
    g.fillStyle = R.metin; g.font = '12px sans-serif';
    const kureMin = (() => { let m = 90; for (let s = 0; s <= 24; s += 0.1) m = Math.min(m, kureGunesi(cag, d, s, al.enlem).yuk); return m; })();
    g.fillText(`Bir günde Güneş'in en alçak yüksekliği: küre ${isaret(kureMin)}° (batıyor) · düz model ${isaret(ozet.minYuk)}° (hiç batmıyor). Görünen çap: küre sabit, düz model ${tr(ozet.minCap, 2)}°–${tr(ozet.maxCap, 2)}° (${tr(ozet.oran, 1)} kat).`, 10, 322);
  }

  // ——— Dönence yılı grafiği ———
  function donenceCiz() {
    const g = gDonence;
    const W = 420, H = 180;
    g.clearRect(0, 0, W, H);
    const y0 = 5000, y1 = 0;
    const X = (yil: number) => 40 + ((y0 - yil) / (y0 - y1)) * (W - 56);
    const fmin = -0.6, fmax = 0.9;
    const Y = (f: number) => 14 + ((fmax - f) / (fmax - fmin)) * (H - 40);
    g.strokeStyle = R.cizgi; g.lineWidth = 1;
    g.beginPath(); g.moveTo(40, Y(0)); g.lineTo(W - 16, Y(0)); g.stroke();
    g.strokeStyle = R.vurgu; g.lineWidth = 2; g.beginPath();
    for (let yil = y0; yil >= y1; yil -= 20) {
      const f = syeneDonenceFarki(-yil);
      if (yil === y0) g.moveTo(X(yil), Y(f)); else g.lineTo(X(yil), Y(f));
    }
    g.stroke();
    g.fillStyle = R.soluk; g.font = '11px sans-serif';
    for (const yil of [5000, 4000, 3000, 2000, 1000, 0]) g.fillText(yil === 0 ? 'MÖ 0' : `MÖ ${yil}`, X(yil) - 14, H - 8);
    g.fillText('Syene − dönence (derece)', 44, 12);
    g.fillText('0°', 20, Y(0) + 4);
    const f = syeneDonenceFarki(-S.yil);
    g.fillStyle = R.sicak; g.beginPath(); g.arc(X(S.yil), Y(f), 5, 0, 2 * Math.PI); g.fill();
    const ydon = syeneDonencedeYil(-5000, -240);
    if (ydon !== null) { g.strokeStyle = R.sicak; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(-ydon), 14); g.lineTo(X(-ydon), H - 26); g.stroke(); g.setLineDash([]); }
  }

  // ——— DOM çıktıları ———
  function yazilar() {
    const { cag, yaz, d, sapma } = durumlar();
    $('[data-yil-yazi]').textContent = `MÖ ${S.yil}`;
    $('[data-gun-yazi]').textContent = S.gun === 0 ? 'gündönümü' : `${isaret(S.gun, 0)} gün`;
    const sa = S.saat;
    const hh = Math.floor(sa), mm = Math.round((sa - hh) * 60);
    $('[data-saat-yazi]').textContent = `${String(mm === 60 ? hh + 1 : hh).padStart(2, '0')}:${String(mm === 60 ? 0 : mm).padStart(2, '0')} (Syene, yerel ortalama güneş saati)`;
    // Jülyen tarih (küçük harf): gündönümü ≈ 21 Haziran Jülyen, yıl başına ~ −(0,0078 gün/yıl) kayma burada ihmal; yalnızca yaklaşık.
    const jul = julyenTarih(S.yil, yaz + S.gun);
    $('[data-jul-yazi]').textContent = `Jülyen takvimle yaklaşık ${jul} (geriye doğru uzatılmış; Mısır'ın o yıllardaki takvimi farklıydı)`;
    $('[data-egiklik-yazi]').textContent = `Eğiklik ${tr(cag.egiklik, 3)}° (bugün 23,436°) · Güneş'in sapması ${tr(sapma)}°`;
    const z1 = ogleZenit(cag, yaz, al.enlem), z2 = ogleZenit(cag, yaz, sy.enlem);
    $('[data-z-al]').textContent = `${tr(z1, 2)}°`;
    $('[data-z-sy]').textContent = `${tr(z2, 2)}°`;
    $('[data-z-fark]').textContent = `${tr(al.enlem - sy.enlem, 2)}°`;
    // adım metni
    const mer = meridyenUzakligi(sy.enlem, al.enlem);
    const adimlar = [
      `<b>1 · Gölge açısı.</b> İskenderiye'de öğle gölgesi çubuğun boyuna göre ${tr(Math.tan(z1 * RAD), 3)} kat; bu, Güneş ışınıyla çubuk arasında ${tr(z1, 2)}° demek (θ = arctan(gölge/çubuk)). Syene'de aynı anda ışın çubukla ${tr(z2, 2)}° yapıyor, yani neredeyse paralel.`,
      `<b>2 · Merkezdeki açı.</b> Işınlar paralel olduğu için İskenderiye'deki ${tr(z1 - z2, 2)}° fark, iki şehrin Dünya'nın merkezinden görünüş açısına eşittir (karşıt-iç açılar). Bu açı iki şehrin enlem farkı olan ${tr(al.enlem - sy.enlem, 2)}° ile örtüşür.`,
      `<b>3 · Yay.</b> İki şehir arası yay, tam çevrenin ${tr(z1 - z2, 2)}°/360° kadarı. Aralarındaki meridyen uzaklığı ${tr(mer, 0)} km; Eratosthenes 5000 stadyon diyor.`,
      `<b>4 · Çevre.</b> C = (360° / θ) · s. Kendi sayılarımla: 360/${tr(z1 - z2, 2)} · ${tr(mer, 0)} km = ${Math.round(cevre(z1 - z2, mer)).toLocaleString('tr-TR')} km. Aktarılan sayılarla (7,2° ve 5000 stadyon): 250 000 stadyon.`,
    ];
    $('[data-adim-metin]').innerHTML = adimlar[S.adim - 1];
    kok.querySelectorAll<HTMLElement>('[data-adim-dugme]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.adimDugme! === S.adim)));
    // üçüncü şehir
    const uc = ucuncuSehir(cag, yaz, S.ucuncu, S.okuma);
    $('[data-uc-metin]').innerHTML = `<b>${uc.sehir.ad}</b> · yaz gündönümü öğlesi: küre ${tr(uc.kure, 2)}°, düz model ${tr(uc.duz, 2)}° → fark <b>${tr(uc.fark, 2)}°</b>. Güneş çapı 0,53° ve okuma payın ${tr(S.okuma, 2)}°: ${uc.ayirtEdilemez ? '<b>ikisini gölgeyle ayıramazsın.</b>' : '<b>burada ikisi gölgeyle ayrışıyor.</b>'}`;
    // Hata bütçesi
    const k = hataButcesi(cag, yaz);
    const kutu = $('[data-butce]');
    kutu.innerHTML = k.map((x) => {
      const gen = Math.min(100, (Math.abs(x.yuzde) / 20) * 100);
      return `<div class="er-b"><div class="er-b-ad">${x.ad}</div><div class="er-b-cubuk"><span class="${x.yuzde < 0 ? 'eksi' : 'arti'} ${x.ikiYonlu ? 'iki' : ''}" style="width:${gen}%"></span></div><div class="er-b-sayi">${x.ikiYonlu ? '±' : isaret(x.yuzde)}${x.ikiYonlu ? tr(Math.abs(x.yuzde)) : ''} %</div><div class="er-b-not">${x.aciklama}</div></div>`;
    }).join('');
    const t = eratosthenesSonucu();
    $('[data-sonuc]').innerHTML = `<div><b>${Math.round(t.km157).toLocaleString('tr-TR')} km</b><span>157,5 m'lik stadyonla (${isaret(t.hata157)} %)</span></div><div><b>${Math.round(t.km185).toLocaleString('tr-TR')} km</b><span>185 m'lik stadyonla (${isaret(t.hata185)} %)</span></div><div><b>${Math.round(GERCEK_MERIDYEN_CEVRESI).toLocaleString('tr-TR')} km</b><span>gerçek meridyen çevresi</span></div>`;
    // Kuyu penceresi
    const kp = kuyuPenceresi(cag, sy.enlem, S.kuyuW, S.kuyuD);
    $('[data-kuyu-w-yazi]').textContent = `${tr(S.kuyuW)} m`;
    $('[data-kuyu-d-yazi]').textContent = `${tr(S.kuyuD, 0)} m`;
    $('[data-kuyu-sonuc]').innerHTML = kp.aralik
      ? `Dibin ortası, öğle anında yılda yaklaşık <b>${tr(kp.gun, 0)} gün</b> aydınlanıyor (gündönümünden ${isaret(kp.aralik[0], 0)} ile ${isaret(kp.aralik[1], 0)} gün arası). Eşik: Güneş'in zenit uzaklığı ${tr(kp.esik, 2)}° (arctan(genişlik/2 ÷ derinlik) + disk yarıçapı).`
      : `Bu kuyuda dibin ortası hiç aydınlanmıyor: eşik ${tr(kp.esik, 2)}°, Güneş'in en yüksek konumu bile bunu aşıyor.`;
    const ydon = syeneDonencedeYil(-5000, -240);
    $('[data-donence-metin]').innerHTML = `MÖ ${S.yil}'de Syene dönencenin <b>${isaret(syeneDonenceFarki(-S.yil), 2)}°</b> ${syeneDonenceFarki(-S.yil) >= 0 ? 'kuzeyinde' : 'güneyinde'}. ${ydon !== null ? `Eğiklik Syene'nin enlemine eşitken (modelime göre MÖ yaklaşık ${Math.round(-ydon / 10) * 10}) Güneş yılda bir gün tam tepedeydi.` : ''}`;
    // Günü akıt göstergesi
    void d;
  }

  function julyenTarih(yil: number, d: number): string {
    // Ekinoks ≈ Jülyen 25 Mart (MÖ 240 civarı: ekinoks Jülyen takvimde yaklaşık 23–25 Mart; basit yaklaşım: 22 Mart + 0,0078 gün/yıl · (yıl+240)... küçük)
    const kayma = (S.yil - 240) * 0.0078; // gün; yıl geriye gittikçe ekinoks Jülyen takvimde geç tarihe kayar
    const ekinoksGun = 80 + 3 + kayma; // yıl içi sıra (1 Ocak = 0), MÖ 240'ta yaklaşık 23 Mart + kayma (3 gün); yaklaşık
    const g = Math.round(ekinoksGun + d);
    const ay = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    const uz = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let k = ((g % 365) + 365) % 365;
    let a = 0;
    while (k >= uz[a]) { k -= uz[a]; a++; }
    return `${k + 1} ${ay[a]}`;
  }

  // ——— Kendin ölç ———
  const ol = {
    a: $<HTMLSelectElement>('[data-ol-a]'),
    b: $<HTMLSelectElement>('[data-ol-b]'),
    ca: $<HTMLInputElement>('[data-ol-ca]'),
    ga: $<HTMLInputElement>('[data-ol-ga]'),
    cb: $<HTMLInputElement>('[data-ol-cb]'),
    gb: $<HTMLInputElement>('[data-ol-gb]'),
    u: $<HTMLInputElement>('[data-ol-u]'),
    etiket: $<HTMLElement>('[data-ol-etiket]'),
    sonuc: $<HTMLElement>('[data-ol-sonuc]'),
  };
  let hesaplanmis = true;
  const num = (e: HTMLInputElement) => parseFloat(e.value.replace(',', '.'));
  function olcUzaklik() {
    const A = sehir(ol.a.value), B = sehir(ol.b.value);
    ol.u.value = String(Math.round(buyukDaire(A, B)));
  }
  function olcDoldur() {
    const { cag, d } = durumlar();
    const A = sehir(ol.a.value), B = sehir(ol.b.value);
    const ga = hesaplananGolge(cag, d, A.enlem, 100), gb = hesaplananGolge(cag, d, B.enlem, 100);
    ol.ca.value = '100'; ol.cb.value = '100';
    ol.ga.value = ga === null ? '' : tr(ga, 1).replace(',', '.');
    ol.gb.value = gb === null ? '' : tr(gb, 1).replace(',', '.');
    hesaplanmis = true;
  }
  function olcHesapla() {
    ol.etiket.textContent = hesaplanmis ? 'Bu değerler ölçülmedi, modelden hesaplandı (seçili yıl ve gün için, yerel öğle).' : 'Bu değerler senin girdiğin ölçümler.';
    ol.etiket.dataset.tur = hesaplanmis ? 'hesap' : 'olcum';
    const g = { cubuk1: num(ol.ca), golge1: num(ol.ga), cubuk2: num(ol.cb), golge2: num(ol.gb), uzaklik: num(ol.u) };
    const s = kendinOlc(g);
    if (!s) { ol.sonuc.innerHTML = 'Sonuç için iki farklı gölge ve uzaklık gir: iki şehrin açıları en az 0,05° farklı olmalı.'; return; }
    const payi = 0.5; // cm
    const s1 = kendinOlc({ ...g, golge1: g.golge1 + payi, golge2: g.golge2 - payi });
    const s2 = kendinOlc({ ...g, golge1: g.golge1 - payi, golge2: g.golge2 + payi });
    const aralik = s1 && s2 ? Math.abs(s1.cevre - s2.cevre) / 2 : NaN;
    ol.sonuc.innerHTML = `Açılar ${tr(s.aci1, 2)}° ve ${tr(s.aci2, 2)}° → fark <b>${tr(s.fark, 2)}°</b>. Çevre = 360° / ${tr(s.fark, 2)}° × ${Math.round(g.uzaklik).toLocaleString('tr-TR')} km = <b>${Math.round(s.cevre).toLocaleString('tr-TR')} km</b> (gerçek meridyen çevresine göre ${isaret(s.hata)} %).${Number.isFinite(aralik) ? ` Gölgede her biri ±0,5 cm okuma payı çevreyi yaklaşık ±${Math.round(aralik).toLocaleString('tr-TR')} km oynatır.` : ''} Uzaklık büyük daire olarak alındı; şehirler aynı meridyende değilse bu, çevreyi şişirir.`;
  }

  // ——— Bağlama ———
  const tazele = () => { yazilar(); anaCiz(); kuyuCiz(); golgeCiz(); gokCiz(); donenceCiz(); if (hesaplanmis) { olcDoldur(); } olcHesapla(); };
  const gunuSar = (x: number) => ((x % 24) + 24) % 24;

  $<HTMLInputElement>('[data-yil]').addEventListener('input', (e) => { const v = parseInt((e.target as HTMLInputElement).value, 10); if (Number.isFinite(v) && v >= 1 && v <= 6000) { S.yil = v; tazele(); } });
  $<HTMLInputElement>('[data-gun]').addEventListener('input', (e) => { S.gun = +(e.target as HTMLInputElement).value; tazele(); });
  const saatKay = $<HTMLInputElement>('[data-saat]');
  saatKay.addEventListener('input', () => { S.saat = +saatKay.value; tazele(); });
  const saatiAyarla = (s: number) => { S.saat = gunuSar(s); saatKay.value = String(S.saat); tazele(); };
  $('[data-oglen-sy]').addEventListener('click', () => { const { cag, d } = durumlar(); saatiAyarla(ogleSaati(cag, d)); });
  $('[data-oglen-al]').addEventListener('click', () => { const { cag, d } = durumlar(); saatiAyarla(ogleSaati(cag, d) - (al.boylam - sy.boylam) / 15); });
  $('[data-gundonumu]').addEventListener('click', () => { S.gun = 0; $<HTMLInputElement>('[data-gun]').value = '0'; tazele(); });
  kok.querySelectorAll<HTMLInputElement>('[name="er-model"]').forEach((r) => r.addEventListener('change', () => { if (r.checked) { S.model = r.value as 'kure' | 'duz'; tazele(); } }));
  kok.querySelectorAll<HTMLElement>('[data-adim-dugme]').forEach((b) => b.addEventListener('click', () => { S.adim = +b.dataset.adimDugme!; tazele(); }));
  $<HTMLInputElement>('[data-yakin]').addEventListener('change', (e) => { S.yakin = (e.target as HTMLInputElement).checked; tazele(); });
  const secUc = $<HTMLSelectElement>('[data-uc]');
  secUc.addEventListener('change', () => { S.ucuncu = secUc.value; tazele(); });
  const okuma = $<HTMLInputElement>('[data-okuma]');
  okuma.addEventListener('input', () => { S.okuma = +okuma.value; $('[data-okuma-yazi]').textContent = `${tr(S.okuma, 2)}°`; tazele(); });
  const kw = $<HTMLInputElement>('[data-kuyu-w]'), kd = $<HTMLInputElement>('[data-kuyu-d]');
  kw.addEventListener('input', () => { S.kuyuW = +kw.value; tazele(); });
  kd.addEventListener('input', () => { S.kuyuD = +kd.value; tazele(); });
  for (const e of [ol.ca, ol.ga, ol.cb, ol.gb]) e.addEventListener('input', () => { hesaplanmis = false; olcHesapla(); });
  ol.u.addEventListener('input', () => { olcHesapla(); });
  for (const e of [ol.a, ol.b]) e.addEventListener('change', () => { olcUzaklik(); hesaplanmis = true; olcDoldur(); olcHesapla(); });
  $('[data-ol-doldur]').addEventListener('click', () => { olcDoldur(); olcHesapla(); });

  // şehir listeleri
  const sec = (s: HTMLSelectElement, secili: string, dizi = SEHIRLER) => { s.innerHTML = dizi.map((c) => `<option value="${c.id}"${c.id === secili ? ' selected' : ''}>${c.ad}</option>`).join(''); };
  secUc.innerHTML = `<optgroup label="Eratosthenes'in dünyasından">${SEHIRLER.filter((c) => c.yakin && c.id !== 'syene' && c.id !== 'iskenderiye').map((c) => `<option value="${c.id}"${c.id === S.ucuncu ? ' selected' : ''}>${c.ad}</option>`).join('')}</optgroup><optgroup label="Uzak (ancak modern bilgiyle)">${SEHIRLER.filter((c) => !c.yakin).map((c) => `<option value="${c.id}">${c.ad}</option>`).join('')}</optgroup>`;
  sec(ol.a, 'ankara'); sec(ol.b, 'syene');
  olcUzaklik();

  // Günü akıt
  const dugme = $<HTMLButtonElement>('[data-akit]');
  const dongu: Dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (dt) => {
      S.saat += dt * 3; // saniyede 3 saat
      if (S.saat >= 24) { S.saat = 24; dongu.durdur(); }
      saatKay.value = String(Math.min(24, S.saat));
      yazilar(); kuyuCiz(); golgeCiz(); gokCiz(); olcHesapla();
    },
    degisince: (oynuyor) => { dugme.textContent = oynuyor ? 'Durdur' : 'Günü akıt'; dugme.setAttribute('aria-pressed', String(oynuyor)); },
  });
  dugme.addEventListener('click', () => { if (!dongu.oynuyor && S.saat >= 23.9) { S.saat = 0; } dongu.degistir(); });
  ayrilirkenYap(() => dongu.durdur());

  tazele();
  void SEHIRLER; void R_YERKURE; void STADYON; void stadyonKm;
}
