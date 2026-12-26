// GÜNEŞ SAHNELERİ: malzeme sahnesinin üstüne çizilen 2B hareket çizimleri.
//  çekirdek  : proton–proton zinciri (ölçeksiz "mercek" çizimi)
//  ışınım    : fotonun rastgele yürüyüşü ve foton yarışı (ortalama serbest yol kaydırıcılı)
//  taşınım   : yükselen sıcak / batan soğuk akış okları (görüntü kontrastı abartılı)
//  yüzey     : fotosfer, güneş lekesi ve onu bağlayan yönlü manyetik halkalar
import type { Baglam } from './sahneler.ts';
import { sayiTr } from './kiyas.ts';

export interface Sahne {
  /** Görüntü kontrastı çarpanı (1 = olduğu gibi). */
  kontrast?: number;
  adim(dt: number): void;
  ciz(b: Baglam, donuk: boolean): void;
  yokEt(): void;
}

export const RENK = { cam: '#7fe3ff', altin: '#ffcf6b', gul: '#ff6fd8', metin: '#e8ecff', soluk: '#8c93b8', zemin: 'rgba(8,9,26,0.78)' };
const HUD = '11px "JetBrains Mono", monospace';

/** Gezegen koordinatından (X yatay, Y yukarı; R birimi) ekran pikseline. */
export function ekran(b: Baglam, X: number, Y: number): [number, number] {
  const H = b.H, en = (H * b.w) / b.h;
  return [((X - b.kayma) / en + 1) * 0.5 * b.w, (1 - (Y - b.konum.r) / H) * 0.5 * b.h];
}

function bilim(x: number): string {
  if (!(x > 0)) return '0';
  const e = Math.floor(Math.log10(x)), m = x / 10 ** e;
  const ust = String(e).replace(/-/g, '⁻').replace(/\d/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]);
  return `${sayiTr(m, 2)} × 10${ust}`;
}

/** Ekranın boş bölgesinde (sol çubuk ile sağ HUD arasında) ortalanmış panel. */
function panel(b: Baglam, gen: number, yuk: number, ust = 78): { x: number; y: number; w: number; h: number } | null {
  const sol = 205, sag = b.w - 300, bos = sag - sol;
  if (bos < 300 || b.h < 420) return null;
  const w = Math.min(gen, bos - 10), h = Math.min(yuk, b.h - ust - 130);
  return { x: sol + (bos - w) / 2, y: ust, w, h };
}
function kutu(cx: CanvasRenderingContext2D, p: { x: number; y: number; w: number; h: number }, baslik: string) {
  cx.fillStyle = RENK.zemin; cx.strokeStyle = 'rgba(127,227,255,0.35)'; cx.lineWidth = 1;
  cx.beginPath(); cx.roundRect(p.x, p.y, p.w, p.h, 10); cx.fill(); cx.stroke();
  cx.fillStyle = RENK.cam; cx.font = HUD; cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
  cx.fillText(baslik, p.x + 12, p.y + 20);
}
function yaz(cx: CanvasRenderingContext2D, s: string, x: number, y: number, renk = RENK.metin, hiza: CanvasTextAlign = 'left', boy = 12) {
  cx.fillStyle = renk; cx.font = `${boy}px "Space Grotesk", sans-serif`; cx.textAlign = hiza; cx.textBaseline = 'alphabetic';
  if (!/^#[01]/.test(renk)) { cx.strokeStyle = 'rgba(5,7,18,0.85)'; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.strokeText(s, x, y); } // parlak zeminde okunsun
  cx.fillText(s, x, y);
}
function ok(cx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, renk: string, kal = 2, bas = 7) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  cx.strokeStyle = 'rgba(5,7,18,0.8)'; cx.lineWidth = kal + 3; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); cx.lineCap = 'butt';
  cx.strokeStyle = renk; cx.fillStyle = renk; cx.lineWidth = kal;
  cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke();
  cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x1 - bas * Math.cos(a - 0.45), y1 - bas * Math.sin(a - 0.45)); cx.lineTo(x1 - bas * Math.cos(a + 0.45), y1 - bas * Math.sin(a + 0.45)); cx.closePath(); cx.strokeStyle = 'rgba(5,7,18,0.8)'; cx.lineWidth = 2; cx.stroke(); cx.fill();
}

