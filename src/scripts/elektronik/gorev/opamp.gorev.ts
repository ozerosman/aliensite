// OP-AMP · GÖREV ve DEVRALMA. Önce iki girişi elinle eşit tutarsın (giriş oynuyor), sonra aynı girişi op-amp tutar.
// Hesap: ../opamp-fizik.ts (opAdim: tek kutuplu LM358 modeli, rayda kırpma, dönüş hızı).
import { LM358, LM358_VERI, opAdim, benzet, tamGucBandi, tepe, kapaliKazanc, frekansYaz, ciftPay, type OpDurum } from '../opamp-fizik.ts';
import { azHareket, arayuzKur, tuvalKur, renkleriOku, izCiz, lejant, donguKur, sesKur, MONO, virgul, type Seri } from './ortak.ts';
import { yakinlasmaKur, kartCiz, paketIciCiz, type Kat } from './kat.ts';
import { Kavsak, kesitCiz } from './kavsak.ts';

const SURE = 20; // s
const RG = 1000; // Ω, sabit
const VMAX = 7; // elin kolunun menzili (V)
/** Oynayan giriş: üç yavaş sinüs. Türevi de bilinir (op-amp adımı ister). Tepe ≈ 0,56 V. */
export const giris = (t: number) => 0.3 * Math.sin(0.35 * TAU * t) + 0.18 * Math.sin(0.83 * TAU * t + 1) + 0.08 * Math.sin(1.7 * TAU * t + 2);
export const dGiris = (t: number) => TAU * (0.3 * 0.35 * Math.cos(0.35 * TAU * t) + 0.18 * 0.83 * Math.cos(0.83 * TAU * t + 1) + 0.08 * 1.7 * Math.cos(1.7 * TAU * t + 2));
const TAU = 2 * Math.PI;
const rms = (a: number[]) => (a.length ? Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length) : 0);

let paylasilanEl: Kayit | null = null; // aynı sayfadaki görev sahnesinin elle denemesi, devralma sahnesinde hayalet iz olur
interface Kayit { t: number[]; vp: number[]; vm: number[]; vd: number[] /* mV */; vo: number[] }
const bos = (): Kayit => ({ t: [], vp: [], vm: [], vd: [], vo: [] });