// ───────────────────────────── çekirdek: proton–proton zinciri ─────────────────────────────
export function ppSahnesi(): Sahne {
  let t = 0;
  const DONGU = 18;
  function daire(cx: CanvasRenderingContext2D, x: number, y: number, r: number, renk: string, ad: string, a = 1) {
    cx.globalAlpha = a; cx.fillStyle = renk; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
    cx.fillStyle = '#0a0a1c'; cx.font = 'bold 11px "JetBrains Mono", monospace'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(ad, x, y + 0.5);
    cx.globalAlpha = 1;
  }
  return {
    adim(dt) { t = (t + dt) % DONGU; },
    ciz(b) {
      const p = panel(b, 620, 300); if (!p) return; const cx = b.cx;
      kutu(cx, p, 'PROTON–PROTON ZİNCİRİ · ÖLÇEKSİZ ÇİZİM (MODEL)');
      const y = p.y + 130, u = p.w / 3;
      // aşama etiketleri
      const ad = ['1 · p + p → ²H + e⁺ + ν', '2 · ²H + p → ³He + γ', '3 · ³He + ³He → ⁴He + p + p'];
      const bekle = ['bir proton için ~10¹⁰ yıl', '~1 saniye', '~10⁶ yıl'];
      const aktif = t < 6 ? 0 : t < 12 ? 1 : 2, yt = t - aktif * 6; // aşama içi zaman 0..6
      for (let i = 0; i < 3; i++) {
        const cxn = p.x + u * (i + 0.5);
        cx.globalAlpha = i === aktif ? 1 : 0.35;
        yaz(cx, ad[i], cxn, p.y + 52, i === aktif ? RENK.altin : RENK.soluk, 'center', 12);
        yaz(cx, 'bekleme: ' + bekle[i], cxn, p.y + 68, RENK.soluk, 'center', 11);
        cx.globalAlpha = 1;
      }
      const x0 = p.x + u * (aktif + 0.5); let alt = '';
      cx.save(); cx.beginPath(); cx.rect(p.x + u * aktif + 6, p.y + 80, u - 12, 118); cx.clip();
      if (aktif === 0) {
        // iki proton yaklaşır, Coulomb itmesiyle geri döner (çoğu zaman); sonunda biri zayıf etkileşimle nötrona dönüşür
        const sal = Math.sin(yt * 3.2) * 0.5 + 0.5, k = yt < 3.8 ? sal : 1;
        const d = yt < 3.8 ? 54 - 36 * sal : 16;
        if (yt < 3.8) { daire(cx, x0 - d, y, 13, RENK.gul, 'p'); daire(cx, x0 + d, y, 13, RENK.gul, 'p'); void k; }
        else if (yt < 4.4) { daire(cx, x0 - 8, y, 13, RENK.gul, 'p'); daire(cx, x0 + 8, y, 13, RENK.cam, 'n'); }
        else {
          const f = Math.min(1, (yt - 4.4) / 1.4);
          daire(cx, x0 - 8, y, 13, RENK.gul, 'p'); daire(cx, x0 + 8, y, 13, RENK.cam, 'n');
          cx.globalAlpha = 1 - f * 0.4; yaz(cx, '²H', x0, y + 38, RENK.metin, 'center', 12);
          daire(cx, x0 + 20 + 48 * f, y - 44 * f, 6, '#ff9ad9', 'e⁺', 1 - f * 0.3); yaz(cx, 'e⁺', x0 + 20 + 48 * f, y - 44 * f - 10, RENK.soluk, 'center', 10);
          daire(cx, x0 + 14 + 70 * f, y + 40 * f, 4, '#cfd6ff', '', 1 - f * 0.3); yaz(cx, 'ν', x0 + 14 + 70 * f, y + 40 * f + 15, RENK.soluk, 'center', 10);
        }
        alt = yt < 3.8 ? 'çoğu çarpışmada itme kazanır' : 'ender: zayıf etkileşim, p → n';
      } else if (aktif === 1) {
        const f = Math.min(1, yt / 3), d = 70 * (1 - f) + 10;
        daire(cx, x0 - d, y, 13, RENK.gul, 'p'); daire(cx, x0 + 6 + (f > 0.95 ? 0 : 0), y - 6, 11, RENK.gul, 'p', f > 0.95 ? 0 : 1);
        if (f > 0.95) {
          daire(cx, x0 - 10, y, 13, RENK.gul, 'p'); daire(cx, x0 + 10, y, 13, RENK.gul, 'p'); daire(cx, x0, y + 14, 13, RENK.cam, 'n');
          const g = Math.min(1, (yt - 3) / 2.5); cx.strokeStyle = RENK.altin; cx.lineWidth = 2; cx.beginPath();
          for (let i = 0; i < 40; i++) { const xx = x0 + 20 + i * 2 * g, yy = y - 20 - i * 0.7 * g + Math.sin(i * 0.9) * 4; i ? cx.lineTo(xx, yy) : cx.moveTo(xx, yy); }
          cx.stroke(); yaz(cx, 'γ', x0 + 20 + 80 * g, y - 20 - 28 * g - 8, RENK.altin, 'center', 12);
        }
        alt = '²H hazır bir protonla hemen kaynaşır';
      } else {
        const f = Math.min(1, yt / 2.6);
        const a = 60 * (1 - f) + 14;
        if (yt < 3.2) { daire(cx, x0 - a, y, 12, RENK.cam, '³He'); daire(cx, x0 + a, y, 12, RENK.cam, '³He'); }
        else {
          const g = Math.min(1, (yt - 3.2) / 2.4);
          daire(cx, x0, y, 15, RENK.altin, '⁴He');
          daire(cx, x0 - 14 - 60 * g, y - 20 * g, 10, RENK.gul, 'p'); daire(cx, x0 + 14 + 60 * g, y + 20 * g, 10, RENK.gul, 'p');
        }
        alt = yt < 3.2 ? 'iki ³He çekirdeği yaklaşır' : 'iki proton serbest kalır';
      }
      cx.restore();
      yaz(cx, alt, x0, p.y + 214, RENK.soluk, 'center', 11);
      yaz(cx, 'Toplam: 4 p → ⁴He + 2 e⁺ + 2 ν + enerji (≈ 26,7 MeV); kütlenin ≈ %0,7’si ışımaya gider.', p.x + p.w / 2, p.y + p.h - 34, RENK.metin, 'center', 12);
      yaz(cx, 'Çizim ölçeksizdir: çekirdekler gerçekte binlerce kat küçüktür. Bekleme süreleri model değeridir.', p.x + p.w / 2, p.y + p.h - 16, RENK.soluk, 'center', 11);
    },
    yokEt() {},
  };
}

// ───────────────────────────── ışınım bölgesi: foton yarışı ─────────────────────────────
export function fotonSahnesi(b0: Baglam): Sahne {
  const N = 48, RB = 112, ADIM = 4;
  type Y = { x: number; y: number; n: number; son: number; iz: number[] };
  let yuru: Y[] = [], duz = 0, sure = 0, bitis = 0;
  function sifirla() { yuru = Array.from({ length: N }, () => ({ x: 0, y: 0, n: 0, son: -1, iz: [] })); duz = 0; sure = 0; bitis = 0; }
  sifirla();
  const kap = document.createElement('label');
  kap.className = 'yl-kayd'; kap.style.cssText = 'display:flex;align-items:center;gap:8px;font:11px var(--yazi-hud);color:var(--soluk)';
  const gir = document.createElement('input'); gir.type = 'range'; gir.min = '-1.3'; gir.max = '0.7'; gir.step = '0.01'; gir.value = '-0.7';
  const deg = document.createElement('span'); deg.style.minWidth = '58px';
    kap.append('Serbest yol l', gir, deg); gir.style.width = '90px'; b0.dugmeler.append(kap);
  const l = () => 10 ** +gir.value; // cm
  function yaziGuncelle() { deg.textContent = `${sayiTr(l(), 2)} cm`; }
  yaziGuncelle();
  gir.addEventListener('input', () => { yaziGuncelle(); sifirla(); b0.istek(); });
  return {
    adim(dt) {
      sure += dt;
      if (duz < 1) duz = Math.min(1, duz + dt / 0.9);
      const adimSayisi = Math.round(dt * 220);
      let bitenler = 0;
      for (const w of yuru) {
        if (w.son >= 0) { bitenler++; continue; }
        for (let i = 0; i < adimSayisi; i++) {
          const a = Math.random() * 6.2832; w.x += Math.cos(a) * ADIM; w.y += Math.sin(a) * ADIM; w.n++;
          if (w.n % 6 === 0) { w.iz.push(w.x, w.y); if (w.iz.length > 160) w.iz.splice(0, 2); }
          if (Math.hypot(w.x, w.y) >= RB) { w.son = sure; break; }
        }
      }
      if (bitenler === N) { bitis += dt; if (bitis > 3) sifirla(); }
    },
    ciz(b) {
      const p = panel(b, 620, 330); if (!p) return; const cx = b.cx;
      kutu(cx, p, 'FOTON YARIŞI · ÖLÇEKSİZ ÇİZİM (MODEL)');
      const mx = p.x + 180, my = p.y + 170;
      cx.strokeStyle = 'rgba(255,207,107,0.55)'; cx.setLineDash([4, 4]); cx.beginPath(); cx.arc(mx, my, RB, 0, 7); cx.stroke(); cx.setLineDash([]);
      for (const w of yuru) {
        if (w.iz.length > 3) { cx.strokeStyle = 'rgba(127,227,255,0.22)'; cx.lineWidth = 1; cx.beginPath(); for (let i = 0; i < w.iz.length; i += 2) { i ? cx.lineTo(mx + w.iz[i], my + w.iz[i + 1]) : cx.moveTo(mx + w.iz[i], my + w.iz[i + 1]); } cx.lineTo(mx + w.x, my + w.y); cx.stroke(); }
        cx.fillStyle = w.son >= 0 ? RENK.altin : RENK.cam; cx.beginPath(); cx.arc(mx + w.x, my + w.y, 2.4, 0, 7); cx.fill();
      }
      // düz giden foton
      const ang = -0.5; cx.strokeStyle = RENK.gul; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(mx, my); cx.lineTo(mx + Math.cos(ang) * RB * duz, my + Math.sin(ang) * RB * duz); cx.stroke();
      cx.fillStyle = RENK.gul; cx.beginPath(); cx.arc(mx + Math.cos(ang) * RB * duz, my + Math.sin(ang) * RB * duz, 4, 0, 7); cx.fill();
      yaz(cx, 'çıkış', mx + RB * 0.72, my - RB + 6, RENK.altin, 'center', 10);
      const bit = yuru.filter((w) => w.son >= 0).length, ort = yuru.reduce((s, w) => s + w.n, 0) / N;
      const R_cm = b.profil.R * 1e5, c = 2.998e10, nGercek = (R_cm / l()) ** 2, tYil = (nGercek * l()) / c / 3.156e7;
      let y = p.y + 54; const x = p.x + 340;
      yaz(cx, 'Çizimde (ölçeksiz)', x, y, RENK.cam, 'left', 12); y += 17;
      yaz(cx, `düz giden foton: ${duz >= 1 ? 'çıktı' : 'yolda'}`, x, y, RENK.gul, 'left', 12); y += 16;
      yaz(cx, `yürüyenler: ${bit}/${N} çıktı · ortalama ${Math.round(ort)} çarpışma`, x, y, RENK.metin, 'left', 12); y += 28;
      yaz(cx, 'Gerçek Güneş için hesap (model)', x, y, RENK.cam, 'left', 12); y += 17;
      yaz(cx, `adım sayısı  N ≈ (R/l)² = ${bilim(nGercek)}`, x, y, RENK.metin, 'left', 12); y += 16;
      yaz(cx, `yürüyüş süresi  t ≈ N·l/c = ${bilim(tYil)} yıl`, x, y, RENK.altin, 'left', 12); y += 16;
      yaz(cx, `düz giden ışık  t = R/c = ${sayiTr(R_cm / c, 2)} s`, x, y, RENK.gul, 'left', 12); y += 28;
      yaz(cx, 'Sol çubuktaki ışınım bölgesinde serbest yol aslında', x, y, RENK.soluk, 'left', 11); y += 14;
      yaz(cx, 'yarıçapla değişir; burada tek bir ortalama alındı.', x, y, RENK.soluk, 'left', 11); y += 14;
      yaz(cx, 'Yayımlanan tahminler 10⁴–2·10⁵ yıl (○ TAHMİN).', x, y, RENK.soluk, 'left', 11);
    },
    yokEt() { kap.remove(); },
  };
}