export function gorevKur(kok: HTMLElement, bolum: 'gorev' | 'devral' = 'gorev') {
  const R = renkleriOku(kok);
  const U = arayuzKur(kok);
  const T = tuvalKur(U.tuval());
  T.cv.setAttribute('aria-label', 'Sol yanda op-amp devresi ve iki giriş göstergesi, sağda V₊ ile V₋ ve aradaki farkın zamanla değişimi');
  T.cv.style.height = '460px';

  let mod: 'el' | 'parca' = 'el';
  let faz: 'hazir' | 'kosuyor' | 'bitti' = 'hazir';
  let t = 0, voEl = 0, rf = 9000;
  let buyut = false;
  const op: OpDurum = { vo: 0 };
  let el: Kayit | null = null; // bitmiş elle deneme (hayalet iz)
  let cur: Kayit = bos();
  let sonOp: Kayit | null = null;
  let imlec = false;

  const G = () => 1 + rf / RG, beta = () => RG / (RG + rf);
  const sElle = U.sonuc('Elle: ortalama |V₊ − V₋|');
  const sOp = U.sonuc('Op-amp: ortalama |V₊ − V₋|');
  const sK = U.sonuc('Kazanç 1 + Rf/Rg');
  const sBant = U.sonuc('Bu kazançta bant genişliği');

  const basla = (m: 'el' | 'parca') => {
    if (m === 'parca' && paylasilanEl && !el) { el = paylasilanEl; sElle.yaz(`${virgul(rms(el.vd), 1)} mV`, 'el'); }
    mod = m; faz = 'kosuyor'; t = 0; cur = bos(); op.vo = 0; voEl = 0;
    bGo.disabled = true; bOp.disabled = true; setTimeout(() => { bGo.disabled = false; bOp.disabled = !el; }, 400);
    not.textContent = m === 'el' ? 'Sürüyor: yukarı–aşağı sürükle ya da ↑ ↓ tuşlarına bas (Shift: ince). İki gösterge üst üste binmeli.' : 'Op-amp aynı girişi tutuyor. Rf kaydırıcısını oynat: Vout değişir, fark sıfıra yakın kalır.';
  };
  const not = U.not();
  not.textContent = 'Başla\'ya bas. Giriş (V₊) kendi kendine oynuyor; V₋ = Vout·Rg/(Rf+Rg). Çıkışı (Vout) elinle sürükleyerek V₋\'yi V₊\'ya yetiştir.';
  const bGo = U.dugme('Başla (20 s)', () => basla('el'));
  const bOp = U.dugme('Op-amp devralsın', () => basla('parca'));
  bOp.disabled = bolum !== 'devral';
  let kayRf: ReturnType<typeof U.kaydirici> | null = null;
  if (bolum === 'devral') {
    kayRf = U.kaydirici('Geri besleme direnci Rf', 0, 20, 0.5, 9, (v) => `${virgul(v, 1)} kΩ`, (v) => { rf = v * 1000; if (mod === 'parca') basla('parca'); else guncelleYazi(); });
    U.dugme('Farkı 1000× büyüt', (b) => { buyut = !buyut; b.setAttribute('aria-pressed', String(buyut)); }, true);
  }

  const guncelleYazi = () => {
    sK.yaz(virgul(G(), 1));
    sBant.yaz(frekansYaz(kapaliKazanc(1, beta()).f3));
  };
  guncelleYazi();
  if (bolum === 'devral' && !azHareket()) { bGo.hidden = true; bOp.hidden = true; basla('parca'); }

  // ---- el: tuval üstünde sürükleme ve tuşlar ----
  const yYaz = (y: number) => { const yT = 120, yB = 420; voEl = Math.max(-VMAX, Math.min(VMAX, VMAX * (1 - (2 * (y - yT)) / (yB - yT)))); };
  T.cv.addEventListener('pointerdown', (e) => { if (faz !== 'kosuyor' || mod !== 'el') return; imlec = true; T.cv.setPointerCapture(e.pointerId); yYaz(e.offsetY); });
  T.cv.addEventListener('pointermove', (e) => { if (imlec) yYaz(e.offsetY); });
  T.cv.addEventListener('pointerup', () => { imlec = false; });
  T.cv.addEventListener('keydown', (e) => {
    if (faz !== 'kosuyor' || mod !== 'el') return;
    const d = e.shiftKey ? 0.01 : 0.04;
    if (e.key === 'ArrowUp') { voEl = Math.min(VMAX, voEl + d); e.preventDefault(); }
    if (e.key === 'ArrowDown') { voEl = Math.max(-VMAX, voEl - d); e.preventDefault(); }
  });

  const bitir = () => {
    faz = 'bitti';
    if (mod === 'el') {
      el = paylasilanEl = cur; sElle.yaz(`${virgul(rms(cur.vd), 1)} mV`, 'el'); bOp.disabled = false;
      not.textContent = `Bitti. Ortalama sapman ${virgul(rms(cur.vd), 1)} mV. Şimdi aynı girişi op-amp tutsun.`;
    } else {
      sonOp = cur; sOp.yaz(`${virgul(rms(cur.vd), 4)} mV`, 'parca');
      if (el) not.textContent = `Op-amp: ${virgul(rms(cur.vd), 4)} mV. Sen ${virgul(rms(el.vd), 1)} mV tutturdun; aradaki oran ≈ ${Math.round(rms(el.vd) / Math.max(rms(cur.vd), 1e-9)).toLocaleString('tr-TR')} kat.`;
    }
  };

  const dongu = donguKur({
    eleman: kok,
    otomatik: true,
    adim(dt) {
      if (faz === 'kosuyor') {
        const h = Math.min(dt, 0.05);
        t += h;
        const vin = giris(t);
        let vo: number, vd: number;
        if (mod === 'el') { vo = voEl; vd = (vin - beta() * vo) * 1000; }
        else { const r = opAdim(op, vin, dGiris(t), beta(), h); vo = r.vo; vd = r.vd * 1000; }
        cur.t.push(t); cur.vp.push(vin); cur.vm.push(beta() * vo); cur.vd.push(vd); cur.vo.push(vo);
        if (t >= SURE) bitir();
      }
      ciz();
    },
  });
  void dongu;

  function ciz() {
    const { c, w, h } = T;
    c.clearRect(0, 0, w, h);
    const kayit = faz === 'hazir' ? bos() : cur;
    const son = kayit.t.length - 1;
    const vin = son >= 0 ? kayit.vp[son] : giris(0), vm = son >= 0 ? kayit.vm[son] : 0, vo = son >= 0 ? kayit.vo[son] : 0;
    // --- sol: kol, göstergeler, devre
    c.font = MONO;
    c.save();
    // iki gösterge (yatay çubuk, ±0,7 V)
    const gx = 70, gw = 270;
    const cubuk = (y: number, v: number, ad: string, renk: string) => {
      c.fillStyle = 'rgba(8,12,24,.6)'; c.fillRect(gx, y, gw, 16); c.strokeStyle = R.cizgi; c.strokeRect(gx + 0.5, y + 0.5, gw - 1, 15);
      c.strokeStyle = R.soluk; c.beginPath(); c.moveTo(gx + gw / 2, y - 2); c.lineTo(gx + gw / 2, y + 18); c.stroke();
      const x = gx + gw / 2 + Math.max(-0.7, Math.min(0.7, v)) / 0.7 * (gw / 2);
      c.fillStyle = renk; c.fillRect(x - 3, y - 3, 6, 22);
      c.fillStyle = renk; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(ad, 8, y + 8);
      c.textAlign = 'right'; c.fillText(`${virgul(v * 1000, 0)} mV`, gx + gw + 70, y + 8);
    };
    cubuk(30, vin, 'V₊', R.x); cubuk(58, vm, 'V₋', R.z);
    c.fillStyle = R.soluk; c.textAlign = 'center'; c.fillText('−0,7 V', gx, 22); c.fillText('+0,7 V', gx + gw, 22);
    // kol (Vout), yalnızca elle modda sürülür
    const yT = 120, yB = 420, yc = (yT + yB) / 2;
    c.strokeStyle = R.cizgi; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(30, yT); c.lineTo(30, yB); c.stroke();
    c.lineWidth = 1; c.strokeStyle = R.soluk; c.beginPath(); c.moveTo(18, yc); c.lineTo(42, yc); c.stroke();
    const yv = yc - (vo / VMAX) * ((yB - yT) / 2);
    c.fillStyle = mod === 'el' ? R.y : R.sonuc; c.beginPath(); c.roundRect(16, yv - 9, 28, 18, 4); c.fill();
    c.fillStyle = R.soluk; c.textAlign = 'center'; c.fillText(`${virgul(vo, 2)} V`, 30, yT - 12);
    c.textAlign = 'left'; c.fillText(mod === 'el' ? 'Vout (elin)' : 'Vout (op-amp)', 8, yB + 16);
    devre(c, 70, 100, vin, vm, vo, kayit);
    c.restore();
    // --- sağ: iki grafik
    const gx0 = 470, gw0 = Math.max(200, w - gx0 - 60);
    const sM = buyut ? 0.1 : 100; // mV
    const ser1: Seri[] = [{ ad: 'V₊', renk: R.x, t: kayit.t, v: kayit.vp }, { ad: 'V₋', renk: R.z, t: kayit.t, v: kayit.vm, kesik: true }];
    izCiz(c, R, { x: gx0, y: 56, w: gw0, h: 150, t0: 0, t1: SURE, v0: -0.7, v1: 0.7, birim: 'V', baslik: 'GİRİŞ GERİLİMLERİ', basamak: 4 }, ser1);
    lejant(c, gx0 + gw0, 44, [{ ad: 'V₊ (giriş)', renk: R.x }, { ad: 'V₋ (geri besleme)', renk: R.z, kesik: true }]);
    const seri2: Seri[] = [];
    if (mod === 'el') {
      if (faz === 'bitti' && el) seri2.push({ ad: 'elle', renk: R.y, t: el.t, v: el.vd });
      else if (faz === 'kosuyor') seri2.push({ ad: 'elle', renk: R.y, t: cur.t, v: cur.vd });
    } else {
      if (el) seri2.push({ ad: 'elle', renk: R.y, t: el.t, v: el.vd, soluk: true });
      seri2.push({ ad: 'op-amp', renk: R.sonuc, t: cur.t, v: cur.vd, kalin: 2.5 });
    }
    // hayalet iz yalnızca aynı kazançta anlamlı
    izCiz(c, R, { x: gx0, y: 260, w: gw0, h: 150, t0: 0, t1: SURE, v0: -sM, v1: sM, birim: buyut ? 'mV' : 'mV', baslik: buyut ? 'V₊ − V₋ (0,1 mV = 100 µV tam ölçek)' : 'V₊ − V₋ (FARK)', basamak: 4, cizgiler: [{ v: 0, ad: 'eşit', renk: R.soluk }] }, seri2);
    lejant(c, gx0 + gw0, 248, [{ ad: 'elle', renk: R.y }, { ad: 'op-amp', renk: R.sonuc }]);
    // zaman
    c.fillStyle = R.soluk; c.textAlign = 'right'; c.fillText(`${virgul(Math.min(t, SURE), 1)} / ${SURE} s`, gx0 + gw0, 430);
    if (faz === 'hazir') { c.textAlign = 'center'; c.fillStyle = R.vurgu; c.font = '15px system-ui'; c.fillText('Başla\'ya bas', gx0 + gw0 / 2, 330); c.font = MONO; }
  }

  function devre(c: CanvasRenderingContext2D, ox: number, oy: number, vin: number, vm: number, vo: number, k: Kayit) {
    c.save(); c.translate(ox, oy); c.strokeStyle = R.metin; c.fillStyle = R.metin; c.lineWidth = 1.8; c.lineJoin = 'round';
    // üçgen
    c.beginPath(); c.moveTo(60, 20); c.lineTo(60, 160); c.lineTo(200, 90); c.closePath(); c.stroke();
    c.font = '14px system-ui'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('+', 66, 45); c.fillText('−', 66, 135);
    c.font = MONO;
    // girişler
    c.beginPath(); c.moveTo(0, 45); c.lineTo(60, 45); c.moveTo(20, 135); c.lineTo(60, 135); c.moveTo(200, 90); c.lineTo(250, 90); c.stroke();
    c.fillStyle = R.x; c.textAlign = 'left'; c.fillText(`Vin ${virgul(vin, 3)} V`, 0, 30);
    c.fillStyle = R.z; c.fillText(`V₋ ${virgul(vm, 3)} V`, 0, 120);
    c.fillStyle = R.sonuc; c.textAlign = 'right'; c.fillText(`Vout ${virgul(vo, 2)} V`, 296, 74);
    // geri besleme: Vout → Rf → düğüm (20,135) ; Rg düğümden toprağa
    c.strokeStyle = R.metin; c.beginPath();
    c.moveTo(235, 90); c.lineTo(235, 195); c.lineTo(185, 195); c.moveTo(105, 195); c.lineTo(20, 195); c.lineTo(20, 135);
    c.moveTo(20, 195); c.lineTo(20, 235); c.moveTo(20, 295); c.lineTo(20, 330);
    c.stroke();
    // akım: I = V₋/Rg, Rf'den ve Rg'den aynı. Noktalar akımın yönünde akar, hızı akımla orantılı.
    const I = vm / RG; // A
    const yol: [number, number][] = [[235, 90], [235, 195], [20, 195], [20, 330]];
    const L = [105, 215, 135];
    const top = L[0] + L[1] + L[2];
    const faz0 = (k.t.length ? k.t[k.t.length - 1] : 0) * Math.sign(I) * Math.min(1, Math.abs(I) * 8000) * 1.4;
    c.fillStyle = R.sonuc;
    for (let i = 0; i < 9; i++) {
      let s = (((i / 9 + faz0) % 1) + 1) % 1 * top, j = 0;
      while (j < 2 && s > L[j]) { s -= L[j]; j++; }
      const a = yol[j], b = yol[j + 1], f = s / L[j];
      c.globalAlpha = Math.min(1, Math.abs(I) * 4000 + 0.12);
      c.beginPath(); c.arc(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 3.2, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    const kutuR = (x: number, y: number, w: number, hh: number, ad: string) => { c.strokeStyle = R.metin; c.fillStyle = 'rgba(8,12,24,.8)'; c.fillRect(x, y, w, hh); c.strokeRect(x, y, w, hh); c.fillStyle = R.metin; c.textAlign = 'center'; c.fillText(ad, x + w / 2, y + hh / 2); };
    kutuR(105, 183, 80, 24, `Rf ${virgul(rf / 1000, 1)}k`);
    kutuR(8, 235, 24, 60, '');
    c.save(); c.translate(20, 265); c.rotate(-Math.PI / 2); c.fillStyle = R.metin; c.textAlign = 'center'; c.fillText('Rg 1k', 0, 0); c.restore();
    c.strokeStyle = R.metin; c.beginPath(); c.moveTo(6, 330); c.lineTo(34, 330); c.moveTo(11, 335); c.lineTo(29, 335); c.moveTo(16, 340); c.lineTo(24, 340); c.stroke();
    // düğüm noktası
    c.fillStyle = R.metin; c.beginPath(); c.arc(20, 135, 3, 0, TAU); c.fill(); c.beginPath(); c.arc(20, 195, 3, 0, TAU); c.fill();
    c.fillStyle = R.sonuc; c.textAlign = 'left'; c.fillText(`I = V₋/Rg = ${virgul(I * 1e6, 0)} µA`, 54, 232);
    c.fillStyle = R.soluk; c.fillText(`girişe sızan ≈ ${Math.round(LM358_VERI.Ib * 1e9)} nA`, 54, 252);
    c.fillText(`Rf'ten geçen = Rg'den geçen`, 54, 272);
    c.restore();
  }

  return { dongu };
}


// ======================= İÇİNE İN =======================
/** Yonga haritası: gerçek yerleşimin kabası; bloklar tipik op-amp'in giriş çifti, ikinci kat, çıkış katı ve telafi kondansatörü. */
function yongaCiz(c: CanvasRenderingContext2D, P: { px: number; A: number; R: ReturnType<typeof renkleriOku> }, ad: string, bloklar: { x: number; y: number; w: number; h: number; ad: string; renk: string }[], hedef: { cx: number; cy: number; s: number }) {
  const { A, px, R } = P;
  c.fillStyle = '#080c16'; c.fillRect(-A / 2, -0.5, A, 1);
  c.fillStyle = '#243a5e'; c.fillRect(-0.5, -0.31, 1, 0.62);
  c.strokeStyle = '#7fa0d6'; c.lineWidth = px * 1.5; c.strokeRect(-0.5, -0.31, 1, 0.62);
  c.fillStyle = '#c9a36a';
  for (let i = 0; i < 4; i++) { c.fillRect(-0.42 + i * 0.28, 0.25, 0.045, 0.045); c.fillRect(-0.42 + i * 0.28, -0.295, 0.045, 0.045); }
  for (const b of bloklar) {
    c.fillStyle = b.renk; c.globalAlpha = 0.55; c.fillRect(b.x, b.y, b.w, b.h); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = px; c.strokeRect(b.x, b.y, b.w, b.h);
    c.fillStyle = '#fff'; c.font = `${px * 12}px ui-monospace, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.ad, b.x + b.w / 2, b.y + b.h / 2);
  }
  c.strokeStyle = R.sonuc; c.lineWidth = px * 2; c.setLineDash([px * 6, px * 4]);
  c.strokeRect(hedef.cx - (hedef.s * A) / 2, hedef.cy - hedef.s / 2, hedef.s * A, hedef.s); c.setLineDash([]);
  c.fillStyle = R.soluk; c.font = `${px * 11}px ui-monospace, monospace`; c.textAlign = 'left'; c.fillText(`${ad} yongası: gerçek yerleşimin kabası, tipik blok düzeni`, -0.5, -0.36);
  c.fillText('kenarlardaki bakır kareler: bağlantı yastıkları (tel buraya kaynaklı)', -0.5, 0.36);
}

export function yakinKur(kok: HTMLElement) {
  const kv = new Kavsak('cift');
  let vd = 0.02; // V
  let sup = false, supT = 0;
  let kvd: { ayarla(v: number): void } | null = null;
  const YH = { cx: -0.1, cy: -0.1, s: 0.2 };
  const kovalar = (P: { px: number; A: number; t: number; R: ReturnType<typeof renkleriOku> }, c: CanvasRenderingContext2D) => {
    // 4. kat: giriş çifti devresi, akım payı ciftPay'dan; noktalar akımla orantılı yoğunlukta yukarı akar
    const { A, px, R } = P;
    c.fillStyle = '#0a1020'; c.fillRect(-A / 2, -0.5, A, 1);
    const f = (n: number) => `${px * n}px ui-monospace, monospace`;
    const yaz = (s: string, x: number, y: number, renk = R.soluk, al: CanvasTextAlign = 'center', n = 12) => { c.fillStyle = renk; c.font = f(n); c.textAlign = al; c.textBaseline = 'middle'; c.fillText(s, x, y); };
    const { p1, p2 } = ciftPay(vd);
    const X1 = -0.42, X2 = 0.42;
    c.strokeStyle = R.metin; c.lineWidth = px * 2;
    const tr = (x: number, renk: string, ad: string) => {
      c.beginPath(); c.arc(x, 0, 0.17, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(x - 0.04, -0.09); c.lineTo(x - 0.04, 0.09); c.stroke(); // taban plakası
      c.beginPath(); c.moveTo(x - 0.04, -0.045); c.lineTo(x + 0.07, -0.13); c.moveTo(x - 0.04, 0.045); c.lineTo(x + 0.07, 0.13); c.stroke();
      c.beginPath(); c.moveTo(x + 0.07, -0.13); c.lineTo(x + 0.07, -0.34); c.moveTo(x + 0.07, 0.13); c.lineTo(x + 0.07, 0.24); c.stroke();
      yaz(ad, x - 0.25, -0.18, renk, 'center', 13);
    };
    tr(X1, R.x, 'Q1'); tr(X2, R.z, 'Q2');
    c.beginPath(); c.moveTo(X1 + 0.07, -0.34); c.lineTo(X1 + 0.07, -0.42); c.moveTo(X2 + 0.07, -0.34); c.lineTo(X2 + 0.07, -0.42); c.moveTo(X1 + 0.07, -0.42); c.lineTo(X2 + 0.07, -0.42); c.stroke();
    yaz('V₊ besleme (toplayıcılara)', 0.07, -0.46, R.soluk, 'center', 11);
    c.beginPath(); c.moveTo(X1 + 0.07, 0.24); c.lineTo(X1 + 0.07, 0.3); c.lineTo(X2 + 0.07, 0.3); c.lineTo(X2 + 0.07, 0.24); c.moveTo(0.07, 0.3); c.lineTo(0.07, 0.36); c.stroke();
    // kuyruk akım kaynağı
    c.beginPath(); c.arc(0.07, 0.4, 0.04, 0, 7); c.stroke(); c.beginPath(); c.moveTo(0.07, 0.43); c.lineTo(0.07, 0.37); c.stroke();
    yaz('kuyruk akımı sabit', 0.24, 0.4, R.soluk, 'left', 11);
    // girişler
    c.beginPath(); c.moveTo(-A / 2 + 0.05, 0); c.lineTo(X1 - 0.04, 0); c.moveTo(A / 2 - 0.05, 0); c.lineTo(X2 - 0.04, 0); c.stroke();
    yaz('V₊ girişi', -A / 2 + 0.2, -0.04, R.x, 'center', 12); yaz('V₋ girişi', A / 2 - 0.2, -0.04, R.z, 'center', 12);
    // akım noktaları: yukarı, yoğunluk akımla orantılı (toplam sabit)
    const nokta = (x: number, p: number, renk: string) => {
      const n = Math.round(28 * p);
      c.fillStyle = renk;
      for (let i = 0; i < n; i++) { const u = (i / Math.max(1, n) + P.t * 0.4) % 1; const y = 0.3 - u * 0.72; c.beginPath(); c.arc(x + 0.07, y, px * 3, 0, 7); c.fill(); }
    };
    nokta(X1, p1, R.x); nokta(X2, p2, R.z);
    for (let i = 0; i < 8; i++) { const u = (i / 8 + P.t * 0.4) % 1; c.fillStyle = R.sonuc; c.beginPath(); c.arc(0.07, 0.36 - u * 0.06, px * 3, 0, 7); c.fill(); }
    yaz(`I₁ = %${Math.round(p1 * 100)}`, X1 + 0.07, 0.17, R.x, 'center', 13); yaz(`I₂ = %${Math.round(p2 * 100)}`, X2 + 0.07, 0.17, R.z, 'center', 13);
    yaz('Elektronlar toprak tarafından kuyruktan gelip iki emitöre paylaşılıyor; pay Vd ile belirleniyor.', 0, 0.48, R.soluk, 'center', 11);
  };

  const katlar: Kat[] = [
    { ad: 'kart', yukseklik: '30 mm', cubuk: { yerel: 10 / 30, ad: '1 cm' }, hedef: { cx: 0, cy: 0, s: 8 / 30, ad: 'paket' },
      ciz: (c, P) => kartCiz(c, P, 'LM358', ['1OUT', '1IN−', '1IN+', 'GND', '2IN+', '2IN−', '2OUT', 'V+'], 'op') },
    { ad: 'paketin içi', yukseklik: '8 mm', cubuk: { yerel: 1 / 8, ad: '1 mm' }, hedef: { cx: 0, cy: 0, s: 1.6 / 8, ad: 'yonga' }, ciz: (c, P) => paketIciCiz(c, P, 'LM358') },
    { ad: 'yonga', yukseklik: '1,6 mm', cubuk: { yerel: 0.1 / 1.6, ad: '100 µm' }, hedef: YH,
      ciz: (c, P) => yongaCiz(c, P, 'LM358', [
        { x: 0.1, y: -0.27, w: 0.36, h: 0.2, ad: 'ikinci kat', renk: '#5b7a3c' },
        { x: 0.1, y: -0.03, w: 0.36, h: 0.3, ad: 'çıkış katı', renk: '#8a4f3a' },
        { x: -0.46, y: 0.12, w: 0.5, h: 0.15, ad: 'telafi kondansatörü', renk: '#6f4f8a' },
        { x: -0.46, y: -0.27, w: 0.3, h: 0.0, ad: '', renk: '#000' },
      ], YH) },
    { ad: 'giriş çifti', yukseklik: '320 µm', cubuk: { yerel: 100 / 320, ad: '100 µm' }, hedef: { cx: -0.35, cy: 0, s: 20 / 320, ad: 'Q1' }, ciz: (c, P) => kovalar(P, c) },
    { ad: 'transistörün kesiti', yukseklik: '20 µm', cubuk: { yerel: 5 / 20, ad: '5 µm' }, hedef: { cx: -0.02, cy: -0.2, s: 0.025, ad: 'kavşak' }, ciz: (c, P) => kesitCiz(c, P, 'Q1') },
    { ad: 'emitör–taban kavşağı', yukseklik: '500 nm', cubuk: { yerel: 0.2, ad: '100 nm' }, ciz: (c, P) => kv.ciz(c, P, { mod: 'cift', v: vd }, { sol: '' }) },
  ];
  yakinlasmaKur(kok, {
    ad: 'LM358',
    katlar,
    adim: (dt) => {
      if (sup) { supT += dt; const u = (supT / 24) % 1; vd = -0.1 + 0.2 * (u < 0.5 ? 2 * u : 2 - 2 * u); kvd?.ayarla(Math.round(vd * 1000)); }
      kv.adim(dt, { mod: 'cift', v: vd });
    },
    kontrol: (U) => {
      kvd = U.kaydirici('Giriş farkı Vd = V₊ − V₋', -100, 100, 1, 20, (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} mV`, (v) => { vd = v / 1000; sup = false; });
      U.dugme('Süpür: eğriyi olaylar çizsin', (b) => { sup = !sup; supT = 0; b.setAttribute('aria-pressed', String(sup)); }, true);
      U.dugme('Noktaları sil', () => kv.sifirla());
    },
  });
}