// ───────────────────────────── taşınım bölgesi: yükselen / batan akış ─────────────────────────────
export function tasinimSahnesi(): Sahne {
  let t = 0;
  return {
    kontrast: 1.25,
    adim(dt) { t += dt; },
    ciz(b) {
      const cx = b.cx, n = Math.max(4, Math.floor((b.w - 560) / 150)), x0 = 235, dx = (b.w - 560) / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + dx * (i + 0.5), faz = (t * 0.18 + i * 0.37) % 1, yu = b.h * 0.2 + faz * b.h * 0.4;
        // yükselen sıcak sütun (ortada), batan soğuk akış (kenarlarda)
        // yüzeyin dışında (boşlukta) taşınım yok: oklar yalnız plazmanın içinde çizilir
        const px = (2 * b.H) / b.h, yuzey = (xx: number) => { const X = (xx - b.w / 2) * px + b.kayma; return b.h / 2 - (Math.sqrt(Math.max(0, 1 - X * X)) - b.konum.r) / px; };
        cx.globalAlpha = Math.sin(faz * Math.PI) * 0.9;
        if (yu > yuzey(x) + 8) ok(cx, x, yu + 70, x, yu, RENK.altin, 3, 9);
        if (yu > yuzey(x + dx * 0.5) + 8) ok(cx, x + dx * 0.5, yu, x + dx * 0.5, yu + 70, RENK.cam, 2, 8);
        cx.globalAlpha = 1;
      }
      const p = { x: 215, y: 78, w: 380, h: 52 };
      cx.fillStyle = RENK.zemin; cx.beginPath(); cx.roundRect(p.x, p.y, p.w, p.h, 8); cx.fill();
      yaz(cx, '↑ altın: yükselen sıcak gaz   ↓ camgöbeği: batan soğuk gaz', p.x + 12, p.y + 21, RENK.metin, 'left', 12);
      yaz(cx, 'Hücre kontrastı görünür olsun diye abartıldı (MODEL).', p.x + 12, p.y + 39, RENK.altin, 'left', 11);
    },
    yokEt() {},
  };
}

// ───────────────────────────── yüzey: leke ve manyetik halkalar ─────────────────────────────
export function yuzeySahnesi(): Sahne {
  let t = 0;
  return {
    adim(dt) { t += dt; },
    ciz(b) {
      const cx = b.cx, R = b.konum.r;
      const [, ly] = ekran(b, b.kayma, Math.sqrt(Math.max(0, R * R - b.kayma * b.kayma)));
      const cxm = (b.w + 205 - 300) / 2; // boş bölgenin ortası
      // güneş lekesi: yüzeyin altında daha soğuk, karanlık kesit (alan çok güçlü)
      cx.fillStyle = 'rgba(8,5,4,0.7)'; cx.beginPath(); cx.moveTo(cxm - 70, ly); cx.lineTo(cxm + 70, ly); cx.lineTo(cxm + 38, ly + 120); cx.lineTo(cxm - 38, ly + 120); cx.closePath(); cx.fill();
      yaz(cx, 'güneş lekesi: çevresinden ≈ 1500–2000 K soğuk, alan çok güçlü', cxm, ly + 142, RENK.metin, 'center', 11);
      // manyetik halkalar: ayaklar zıt kutuplu; alan çizgisi N → S yönlü (yükseklikler ölçeksiz)
      const halka: [number, number, number][] = [[-250, -90, 150], [90, 250, 120], [-60, 60, 80], [-420, -310, 70]];
      for (const [a0, c0, yuk0] of halka) {
        const x1 = cxm + a0, x2 = cxm + c0, yuk = yuk0 * (1 + 0.05 * Math.sin(t * 0.7 + a0));
        if (x1 < 215 || x2 > b.w - 305) continue;
        cx.strokeStyle = RENK.gul; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x1, ly); cx.bezierCurveTo(x1, ly - yuk * 1.3, x2, ly - yuk * 1.3, x2, ly); cx.stroke();
        const yx = (u: number) => (1 - u) ** 3 * x1 + 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3 * x2;
        const yy = (u: number) => (1 - u) ** 3 * ly + 3 * (1 - u) ** 2 * u * (ly - yuk * 1.3) + 3 * (1 - u) * u * u * (ly - yuk * 1.3) + u ** 3 * ly;
        const tt = (t * 0.2) % 1;
        for (let k = 0; k < 3; k++) { const u = 0.12 + ((tt + k / 3) % 1) * 0.8; ok(cx, yx(u - 0.03), yy(u - 0.03), yx(u), yy(u), RENK.metin, 1.5, 7); }
        yaz(cx, 'N', x1, ly + 16, RENK.gul, 'center', 12); yaz(cx, 'S', x2, ly + 16, RENK.cam, 'center', 12);
      }
      const p = { x: 215, y: 78, w: 440, h: 52 };
      cx.fillStyle = RENK.zemin; cx.beginPath(); cx.roundRect(p.x, p.y, p.w, p.h, 8); cx.fill();
      yaz(cx, 'Manyetik halkalar: alan çizgisi bir kutuptan (N) öbürüne (S) gider.', p.x + 12, p.y + 21, RENK.metin, 'left', 12);
      yaz(cx, 'Halka boyu ve yeri örnektir, ölçeksizdir: gerçek halkalar bu kesitten çok büyük (MODEL).', p.x + 12, p.y + 39, RENK.soluk, 'left', 11);
    },
    yokEt() {},
  };
}