// ======================= BOZ =======================
/** Sınırları aş: çıkış raya dayanınca kırpılır, hızlı sinyalde dönüş hızı (SR) üçgene çevirir, frekans arttıkça kazanç düşer. */
export function bozKur(kok: HTMLElement) {
  const R = renkleriOku(kok), U = arayuzKur(kok), T = tuvalKur(U.tuval());
  T.cv.style.height = '420px';
  T.cv.setAttribute('aria-label', 'Giriş sinüsü, ideal çıkış ve LM358 çıkışı; kırpılan ve dönüş hızıyla sınırlanan bölümler renkli');
  const ses = sesKur();
  let G = 10, Vp = 0.5, f = 1000;
  let r = benzet({ f, Vp, beta: 1 / G, donem: 2 });
  const sDurum = U.sonuc('Durum'), sTepe = U.sonuc('Çıkış tepesi'), sBant = U.sonuc('Bu kazançta bant (GBW/G)'), sTam = U.sonuc('Bu çıkış genliğinde tam güç bandı');
  const not = U.not();
  const hesapla = () => {
    r = benzet({ f, Vp, beta: 1 / G, donem: 2 });
    const kirp = r.dolu.some(Boolean), egim = r.egimde.some(Boolean);
    const ideal = G * Vp;
    sTepe.yaz(`${virgul(tepe(r.vo), 2)} V (ideal ${virgul(ideal, 2)} V)`, kirp || egim ? 'uyari' : undefined);
    sDurum.yaz(kirp && egim ? 'rayda kırpılıyor + dönüş hızı sınırı' : kirp ? 'rayda kırpılıyor' : egim ? 'dönüş hızı sınırı' : 'doğrusal', kirp || egim ? 'uyari' : undefined);
    sBant.yaz(frekansYaz(kapaliKazanc(1, 1 / G).f3));
    sTam.yaz(frekansYaz(tamGucBandi(Math.min(ideal, LM358.ust))));
    not.textContent = kirp ? `Çıkış ${virgul(LM358.ust, 1)} V'ta düzleşti: tepeleri kesilen sinüs, sesi de sertleştirir. (±13,5 V temsilî; LM358 datasheet'inde pozitif tepe V+ − 1,5 V.)`
      : egim ? 'Çıkış sinüs olmaktan çıkıp üçgene yaklaştı: op-amp çıkışı saniyede en çok 0,3 V/µs hızla değiştirebilir (LM358 tipik dönüş hızı).'
      : f > kapaliKazanc(1, 1 / G).f3 ? 'Frekans bu kazancın bandını aştı: çıkış, ideal çizgiden küçük kalıyor.' : 'Henüz bir sınır aşılmadı. Genliği, frekansı ya da kazancı artır.';
    if (ses.acik) sesYenile();
  };
  const sesYenile = () => { const tek = r.vo.slice(0, Math.round(r.vo.length / 2)); ses.dalga(tek, f, Math.min(1, tepe(r.vo) / 13.5)); };
  const log = (v: number) => Math.pow(10, v);
  U.kaydirici('Giriş tepesi', 0.05, 3, 0.05, Vp, (v) => `${virgul(v, 2)} V`, (v) => { Vp = v; hesapla(); });
  U.kaydirici('Frekans', 2, 5.4, 0.01, 3, (v) => frekansYaz(log(v)), (v) => { f = log(v); hesapla(); });
  U.kaydirici('Kazanç 1 + Rf/Rg', 1, 100, 1, G, (v) => String(v), (v) => { G = v; hesapla(); });
  const bSes = U.dugme('Sesi aç', () => {
    if (ses.acik) { ses.kapat(); bSes.textContent = 'Sesi aç'; bSes.setAttribute('aria-pressed', 'false'); }
    else { ses.ac(); bSes.textContent = 'Sesi kapat'; bSes.setAttribute('aria-pressed', 'true'); sesYenile(); }
  }, true);
  const bYeni = U.dugme('Yenisini tak', () => { G = 10; Vp = 0.5; f = 1000; kok.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((i, k) => { i.value = String([0.5, 3, 10][k]); i.dispatchEvent(new Event('input')); }); });
  void bYeni;
  window.addEventListener('pagehide', () => ses.kapat());
  hesapla();

  donguKur({
    eleman: kok, otomatik: true,
    adim() {
      const { c, w, h } = T;
      c.clearRect(0, 0, w, h);
      const T2 = 2 / f, birim = T2 < 2e-3 ? 1e6 : 1e3, bs = T2 < 2e-3 ? 'µs' : 'ms';
      const t = r.t.map((x) => x * birim);
      const tmax = T2 * birim, V = Math.max(2, Math.ceil(Math.max(tepe(r.vo), G * Vp * 0.4, LM358.ust) / 2) * 2);
      const seriler: Seri[] = [
        { ad: 'ideal G·Vin', renk: R.soluk, t, v: r.vin.map((x) => x * G), kesik: true, kalin: 1.5 },
        { ad: 'Vin ×G', renk: R.x, t, v: r.vin.map((x) => x * 1), kalin: 1.5 },
        { ad: 'LM358 çıkışı', renk: R.sonuc, t, v: r.vo, kalin: 2.5 },
      ];
      seriler.splice(1, 1);
      for (const [dizi, renk, ad] of [[r.dolu, R.x, 'rayda'], [r.egimde, R.z, 'dönüş hızında']] as [boolean[], string, string][]) {
        let bas = -1;
        for (let i = 0; i <= dizi.length; i++) {
          if (i < dizi.length && dizi[i]) { if (bas < 0) bas = i; }
          else if (bas >= 0) { seriler.push({ ad, renk, t: t.slice(bas, i), v: r.vo.slice(bas, i), kalin: 4 }); bas = -1; }
        }
      }
      izCiz(c, R, { x: 60, y: 62, w: w - 150, h: h - 112, t0: 0, t1: tmax, v0: -V, v1: V, birim: 'V', baslik: `ÇIKIŞ · iki periyot · zaman ekseni ${bs}`, basamak: 4, cizgiler: [{ v: LM358.ust, ad: '+13,5 V ray (temsilî)', renk: R.kisit }, { v: -LM358.ust, ad: '−13,5 V ray', renk: R.kisit }] }, seriler);
      lejant(c, w - 90, 28, [{ ad: 'ideal G·Vin', renk: R.soluk, kesik: true }, { ad: 'LM358 çıkışı', renk: R.sonuc }, { ad: 'rayda', renk: R.x }, { ad: 'dönüş hızında', renk: R.z }]);
      c.fillStyle = R.soluk; c.font = MONO; c.textAlign = 'right'; c.fillText(`t = 0 … ${virgul(tmax, tmax < 10 ? 2 : 0)} ${bs}`, w - 90, h - 14);
    },
  });
}