// ───────────────────────────── helyosismoloji (Nereden biliyoruz) ─────────────────────────────
/** Ses dalgası ışını: sabit frekans ω; yatay dalga sayısı L = √(l(l+1)). Dönüm noktası: r/c = L/ω. */
function sesIsini(b: Baglam, l: number, omega: number): { rt: number; yari: number; nok: [number, number][] } {
  const Rm = b.profil.R * 1000, L = Math.sqrt(l * (l + 1)), p = L / omega;
  const c = (r: number) => b.profil.ornekle(Math.min(Math.max(r, 1e-4), 0.9999), 'dis').c ?? 1;
  const f = (r: number) => (r * Rm) / c(r);
  let lo = 1e-3, hi = 0.9998;
  if (f(hi) < p) return { rt: hi, yari: 0.001, nok: [] };
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (f(m) < p) lo = m; else hi = m; }
  const rt = (lo + hi) / 2, n = 160, nok: [number, number][] = [];
  let th = 0, onceR = rt;
  for (let i = 1; i <= n; i++) {
    const ph = (i / n) * (Math.PI / 2), r = rt + (1 - rt) * Math.sin(ph) ** 2, dr = r - onceR, rm = (r + onceR) / 2;
    const e = (rm * Rm) / c(rm), kok = Math.sqrt(Math.max(e * e - p * p, 1e-9 * p * p));
    th += (p * dr) / (rm * kok); nok.push([r, th]); onceR = r;
  }
  return { rt, yari: th, nok };
}

export function helioSahnesi(b0: Baglam): Sahne {
  const kap = document.createElement('label'); kap.style.cssText = 'display:flex;align-items:center;gap:8px;font:11px var(--yazi-hud);color:var(--soluk)';
  const gir = document.createElement('input'); gir.type = 'range'; gir.min = '0'; gir.max = '1'; gir.step = '0.005'; gir.value = '0.35'; gir.style.width = '110px';
  const deg = document.createElement('span'); deg.style.minWidth = '48px';
  kap.append('Derece l', gir, deg); b0.dugmeler.append(kap);
  const dereceAl = () => Math.max(1, Math.round(10 ** (+gir.value * Math.log10(1500))));
  const yaz2 = () => { deg.textContent = `l = ${dereceAl()}`; };
  yaz2(); gir.addEventListener('input', () => { yaz2(); b0.istek(); });
  const OMEGA = 2 * Math.PI * 3e-3; // 3 mHz: Güneş'te en güçlü beş dakikalık salınım
  const hazir = [2, 20, 100, 500].map((l) => ({ l, y: sesIsini(b0, l, OMEGA) }));
  return {
    adim() {},
    ciz(b) {
      const cx = b.cx, sol = 205, sag = b.w - 300, Rs = Math.min((b.h - 210) / 2, (sag - sol) * 0.24), mx = sol + Rs + 24, my = 84 + Rs + 8;
      cx.fillStyle = '#2a1c0c'; cx.beginPath(); cx.arc(mx, my, Rs, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(255,207,107,0.7)'; cx.lineWidth = 1; cx.beginPath(); cx.arc(mx, my, Rs, 0, 7); cx.stroke();
      cx.setLineDash([4, 4]); cx.strokeStyle = 'rgba(232,236,255,0.5)'; cx.beginPath(); cx.arc(mx, my, Rs * 0.713, 0, 7); cx.stroke(); cx.setLineDash([]);
      yaz(cx, 'taşınım tabanı 0,713 R', mx, my + Rs * 0.713 + 14, RENK.soluk, 'center', 10);
      const cizIsin = (y: ReturnType<typeof sesIsini>, renk: string, kal: number) => {
        if (!y.nok.length) return; const adet = Math.max(1, Math.min(14, Math.round(Math.PI / y.yari))); cx.strokeStyle = renk; cx.lineWidth = kal; cx.globalAlpha = kal > 2 ? 1 : 0.8;
        for (let k = 0; k < adet; k++) {
          const a0 = (k * 2 * Math.PI) / adet;
          cx.beginPath();
          for (let i = y.nok.length - 1; i >= 0; i--) { const [r, th] = y.nok[i]; const a = a0 - th; const X = mx + r * Rs * Math.sin(a), Y = my - r * Rs * Math.cos(a); i === y.nok.length - 1 ? cx.moveTo(X, Y) : cx.lineTo(X, Y); }
          for (let i = 0; i < y.nok.length; i++) { const [r, th] = y.nok[i]; const a = a0 + th; cx.lineTo(mx + r * Rs * Math.sin(a), my - r * Rs * Math.cos(a)); }
          cx.stroke();
        }
        cx.globalAlpha = 1;
      };
      const ren = [RENK.cam, '#9bd1ff', RENK.altin, '#ffb08a'];
      hazir.forEach((h, i) => cizIsin(h.y, ren[i], 1.2));
      const l = dereceAl(), sec = sesIsini(b, l, OMEGA); cizIsin(sec, RENK.gul, 2.6);
      const tx = mx + Rs + 40, tw = sag - tx; let y = 100;
      if (tw > 250) {
        yaz(cx, 'HELYOSİSMOLOJİ · GÜNEŞ’İN İÇİNİ SES DALGALARIYLA DİNLEMEK', tx, y, RENK.cam, 'left', 12); y += 22;
        yaz(cx, 'Güneş yüzeyi titreşir; bu titreşim içeride dolaşan ses dalgalarının', tx, y, RENK.metin, 'left', 12); y += 16;
        yaz(cx, 'toplamıdır. Titreşimi yüzeydeki Doppler kaymasından ölçeriz (○ ÖLÇÜLEN).', tx, y, RENK.metin, 'left', 12); y += 24;
        yaz(cx, 'Her ışın aynı frekansta (3 mHz) farklı derece l için çizildi:', tx, y, RENK.cam, 'left', 12); y += 17;
        hazir.forEach((h, i) => { yaz(cx, `l = ${h.l}: en derin nokta r = ${sayiTr(h.y.rt, 2)} R`, tx, y, ren[i], 'left', 12); y += 15; });
        y += 3; yaz(cx, `kaydırıcı l = ${l}: r = ${sayiTr(sec.rt, 2)} R`, tx, y, RENK.gul, 'left', 12); y += 24;
        yaz(cx, 'Düşük l derine iner, yüksek l yüzeyde kalır. Hangi dalganın hangi', tx, y, RENK.metin, 'left', 11); y += 15;
        yaz(cx, 'derinliğe indiğini bilince, ses hızının derinlikle değişimi bulunur;', tx, y, RENK.metin, 'left', 11); y += 15;
        yaz(cx, 'taşınım bölgesinin tabanı (0,713 R) böyle ölçüldü.', tx, y, RENK.metin, 'left', 11); y += 24;
        yaz(cx, 'Işınlar model hızından (Model S, ○ MODEL) hesaplandı; dalga olarak', tx, y, RENK.soluk, 'left', 11); y += 14;
        yaz(cx, 'değil, ışın yaklaşımıyla; gerçek titreşim modları ışın değildir.', tx, y, RENK.soluk, 'left', 11); y += 28;
        yaz(cx, 'ÇEKİRDEĞİ DOĞRUDAN GÖRMEK: NÖTRİNOLAR', tx, y, RENK.cam, 'left', 12); y += 18;
        yaz(cx, 'Çekirdekte üretilen nötrinolar Güneş’ten engellenmeden çıkar.', tx, y, RENK.metin, 'left', 11); y += 15;
        yaz(cx, 'Borexino, proton–proton zincirinin nötrinolarını ölçtü', tx, y, RENK.metin, 'left', 11); y += 15;
        yaz(cx, '(Nature 512, 383, 2014). Çekirdekte füzyon, ışık fotonlarının', tx, y, RENK.metin, 'left', 11); y += 15;
        yaz(cx, 'binlerce yıl önceki durumunu değil, bugünkünü gösterir (○ ÖLÇÜLEN).', tx, y, RENK.metin, 'left', 11);
      }
    },
    yokEt() { kap.remove(); },
  };
}
